CREATE TABLE "daily_reports" (
	"id" serial PRIMARY KEY NOT NULL,
	"project_id" integer NOT NULL,
	"report_no" varchar(64) NOT NULL,
	"report_date" varchar(32) NOT NULL,
	"weather" varchar(64) DEFAULT 'صحو / Clear' NOT NULL,
	"labor_count" integer DEFAULT 0 NOT NULL,
	"equipment_count" integer DEFAULT 0 NOT NULL,
	"work_summary_ar" text NOT NULL,
	"work_summary_en" text,
	"notes" text,
	"signature_data_url" text,
	"created_by_user_id" integer,
	"created_by_email" varchar(255),
	"status" varchar(32) DEFAULT 'submitted' NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "handovers" (
	"id" serial PRIMARY KEY NOT NULL,
	"project_id" integer NOT NULL,
	"handover_type" varchar(32) DEFAULT 'initial' NOT NULL,
	"handover_date" varchar(32) NOT NULL,
	"status" varchar(32) DEFAULT 'in_review' NOT NULL,
	"notes" text,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "progress_entries" (
	"id" serial PRIMARY KEY NOT NULL,
	"project_id" integer NOT NULL,
	"period_label" varchar(64) NOT NULL,
	"planned_pct" integer DEFAULT 0 NOT NULL,
	"actual_pct" integer DEFAULT 0 NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE TABLE "punch_items" (
	"id" serial PRIMARY KEY NOT NULL,
	"handover_id" integer,
	"project_id" integer NOT NULL,
	"location" varchar(150) NOT NULL,
	"description_ar" text NOT NULL,
	"severity" varchar(32) DEFAULT 'minor' NOT NULL,
	"status" varchar(32) DEFAULT 'open' NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "risks_issues" (
	"id" serial PRIMARY KEY NOT NULL,
	"project_id" integer NOT NULL,
	"title_ar" varchar(255) NOT NULL,
	"title_en" varchar(255) NOT NULL,
	"severity" varchar(32) DEFAULT 'medium' NOT NULL,
	"mitigation_ar" text,
	"status" varchar(32) DEFAULT 'open' NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "wbs_tasks" (
	"id" serial PRIMARY KEY NOT NULL,
	"project_id" integer NOT NULL,
	"code" varchar(32) NOT NULL,
	"title_ar" varchar(255) NOT NULL,
	"title_en" varchar(255) NOT NULL,
	"start_date" varchar(32) NOT NULL,
	"end_date" varchar(32) NOT NULL,
	"planned_pct" integer DEFAULT 0 NOT NULL,
	"actual_pct" integer DEFAULT 0 NOT NULL,
	"is_milestone" boolean DEFAULT false NOT NULL,
	"status" varchar(32) DEFAULT 'in_progress' NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE INDEX "idx_dr_project" ON "daily_reports" USING btree ("project_id");--> statement-breakpoint
CREATE INDEX "idx_handover_project" ON "handovers" USING btree ("project_id");--> statement-breakpoint
CREATE INDEX "idx_prog_project" ON "progress_entries" USING btree ("project_id");--> statement-breakpoint
CREATE INDEX "idx_punch_project" ON "punch_items" USING btree ("project_id");--> statement-breakpoint
CREATE INDEX "idx_risk_project" ON "risks_issues" USING btree ("project_id");--> statement-breakpoint
CREATE INDEX "idx_wbs_project" ON "wbs_tasks" USING btree ("project_id");