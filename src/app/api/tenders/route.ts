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

export async function GET(request: Request) {
  const archived = new URL(request.url).searchParams.get("archived") === "1";
  try {
    await ensureCommercialSeeded();
    const user = await getSessionUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    if (!hasPermission(user, "tenders", "view")) {
      return NextResponse.json({ error: "غير مصرح لك بعرض المناقصات" }, { status: 403 });
    }

    const allTenders = await db
      .select()
      .from(tenders)
      .where(eq(tenders.isArchived, archived))
      .orderBy(desc(tenders.id));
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

    const body = await request.json().catch(() => ({}));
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
    const body = await request.json().catch(() => ({}));
    const id = Number(body.id);

    // Restore path: an archived tender comes back without touching its status.
    if (body.isArchived === false) {
      const [restored] = await db
        .update(tenders)
        .set({ isArchived: false })
        .where(eq(tenders.id, id))
        .returning();
      if (!restored) return NextResponse.json({ error: "المناقصة غير موجودة" }, { status: 404 });
      await logAudit({
        userId: user.id,
        userEmail: user.email,
        action: "UPDATE",
        entityType: "tender",
        entityId: id,
        oldValues: { isArchived: true },
        newValues: { isArchived: false },
      });
      return NextResponse.json({ data: restored });
    }

    const status = String(body.status ?? "");
    if (!id || !["under_study", "submitted", "won", "lost", "cancelled"].includes(status)) {
      return NextResponse.json({ error: "Invalid tender status update" }, { status: 400 });
    }
    const reason = typeof body.reasonAr === "string" ? body.reasonAr.trim() : "";

    const [existingTender] = await db.select().from(tenders).where(eq(tenders.id, id)).limit(1);
    const notesWithReason =
      status === "cancelled" && reason
        ? [existingTender?.notes, `سبب الإلغاء: ${reason}`].filter(Boolean).join(" | ")
        : existingTender?.notes ?? null;

    const [updated] = await db
      .update(tenders)
      .set({ status, notes: notesWithReason })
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

/** Archiving keeps the tender and its history; the restore button on the screen reverses it. */
export async function DELETE(request: Request) {
  try {
    const user = await getSessionUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    if (!hasPermission(user, "tenders", "view") || user.roleCode === "ClientViewer") {
      return NextResponse.json({ error: "غير مصرح لك بأرشفة المناقصة" }, { status: 403 });
    }
    const { searchParams } = new URL(request.url);
    const id = Number(searchParams.get("id"));
    if (!id) return NextResponse.json({ error: "Invalid id" }, { status: 400 });

    const [row] = await db.select().from(tenders).where(eq(tenders.id, id)).limit(1);
    if (!row) return NextResponse.json({ error: "المناقصة غير موجودة" }, { status: 404 });

    const [updated] = await db
      .update(tenders)
      .set({ isArchived: true })
      .where(eq(tenders.id, id))
      .returning();

    await logAudit({
      userId: user.id,
      userEmail: user.email,
      action: "DELETE",
      entityType: "tender",
      entityId: row.tenderNo,
      oldValues: { isArchived: false },
      newValues: { isArchived: true },
    });

    return NextResponse.json({ data: updated });
  } catch (error) {
    console.error("DELETE /api/tenders error:", error);
    return NextResponse.json({ error: "تعذر أرشفة المناقصة" }, { status: 500 });
  }
}
