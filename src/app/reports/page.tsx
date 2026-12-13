"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from "recharts";
import {
  BarChart3,
  Download,
  Bell,
  Printer,
  Lock,
  Wallet,
  CalendarClock,
  ShieldCheck,
  Gavel,
  PieChart,
  TrendingDown,
  FileDiff,
  Info,
} from "lucide-react";
import { useApp } from "@/components/providers/AppProviders";
import { SmbaLoader } from "@/components/ui/SmbaLoader";
import { formatSAR, formatNumber, formatPercent, formatGregorianDate } from "@/lib/dates";

interface Insights {
  collection: {
    billed: number;
    collected: number;
    outstanding: number;
    retention: number;
    rate: number;
    byProject: { code: string; nameAr: string; billed: number; collected: number; outstanding: number; rate: number }[];
  };
  milestones: {
    total: number;
    paid: number;
    overdueCount: number;
    overdueAmount: number;
    dueSoonCount: number;
    dueSoonAmount: number;
  };
  compliance: {
    guaranteesCount: number;
    guaranteesAmount: number;
    guaranteesExpiring: {
      referenceNo: string;
      issuerBank: string;
      guaranteeType: string;
      amount: number;
      expiryDate: string;
      daysLeft: number | null;
    }[];
    guaranteesExpiringCount: number;
    vatMissingSuppliers: number;
    vatMissingSubcontractors: number;
    iqamasExpiringCount: number;
  };
  tenders: {
    pipeline: { status: string; count: number; value: number }[];
    winRate: number | null;
    deadlines: {
      tenderNo: string;
      titleAr: string;
      estimatedValue: number;
      submissionDeadline: string;
      daysLeft: number | null;
    }[];
    activeValue: number;
  };
  concentration: { total: number; top: { nameAr: string; value: number; contracts: number; share: number }[] };
  schedule: {
    behindPlan: { code: string; nameAr: string; planned: number; actual: number; gap: number }[];
    changeOrders: { pendingCount: number; pendingAmount: number; approvedCount: number; approvedAmount: number };
  };
}

interface DashboardPayload {
  roleCode: string;
  financialsVisible: boolean;
  insights: Insights | null;
  kpis: {
    activeProjects: number;
    totalContractValue: number | null;
    totalBilled: number | null;
    totalCollected: number | null;
    totalExpectedProfit: number | null;
    expiringGuaranteesCount: number;
    pendingApprovalsCount: number | null;
    documentsCount: number;
    employeesCount: number;
    expiringIqamasCount: number;
  };
  ragSummary: { green: number; amber: number; red: number };
  ipcByStatus: { status: string; count: number; amount: number }[];
  projectProgressChart: {
    code: string;
    nameAr: string;
    planned: number;
    actual: number;
    ragStatus: string;
    contractValue?: number;
    actualCost?: number;
    expectedProfit?: number;
  }[];
  notifications: {
    id: number;
    channel: string;
    titleAr: string;
    titleEn: string;
    messageAr: string;
    linkUrl: string | null;
  }[];
}

const TENDER_STATUS_AR: Record<string, string> = {
  under_study: "قيد الدراسة",
  submitted: "مقدّمة",
  won: "مرساة",
  lost: "خاسرة",
  cancelled: "ملغاة",
};

const IPC_STATUS_AR: Record<string, string> = {
  draft: "مسودة",
  submitted: "مقدّمة",
  approved: "معتمدة",
  paid: "مدفوعة",
  overdue: "متأخرة",
};

export default function ReportsDashboardPage() {
  const { locale, user, showToast } = useApp();
  const roleCode = (user?.roleCode ?? "GeneralManager") as string;
  // Each role gets its own heading: nobody should read a title that describes another job.
  const ROLE_TITLES: Record<string, { ar: string; en: string }> = {
    GeneralManager: { ar: "لوحة الإدارة", en: "Management dashboard" },
    ProjectsManagement: { ar: "لوحة إدارة المشاريع", en: "Projects management dashboard" },
    ProjectManager: { ar: "لوحة مدير المشروع", en: "Project manager dashboard" },
    SiteEngineer: { ar: "لوحة مهندس الموقع", en: "Site engineer dashboard" },
    Procurement: { ar: "لوحة المشتريات", en: "Procurement dashboard" },
    Finance: { ar: "لوحة المالية والمستخلصات", en: "Finance & IPC dashboard" },
    HR: { ar: "لوحة الموارد البشرية", en: "HR dashboard" },
    ClientViewer: { ar: "لوحة العميل", en: "Client dashboard" },
  };
  const roleTitle = ROLE_TITLES[roleCode] ?? ROLE_TITLES.GeneralManager;
  const [data, setData] = useState<DashboardPayload | null>(null);
  const [unauth, setUnauth] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setLoadError(null);
    fetch("/api/dashboards", { cache: "no-store" })
      .then(async (res) => {
        if (cancelled) return;
        if (res.status === 401) {
          setUnauth(true);
          return;
        }
        if (!res.ok) {
          // A failed load has to say so in Arabic and offer a retry, instead of handing
          // the error body to the renderer and blanking the screen.
          setLoadError(
            locale === "ar"
              ? "تعذر تحميل لوحة المؤشرات. حاول مرة أخرى."
              : "Could not load the dashboard. Please try again."
          );
          return;
        }
        const json = await res.json();
        if (!json?.kpis) {
          setLoadError(
            locale === "ar"
              ? "وصلت بيانات اللوحة ناقصة. أعد المحاولة."
              : "The dashboard data arrived incomplete. Try again."
          );
          return;
        }
        setData(json);
      })
      .catch(() => {
        if (cancelled) return;
        setLoadError(
          locale === "ar"
            ? "تعذر الاتصال بالخادم. تحقق من الشبكة وأعد المحاولة."
            : "Could not reach the server. Check the network and retry."
        );
      });
    return () => {
      cancelled = true;
    };
  }, [locale, reloadKey]);

  function exportCsv() {
    if (!data) return;
    const arUi = locale === "ar";
    if (data.projectProgressChart.length === 0) {
      showToast(arUi ? "لا توجد صفوف لتصديرها" : "There is nothing to export", "error");
      return;
    }
    const headers = [
      "ProjectCode",
      "ProjectNameAr",
      "PlannedPct",
      "ActualPct",
      "RAG",
      "ContractValue",
      "ActualCost",
      "ExpectedProfit",
    ];
    const rows = data.projectProgressChart.map((p) =>
      [
        p.code,
        `"${(p.nameAr ?? "").replace(/"/g, '""')}"`,
        p.planned,
        p.actual,
        p.ragStatus,
        p.contractValue ?? "",
        p.actualCost ?? "",
        p.expectedProfit ?? "",
      ].join(",")
    );
    // The BOM makes Excel read the Arabic columns as UTF-8 instead of mojibake.
    const csv = "\uFEFF" + [headers.join(","), ...rows].join("\r\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `smba-progress-report-${new Date().toISOString().slice(0, 10)}.csv`;
    a.rel = "noopener";
    // The anchor has to be in the document for the click to count as a download in
    // every browser; without this the button looked like it did nothing at all.
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 4000);
    showToast(
      arUi
        ? `تم تصدير ${formatNumber(rows.length, locale)} صفاً إلى ملف CSV`
        : `Exported ${rows.length} rows to CSV`
    );
  }

  if (unauth) {
    return (
      <div className="max-w-3xl mx-auto rounded-2xl border border-border bg-card p-8 text-center space-y-4">
        <Lock className="h-10 w-10 mx-auto text-accent" />
        <Link
          href="/login"
          className="inline-flex px-5 py-2 rounded-xl bg-primary text-primary-foreground text-sm font-semibold"
        >
          {locale === "ar" ? "تسجيل الدخول" : "Sign In"}
        </Link>
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="max-w-3xl mx-auto rounded-2xl border border-border bg-card p-8 text-center space-y-4">
        <Info className="h-10 w-10 mx-auto text-amber-600" />
        <h1 className="text-lg font-bold">{loadError}</h1>
        <button
          onClick={() => setReloadKey((k) => k + 1)}
          className="inline-flex px-5 py-2 rounded-xl bg-primary text-primary-foreground text-sm font-semibold"
        >
          {locale === "ar" ? "إعادة المحاولة" : "Try again"}
        </button>
      </div>
    );
  }

  if (!data) {
    return (
      <SmbaLoader
        messageAr="جاري تحميل لوحة المؤشرات..."
        messageEn="Loading dashboard..."
      />
    );
  }

  const ins = data.insights;
  const ar = locale === "ar";

  const kpiCards: { labelAr: string; labelEn: string; value: string; sub?: string; href: string; tone?: string }[] = [
    {
      labelAr: "المشاريع النشطة",
      labelEn: "Active projects",
      value: formatNumber(data.kpis.activeProjects, locale),
      sub: `${ar ? "أخضر" : "Green"} ${formatNumber(data.ragSummary.green, locale)} · ${ar ? "أصفر" : "Amber"} ${formatNumber(data.ragSummary.amber, locale)} · ${ar ? "أحمر" : "Red"} ${formatNumber(data.ragSummary.red, locale)}`,
      href: "/projects",
    },
  ];

  if (data.financialsVisible && ins) {
    kpiCards.push(
      {
        labelAr: "قيمة العقود",
        labelEn: "Contract value",
        value: formatSAR(ins.collection.billed > 0 ? data.kpis.totalContractValue : data.kpis.totalContractValue, locale),
        href: "/contracts",
      },
      {
        labelAr: "المستخلصات",
        labelEn: "Billed (IPCs)",
        value: formatSAR(ins.collection.billed, locale),
        href: "/ipcs",
      },
      {
        labelAr: "المحصّل",
        labelEn: "Collected",
        value: formatSAR(ins.collection.collected, locale),
        sub: `${formatPercent(ins.collection.rate, locale)} ${ar ? "من المستخلصات" : "of billed"}`,
        href: "/ipcs",
        tone: "text-emerald-600",
      },
      {
        labelAr: "غير محصّل",
        labelEn: "Outstanding",
        value: formatSAR(ins.collection.outstanding, locale),
        href: "/ipcs",
        tone: "text-amber-600",
      },
      {
        labelAr: "محتجز الضمان",
        labelEn: "Retention held",
        value: formatSAR(ins.collection.retention, locale),
        href: "/ipcs",
      }
    );
  }

  kpiCards.push(
    {
      labelAr: `ضمانات تنتهي خلال ${formatNumber(60, "ar")} يوماً`,
      labelEn: "Bonds expiring ≤60d",
      value: formatNumber(data.kpis.expiringGuaranteesCount, locale),
      href: "/guarantees",
      tone: "text-amber-600",
    }
  );

  // Only an approver sees the pending-approvals figure: for anyone else it is a
  // number they cannot act on and cannot open.
  if (data.kpis.pendingApprovalsCount !== null) {
    kpiCards.push({
      labelAr: "موافقات معلقة",
      labelEn: "Pending approvals",
      value: formatNumber(data.kpis.pendingApprovalsCount, locale),
      href: "/approvals",
      tone: "text-primary",
    });
  }

  return (
    <div className="max-w-7xl mx-auto space-y-5">
      <div className="no-print flex flex-col sm:flex-row sm:items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-xl sm:text-2xl font-extrabold flex items-center gap-2">
            <BarChart3 className="h-6 w-6 text-primary shrink-0" />
            <span className="break-words">{ar ? roleTitle.ar : roleTitle.en}</span>
          </h1>
          <p className="text-xs sm:text-sm text-muted-foreground mt-1">
            {ar
              ? "التحصيل والضمانات والمناقصات والجدول الزمني، محسوبة من سجلات النظام نفسها"
              : "Collection, bonds, tenders and schedule, computed from the records in the system"}
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            onClick={exportCsv}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-border bg-card hover:bg-muted text-xs font-semibold"
          >
            <Download className="h-4 w-4" />
            <span>{ar ? "تصدير CSV" : "Export CSV"}</span>
          </button>
          <button
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-primary text-primary-foreground text-xs font-semibold"
          >
            <Printer className="h-4 w-4" />
            <span>{ar ? "طباعة" : "Print"}</span>
          </button>
        </div>
      </div>

      {/* KPI strip: every figure opens the records behind it */}
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-3">
        {kpiCards.map((kpi) => (
          <Link
            key={kpi.labelAr}
            href={kpi.href}
            className="rounded-2xl border border-border bg-card p-4 hover:border-primary/60 hover:bg-muted/40 transition-colors"
          >
            <div className="text-[11px] text-muted-foreground leading-tight">{ar ? kpi.labelAr : kpi.labelEn}</div>
            <div className={`text-lg sm:text-xl font-extrabold mt-1 break-words ${kpi.tone ?? ""}`}>{kpi.value}</div>
            {kpi.sub && <div className="text-[10px] text-muted-foreground mt-1">{kpi.sub}</div>}
          </Link>
        ))}
      </div>

      {data.financialsVisible && ins && (
        <>
          <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
            {/* Collection and retention */}
            <div className="xl:col-span-2 rounded-2xl border border-border bg-card p-4 space-y-3 min-w-0">
              <div className="flex items-start justify-between gap-2">
                <h2 className="font-bold text-sm flex items-center gap-2">
                  <Wallet className="h-4 w-4 text-primary shrink-0" />
                  <span>{ar ? "التحصيل والمحتجز" : "Collection & retention"}</span>
                </h2>
                <Link href="/ipcs" className="text-[11px] font-semibold text-primary hover:underline shrink-0">
                  {ar ? "المستخلصات" : "IPCs"}
                </Link>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px]">
                <div className="rounded-xl bg-muted/50 p-2">
                  <div className="text-muted-foreground">{ar ? "مستخلص" : "Billed"}</div>
                  <div className="font-bold mt-0.5">{formatSAR(ins.collection.billed, locale)}</div>
                </div>
                <div className="rounded-xl bg-muted/50 p-2">
                  <div className="text-muted-foreground">{ar ? "محصّل" : "Collected"}</div>
                  <div className="font-bold mt-0.5 text-emerald-600">{formatSAR(ins.collection.collected, locale)}</div>
                </div>
                <div className="rounded-xl bg-muted/50 p-2">
                  <div className="text-muted-foreground">{ar ? "غير محصّل" : "Outstanding"}</div>
                  <div className="font-bold mt-0.5 text-amber-600">{formatSAR(ins.collection.outstanding, locale)}</div>
                </div>
                <div className="rounded-xl bg-muted/50 p-2">
                  <div className="text-muted-foreground">{ar ? "محتجز" : "Retention"}</div>
                  <div className="font-bold mt-0.5">{formatSAR(ins.collection.retention, locale)}</div>
                </div>
              </div>
              <div>
                <div className="flex items-center justify-between text-[11px] text-muted-foreground mb-1">
                  <span>{ar ? "نسبة التحصيل" : "Collection rate"}</span>
                  <span className="font-mono">{formatPercent(ins.collection.rate, locale)}</span>
                </div>
                <div className="h-2 w-full rounded-full bg-muted overflow-hidden">
                  <div
                    className="h-full rounded-full bg-emerald-500"
                    style={{ width: `${Math.min(100, Math.max(0, ins.collection.rate))}%` }}
                  />
                </div>
              </div>
              <div className="overflow-x-auto -mx-1">
                <table className="w-full text-[11px] min-w-[420px]">
                  <thead className="text-muted-foreground">
                    <tr>
                      <th className="p-1.5 text-start">{ar ? "المشروع" : "Project"}</th>
                      <th className="p-1.5 text-end">{ar ? "مستخلص" : "Billed"}</th>
                      <th className="p-1.5 text-end">{ar ? "محصّل" : "Collected"}</th>
                      <th className="p-1.5 text-end">{ar ? "غير محصّل" : "Outstanding"}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {ins.collection.byProject.map((p) => (
                      <tr key={p.code}>
                        <td className="p-1.5 font-semibold">
                          <span className="font-mono">{p.code}</span> — {p.nameAr}
                        </td>
                        <td className="p-1.5 text-end font-mono">{formatSAR(p.billed, locale)}</td>
                        <td className="p-1.5 text-end font-mono text-emerald-600">{formatSAR(p.collected, locale)}</td>
                        <td className="p-1.5 text-end font-mono text-amber-600">{formatSAR(p.outstanding, locale)}</td>
                      </tr>
                    ))}
                    {ins.collection.byProject.length === 0 && (
                      <tr>
                        <td colSpan={4} className="p-2 text-muted-foreground">
                          {ar ? "لا توجد مستخلصات مسجّلة بعد." : "No IPCs recorded yet."}
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Milestones + compliance */}
            <div className="space-y-4 min-w-0">
              <div className="rounded-2xl border border-border bg-card p-4 space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <h2 className="font-bold text-sm flex items-center gap-2">
                    <CalendarClock className="h-4 w-4 text-primary shrink-0" />
                    <span>{ar ? "جدول الدفعات" : "Payment milestones"}</span>
                  </h2>
                  <Link href="/contracts" className="text-[11px] font-semibold text-primary hover:underline shrink-0">
                    {ar ? "العقود" : "Contracts"}
                  </Link>
                </div>
                <div className="flex items-center justify-between text-xs">
                  <span className="text-muted-foreground">{ar ? "مراحل مستحقة ولم تُسدّد" : "Due and unsettled"}</span>
                  <span className="font-bold text-amber-600">
                    {formatNumber(ins.milestones.overdueCount, locale)} · {formatSAR(ins.milestones.overdueAmount, locale)}
                  </span>
                </div>
                <div className="flex items-center justify-between text-xs">
                  <span className="text-muted-foreground">{ar ? `تستحق خلال ${formatNumber(30, "ar")} يوماً` : "Due within 30 days"}</span>
                  <span className="font-bold">
                    {formatNumber(ins.milestones.dueSoonCount, locale)} · {formatSAR(ins.milestones.dueSoonAmount, locale)}
                  </span>
                </div>
                <div className="flex items-center justify-between text-xs">
                  <span className="text-muted-foreground">{ar ? "إجمالي الجدول" : "Schedule total"}</span>
                  <span className="font-mono">{formatSAR(ins.milestones.total, locale)}</span>
                </div>
              </div>

              <div className="rounded-2xl border border-border bg-card p-4 space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <h2 className="font-bold text-sm flex items-center gap-2">
                    <ShieldCheck className="h-4 w-4 text-primary shrink-0" />
                    <span>{ar ? "الالتزام النظامي" : "Statutory standing"}</span>
                  </h2>
                  <Link href="/guarantees" className="text-[11px] font-semibold text-primary hover:underline shrink-0">
                    {ar ? "الضمانات" : "Bonds"}
                  </Link>
                </div>
                <div className="text-xs flex items-center justify-between">
                  <span className="text-muted-foreground">{ar ? "ضمانات سارية" : "Active bonds"}</span>
                  <span className="font-bold">
                    {ins.compliance.guaranteesCount} · {formatSAR(ins.compliance.guaranteesAmount, locale)}
                  </span>
                </div>
                {ins.compliance.guaranteesExpiring.map((g) => (
                  <div key={g.referenceNo} className="rounded-lg bg-amber-500/10 p-2 text-[11px]">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono">{g.referenceNo}</span>
                      <span className="font-bold text-amber-700">
                        {g.daysLeft !== null && g.daysLeft >= 0
                          ? `${formatNumber(g.daysLeft, locale)} ${ar ? "يوماً" : "days"}`
                          : ar
                          ? "منتهٍ"
                          : "expired"}
                      </span>
                    </div>
                    <div className="text-muted-foreground">
                      {g.issuerBank} · {formatSAR(g.amount, locale)} · {formatGregorianDate(g.expiryDate, locale)}
                    </div>
                  </div>
                ))}
                <div className="text-[11px] flex items-center justify-between border-t border-border pt-2">
                  <span className="text-muted-foreground">{ar ? "أرقام ضريبية ناقصة (موردون / مقاولو باطن)" : "Missing VAT numbers (suppliers / subcontractors)"}</span>
                  <span className={`font-bold ${ins.compliance.vatMissingSuppliers + ins.compliance.vatMissingSubcontractors > 0 ? "text-red-600" : "text-emerald-600"}`}>
                    {formatNumber(ins.compliance.vatMissingSuppliers, locale)} / {formatNumber(ins.compliance.vatMissingSubcontractors, locale)}
                  </span>
                </div>
                {data.kpis.employeesCount !== null && (
                  <div className="text-[11px] flex items-center justify-between">
                    <span className="text-muted-foreground">{ar ? `إقامات تنتهي خلال ${formatNumber(30, "ar")} يوماً` : "Iqamas expiring ≤30d"}</span>
                    <span className={`font-bold ${ins.compliance.iqamasExpiringCount > 0 ? "text-amber-600" : "text-emerald-600"}`}>
                      {formatNumber(ins.compliance.iqamasExpiringCount, locale)}
                    </span>
                  </div>
                )}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {/* Tenders */}
            <div className="rounded-2xl border border-border bg-card p-4 space-y-2 min-w-0">
              <div className="flex items-start justify-between gap-2">
                <h2 className="font-bold text-sm flex items-center gap-2">
                  <Gavel className="h-4 w-4 text-primary shrink-0" />
                  <span>{ar ? "المناقصات" : "Tenders"}</span>
                </h2>
                <Link href="/tenders" className="text-[11px] font-semibold text-primary hover:underline shrink-0">
                  {ar ? "الشاشة" : "Open"}
                </Link>
              </div>
              <div className="text-[11px] text-muted-foreground">
                {ar ? "قيمة قيد الدراسة والتقديم" : "Under study + submitted value"}:{" "}
                <span className="font-bold text-foreground">{formatSAR(ins.tenders.activeValue, locale)}</span>
              </div>
              {ins.tenders.winRate !== null && (
                <div className="text-[11px] text-muted-foreground">
                  {ar ? "نسبة الفوز" : "Win rate"}:{" "}
                  <span className="font-bold text-foreground">{formatPercent(ins.tenders.winRate, locale)}</span>
                </div>
              )}
              <div className="space-y-1">
                {ins.tenders.pipeline
                  .filter((t) => t.count > 0)
                  .map((t) => (
                    <div key={t.status} className="flex items-center justify-between text-[11px]">
                      <span className="text-muted-foreground">{ar ? TENDER_STATUS_AR[t.status] ?? t.status : t.status}</span>
                      <span className="font-mono">
                        {t.count} · {formatSAR(t.value, locale)}
                      </span>
                    </div>
                  ))}
              </div>
              {ins.tenders.deadlines.length > 0 && (
                <div className="border-t border-border pt-2 space-y-1">
                  <div className="text-[11px] font-semibold">{ar ? "مواعيد تقديم قريبة" : "Upcoming deadlines"}</div>
                  {ins.tenders.deadlines.map((t) => (
                    <div key={t.tenderNo} className="text-[11px] flex items-center justify-between gap-2">
                      <span className="truncate">
                        <span className="font-mono">{t.tenderNo}</span> — {t.titleAr}
                      </span>
                      <span className="font-bold text-amber-600 shrink-0">
                        {t.daysLeft === null
                          ? ar
                            ? "بلا موعد"
                            : "no deadline"
                          : `${formatNumber(t.daysLeft, locale)} ${ar ? "يوم" : "d"}`}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Client concentration */}
            <div className="rounded-2xl border border-border bg-card p-4 space-y-2 min-w-0">
              <div className="flex items-start justify-between gap-2">
                <h2 className="font-bold text-sm flex items-center gap-2">
                  <PieChart className="h-4 w-4 text-primary shrink-0" />
                  <span>{ar ? "تركّز العملاء" : "Client concentration"}</span>
                </h2>
                <Link href="/clients" className="text-[11px] font-semibold text-primary hover:underline shrink-0">
                  {ar ? "العملاء" : "Clients"}
                </Link>
              </div>
              <div className="text-[11px] text-muted-foreground">
                {ar ? "من إجمالي قيمة العقود" : "of total contract value"}:{" "}
                <span className="font-bold text-foreground">{formatSAR(ins.concentration.total, locale)}</span>
              </div>
              {ins.concentration.top.map((c) => (
                <div key={c.nameAr} className="space-y-1">
                  <div className="flex items-center justify-between text-[11px] gap-2">
                    <span className="truncate">{c.nameAr}</span>
                    <span className="font-mono shrink-0">{formatPercent(c.share, locale)}</span>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-muted overflow-hidden">
                    <div
                      className={`h-full rounded-full ${c.share >= 30 ? "bg-amber-500" : "bg-primary"}`}
                      style={{ width: `${Math.min(100, c.share)}%` }}
                    />
                  </div>
                </div>
              ))}
              {ins.concentration.top.some((c) => c.share >= 30) && (
                <div className="text-[10px] text-amber-700">
                  {ar
                    ? "عميل واحد يستحوذ على 30% أو أكثر من قيمة العقود."
                    : "One client carries 30% or more of contract value."}
                </div>
              )}
            </div>

            {/* Schedule + change orders */}
            <div className="rounded-2xl border border-border bg-card p-4 space-y-2 min-w-0">
              <div className="flex items-start justify-between gap-2">
                <h2 className="font-bold text-sm flex items-center gap-2">
                  <TrendingDown className="h-4 w-4 text-primary shrink-0" />
                  <span>{ar ? "الجدول الزمني" : "Schedule"}</span>
                </h2>
                <Link href="/projects" className="text-[11px] font-semibold text-primary hover:underline shrink-0">
                  {ar ? "المشاريع" : "Projects"}
                </Link>
              </div>
              <div className="text-[11px] text-muted-foreground">{ar ? "مشاريع متأخرة عن المخطط" : "Behind plan"}</div>
              {ins.schedule.behindPlan.length === 0 ? (
                <div className="text-[11px] text-emerald-600">{ar ? "كل المشاريع في المخطط أو متقدمة." : "All projects on or ahead of plan."}</div>
              ) : (
                <div className="space-y-1">
                  {ins.schedule.behindPlan.map((p) => (
                    <div key={p.code} className="flex items-center justify-between text-[11px] gap-2">
                      <span className="truncate">
                        <span className="font-mono">{p.code}</span> — {p.nameAr}
                      </span>
                      <span className="font-mono shrink-0 text-red-600">-{p.gap}%</span>
                    </div>
                  ))}
                </div>
              )}
              <div className="border-t border-border pt-2 space-y-1">
                <div className="flex items-center justify-between text-[11px]">
                  <Link href="/change-orders" className="flex items-center gap-1 font-semibold text-primary hover:underline">
                    <FileDiff className="h-3.5 w-3.5" />
                    {ar ? "أوامر تغيير معلقة" : "Pending change orders"}
                  </Link>
                  <span className="font-bold text-amber-600">
                    {ins.schedule.changeOrders.pendingCount} ·{" "}
                    {formatSAR(ins.schedule.changeOrders.pendingAmount, locale)}
                  </span>
                </div>
                <div className="flex items-center justify-between text-[11px]">
                  <span className="text-muted-foreground">{ar ? "معتمدة" : "Approved"}</span>
                  <span className="font-mono">
                    {ins.schedule.changeOrders.approvedCount} ·{" "}
                    {formatSAR(ins.schedule.changeOrders.approvedAmount, locale)}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </>
      )}

      {/* Progress chart + alerts */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
        <div className="xl:col-span-2 rounded-2xl border border-border bg-card p-4 space-y-3 min-w-0">
          <h2 className="font-bold text-sm">
            {ar ? "الإنجاز: المخطط مقابل الفعلي (%)" : "Progress: planned vs actual (%)"}
          </h2>
          <div className="h-64 sm:h-72 w-full" dir="ltr">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.projectProgressChart}>
                <CartesianGrid strokeDasharray="3 3" opacity={0.3} />
                <XAxis dataKey="code" tick={{ fontSize: 10 }} />
                <YAxis domain={[0, 100]} tick={{ fontSize: 10 }} />
                <Tooltip />
                <Legend />
                <Bar dataKey="planned" name={ar ? "المخطط %" : "Planned %"} fill="#6c82ea" radius={[4, 4, 0, 0]} />
                <Bar dataKey="actual" name={ar ? "الفعلي %" : "Actual %"} fill="#b8861e" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-2xl border border-border bg-card p-4 space-y-2 min-w-0">
          <h2 className="font-bold text-sm flex items-center gap-2">
            <Bell className="h-4 w-4 text-accent shrink-0" />
            <span>{ar ? "التنبيهات" : "Alerts"}</span>
          </h2>
          <div className="space-y-2 max-h-80 overflow-y-auto">
            {data.notifications.map((n) => (
              <Link
                key={n.id}
                href={n.linkUrl ?? "/"}
                className="block p-2.5 rounded-xl bg-muted/40 border border-border hover:bg-muted transition-colors text-[11px] space-y-1"
              >
                <div className="flex items-start justify-between gap-2">
                  <span className="font-bold">{ar ? n.titleAr : n.titleEn}</span>
                  <span className="px-1.5 py-0.5 rounded bg-secondary text-[10px] font-mono shrink-0">
                    {ar ? (n.channel === "in_app" ? "النظام" : n.channel === "email" ? "بريد" : n.channel === "sms" ? "رسالة" : n.channel === "whatsapp" ? "واتساب" : n.channel) : n.channel}
                  </span>
                </div>
                <div className="text-muted-foreground">{n.messageAr}</div>
              </Link>
            ))}
            {data.notifications.length === 0 && (
              <div className="text-[11px] text-muted-foreground">{ar ? "لا تنبيهات." : "No alerts."}</div>
            )}
          </div>
        </div>
      </div>

      {/* IPC by status */}
      {data.financialsVisible && data.ipcByStatus.length > 0 && (
        <div className="rounded-2xl border border-border bg-card overflow-x-auto">
          <div className="p-4 border-b border-border font-bold text-sm">
            {ar ? "المستخلصات حسب الحالة" : "IPCs by status"}
          </div>
          <table className="w-full text-[11px] min-w-[420px]">
            <thead className="bg-muted/60 border-b border-border text-muted-foreground">
              <tr>
                <th className="p-2 text-start">{ar ? "الحالة" : "Status"}</th>
                <th className="p-2 text-end">{ar ? "العدد" : "Count"}</th>
                <th className="p-2 text-end">{ar ? "القيمة" : "Amount"}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {data.ipcByStatus.map((row) => (
                <tr key={row.status}>
                  <td className="p-2">{ar ? IPC_STATUS_AR[row.status] ?? row.status : row.status}</td>
                  <td className="p-2 text-end font-mono">{row.count}</td>
                  <td className="p-2 text-end font-mono">{formatSAR(row.amount, locale)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Job costing */}
      {data.financialsVisible && (
        <div className="rounded-2xl border border-border bg-card overflow-x-auto">
          <div className="p-4 border-b border-border font-bold text-sm flex flex-wrap items-center justify-between gap-2">
            <span>{ar ? "تكاليف المشاريع والربح المتوقع" : "Job costing & expected profit"}</span>
            <span className="text-[10px] font-normal text-muted-foreground">
              {ar ? "التكلفة الفعلية مُدخلة يدوياً على المشروع، وليست مجموعاً من قيود مصروفات." : "Actual cost is entered on the project, not summed from expense entries."}
            </span>
          </div>
          <table className="w-full text-[11px] min-w-[520px]">
            <thead className="bg-muted/60 border-b border-border text-muted-foreground">
              <tr>
                <th className="p-2 text-start">{ar ? "المشروع" : "Project"}</th>
                <th className="p-2 text-end">{ar ? "قيمة العقد" : "Contract value"}</th>
                <th className="p-2 text-end">{ar ? "التكلفة المسجّلة" : "Recorded cost"}</th>
                <th className="p-2 text-end">{ar ? "الربح المتوقع" : "Expected profit"}</th>
                <th className="p-2 text-center">RAG</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {data.projectProgressChart.map((p) => (
                <tr key={p.code}>
                  <td className="p-2 font-semibold">
                    <span className="font-mono">{p.code}</span> — {p.nameAr}
                  </td>
                  <td className="p-2 text-end font-mono">{formatSAR(p.contractValue, locale)}</td>
                  <td className="p-2 text-end font-mono">{formatSAR(p.actualCost, locale)}</td>
                  <td className="p-2 text-end font-mono font-bold text-emerald-600">{formatSAR(p.expectedProfit, locale)}</td>
                  <td className="p-2 text-center">
                    <span
                      className={`inline-block h-2.5 w-2.5 rounded-full ${
                        p.ragStatus === "green" ? "bg-emerald-500" : p.ragStatus === "amber" ? "bg-amber-500" : "bg-red-500"
                      }`}
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* What the dashboard does not show */}
      <div className="rounded-2xl border border-border bg-muted/30 p-4 space-y-1.5">
        <div className="text-xs font-bold flex items-center gap-2">
          <Info className="h-4 w-4 text-muted-foreground shrink-0" />
          <span>{ar ? "ما لا تعرضه اللوحة، ولماذا" : "What this dashboard does not show, and why"}</span>
        </div>
        <ul className="text-[11px] text-muted-foreground list-disc ps-5 space-y-1">
          <li>
            {ar
              ? "التكلفة الحقيقية والربح الفعلي: لا يوجد دفتر مصروفات على مستوى بنود العمل، والقيمة المعروضة مُدخلة يدوياً."
              : "True cost and realized profit: there is no expense ledger at the work-item level, and the figure shown is entered by hand."}
          </li>
          <li>
            {ar
              ? "التدفق النقدي: يحتاج أرصدة بنكية ومصروفات مؤكدة، ولا شيء منهما مسجّل في النظام."
              : "Cash flow: needs bank balances and confirmed payments out, neither of which is recorded here."}
          </li>
          <li>
            {ar
              ? "نطاقات السعودة وحماية الأجور: تحتاج بيانات من منصات قوى ومُدد، وهي غير مسجّلة."
              : "Saudization and wage protection: needs Qiwa and Mudad data, which is not recorded."}
          </li>
          <li>
            {ar
              ? "السلامة: لا سجل حوادث أو ملاحظات سلامة في النظام بعد."
              : "Safety: no incident or safety-observation log exists yet."}
          </li>
          <li>
            {ar
              ? "رمز QR الضريبي (ZATCA): لم يُنفَّذ بعد، والفواتير تُصدر بأرقام ضريبية صحيحة فقط."
              : "ZATCA QR code: not implemented yet; invoices carry correct VAT numbers only."}
          </li>
        </ul>
      </div>
    </div>
  );
}
