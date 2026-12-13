import { NextResponse } from "next/server";
import { asc, eq } from "drizzle-orm";
import { z } from "zod";
import { db, subcontractors } from "@/db";
import { ensureMasterSeeded } from "@/db/seed-master";
import { getSessionUser, hasPermission, logAudit } from "@/lib/auth";

export const dynamic = "force-dynamic";

const subSchema = z.object({
  code: z.string().min(2).max(32),
  nameAr: z.string().min(2).max(255),
  nameEn: z.string().min(2).max(255),
  specialtyAr: z.string().optional(),
  specialtyEn: z.string().optional(),
  contactName: z.string().optional(),
  phone: z.string().optional(),
  email: z.string().optional(),
  city: z.string().optional(),
  rating: z.coerce.number().int().min(1).max(5).default(4),
});

export async function GET() {
  try {
    await ensureMasterSeeded();
    const user = await getSessionUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    if (!hasPermission(user, "procurement", "view") && !hasPermission(user, "admin", "manage")) {
      return NextResponse.json({ error: "غير مصرح لك بعرض مقاولي الباطن" }, { status: 403 });
    }

    const data = await db.select().from(subcontractors).orderBy(asc(subcontractors.id));
    return NextResponse.json({ data });
  } catch (error) {
    console.error("GET /api/master/subcontractors error:", error);
    return NextResponse.json({ error: "Failed to load subcontractors" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    await ensureMasterSeeded();
    const user = await getSessionUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    if (!hasPermission(user, "procurement", "view") || user.roleCode === "ClientViewer" || user.roleCode === "SiteEngineer") {
      return NextResponse.json({ error: "غير مصرح لك بإضافة مقاولي الباطن" }, { status: 403 });
    }

    const body = await request.json().catch(() => ({}));
    const parsed = subSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Validation failed", details: parsed.error.flatten() }, { status: 400 });
    }

    const [created] = await db.insert(subcontractors).values(parsed.data).returning();
    await logAudit({
      userId: user.id,
      userEmail: user.email,
      action: "CREATE",
      entityType: "subcontractor",
      entityId: created.id,
      newValues: created,
    });

    return NextResponse.json({ data: created }, { status: 201 });
  } catch (error) {
    console.error("POST /api/master/subcontractors error:", error);
    return NextResponse.json({ error: "Failed to create subcontractor" }, { status: 500 });
  }
}

const subcontractorUpdateSchema = z.object({
  isArchived: z.boolean().optional(),
  id: z.coerce.number().int().positive(),
  nameAr: z.string().min(2).max(255).optional(),
  nameEn: z.string().min(2).max(255).optional(),
  specialtyAr: z.string().nullable().optional(),
  specialtyEn: z.string().nullable().optional(),
  contactName: z.string().nullable().optional(),
  phone: z.string().nullable().optional(),
  email: z.string().nullable().optional(),
  city: z.string().nullable().optional(),
  rating: z.coerce.number().int().min(1).max(5).optional(),
});

export async function PATCH(request: Request) {
  try {
    const user = await getSessionUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    if (!hasPermission(user, "procurement", "view")) {
      return NextResponse.json({ error: "غير مصرح لك بالتعديل" }, { status: 403 });
    }

    const body = await request.json().catch(() => ({}));
    const parsed = subcontractorUpdateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "بيانات التعديل غير صالحة", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const [row] = await db.select().from(subcontractors).where(eq(subcontractors.id, parsed.data.id)).limit(1);
    if (!row) return NextResponse.json({ error: "السجل غير موجود" }, { status: 404 });

    const { id, ...changes } = parsed.data;
    const patch = Object.fromEntries(Object.entries(changes).filter(([, v]) => v !== undefined));
    if (Object.keys(patch).length === 0) {
      return NextResponse.json({ error: "لا يوجد ما يُعدَّل" }, { status: 400 });
    }

    const [updated] = await db.update(subcontractors).set(patch).where(eq(subcontractors.id, id)).returning();

    await logAudit({
      userId: user.id,
      userEmail: user.email,
      action: "UPDATE",
      entityType: "subcontractor",
      entityId: String(id),
      oldValues: row,
      newValues: patch,
    });

    return NextResponse.json({ data: updated });
  } catch (error) {
    console.error("PATCH /api/master/subcontractors error:", error);
    return NextResponse.json({ error: "تعذر تحديث السجل" }, { status: 500 });
  }
}

/** Archiving keeps the record and its history; the restore button on the screen reverses it. */
export async function DELETE(request: Request) {
  try {
    const user = await getSessionUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    if (!hasPermission(user, "procurement", "view") || user.roleCode === "ClientViewer") {
      return NextResponse.json({ error: "غير مصرح لك بأرشفة السجل" }, { status: 403 });
    }
    const { searchParams } = new URL(request.url);
    const id = Number(searchParams.get("id"));
    if (!id) return NextResponse.json({ error: "Invalid id" }, { status: 400 });

    const [row] = await db.select().from(subcontractors).where(eq(subcontractors.id, id)).limit(1);
    if (!row) return NextResponse.json({ error: "السجل غير موجود" }, { status: 404 });

    const [updated] = await db
      .update(subcontractors)
      .set({ isArchived: true })
      .where(eq(subcontractors.id, id))
      .returning();

    await logAudit({
      userId: user.id,
      userEmail: user.email,
      action: "DELETE",
      entityType: "subcontractor",
      entityId: row.code,
      oldValues: { isArchived: false },
      newValues: { isArchived: true },
    });

    return NextResponse.json({ data: updated });
  } catch (error) {
    console.error("DELETE error:", error);
    return NextResponse.json({ error: "تعذر أرشفة السجل" }, { status: 500 });
  }
}
