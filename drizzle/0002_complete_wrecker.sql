CREATE TABLE "boq_items" (
	"id" serial PRIMARY KEY NOT NULL,
	"quotation_id" integer,
	"project_id" integer,
	"parent_id" integer,
	"item_code" varchar(32) NOT NULL,
	"description_ar" text NOT NULL,
	"description_en" text NOT NULL,
	"unit" varchar(32) DEFAULT 'م²',
	"quantity" numeric(12, 2) DEFAULT '1' NOT NULL,
	"materials_cost" numeric(12, 2) DEFAULT '0',
	"labor_cost" numeric(12, 2) DEFAULT '0',
	"equipment_cost" numeric(12, 2) DEFAULT '0',
	"subcontract_cost" numeric(12, 2) DEFAULT '0',
	"expenses_cost" numeric(12, 2) DEFAULT '0',
	"unit_price" numeric(12, 2) DEFAULT '0' NOT NULL,
	"total_price" numeric(14, 2) DEFAULT '0' NOT NULL,
	"is_section" boolean DEFAULT false NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE TABLE "contract_guarantees" (
	"id" serial PRIMARY KEY NOT NULL,
	"contract_id" integer,
	"project_id" integer,
	"guarantee_type" varchar(32) NOT NULL,
	"reference_no" varchar(64) NOT NULL,
	"issuer_bank" varchar(150) NOT NULL,
	"amount" numeric(14, 2) DEFAULT '0' NOT NULL,
	"issue_date" varchar(32),
	"expiry_date" varchar(32) NOT NULL,
	"status" varchar(32) DEFAULT 'active' NOT NULL,
	"notes" text,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "payment_schedule" (
	"id" serial PRIMARY KEY NOT NULL,
	"contract_id" integer NOT NULL,
	"milestone_ar" varchar(255) NOT NULL,
	"milestone_en" varchar(255) NOT NULL,
	"percentage" numeric(5, 2) DEFAULT '0' NOT NULL,
	"amount" numeric(14, 2) DEFAULT '0' NOT NULL,
	"due_date" varchar(32),
	"status" varchar(32) DEFAULT 'pending' NOT NULL
);
--> statement-breakpoint
CREATE TABLE "quotations" (
	"id" serial PRIMARY KEY NOT NULL,
	"quote_no" varchar(64) NOT NULL,
	"version" integer DEFAULT 1 NOT NULL,
	"tender_id" integer,
	"client_id" integer,
	"title_ar" varchar(255) NOT NULL,
	"title_en" varchar(255) NOT NULL,
	"overhead_pct" numeric(5, 2) DEFAULT '8.00' NOT NULL,
	"profit_pct" numeric(5, 2) DEFAULT '12.00' NOT NULL,
	"contingency_pct" numeric(5, 2) DEFAULT '3.00' NOT NULL,
	"vat_pct" numeric(5, 2) DEFAULT '15.00' NOT NULL,
	"subtotal_cost" numeric(14, 2) DEFAULT '0' NOT NULL,
	"total_before_vat" numeric(14, 2) DEFAULT '0' NOT NULL,
	"vat_amount" numeric(14, 2) DEFAULT '0' NOT NULL,
	"grand_total" numeric(14, 2) DEFAULT '0' NOT NULL,
	"status" varchar(32) DEFAULT 'draft' NOT NULL,
	"converted_contract_id" integer,
	"converted_project_id" integer,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "quotations_quote_no_unique" UNIQUE("quote_no")
);
--> statement-breakpoint
CREATE TABLE "tenders" (
	"id" serial PRIMARY KEY NOT NULL,
	"tender_no" varchar(64) NOT NULL,
	"title_ar" varchar(255) NOT NULL,
	"title_en" varchar(255) NOT NULL,
	"client_id" integer,
	"sector" varchar(32) DEFAULT 'private' NOT NULL,
	"region" varchar(100) DEFAULT 'الرياض',
	"submission_deadline" varchar(32),
	"estimated_value" numeric(14, 2) DEFAULT '0',
	"status" varchar(32) DEFAULT 'under_study' NOT NULL,
	"notes" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "tenders_tender_no_unique" UNIQUE("tender_no")
);
--> statement-breakpoint
CREATE INDEX "idx_boq_quotation" ON "boq_items" USING btree ("quotation_id");--> statement-breakpoint
CREATE INDEX "idx_boq_project" ON "boq_items" USING btree ("project_id");--> statement-breakpoint
CREATE INDEX "idx_guarantee_contract" ON "contract_guarantees" USING btree ("contract_id");--> statement-breakpoint
CREATE INDEX "idx_ps_contract" ON "payment_schedule" USING btree ("contract_id");