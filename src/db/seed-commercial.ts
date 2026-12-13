import { db, tenders, quotations, boqItems, contractGuarantees, paymentSchedule, clients, contracts } from "@/db";
import { ensureMasterSeeded } from "./seed-master";

let commercialSeedPromise: Promise<void> | null = null;

export async function ensureCommercialSeeded() {
  // Seeding is an operator action, never something a request can trigger.
  // SMBA_ALLOW_SEED must be "true" (set only in demo/dev environments).
  if (process.env.SMBA_ALLOW_SEED !== "true") return;

  if (!commercialSeedPromise) {
    commercialSeedPromise = runCommercialSeed().catch((err) => {
      commercialSeedPromise = null;
      throw err;
    });
  }
  return commercialSeedPromise;
}

function addDaysIso(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

async function runCommercialSeed() {
  await ensureMasterSeeded();

  const allClients = await db.select().from(clients);
  const allContracts = await db.select().from(contracts);

  // 1. Tenders in all statuses
  const existingTenders = await db.select().from(tenders).limit(1);
  if (existingTenders.length === 0) {
    await db.insert(tenders).values([
      {
        tenderNo: "TND-2026-01",
        titleAr: "إنشاء مركز طبي متكامل – حي النرجس",
        titleEn: "Integrated Medical Center Construction – Al-Narjis",
        clientId: allClients[9]?.id ?? allClients[0]?.id,
        sector: "private",
        region: "الرياض",
        submissionDeadline: addDaysIso(14),
        estimatedValue: "16500000.00",
        status: "under_study",
      },
      {
        tenderNo: "TND-2026-02",
        titleAr: "توريد وتركيب أنظمة تكييف مركزي لمستودعات الشرق",
        titleEn: "Central HVAC Supply & Installation – Eastern Warehouses",
        clientId: allClients[2]?.id ?? allClients[0]?.id,
        sector: "private",
        region: "الدمام",
        submissionDeadline: addDaysIso(7),
        estimatedValue: "4200000.00",
        status: "submitted",
      },
      {
        tenderNo: "TND-2026-03",
        titleAr: "توسعة مبنى الإدارة العامة وتشطيب الواجهات",
        titleEn: "HQ Building Expansion & Facade Fit-out",
        clientId: allClients[1]?.id ?? allClients[0]?.id,
        sector: "private",
        region: "الرياض",
        submissionDeadline: addDaysIso(-20),
        estimatedValue: "8900000.00",
        status: "won",
      },
      {
        tenderNo: "TND-2026-04",
        titleAr: "أعمال صيانة شبكات المياه – قطاع الشمال",
        titleEn: "Water Network Maintenance – North Sector",
        clientId: allClients[5]?.id ?? allClients[0]?.id,
        sector: "semi_gov",
        region: "الرياض",
        submissionDeadline: addDaysIso(-35),
        estimatedValue: "7400000.00",
        status: "lost",
      },
      {
        tenderNo: "TND-2026-05",
        titleAr: "تشطيب معرض سيارات جديد – طريق المدينة",
        titleEn: "New Automotive Showroom Fit-out – Madinah Rd",
        clientId: allClients[4]?.id ?? allClients[0]?.id,
        sector: "private",
        region: "جدة",
        submissionDeadline: addDaysIso(-10),
        estimatedValue: "5300000.00",
        status: "cancelled",
      },
      {
        tenderNo: "TND-2026-06",
        titleAr: "إنشاء مدرسة دولية – حي الياسمين",
        titleEn: "International School Construction – Al-Yasmin",
        clientId: allClients[0]?.id,
        sector: "private",
        region: "الرياض",
        submissionDeadline: addDaysIso(25),
        estimatedValue: "21000000.00",
        status: "under_study",
      },
    ]);
  }

  // 2. Quotations + Hierarchical BOQ Items
  const existingQuotes = await db.select().from(quotations).limit(1);
  if (existingQuotes.length === 0) {
    const allTenders = await db.select().from(tenders);
    const [q1] = await db
      .insert(quotations)
      .values({
        quoteNo: "QT-2026-001",
        version: 1,
        tenderId: allTenders[2]?.id ?? null,
        clientId: allClients[1]?.id ?? null,
        titleAr: "عرض سعر: توسعة مبنى الإدارة العامة وتشطيب الواجهات",
        titleEn: "Quotation: HQ Building Expansion & Facade Fit-out",
        overheadPct: "8.00",
        profitPct: "12.00",
        contingencyPct: "3.00",
        vatPct: "15.00",
        subtotalCost: "7235772.36",
        totalBeforeVat: "8900000.00",
        vatAmount: "1335000.00",
        grandTotal: "10235000.00",
        status: "submitted",
      })
      .returning();

    if (q1) {
      const [sec1] = await db
        .insert(boqItems)
        .values({
          quotationId: q1.id,
          itemCode: "01",
          descriptionAr: "الأعمال المدنية والإنشائية",
          descriptionEn: "Civil & Structural Works",
          unit: "مقطوعية",
          quantity: "1",
          unitPrice: "0",
          totalPrice: "4250000.00",
          isSection: true,
          sortOrder: 1,
        })
        .returning();

      await db.insert(boqItems).values([
        {
          quotationId: q1.id,
          parentId: sec1?.id ?? null,
          itemCode: "01.01",
          descriptionAr: "توريد وصب خرسانة مسلحة للأساسات والأعمدة (C40)",
          descriptionEn: "Supply & pour reinforced concrete C40 for foundations & columns",
          unit: "م³",
          quantity: "1200",
          materialsCost: "950.00",
          laborCost: "350.00",
          equipmentCost: "200.00",
          subcontractCost: "0",
          expensesCost: "100.00",
          unitPrice: "1600.00",
          totalPrice: "1920000.00",
          isSection: false,
          sortOrder: 2,
        },
        {
          quotationId: q1.id,
          parentId: sec1?.id ?? null,
          itemCode: "01.02",
          descriptionAr: "توريد وتركيب واجهات زجاجية مزدوجة (Curtain Wall)",
          descriptionEn: "Double-glazed curtain wall facade supply & installation",
          unit: "م²",
          quantity: "1550",
          materialsCost: "900.00",
          laborCost: "250.00",
          equipmentCost: "100.00",
          subcontractCost: "200.00",
          expensesCost: "50.00",
          unitPrice: "1503.23",
          totalPrice: "2330000.00",
          isSection: false,
          sortOrder: 3,
        },
      ]);

      const [sec2] = await db
        .insert(boqItems)
        .values({
          quotationId: q1.id,
          itemCode: "02",
          descriptionAr: "الأعمال الكهروميكانيكية (MEP)",
          descriptionEn: "MEP Works (HVAC, Electrical, Plumbing)",
          unit: "مقطوعية",
          quantity: "1",
          unitPrice: "0",
          totalPrice: "4650000.00",
          isSection: true,
          sortOrder: 4,
        })
        .returning();

      await db.insert(boqItems).values([
        {
          quotationId: q1.id,
          parentId: sec2?.id ?? null,
          itemCode: "02.01",
          descriptionAr: "توريد وتركيب وحدات تكييف مركزي VRF مع مجاري الهواء",
          descriptionEn: "Supply & install VRF central HVAC units with ducting",
          unit: "طن تبريد",
          quantity: "180",
          materialsCost: "9500.00",
          laborCost: "2500.00",
          equipmentCost: "1000.00",
          subcontractCost: "1500.00",
          expensesCost: "500.00",
          unitPrice: "15000.00",
          totalPrice: "2700000.00",
          isSection: false,
          sortOrder: 5,
        },
        {
          quotationId: q1.id,
          parentId: sec2?.id ?? null,
          itemCode: "02.02",
          descriptionAr: "تمديدات كهربائية رئيسية ولوحات توزيع وإنارة ذكية",
          descriptionEn: "Main electrical cabling, MDB/SMDB panels & smart lighting",
          unit: "مقطوعية",
          quantity: "1",
          materialsCost: "1100000.00",
          laborCost: "450000.00",
          equipmentCost: "150000.00",
          subcontractCost: "150000.00",
          expensesCost: "100000.00",
          unitPrice: "1950000.00",
          totalPrice: "1950000.00",
          isSection: false,
          sortOrder: 6,
        },
      ]);
    }
  }

  // 3. Guarantees & Insurance Policies (including 30/60/90 day expiry alerts!)
  const existingGuarantees = await db.select().from(contractGuarantees).limit(1);
  if (existingGuarantees.length === 0 && allContracts.length > 0) {
    await db.insert(contractGuarantees).values([
      {
        contractId: allContracts[0]?.id,
        projectId: allContracts[0]?.projectId,
        guaranteeType: "performance",
        referenceNo: "LG-SNB-2026-101",
        issuerBank: "البنك الأهلي السعودي (SNB)",
        amount: "725000.00",
        issueDate: addDaysIso(-340),
        expiryDate: addDaysIso(18), // < 30 days critical alert!
        status: "expiring_soon",
        notes: "ضمان حسن تنفيذ 5% — يتطلب تمديد قبل الانتهاء",
      },
      {
        contractId: allContracts[1]?.id ?? allContracts[0]?.id,
        projectId: allContracts[1]?.projectId,
        guaranteeType: "advance_payment",
        referenceNo: "LG-RJHI-2026-204",
        issuerBank: "مصرف الراجحي",
        amount: "620000.00",
        issueDate: addDaysIso(-280),
        expiryDate: addDaysIso(42), // 30-60 days warning!
        status: "expiring_soon",
        notes: "ضمان الدفعة المقدمة 10%",
      },
      {
        contractId: allContracts[2]?.id ?? allContracts[0]?.id,
        projectId: allContracts[2]?.projectId,
        guaranteeType: "insurance",
        referenceNo: "POL-TAW-2026-330",
        issuerBank: "التعاونية للتأمين",
        amount: "4800000.00",
        issueDate: addDaysIso(-300),
        expiryDate: addDaysIso(75), // 60-90 days notice!
        status: "active",
        notes: "تأمين جميع أخطار المقاولين (CAR)",
      },
      {
        contractId: allContracts[3]?.id ?? allContracts[0]?.id,
        projectId: allContracts[3]?.projectId,
        guaranteeType: "performance",
        referenceNo: "LG-INMA-2026-412",
        issuerBank: "مصرف الإنماء",
        amount: "910000.00",
        issueDate: addDaysIso(-120),
        expiryDate: addDaysIso(240),
        status: "active",
      },
      {
        contractId: allContracts[4]?.id ?? allContracts[0]?.id,
        projectId: allContracts[4]?.projectId,
        guaranteeType: "maintenance",
        referenceNo: "LG-SAB-2026-508",
        issuerBank: "بنك الأول (SAB)",
        amount: "470000.00",
        issueDate: addDaysIso(-200),
        expiryDate: addDaysIso(11), // < 30 days critical!
        status: "expiring_soon",
        notes: "ضمان صيانة سنة بعد الاستلام الابتدائي",
      },
      {
        contractId: allContracts[5]?.id ?? allContracts[0]?.id,
        projectId: allContracts[5]?.projectId,
        guaranteeType: "performance",
        referenceNo: "LG-RIBL-2026-619",
        issuerBank: "بنك الرياض",
        amount: "565000.00",
        issueDate: addDaysIso(-90),
        expiryDate: addDaysIso(310),
        status: "active",
      },
    ]);
  }

  // 4. Payment Schedule for first 2 contracts
  const existingPS = await db.select().from(paymentSchedule).limit(1);
  if (existingPS.length === 0 && allContracts.length > 0) {
    await db.insert(paymentSchedule).values([
      {
        contractId: allContracts[0].id,
        milestoneAr: "دفعة مقدمة عند توقيع العقد",
        milestoneEn: "Advance Payment on Signing",
        percentage: "10.00",
        amount: "1450000.00",
        dueDate: addDaysIso(-150),
        status: "paid",
      },
      {
        contractId: allContracts[0].id,
        milestoneAr: "مستخلص إنجاز 50% من الأعمال الإنشائية",
        milestoneEn: "50% Structural Completion IPC",
        percentage: "40.00",
        amount: "5800000.00",
        dueDate: addDaysIso(-30),
        status: "billed",
      },
      {
        contractId: allContracts[0].id,
        milestoneAr: "الاستلام الابتدائي للمشروع",
        milestoneEn: "Initial Handover Milestone",
        percentage: "40.00",
        amount: "5800000.00",
        dueDate: addDaysIso(180),
        status: "pending",
      },
      {
        contractId: allContracts[0].id,
        milestoneAr: "إفراج محجوز الضمان عند الاستلام النهائي",
        milestoneEn: "Retention Release at Final Handover",
        percentage: "10.00",
        amount: "1450000.00",
        dueDate: addDaysIso(365),
        status: "pending",
      },
    ]);
  }
}
