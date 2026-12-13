/**
 * Adds the foreign keys the schema never declared.
 *
 * Every "*_id" column in src/db/schema.ts is a plain integer today, so nothing in
 * the database stops a row from pointing at a record that does not exist.
 *
 * Rules used, per the agreed split:
 *   restrict - the parent carries money or obligations (project, contract, client,
 *              supplier, IPC, tender, quotation, user). It is archived, not deleted,
 *              so a delete that would orphan or destroy history is refused.
 *   cascade  - the row only exists as part of its parent (IPC collections, approval
 *              steps, RFQ quotes, BOQ lines, WBS tasks, progress entries, punch items,
 *              contract guarantees, payment schedule, project members, role grants).
 *   set null - the child legitimately outlives the parent (documents and letters filed
 *              without a project, a quotation's converted targets, a supplier award,
 *              an employee's site assignment, an approval's project link).
 *
 * Default mode is a preview: it prints the constraint, counts rows that would fail it,
 * and writes nothing. --apply runs everything inside one transaction.
 *
 * Usage:
 *   DATABASE_URL="<connection string>" npx tsx scripts/apply-foreign-keys.ts
 *   DATABASE_URL="<connection string>" npx tsx scripts/apply-foreign-keys.ts --apply
 *   DATABASE_URL="<connection string>" npx tsx scripts/apply-foreign-keys.ts --print-sql
 */
import "dotenv/config";
import { sql } from "drizzle-orm";
import { db } from "../src/db/index";

type Action = "restrict" | "cascade" | "set null";

interface Fk {
  table: string;
  column: string;
  parent: string;
  action: Action;
  /** true when the column is nullable; set null requires it */
  nullable?: boolean;
}

const FKS: Fk[] = [
  // money and obligations: the parent is archived, never deleted
  { table: "contracts", column: "project_id", parent: "projects", action: "restrict" },
  { table: "contracts", column: "client_id", parent: "clients", action: "restrict" },
  { table: "ipcs", column: "project_id", parent: "projects", action: "restrict" },
  { table: "ipcs", column: "contract_id", parent: "contracts", action: "restrict" },
  { table: "collections", column: "project_id", parent: "projects", action: "restrict" },
  { table: "change_orders", column: "project_id", parent: "projects", action: "restrict" },
  { table: "change_orders", column: "contract_id", parent: "contracts", action: "set null", nullable: true },
  { table: "handovers", column: "project_id", parent: "projects", action: "restrict" },
  { table: "punch_items", column: "project_id", parent: "projects", action: "restrict" },
  { table: "daily_reports", column: "project_id", parent: "projects", action: "restrict" },
  { table: "contract_guarantees", column: "project_id", parent: "projects", action: "restrict" },
  { table: "rfqs", column: "project_id", parent: "projects", action: "restrict" },
  { table: "rfq_quotes", column: "supplier_id", parent: "suppliers", action: "restrict" },
  { table: "rfqs", column: "awarded_supplier_id", parent: "suppliers", action: "set null", nullable: true },
  { table: "tenders", column: "client_id", parent: "clients", action: "restrict" },
  { table: "quotations", column: "client_id", parent: "clients", action: "restrict" },
  { table: "quotations", column: "tender_id", parent: "tenders", action: "restrict", nullable: true },
  { table: "boq_items", column: "project_id", parent: "projects", action: "restrict", nullable: true },
  { table: "project_members", column: "user_id", parent: "users", action: "restrict" },
  { table: "audit_log", column: "user_id", parent: "users", action: "restrict", nullable: true },
  { table: "daily_reports", column: "created_by_user_id", parent: "users", action: "restrict", nullable: true },
  { table: "import_jobs", column: "imported_by_user_id", parent: "users", action: "restrict", nullable: true },

  // rows that only exist as part of a parent
  { table: "collections", column: "ipc_id", parent: "ipcs", action: "cascade" },
  { table: "approval_steps", column: "workflow_id", parent: "approvals_workflow", action: "cascade" },
  { table: "rfq_quotes", column: "rfq_id", parent: "rfqs", action: "cascade" },
  { table: "boq_items", column: "quotation_id", parent: "quotations", action: "cascade" },
  { table: "boq_items", column: "parent_id", parent: "boq_items", action: "cascade", nullable: true },
  { table: "wbs_tasks", column: "project_id", parent: "projects", action: "cascade" },
  { table: "progress_entries", column: "project_id", parent: "projects", action: "cascade" },
  { table: "punch_items", column: "handover_id", parent: "handovers", action: "cascade" },
  { table: "contract_guarantees", column: "contract_id", parent: "contracts", action: "cascade" },
  { table: "payment_schedule", column: "contract_id", parent: "contracts", action: "cascade" },
  { table: "project_members", column: "project_id", parent: "projects", action: "cascade" },
  { table: "role_permissions", column: "permission_id", parent: "permissions", action: "cascade" },
  { table: "risks_issues", column: "project_id", parent: "projects", action: "cascade" },

  // the child survives without the parent
  { table: "documents", column: "project_id", parent: "projects", action: "set null", nullable: true },
  { table: "correspondence", column: "project_id", parent: "projects", action: "set null", nullable: true },
  { table: "approvals_workflow", column: "project_id", parent: "projects", action: "set null", nullable: true },
  { table: "quotations", column: "converted_project_id", parent: "projects", action: "set null", nullable: true },
  { table: "quotations", column: "converted_contract_id", parent: "contracts", action: "set null", nullable: true },
  { table: "employees", column: "assigned_project_id", parent: "projects", action: "set null", nullable: true },
];

function constraintName(fk: Fk): string {
  return `fk_${fk.table}_${fk.column}`;
}

function addSql(fk: Fk): string {
  const onDelete = fk.action === "set null" ? "SET NULL" : fk.action.toUpperCase();
  return `ALTER TABLE "${fk.table}" ADD CONSTRAINT "${constraintName(fk)}" FOREIGN KEY ("${fk.column}") REFERENCES "${fk.parent}"("id") ON DELETE ${onDelete};`;
}

function indexSql(fk: Fk): string {
  return `CREATE INDEX IF NOT EXISTS "idx_${fk.table}_${fk.column}" ON "${fk.table}" ("${fk.column}");`;
}

async function main() {
  const apply = process.argv.includes("--apply");
  const printSql = process.argv.includes("--print-sql");

  if (printSql) {
    console.log("BEGIN;");
    for (const fk of FKS) {
      console.log(addSql(fk));
      console.log(indexSql(fk));
    }
    console.log("COMMIT;");
    process.exit(0);
  }

  console.log(apply ? "MODE: apply (one transaction)" : "MODE: preview (nothing will be written)");
  console.log(`${FKS.length} foreign keys planned\n`);

  let blocking = 0;
  for (const fk of FKS) {
    const existing = await db.execute(
      sql`SELECT 1 FROM pg_constraint WHERE conname = ${constraintName(fk)} LIMIT 1`
    );
    const hasIt = (existing.rows ?? []).length > 0;
    const orphans = await db.execute(
      sql.raw(
        `SELECT count(*)::int AS n FROM "${fk.table}" c WHERE c."${fk.column}" IS NOT NULL AND NOT EXISTS (SELECT 1 FROM "${fk.parent}" p WHERE p."id" = c."${fk.column}")`
      )
    );
    const n = Number((orphans.rows?.[0] as { n?: number } | undefined)?.n ?? 0);
    if (n > 0) blocking += 1;
    const state = hasIt ? "already present" : n > 0 ? `BLOCKED: ${n} orphan row(s)` : "ready";
    console.log(`${fk.table}.${fk.column} -> ${fk.parent} [${fk.action}] ${state}`);
  }

  if (blocking > 0) {
    console.log(`\n${blocking} constraint(s) would fail on the current data. Nothing was written.`);
    process.exit(1);
  }
  if (!apply) {
    console.log("\nPreview only. Re-run with --apply to create these constraints.");
    process.exit(0);
  }

  await db.execute(sql.raw("BEGIN"));
  try {
    for (const fk of FKS) {
      await db.execute(sql.raw(addSql(fk)));
      await db.execute(sql.raw(indexSql(fk)));
    }
    await db.execute(sql.raw("COMMIT"));
    console.log("\nAll constraints created and committed.");
  } catch (error) {
    await db.execute(sql.raw("ROLLBACK"));
    console.error("Rolled back, nothing changed:", error);
    process.exit(1);
  }
  process.exit(0);
}

main().catch((error) => {
  console.error("failed:", error);
  process.exit(1);
});
