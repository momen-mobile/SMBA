import { NextResponse } from "next/server";
import { asc } from "drizzle-orm";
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

    const body = await request.json();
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
