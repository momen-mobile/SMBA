CREATE TABLE "approval_steps" (
	"id" serial PRIMARY KEY NOT NULL,
	"workflow_id" integer NOT NULL,
	"step_order" integer NOT NULL,
	"role_code" varchar(64) NOT NULL,
	"approver_email" varchar(255),
	"decision" varchar(32) DEFAULT 'pending' NOT NULL,
	"comment" text,
	"decided_at" timestamp
);
--> statement-breakpoint
CREATE TABLE "approvals_workflow" (
	"id" serial PRIMARY KEY NOT NULL,
	"entity_type" varchar(32) NOT NULL,
	"entity_id" integer NOT NULL,
	"entity_ref" varchar(64) NOT NULL,
	"project_id" integer,
	"title_ar" varchar(255) NOT NULL,
	"title_en" varchar(255) NOT NULL,
	"amount" numeric(14, 2) DEFAULT '0',
	"current_step" integer DEFAULT 1 NOT NULL,
	"status" varchar(32) DEFAULT 'pending' NOT NULL,
	"requested_by_email" varchar(255),
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "change_orders" (
	"id" serial PRIMARY KEY NOT NULL,
	"co_no" varchar(64) NOT NULL,
	"project_id" integer NOT NULL,
	"contract_id" integer,
	"title_ar" varchar(255) NOT NULL,
	"title_en" varchar(255) NOT NULL,
	"amount" numeric(14, 2) DEFAULT '0' NOT NULL,
	"time_extension_days" integer DEFAULT 0 NOT NULL,
	"status" varchar(32) DEFAULT 'pending' NOT NULL,
	"reason_ar" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "change_orders_co_no_unique" UNIQUE("co_no")
);
--> statement-breakpoint
CREATE TABLE "collections" (
	"id" serial PRIMARY KEY NOT NULL,
	"ipc_id" integer NOT NULL,
	"project_id" integer NOT NULL,
	"payment_date" varchar(32) NOT NULL,
	"amount" numeric(14, 2) DEFAULT '0' NOT NULL,
	"reference_no" varchar(64),
	"payment_method" varchar(32) DEFAULT 'bank_transfer' NOT NULL,
	"notes" text,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "correspondence" (
	"id" serial PRIMARY KEY NOT NULL,
	"project_id" integer,
	"direction" varchar(16) DEFAULT 'outgoing' NOT NULL,
	"serial_no" varchar(64) NOT NULL,
	"subject_ar" varchar(255) NOT NULL,
	"subject_en" varchar(255) NOT NULL,
	"party_name" varchar(255) NOT NULL,
	"letter_date" varchar(32) NOT NULL,
	"drive_url" text,
	"status" varchar(32) DEFAULT 'sent' NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "correspondence_serial_no_unique" UNIQUE("serial_no")
);
--> statement-breakpoint
CREATE TABLE "documents" (
	"id" serial PRIMARY KEY NOT NULL,
	"project_id" integer,
	"category" varchar(32) DEFAULT 'other' NOT NULL,
	"title_ar" varchar(255) NOT NULL,
	"title_en" varchar(255) NOT NULL,
	"serial_no" varchar(64),
	"revision" varchar(16) DEFAULT 'R0',
	"drive_url" text,
	"tags" varchar(255),
	"uploaded_by_email" varchar(255),
	"open_count" integer DEFAULT 0 NOT NULL,
	"last_opened_at" timestamp,
	"is_archived" boolean DEFAULT false NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "employees" (
	"id" serial PRIMARY KEY NOT NULL,
	"emp_no" varchar(32) NOT NULL,
	"full_name_ar" varchar(255) NOT NULL,
	"full_name_en" varchar(255) NOT NULL,
	"nationality" varchar(64) DEFAULT 'سعودي' NOT NULL,
	"job_title_ar" varchar(128) NOT NULL,
	"job_title_en" varchar(128) NOT NULL,
	"department" varchar(64) DEFAULT 'SITE' NOT NULL,
	"assigned_project_id" integer,
	"iqama_number" varchar(64),
	"iqama_expiry" varchar(32),
	"insurance_expiry" varchar(32),
	"salary" numeric(10, 2) DEFAULT '0',
	"status" varchar(32) DEFAULT 'active' NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "employees_emp_no_unique" UNIQUE("emp_no")
);
--> statement-breakpoint
CREATE TABLE "ipcs" (
	"id" serial PRIMARY KEY NOT NULL,
	"ipc_no" varchar(64) NOT NULL,
	"project_id" integer NOT NULL,
	"contract_id" integer,
	"period_from" varchar(32),
	"period_to" varchar(32),
	"ipc_type" varchar(32) DEFAULT 'interim' NOT NULL,
	"previous_cumulative" numeric(14, 2) DEFAULT '0' NOT NULL,
	"current_amount" numeric(14, 2) DEFAULT '0' NOT NULL,
	"cumulative_amount" numeric(14, 2) DEFAULT '0' NOT NULL,
	"advance_deduction" numeric(14, 2) DEFAULT '0' NOT NULL,
	"retention_deduction" numeric(14, 2) DEFAULT '0' NOT NULL,
	"change_orders_amount" numeric(14, 2) DEFAULT '0' NOT NULL,
	"net_before_vat" numeric(14, 2) DEFAULT '0' NOT NULL,
	"vat_amount" numeric(14, 2) DEFAULT '0' NOT NULL,
	"net_payable" numeric(14, 2) DEFAULT '0' NOT NULL,
	"paid_amount" numeric(14, 2) DEFAULT '0' NOT NULL,
	"due_date" varchar(32),
	"status" varchar(32) DEFAULT 'draft' NOT NULL,
	"notes" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "ipcs_ipc_no_unique" UNIQUE("ipc_no")
);
--> statement-breakpoint
CREATE TABLE "notifications" (
	"id" serial PRIMARY KEY NOT NULL,
	"target_role" varchar(64),
	"channel" varchar(32) DEFAULT 'in_app' NOT NULL,
	"title_ar" varchar(255) NOT NULL,
	"title_en" varchar(255) NOT NULL,
	"message_ar" text NOT NULL,
	"is_read" boolean DEFAULT false NOT NULL,
	"link_url" varchar(255),
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "rfq_quotes" (
	"id" serial PRIMARY KEY NOT NULL,
	"rfq_id" integer NOT NULL,
	"supplier_id" integer NOT NULL,
	"quoted_amount" numeric(14, 2) DEFAULT '0' NOT NULL,
	"delivery_days" integer DEFAULT 14 NOT NULL,
	"notes" text,
	"is_selected" boolean DEFAULT false NOT NULL
);
--> statement-breakpoint
CREATE TABLE "rfqs" (
	"id" serial PRIMARY KEY NOT NULL,
	"rfq_no" varchar(64) NOT NULL,
	"project_id" integer,
	"title_ar" varchar(255) NOT NULL,
	"title_en" varchar(255) NOT NULL,
	"due_date" varchar(32),
	"status" varchar(32) DEFAULT 'comparing' NOT NULL,
	"awarded_supplier_id" integer,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "rfqs_rfq_no_unique" UNIQUE("rfq_no")
);
--> statement-breakpoint
CREATE INDEX "idx_appr_step_wf" ON "approval_steps" USING btree ("workflow_id");--> statement-breakpoint
CREATE INDEX "idx_appr_status" ON "approvals_workflow" USING btree ("status");--> statement-breakpoint
CREATE INDEX "idx_co_project" ON "change_orders" USING btree ("project_id");--> statement-breakpoint
CREATE INDEX "idx_coll_ipc" ON "collections" USING btree ("ipc_id");--> statement-breakpoint
CREATE INDEX "idx_corr_project" ON "correspondence" USING btree ("project_id");--> statement-breakpoint
CREATE INDEX "idx_doc_project" ON "documents" USING btree ("project_id");--> statement-breakpoint
CREATE INDEX "idx_ipc_project" ON "ipcs" USING btree ("project_id");--> statement-breakpoint
CREATE INDEX "idx_rfq_q_rfq" ON "rfq_quotes" USING btree ("rfq_id");