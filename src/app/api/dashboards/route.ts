import { NextResponse } from "next/server";
import { and, desc, eq, inArray, isNull, or } from "drizzle-orm";
import {
  db,
  projects,
  contracts,
  ipcs,
  contractGuarantees,
  approvalsWorkflow,
  documents,
  correspondence,
  employees,
  notifications,
} from "@/db";
import { ensureOperationsSeeded } from "@/db/seed-operations";
import { getSessionUser, hasPermission } from "@/lib/auth";
import { isFinancialViewer, seesAllProjects } from "@/lib/rbac";
import { ensurePendingChangeOrderWorkflows } from "@/lib/approvals";
import { formatSAR } from "@/lib/dates";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await ensureOperationsSeeded();
    const user = await getSessionUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const allAccess = seesAllProjects(user.roleCode);
    const scopedProjects = allAccess
      ? await db.select().from(projects).where(eq(projects.isArchived, false))
      : user.assignedProjectIds.length > 0
      ? await db
          .select()
          .from(projects)
          .where(and(inArray(projects.id, user.assignedProjectIds), eq(projects.isArchived, false)))
      : [];

    const projIds = scopedProjects.map((p) => p.id);

    // F4: keep the pending-approvals count honest for change orders that predate the
    // workflow fix (idempotent; no-op once every pending change order has a workflow).
    if (hasPermission(user, "approvals", "approve")) {
      try {
        await ensurePendingChangeOrderWorkflows();
      } catch (reconcileError) {
        console.error("dashboards reconcile failed:", reconcileError);
      }
    }

    const [
      scopedContracts,
      scopedIpcs,
      scopedGuarantees,
      scopedApprovals,
      scopedDocs,
      scopedCorr,
      scopedNotifs,
    ] = await Promise.all([
      projIds.length > 0
        ? db.select().from(contracts).where(and(inArray(contracts.projectId, projIds), eq(contracts.isArchived, false)))
        : Promise.resolve([]),
      projIds.length > 0
        ? db.select().from(ipcs).where(and(inArray(ipcs.projectId, projIds), eq(ipcs.isArchived, false)))
        : Promise.resolve([]),
      projIds.length > 0
        ? db.select().from(contractGuarantees).where(inArray(contractGuarantees.projectId, projIds))
        : Promise.resolve([]),
      projIds.length > 0
        ? db.select().from(approvalsWorkflow).where(inArray(approvalsWorkflow.projectId, projIds))
        : Promise.resolve([]),
      projIds.length > 0
        ? db.select().from(documents).where(and(inArray(documents.projectId, projIds), eq(documents.isArchived, false)))
        : Promise.resolve([]),
      projIds.length > 0
        ? db.select().from(correspondence).where(inArray(correspondence.projectId, projIds))
        : Promise.resolve([]),
      db
        .select()
        .from(notifications)
        .where(or(eq(notifications.targetRole, user.roleCode), isNull(notifications.targetRole)))
        .orderBy(desc(notifications.id))
        .limit(20),
    ]);

    const canSeeHr = hasPermission(user, "hr", "view");
    const hrList = canSeeHr
      ? await db.select({ iqamaExpiry: employees.iqamaExpiry }).from(employees).where(eq(employees.isArchived, false))
      : [];

    const canSeeFin = isFinancialViewer(user.roleCode);
    const totalContractValue = scopedContracts.reduce((s, c) => s + Number(c.value), 0);
    const totalBilled = scopedIpcs.reduce((s, i) => s + Number(i.netPayable), 0);
    const totalCollected = scopedIpcs.reduce((s, i) => s + Number(i.paidAmount), 0);
    const totalProfit = scopedProjects.reduce((s, p) => s + Number(p.expectedProfit ?? 0), 0);

    const today = new Date();
    const expiringGuarantees = scopedGuarantees.filter((g) => {
      const days = Math.ceil((new Date(g.expiryDate).getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
      return days <= 60;
    });

    const expiringIqamas = hrList.filter((e) => {
      if (!e.iqamaExpiry) return false;
      const days = Math.ceil((new Date(e.iqamaExpiry).getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
      return days <= 30;
    });

    const ragSummary = {
      green: scopedProjects.filter((p) => p.ragStatus === "green").length,
      amber: scopedProjects.filter((p) => p.ragStatus === "amber").length,
      red: scopedProjects.filter((p) => p.ragStatus === "red").length,
    };

    const ipcByStatus = ["draft", "submitted", "approved", "paid", "overdue"].map((st) => ({
      status: st,
      count: scopedIpcs.filter((i) => i.status === st).length,
      amount: scopedIpcs.filter((i) => i.status === st).reduce((s, i) => s + Number(i.netPayable), 0),
    }));

    const projectProgressChart = scopedProjects.slice(0, 8).map((p) => ({
      code: p.code,
      nameAr: p.nameAr,
      planned: p.plannedPct,
      actual: p.progressPct,
      ragStatus: p.ragStatus,
      ...(canSeeFin
        ? {
            contractValue: Number(p.contractValue ?? 0),
            actualCost: Number(p.actualCost ?? 0),
            expectedProfit: Number(p.expectedProfit ?? 0),
          }
        : {}),
    }));

    // T2: Generate live approval notifications from actually pending workflows (never stale static ones)
    const pendingWorkflows = scopedApprovals.filter((a) => a.status === "pending");
    const liveApprovalNotifs = pendingWorkflows.map((wf) => ({
      id: 10000 + wf.id,
      targetRole: null,
      channel: "in_app",
      titleAr: `موافقة معلقة: ${wf.titleAr}`,
      titleEn: `Pending Approval: ${wf.titleEn}`,
      messageAr: `المرجع ${wf.entityRef} بقيمة ${formatSAR(wf.amount, "ar")}`,
      isRead: false,
      linkUrl: "/approvals",
      createdAt: wf.createdAt,
    }));

    const filteredStaticNotifs = scopedNotifs.filter((n) => n.linkUrl !== "/approvals");
    const combinedNotifs = [...liveApprovalNotifs, ...filteredStaticNotifs];

    return NextResponse.json({
      roleCode: user.roleCode,
      financialsVisible: canSeeFin,
      hrVisible: canSeeHr,
      kpis: {
        activeProjects: scopedProjects.length,
        totalContractValue: canSeeFin ? totalContractValue : null,
        totalBilled: canSeeFin ? totalBilled : null,
        totalCollected: canSeeFin ? totalCollected : null,
        totalExpectedProfit: canSeeFin ? totalProfit : null,
        expiringGuaranteesCount: expiringGuarantees.length,
        pendingApprovalsCount: pendingWorkflows.length,
        documentsCount: scopedDocs.length + scopedCorr.length,
        employeesCount: canSeeHr ? hrList.length : null,
        expiringIqamasCount: canSeeHr ? expiringIqamas.length : null,
      },
      ragSummary,
      ipcByStatus: canSeeFin ? ipcByStatus : [],
      projectProgressChart,
      notifications: combinedNotifs,
    });
  } catch (error) {
    console.error("GET /api/dashboards error:", error);
    return NextResponse.json({ error: "تعذر تحميل لوحة المؤشرات" }, { status: 500 });
  }
}
