import { NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { z } from "zod";
import { db, tenders, clients } from "@/db";
import { ensureCommercialSeeded } from "@/db/seed-commercial";
import { getSessionUser, hasPermission, logAudit } from "@/lib/auth";
import { arabicZodError } from "@/lib/validation";

export const dynamic = "force-dynamic";

const TENDER_FIELDS_AR: Record<string, string> = {
  tenderNo: "رمز المناقصة",
  titleAr: "عنوان المناقصة بالعربية",
  titleEn: "عنوان المناقصة بالإنجليزية",
  clientId: "العميل",
  sector: "القطاع",
  region: "المنطقة",
  submissionDeadline: "موعد تقديم المناقصة",
  estimatedValue: "القيمة التقديرية",
  status: "حالة المناقصة",
};

const tenderSchema = z.object({
  // Blank is allowed: the server then proposes the next number in the year's series,
  // the same way a project code is proposed.
  tenderNo: z.string().max(64).optional(),
  titleAr: z.string().min(2, "عنوان المناقصة بالعربية مطلوب").max(255),
  titleEn: z.string().min(2, "عنوان المناقصة بالإنجليزية مطلوب").max(255),
  clientId: z.coerce.number().int().optional().nullable(),
  sector: z.string().default("private"),
  region: z.string().default("الرياض"),
  submissionDeadline: z
    .string({ required_error: "موعد تقديم المناقصة مطلوب", invalid_type_error: "موعد تقديم المناقصة مطلوب" })
    .regex(/^\d{4}-\d{2}-\d{2}$/, "موعد تقديم المناقصة مطلوب بصيغة تاريخ صحيحة"),
  estimatedValue: z.coerce.number().min(0).default(0),
  status: z.enum(["under_study", "submitted", "won", "lost", "cancelled"], {
    errorMap: () => ({ message: "حالة المناقصة غير معتمدة" }),
  }).default("under_study"),
});

/** Next free number in this year's TND series, so the user does not type it by hand. */
async function nextTenderNo(): Promise<string> {
  const year = new Date().getFullYear();
  const prefix = `TND-${year}-`;
  const rows = await db.select({ tenderNo: tenders.tenderNo }).from(tenders);
  const max = rows
    .filter((r) => r.tenderNo.startsWith(prefix))
    .map((r) => Number(r.tenderNo.slice(prefix.length)))
    .filter((n) => Number.isFinite(n))
    .reduce((m, n) => Math.max(m, n), 0);
  return `${prefix}${String(max + 1).padStart(2, "0")}`;
}

export async function GET(request: Request) {
  const archived = new URL(request.url).searchParams.get("archived") === "1";
  try {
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
    const user = await getSessionUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    if (!hasPermission(user, "tenders", "view") || user.roleCode === "ClientViewer") {
      return NextResponse.json({ error: "غير مصرح لك بإنشاء مناقصة" }, { status: 403 });
    }

    const body = await request.json().catch(() => ({}));
    const parsed = tenderSchema.safeParse(body);
    if (!parsed.success) {
      const arabic = arabicZodError(parsed.error, TENDER_FIELDS_AR, "بيانات المناقصة غير مكتملة");
      return NextResponse.json({ error: arabic.error, fields: arabic.fields }, { status: 400 });
    }

    const tenderNo = (parsed.data.tenderNo ?? "").trim() || (await nextTenderNo());
    const [duplicate] = await db
      .select({ id: tenders.id })
      .from(tenders)
      .where(eq(tenders.tenderNo, tenderNo))
      .limit(1);
    if (duplicate) {
      return NextResponse.json({ error: `رمز المناقصة «${tenderNo}» مستخدم بالفعل` }, { status: 409 });
    }

    const [created] = await db
      .insert(tenders)
      .values({
        ...parsed.data,
        tenderNo,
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
    return NextResponse.json({ error: "تعذر حفظ المناقصة، يرجى المحاولة مرة أخرى" }, { status: 500 });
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
