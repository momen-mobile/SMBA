import { NextResponse } from "next/server";
import { asc } from "drizzle-orm";
import { z } from "zod";
import { db, employees, projects } from "@/db";
import { ensureOperationsSeeded } from "@/db/seed-operations";
import { getSessionUser, logAudit } from "@/lib/auth";

export const dynamic = "force-dynamic";

const empSchema = z.object({
  empNo: z.string().min(2),
  fullNameAr: z.string().min(2),
  fullNameEn: z.string().min(2),
  nationality: z.string().default("سعودي"),
  jobTitleAr: z.string().min(2),
  jobTitleEn: z.string().min(2),
  department: z.string().default("SITE"),
  assignedProjectId: z.coerce.number().int().optional().nullable(),
  iqamaExpiry: z.string().optional().nullable(),
});

export async function GET() {
  try {
    await ensureOperationsSeeded();
    const user = await getSessionUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const list = await db.select().from(employees).orderBy(asc(employees.id));
    const projs = await db.select().from(projects);
    const projMap = new Map(projs.map((p) => [p.id, p]));

    const today = new Date();
    const data = list.map((e) => {
      let iqamaDaysLeft: number | null = null;
      if (e.iqamaExpiry) {
        iqamaDaysLeft = Math.ceil(
          (new Date(e.iqamaExpiry).getTime() - today.getTime()) / (1000 * 60 * 60 * 24)
        );
      }
      return {
        ...e,
        project: e.assignedProjectId ? projMap.get(e.assignedProjectId) ?? null : null,
        iqamaDaysLeft,
      };
    });

    return NextResponse.json({ data, projects: projs });
  } catch (error) {
    console.error("GET /api/hr error:", error);
    return NextResponse.json({ error: "Failed to load employees" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const user = await getSessionUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    if (user.roleCode !== "GeneralManager" && user.roleCode !== "HR" && user.roleCode !== "ProjectsManagement") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const body = await request.json();
    const parsed = empSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Validation failed" }, { status: 400 });
    }

    const [created] = await db.insert(employees).values(parsed.data).returning();
    await logAudit({
      userId: user.id,
      userEmail: user.email,
      action: "CREATE",
      entityType: "employee",
      entityId: created.id,
      newValues: created,
    });
    return NextResponse.json({ data: created }, { status: 201 });
  } catch (error) {
    console.error("POST /api/hr error:", error);
    return NextResponse.json({ error: "Failed to create employee" }, { status: 500 });
  }
}
