import { NextResponse } from "next/server";
import { desc } from "drizzle-orm";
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
import { getSessionUser } from "@/lib/auth";
import { isFinancialViewer } from "@/lib/rbac";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await ensureOperationsSeeded();
    const user = await getSessionUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const [
      allProjects,
      allContracts,
      allIpcs,
      allGuarantees,
      allApprovals,
      allDocs,
      allCorr,
      allEmps,
      allNotifs,
    ] = await Promise.all([
      db.select().from(projects),
      db.select().from(contracts),
      db.select().from(ipcs),
      db.select().from(contractGuarantees),
      db.select().from(approvalsWorkflow),
      db.select().from(documents),
      db.select().from(correspondence),
      db.select().from(employees),
      db.select().from(notifications).orderBy(desc(notifications.id)).limit(20),
    ]);

    const canSeeFin = isFinancialViewer(user.roleCode);
    const totalContractValue = allContracts.reduce((s, c) => s + Number(c.value), 0);
    const totalBilled = allIpcs.reduce((s, i) => s + Number(i.netPayable), 0);
    const totalCollected = allIpcs.reduce((s, i) => s + Number(i.paidAmount), 0);
    const totalProfit = allProjects.reduce((s, p) => s + Number(p.expectedProfit ?? 0), 0);

    const today = new Date();
    const expiringGuarantees = allGuarantees.filter((g) => {
      const days = Math.ceil((new Date(g.expiryDate).getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
      return days <= 60;
    });

    const expiringIqamas = allEmps.filter((e) => {
      if (!e.iqamaExpiry) return false;
      const days = Math.ceil((new Date(e.iqamaExpiry).getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
      return days <= 30;
    });

    const ragSummary = {
      green: allProjects.filter((p) => p.ragStatus === "green").length,
      amber: allProjects.filter((p) => p.ragStatus === "amber").length,
      red: allProjects.filter((p) => p.ragStatus === "red").length,
    };

    const ipcByStatus = ["draft", "submitted", "approved", "paid", "overdue"].map((st) => ({
      status: st,
      count: allIpcs.filter((i) => i.status === st).length,
      amount: allIpcs.filter((i) => i.status === st).reduce((s, i) => s + Number(i.netPayable), 0),
    }));

    const projectProgressChart = allProjects.slice(0, 8).map((p) => ({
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

    return NextResponse.json({
      roleCode: user.roleCode,
      financialsVisible: canSeeFin,
      kpis: {
        activeProjects: allProjects.length,
        totalContractValue: canSeeFin ? totalContractValue : null,
        totalBilled: canSeeFin ? totalBilled : null,
        totalCollected: canSeeFin ? totalCollected : null,
        totalExpectedProfit: canSeeFin ? totalProfit : null,
        expiringGuaranteesCount: expiringGuarantees.length,
        pendingApprovalsCount: allApprovals.filter((a) => a.status === "pending").length,
        documentsCount: allDocs.length + allCorr.length,
        employeesCount: allEmps.length,
        expiringIqamasCount: expiringIqamas.length,
      },
      ragSummary,
      ipcByStatus: canSeeFin ? ipcByStatus : [],
      projectProgressChart,
      notifications: allNotifs,
    });
  } catch (error) {
    console.error("GET /api/dashboards error:", error);
    return NextResponse.json({ error: "Failed to load dashboard data" }, { status: 500 });
  }
}
