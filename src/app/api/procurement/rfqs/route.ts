import { NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { db, rfqs, rfqQuotes, suppliers } from "@/db";
import { ensureOperationsSeeded } from "@/db/seed-operations";
import { getSessionUser, hasPermission, logAudit } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await ensureOperationsSeeded();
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

    const body = await request.json();
    const rfqId = Number(body.rfqId);
    const quoteId = Number(body.quoteId);
    const supplierId = Number(body.supplierId);

    await db.update(rfqQuotes).set({ isSelected: false }).where(eq(rfqQuotes.rfqId, rfqId));
    await db.update(rfqQuotes).set({ isSelected: true }).where(eq(rfqQuotes.id, quoteId));
    const [updated] = await db
      .update(rfqs)
      .set({ status: "awarded", awardedSupplierId: supplierId })
      .where(eq(rfqs.id, rfqId))
      .returning();

    await logAudit({
      userId: user.id,
      userEmail: user.email,
      action: "UPDATE",
      entityType: "rfq_award",
      entityId: rfqId,
      newValues: { awardedSupplierId: supplierId },
    });

    return NextResponse.json({ data: updated });
  } catch (error) {
    console.error("POST /api/procurement/rfqs error:", error);
    return NextResponse.json({ error: "Failed to award RFQ" }, { status: 500 });
  }
}
