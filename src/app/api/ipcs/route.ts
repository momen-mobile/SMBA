import { NextResponse } from "next/server";
import { desc, eq, inArray } from "drizzle-orm";
import { z } from "zod";
import { db, ipcs, collections, projects } from "@/db";
import { ensureOperationsSeeded } from "@/db/seed-operations";
import { getSessionUser, logAudit } from "@/lib/auth";
import { isFinancialViewer, seesAllProjects } from "@/lib/rbac";

export const dynamic = "force-dynamic";

const createIpcSchema = z.object({
  projectId: z.coerce.number().int(),
  ipcType: z.enum(["interim", "final"]).default("interim"),
  currentAmount: z.coerce.number().positive(),
  changeOrdersAmount: z.coerce.number().min(0).default(0),
  dueDate: z.string().optional(),
  notes: z.string().optional(),
});

export async function GET() {
  try {
    await ensureOperationsSeeded();
    const user = await getSessionUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    if (!isFinancialViewer(user.roleCode)) {
      return NextResponse.json({ error: "Forbidden: Financial access required" }, { status: 403 });
    }

    const allAccess = seesAllProjects(user.roleCode);
    const allProjects = allAccess
      ? await db.select().from(projects)
      : user.assignedProjectIds.length > 0
      ? await db.select().from(projects).where(inArray(projects.id, user.assignedProjectIds))
      : [];

    const projIds = allProjects.map((p) => p.id);
    const ipcList =
      projIds.length > 0
        ? await db.select().from(ipcs).where(inArray(ipcs.projectId, projIds)).orderBy(desc(ipcs.id))
        : [];
    const colList = await db.select().from(collections).orderBy(desc(collections.id));
    const projMap = new Map(allProjects.map((p) => [p.id, p]));

    const data = ipcList.map((i) => ({
      ...i,
      project: projMap.get(i.projectId) ?? null,
      collections: colList.filter((c) => c.ipcId === i.id),
    }));

    return NextResponse.json({ data, projects: allProjects });
  } catch (error) {
    console.error("GET /api/ipcs error:", error);
    return NextResponse.json({ error: "Failed to load IPCs" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    await ensureOperationsSeeded();
    const user = await getSessionUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    if (!isFinancialViewer(user.roleCode)) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const body = await request.json();
    const parsed = createIpcSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Validation failed", details: parsed.error.flatten() }, { status: 400 });
    }

    const prevIpcs = await db.select().from(ipcs).where(eq(ipcs.projectId, parsed.data.projectId));
    const prevCum = prevIpcs.reduce((max, i) => Math.max(max, Number(i.cumulativeAmount)), 0);

    const cur = parsed.data.currentAmount;
    const co = parsed.data.changeOrdersAmount;
    const advDed = Number((cur * 0.1).toFixed(2));
    const retDed = Number((cur * 0.1).toFixed(2));
    const netBeforeVat = Number((cur + co - advDed - retDed).toFixed(2));
    const vat = Number((netBeforeVat * 0.15).toFixed(2));
    const netPayable = Number((netBeforeVat + vat).toFixed(2));
    const ipcNo = `IPC-2026-${String(Date.now()).slice(-4)}`;

    const [created] = await db
      .insert(ipcs)
      .values({
        ipcNo,
        projectId: parsed.data.projectId,
        ipcType: parsed.data.ipcType,
        previousCumulative: prevCum.toFixed(2),
        currentAmount: cur.toFixed(2),
        cumulativeAmount: (prevCum + cur).toFixed(2),
        advanceDeduction: advDed.toFixed(2),
        retentionDeduction: retDed.toFixed(2),
        changeOrdersAmount: co.toFixed(2),
        netBeforeVat: netBeforeVat.toFixed(2),
        vatAmount: vat.toFixed(2),
        netPayable: netPayable.toFixed(2),
        paidAmount: "0.00",
        dueDate: parsed.data.dueDate ?? new Date().toISOString().slice(0, 10),
        status: "submitted",
        notes: parsed.data.notes ?? null,
      })
      .returning();

    await logAudit({
      userId: user.id,
      userEmail: user.email,
      action: "CREATE",
      entityType: "ipc",
      entityId: created.id,
      newValues: { ipcNo, netPayable },
    });

    return NextResponse.json({ data: created }, { status: 201 });
  } catch (error) {
    console.error("POST /api/ipcs error:", error);
    return NextResponse.json({ error: "Failed to create IPC" }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  try {
    const user = await getSessionUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    if (!isFinancialViewer(user.roleCode)) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const body = await request.json();
    const ipcId = Number(body.ipcId);
    const collectAmount = Number(body.collectAmount ?? 0);
    const newStatus = body.status ? String(body.status) : null;

    const [existing] = await db.select().from(ipcs).where(eq(ipcs.id, ipcId)).limit(1);
    if (!existing) return NextResponse.json({ error: "IPC not found" }, { status: 404 });

    let nextPaid = Number(existing.paidAmount);
    let computedStatus = newStatus ?? existing.status;

    if (collectAmount > 0) {
      nextPaid = Number((nextPaid + collectAmount).toFixed(2));
      await db.insert(collections).values({
        ipcId: existing.id,
        projectId: existing.projectId,
        paymentDate: new Date().toISOString().slice(0, 10),
        amount: collectAmount.toFixed(2),
        referenceNo: `COL-${String(Date.now()).slice(-5)}`,
        paymentMethod: "bank_transfer",
      });
      if (nextPaid >= Number(existing.netPayable)) {
        computedStatus = "paid";
      }
    }

    const [updated] = await db
      .update(ipcs)
      .set({ paidAmount: nextPaid.toFixed(2), status: computedStatus })
      .where(eq(ipcs.id, ipcId))
      .returning();

    await logAudit({
      userId: user.id,
      userEmail: user.email,
      action: "UPDATE",
      entityType: "ipc",
      entityId: ipcId,
      oldValues: { paidAmount: existing.paidAmount, status: existing.status },
      newValues: { paidAmount: updated.paidAmount, status: updated.status },
    });

    return NextResponse.json({ data: updated });
  } catch (error) {
    console.error("PATCH /api/ipcs error:", error);
    return NextResponse.json({ error: "Failed to update IPC" }, { status: 500 });
  }
}
