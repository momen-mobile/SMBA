import {
  db,
  projects,
  contracts,
  suppliers,
  ipcs,
  collections,
  changeOrders,
  documents,
  correspondence,
  approvalsWorkflow,
  approvalSteps,
  rfqs,
  rfqQuotes,
  employees,
  notifications,
} from "@/db";
import { ensureCommercialSeeded } from "./seed-commercial";

let opsSeedPromise: Promise<void> | null = null;
let opsDataPresent = false;

/**
 * Seeds only an empty database. A populated one answers with a single cheap read, so a
 * request never pays for the full seed pass. The deploy step `npm run db:init` runs the
 * same work ahead of time, which is where it belongs.
 */
export async function ensureOperationsSeeded() {
  // Seeding is an operator action, never something a request can trigger.
  // SMBA_ALLOW_SEED must be "true" (set only in demo/dev environments).
  if (process.env.SMBA_ALLOW_SEED !== "true") return;

  if (opsDataPresent) return;
  const [probe] = await db.select({ id: ipcs.id }).from(ipcs).limit(1);
  if (probe) {
    opsDataPresent = true;
    return;
  }
  if (!opsSeedPromise) {
    opsSeedPromise = runOpsSeed()
      .then(() => {
        opsDataPresent = true;
      })
      .catch((err) => {
        opsSeedPromise = null;
        throw err;
      });
  }
  return opsSeedPromise;
}

function addDays(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

async function runOpsSeed() {
  await ensureCommercialSeeded();

  const allProjects = await db.select().from(projects);
  const allContracts = await db.select().from(contracts);
  const allSuppliers = await db.select().from(suppliers);
  if (allProjects.length === 0) return;

  // 1. Seed 32 IPCs across the 8 projects (including paid, approved, submitted, draft, and 1 overdue)
  const existingIpcs = await db.select().from(ipcs).limit(1);
  if (existingIpcs.length === 0) {
    const statuses = ["paid", "paid", "approved", "submitted"] as const;
    const ipcRows: (typeof ipcs.$inferInsert)[] = [];
    let counter = 1;

    for (let pIdx = 0; pIdx < Math.min(8, allProjects.length); pIdx++) {
      const proj = allProjects[pIdx];
      const contract = allContracts.find((c) => c.projectId === proj.id) ?? allContracts[0];
      let cum = 0;
      for (let k = 0; k < 4; k++) {
        const cur = 450000 + pIdx * 80000 + k * 55000;
        const prev = cum;
        cum += cur;
        const advDed = Number((cur * 0.1).toFixed(2));
        const retDed = Number((cur * 0.1).toFixed(2));
        const netBeforeVat = Number((cur - advDed - retDed).toFixed(2));
        const vat = Number((netBeforeVat * 0.15).toFixed(2));
        const netPayable = Number((netBeforeVat + vat).toFixed(2));

        let status: string = statuses[k];
        let dueDate = addDays(-20 + k * 15);
        if (pIdx === 2 && k === 3) {
          status = "overdue";
          dueDate = addDays(-18); // Overdue IPC story!
        } else if (pIdx === 0 && k === 3) {
          status = "submitted";
        }

        ipcRows.push({
          ipcNo: `IPC-2026-${String(counter).padStart(3, "0")}`,
          projectId: proj.id,
          contractId: contract?.id ?? null,
          periodFrom: addDays(-120 + k * 30),
          periodTo: addDays(-91 + k * 30),
          ipcType: "interim",
          previousCumulative: prev.toFixed(2),
          currentAmount: cur.toFixed(2),
          cumulativeAmount: cum.toFixed(2),
          advanceDeduction: advDed.toFixed(2),
          retentionDeduction: retDed.toFixed(2),
          changeOrdersAmount: "0.00",
          netBeforeVat: netBeforeVat.toFixed(2),
          vatAmount: vat.toFixed(2),
          netPayable: netPayable.toFixed(2),
          paidAmount: status === "paid" ? netPayable.toFixed(2) : status === "overdue" ? (netPayable * 0.4).toFixed(2) : "0.00",
          dueDate,
          status,
        });
        counter++;
      }
    }

    const insertedIpcs = await db.insert(ipcs).values(ipcRows).returning();

    // Collections for paid & partial overdue IPCs
    const colRows = insertedIpcs
      .filter((i) => Number(i.paidAmount) > 0)
      .map((i, idx) => ({
        ipcId: i.id,
        projectId: i.projectId,
        paymentDate: addDays(-10 - idx * 3),
        amount: i.paidAmount,
        referenceNo: `TRF-SNB-${8800 + idx}`,
        paymentMethod: "bank_transfer",
      }));
    if (colRows.length > 0) await db.insert(collections).values(colRows);
  }

  // 2. Change Orders
  const existingCos = await db.select().from(changeOrders).limit(1);
  if (existingCos.length === 0) {
    await db.insert(changeOrders).values([
      {
        coNo: "CO-2026-01",
        projectId: allProjects[0].id,
        titleAr: "إضافة مظلات مواقف سيارات ومولد احتياطي إضافي",
        titleEn: "Add shaded parking canopies & backup generator",
        amount: "485000.00",
        timeExtensionDays: 21,
        status: "approved",
        reasonAr: "طلب المالك توسعة المواقف",
      },
      {
        coNo: "CO-2026-02",
        projectId: allProjects[1]?.id ?? allProjects[0].id,
        titleAr: "تعديل نظام مكافحة الحريق وفق اشتراطات الدفاع المدني المحدثة",
        titleEn: "Fire-fighting system upgrade per updated Civil Defense code",
        amount: "260000.00",
        timeExtensionDays: 14,
        status: "pending",
        reasonAr: "متطلب تنظيمي",
      },
      {
        coNo: "CO-2026-03",
        projectId: allProjects[2]?.id ?? allProjects[0].id,
        titleAr: "توريد وتركيب أرضيات إيبوكسي عالية التحمل للمستودع 3",
        titleEn: "Heavy-duty epoxy flooring for Warehouse #3",
        amount: "195000.00",
        timeExtensionDays: 10,
        status: "pending",
        reasonAr: "تعديل تشغيلي من العميل",
      },
    ]);
  }

  // 3. Documents & Serial Correspondence (with Google Drive URLs)
  const existingDocs = await db.select().from(documents).limit(1);
  if (existingDocs.length === 0) {
    const categories = ["contract", "drawing", "submittal", "ipc", "handover", "minutes"] as const;
    const docRows: (typeof documents.$inferInsert)[] = [];
    for (let i = 0; i < 24; i++) {
      const proj = allProjects[i % allProjects.length];
      const cat = categories[i % categories.length];
      docRows.push({
        projectId: proj.id,
        category: cat,
        titleAr: `${cat === "drawing" ? "مخطط تنفيذي" : cat === "submittal" ? "اعتماد مواد" : cat === "contract" ? "نسخة العقد الموقعة" : "وثيقة مشروع"} #${i + 1} – ${proj.code}`,
        titleEn: `Project Document #${i + 1} (${cat}) – ${proj.code}`,
        serialNo: `DOC-${proj.code}-${String(i + 1).padStart(3, "0")}`,
        revision: i % 3 === 0 ? "R2" : "R0",
        driveUrl: `https://drive.google.com/drive/folders/smba-demo-${proj.code.toLowerCase()}`,
        tags: `${cat},${proj.region ?? "الرياض"}`,
        uploadedByEmail: "pmo@demo.sa",
        openCount: (i * 3) % 14,
      });
    }
    await db.insert(documents).values(docRows);
  }

  const existingCorr = await db.select().from(correspondence).limit(1);
  if (existingCorr.length === 0) {
    await db.insert(correspondence).values([
      {
        projectId: allProjects[0].id,
        direction: "outgoing",
        serialNo: "SMBA-OUT-2026-001",
        subjectAr: "تقديم المستخلص الجاري رقم 4 للمراجعة والاعتماد",
        subjectEn: "Submission of Interim Payment Certificate #4",
        partyName: "شركة آفاق التعليمية",
        letterDate: addDays(-5),
        driveUrl: "https://drive.google.com/file/d/smba-out-001",
        status: "sent",
      },
      {
        projectId: allProjects[2]?.id ?? allProjects[0].id,
        direction: "incoming",
        serialNo: "SMBA-IN-2026-001",
        subjectAr: "ملاحظات الاستشاري على جدول توريد لوحات الكهرباء",
        subjectEn: "Consultant remarks on MDB delivery schedule",
        partyName: "مكتب دار الاستشارات الهندسية",
        letterDate: addDays(-3),
        driveUrl: "https://drive.google.com/file/d/smba-in-001",
        status: "received",
      },
      {
        projectId: allProjects[1]?.id ?? allProjects[0].id,
        direction: "outgoing",
        serialNo: "SMBA-OUT-2026-002",
        subjectAr: "طلب تمديد زمني 14 يوماً لأمر التغيير CO-2026-02",
        subjectEn: "14-day EOT request for Change Order CO-2026-02",
        partyName: "مجموعة النخبة التجارية",
        letterDate: addDays(-1),
        driveUrl: "https://drive.google.com/file/d/smba-out-002",
        status: "sent",
      },
    ]);
  }

  // 4. DOA Approvals Workflow (ProjectsManagement -> ProjectManager -> GeneralManager)
  const existingWf = await db.select().from(approvalsWorkflow).limit(1);
  if (existingWf.length === 0) {
    const [wf1] = await db
      .insert(approvalsWorkflow)
      .values({
        entityType: "ipc",
        entityId: 4,
        entityRef: "IPC-2026-004",
        projectId: allProjects[0].id,
        titleAr: "اعتماد المستخلص الجاري #4 – المجمع التعليمي",
        titleEn: "Approve IPC #4 – Educational Complex",
        amount: "588900.00",
        currentStep: 3, // Pending GeneralManager!
        status: "pending",
        requestedByEmail: "fin@demo.sa",
      })
      .returning();

    if (wf1) {
      await db.insert(approvalSteps).values([
        { workflowId: wf1.id, stepOrder: 1, roleCode: "ProjectsManagement", approverEmail: "pmo@demo.sa", decision: "approved", comment: "مطابق للكميات", decidedAt: new Date() },
        { workflowId: wf1.id, stepOrder: 2, roleCode: "ProjectManager", approverEmail: "pm@demo.sa", decision: "approved", comment: "معتمد فنياً", decidedAt: new Date() },
        { workflowId: wf1.id, stepOrder: 3, roleCode: "GeneralManager", decision: "pending" },
      ]);
    }

    const [wf2] = await db
      .insert(approvalsWorkflow)
      .values({
        entityType: "change_order",
        entityId: 2,
        entityRef: "CO-2026-02",
        projectId: allProjects[1]?.id ?? allProjects[0].id,
        titleAr: "اعتماد أمر التغيير CO-2026-02 (مكافحة الحريق)",
        titleEn: "Approve Change Order CO-2026-02 (Fire Fighting)",
        amount: "260000.00",
        currentStep: 2,
        status: "pending",
        requestedByEmail: "pmo@demo.sa",
      })
      .returning();

    if (wf2) {
      await db.insert(approvalSteps).values([
        { workflowId: wf2.id, stepOrder: 1, roleCode: "ProjectsManagement", approverEmail: "pmo@demo.sa", decision: "approved", decidedAt: new Date() },
        { workflowId: wf2.id, stepOrder: 2, roleCode: "ProjectManager", decision: "pending" },
        { workflowId: wf2.id, stepOrder: 3, roleCode: "GeneralManager", decision: "pending" },
      ]);
    }
  }

  // 5. Procurement RFQs & Quote Comparison
  const existingRfqs = await db.select().from(rfqs).limit(1);
  if (existingRfqs.length === 0 && allSuppliers.length >= 3) {
    const [r1] = await db
      .insert(rfqs)
      .values({
        rfqNo: "RFQ-2026-011",
        projectId: allProjects[0].id,
        titleAr: "توريد حديد تسليح 180 طن لمشروع المجمع التعليمي",
        titleEn: "Supply 180 Tons Rebar Steel – Educational Complex",
        dueDate: addDays(5),
        status: "comparing",
      })
      .returning();

    if (r1) {
      await db.insert(rfqQuotes).values([
        { rfqId: r1.id, supplierId: allSuppliers[0].id, quotedAmount: "468000.00", deliveryDays: 7, notes: "شامل التوصيل للموقع" },
        { rfqId: r1.id, supplierId: allSuppliers[1].id, quotedAmount: "482000.00", deliveryDays: 5, notes: "توريد فوري" },
        { rfqId: r1.id, supplierId: allSuppliers[2].id, quotedAmount: "475000.00", deliveryDays: 10 },
      ]);
    }
  }

  // 6. HR: 40 Employees & Labor (with Iqama expiry alerts)
  const existingEmps = await db.select().from(employees).limit(1);
  if (existingEmps.length === 0) {
    const roles = [
      { ar: "مهندس مدني", en: "Civil Engineer", dept: "SITE" },
      { ar: "مهندس كهرباء", en: "Electrical Engineer", dept: "SITE" },
      { ar: "مشرف موقع", en: "Site Supervisor", dept: "SITE" },
      { ar: "فني تكييف", en: "HVAC Technician", dept: "SITE" },
      { ar: "نجار مسلح", en: "Formwork Carpenter", dept: "SITE" },
      { ar: "حداد مسلح", en: "Steel Fixer", dept: "SITE" },
      { ar: "محاسب مشاريع", en: "Project Accountant", dept: "FIN" },
      { ar: "مراقب كميات", en: "Quantity Surveyor", dept: "PMO" },
    ];
    const empRows: (typeof employees.$inferInsert)[] = [];
    for (let i = 1; i <= 40; i++) {
      const r = roles[i % roles.length];
      const proj = allProjects[i % allProjects.length];
      const isSaudi = i % 3 === 0;
      const iqamaExp = i <= 3 ? addDays(14 + i * 5) : addDays(180 + i * 3); // 3 expiring iqamas!
      empRows.push({
        empNo: `EMP-${String(i).padStart(3, "0")}`,
        fullNameAr: `موظف تجريبي ${i} (${r.ar})`,
        fullNameEn: `Demo Staff ${i} (${r.en})`,
        nationality: isSaudi ? "سعودي" : "مقيم",
        jobTitleAr: r.ar,
        jobTitleEn: r.en,
        department: r.dept,
        assignedProjectId: proj.id,
        iqamaNumber: isSaudi ? null : `2400000${String(i).padStart(3, "0")}`,
        iqamaExpiry: isSaudi ? null : iqamaExp,
        insuranceExpiry: addDays(90 + i * 4),
        salary: String(4500 + (i % 6) * 1800),
        status: "active",
      });
    }
    await db.insert(employees).values(empRows);
  }

  // 7. Notifications (In-App + WhatsApp/Email simulation log)
  const existingNotifs = await db.select().from(notifications).limit(1);
  if (existingNotifs.length === 0) {
    await db.insert(notifications).values([
      {
        targetRole: "GeneralManager",
        channel: "in_app",
        titleAr: "موافقة معلقة: المستخلص الجاري IPC-2026-004",
        titleEn: "Pending GM Approval: IPC-2026-004",
        messageAr: "بانتظار اعتماد المدير العام بقيمة 588,900 ر.س",
        linkUrl: "/approvals",
      },
      {
        targetRole: "Finance",
        channel: "whatsapp",
        titleAr: "تنبيه مستخلص متأخر التحصيل",
        titleEn: "Overdue IPC Collection Alert",
        messageAr: "المستخلص الخاص بمشروع مستودعات الشرقية متأخر منذ 18 يوماً",
        linkUrl: "/ipcs",
      },
      {
        targetRole: "HR",
        channel: "email",
        titleAr: "تنبيه انتهاء إقامات (3 موظفين)",
        titleEn: "Iqama Expiry Alert (3 Employees)",
        messageAr: "تنتهي إقامات 3 عمال خلال أقل من 30 يوماً",
        linkUrl: "/hr",
      },
    ]);
  }
}
