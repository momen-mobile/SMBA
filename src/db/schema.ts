import {
  pgTable,
  serial,
  text,
  varchar,
  timestamp,
  boolean,
  integer,
  jsonb,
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

export const users = pgTable("users", {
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
});

export const auditLog = pgTable("audit_log", {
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
});
