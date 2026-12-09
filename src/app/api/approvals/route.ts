import { NextResponse } from "next/server";
import { asc, desc, eq } from "drizzle-orm";
import { db, approvalsWorkflow, approvalSteps } from "@/db";
import { ensureOperationsSeeded } from "@/db/seed-operations";
import { getSessionUser, hasPermission, logAudit } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await ensureOperationsSeeded();
    const user = await getSessionUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    if (!hasPermission(user, "approvals", "view") && !hasPermission(user, "approvals", "approve")) {
      return NextResponse.json({ error: "غير مصرح لك بعرض الموافقات" }, { status: 403 });
    }

    const workflows = await db.select().from(approvalsWorkflow).orderBy(desc(approvalsWorkflow.id));
    const steps = await db.select().from(approvalSteps).orderBy(asc(approvalSteps.stepOrder));

    const data = workflows.map((wf) => ({
      ...wf,
      steps: steps.filter((s) => s.workflowId === wf.id),
    }));

    return NextResponse.json({ data });
  } catch (error) {
    console.error("GET /api/approvals error:", error);
    return NextResponse.json({ error: "Failed to load approvals" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const user = await getSessionUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const body = await request.json();
    const workflowId = Number(body.workflowId);
    const decision = body.decision === "rejected" ? "rejected" : "approved";
    const comment = body.comment ? String(body.comment) : null;

    const [wf] = await db
      .select()
      .from(approvalsWorkflow)
      .where(eq(approvalsWorkflow.id, workflowId))
      .limit(1);

    if (!wf) return NextResponse.json({ error: "Workflow not found" }, { status: 404 });

    const steps = await db
      .select()
      .from(approvalSteps)
      .where(eq(approvalSteps.workflowId, workflowId))
      .orderBy(asc(approvalSteps.stepOrder));

    const current = steps.find((s) => s.stepOrder === wf.currentStep);
    if (!current) return NextResponse.json({ error: "No pending step" }, { status: 400 });

    if (user.roleCode !== "GeneralManager" && user.roleCode !== current.roleCode) {
      return NextResponse.json(
        { error: `Step requires role: ${current.roleCode}` },
        { status: 403 }
      );
    }

    await db
      .update(approvalSteps)
      .set({
        decision,
        approverEmail: user.email,
        comment,
        decidedAt: new Date(),
      })
      .where(eq(approvalSteps.id, current.id));

    const isLast = wf.currentStep >= steps.length;
    const nextStatus = decision === "rejected" ? "rejected" : isLast ? "approved" : "pending";
    const nextStep = decision === "approved" && !isLast ? wf.currentStep + 1 : wf.currentStep;

    const [updated] = await db
      .update(approvalsWorkflow)
      .set({ currentStep: nextStep, status: nextStatus })
      .where(eq(approvalsWorkflow.id, workflowId))
      .returning();

    await logAudit({
      userId: user.id,
      userEmail: user.email,
      action: "UPDATE",
      entityType: "approval_workflow",
      entityId: workflowId,
      newValues: { decision, step: current.roleCode, status: nextStatus, comment },
    });

    return NextResponse.json({ data: updated });
  } catch (error) {
    console.error("POST /api/approvals error:", error);
    return NextResponse.json({ error: "Failed to process approval" }, { status: 500 });
  }
}
