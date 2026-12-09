import { NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { z } from "zod";
import { db, changeOrders, projects } from "@/db";
import { ensureOperationsSeeded } from "@/db/seed-operations";
import { getSessionUser, logAudit } from "@/lib/auth";

export const dynamic = "force-dynamic";

const coSchema = z.object({
  projectId: z.coerce.number().int(),
  titleAr: z.string().min(2),
  titleEn: z.string().min(2),
  amount: z.coerce.number(),
  timeExtensionDays: z.coerce.number().int().min(0).default(0),
  reasonAr: z.string().optional(),
});

export async function GET() {
  try {
    await ensureOperationsSeeded();
    const user = await getSessionUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const allCos = await db.select().from(changeOrders).orderBy(desc(changeOrders.id));
    const allProjs = await db.select().from(projects);
    const projMap = new Map(allProjs.map((p) => [p.id, p]));

    const data = allCos.map((c) => ({
      ...c,
      project: projMap.get(c.projectId) ?? null,
    }));

    return NextResponse.json({ data, projects: allProjs });
  } catch (error) {
    console.error("GET /api/change-orders error:", error);
    return NextResponse.json({ error: "Failed to load change orders" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const user = await getSessionUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    if (user.roleCode === "ClientViewer") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const body = await request.json();
    const parsed = coSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Validation failed" }, { status: 400 });
    }

    const coNo = `CO-2026-${String(Date.now()).slice(-3)}`;
    const [created] = await db
      .insert(changeOrders)
      .values({
        coNo,
        projectId: parsed.data.projectId,
        titleAr: parsed.data.titleAr,
        titleEn: parsed.data.titleEn,
        amount: parsed.data.amount.toFixed(2),
        timeExtensionDays: parsed.data.timeExtensionDays,
        reasonAr: parsed.data.reasonAr ?? null,
        status: "pending",
      })
      .returning();

    await logAudit({
      userId: user.id,
      userEmail: user.email,
      action: "CREATE",
      entityType: "change_order",
      entityId: created.id,
      newValues: created,
    });

    return NextResponse.json({ data: created }, { status: 201 });
  } catch (error) {
    console.error("POST /api/change-orders error:", error);
    return NextResponse.json({ error: "Failed to create change order" }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  try {
    const user = await getSessionUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    const body = await request.json();
    const id = Number(body.id);
    const status = String(body.status ?? "");
    if (!id || !["pending", "approved", "rejected"].includes(status)) {
      return NextResponse.json({ error: "Invalid status" }, { status: 400 });
    }
    const [updated] = await db
      .update(changeOrders)
      .set({ status })
      .where(eq(changeOrders.id, id))
      .returning();
    return NextResponse.json({ data: updated });
  } catch (error) {
    console.error("PATCH /api/change-orders error:", error);
    return NextResponse.json({ error: "Failed to update change order" }, { status: 500 });
  }
}
