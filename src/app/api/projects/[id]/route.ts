import { NextResponse } from "next/server";
import { asc, desc, eq } from "drizzle-orm";
import {
  db,
  projects,
  wbsTasks,
  progressEntries,
  risksIssues,
  handovers,
  punchItems,
  dailyReports,
} from "@/db";
import { ensureExecutionSeeded } from "@/db/seed-execution";
import { getSessionUser, hasPermission } from "@/lib/auth";
import { isFinancialViewer, seesAllProjects } from "@/lib/rbac";

export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await ensureExecutionSeeded();
    const user = await getSessionUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const { id } = await context.params;
    const projectId = Number(id);
    if (!Number.isInteger(projectId)) {
      return NextResponse.json({ error: "Invalid project id" }, { status: 400 });
    }

    if (!seesAllProjects(user.roleCode) && !user.assignedProjectIds.includes(projectId)) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const [proj] = await db.select().from(projects).where(eq(projects.id, projectId)).limit(1);
    if (!proj) return NextResponse.json({ error: "Project not found" }, { status: 404 });

    const canSeeFinancials =
      isFinancialViewer(user.roleCode) && hasPermission(user, "projects", "view_financials");

    const sanitizedProject = canSeeFinancials
      ? proj
      : {
          id: proj.id,
          code: proj.code,
          nameAr: proj.nameAr,
          nameEn: proj.nameEn,
          clientNameAr: proj.clientNameAr,
          clientNameEn: proj.clientNameEn,
          sector: proj.sector,
          region: proj.region,
          category: proj.category,
          status: proj.status,
          ragStatus: proj.ragStatus,
          progressPct: proj.progressPct,
          plannedPct: proj.plannedPct,
          startDate: proj.startDate,
          endDate: proj.endDate,
          financialsHidden: true,
        };

    const [wbs, sCurve, risks, hoList, punches, reports] = await Promise.all([
      db.select().from(wbsTasks).where(eq(wbsTasks.projectId, projectId)).orderBy(asc(wbsTasks.sortOrder)),
      db.select().from(progressEntries).where(eq(progressEntries.projectId, projectId)).orderBy(asc(progressEntries.sortOrder)),
      db.select().from(risksIssues).where(eq(risksIssues.projectId, projectId)),
      db.select().from(handovers).where(eq(handovers.projectId, projectId)),
      db.select().from(punchItems).where(eq(punchItems.projectId, projectId)),
      db.select().from(dailyReports).where(eq(dailyReports.projectId, projectId)).orderBy(desc(dailyReports.id)),
    ]);

    return NextResponse.json({
      project: sanitizedProject,
      financialsVisible: canSeeFinancials,
      wbs,
      sCurve,
      risks,
      handovers: hoList,
      punchItems: punches,
      dailyReports: reports,
    });
  } catch (error) {
    console.error("GET /api/projects/[id] error:", error);
    return NextResponse.json({ error: "Failed to load project detail" }, { status: 500 });
  }
}
