import {
  pgTable,
  serial,
  text,
  varchar,
  timestamp,
  boolean,
  integer,
  jsonb,
  numeric,
  index,
} from "drizzle-orm/pg-core";

export const company = pgTable("company", {
  id: serial("id").primaryKey(),
  nameAr: varchar("name_ar", { length: 255 }).notNull(),
  nameEn: varchar("name_en", { length: 255 }).notNull(),
  aboutAr: text("about_ar"),
  aboutEn: text("about_en"),
  specializationAr: text("specialization_ar"),
  specializationEn: text("specialization_en"),
  hqAr: varchar("hq_ar", { length: 255 }),
  hqEn: varchar("hq_en", { length: 255 }),
  website: varchar("website", { length: 255 }),
  phone: varchar("phone", { length: 50 }),
  email: varchar("email", { length: 255 }),
  crNumber: varchar("cr_number", { length: 50 }),
  vatNumber: varchar("vat_number", { length: 50 }),
  foundedYear: integer("founded_year"),
  employeesRange: varchar("employees_range", { length: 50 }),
  classification: varchar("classification", { length: 100 }),
  logoUrl: varchar("logo_url", { length: 255 }).default("/brand/logo.png"),
  coverUrl: varchar("cover_url", { length: 255 }).default("/brand/cover.jpg"),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const roles = pgTable("roles", {
  id: serial("id").primaryKey(),
  code: varchar("code", { length: 64 }).notNull().unique(),
  nameAr: varchar("name_ar", { length: 128 }).notNull(),
  nameEn: varchar("name_en", { length: 128 }).notNull(),
  descriptionAr: text("description_ar"),
  descriptionEn: text("description_en"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const permissions = pgTable("permissions", {
  id: serial("id").primaryKey(),
  module: varchar("module", { length: 64 }).notNull(),
  action: varchar("action", { length: 32 }).notNull(),
  labelAr: varchar("label_ar", { length: 128 }).notNull(),
  labelEn: varchar("label_en", { length: 128 }).notNull(),
});

export const rolePermissions = pgTable(
  "role_permissions",
  {
    id: serial("id").primaryKey(),
    roleCode: varchar("role_code", { length: 64 }).notNull(),
    permissionId: integer("permission_id").notNull(),
    allowed: boolean("allowed").default(false).notNull(),
  },
  (t) => [index("idx_role_perm_role").on(t.roleCode)]
);

export const departments = pgTable("departments", {
  id: serial("id").primaryKey(),
  code: varchar("code", { length: 64 }).notNull().unique(),
  nameAr: varchar("name_ar", { length: 128 }).notNull(),
  nameEn: varchar("name_en", { length: 128 }).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const users = pgTable(
  "users",
  {
    id: serial("id").primaryKey(),
    email: varchar("email", { length: 255 }).notNull().unique(),
    passwordHash: text("password_hash").notNull(),
    fullNameAr: varchar("full_name_ar", { length: 255 }).notNull(),
    fullNameEn: varchar("full_name_en", { length: 255 }).notNull(),
    roleCode: varchar("role_code", { length: 64 }).notNull(),
    department: varchar("department", { length: 100 }),
    phone: varchar("phone", { length: 50 }),
    isActive: boolean("is_active").default(true).notNull(),
    lastLoginAt: timestamp("last_login_at"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().notNull(),
  },
  (t) => [index("idx_users_role").on(t.roleCode)]
);

export const projects = pgTable("projects", {
  id: serial("id").primaryKey(),
  code: varchar("code", { length: 32 }).notNull().unique(),
  nameAr: varchar("name_ar", { length: 255 }).notNull(),
  nameEn: varchar("name_en", { length: 255 }).notNull(),
  clientNameAr: varchar("client_name_ar", { length: 255 }),
  clientNameEn: varchar("client_name_en", { length: 255 }),
  sector: varchar("sector", { length: 32 }).default("private").notNull(),
  region: varchar("region", { length: 100 }),
  category: varchar("category", { length: 64 }),
  status: varchar("status", { length: 32 }).default("active").notNull(),
  ragStatus: varchar("rag_status", { length: 16 }).default("green").notNull(),
  progressPct: integer("progress_pct").default(0).notNull(),
  plannedPct: integer("planned_pct").default(0).notNull(),
  contractValue: numeric("contract_value", { precision: 14, scale: 2 }).default("0"),
  budgetCost: numeric("budget_cost", { precision: 14, scale: 2 }).default("0"),
  actualCost: numeric("actual_cost", { precision: 14, scale: 2 }).default("0"),
  expectedProfit: numeric("expected_profit", { precision: 14, scale: 2 }).default("0"),
  startDate: varchar("start_date", { length: 32 }),
  endDate: varchar("end_date", { length: 32 }),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const projectMembers = pgTable(
  "project_members",
  {
    id: serial("id").primaryKey(),
    projectId: integer("project_id").notNull(),
    userId: integer("user_id").notNull(),
    roleInProject: varchar("role_in_project", { length: 64 }).default("member").notNull(),
    canViewFinancials: boolean("can_view_financials").default(false).notNull(),
    assignedAt: timestamp("assigned_at").defaultNow().notNull(),
  },
  (t) => [
    index("idx_pm_project").on(t.projectId),
    index("idx_pm_user").on(t.userId),
  ]
);

export const auditLog = pgTable(
  "audit_log",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id"),
    userEmail: varchar("user_email", { length: 255 }),
    action: varchar("action", { length: 32 }).notNull(),
    entityType: varchar("entity_type", { length: 64 }).notNull(),
    entityId: varchar("entity_id", { length: 64 }),
    oldValues: jsonb("old_values"),
    newValues: jsonb("new_values"),
    ipAddress: varchar("ip_address", { length: 64 }),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (t) => [index("idx_audit_entity").on(t.entityType, t.entityId)]
);

export const clients = pgTable("clients", {
  id: serial("id").primaryKey(),
  code: varchar("code", { length: 32 }).notNull().unique(),
  nameAr: varchar("name_ar", { length: 255 }).notNull(),
  nameEn: varchar("name_en", { length: 255 }).notNull(),
  sector: varchar("sector", { length: 32 }).default("private").notNull(),
  contactName: varchar("contact_name", { length: 150 }),
  phone: varchar("phone", { length: 50 }),
  email: varchar("email", { length: 255 }),
  city: varchar("city", { length: 100 }),
  vatNumber: varchar("vat_number", { length: 50 }),
  notes: text("notes"),
  isActive: boolean("is_active").default(true).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const suppliers = pgTable("suppliers", {
  id: serial("id").primaryKey(),
  code: varchar("code", { length: 32 }).notNull().unique(),
  nameAr: varchar("name_ar", { length: 255 }).notNull(),
  nameEn: varchar("name_en", { length: 255 }).notNull(),
  category: varchar("category", { length: 64 }).default("materials").notNull(),
  contactName: varchar("contact_name", { length: 150 }),
  phone: varchar("phone", { length: 50 }),
  email: varchar("email", { length: 255 }),
  city: varchar("city", { length: 100 }),
  vatNumber: varchar("vat_number", { length: 50 }),
  rating: integer("rating").default(4).notNull(),
  isActive: boolean("is_active").default(true).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const subcontractors = pgTable("subcontractors", {
  id: serial("id").primaryKey(),
  code: varchar("code", { length: 32 }).notNull().unique(),
  nameAr: varchar("name_ar", { length: 255 }).notNull(),
  nameEn: varchar("name_en", { length: 255 }).notNull(),
  specialtyAr: varchar("specialty_ar", { length: 150 }),
  specialtyEn: varchar("specialty_en", { length: 150 }),
  contactName: varchar("contact_name", { length: 150 }),
  phone: varchar("phone", { length: 50 }),
  email: varchar("email", { length: 255 }),
  city: varchar("city", { length: 100 }),
  vatNumber: varchar("vat_number", { length: 50 }),
  rating: integer("rating").default(4).notNull(),
  isActive: boolean("is_active").default(true).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const contracts = pgTable(
  "contracts",
  {
    id: serial("id").primaryKey(),
    contractNo: varchar("contract_no", { length: 64 }).notNull().unique(),
    projectId: integer("project_id"),
    clientId: integer("client_id"),
    titleAr: varchar("title_ar", { length: 255 }).notNull(),
    titleEn: varchar("title_en", { length: 255 }).notNull(),
    contractType: varchar("contract_type", { length: 32 }).default("lump_sum").notNull(),
    value: numeric("value", { precision: 14, scale: 2 }).default("0").notNull(),
    durationDays: integer("duration_days").default(365).notNull(),
    startDate: varchar("start_date", { length: 32 }),
    endDate: varchar("end_date", { length: 32 }),
    advancePct: numeric("advance_pct", { precision: 5, scale: 2 }).default("10"),
    retentionPct: numeric("retention_pct", { precision: 5, scale: 2 }).default("10"),
    delayPenaltyCapPct: numeric("delay_penalty_cap_pct", { precision: 5, scale: 2 }).default("10"),
    status: varchar("status", { length: 32 }).default("active").notNull(),
    notes: text("notes"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (t) => [
    index("idx_contracts_project").on(t.projectId),
    index("idx_contracts_client").on(t.clientId),
  ]
);

export const importJobs = pgTable("import_jobs", {
  id: serial("id").primaryKey(),
  entityType: varchar("entity_type", { length: 32 }).notNull(),
  fileName: varchar("file_name", { length: 255 }).notNull(),
  totalRows: integer("total_rows").default(0).notNull(),
  successRows: integer("success_rows").default(0).notNull(),
  errorRows: integer("error_rows").default(0).notNull(),
  errors: jsonb("errors"),
  importedByUserId: integer("imported_by_user_id"),
  importedByEmail: varchar("imported_by_email", { length: 255 }),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const tenders = pgTable("tenders", {
  id: serial("id").primaryKey(),
  tenderNo: varchar("tender_no", { length: 64 }).notNull().unique(),
  titleAr: varchar("title_ar", { length: 255 }).notNull(),
  titleEn: varchar("title_en", { length: 255 }).notNull(),
  clientId: integer("client_id"),
  sector: varchar("sector", { length: 32 }).default("private").notNull(),
  region: varchar("region", { length: 100 }).default("الرياض"),
  submissionDeadline: varchar("submission_deadline", { length: 32 }),
  estimatedValue: numeric("estimated_value", { precision: 14, scale: 2 }).default("0"),
  status: varchar("status", { length: 32 }).default("under_study").notNull(),
  notes: text("notes"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const quotations = pgTable("quotations", {
  id: serial("id").primaryKey(),
  quoteNo: varchar("quote_no", { length: 64 }).notNull().unique(),
  version: integer("version").default(1).notNull(),
  tenderId: integer("tender_id"),
  clientId: integer("client_id"),
  titleAr: varchar("title_ar", { length: 255 }).notNull(),
  titleEn: varchar("title_en", { length: 255 }).notNull(),
  overheadPct: numeric("overhead_pct", { precision: 5, scale: 2 }).default("8.00").notNull(),
  profitPct: numeric("profit_pct", { precision: 5, scale: 2 }).default("12.00").notNull(),
  contingencyPct: numeric("contingency_pct", { precision: 5, scale: 2 }).default("3.00").notNull(),
  vatPct: numeric("vat_pct", { precision: 5, scale: 2 }).default("15.00").notNull(),
  subtotalCost: numeric("subtotal_cost", { precision: 14, scale: 2 }).default("0").notNull(),
  totalBeforeVat: numeric("total_before_vat", { precision: 14, scale: 2 }).default("0").notNull(),
  vatAmount: numeric("vat_amount", { precision: 14, scale: 2 }).default("0").notNull(),
  grandTotal: numeric("grand_total", { precision: 14, scale: 2 }).default("0").notNull(),
  status: varchar("status", { length: 32 }).default("draft").notNull(),
  convertedContractId: integer("converted_contract_id"),
  convertedProjectId: integer("converted_project_id"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const boqItems = pgTable(
  "boq_items",
  {
    id: serial("id").primaryKey(),
    quotationId: integer("quotation_id"),
    projectId: integer("project_id"),
    parentId: integer("parent_id"),
    itemCode: varchar("item_code", { length: 32 }).notNull(),
    descriptionAr: text("description_ar").notNull(),
    descriptionEn: text("description_en").notNull(),
    unit: varchar("unit", { length: 32 }).default("م²"),
    quantity: numeric("quantity", { precision: 12, scale: 2 }).default("1").notNull(),
    materialsCost: numeric("materials_cost", { precision: 12, scale: 2 }).default("0"),
    laborCost: numeric("labor_cost", { precision: 12, scale: 2 }).default("0"),
    equipmentCost: numeric("equipment_cost", { precision: 12, scale: 2 }).default("0"),
    subcontractCost: numeric("subcontract_cost", { precision: 12, scale: 2 }).default("0"),
    expensesCost: numeric("expenses_cost", { precision: 12, scale: 2 }).default("0"),
    unitPrice: numeric("unit_price", { precision: 12, scale: 2 }).default("0").notNull(),
    totalPrice: numeric("total_price", { precision: 14, scale: 2 }).default("0").notNull(),
    isSection: boolean("is_section").default(false).notNull(),
    sortOrder: integer("sort_order").default(0).notNull(),
  },
  (t) => [
    index("idx_boq_quotation").on(t.quotationId),
    index("idx_boq_project").on(t.projectId),
  ]
);

export const contractGuarantees = pgTable(
  "contract_guarantees",
  {
    id: serial("id").primaryKey(),
    contractId: integer("contract_id"),
    projectId: integer("project_id"),
    guaranteeType: varchar("guarantee_type", { length: 32 }).notNull(),
    referenceNo: varchar("reference_no", { length: 64 }).notNull(),
    issuerBank: varchar("issuer_bank", { length: 150 }).notNull(),
    amount: numeric("amount", { precision: 14, scale: 2 }).default("0").notNull(),
    issueDate: varchar("issue_date", { length: 32 }),
    expiryDate: varchar("expiry_date", { length: 32 }).notNull(),
    status: varchar("status", { length: 32 }).default("active").notNull(),
    notes: text("notes"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (t) => [index("idx_guarantee_contract").on(t.contractId)]
);

export const paymentSchedule = pgTable(
  "payment_schedule",
  {
    id: serial("id").primaryKey(),
    contractId: integer("contract_id").notNull(),
    milestoneAr: varchar("milestone_ar", { length: 255 }).notNull(),
    milestoneEn: varchar("milestone_en", { length: 255 }).notNull(),
    percentage: numeric("percentage", { precision: 5, scale: 2 }).default("0").notNull(),
    amount: numeric("amount", { precision: 14, scale: 2 }).default("0").notNull(),
    dueDate: varchar("due_date", { length: 32 }),
    status: varchar("status", { length: 32 }).default("pending").notNull(),
  },
  (t) => [index("idx_ps_contract").on(t.contractId)]
);

export const wbsTasks = pgTable(
  "wbs_tasks",
  {
    id: serial("id").primaryKey(),
    projectId: integer("project_id").notNull(),
    code: varchar("code", { length: 32 }).notNull(),
    titleAr: varchar("title_ar", { length: 255 }).notNull(),
    titleEn: varchar("title_en", { length: 255 }).notNull(),
    startDate: varchar("start_date", { length: 32 }).notNull(),
    endDate: varchar("end_date", { length: 32 }).notNull(),
    plannedPct: integer("planned_pct").default(0).notNull(),
    actualPct: integer("actual_pct").default(0).notNull(),
    isMilestone: boolean("is_milestone").default(false).notNull(),
    status: varchar("status", { length: 32 }).default("in_progress").notNull(),
    sortOrder: integer("sort_order").default(0).notNull(),
  },
  (t) => [index("idx_wbs_project").on(t.projectId)]
);

export const progressEntries = pgTable(
  "progress_entries",
  {
    id: serial("id").primaryKey(),
    projectId: integer("project_id").notNull(),
    periodLabel: varchar("period_label", { length: 64 }).notNull(),
    plannedPct: integer("planned_pct").default(0).notNull(),
    actualPct: integer("actual_pct").default(0).notNull(),
    sortOrder: integer("sort_order").default(0).notNull(),
  },
  (t) => [index("idx_prog_project").on(t.projectId)]
);

export const dailyReports = pgTable(
  "daily_reports",
  {
    id: serial("id").primaryKey(),
    projectId: integer("project_id").notNull(),
    reportNo: varchar("report_no", { length: 64 }).notNull(),
    reportDate: varchar("report_date", { length: 32 }).notNull(),
    weather: varchar("weather", { length: 64 }).default("صحو / Clear").notNull(),
    laborCount: integer("labor_count").default(0).notNull(),
    equipmentCount: integer("equipment_count").default(0).notNull(),
    workSummaryAr: text("work_summary_ar").notNull(),
    workSummaryEn: text("work_summary_en"),
    notes: text("notes"),
    signatureDataUrl: text("signature_data_url"),
    createdByUserId: integer("created_by_user_id"),
    createdByEmail: varchar("created_by_email", { length: 255 }),
    status: varchar("status", { length: 32 }).default("submitted").notNull(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (t) => [index("idx_dr_project").on(t.projectId)]
);

export const risksIssues = pgTable(
  "risks_issues",
  {
    id: serial("id").primaryKey(),
    projectId: integer("project_id").notNull(),
    titleAr: varchar("title_ar", { length: 255 }).notNull(),
    titleEn: varchar("title_en", { length: 255 }).notNull(),
    severity: varchar("severity", { length: 32 }).default("medium").notNull(),
    mitigationAr: text("mitigation_ar"),
    status: varchar("status", { length: 32 }).default("open").notNull(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (t) => [index("idx_risk_project").on(t.projectId)]
);

export const handovers = pgTable(
  "handovers",
  {
    id: serial("id").primaryKey(),
    projectId: integer("project_id").notNull(),
    handoverType: varchar("handover_type", { length: 32 }).default("initial").notNull(),
    handoverDate: varchar("handover_date", { length: 32 }).notNull(),
    status: varchar("status", { length: 32 }).default("in_review").notNull(),
    notes: text("notes"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (t) => [index("idx_handover_project").on(t.projectId)]
);

export const punchItems = pgTable(
  "punch_items",
  {
    id: serial("id").primaryKey(),
    handoverId: integer("handover_id"),
    projectId: integer("project_id").notNull(),
    location: varchar("location", { length: 150 }).notNull(),
    descriptionAr: text("description_ar").notNull(),
    severity: varchar("severity", { length: 32 }).default("minor").notNull(),
    status: varchar("status", { length: 32 }).default("open").notNull(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (t) => [index("idx_punch_project").on(t.projectId)]
);
