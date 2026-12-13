import { NextResponse } from "next/server";
import { and, asc, desc, eq, inArray } from "drizzle-orm";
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
import { validateApprovalDecisionInput } from "@/lib/ipc-integrity";
import { ensurePendingChangeOrderWorkflows } from "@/lib/approvals";

export const dynamic = "force-dynamic";

// Seeding and the change-order reconcile only need to run once per server instance.
// The first request used to pay that cost, which is what made the first load slow.
let approvalsWarm = false;

const decisionSchema = z.object({
  workflowId: z.coerce.number().int().positive(),
  decision: z.enum(["approved", "rejected"]).default("approved"),
  comment: z.string().max(2000).optional().nullable(),
  // Separation of duties: the same person may only pass a second step of the same
  // workflow when they say so explicitly, and that confirmation is audited.
  confirmSameApprover: z.boolean().optional(),
});

export async function GET() {
  try {
    const user = await getSessionUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    if (!hasPermission(user, "approvals", "view") && !hasPermission(user, "approvals", "approve")) {
      return NextResponse.json({ error: "غير مصرح لك بعرض الموافقات" }, { status: 403 });
    }

    const allAccess = seesAllProjects(user.roleCode);
    const canSeeFin = canViewFinancialFields(user);

    // F4: change orders awaiting approval that predate the workflow fix get their workflow
    // here, so they appear in the list, in the count and in the alerts (idempotent).
    if (!approvalsWarm && hasPermission(user, "approvals", "approve")) {
      try {
        await ensurePendingChangeOrderWorkflows();
        approvalsWarm = true;
      } catch (reconcileError) {
        console.error("approvals reconcile failed:", reconcileError);
      }
    }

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
    const comment = parsed.data.comment ? String(parsed.data.comment).trim() : null;

    const decisionCheck = validateApprovalDecisionInput(decision, comment);
    if (!decisionCheck.valid) {
      return NextResponse.json({ error: decisionCheck.error }, { status: 400 });
    }

    const txResult = await db.transaction(async (tx) => {
      const [wf] = await tx
        .select()
        .from(approvalsWorkflow)
        .where(eq(approvalsWorkflow.id, workflowId))
        .limit(1);

      if (!wf) return { error: "طلب الموافقة غير موجود", status: 404 as const };
      if (!canAccessProject(user, wf.projectId)) {
        return { error: "غير مصرح لك بهذا المشروع", status: 403 as const };
      }
      if (wf.status !== "pending") {
        return { error: "تمت معالجة هذا الطلب بالفعل", status: 400 as const };
      }

      const steps = await tx
        .select()
        .from(approvalSteps)
        .where(eq(approvalSteps.workflowId, workflowId))
        .orderBy(asc(approvalSteps.stepOrder));

      const current = steps.find((s) => s.stepOrder === wf.currentStep);
      if (!current) return { error: "لا توجد خطوة معلقة", status: 400 as const };

      if (!canOverrideApprovalStep(user.roleCode) && user.roleCode !== current.roleCode) {
        return {
          error: `هذه الخطوة تتطلب دور: ${current.roleCode}`,
          status: 403 as const,
        };
      }

      // Separation of duties: one person cannot walk a record through two steps of the
      // same approval chain. The general manager may still do it, but only by confirming
      // it on the screen, and the confirmation is written to the audit log below.
      const decidedEarlier = steps.filter(
        (s) => s.stepOrder < wf.currentStep && s.decision !== "cancelled" && s.approverEmail
      );
      const sameApproverStep = decidedEarlier.find((s) => s.approverEmail === user.email);
      const overrideConfirmed = parsed.data.confirmSameApprover === true;
      if (sameApproverStep && !(canOverrideApprovalStep(user.roleCode) && overrideConfirmed)) {
        return {
          error: canOverrideApprovalStep(user.roleCode)
            ? `أنت اعتمدت الخطوة ${sameApproverStep.stepOrder} بنفسك. اعتماد خطوتين متتاليتين يتطلب تأكيداً صريحاً وفصل المهام مفضل.`
            : `لا يمكنك اعتماد خطوتين متتاليتين على نفس الطلب؛ الخطوة ${sameApproverStep.stepOrder} اعتمدتها بنفسك. حوّل الطلب إلى معتمد آخر.`,
          status: 409 as const,
        };
      }

      // Atomic conditional claim on the pending step to prevent duplicate concurrent decisions
      const [claimedStep] = await tx
        .update(approvalSteps)
        .set({
          decision,
          approverEmail: user.email,
          comment,
          decidedAt: new Date(),
        })
        .where(and(eq(approvalSteps.id, current.id), eq(approvalSteps.decision, "pending")))
        .returning();

      if (!claimedStep) {
        return {
          error: "تمت معالجة هذه الخطوة بالفعل في طلب متزامن",
          status: 409 as const,
        };
      }

      const isLast = wf.currentStep >= steps.length;
      const nextStatus = decision === "rejected" ? "rejected" : isLast ? "approved" : "pending";
      const nextStep = decision === "approved" && !isLast ? wf.currentStep + 1 : wf.currentStep;

      const [updated] = await tx
        .update(approvalsWorkflow)
        .set({ currentStep: nextStep, status: nextStatus })
        .where(
          and(
            eq(approvalsWorkflow.id, workflowId),
            eq(approvalsWorkflow.status, "pending"),
            eq(approvalsWorkflow.currentStep, wf.currentStep)
          )
        )
        .returning();

      if (!updated) {
        throw new Error("CONCURRENT_WORKFLOW_CONFLICT");
      }

      if (nextStatus === "approved" || nextStatus === "rejected") {
        if (wf.entityType === "ipc") {
          await tx
            .update(ipcs)
            .set({ status: nextStatus })
            .where(eq(ipcs.id, Number(wf.entityId)));
        } else if (wf.entityType === "change_order") {
          await tx
            .update(changeOrders)
            .set({ status: nextStatus })
            .where(eq(changeOrders.id, Number(wf.entityId)));
        }
      }

      await logAudit(
        {
          userId: user.id,
          userEmail: user.email,
          action: "UPDATE",
          entityType: "approval_workflow",
          entityId: workflowId,
          oldValues: { currentStep: wf.currentStep, status: wf.status },
          newValues: {
            decision,
            step: current.roleCode,
            status: nextStatus,
            syncedEntity: `${wf.entityType}#${wf.entityId}`,
            comment,
            sameApproverOverride: Boolean(sameApproverStep && overrideConfirmed),
            previousApprover: sameApproverStep?.approverEmail ?? null,
          },
        },
        tx
      );

      return { data: updated, status: 200 as const };
    });

    if ("error" in txResult) {
      return NextResponse.json({ error: txResult.error }, { status: txResult.status });
    }

    return NextResponse.json({ data: txResult.data });
  } catch (error) {
    console.error("POST /api/approvals error:", error);
    return NextResponse.json({ error: "تعذر تنفيذ الموافقة" }, { status: 500 });
  }
}

const cancelSchema = z.object({
  workflowId: z.coerce.number().int().positive(),
  reason: z.string().min(3).max(500),
});

/**
 * Cancels a pending approval request. Nothing is deleted: the workflow keeps its
 * steps and history, and the status change is written to the audit log.
 */
export async function DELETE(request: Request) {
  try {
    const user = await getSessionUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    if (!hasPermission(user, "approvals", "approve")) {
      return NextResponse.json({ error: "غير مصرح لك بإلغاء الموافقات" }, { status: 403 });
    }

    const body = await request.json().catch(() => null);
    const parsed = cancelSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "بيانات الإلغاء غير صالحة", details: parsed.error.flatten() }, { status: 400 });
    }

    const [wf] = await db
      .select()
      .from(approvalsWorkflow)
      .where(eq(approvalsWorkflow.id, parsed.data.workflowId))
      .limit(1);
    if (!wf) return NextResponse.json({ error: "طلب الموافقة غير موجود" }, { status: 404 });
    if (!canAccessProject(user, wf.projectId)) {
      return NextResponse.json({ error: "غير مصرح لك بهذا المشروع" }, { status: 403 });
    }
    if (wf.status !== "pending") {
      return NextResponse.json({ error: "لا يمكن إلغاء طلب تم البت فيه" }, { status: 409 });
    }

    const [updated] = await db
      .update(approvalsWorkflow)
      .set({ status: "cancelled" })
      .where(eq(approvalsWorkflow.id, wf.id))
      .returning();

    await logAudit({
      userId: user.id,
      userEmail: user.email,
      action: "UPDATE",
      entityType: "approval_workflow",
      entityId: wf.entityRef,
      oldValues: { status: wf.status, currentStep: wf.currentStep },
      newValues: { status: "cancelled", reason: parsed.data.reason },
    });

    return NextResponse.json({ data: updated });
  } catch (error) {
    console.error("DELETE /api/approvals error:", error);
    return NextResponse.json({ error: "تعذر إلغاء طلب الموافقة" }, { status: 500 });
  }
}
