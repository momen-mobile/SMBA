import { and, eq, inArray } from "drizzle-orm";
import { db, approvalsWorkflow, approvalSteps, type DbOrTx } from "@/db";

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
