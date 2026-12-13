import { NextResponse } from "next/server";
import { eq, sql } from "drizzle-orm";
import { z } from "zod";
import { db, users, projectMembers } from "@/db";
import { getSessionUser, hasPermission, logAudit, revokeSessions } from "@/lib/auth";

const updateUserSchema = z.object({
  roleCode: z.string().min(2).optional(),
  isActive: z.boolean().optional(),
  projectIds: z.array(z.number().int()).optional(),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await getSessionUser();
    if (!actor) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    if (!hasPermission(actor, "admin", "manage")) {
      return NextResponse.json({ error: "غير مصرح لك بتعديل المستخدمين" }, { status: 403 });
    }

    const { id } = await context.params;
    const targetId = Number(id);
    if (!Number.isInteger(targetId)) {
      return NextResponse.json({ error: "رقم المستخدم غير صالح" }, { status: 400 });
    }

    const [existing] = await db
      .select({
        id: users.id,
        email: users.email,
        roleCode: users.roleCode,
        isActive: users.isActive,
      })
      .from(users)
      .where(eq(users.id, targetId))
      .limit(1);

    if (!existing) {
      return NextResponse.json({ error: "المستخدم غير موجود" }, { status: 404 });
    }

    const body = await request.json().catch(() => ({}));
    const parsed = updateUserSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "بيانات المستخدم غير صالحة، يرجى مراجعة الحقول" },
        { status: 400 }
      );
    }

    // Nobody disables their own account: it would lock the console out of its last admin.
    if (parsed.data.isActive === false && targetId === actor.id) {
      return NextResponse.json({ error: "لا يمكنك تعطيل حسابك الحالي" }, { status: 400 });
    }

    const [updated] = await db
      .update(users)
      .set({
        roleCode: parsed.data.roleCode ?? existing.roleCode,
        isActive: parsed.data.isActive ?? existing.isActive,
        updatedAt: new Date(),
      })
      .where(eq(users.id, targetId))
      .returning({
        id: users.id,
        email: users.email,
        roleCode: users.roleCode,
        isActive: users.isActive,
      });

    // Disabling an account also drops the sessions it already holds.
    if (parsed.data.isActive === false) {
      await revokeSessions(targetId);
    }

    if (parsed.data.projectIds) {
      await db.delete(projectMembers).where(eq(projectMembers.userId, targetId));
      if (parsed.data.projectIds.length > 0) {
        await db.insert(projectMembers).values(
          parsed.data.projectIds.map((pid) => ({
            projectId: pid,
            userId: targetId,
            roleInProject: updated.roleCode,
            canViewFinancials: false,
          }))
        );
      }
    }

    await logAudit({
      userId: actor.id,
      userEmail: actor.email,
      action: "UPDATE",
      entityType: "user",
      entityId: targetId,
      oldValues: existing,
      newValues: { ...updated, projectIds: parsed.data.projectIds },
    });

    return NextResponse.json({ data: updated });
  } catch (error) {
    console.error("PATCH /api/admin/users/[id] error:", error);
    return NextResponse.json({ error: "تعذر تحديث المستخدم" }, { status: 500 });
  }
}

/**
 * Deleting a user is a last resort and only for a mistake account. An account that owns
 * records (projects, reports, IPCs, audit entries) is never deleted, because deleting it
 * would orphan that history: the caller is told to disable it instead.
 */
export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await getSessionUser();
    if (!actor) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    if (!hasPermission(actor, "admin", "manage")) {
      return NextResponse.json({ error: "غير مصرح لك بحذف المستخدمين" }, { status: 403 });
    }

    const { id } = await context.params;
    const targetId = Number(id);
    if (!Number.isInteger(targetId)) {
      return NextResponse.json({ error: "رقم المستخدم غير صالح" }, { status: 400 });
    }
    if (targetId === actor.id) {
      return NextResponse.json({ error: "لا يمكنك حذف حسابك الحالي" }, { status: 400 });
    }

    const [existing] = await db
      .select({ id: users.id, email: users.email, roleCode: users.roleCode })
      .from(users)
      .where(eq(users.id, targetId))
      .limit(1);
    if (!existing) return NextResponse.json({ error: "المستخدم غير موجود" }, { status: 404 });

    const [owned] = await db
      .select({ total: sql<number>`count(*)::int` })
      .from(users)
      .where(
        sql`exists (select 1 from audit_log a where a.user_id = ${targetId} or a.user_email = ${existing.email})
          or exists (select 1 from daily_reports d where d.created_by_user_id = ${targetId} or d.created_by_email = ${existing.email})
          or exists (select 1 from documents doc where doc.uploaded_by_email = ${existing.email})`
      );

    const ownedCount = Number(owned?.total ?? 0);
    if (ownedCount > 0) {
      return NextResponse.json(
        {
          error:
            "هذا الحساب مرتبط بسجلات (تقارير أو مستندات أو سجل تدقيق) ولا يمكن حذفه. عطّله بدلاً من ذلك للحفاظ على السجل.",
        },
        { status: 409 }
      );
    }

    await db.delete(projectMembers).where(eq(projectMembers.userId, targetId));
    await db.delete(users).where(eq(users.id, targetId));

    await logAudit({
      userId: actor.id,
      userEmail: actor.email,
      action: "DELETE",
      entityType: "user",
      entityId: targetId,
      oldValues: existing,
      newValues: { deleted: true },
    });

    return NextResponse.json({ data: { id: targetId, deleted: true } });
  } catch (error) {
    console.error("DELETE /api/admin/users/[id] error:", error);
    return NextResponse.json({ error: "تعذر حذف المستخدم" }, { status: 500 });
  }
}
