import { NextResponse } from "next/server";
import { and, desc, eq, inArray } from "drizzle-orm";
import { z } from "zod";
import { db, dailyReports, projects } from "@/db";
import { ensureExecutionSeeded } from "@/db/seed-execution";
import { getSessionUser, hasPermission, logAudit } from "@/lib/auth";
import { seesAllProjects } from "@/lib/rbac";
import { formatSerial } from "@/lib/sequences";

export const dynamic = "force-dynamic";

const dailyReportSchema = z.object({
  projectId: z.coerce.number().int(),
  reportDate: z.string().min(8),
  weather: z.string().default("صحو – 30°م"),
  laborCount: z.coerce.number().int().min(0).default(0),
  equipmentCount: z.coerce.number().int().min(0).default(0),
  workSummaryAr: z.string().min(3),
  workSummaryEn: z.string().optional(),
  notes: z.string().optional(),
  signatureDataUrl: z.string().optional(),
});

export async function GET(request: Request) {
  try {
    await ensureExecutionSeeded();
    const user = await getSessionUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    if (!hasPermission(user, "projects", "view")) {
      return NextResponse.json({ error: "غير مصرح لك بعرض التقارير اليومية" }, { status: 403 });
    }

    const allAccess = seesAllProjects(user.roleCode);
    const { searchParams } = new URL(request.url);
    const projectIdParam = searchParams.get("projectId");
    let requestedProjectId: number | null = null;
    if (projectIdParam !== null && projectIdParam !== "") {
      requestedProjectId = Number(projectIdParam);
      if (!Number.isInteger(requestedProjectId) || requestedProjectId <= 0) {
        return NextResponse.json({ error: "رقم المشروع غير صالح" }, { status: 400 });
      }
      if (!allAccess && !user.assignedProjectIds.includes(requestedProjectId)) {
        return NextResponse.json({ error: "غير مصرح لك بهذا المشروع" }, { status: 403 });
      }
    }

    let accessibleProjects = allAccess
      ? await db.select().from(projects).where(eq(projects.isArchived, false))
      : user.assignedProjectIds.length > 0
      ? await db
          .select()
          .from(projects)
          .where(and(inArray(projects.id, user.assignedProjectIds), eq(projects.isArchived, false)))
      : [];

    if (requestedProjectId !== null) {
      accessibleProjects = accessibleProjects.filter((p) => p.id === requestedProjectId);
      if (accessibleProjects.length === 0) {
        return NextResponse.json({ error: "المشروع غير موجود" }, { status: 404 });
      }
    }

    const projIds = accessibleProjects.map((p) => p.id);
    const reports =
      projIds.length > 0
        ? await db
            .select()
            .from(dailyReports)
            .where(inArray(dailyReports.projectId, projIds))
            .orderBy(desc(dailyReports.id))
        : [];

    const projMap = new Map(accessibleProjects.map((p) => [p.id, p]));
    const data = reports.map((r) => ({
      ...r,
      project: projMap.get(r.projectId) ?? null,
    }));

    return NextResponse.json({ data, projects: accessibleProjects });
  } catch (error) {
    console.error("GET /api/daily-reports error:", error);
    return NextResponse.json({ error: "Failed to load daily reports" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    await ensureExecutionSeeded();
    const user = await getSessionUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    if (!hasPermission(user, "daily_reports", "create")) {
      return NextResponse.json({ error: "غير مصرح لك بإنشاء تقرير يومي" }, { status: 403 });
    }

    const body = await request.json().catch(() => ({}));
    const parsed = dailyReportSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Validation failed", details: parsed.error.flatten() }, { status: 400 });
    }

    const [proj] = await db
      .select({ id: projects.id })
      .from(projects)
      .where(and(eq(projects.id, parsed.data.projectId), eq(projects.isArchived, false)))
      .limit(1);
    if (!proj) {
      return NextResponse.json({ error: "المشروع غير موجود" }, { status: 400 });
    }

    if (!seesAllProjects(user.roleCode) && !user.assignedProjectIds.includes(parsed.data.projectId)) {
      return NextResponse.json({ error: "غير مصرح لك بهذا المشروع" }, { status: 403 });
    }

    const reportNo = await formatSerial(`DR-${parsed.data.projectId}`, "dr", 3);
    const [created] = await db
      .insert(dailyReports)
      .values({
        projectId: parsed.data.projectId,
        reportNo,
        reportDate: parsed.data.reportDate,
        weather: parsed.data.weather,
        laborCount: parsed.data.laborCount,
        equipmentCount: parsed.data.equipmentCount,
        workSummaryAr: parsed.data.workSummaryAr,
        workSummaryEn: parsed.data.workSummaryEn ?? null,
        notes: parsed.data.notes ?? null,
        signatureDataUrl: parsed.data.signatureDataUrl ?? null,
        createdByUserId: user.id,
        createdByEmail: user.email,
        status: "submitted",
      })
      .returning();

    await logAudit({
      userId: user.id,
      userEmail: user.email,
      action: "CREATE",
      entityType: "daily_report",
      entityId: created.id,
      newValues: { reportNo: created.reportNo, projectId: created.projectId },
    });

    return NextResponse.json({ data: created }, { status: 201 });
  } catch (error) {
    console.error("POST /api/daily-reports error:", error);
    return NextResponse.json({ error: "Failed to create daily report" }, { status: 500 });
  }
}

const dailyReportUpdateSchema = z.object({
  id: z.coerce.number().int().positive(),
  workSummaryAr: z.string().min(3).optional(),
  workSummaryEn: z.string().nullable().optional(),
  notes: z.string().nullable().optional(),
  weather: z.string().min(1).optional(),
  laborCount: z.coerce.number().int().min(0).optional(),
  equipmentCount: z.coerce.number().int().min(0).optional(),
});

export async function PATCH(request: Request) {
  try {
    const user = await getSessionUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    if (!hasPermission(user, "daily_reports", "edit") && !hasPermission(user, "daily_reports", "create")) {
      return NextResponse.json({ error: "غير مصرح لك بتعديل التقرير اليومي" }, { status: 403 });
    }

    const body = await request.json().catch(() => ({}));
    const parsed = dailyReportUpdateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Validation failed", details: parsed.error.flatten() }, { status: 400 });
    }

    const [report] = await db
      .select()
      .from(dailyReports)
      .where(eq(dailyReports.id, parsed.data.id))
      .limit(1);
    if (!report) {
      return NextResponse.json({ error: "التقرير غير موجود" }, { status: 404 });
    }
    if (!seesAllProjects(user.roleCode) && !user.assignedProjectIds.includes(report.projectId)) {
      return NextResponse.json({ error: "غير مصرح لك بهذا المشروع" }, { status: 403 });
    }

    const { id, ...changes } = parsed.data;
    const patch = Object.fromEntries(Object.entries(changes).filter(([, v]) => v !== undefined));
    if (Object.keys(patch).length === 0) {
      return NextResponse.json({ error: "لا يوجد ما يُعدَّل" }, { status: 400 });
    }

    const [updated] = await db
      .update(dailyReports)
      .set(patch)
      .where(eq(dailyReports.id, id))
      .returning();

    await logAudit({
      userId: user.id,
      userEmail: user.email,
      action: "UPDATE",
      entityType: "daily_report",
      entityId: report.reportNo,
      oldValues: {
        workSummaryAr: report.workSummaryAr,
        workSummaryEn: report.workSummaryEn,
        notes: report.notes,
        weather: report.weather,
        laborCount: report.laborCount,
        equipmentCount: report.equipmentCount,
      },
      newValues: patch,
    });

    return NextResponse.json({ data: updated });
  } catch (error) {
    console.error("PATCH /api/daily-reports error:", error);
    return NextResponse.json({ error: "تعذر تحديث التقرير اليومي" }, { status: 500 });
  }
}
