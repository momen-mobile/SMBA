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
  paymentSchedule,
  tenders,
  changeOrders,
  clients,
  suppliers,
  subcontractors,
} from "@/db";
import { ensureOperationsSeeded } from "@/db/seed-operations";
import { getSessionUser, hasPermission } from "@/lib/auth";
import { isFinancialViewer, seesAllProjects } from "@/lib/rbac";
import { ensurePendingChangeOrderWorkflows } from "@/lib/approvals";
import { formatSAR } from "@/lib/dates";

export const dynamic = "force-dynamic";

let lastReconcileAt = 0;
const RECONCILE_INTERVAL_MS = 5 * 60 * 1000;

export async function GET() {
  try {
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
    // workflow fix. It is idempotent, and running it on every dashboard request cost a
    // round trip each time, so it runs at most once every few minutes per instance.
    if (hasPermission(user, "approvals", "approve") && Date.now() - lastReconcileAt > RECONCILE_INTERVAL_MS) {
      lastReconcileAt = Date.now();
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
      scopedSchedules,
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
      // Payment milestones for the projects in scope, resolved in SQL so this read does not
      // have to wait for the contract list above.
      projIds.length > 0
        ? db
            .select()
            .from(paymentSchedule)
            .where(
              inArray(
                paymentSchedule.contractId,
                db
                  .select({ id: contracts.id })
                  .from(contracts)
                  .where(and(inArray(contracts.projectId, projIds), eq(contracts.isArchived, false)))
              )
            )
        : Promise.resolve([]),
    ]);

    // Dashboard insight blocks: every figure below is computed from rows the app already
    // stores (IPC amounts, payment schedule, guarantees, tenders, change orders, contracts).
    // Nothing here estimates cost, cash flow or payroll, because no ledger backs those.
    const canSeeHr = hasPermission(user, "hr", "view");
    const [
      scopedTenders,
      scopedChangeOrders,
      scopedClients,
      vatRows,
      hrList,
    ] = await Promise.all([
      db.select().from(tenders).where(eq(tenders.isArchived, false)),
      db.select().from(changeOrders),
      db.select().from(clients),
      Promise.all([
        db.select({ vatNumber: suppliers.vatNumber }).from(suppliers).where(eq(suppliers.isArchived, false)),
        db
          .select({ vatNumber: subcontractors.vatNumber })
          .from(subcontractors)
          .where(eq(subcontractors.isArchived, false)),
      ]),
      canSeeHr
        ? db.select({ iqamaExpiry: employees.iqamaExpiry }).from(employees).where(eq(employees.isArchived, false))
        : Promise.resolve([]),
    ]);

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

    // ---- Collection and retention (IPC money only; no cash-flow projection) ----
    const todayIso = new Date().toISOString().slice(0, 10);
    const plusDays = (n: number) => {
      const d = new Date();
      d.setDate(d.getDate() + n);
      return d.toISOString().slice(0, 10);
    };
    const daysBetween = (iso: string | null | undefined) => {
      if (!iso) return null;
      const t = new Date(`${iso}T00:00:00Z`).getTime();
      if (Number.isNaN(t)) return null;
      return Math.round((t - new Date(`${todayIso}T00:00:00Z`).getTime()) / 86400000);
    };

    const ipcBilled = scopedIpcs.reduce((sum, i) => sum + Number(i.netPayable), 0);
    const ipcCollected = scopedIpcs.reduce((sum, i) => sum + Number(i.paidAmount), 0);
    const retentionHeld = scopedIpcs.reduce((sum, i) => sum + Number(i.retentionDeduction ?? 0), 0);
    const ipcOutstanding = scopedIpcs
      .filter((i) => i.status !== "paid")
      .reduce((sum, i) => sum + (Number(i.netPayable) - Number(i.paidAmount)), 0);
    const collectionRate = ipcBilled > 0 ? (ipcCollected / ipcBilled) * 100 : 0;

    const collectionByProject = scopedProjects
      .map((p) => {
        const rows = scopedIpcs.filter((i) => i.projectId === p.id);
        const billed = rows.reduce((sum, i) => sum + Number(i.netPayable), 0);
        const collected = rows.reduce((sum, i) => sum + Number(i.paidAmount), 0);
        return {
          code: p.code,
          nameAr: p.nameAr,
          billed,
          collected,
          outstanding: billed - collected,
          rate: billed > 0 ? (collected / billed) * 100 : 0,
        };
      })
      .filter((row) => row.billed > 0)
      .sort((a, b) => b.outstanding - a.outstanding)
      .slice(0, 8);

    // ---- Payment milestones that are already due and not settled ----
    const overdueMilestones = scopedSchedules.filter(
      (m) => m.dueDate && m.dueDate < todayIso && m.status !== "paid"
    );
    const dueSoonMilestones = scopedSchedules.filter(
      (m) => m.dueDate && m.dueDate >= todayIso && m.dueDate <= plusDays(30) && m.status !== "paid"
    );
    const milestoneTotal = scopedSchedules.reduce((sum, m) => sum + Number(m.amount), 0);
    const milestonePaid = scopedSchedules
      .filter((m) => m.status === "paid")
      .reduce((sum, m) => sum + Number(m.amount), 0);

    // ---- Statutory compliance the app can actually see ----
    const guaranteesExpiring = scopedGuarantees
      .map((g) => ({
        referenceNo: g.referenceNo,
        issuerBank: g.issuerBank,
        guaranteeType: g.guaranteeType,
        amount: Number(g.amount),
        expiryDate: g.expiryDate,
        daysLeft: daysBetween(g.expiryDate),
      }))
      .filter((g) => g.daysLeft !== null && g.daysLeft <= 60)
      .sort((a, b) => (a.daysLeft ?? 0) - (b.daysLeft ?? 0));

    const vatMissingSuppliers = vatRows[0].filter((r) => !r.vatNumber || !String(r.vatNumber).trim()).length;
    const vatMissingSubcontractors = vatRows[1].filter((r) => !r.vatNumber || !String(r.vatNumber).trim()).length;

    // ---- Tender pipeline and upcoming deadlines ----
    const tenderStatuses = ["under_study", "submitted", "won", "lost", "cancelled"];
    const tenderPipeline = tenderStatuses.map((st) => {
      const rows = scopedTenders.filter((t) => t.status === st);
      return {
        status: st,
        count: rows.length,
        value: rows.reduce((sum, t) => sum + Number(t.estimatedValue ?? 0), 0),
      };
    });
    const tendersWon = scopedTenders.filter((t) => t.status === "won").length;
    const tendersLost = scopedTenders.filter((t) => t.status === "lost").length;
    const tenderWinRate = tendersWon + tendersLost > 0 ? (tendersWon / (tendersWon + tendersLost)) * 100 : null;
    const tenderDeadlines = scopedTenders
      .filter((t) => ["under_study", "submitted"].includes(t.status))
      .map((t) => ({
        tenderNo: t.tenderNo,
        titleAr: t.titleAr,
        estimatedValue: Number(t.estimatedValue ?? 0),
        submissionDeadline: t.submissionDeadline,
        daysLeft: daysBetween(t.submissionDeadline),
      }))
      // A tender with no deadline set still belongs on the board: dropping it made the
      // block show two tenders while the API returned three.
      .filter((t) => t.daysLeft === null || t.daysLeft >= 0)
      .sort((a, b) => {
        if (a.daysLeft === null && b.daysLeft === null) return 0;
        if (a.daysLeft === null) return 1;
        if (b.daysLeft === null) return -1;
        return a.daysLeft - b.daysLeft;
      })
      .slice(0, 10);

    // ---- Client concentration on live contract value ----
    const contractValueTotal = scopedContracts.reduce((sum, c) => sum + Number(c.value), 0);
    const concentrationMap = new Map<number, { nameAr: string; value: number; contracts: number }>();
    scopedContracts.forEach((c) => {
      if (!c.clientId) return;
      const client = scopedClients.find((cl) => cl.id === c.clientId);
      const nameAr = client?.nameAr ?? `#${c.clientId}`;
      const entry = concentrationMap.get(c.clientId) ?? { nameAr, value: 0, contracts: 0 };
      entry.value += Number(c.value);
      entry.contracts += 1;
      concentrationMap.set(c.clientId, entry);
    });
    const clientConcentration = [...concentrationMap.values()]
      .sort((a, b) => b.value - a.value)
      .slice(0, 5)
      .map((row) => ({ ...row, share: contractValueTotal > 0 ? (row.value / contractValueTotal) * 100 : 0 }));

    // ---- Schedule slippage and change orders ----
    const behindPlan = scopedProjects
      .map((p) => ({
        code: p.code,
        nameAr: p.nameAr,
        planned: Number(p.plannedPct ?? 0),
        actual: Number(p.progressPct ?? 0),
        gap: Number(p.plannedPct ?? 0) - Number(p.progressPct ?? 0),
      }))
      .filter((p) => p.gap > 0)
      .sort((a, b) => b.gap - a.gap)
      .slice(0, 8);

    const changeOrderPending = scopedChangeOrders.filter((c) => c.status === "pending");
    const changeOrderApproved = scopedChangeOrders.filter((c) => c.status === "approved");
    const changeOrderSummary = {
      pendingCount: changeOrderPending.length,
      pendingAmount: changeOrderPending.reduce((sum, c) => sum + Number(c.amount ?? 0), 0),
      approvedCount: changeOrderApproved.length,
      approvedAmount: changeOrderApproved.reduce((sum, c) => sum + Number(c.amount ?? 0), 0),
    };

    const insights = {
      collection: {
        billed: ipcBilled,
        collected: ipcCollected,
        outstanding: ipcOutstanding,
        retention: retentionHeld,
        rate: collectionRate,
        byProject: collectionByProject,
      },
      milestones: {
        total: milestoneTotal,
        paid: milestonePaid,
        overdueCount: overdueMilestones.length,
        overdueAmount: overdueMilestones.reduce((sum, m) => sum + Number(m.amount), 0),
        dueSoonCount: dueSoonMilestones.length,
        dueSoonAmount: dueSoonMilestones.reduce((sum, m) => sum + Number(m.amount), 0),
      },
      compliance: {
        guaranteesCount: scopedGuarantees.length,
        guaranteesAmount: scopedGuarantees.reduce((sum, g) => sum + Number(g.amount), 0),
        guaranteesExpiring,
        guaranteesExpiringCount: guaranteesExpiring.length,
        vatMissingSuppliers,
        vatMissingSubcontractors,
        iqamasExpiringCount: expiringIqamas.length,
      },
      tenders: {
        pipeline: tenderPipeline,
        winRate: tenderWinRate,
        deadlines: tenderDeadlines,
        activeValue: tenderPipeline
          .filter((t) => ["under_study", "submitted"].includes(t.status))
          .reduce((sum, t) => sum + t.value, 0),
      },
      concentration: { total: contractValueTotal, top: clientConcentration },
      schedule: { behindPlan, changeOrders: changeOrderSummary },
    };

    // The pending-approvals figure is only meaningful to someone who can act on it.
    // A client or site engineer who cannot open the approvals screen never sees a count.
    const canApprove = hasPermission(user, "approvals", "approve");

    return NextResponse.json({
      roleCode: user.roleCode,
      insights: canSeeFin ? insights : null,
      financialsVisible: canSeeFin,
      hrVisible: canSeeHr,
      kpis: {
        activeProjects: scopedProjects.length,
        totalContractValue: canSeeFin ? totalContractValue : null,
        totalBilled: canSeeFin ? totalBilled : null,
        totalCollected: canSeeFin ? totalCollected : null,
        totalExpectedProfit: canSeeFin ? totalProfit : null,
        expiringGuaranteesCount: expiringGuarantees.length,
        pendingApprovalsCount: canApprove ? pendingWorkflows.length : null,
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
