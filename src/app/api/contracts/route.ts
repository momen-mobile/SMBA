import { NextResponse } from "next/server";
import { desc } from "drizzle-orm";
import { z } from "zod";
import { db, contracts, clients, projects, paymentSchedule } from "@/db";
import { ensureCommercialSeeded } from "@/db/seed-commercial";
import { getSessionUser, logAudit } from "@/lib/auth";

export const dynamic = "force-dynamic";

const contractSchema = z.object({
  contractNo: z.string().min(2).max(64),
  titleAr: z.string().min(2).max(255),
  titleEn: z.string().min(2).max(255),
  contractType: z.enum(["lump_sum", "unit_price", "cost_plus", "turnkey"]).default("lump_sum"),
  value: z.coerce.number().min(0),
  durationDays: z.coerce.number().int().min(1).default(365),
  clientId: z.coerce.number().int().optional().nullable(),
  projectId: z.coerce.number().int().optional().nullable(),
  advancePct: z.coerce.number().min(0).max(50).default(10),
  retentionPct: z.coerce.number().min(0).max(25).default(10),
  status: z.enum(["draft", "active", "suspended", "finished", "closed"]).default("active"),
});

export async function GET() {
  try {
    await ensureCommercialSeeded();
    const user = await getSessionUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const allContracts = await db.select().from(contracts).orderBy(desc(contracts.id));
    const allClients = await db.select().from(clients);
    const allProjects = await db.select().from(projects);
    const allSchedules = await db.select().from(paymentSchedule);

    const clientMap = new Map(allClients.map((c) => [c.id, c]));
    const projectMap = new Map(allProjects.map((p) => [p.id, p]));

    const data = allContracts.map((c) => ({
      ...c,
      client: c.clientId ? clientMap.get(c.clientId) ?? null : null,
      project: c.projectId ? projectMap.get(c.projectId) ?? null : null,
      paymentSchedule: allSchedules.filter((s) => s.contractId === c.id),
    }));

    return NextResponse.json({ data, clients: allClients, projects: allProjects });
  } catch (error) {
    console.error("GET /api/contracts error:", error);
    return NextResponse.json({ error: "Failed to load contracts" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const user = await getSessionUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    if (user.roleCode === "ClientViewer" || user.roleCode === "SiteEngineer") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const body = await request.json();
    const parsed = contractSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Validation failed", details: parsed.error.flatten() }, { status: 400 });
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
    return NextResponse.json({ error: "Failed to create contract" }, { status: 500 });
  }
}
