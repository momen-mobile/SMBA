import { eq } from "drizzle-orm";
import {
  db,
  clients,
  suppliers,
  subcontractors,
  projects,
  contracts,
  projectMembers,
  users,
} from "@/db";
import { ensureAuthSeeded } from "./seed-auth";

let masterSeedPromise: Promise<void> | null = null;

export async function ensureMasterSeeded() {
  // Seeding is an operator action, never something a request can trigger.
  // SMBA_ALLOW_SEED must be "true" (set only in demo/dev environments).
  if (process.env.SMBA_ALLOW_SEED !== "true") return;

  if (!masterSeedPromise) {
    masterSeedPromise = runMasterSeed().catch((err) => {
      masterSeedPromise = null;
      throw err;
    });
  }
  return masterSeedPromise;
}

async function runMasterSeed() {
  await ensureAuthSeeded();

  // 1. Clients (~10 realistic Saudi demo clients)
  const existingClients = await db.select().from(clients).limit(1);
  if (existingClients.length === 0) {
    await db.insert(clients).values([
      {
        code: "CL-001",
        nameAr: "شركة آفاق التعليمية",
        nameEn: "Afaq Education Co.",
        sector: "private",
        contactName: "أ. فهد السبيعي",
        phone: "+966114001001",
        email: "projects@afaq-edu.demo.sa",
        city: "الرياض",
        vatNumber: "310000000000003",
      },
      {
        code: "CL-002",
        nameAr: "مجموعة النخبة التجارية",
        nameEn: "Al-Nokhba Commercial Group",
        sector: "private",
        contactName: "م. بندر المطيري",
        phone: "+966114001002",
        email: "dev@nokhba.demo.sa",
        city: "الرياض",
        vatNumber: "310000000000013",
      },
      {
        code: "CL-003",
        nameAr: "شركة الشرق للإمداد واللوجستيات",
        nameEn: "Al-Sharq Logistics Co.",
        sector: "private",
        contactName: "أ. سامي الغامدي",
        phone: "+966138001003",
        email: "ops@sharq-log.demo.sa",
        city: "الدمام",
        vatNumber: "310000000000023",
      },
      {
        code: "CL-004",
        nameAr: "الشركة الوطنية للتطوير العقاري",
        nameEn: "National Real Estate Dev Co.",
        sector: "private",
        contactName: "م. عادل الزهراني",
        phone: "+966114001004",
        email: "pmo@nred.demo.sa",
        city: "الرياض",
        vatNumber: "310000000000033",
      },
      {
        code: "CL-005",
        nameAr: "شركة الخليج للسيارات والمعارض",
        nameEn: "Gulf Auto Showrooms Co.",
        sector: "private",
        contactName: "أ. راشد العنزي",
        phone: "+966126001005",
        email: "facilities@gulfauto.demo.sa",
        city: "جدة",
        vatNumber: "310000000000043",
      },
      {
        code: "CL-006",
        nameAr: "شركة المرافق الوطنية للمياه",
        nameEn: "National Water Facilities Co.",
        sector: "semi_gov",
        contactName: "م. سعد الحارثي",
        phone: "+966138001006",
        email: "tenders@nwf.demo.sa",
        city: "الخبر",
        vatNumber: "310000000000053",
      },
      {
        code: "CL-007",
        nameAr: "شركة الضيافة المتحدة",
        nameEn: "United Hospitality Co.",
        sector: "private",
        contactName: "أ. وليد القرني",
        phone: "+966125001007",
        email: "eng@uhc.demo.sa",
        city: "مكة المكرمة",
        vatNumber: "310000000000063",
      },
      {
        code: "CL-008",
        nameAr: "أمانة المشاريع الإقليمية",
        nameEn: "Regional Projects Authority",
        sector: "government",
        contactName: "م. ناصر الشهري",
        phone: "+966172001008",
        email: "contracts@rpa.demo.sa",
        city: "أبها",
        vatNumber: "310000000000073",
      },
      {
        code: "CL-009",
        nameAr: "شركة الخزف والصناعات المتقدمة",
        nameEn: "Advanced Ceramics & Industry Co.",
        sector: "private",
        contactName: "أ. ماجد التميمي",
        phone: "+966114001009",
        email: "warehouses@aci.demo.sa",
        city: "الرياض",
        vatNumber: "310000000000083",
      },
      {
        code: "CL-010",
        nameAr: "مجموعة الرؤية للاستثمار الطبي",
        nameEn: "Vision Medical Investment Group",
        sector: "private",
        contactName: "د. عبدالله الرشيد",
        phone: "+966114001010",
        email: "projects@visionmed.demo.sa",
        city: "الرياض",
        vatNumber: "310000000000093",
      },
    ]);
  }

  // 2. Suppliers (~10 demo suppliers)
  const existingSuppliers = await db.select().from(suppliers).limit(1);
  if (existingSuppliers.length === 0) {
    await db.insert(suppliers).values([
      {
        code: "SUP-001",
        nameAr: "شركة اليمامة للحديد والصلب",
        nameEn: "Al-Yamamah Steel Co.",
        category: "materials",
        contactName: "أ. فيصل الحربي",
        phone: "+966112002001",
        email: "sales@yamamah-steel.demo.sa",
        city: "الرياض",
        rating: 5,
      },
      {
        code: "SUP-002",
        nameAr: "مصنع الرياض للخرسانة الجاهزة",
        nameEn: "Riyadh Ready-Mix Concrete",
        category: "materials",
        contactName: "أ. تركي الدوسري",
        phone: "+966112002002",
        email: "orders@riyadh-rmc.demo.sa",
        city: "الرياض",
        rating: 5,
      },
      {
        code: "SUP-003",
        nameAr: "شركة الكابلات والأنظمة الكهربائية",
        nameEn: "Saudi Cables & Electrical Systems",
        category: "mep",
        contactName: "م. عمر البقمي",
        phone: "+966126002003",
        email: "quotes@sces.demo.sa",
        city: "جدة",
        rating: 4,
      },
      {
        code: "SUP-004",
        nameAr: "شركة التبريد المركزي والتكييف",
        nameEn: "Central HVAC & Cooling Co.",
        category: "mep",
        contactName: "م. حسام الجهني",
        phone: "+966112002004",
        email: "mep@centralhvac.demo.sa",
        city: "الرياض",
        rating: 5,
      },
      {
        code: "SUP-005",
        nameAr: "معارض الرخام والبورسلان الحديث",
        nameEn: "Modern Marble & Porcelain",
        category: "finishing",
        contactName: "أ. زياد السديري",
        phone: "+966112002005",
        email: "b2b@modernmarble.demo.sa",
        city: "الرياض",
        rating: 4,
      },
      {
        code: "SUP-006",
        nameAr: "شركة المصاعد الخليجية",
        nameEn: "Gulf Elevators & Escalators",
        category: "mep",
        contactName: "م. إياد العتيبي",
        phone: "+966138002006",
        email: "projects@gulfelev.demo.sa",
        city: "الدمام",
        rating: 4,
      },
      {
        code: "SUP-007",
        nameAr: "مؤسسة الأمان لمعدات السلامة",
        nameEn: "Al-Aman Safety & PPE",
        category: "services",
        contactName: "أ. بدر السالم",
        phone: "+966112002007",
        email: "supply@alaman-ppe.demo.sa",
        city: "الرياض",
        rating: 5,
      },
      {
        code: "SUP-008",
        nameAr: "شركة تأجير المعدات الثقيلة",
        nameEn: "Heavy Fleet Rentals Co.",
        category: "equipment",
        contactName: "أ. سالم المري",
        phone: "+966138002008",
        email: "dispatch@heavyfleet.demo.sa",
        city: "الخبر",
        rating: 4,
      },
      {
        code: "SUP-009",
        nameAr: "مصنع الجزيرة للألمنيوم والزجاج",
        nameEn: "Al-Jazeera Aluminum & Glass",
        category: "finishing",
        contactName: "م. يوسف الشمري",
        phone: "+966112002009",
        email: "facades@jazeera-alu.demo.sa",
        city: "الرياض",
        rating: 4,
      },
      {
        code: "SUP-010",
        nameAr: "شركة الدهانات والعوازل المتطورة",
        nameEn: "Advanced Paints & Insulation",
        category: "finishing",
        contactName: "أ. نايف القحطاني",
        phone: "+966126002010",
        email: "sales@advpaints.demo.sa",
        city: "جدة",
        rating: 5,
      },
    ]);
  }

  // 3. Subcontractors (~6 demo subcontractors)
  const existingSubs = await db.select().from(subcontractors).limit(1);
  if (existingSubs.length === 0) {
    await db.insert(subcontractors).values([
      {
        code: "SUB-001",
        nameAr: "مؤسسة التكامل للأعمال الكهربائية",
        nameEn: "Al-Takamul Electrical Contracting",
        specialtyAr: "أعمال الكهرباء والإنارة والتيار الخفيف",
        specialtyEn: "Electrical, Lighting & Low Current",
        contactName: "م. رائد المالكي",
        phone: "+966501003001",
        email: "info@takamul-elec.demo.sa",
        city: "الرياض",
        rating: 5,
      },
      {
        code: "SUB-002",
        nameAr: "شركة النسيم للتكييف والسباكة",
        nameEn: "Al-Naseem HVAC & Plumbing",
        specialtyAr: "أعمال التكييف المركزي والسباكة ومكافحة الحريق",
        specialtyEn: "Central HVAC, Plumbing & Fire Fighting",
        contactName: "م. طلال الغامدي",
        phone: "+966501003002",
        email: "mep@naseem.demo.sa",
        city: "الرياض",
        rating: 4,
      },
      {
        code: "SUB-003",
        nameAr: "مؤسسة الإتقان للواجهات والكلادينج",
        nameEn: "Al-Itqan Facades & Cladding",
        specialtyAr: "توريد وتركيب واجهات الزجاج والكلادينج",
        specialtyEn: "Curtain Walls & Cladding Facades",
        contactName: "أ. مهند الحازمي",
        phone: "+966501003003",
        email: "facades@itqan.demo.sa",
        city: "جدة",
        rating: 4,
      },
      {
        code: "SUB-004",
        nameAr: "مؤسسة البنيان لأعمال العظم واللياسة",
        nameEn: "Al-Bunyan Structural & Plaster",
        specialtyAr: "أعمال الخرسانة والمباني واللياسة",
        specialtyEn: "Concrete, Masonry & Plastering",
        contactName: "أ. سلطان السهلي",
        phone: "+966501003004",
        email: "ops@bunyan.demo.sa",
        city: "الرياض",
        rating: 5,
      },
      {
        code: "SUB-005",
        nameAr: "شركة الرواق للجبس والدهانات والديكور",
        nameEn: "Al-Riwaq Gypsum & Fit-out",
        specialtyAr: "أسقف جبسية ودهانات وتشطيبات داخلية",
        specialtyEn: "Gypsum Ceilings, Painting & Interior Fit-out",
        contactName: "أ. كريم البلوي",
        phone: "+966501003005",
        email: "fitout@riwaq.demo.sa",
        city: "الدمام",
        rating: 4,
      },
      {
        code: "SUB-006",
        nameAr: "مؤسسة العزل المتكامل",
        nameEn: "Integrated Waterproofing Est.",
        specialtyAr: "العزل المائي والحراري والإيبوكسي",
        specialtyEn: "Waterproofing, Thermal & Epoxy",
        contactName: "أ. حمدان اليامي",
        phone: "+966501003006",
        email: "tech@integrated-wp.demo.sa",
        city: "الخبر",
        rating: 5,
      },
    ]);
  }

  // 4. Ensure all 8 concurrent active projects exist
  const existingProjects = await db.select().from(projects);
  const existingCodes = new Set(existingProjects.map((p) => p.code));

  const targetProjects = [
    {
      code: "PRJ-2026-04",
      nameAr: "برج الملز السكني التجاري – الرياض",
      nameEn: "Al-Malaz Residential & Commercial Tower – Riyadh",
      clientNameAr: "الشركة الوطنية للتطوير العقاري",
      clientNameEn: "National Real Estate Dev Co.",
      sector: "private",
      region: "الرياض",
      category: "مباني",
      status: "active",
      ragStatus: "green",
      progressPct: 58,
      plannedPct: 55,
      contractValue: "18200000.00",
      budgetCost: "14750000.00",
      actualCost: "8400000.00",
      expectedProfit: "3450000.00",
      startDate: "2026-01-05",
      endDate: "2027-06-30",
    },
    {
      code: "PRJ-2026-05",
      nameAr: "معرض ومركز صيانة سيارات – جدة",
      nameEn: "Automotive Showroom & Service Center – Jeddah",
      clientNameAr: "شركة الخليج للسيارات والمعارض",
      clientNameEn: "Gulf Auto Showrooms Co.",
      sector: "private",
      region: "جدة",
      category: "تشطيبات وكهروميكانيكا",
      status: "active",
      ragStatus: "green",
      progressPct: 76,
      plannedPct: 72,
      contractValue: "9400000.00",
      budgetCost: "7600000.00",
      actualCost: "5800000.00",
      expectedProfit: "1800000.00",
      startDate: "2025-11-01",
      endDate: "2026-10-30",
    },
    {
      code: "PRJ-2026-06",
      nameAr: "محطة ضخ وإمداد مياه – الخبر",
      nameEn: "Water Supply & Pumping Station Works – Khobar",
      clientNameAr: "شركة المرافق الوطنية للمياه",
      clientNameEn: "National Water Facilities Co.",
      sector: "semi_gov",
      region: "الخبر",
      category: "كهروميكانيكا وبنية تحتية",
      status: "active",
      ragStatus: "amber",
      progressPct: 41,
      plannedPct: 50,
      contractValue: "11300000.00",
      budgetCost: "9200000.00",
      actualCost: "4100000.00",
      expectedProfit: "2100000.00",
      startDate: "2026-02-15",
      endDate: "2027-02-15",
    },
    {
      code: "PRJ-2026-07",
      nameAr: "تطوير وتشطيب أجنحة ضيافة – مكة المكرمة",
      nameEn: "Hospitality Suites Fit-out & MEP – Makkah",
      clientNameAr: "شركة الضيافة المتحدة",
      clientNameEn: "United Hospitality Co.",
      sector: "private",
      region: "مكة المكرمة",
      category: "تشطيبات",
      status: "active",
      ragStatus: "green",
      progressPct: 82,
      plannedPct: 80,
      contractValue: "7600000.00",
      budgetCost: "6150000.00",
      actualCost: "5050000.00",
      expectedProfit: "1450000.00",
      startDate: "2025-10-10",
      endDate: "2026-09-15",
    },
    {
      code: "PRJ-2026-08",
      nameAr: "إعادة تأهيل واجهات وصيانة مبانٍ – أبها",
      nameEn: "Facade Rehabilitation & Maintenance – Abha",
      clientNameAr: "أمانة المشاريع الإقليمية",
      clientNameEn: "Regional Projects Authority",
      sector: "government",
      region: "أبها",
      category: "صيانة",
      status: "active",
      ragStatus: "green",
      progressPct: 63,
      plannedPct: 60,
      contractValue: "5100000.00",
      budgetCost: "4150000.00",
      actualCost: "2600000.00",
      expectedProfit: "950000.00",
      startDate: "2026-01-20",
      endDate: "2026-12-31",
    },
  ];

  const toInsert = targetProjects.filter((p) => !existingCodes.has(p.code));
  if (toInsert.length > 0) {
    await db.insert(projects).values(toInsert);
  }

  // 5. Ensure 8 contracts exist linked to the 8 projects
  const existingContracts = await db.select().from(contracts).limit(1);
  if (existingContracts.length === 0) {
    const allProjects = await db.select().from(projects);
    const allClients = await db.select().from(clients);
    const contractTypes = ["lump_sum", "unit_price", "turnkey", "cost_plus"];

    const contractRows = allProjects.map((proj, idx) => {
      const matchedClient =
        allClients.find((c) => c.nameAr === proj.clientNameAr) ?? allClients[idx % allClients.length];
      return {
        contractNo: `CNT-2026-0${idx + 1}`,
        projectId: proj.id,
        clientId: matchedClient?.id ?? null,
        titleAr: `عقد تنفيذ: ${proj.nameAr}`,
        titleEn: `Contract: ${proj.nameEn}`,
        contractType: contractTypes[idx % contractTypes.length],
        value: proj.contractValue ?? "0.00",
        durationDays: 365 + (idx % 3) * 90,
        startDate: proj.startDate ?? "2026-01-01",
        endDate: proj.endDate ?? "2026-12-31",
        advancePct: "10.00",
        retentionPct: "10.00",
        delayPenaltyCapPct: "10.00",
        status: "active",
      };
    });

    if (contractRows.length > 0) {
      await db.insert(contracts).values(contractRows);
    }
  }

  // 6. Ensure SiteEngineer still only has 2 assigned projects (not all 8)
  const [engUser] = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.email, "eng@demo.sa"))
    .limit(1);
  if (engUser) {
    const engMemberships = await db
      .select()
      .from(projectMembers)
      .where(eq(projectMembers.userId, engUser.id));
    if (engMemberships.length === 0) {
      const firstTwo = await db.select().from(projects).limit(2);
      if (firstTwo.length > 0) {
        await db.insert(projectMembers).values(
          firstTwo.map((p) => ({
            projectId: p.id,
            userId: engUser.id,
            roleInProject: "SiteEngineer",
            canViewFinancials: false,
          }))
        );
      }
    }
  }
}
