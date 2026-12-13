import { NextResponse } from "next/server";
import { and, desc, eq, inArray } from "drizzle-orm";
import { z } from "zod";
import { db, contracts, clients, projects, paymentSchedule } from "@/db";
import { ensureCommercialSeeded } from "@/db/seed-commercial";
import {
  authorizeProjectAction,
  canViewFinancialFields,
  getSessionUser,
  hasPermission,
  logAudit,
  sanitizeProjectRecord,
} from "@/lib/auth";
import { seesAllProjects } from "@/lib/rbac";

export const dynamic = "force-dynamic";

const contractSchema = z.object({
  contractNo: z.string().min(2).max(64),
  titleAr: z.string().min(2).max(255),
  titleEn: z.string().min(2).max(255),
  contractType: z.enum(["lump_sum", "unit_price", "cost_plus", "turnkey"]).default("lump_sum"),
  value: z.coerce.number().min(0),
  durationDays: z.coerce.number().int().min(1).default(365),
  clientId: z.coerce.number().int().optional().nullable(),
  projectId: z.coerce.number().int({ message: "اختر المشروع المرتبط بالعقد" }).positive("اختر المشروع المرتبط بالعقد"),
  advancePct: z.coerce.number().min(0).max(50).default(10),
  retentionPct: z.coerce.number().min(0).max(25).default(10),
  status: z.enum(["draft", "active", "suspended", "finished", "closed"]).default("active"),
});

export async function GET() {
  try {
    await ensureCommercialSeeded();
    const user = await getSessionUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    if (!hasPermission(user, "contracts", "view")) {
      return NextResponse.json({ error: "غير مصرح لك بعرض العقود" }, { status: 403 });
    }

    const allAccess = seesAllProjects(user.roleCode);
    const canSeeFin = canViewFinancialFields(user);
    const allProjects = allAccess
      ? await db.select().from(projects).where(eq(projects.isArchived, false))
      : user.assignedProjectIds.length > 0
      ? await db
          .select()
          .from(projects)
          .where(and(inArray(projects.id, user.assignedProjectIds), eq(projects.isArchived, false)))
      : [];

    const projIds = allProjects.map((p) => p.id);
    const allContracts =
      projIds.length > 0
        ? await db
            .select()
            .from(contracts)
            .where(and(inArray(contracts.projectId, projIds), eq(contracts.isArchived, false)))
            .orderBy(desc(contracts.id))
        : [];
    const contractIds = allContracts.map((c) => c.id);
    const [allClients, allSchedules] = await Promise.all([
      db.select().from(clients).where(eq(clients.isActive, true)),
      canSeeFin && contractIds.length > 0
        ? db.select().from(paymentSchedule).where(inArray(paymentSchedule.contractId, contractIds))
        : Promise.resolve([]),
    ]);

    const clientMap = new Map(allClients.map((c) => [c.id, c]));
    const projectMap = new Map(allProjects.map((p) => [p.id, sanitizeProjectRecord(p, canSeeFin)]));

    const data = allContracts.map((c) => ({
      ...c,
      value: canSeeFin ? c.value : null,
      advancePct: canSeeFin ? c.advancePct : null,
      retentionPct: canSeeFin ? c.retentionPct : null,
      financialsHidden: !canSeeFin,
      client: c.clientId ? clientMap.get(c.clientId) ?? null : null,
      project: c.projectId ? projectMap.get(c.projectId) ?? null : null,
      paymentSchedule: canSeeFin ? allSchedules.filter((s) => s.contractId === c.id) : [],
    }));

    const activeProjIds = new Set(
      allContracts.filter((c) => c.status === "active" && c.projectId).map((c) => c.projectId!)
    );
    const availableProjects = allProjects
      .filter((p) => !activeProjIds.has(p.id))
      .map((p) => sanitizeProjectRecord(p, canSeeFin));

    return NextResponse.json({
      data,
      clients: allClients,
      projects: allProjects.map((p) => sanitizeProjectRecord(p, canSeeFin)),
      availableProjects,
      financialsVisible: canSeeFin,
    });
  } catch (error) {
    console.error("GET /api/contracts error:", error);
    return NextResponse.json({ error: "Failed to load contracts" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const user = await getSessionUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    if (!hasPermission(user, "contracts", "create")) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const body = await request.json().catch(() => ({}));
    const parsed = contractSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "بيانات العقد غير صالحة", details: parsed.error.flatten() }, { status: 400 });
    }

    const authz = authorizeProjectAction(user, "contracts", "create", parsed.data.projectId);
    if (!authz.allowed) {
      return NextResponse.json({ error: authz.error }, { status: authz.status });
    }

    // T3: Validate projectId exists and prevent duplicate active contract on same project
    if (parsed.data.projectId) {
      const [proj] = await db
        .select({ id: projects.id })
        .from(projects)
        .where(and(eq(projects.id, parsed.data.projectId), eq(projects.isArchived, false)))
        .limit(1);
      if (!proj) {
        return NextResponse.json({ error: "المشروع المحدد غير موجود" }, { status: 400 });
      }
      const existingActive = await db
        .select({ id: contracts.id })
        .from(contracts)
        .where(
          and(
            eq(contracts.projectId, parsed.data.projectId),
            eq(contracts.isArchived, false),
            eq(contracts.status, "active")
          )
        )
        .limit(1);
      if (existingActive.length > 0) {
        return NextResponse.json(
          { error: "هذا المشروع مرتبط بالفعل بعقد نشط" },
          { status: 409 }
        );
      }
    }

    const [created] = await db
      .insert(contracts)
      .values({
        contractNo: parsed.data.contractNo,
        titleAr: parsed.data.titleAr,
        titleEn: parsed.data.titleEn,
        contractType: parsed.data.contractType,
        value: parsed.data.value.toFixed(2),
        durationDays: parsed.data.durationDays,
        clientId: parsed.data.clientId ?? null,
        projectId: parsed.data.projectId ?? null,
        advancePct: parsed.data.advancePct.toFixed(2),
        retentionPct: parsed.data.retentionPct.toFixed(2),
        status: parsed.data.status,
      })
      .returning();

    await logAudit({
      userId: user.id,
      userEmail: user.email,
      action: "CREATE",
      entityType: "contract",
      entityId: created.id,
      newValues: created,
    });

    return NextResponse.json({ data: created }, { status: 201 });
  } catch (error) {
    console.error("POST /api/contracts error:", error);
    const msg = error instanceof Error ? error.message : "";
    if (msg.includes("unique") || msg.includes("duplicate")) {
      return NextResponse.json(
        { error: "رقم العقد مستخدم بالفعل، يرجى اختيار رقم آخر" },
        { status: 409 }
      );
    }
    return NextResponse.json({ error: "تعذر إنشاء العقد" }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try {
    const user = await getSessionUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    const canArchiveContract =
      hasPermission(user, "contracts", "view") &&
      ["GeneralManager", "ProjectsManagement", "ProjectManager"].includes(user.roleCode);
    if (!canArchiveContract) {
      return NextResponse.json({ error: "غير مصرح لك بأرشفة العقود" }, { status: 403 });
    }
    const { searchParams } = new URL(request.url);
    const id = Number(searchParams.get("id"));
    if (!id) return NextResponse.json({ error: "Invalid id" }, { status: 400 });

    const [existingContract] = await db.select().from(contracts).where(eq(contracts.id, id)).limit(1);
    if (!existingContract) return NextResponse.json({ error: "العقد غير موجود" }, { status: 404 });

    const authz = authorizeProjectAction(user, "contracts", "create", existingContract.projectId);
    if (!authz.allowed) {
      return NextResponse.json({ error: authz.error }, { status: authz.status });
    }

    const [updated] = await db
      .update(contracts)
      .set({ isArchived: true })
      .where(eq(contracts.id, id))
      .returning();

    await logAudit({
      userId: user.id,
      userEmail: user.email,
      action: "DELETE",
      entityType: "contract",
      entityId: id,
      newValues: { isArchived: true },
    });

    return NextResponse.json({ data: updated });
  } catch {
    return NextResponse.json({ error: "تعذر أرشفة العقد" }, { status: 500 });
  }
}

const contractUpdateSchema = z.object({
  isArchived: z.boolean().optional(),
  id: z.coerce.number().int().positive(),
  titleAr: z.string().min(2).max(255).optional(),
  titleEn: z.string().min(2).max(255).optional(),
  value: z.coerce.number().min(0).optional(),
  durationDays: z.coerce.number().int().min(1).optional(),
  advancePct: z.coerce.number().min(0).max(50).optional(),
  retentionPct: z.coerce.number().min(0).max(25).optional(),
  status: z.enum(["draft", "active", "suspended", "finished", "closed"]).optional(),
  notes: z.string().nullable().optional(),
});

export async function PATCH(request: Request) {
  try {
    const user = await getSessionUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    if (!hasPermission(user, "contracts", "view")) {
      return NextResponse.json({ error: "غير مصرح لك بالتعديل" }, { status: 403 });
    }

    const body = await request.json().catch(() => ({}));
    const parsed = contractUpdateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "بيانات التعديل غير صالحة", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const [row] = await db.select().from(contracts).where(eq(contracts.id, parsed.data.id)).limit(1);
    if (!row) return NextResponse.json({ error: "السجل غير موجود" }, { status: 404 });

    const { id, ...changes } = parsed.data;
    const patch = Object.fromEntries(Object.entries(changes).filter(([, v]) => v !== undefined));
    if (Object.keys(patch).length === 0) {
      return NextResponse.json({ error: "لا يوجد ما يُعدَّل" }, { status: 400 });
    }

    const [updated] = await db.update(contracts).set(patch).where(eq(contracts.id, id)).returning();

    await logAudit({
      userId: user.id,
      userEmail: user.email,
      action: "UPDATE",
      entityType: "contract",
      entityId: String(id),
      oldValues: row,
      newValues: patch,
    });

    return NextResponse.json({ data: updated });
  } catch (error) {
    console.error("PATCH /api/contracts error:", error);
    return NextResponse.json({ error: "تعذر تحديث السجل" }, { status: 500 });
  }
}
