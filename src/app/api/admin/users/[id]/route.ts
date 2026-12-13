import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db, users, projectMembers } from "@/db";
import { getSessionUser, hasPermission, logAudit } from "@/lib/auth";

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
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const { id } = await context.params;
    const targetId = Number(id);
    if (!Number.isInteger(targetId)) {
      return NextResponse.json({ error: "Invalid user id" }, { status: 400 });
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
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    const body = await request.json().catch(() => ({}));
    const parsed = updateUserSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid payload" }, { status: 400 });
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
    return NextResponse.json({ error: "Failed to update user" }, { status: 500 });
  }
}
