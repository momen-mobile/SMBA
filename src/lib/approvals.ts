import { db, approvalsWorkflow, approvalSteps } from "@/db";

export async function createApprovalWorkflow(input: {
  entityType: "ipc" | "change_order" | "quotation" | "rfq" | "daily_report";
  entityId: number;
  entityRef: string;
  projectId: number | null;
  titleAr: string;
  titleEn: string;
  amount: string;
  requestedByEmail: string;
}) {
  const [wf] = await db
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

  await db.insert(approvalSteps).values([
    { workflowId: wf.id, stepOrder: 1, roleCode: "ProjectsManagement", decision: "pending" },
    { workflowId: wf.id, stepOrder: 2, roleCode: "ProjectManager", decision: "pending" },
    { workflowId: wf.id, stepOrder: 3, roleCode: "GeneralManager", decision: "pending" },
  ]);

  return wf;
}
