import { NextResponse } from "next/server";
import { and, asc, eq } from "drizzle-orm";
import { z } from "zod";
import { db, roles, permissions, rolePermissions } from "@/db";
import { ensureAuthSeeded } from "@/db/seed-auth";
import { getSessionUser, hasPermission, invalidatePermissionCache, logAudit } from "@/lib/auth";

export const dynamic = "force-dynamic";

const toggleSchema = z.object({
  roleCode: z.string().min(2),
  permissionId: z.number().int(),
  allowed: z.boolean(),
});

export async function GET() {
  try {
    const actor = await getSessionUser();
    if (!actor) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    if (!hasPermission(actor, "admin", "manage")) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const allRoles = await db.select().from(roles).orderBy(asc(roles.id));
    const allPerms = await db.select().from(permissions).orderBy(asc(permissions.id));
    const matrix = await db.select().from(rolePermissions);

    return NextResponse.json({ roles: allRoles, permissions: allPerms, matrix });
  } catch (error) {
    console.error("GET /api/admin/roles error:", error);
    return NextResponse.json({ error: "Failed to load role matrix" }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  try {
    const actor = await getSessionUser();
    if (!actor) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    if (!hasPermission(actor, "admin", "manage")) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const body = await request.json().catch(() => ({}));
    const parsed = toggleSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid payload" }, { status: 400 });
    }

    const [existing] = await db
      .select()
      .from(rolePermissions)
      .where(
        and(
          eq(rolePermissions.roleCode, parsed.data.roleCode),
          eq(rolePermissions.permissionId, parsed.data.permissionId)
        )
      )
      .limit(1);

    if (existing) {
      await db
        .update(rolePermissions)
        .set({ allowed: parsed.data.allowed })
        .where(eq(rolePermissions.id, existing.id));
    } else {
      await db.insert(rolePermissions).values(parsed.data);
    }

    // A matrix change takes effect immediately, not after the cache window.
    invalidatePermissionCache();

    await logAudit({
      userId: actor.id,
      userEmail: actor.email,
      action: "UPDATE",
      entityType: "role_permission",
      entityId: `${parsed.data.roleCode}:${parsed.data.permissionId}`,
      oldValues: { allowed: existing?.allowed ?? false },
      newValues: { allowed: parsed.data.allowed },
    });

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("PATCH /api/admin/roles error:", error);
    return NextResponse.json({ error: "Failed to update permission" }, { status: 500 });
  }
}
