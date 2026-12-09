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
