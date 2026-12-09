CREATE TABLE "audit_log" (
	"id" serial PRIMARY KEY NOT NULL,
	"user_id" integer,
	"user_email" varchar(255),
	"action" varchar(32) NOT NULL,
	"entity_type" varchar(64) NOT NULL,
	"entity_id" varchar(64),
	"old_values" jsonb,
	"new_values" jsonb,
	"ip_address" varchar(64),
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "company" (
	"id" serial PRIMARY KEY NOT NULL,
	"name_ar" varchar(255) NOT NULL,
	"name_en" varchar(255) NOT NULL,
	"about_ar" text,
	"about_en" text,
	"specialization_ar" text,
	"specialization_en" text,
	"hq_ar" varchar(255),
	"hq_en" varchar(255),
	"website" varchar(255),
	"phone" varchar(50),
	"email" varchar(255),
	"cr_number" varchar(50),
	"vat_number" varchar(50),
	"founded_year" integer,
	"employees_range" varchar(50),
	"classification" varchar(100),
	"logo_url" varchar(255) DEFAULT '/brand/logo.png',
	"cover_url" varchar(255) DEFAULT '/brand/cover.jpg',
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "departments" (
	"id" serial PRIMARY KEY NOT NULL,
	"code" varchar(64) NOT NULL,
	"name_ar" varchar(128) NOT NULL,
	"name_en" varchar(128) NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "departments_code_unique" UNIQUE("code")
);
--> statement-breakpoint
CREATE TABLE "permissions" (
	"id" serial PRIMARY KEY NOT NULL,
	"module" varchar(64) NOT NULL,
	"action" varchar(32) NOT NULL,
	"label_ar" varchar(128) NOT NULL,
	"label_en" varchar(128) NOT NULL
);
--> statement-breakpoint
CREATE TABLE "project_members" (
	"id" serial PRIMARY KEY NOT NULL,
	"project_id" integer NOT NULL,
	"user_id" integer NOT NULL,
	"role_in_project" varchar(64) DEFAULT 'member' NOT NULL,
	"can_view_financials" boolean DEFAULT false NOT NULL,
	"assigned_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "projects" (
	"id" serial PRIMARY KEY NOT NULL,
	"code" varchar(32) NOT NULL,
	"name_ar" varchar(255) NOT NULL,
	"name_en" varchar(255) NOT NULL,
	"client_name_ar" varchar(255),
	"client_name_en" varchar(255),
	"sector" varchar(32) DEFAULT 'private' NOT NULL,
	"region" varchar(100),
	"category" varchar(64),
	"status" varchar(32) DEFAULT 'active' NOT NULL,
	"rag_status" varchar(16) DEFAULT 'green' NOT NULL,
	"progress_pct" integer DEFAULT 0 NOT NULL,
	"planned_pct" integer DEFAULT 0 NOT NULL,
	"contract_value" numeric(14, 2) DEFAULT '0',
	"budget_cost" numeric(14, 2) DEFAULT '0',
	"actual_cost" numeric(14, 2) DEFAULT '0',
	"expected_profit" numeric(14, 2) DEFAULT '0',
	"start_date" varchar(32),
	"end_date" varchar(32),
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "projects_code_unique" UNIQUE("code")
);
--> statement-breakpoint
CREATE TABLE "role_permissions" (
	"id" serial PRIMARY KEY NOT NULL,
	"role_code" varchar(64) NOT NULL,
	"permission_id" integer NOT NULL,
	"allowed" boolean DEFAULT false NOT NULL
);
--> statement-breakpoint
CREATE TABLE "roles" (
	"id" serial PRIMARY KEY NOT NULL,
	"code" varchar(64) NOT NULL,
	"name_ar" varchar(128) NOT NULL,
	"name_en" varchar(128) NOT NULL,
	"description_ar" text,
	"description_en" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "roles_code_unique" UNIQUE("code")
);
--> statement-breakpoint
CREATE TABLE "users" (
	"id" serial PRIMARY KEY NOT NULL,
	"email" varchar(255) NOT NULL,
	"password_hash" text NOT NULL,
	"full_name_ar" varchar(255) NOT NULL,
	"full_name_en" varchar(255) NOT NULL,
	"role_code" varchar(64) NOT NULL,
	"department" varchar(100),
	"phone" varchar(50),
	"is_active" boolean DEFAULT true NOT NULL,
	"last_login_at" timestamp,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "users_email_unique" UNIQUE("email")
);
--> statement-breakpoint
CREATE INDEX "idx_audit_entity" ON "audit_log" USING btree ("entity_type","entity_id");--> statement-breakpoint
CREATE INDEX "idx_pm_project" ON "project_members" USING btree ("project_id");--> statement-breakpoint
CREATE INDEX "idx_pm_user" ON "project_members" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "idx_role_perm_role" ON "role_permissions" USING btree ("role_code");--> statement-breakpoint
CREATE INDEX "idx_users_role" ON "users" USING btree ("role_code");