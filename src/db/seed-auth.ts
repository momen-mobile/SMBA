import bcrypt from "bcryptjs";
import { eq } from "drizzle-orm";
import {
  db,
  roles,
  permissions,
  rolePermissions,
  users,
  projects,
  projectMembers,
  departments,
} from "@/db";
import { DEFAULT_ROLE_MATRIX, PERMISSION_MODULES, ROLES_CATALOG } from "@/lib/rbac";

let authSeedPromise: Promise<void> | null = null;

export async function ensureAuthSeeded() {
  // Seeding is an operator action, never something a request can trigger.
  // SMBA_ALLOW_SEED must be "true" (set only in demo/dev environments).
  if (process.env.SMBA_ALLOW_SEED !== "true") return;

  if (!authSeedPromise) {
    authSeedPromise = runAuthSeed().catch((err) => {
      authSeedPromise = null;
      throw err;
    });
  }
  return authSeedPromise;
}

async function runAuthSeed() {
  // 1. Roles
  const existingRoles = await db.select().from(roles).limit(1);
  if (existingRoles.length === 0) {
    await db.insert(roles).values(
      ROLES_CATALOG.map((r) => ({
        code: r.code,
        nameAr: r.nameAr,
        nameEn: r.nameEn,
        descriptionAr: r.descriptionAr,
        descriptionEn: r.descriptionEn,
      }))
    );
  }

  // 2. Permissions & Role-Permissions Matrix (sync any newly added permissions)
  const existingPerms = await db.select().from(permissions);
  const existingKeys = new Set(existingPerms.map((p) => `${p.module}:${p.action}`));
  const missingPerms = PERMISSION_MODULES.filter(
    (p) => !existingKeys.has(`${p.module}:${p.action}`)
  );
  if (missingPerms.length > 0) {
    const insertedPerms = await db
      .insert(permissions)
      .values(
        missingPerms.map((p) => ({
          module: p.module,
          action: p.action,
          labelAr: p.labelAr,
          labelEn: p.labelEn,
        }))
      )
      .returning();

    const rpRows: { roleCode: string; permissionId: number; allowed: boolean }[] = [];
    for (const role of ROLES_CATALOG) {
      const allowedSet = new Set(DEFAULT_ROLE_MATRIX[role.code] ?? []);
      for (const perm of insertedPerms) {
        rpRows.push({
          roleCode: role.code,
          permissionId: perm.id,
          allowed: allowedSet.has(`${perm.module}:${perm.action}`),
        });
      }
    }
    if (rpRows.length > 0) {
      await db.insert(rolePermissions).values(rpRows);
    }
  }

  // 3. Departments
  const existingDepts = await db.select().from(departments).limit(1);
  if (existingDepts.length === 0) {
    await db.insert(departments).values([
      { code: "EXEC", nameAr: "الإدارة التنفيذية", nameEn: "Executive Management" },
      { code: "PMO", nameAr: "إدارة المشاريع", nameEn: "Projects Management" },
      { code: "SITE", nameAr: "التنفيذ والمواقع", nameEn: "Site Execution" },
      { code: "PROC", nameAr: "المشتريات والعقود", nameEn: "Procurement" },
      { code: "FIN", nameAr: "المالية والمستخلصات", nameEn: "Finance & IPC" },
      { code: "HR", nameAr: "الموارد البشرية", nameEn: "Human Resources" },
    ]);
  }

  // 4. Demo users (password comes from DEMO_PASSWORD in the environment)
  const existingUsers = await db.select().from(users).limit(1);
  let seededUsers: { id: number; email: string; roleCode: string }[] = [];
  if (existingUsers.length === 0) {
    const demoPassword = process.env.DEMO_PASSWORD;
    if (!demoPassword || demoPassword.length < 10) {
      throw new Error(
        "DEMO_PASSWORD is required to seed demo users (min 10 chars). Set it in the environment; it is never stored in source."
      );
    }
    const passwordHash = await bcrypt.hash(demoPassword, 10);
    seededUsers = await db
      .insert(users)
      .values([
        {
          email: "gm@demo.sa",
          passwordHash,
          fullNameAr: "محمد غياث صهيب حافظ",
          fullNameEn: "Mohammed Ghiyath Souhaib Hafez",
          roleCode: "GeneralManager",
          department: "EXEC",
          phone: "+966500000001",
        },
        {
          email: "pmo@demo.sa",
          passwordHash,
          fullNameAr: "م. ليث حافظ",
          fullNameEn: "Eng. Laith Hafez",
          roleCode: "ProjectsManagement",
          department: "PMO",
          phone: "+966500000002",
        },
        {
          email: "pm@demo.sa",
          passwordHash,
          fullNameAr: "م. خالد العتيبي",
          fullNameEn: "Eng. Khalid Al-Otaibi",
          roleCode: "ProjectManager",
          department: "PMO",
          phone: "+966500000003",
        },
        {
          email: "eng@demo.sa",
          passwordHash,
          fullNameAr: "م. طارق الشمري",
          fullNameEn: "Eng. Tariq Al-Shammari",
          roleCode: "SiteEngineer",
          department: "SITE",
          phone: "+966500000004",
        },
        {
          email: "proc@demo.sa",
          passwordHash,
          fullNameAr: "أحمد القحطاني",
          fullNameEn: "Ahmed Al-Qahtani",
          roleCode: "Procurement",
          department: "PROC",
          phone: "+966500000005",
        },
        {
          email: "fin@demo.sa",
          passwordHash,
          fullNameAr: "سلمان الدوسري",
          fullNameEn: "Salman Al-Dosari",
          roleCode: "Finance",
          department: "FIN",
          phone: "+966500000006",
        },
        {
          email: "hr@demo.sa",
          passwordHash,
          fullNameAr: "نورة الحربي",
          fullNameEn: "Noura Al-Harbi",
          roleCode: "HR",
          department: "HR",
          phone: "+966500000007",
        },
        {
          email: "client@demo.sa",
          passwordHash,
          fullNameAr: "ممثل المالك – الشركة الوطنية للتطوير",
          fullNameEn: "Client Rep – National Dev Co.",
          roleCode: "ClientViewer",
          department: "CLIENT",
          phone: "+966500000008",
        },
      ])
      .returning({ id: users.id, email: users.email, roleCode: users.roleCode });
  } else {
    seededUsers = await db
      .select({ id: users.id, email: users.email, roleCode: users.roleCode })
      .from(users);
  }

  // 5. Initial Sample Projects for RBAC verification (full 8 projects seeded in Phase 2)
  const existingProjects = await db.select().from(projects).limit(1);
  if (existingProjects.length === 0) {
    const insertedProjects = await db
      .insert(projects)
      .values([
        {
          code: "PRJ-2026-01",
          nameAr: "إنشاء المجمع التعليمي – حي الملقا (الرياض)",
          nameEn: "Educational Complex Construction – Al-Malqa (Riyadh)",
          clientNameAr: "شركة آفاق التعليمية",
          clientNameEn: "Afaq Education Co.",
          sector: "private",
          region: "الرياض",
          category: "مباني",
          status: "active",
          ragStatus: "green",
          progressPct: 68,
          plannedPct: 65,
          contractValue: "14500000.00",
          budgetCost: "11800000.00",
          actualCost: "7900000.00",
          expectedProfit: "2700000.00",
          startDate: "2026-01-15",
          endDate: "2027-03-30",
        },
        {
          code: "PRJ-2026-02",
          nameAr: "تأهيل وتشطيب مبنى إداري – طريق الملك فهد",
          nameEn: "Admin Building Fit-out & MEP – King Fahd Rd",
          clientNameAr: "مجموعة النخبة التجارية",
          clientNameEn: "Al-Nokhba Commercial Group",
          sector: "private",
          region: "الرياض",
          category: "تشطيبات وكهروميكانيكا",
          status: "active",
          ragStatus: "amber",
          progressPct: 44,
          plannedPct: 55,
          contractValue: "6200000.00",
          budgetCost: "5050000.00",
          actualCost: "2450000.00",
          expectedProfit: "1150000.00",
          startDate: "2026-03-01",
          endDate: "2026-12-20",
        },
        {
          code: "PRJ-2026-03",
          nameAr: "أعمال صيانة وتشغيل مستودعات – المنطقة الشرقية",
          nameEn: "Warehouses O&M & Civil Works – Eastern Province",
          clientNameAr: "شركة الشرق للإمداد",
          clientNameEn: "Al-Sharq Logistics Co.",
          sector: "private",
          region: "الدمام",
          category: "صيانة",
          status: "active",
          ragStatus: "red",
          progressPct: 32,
          plannedPct: 50,
          contractValue: "4800000.00",
          budgetCost: "3900000.00",
          actualCost: "1720000.00",
          expectedProfit: "900000.00",
          startDate: "2026-02-10",
          endDate: "2026-11-30",
        },
      ])
      .returning();

    const engUser = seededUsers.find((u) => u.email === "eng@demo.sa");
    const pmUser = seededUsers.find((u) => u.email === "pm@demo.sa");
    const clientUser = seededUsers.find((u) => u.email === "client@demo.sa");

    const memberships: {
      projectId: number;
      userId: number;
      roleInProject: string;
      canViewFinancials: boolean;
    }[] = [];

    // SiteEngineer sees ONLY Project 1 & 2 (NOT Project 3), and NO financials
    if (engUser && insertedProjects[0]) {
      memberships.push({
        projectId: insertedProjects[0].id,
        userId: engUser.id,
        roleInProject: "SiteEngineer",
        canViewFinancials: false,
      });
    }
    if (engUser && insertedProjects[1]) {
      memberships.push({
        projectId: insertedProjects[1].id,
        userId: engUser.id,
        roleInProject: "SiteEngineer",
        canViewFinancials: false,
      });
    }
    // ProjectManager sees Project 1 & 3
    if (pmUser && insertedProjects[0]) {
      memberships.push({
        projectId: insertedProjects[0].id,
        userId: pmUser.id,
        roleInProject: "ProjectManager",
        canViewFinancials: true,
      });
    }
    if (pmUser && insertedProjects[2]) {
      memberships.push({
        projectId: insertedProjects[2].id,
        userId: pmUser.id,
        roleInProject: "ProjectManager",
        canViewFinancials: true,
      });
    }
    // ClientViewer sees ONLY Project 1
    if (clientUser && insertedProjects[0]) {
      memberships.push({
        projectId: insertedProjects[0].id,
        userId: clientUser.id,
        roleInProject: "ClientViewer",
        canViewFinancials: false,
      });
    }

    if (memberships.length > 0) {
      await db.insert(projectMembers).values(memberships);
    }
  }
}

export async function getUserByEmail(email: string) {
  const [u] = await db.select().from(users).where(eq(users.email, email)).limit(1);
  return u ?? null;
}
