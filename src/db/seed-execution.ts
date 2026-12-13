import { db, projects, wbsTasks, progressEntries, dailyReports, risksIssues, handovers, punchItems } from "@/db";
import { ensureMasterSeeded } from "./seed-master";

let execSeedPromise: Promise<void> | null = null;

export async function ensureExecutionSeeded() {
  // Seeding is an operator action, never something a request can trigger.
  // SMBA_ALLOW_SEED must be "true" (set only in demo/dev environments).
  if (process.env.SMBA_ALLOW_SEED !== "true") return;

  if (!execSeedPromise) {
    execSeedPromise = runExecSeed().catch((err) => {
      execSeedPromise = null;
      throw err;
    });
  }
  return execSeedPromise;
}

async function runExecSeed() {
  await ensureMasterSeeded();

  const allProjects = await db.select().from(projects);
  if (allProjects.length === 0) return;

  // 1. WBS Tasks & Milestones
  const existingWbs = await db.select().from(wbsTasks).limit(1);
  if (existingWbs.length === 0) {
    const wbsRows: {
      projectId: number;
      code: string;
      titleAr: string;
      titleEn: string;
      startDate: string;
      endDate: string;
      plannedPct: number;
      actualPct: number;
      isMilestone: boolean;
      status: string;
      sortOrder: number;
    }[] = [];

    for (const proj of allProjects.slice(0, 4)) {
      const isDelayed = proj.ragStatus === "red";
      wbsRows.push(
        {
          projectId: proj.id,
          code: "1.0",
          titleAr: "أعمال الحفر والأساسات والخرسانات",
          titleEn: "Excavation, Foundations & Substructure",
          startDate: "2026-01-15",
          endDate: "2026-04-30",
          plannedPct: 100,
          actualPct: 100,
          isMilestone: false,
          status: "completed",
          sortOrder: 1,
        },
        {
          projectId: proj.id,
          code: "2.0",
          titleAr: "الهيكل الإنشائي وأعمال المباني",
          titleEn: "Superstructure & Masonry Works",
          startDate: "2026-04-01",
          endDate: "2026-08-30",
          plannedPct: 90,
          actualPct: isDelayed ? 58 : 88,
          isMilestone: false,
          status: isDelayed ? "delayed" : "in_progress",
          sortOrder: 2,
        },
        {
          projectId: proj.id,
          code: "M1",
          titleAr: "معلم: إنهاء الهيكل الخرساني",
          titleEn: "Milestone: Structural Completion",
          startDate: "2026-08-30",
          endDate: "2026-08-30",
          plannedPct: 100,
          actualPct: isDelayed ? 60 : 95,
          isMilestone: true,
          status: isDelayed ? "delayed" : "in_progress",
          sortOrder: 3,
        },
        {
          projectId: proj.id,
          code: "3.0",
          titleAr: "الأعمال الكهروميكانيكية (MEP)",
          titleEn: "MEP Rough-in & Equipment Installation",
          startDate: "2026-07-01",
          endDate: "2026-11-30",
          plannedPct: 60,
          actualPct: isDelayed ? 28 : 55,
          isMilestone: false,
          status: isDelayed ? "delayed" : "in_progress",
          sortOrder: 4,
        },
        {
          projectId: proj.id,
          code: "4.0",
          titleAr: "التشطيبات المعمارية والاختبارات",
          titleEn: "Architectural Finishing & Commissioning",
          startDate: "2026-10-01",
          endDate: "2027-02-28",
          plannedPct: 25,
          actualPct: isDelayed ? 5 : 22,
          isMilestone: false,
          status: "in_progress",
          sortOrder: 5,
        }
      );
    }
    await db.insert(wbsTasks).values(wbsRows);
  }

  // 2. S-Curve Progress Entries
  const existingProg = await db.select().from(progressEntries).limit(1);
  if (existingProg.length === 0) {
    const months = ["يناير", "فبراير", "مارس", "أبريل", "مايو", "يونيو", "يوليو", "أغسطس"];
    const progRows: {
      projectId: number;
      periodLabel: string;
      plannedPct: number;
      actualPct: number;
      sortOrder: number;
    }[] = [];

    for (const proj of allProjects.slice(0, 4)) {
      const isDelayed = proj.ragStatus === "red";
      const plannedCurve = [8, 16, 26, 38, 50, 62, 74, 85];
      const actualCurve = isDelayed
        ? [7, 13, 19, 25, 30, 32, 34, 36]
        : [8, 17, 27, 39, 52, 64, 72, 82];

      months.forEach((m, idx) => {
        progRows.push({
          projectId: proj.id,
          periodLabel: m,
          plannedPct: plannedCurve[idx],
          actualPct: actualCurve[idx],
          sortOrder: idx + 1,
        });
      });
    }
    await db.insert(progressEntries).values(progRows);
  }

  // 3. Daily Site Reports
  const existingDr = await db.select().from(dailyReports).limit(1);
  if (existingDr.length === 0) {
    await db.insert(dailyReports).values([
      {
        projectId: allProjects[0].id,
        reportNo: "DR-01-104",
        reportDate: new Date().toISOString().slice(0, 10),
        weather: "صحو – 31°م",
        laborCount: 28,
        equipmentCount: 5,
        workSummaryAr: "استكمال صب أعمدة الدور الثاني وتمديد مواسير التكييف المركزي في الجناح الشرقي.",
        workSummaryEn: "Completed 2nd floor column pouring and VRF ducting rough-in in East Wing.",
        notes: "لا توجد حوادث سلامة – تم التفتيش من الاستشاري.",
        createdByEmail: "eng@demo.sa",
        status: "approved",
      },
      {
        projectId: allProjects[1]?.id ?? allProjects[0].id,
        reportNo: "DR-02-078",
        reportDate: new Date().toISOString().slice(0, 10),
        weather: "صحو – 30°م",
        laborCount: 19,
        equipmentCount: 3,
        workSummaryAr: "تركيب ألواح الجبس بورد في الطابق الثالث وأعمال العزل المائي للسطح.",
        workSummaryEn: "Gypsum board installation on 3rd floor and roof waterproofing works.",
        createdByEmail: "eng@demo.sa",
        status: "submitted",
      },
      {
        projectId: allProjects[2]?.id ?? allProjects[0].id,
        reportNo: "DR-03-045",
        reportDate: new Date().toISOString().slice(0, 10),
        weather: "رياح خفيفة – 33°م",
        laborCount: 14,
        equipmentCount: 2,
        workSummaryAr: "معالجة تأخر توريد لوحات الكهرباء الرئيسية واستكمال أعمال الدهان الإيبوكسي للمستودع رقم 2.",
        workSummaryEn: "Addressing MDB panel delivery delay; epoxy flooring in Warehouse #2.",
        notes: "تنبيه: نقص في كوادر اللحام يؤثر على الجدول الزمني.",
        createdByEmail: "pm@demo.sa",
        status: "submitted",
      },
    ]);
  }

  // 4. Risks & Issues
  const existingRisks = await db.select().from(risksIssues).limit(1);
  if (existingRisks.length === 0) {
    await db.insert(risksIssues).values([
      {
        projectId: allProjects[2]?.id ?? allProjects[0].id,
        titleAr: "تأخر توريد لوحات التوزيع الرئيسية (MDB) من المورد",
        titleEn: "Delay in Main Distribution Board (MDB) delivery",
        severity: "high",
        mitigationAr: "تفعيل مورد بديل معتمد وتجزئة التوريد على دفعتين.",
        status: "open",
      },
      {
        projectId: allProjects[0].id,
        titleAr: "تحديث مخططات التكييف في قاعة المؤتمرات",
        titleEn: "HVAC shop drawing revision for conference hall",
        severity: "medium",
        mitigationAr: "عقد اجتماع تنسيقي مع الاستشاري واعتماد المخطط المعدل.",
        status: "mitigated",
      },
    ]);
  }

  // 5. Handovers & Punch List
  const existingHandovers = await db.select().from(handovers).limit(1);
  if (existingHandovers.length === 0) {
    const [ho] = await db
      .insert(handovers)
      .values({
        projectId: allProjects[0].id,
        handoverType: "partial",
        handoverDate: new Date().toISOString().slice(0, 10),
        status: "in_review",
        notes: "استلام جزئي للجناح الإداري الأرضي",
      })
      .returning();

    if (ho) {
      await db.insert(punchItems).values([
        {
          handoverId: ho.id,
          projectId: allProjects[0].id,
          location: "الدور الأرضي – المدخل الرئيسي",
          descriptionAr: "تعديل وزنية باب الزجاج المزدوج وتثبيت المقبض",
          severity: "minor",
          status: "open",
        },
        {
          handoverId: ho.id,
          projectId: allProjects[0].id,
          location: "غرفة الكهرباء الفرعية",
          descriptionAr: "تركيب ملصقات تعريف القواطع وفق المخطط المعتمد",
          severity: "major",
          status: "rectified",
        },
      ]);
    }
  }
}
