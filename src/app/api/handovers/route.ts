import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db, punchItems, projects } from "@/db";
import { authorizeProjectAction, getSessionUser, logAudit, hasPermission } from "@/lib/auth";

const punchCreateSchema = z.object({
  projectId: z.coerce.number().int(),
  location: z.string().min(2),
  descriptionAr: z.string().min(2),
  severity: z.enum(["minor", "major", "critical"]).default("minor"),
});

export async function POST(request: Request) {
  try {
    const user = await getSessionUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    if (user.roleCode === "ClientViewer") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const body = await request.json().catch(() => ({}));
    if (!hasPermission(user, "handovers", "create")) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    const parsed = punchCreateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "بيانات الملاحظة غير صالحة" }, { status: 400 });
    }

        const authz = authorizeProjectAction(user, "handovers", "create", parsed.data.projectId);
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

    const [created] = await db
      .insert(punchItems)
      .values({ ...parsed.data, status: "open" })
      .returning();

    await logAudit({
      userId: user.id,
      userEmail: user.email,
      action: "CREATE",
      entityType: "punch_item",
      entityId: created.id,
      newValues: created,
    });

    return NextResponse.json({ data: created }, { status: 201 });
  } catch (error) {
    console.error("POST /api/handovers error:", error);
    return NextResponse.json({ error: "تعذر إضافة الملاحظة" }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  try {
    const user = await getSessionUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    if (user.roleCode === "ClientViewer") {
      return NextResponse.json({ error: "غير مصرح لك بتعديل بنود الملاحظات" }, { status: 403 });
    }

    const body = await request.json().catch(() => ({}));
    const id = Number(body.id);
    const status = String(body.status ?? "");
    if (!id || !["open", "rectified", "verified"].includes(status)) {
      return NextResponse.json({ error: "حالة غير صالحة" }, { status: 400 });
    }

    const [existing] = await db.select().from(punchItems).where(eq(punchItems.id, id)).limit(1);
    if (!existing) return NextResponse.json({ error: "البند غير موجود" }, { status: 404 });

    if (!hasPermission(user, "handovers", "create")) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    const authz = authorizeProjectAction(user, "handovers", "create", existing.projectId);
    if (!authz.allowed) {
      return NextResponse.json({ error: authz.error }, { status: authz.status });
    }

    const [updated] = await db
      .update(punchItems)
      .set({ status })
      .where(eq(punchItems.id, id))
      .returning();

    await logAudit({
      userId: user.id,
      userEmail: user.email,
      action: "UPDATE",
      entityType: "punch_item",
      entityId: id,
      oldValues: { status: existing.status },
      newValues: { status },
    });

    return NextResponse.json({ data: updated });
  } catch (error) {
    console.error("PATCH /api/handovers error:", error);
    return NextResponse.json({ error: "تعذر تحديث الملاحظة" }, { status: 500 });
  }
}
