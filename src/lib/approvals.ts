import { and, eq, inArray } from "drizzle-orm";
import { db, approvalsWorkflow, approvalSteps, changeOrders, type DbOrTx } from "@/db";

export async function createApprovalWorkflow(
  input: {
    entityType: "ipc" | "change_order" | "quotation" | "rfq" | "daily_report";
    entityId: number;
    entityRef: string;
    projectId: number | null;
    titleAr: string;
    titleEn: string;
    amount: string;
    requestedByEmail: string;
  },
  executor: DbOrTx = db
) {
  const [wf] = await executor
    .insert(approvalsWorkflow)
    .values({
      entityType: input.entityType,
      entityId: input.entityId,
      entityRef: input.entityRef,
      projectId: input.projectId,
      titleAr: input.titleAr,
      titleEn: input.titleEn,
      amount: input.amount,
      currentStep: 1,
      status: "pending",
      requestedByEmail: input.requestedByEmail,
    })
    .returning();

  await executor.insert(approvalSteps).values([
    { workflowId: wf.id, stepOrder: 1, roleCode: "ProjectsManagement", decision: "pending" },
    { workflowId: wf.id, stepOrder: 2, roleCode: "ProjectManager", decision: "pending" },
    { workflowId: wf.id, stepOrder: 3, roleCode: "GeneralManager", decision: "pending" },
  ]);

  return wf;
}

export async function cancelPendingWorkflowsForEntity(
  entityType: "ipc" | "change_order" | "quotation" | "rfq" | "daily_report",
  entityId: number,
  reason: string,
  executor: DbOrTx = db
) {
  const cancelled = await executor
    .update(approvalsWorkflow)
    .set({ status: "cancelled" })
    .where(
      and(
        eq(approvalsWorkflow.entityType, entityType),
        eq(approvalsWorkflow.entityId, entityId),
        eq(approvalsWorkflow.status, "pending")
      )
    )
    .returning({ id: approvalsWorkflow.id });

  if (cancelled.length > 0) {
    const wfIds = cancelled.map((w) => w.id);
    await executor
      .update(approvalSteps)
      .set({ decision: "cancelled", comment: reason, decidedAt: new Date() })
      .where(and(inArray(approvalSteps.workflowId, wfIds), eq(approvalSteps.decision, "pending")));
  }

  return cancelled.length;
}

/**
 * F4: change orders are created with status "pending" but the approval engine only knows
 * about rows in approvals_workflow, so a change order raised outside the workflow (or before
 * this fix) could never be approved and never counted. This reconciles the two: every
 * change order awaiting approval gets the same 3-step workflow an IPC gets. Idempotent.
 */
export async function ensurePendingChangeOrderWorkflows(executor: DbOrTx = db) {
  const pendingCos = await executor
    .select({
      id: changeOrders.id,
      coNo: changeOrders.coNo,
      titleAr: changeOrders.titleAr,
      titleEn: changeOrders.titleEn,
      projectId: changeOrders.projectId,
      amount: changeOrders.amount,
    })
    .from(changeOrders)
    .where(eq(changeOrders.status, "pending"));

  if (pendingCos.length === 0) return 0;

  const covered = await executor
    .select({ entityId: approvalsWorkflow.entityId })
    .from(approvalsWorkflow)
    .where(
      and(
        eq(approvalsWorkflow.entityType, "change_order"),
        eq(approvalsWorkflow.status, "pending")
      )
    );
  const coveredIds = new Set(covered.map((c) => c.entityId));

  let created = 0;
  for (const co of pendingCos) {
    if (coveredIds.has(co.id)) continue;
    await createApprovalWorkflow(
      {
        entityType: "change_order",
        entityId: co.id,
        entityRef: co.coNo,
        projectId: co.projectId,
        titleAr: `اعتماد أمر التغيير ${co.coNo} (${co.titleAr})`,
        titleEn: `Approve Change Order ${co.coNo} (${co.titleEn})`,
        amount: String(co.amount),
        requestedByEmail: "system@smba.sa",
      },
      executor
    );
    created += 1;
  }
  return created;
}
