CREATE TABLE "clients" (
	"id" serial PRIMARY KEY NOT NULL,
	"code" varchar(32) NOT NULL,
	"name_ar" varchar(255) NOT NULL,
	"name_en" varchar(255) NOT NULL,
	"sector" varchar(32) DEFAULT 'private' NOT NULL,
	"contact_name" varchar(150),
	"phone" varchar(50),
	"email" varchar(255),
	"city" varchar(100),
	"vat_number" varchar(50),
	"notes" text,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "clients_code_unique" UNIQUE("code")
);
--> statement-breakpoint
CREATE TABLE "contracts" (
	"id" serial PRIMARY KEY NOT NULL,
	"contract_no" varchar(64) NOT NULL,
	"project_id" integer,
	"client_id" integer,
	"title_ar" varchar(255) NOT NULL,
	"title_en" varchar(255) NOT NULL,
	"contract_type" varchar(32) DEFAULT 'lump_sum' NOT NULL,
	"value" numeric(14, 2) DEFAULT '0' NOT NULL,
	"duration_days" integer DEFAULT 365 NOT NULL,
	"start_date" varchar(32),
	"end_date" varchar(32),
	"advance_pct" numeric(5, 2) DEFAULT '10',
	"retention_pct" numeric(5, 2) DEFAULT '10',
	"delay_penalty_cap_pct" numeric(5, 2) DEFAULT '10',
	"status" varchar(32) DEFAULT 'active' NOT NULL,
	"notes" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "contracts_contract_no_unique" UNIQUE("contract_no")
);
--> statement-breakpoint
CREATE TABLE "import_jobs" (
	"id" serial PRIMARY KEY NOT NULL,
	"entity_type" varchar(32) NOT NULL,
	"file_name" varchar(255) NOT NULL,
	"total_rows" integer DEFAULT 0 NOT NULL,
	"success_rows" integer DEFAULT 0 NOT NULL,
	"error_rows" integer DEFAULT 0 NOT NULL,
	"errors" jsonb,
	"imported_by_user_id" integer,
	"imported_by_email" varchar(255),
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "subcontractors" (
	"id" serial PRIMARY KEY NOT NULL,
	"code" varchar(32) NOT NULL,
	"name_ar" varchar(255) NOT NULL,
	"name_en" varchar(255) NOT NULL,
	"specialty_ar" varchar(150),
	"specialty_en" varchar(150),
	"contact_name" varchar(150),
	"phone" varchar(50),
	"email" varchar(255),
	"city" varchar(100),
	"vat_number" varchar(50),
	"rating" integer DEFAULT 4 NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "subcontractors_code_unique" UNIQUE("code")
);
--> statement-breakpoint
CREATE TABLE "suppliers" (
	"id" serial PRIMARY KEY NOT NULL,
	"code" varchar(32) NOT NULL,
	"name_ar" varchar(255) NOT NULL,
	"name_en" varchar(255) NOT NULL,
	"category" varchar(64) DEFAULT 'materials' NOT NULL,
	"contact_name" varchar(150),
	"phone" varchar(50),
	"email" varchar(255),
	"city" varchar(100),
	"vat_number" varchar(50),
	"rating" integer DEFAULT 4 NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "suppliers_code_unique" UNIQUE("code")
);
--> statement-breakpoint
CREATE INDEX "idx_contracts_project" ON "contracts" USING btree ("project_id");--> statement-breakpoint
CREATE INDEX "idx_contracts_client" ON "contracts" USING btree ("client_id");