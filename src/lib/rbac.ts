export type RoleCode =
  | "GeneralManager"
  | "ProjectsManagement"
  | "ProjectManager"
  | "SiteEngineer"
  | "Procurement"
  | "Finance"
  | "HR"
  | "ClientViewer";

export interface RoleDefinition {
  code: RoleCode;
  nameAr: string;
  nameEn: string;
  descriptionAr: string;
  descriptionEn: string;
  seeAllProjects: boolean;
  seeFinancials: boolean;
}

export const ROLES_CATALOG: RoleDefinition[] = [
  {
    code: "GeneralManager",
    nameAr: "المدير العام",
    nameEn: "General Manager",
    descriptionAr: "صلاحيات شاملة على جميع المشاريع، الاعتمادات، المالية، والأمان",
    descriptionEn: "Full visibility across all projects, approvals, financials, and security",
    seeAllProjects: true,
    seeFinancials: true,
  },
  {
    code: "ProjectsManagement",
    nameAr: "إدارة المشاريع",
    nameEn: "Projects Management (PMO)",
    descriptionAr: "إشراف كامل على المشاريع، العقود، المناقصات، والتقارير",
    descriptionEn: "Portfolio-wide oversight of projects, contracts, tenders, and reports",
    seeAllProjects: true,
    seeFinancials: true,
  },
  {
    code: "ProjectManager",
    nameAr: "مدير المشروع",
    nameEn: "Project Manager",
    descriptionAr: "إدارة المشاريع المسندة، التقارير، المستخلصات، والموافقات التشغيلية",
    descriptionEn: "Manages assigned projects, schedules, IPCs, and operational approvals",
    seeAllProjects: false,
    seeFinancials: true,
  },
  {
    code: "SiteEngineer",
    nameAr: "مهندس موقع",
    nameEn: "Site Engineer",
    descriptionAr: "التقارير اليومية والكميات والمخططات للمشاريع المسندة فقط (بدون الأرباح)",
    descriptionEn: "Daily reports, quantities, and drawings for assigned projects only (no profit/pricing)",
    seeAllProjects: false,
    seeFinancials: false,
  },
  {
    code: "Procurement",
    nameAr: "المشتريات",
    nameEn: "Procurement",
    descriptionAr: "طلبات التسعير RFQ، الموردون، ومقاولو الباطن",
    descriptionEn: "RFQs, supplier quote comparisons, suppliers, and subcontractors",
    seeAllProjects: true,
    seeFinancials: false,
  },
  {
    code: "Finance",
    nameAr: "المالية والمستخلصات",
    nameEn: "Finance & IPC",
    descriptionAr: "المستخلصات، التحصيل، الضمانات، والتدفقات النقدية",
    descriptionEn: "IPCs, collections, guarantees, and financial reporting",
    seeAllProjects: true,
    seeFinancials: true,
  },
  {
    code: "HR",
    nameAr: "الموارد البشرية",
    nameEn: "Human Resources",
    descriptionAr: "ملفات الموظفين، توزيع العمالة، وتنبيهات الإقامات",
    descriptionEn: "Employee records, labor allocation, and iqama/insurance expiry alerts",
    seeAllProjects: true,
    seeFinancials: false,
  },
  {
    code: "ClientViewer",
    nameAr: "عميل (عرض فقط)",
    nameEn: "Client Viewer",
    descriptionAr: "عرض التقدم والمستخلصات المعتمدة والوثائق المصرح بها لمشروعه فقط",
    descriptionEn: "Read-only access to assigned project progress and approved deliverables",
    seeAllProjects: false,
    seeFinancials: false,
  },
];

export const PERMISSION_MODULES = [
  { module: "company", action: "edit", labelAr: "تعديل ملف الشركة", labelEn: "Edit Company Profile" },
  { module: "projects", action: "view", labelAr: "عرض المشاريع", labelEn: "View Projects" },
  { module: "projects", action: "view_financials", labelAr: "عرض الأسعار والأرباح", labelEn: "View Prices & Profits" },
  { module: "tenders", action: "view", labelAr: "عرض المناقصات", labelEn: "View Tenders" },
  { module: "quotations", action: "view", labelAr: "عرض الأسعار و BOQ", labelEn: "View Quotations & BOQ" },
  { module: "contracts", action: "view", labelAr: "عرض العقود", labelEn: "View Contracts" },
  { module: "contracts", action: "create", labelAr: "إنشاء وأرشفة العقود", labelEn: "Create and archive contracts" },
  { module: "change_orders", action: "create", labelAr: "رفع أوامر التغيير", labelEn: "Raise change orders" },
  { module: "handovers", action: "create", labelAr: "تسجيل الاستلام الابتدائي", labelEn: "Record handovers" },
  { module: "guarantees", action: "view", labelAr: "عرض الضمانات والتأمينات", labelEn: "View Guarantees & Insurance" },
  { module: "daily_reports", action: "create", labelAr: "إنشاء تقارير يومية", labelEn: "Create Daily Reports" },
  { module: "ipcs", action: "view", labelAr: "عرض المستخلصات", labelEn: "View IPCs" },
  { module: "procurement", action: "view", labelAr: "عرض المشتريات", labelEn: "View Procurement" },
  { module: "procurement", action: "award", labelAr: "ترسية عروض الموردين", labelEn: "Award Supplier RFQs" },
  { module: "hr", action: "view", labelAr: "عرض الموارد البشرية", labelEn: "View HR" },
  { module: "documents", action: "view", labelAr: "عرض الوثائق والمراسلات", labelEn: "View Documents" },
  { module: "approvals", action: "view", labelAr: "عرض الموافقات", labelEn: "View Approvals" },
  { module: "approvals", action: "approve", labelAr: "اعتماد الموافقات", labelEn: "Approve Workflows" },
  { module: "admin", action: "manage", labelAr: "إدارة الصلاحيات والأمان", labelEn: "Manage RBAC & Security" },
] as const;

export const DEFAULT_ROLE_MATRIX: Record<RoleCode, string[]> = {
  GeneralManager: PERMISSION_MODULES.map((p) => `${p.module}:${p.action}`),
  ProjectsManagement: [
    "company:edit",
    "contracts:create",
    "change_orders:create",
    "handovers:create",
    "projects:view",
    "projects:view_financials",
    "tenders:view",
    "quotations:view",
    "contracts:view",
    "guarantees:view",
    "daily_reports:create",
    "ipcs:view",
    "procurement:view",
    "procurement:award",
    "documents:view",
    "approvals:view",
    "approvals:approve",
  ],
  ProjectManager: [
    "contracts:create",
    "change_orders:create",
    "handovers:create",
    "projects:view",
    "projects:view_financials",
    "contracts:view",
    "guarantees:view",
    "daily_reports:create",
    "ipcs:view",
    "documents:view",
    "approvals:view",
    "approvals:approve",
  ],
  SiteEngineer: ["projects:view", "daily_reports:create", "documents:view"],
  Procurement: ["projects:view", "procurement:view", "procurement:award", "contracts:view", "documents:view"],
  Finance: [
    "change_orders:create",
    "projects:view",
    "projects:view_financials",
    "contracts:view",
    "guarantees:view",
    "ipcs:view",
    "approvals:view",
    "approvals:approve",
  ],
  HR: ["projects:view", "hr:view", "documents:view"],
  ClientViewer: ["projects:view", "documents:view"],
};

export function isFinancialViewer(roleCode: string): boolean {
  const def = ROLES_CATALOG.find((r) => r.code === roleCode);
  return def?.seeFinancials ?? false;
}

export function seesAllProjects(roleCode: string): boolean {
  const def = ROLES_CATALOG.find((r) => r.code === roleCode);
  return def?.seeAllProjects ?? false;
}

export function canOverrideApprovalStep(roleCode: string): boolean {
  return roleCode === "GeneralManager";
}
