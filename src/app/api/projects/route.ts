import { NextResponse } from "next/server";
import { and, asc, eq, inArray } from "drizzle-orm";
import { db, projects, ipcs, contracts } from "@/db";
import { getSessionUser, hasPermission, logAudit } from "@/lib/auth";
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

export async function DELETE(request: Request) {
  try {
    const user = await getSessionUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    if (!hasPermission(user, "projects", "view") || !hasPermission(user, "admin", "manage")) {
      return NextResponse.json({ error: "غير مصرح لك بأرشفة المشاريع" }, { status: 403 });
    }

    const { searchParams } = new URL(request.url);
    const id = Number(searchParams.get("id"));
    if (!id) return NextResponse.json({ error: "معرّف المشروع غير صالح" }, { status: 400 });

    // Cascade-archive linked contracts & IPCs or block if paid IPCs exist
    const activeIpcs = await db
      .select({ id: ipcs.id })
      .from(ipcs)
      .where(and(eq(ipcs.projectId, id), eq(ipcs.isArchived, false)))
      .limit(1);

    const activeContracts = await db
      .select({ id: contracts.id })
      .from(contracts)
      .where(and(eq(contracts.projectId, id), eq(contracts.isArchived, false)))
      .limit(1);

    if (activeIpcs.length > 0 || activeContracts.length > 0) {
      return NextResponse.json(
        { error: "لا يمكن أرشفة مشروع عليه عقود أو مستخلصات نشطة؛ قم بأرشفتها أولاً" },
        { status: 400 }
      );
    }

    const [updated] = await db
      .update(projects)
      .set({ isArchived: true })
      .where(eq(projects.id, id))
      .returning();

    await logAudit({
      userId: user.id,
      userEmail: user.email,
      action: "DELETE",
      entityType: "project",
      entityId: id,
      newValues: { isArchived: true },
    });

    return NextResponse.json({ data: updated });
  } catch (error) {
    console.error("DELETE /api/projects error:", error);
    return NextResponse.json({ error: "تعذر أرشفة المشروع" }, { status: 500 });
  }
}
