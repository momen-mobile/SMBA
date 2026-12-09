import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db, punchItems } from "@/db";
import { getSessionUser, logAudit } from "@/lib/auth";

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

    const body = await request.json();
    const parsed = punchCreateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Validation failed" }, { status: 400 });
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
    return NextResponse.json({ error: "Failed to create punch item" }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  try {
    const user = await getSessionUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const body = await request.json();
    const id = Number(body.id);
    const status = String(body.status ?? "");
    if (!id || !["open", "rectified", "verified"].includes(status)) {
      return NextResponse.json({ error: "Invalid punch status" }, { status: 400 });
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
      newValues: { status },
    });

    return NextResponse.json({ data: updated });
  } catch (error) {
    console.error("PATCH /api/handovers error:", error);
    return NextResponse.json({ error: "Failed to update punch item" }, { status: 500 });
  }
}
