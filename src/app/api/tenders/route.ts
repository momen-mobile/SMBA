import { NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { z } from "zod";
import { db, tenders, clients } from "@/db";
import { ensureCommercialSeeded } from "@/db/seed-commercial";
import { getSessionUser, hasPermission, logAudit } from "@/lib/auth";

export const dynamic = "force-dynamic";

const tenderSchema = z.object({
  tenderNo: z.string().min(2).max(64),
  titleAr: z.string().min(2).max(255),
  titleEn: z.string().min(2).max(255),
  clientId: z.coerce.number().int().optional().nullable(),
  sector: z.string().default("private"),
  region: z.string().default("الرياض"),
  submissionDeadline: z.string().optional(),
  estimatedValue: z.coerce.number().min(0).default(0),
  status: z.enum(["under_study", "submitted", "won", "lost", "cancelled"]).default("under_study"),
});

export async function GET() {
  try {
    await ensureCommercialSeeded();
    const user = await getSessionUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    if (!hasPermission(user, "tenders", "view")) {
      return NextResponse.json({ error: "غير مصرح لك بعرض المناقصات" }, { status: 403 });
    }

    const allTenders = await db.select().from(tenders).orderBy(desc(tenders.id));
    const allClients = await db.select().from(clients);
    const clientMap = new Map(allClients.map((c) => [c.id, c]));

    const data = allTenders.map((t) => ({
      ...t,
      client: t.clientId ? clientMap.get(t.clientId) ?? null : null,
    }));

    return NextResponse.json({ data, clients: allClients });
  } catch (error) {
    console.error("GET /api/tenders error:", error);
    return NextResponse.json({ error: "Failed to load tenders" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    await ensureCommercialSeeded();
    const user = await getSessionUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    if (!hasPermission(user, "tenders", "view") || user.roleCode === "ClientViewer") {
      return NextResponse.json({ error: "غير مصرح لك بإنشاء مناقصة" }, { status: 403 });
    }

    const body = await request.json();
    const parsed = tenderSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Validation failed", details: parsed.error.flatten() }, { status: 400 });
    }

    const [created] = await db
      .insert(tenders)
      .values({
        ...parsed.data,
        estimatedValue: String(parsed.data.estimatedValue),
      })
      .returning();

    await logAudit({
      userId: user.id,
      userEmail: user.email,
      action: "CREATE",
      entityType: "tender",
      entityId: created.id,
      newValues: created,
    });

    return NextResponse.json({ data: created }, { status: 201 });
  } catch (error) {
    console.error("POST /api/tenders error:", error);
    return NextResponse.json({ error: "Failed to create tender" }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  try {
    const user = await getSessionUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    if (!hasPermission(user, "approvals", "approve")) {
      return NextResponse.json({ error: "غير مصرح لك بتغيير حالة المناقصة" }, { status: 403 });
    }
    const body = await request.json();
    const id = Number(body.id);
    const status = String(body.status ?? "");
    if (!id || !["under_study", "submitted", "won", "lost", "cancelled"].includes(status)) {
      return NextResponse.json({ error: "Invalid tender status update" }, { status: 400 });
    }
    const [updated] = await db
      .update(tenders)
      .set({ status })
      .where(eq(tenders.id, id))
      .returning();
    await logAudit({
      userId: user.id,
      userEmail: user.email,
      action: "UPDATE",
      entityType: "tender",
      entityId: id,
      newValues: { status },
    });
    return NextResponse.json({ data: updated });
  } catch (error) {
    console.error("PATCH /api/tenders error:", error);
    return NextResponse.json({ error: "Failed to update tender" }, { status: 500 });
  }
}
