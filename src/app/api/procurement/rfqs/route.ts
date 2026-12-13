import { NextResponse } from "next/server";
import { z } from "zod";
import { desc, eq } from "drizzle-orm";
import { db, rfqs, rfqQuotes, suppliers } from "@/db";
import { ensureOperationsSeeded } from "@/db/seed-operations";
import { getSessionUser, hasPermission, logAudit } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const user = await getSessionUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    if (!hasPermission(user, "procurement", "view")) {
      return NextResponse.json({ error: "غير مصرح لك بعرض طلبات التسعير" }, { status: 403 });
    }

    const allRfqs = await db.select().from(rfqs).orderBy(desc(rfqs.id));
    const allQuotes = await db.select().from(rfqQuotes);
    const allSuppliers = await db.select().from(suppliers);
    const supMap = new Map(allSuppliers.map((s) => [s.id, s]));

    const data = allRfqs.map((r) => ({
      ...r,
      quotes: allQuotes
        .filter((q) => q.rfqId === r.id)
        .map((q) => ({ ...q, supplier: supMap.get(q.supplierId) ?? null })),
    }));

    return NextResponse.json({ data });
  } catch (error) {
    console.error("GET /api/procurement/rfqs error:", error);
    return NextResponse.json({ error: "Failed to load RFQs" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const user = await getSessionUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    if (!hasPermission(user, "procurement", "award")) {
      return NextResponse.json({ error: "غير مصرح لك بترسية عروض الموردين" }, { status: 403 });
    }

    const body = await request.json().catch(() => ({}));
    const rfqId = Number(body.rfqId);
    const quoteId = Number(body.quoteId);
    const supplierId = Number(body.supplierId);

    if (!Number.isInteger(rfqId) || rfqId <= 0 || !Number.isInteger(quoteId) || quoteId <= 0) {
      return NextResponse.json({ error: "طلب التسعير أو العرض غير صالح" }, { status: 400 });
    }

    const [rfq] = await db.select().from(rfqs).where(eq(rfqs.id, rfqId)).limit(1);
    if (!rfq) return NextResponse.json({ error: "طلب التسعير غير موجود" }, { status: 404 });
    if (rfq.status === "cancelled") {
      return NextResponse.json({ error: "لا يمكن ترسية طلب تسعير ملغى" }, { status: 409 });
    }

    const [quote] = await db.select().from(rfqQuotes).where(eq(rfqQuotes.id, quoteId)).limit(1);
    if (!quote) return NextResponse.json({ error: "العرض غير موجود" }, { status: 404 });
    if (quote.rfqId !== rfqId) {
      return NextResponse.json({ error: "هذا العرض لا يتبع طلب التسعير المحدد" }, { status: 400 });
    }
    const resolvedSupplierId = quote.supplierId;
    if (Number.isInteger(supplierId) && supplierId > 0 && supplierId !== resolvedSupplierId) {
      return NextResponse.json({ error: "المورد لا يطابق العرض المختار" }, { status: 400 });
    }

    await db.update(rfqQuotes).set({ isSelected: false }).where(eq(rfqQuotes.rfqId, rfqId));
    await db.update(rfqQuotes).set({ isSelected: true }).where(eq(rfqQuotes.id, quoteId));
    const [updated] = await db
      .update(rfqs)
      .set({ status: "awarded", awardedSupplierId: resolvedSupplierId })
      .where(eq(rfqs.id, rfqId))
      .returning();

    await logAudit({
      userId: user.id,
      userEmail: user.email,
      action: "UPDATE",
      entityType: "rfq_award",
      entityId: rfqId,
      newValues: { awardedSupplierId: resolvedSupplierId },
    });

    return NextResponse.json({ data: updated });
  } catch (error) {
    console.error("POST /api/procurement/rfqs error:", error);
    return NextResponse.json({ error: "Failed to award RFQ" }, { status: 500 });
  }
}

const rfqUpdateSchema = z.object({
  id: z.coerce.number().int().positive(),
  status: z.enum(["comparing", "awarded", "closed", "cancelled"]).optional(),
  awardedSupplierId: z.coerce.number().int().nullable().optional(),
  dueDate: z.string().max(32).nullable().optional(),
});

/** Awards or closes an RFQ. Awarding records which supplier won; nothing is deleted. */
export async function PATCH(request: Request) {
  try {
    const user = await getSessionUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    if (!hasPermission(user, "procurement", "award")) {
      return NextResponse.json({ error: "غير مصرح لك بترسية أو إغلاق طلب التسعير" }, { status: 403 });
    }

    const body = await request.json().catch(() => ({}));
    const parsed = rfqUpdateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "بيانات التعديل غير صالحة", details: parsed.error.flatten() }, { status: 400 });
    }

    const [rfq] = await db.select().from(rfqs).where(eq(rfqs.id, parsed.data.id)).limit(1);
    if (!rfq) return NextResponse.json({ error: "طلب التسعير غير موجود" }, { status: 404 });

    const { id, ...changes } = parsed.data;
    const patch = Object.fromEntries(Object.entries(changes).filter(([, v]) => v !== undefined));
    if (Object.keys(patch).length === 0) {
      return NextResponse.json({ error: "لا يوجد ما يُعدَّل" }, { status: 400 });
    }
    if (patch.status === "awarded" && !("awardedSupplierId" in patch) && !rfq.awardedSupplierId) {
      return NextResponse.json({ error: "اختر المورد الفائز قبل الترسية" }, { status: 400 });
    }

    const [updated] = await db.update(rfqs).set(patch).where(eq(rfqs.id, id)).returning();

    await logAudit({
      userId: user.id,
      userEmail: user.email,
      action: "UPDATE",
      entityType: "rfq",
      entityId: rfq.rfqNo,
      oldValues: { status: rfq.status, awardedSupplierId: rfq.awardedSupplierId },
      newValues: patch,
    });

    return NextResponse.json({ data: updated });
  } catch (error) {
    console.error("PATCH /api/procurement/rfqs error:", error);
    return NextResponse.json({ error: "تعذر تحديث طلب التسعير" }, { status: 500 });
  }
}
