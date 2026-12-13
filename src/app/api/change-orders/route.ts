import { NextResponse } from "next/server";
import { and, desc, eq, inArray } from "drizzle-orm";
import { z } from "zod";
import { db, changeOrders, projects } from "@/db";
import { ensureOperationsSeeded } from "@/db/seed-operations";
import {
  authorizeProjectAction,
  canViewFinancialFields,
  getSessionUser,
  hasPermission,
  logAudit,
  sanitizeProjectRecord,
} from "@/lib/auth";
import { seesAllProjects } from "@/lib/rbac";
import { formatSerial } from "@/lib/sequences";
import { createApprovalWorkflow, cancelPendingWorkflowsForEntity } from "@/lib/approvals";

export const dynamic = "force-dynamic";

const coSchema = z.object({
  projectId: z.coerce.number().int(),
  titleAr: z.string().min(2),
  titleEn: z.string().min(2),
  amount: z.coerce.number(),
  timeExtensionDays: z.coerce.number().int().min(0).default(0),
  reasonAr: z.string().optional(),
});

export async function GET() {
  try {
    await ensureOperationsSeeded();
    const user = await getSessionUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    if (!hasPermission(user, "contracts", "view")) {
      return NextResponse.json({ error: "غير مصرح لك بعرض أوامر التغيير" }, { status: 403 });
    }

    const allAccess = seesAllProjects(user.roleCode);
    const canSeeFin = canViewFinancialFields(user);
    const allProjs = allAccess
      ? await db.select().from(projects).where(eq(projects.isArchived, false))
      : user.assignedProjectIds.length > 0
      ? await db
          .select()
          .from(projects)
          .where(and(inArray(projects.id, user.assignedProjectIds), eq(projects.isArchived, false)))
      : [];

    const projIds = allProjs.map((p) => p.id);
    const allCos =
      projIds.length > 0
        ? await db
            .select()
            .from(changeOrders)
            .where(inArray(changeOrders.projectId, projIds))
            .orderBy(desc(changeOrders.id))
        : [];
    const projMap = new Map(allProjs.map((p) => [p.id, sanitizeProjectRecord(p, canSeeFin)]));

    const data = allCos.map((c) => ({
      ...c,
      amount: canSeeFin ? c.amount : null,
      financialsHidden: !canSeeFin,
      project: projMap.get(c.projectId) ?? null,
    }));

    return NextResponse.json({
      data,
      projects: allProjs.map((p) => sanitizeProjectRecord(p, canSeeFin)),
      financialsVisible: canSeeFin,
    });
  } catch (error) {
    console.error("GET /api/change-orders error:", error);
    return NextResponse.json({ error: "تعذر تحميل أوامر التغيير" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const user = await getSessionUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    const canRaiseChangeOrder =
      hasPermission(user, "contracts", "view") &&
      ["GeneralManager", "ProjectsManagement", "ProjectManager", "Finance"].includes(user.roleCode);
    if (!canRaiseChangeOrder) {
      return NextResponse.json({ error: "غير مصرح لك بإنشاء أمر تغيير" }, { status: 403 });
    }

    const body = await request.json().catch(() => ({}));
    if (!hasPermission(user, "change_orders", "create")) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    const parsed = coSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "بيانات أمر التغيير غير صالحة" }, { status: 400 });
    }

        const authz = authorizeProjectAction(user, "change_orders", "create", parsed.data.projectId);
    if (!authz.allowed) {
      return NextResponse.json({ error: authz.error }, { status: authz.status });
    }

    const [proj] = await db
      .select({ id: projects.id })
      .from(projects)
      .where(and(eq(projects.id, parsed.data.projectId), eq(projects.isArchived, false)))
      .limit(1);
    if (!proj) {
      return NextResponse.json({ error: "المشروع غير موجود" }, { status: 400 });
    }

    const coNo = await formatSerial("CO", "co", 3);

    // F4: a change order must enter the approval engine the same way an IPC does,
    // so it shows up in /approvals, in the pending-approvals count and in the alerts.
    const created = await db.transaction(async (tx) => {
      const [row] = await tx
        .insert(changeOrders)
        .values({
          coNo,
          projectId: parsed.data.projectId,
          titleAr: parsed.data.titleAr,
          titleEn: parsed.data.titleEn,
          amount: parsed.data.amount.toFixed(2),
          timeExtensionDays: parsed.data.timeExtensionDays,
          reasonAr: parsed.data.reasonAr ?? null,
          status: "pending",
        })
        .returning();

      await createApprovalWorkflow(
        {
          entityType: "change_order",
          entityId: row.id,
          entityRef: row.coNo,
          projectId: row.projectId,
          titleAr: `اعتماد أمر التغيير ${row.coNo} (${row.titleAr})`,
          titleEn: `Approve Change Order ${row.coNo} (${row.titleEn})`,
          amount: row.amount,
          requestedByEmail: user.email,
        },
        tx
      );

      await logAudit(
        {
          userId: user.id,
          userEmail: user.email,
          action: "CREATE",
          entityType: "change_order",
          entityId: row.id,
          newValues: row,
        },
        tx
      );

      return row;
    });

    return NextResponse.json({ data: created }, { status: 201 });
  } catch (error) {
    console.error("POST /api/change-orders error:", error);
    return NextResponse.json({ error: "تعذر إنشاء أمر التغيير" }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  try {
    const user = await getSessionUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    if (!hasPermission(user, "approvals", "approve")) {
      return NextResponse.json({ error: "غير مصرح لك باعتماد أوامر التغيير" }, { status: 403 });
    }

    const body = await request.json().catch(() => ({}));
    const id = Number(body.id);
    const status = String(body.status ?? "");
    const reason = typeof body.reasonAr === "string" ? body.reasonAr.trim() : typeof body.comment === "string" ? body.comment.trim() : "";
    if (!id || !["pending", "approved", "rejected", "cancelled"].includes(status)) {
      return NextResponse.json({ error: "حالة غير صالحة" }, { status: 400 });
    }
    if ((status === "rejected" || status === "cancelled") && !reason) {
      return NextResponse.json(
        { error: status === "cancelled" ? "يجب إدخال سبب الإلغاء" : "يجب إدخال سبب الرفض" },
        { status: 400 }
      );
    }

    const [existing] = await db.select().from(changeOrders).where(eq(changeOrders.id, id)).limit(1);
    if (!existing) return NextResponse.json({ error: "أمر التغيير غير موجود" }, { status: 404 });

    const authz = authorizeProjectAction(user, "approvals", "approve", existing.projectId);
    if (!authz.allowed) {
      return NextResponse.json({ error: authz.error }, { status: authz.status });
    }

    if (existing.status === "approved") {
      return NextResponse.json(
        { error: "لا يمكن تعديل أمر تغيير معتمد؛ أنشئ أمر تغيير جديدًا للتسوية" },
        { status: 400 }
      );
    }

    const updated = await db.transaction(async (tx) => {
      const [row] = await tx
        .update(changeOrders)
        .set({ status, ...(reason ? { reasonAr: reason } : {}) })
        .where(and(eq(changeOrders.id, id), eq(changeOrders.status, existing.status)))
        .returning();

      if (!row) {
        throw new Error("CONCURRENT_CHANGE_ORDER_CONFLICT");
      }

      if (status === "approved" || status === "rejected" || status === "cancelled") {
        await cancelPendingWorkflowsForEntity(
          "change_order",
          id,
          status === "rejected"
            ? reason || "رفض من شاشة أوامر التغيير"
            : status === "cancelled"
            ? reason || "إلغاء من شاشة أوامر التغيير"
            : "اعتماد مباشر من شاشة أوامر التغيير",
          tx
        );
      }

      await logAudit(
        {
          userId: user.id,
          userEmail: user.email,
          action: "UPDATE",
          entityType: "change_order",
          entityId: id,
          oldValues: { status: existing.status },
          newValues: { status, reasonAr: reason || existing.reasonAr },
        },
        tx
      );

      return row;
    });

    return NextResponse.json({ data: updated });
  } catch (error) {
    console.error("PATCH /api/change-orders error:", error);
    return NextResponse.json({ error: "تعذر تحديث أمر التغيير" }, { status: 500 });
  }
}
