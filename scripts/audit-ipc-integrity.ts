/**
 * Read-only integrity audit script for IPCs, approval workflows, and collections.
 * Usage: npx tsx scripts/audit-ipc-integrity.ts (or node --experimental-strip-types)
 * Never modifies or deletes any records.
 */
import "dotenv/config";
import { eq, sql } from "drizzle-orm";
import { db, ipcs, collections, approvalsWorkflow, approvalSteps } from "../src/db/index";

async function main() {
  const [allIpcs, allWorkflows, allSteps, collectionTotals] = await Promise.all([
    db.select().from(ipcs),
    db.select().from(approvalsWorkflow),
    db.select().from(approvalSteps),
    db
      .select({
        ipcId: collections.ipcId,
        totalCollected: sql<string>`COALESCE(SUM(${collections.amount}), 0)`,
      })
      .from(collections)
      .groupBy(collections.ipcId),
  ]);

  const wfByIpc = new Map<number, (typeof allWorkflows)[number]>();
  for (const wf of allWorkflows) {
    if (wf.entityType === "ipc") wfByIpc.set(wf.entityId, wf);
  }
  const colMap = new Map(collectionTotals.map((c) => [c.ipcId, Number(c.totalCollected)]));
  const stepsByWf = new Map<number, number>();
  for (const s of allSteps) {
    stepsByWf.set(s.workflowId, (stepsByWf.get(s.workflowId) ?? 0) + 1);
  }

  const issues: string[] = [];

  for (const ipc of allIpcs) {
    const wf = wfByIpc.get(ipc.id);
    if (!ipc.isArchived && !wf) {
      issues.push(`IPC #${ipc.id} (${ipc.ipcNo}) has no approval workflow`);
    }
    if (ipc.isArchived && wf && wf.status === "pending") {
      issues.push(`Archived IPC #${ipc.id} (${ipc.ipcNo}) still has pending workflow #${wf.id}`);
    }
    if (wf && !ipc.isArchived) {
      if (wf.status === "rejected" && ipc.status !== "rejected") {
        issues.push(`IPC #${ipc.id} (${ipc.ipcNo}) status=${ipc.status} mismatches rejected workflow #${wf.id}`);
      }
      if (wf.status === "approved" && !["approved", "paid", "overdue"].includes(ipc.status)) {
        issues.push(`IPC #${ipc.id} (${ipc.ipcNo}) status=${ipc.status} mismatches approved workflow #${wf.id}`);
      }
    }
    const ledgerPaid = Number((colMap.get(ipc.id) ?? 0).toFixed(2));
    const ipcPaid = Number(Number(ipc.paidAmount).toFixed(2));
    if (Math.abs(ledgerPaid - ipcPaid) > 0.01) {
      issues.push(`IPC #${ipc.id} (${ipc.ipcNo}) paidAmount=${ipcPaid} != collections sum=${ledgerPaid}`);
    }
    if (ipcPaid > Number(ipc.netPayable) + 0.01) {
      issues.push(`IPC #${ipc.id} (${ipc.ipcNo}) paidAmount=${ipcPaid} exceeds netPayable=${ipc.netPayable}`);
    }
  }

  for (const wf of allWorkflows) {
    if ((stepsByWf.get(wf.id) ?? 0) === 0) {
      issues.push(`Workflow #${wf.id} (${wf.entityRef}) has 0 approval steps`);
    }
  }

  console.log(
    JSON.stringify(
      {
        checkedAt: new Date().toISOString(),
        counts: {
          ipcs: allIpcs.length,
          workflows: allWorkflows.length,
          steps: allSteps.length,
        },
        issueCount: issues.length,
        issues,
      },
      null,
      2
    )
  );
  process.exit(0);
}

main().catch((err) => {
  console.error("Read-only audit failed:", err);
  process.exit(1);
});
