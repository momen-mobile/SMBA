import { NextResponse } from "next/server";
import { asc, desc, eq, inArray } from "drizzle-orm";
import { z } from "zod";
import { db, approvalsWorkflow, approvalSteps, ipcs, changeOrders } from "@/db";
import { ensureOperationsSeeded } from "@/db/seed-operations";
import {
  canAccessProject,
  canViewFinancialFields,
  getSessionUser,
  hasPermission,
  logAudit,
} from "@/lib/auth";
import { canOverrideApprovalStep, seesAllProjects } from "@/lib/rbac";

export const dynamic = "force-dynamic";

const decisionSchema = z.object({
  workflowId: z.coerce.number().int().positive(),
  decision: z.enum(["approved", "rejected"]).default("approved"),
  comment: z.string().max(2000).optional().nullable(),
});

export async function GET() {
  try {
    await ensureOperationsSeeded();
    const user = await getSessionUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    if (!hasPermission(user, "approvals", "view") && !hasPermission(user, "approvals", "approve")) {
      return NextResponse.json({ error: "غير مصرح لك بعرض الموافقات" }, { status: 403 });
    }

    const allAccess = seesAllProjects(user.roleCode);
    const canSeeFin = canViewFinancialFields(user);

    const workflows = allAccess
      ? await db.select().from(approvalsWorkflow).orderBy(desc(approvalsWorkflow.id))
      : user.assignedProjectIds.length > 0
      ? await db
          .select()
          .from(approvalsWorkflow)
          .where(inArray(approvalsWorkflow.projectId, user.assignedProjectIds))
          .orderBy(desc(approvalsWorkflow.id))
      : [];

    const wfIds = workflows.map((w) => w.id);
    const [steps, allIpcs, allCos] = await Promise.all([
      wfIds.length > 0
        ? db
            .select()
            .from(approvalSteps)
            .where(inArray(approvalSteps.workflowId, wfIds))
            .orderBy(asc(approvalSteps.stepOrder))
        : Promise.resolve([]),
      db.select({ id: ipcs.id, status: ipcs.status }).from(ipcs),
      db.select({ id: changeOrders.id, status: changeOrders.status }).from(changeOrders),
    ]);

    const ipcMap = new Map(allIpcs.map((i) => [i.id, i.status]));
    const coMap = new Map(allCos.map((c) => [c.id, c.status]));

    const data = workflows.map((wf) => ({
      ...wf,
      amount: canSeeFin ? wf.amount : null,
      financialsHidden: !canSeeFin,
      entityStatus:
        wf.entityType === "ipc"
          ? ipcMap.get(wf.entityId) ?? null
          : wf.entityType === "change_order"
          ? coMap.get(wf.entityId) ?? null
          : null,
      steps: steps.filter((s) => s.workflowId === wf.id),
    }));

    return NextResponse.json({ data });
  } catch (error) {
    console.error("GET /api/approvals error:", error);
    return NextResponse.json({ error: "تعذر تحميل الموافقات" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const user = await getSessionUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    if (!hasPermission(user, "approvals", "approve")) {
      return NextResponse.json({ error: "غير مصرح لك باعتماد الموافقات" }, { status: 403 });
    }

    const body = await request.json().catch(() => null);
    const parsed = decisionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "بيانات الموافقة غير صالحة", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const { workflowId } = parsed.data;
    const decision = parsed.data.decision;
    const comment = parsed.data.comment ? String(parsed.data.comment) : null;

    const [wf] = await db
      .select()
      .from(approvalsWorkflow)
      .where(eq(approvalsWorkflow.id, workflowId))
      .limit(1);

    if (!wf) return NextResponse.json({ error: "طلب الموافقة غير موجود" }, { status: 404 });
    if (!canAccessProject(user, wf.projectId)) {
      return NextResponse.json({ error: "غير مصرح لك بهذا المشروع" }, { status: 403 });
    }
    if (wf.status !== "pending") {
      return NextResponse.json({ error: "تمت معالجة هذا الطلب بالفعل" }, { status: 400 });
    }

    const steps = await db
      .select()
      .from(approvalSteps)
      .where(eq(approvalSteps.workflowId, workflowId))
      .orderBy(asc(approvalSteps.stepOrder));

    const current = steps.find((s) => s.stepOrder === wf.currentStep);
    if (!current) return NextResponse.json({ error: "لا توجد خطوة معلقة" }, { status: 400 });

    if (!canOverrideApprovalStep(user.roleCode) && user.roleCode !== current.roleCode) {
      return NextResponse.json(
        { error: `هذه الخطوة تتطلب دور: ${current.roleCode}` },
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

    // T2: Sync final approval/rejection to linked IPC or Change Order
    if (nextStatus === "approved" || nextStatus === "rejected") {
      if (wf.entityType === "ipc") {
        await db
          .update(ipcs)
          .set({ status: nextStatus })
          .where(eq(ipcs.id, Number(wf.entityId)));
      } else if (wf.entityType === "change_order") {
        await db
          .update(changeOrders)
          .set({ status: nextStatus })
          .where(eq(changeOrders.id, Number(wf.entityId)));
      }
    }

    await logAudit({
      userId: user.id,
      userEmail: user.email,
      action: "UPDATE",
      entityType: "approval_workflow",
      entityId: workflowId,
      newValues: {
        decision,
        step: current.roleCode,
        status: nextStatus,
        syncedEntity: `${wf.entityType}#${wf.entityId}`,
        comment,
      },
    });

    return NextResponse.json({ data: updated });
  } catch (error) {
    console.error("POST /api/approvals error:", error);
    return NextResponse.json({ error: "تعذر تنفيذ الموافقة" }, { status: 500 });
  }
}
