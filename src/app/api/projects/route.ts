import { NextResponse } from "next/server";
import { and, asc, eq, inArray } from "drizzle-orm";
import { db, projects } from "@/db";
import { getSessionUser, hasPermission } from "@/lib/auth";
import { ensureMasterSeeded } from "@/db/seed-master";
import { isFinancialViewer, seesAllProjects } from "@/lib/rbac";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await ensureMasterSeeded();
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    if (!hasPermission(user, "projects", "view")) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const allAccess = seesAllProjects(user.roleCode);
    const rows = allAccess
      ? await db.select().from(projects).where(eq(projects.isArchived, false)).orderBy(asc(projects.id))
      : user.assignedProjectIds.length > 0
      ? await db
          .select()
          .from(projects)
          .where(and(inArray(projects.id, user.assignedProjectIds), eq(projects.isArchived, false)))
          .orderBy(asc(projects.id))
      : [];

    const canSeeFinancials =
      isFinancialViewer(user.roleCode) &&
      hasPermission(user, "projects", "view_financials");

    const sanitized = rows.map((p) => {
      if (canSeeFinancials) {
        return p;
      }
      return {
        id: p.id,
        code: p.code,
        nameAr: p.nameAr,
        nameEn: p.nameEn,
        clientNameAr: p.clientNameAr,
        clientNameEn: p.clientNameEn,
        sector: p.sector,
        region: p.region,
        category: p.category,
        status: p.status,
        ragStatus: p.ragStatus,
        progressPct: p.progressPct,
        plannedPct: p.plannedPct,
        startDate: p.startDate,
        endDate: p.endDate,
        financialsHidden: true,
      };
    });

    return NextResponse.json({
      data: sanitized,
      meta: {
        roleCode: user.roleCode,
        allProjectsVisible: allAccess,
        financialsVisible: canSeeFinancials,
      },
    });
  } catch (error) {
    console.error("GET /api/projects error:", error);
    return NextResponse.json({ error: "Failed to load projects" }, { status: 500 });
  }
}
