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
import { BarChart3, Download, Bell, Printer, Lock } from "lucide-react";
import { useApp } from "@/components/providers/AppProviders";
import { SmbaLoader } from "@/components/ui/SmbaLoader";
import { formatSAR } from "@/lib/dates";

interface DashboardPayload {
  roleCode: string;
  financialsVisible: boolean;
  kpis: {
    activeProjects: number;
    totalContractValue: number | null;
    totalBilled: number | null;
    totalCollected: number | null;
    totalExpectedProfit: number | null;
    expiringGuaranteesCount: number;
    pendingApprovalsCount: number;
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

const ROLE_VIEWS = [
  { key: "exec", ar: "الإدارة التنفيذية", en: "Executive" },
  { key: "pmo", ar: "إدارة المشاريع", en: "PMO" },
  { key: "pm", ar: "مدير المشروع", en: "Project Manager" },
  { key: "fin", ar: "المالية والمستخلصات", en: "Finance & IPC" },
  { key: "proc", ar: "المشتريات", en: "Procurement" },
  { key: "docs", ar: "الوثائق", en: "Documents" },
  { key: "hr", ar: "الموارد البشرية", en: "HR" },
  { key: "admin", ar: "الأمان", en: "Security" },
];

export default function ReportsDashboardPage() {
  const { locale } = useApp();
  const [data, setData] = useState<DashboardPayload | null>(null);
  const [view, setView] = useState("exec");
  const [unauth, setUnauth] = useState(false);

  useEffect(() => {
    fetch("/api/dashboards")
      .then(async (res) => {
        if (res.status === 401) {
          setUnauth(true);
          return;
        }
        const json = await res.json();
        setData(json);
      });
  }, []);

  function exportCsv() {
    if (!data) return;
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
    a.download = "smba-progress-report.csv";
    a.click();
    URL.revokeObjectURL(url);
  }

  if (unauth) {
    return (
      <div className="max-w-3xl mx-auto rounded-2xl border border-border bg-card p-8 text-center space-y-4">
        <Lock className="h-10 w-10 mx-auto text-accent" />
        <Link href="/login" className="inline-flex px-5 py-2 rounded-xl bg-primary text-primary-foreground text-sm font-semibold">
          {locale === "ar" ? "تسجيل الدخول" : "Sign In"}
        </Link>
      </div>
    );
  }

  if (!data) return <SmbaLoader messageAr="جاري تحميل لوحات الإدارة والتقارير..." messageEn="Loading executive dashboards & reports..." />;

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      <div className="no-print flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold flex items-center gap-2">
            <BarChart3 className="h-6 w-6 text-primary" />
            <span>{locale === "ar" ? "لوحات الإدارة وتقارير الإنجاز والربحية" : "Executive Dashboards, Progress Reports & Job Costing"}</span>
          </h1>
          <p className="text-sm text-muted-foreground">
            {locale === "ar"
              ? "تقارير الإنجاز الدورية، موقف المشاريع (RAG)، تكاليف العمل (WIP)، وسجل التنبيهات"
              : "Role-based dashboards, RAG status, Job Costing / WIP, CSV/PDF export & alerts"}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button onClick={exportCsv} className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-border bg-card hover:bg-muted text-xs font-semibold">
            <Download className="h-4 w-4" />
            <span>{locale === "ar" ? "تصدير CSV/Excel" : "Export CSV"}</span>
          </button>
          <button onClick={() => window.print()} className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-primary text-primary-foreground text-xs font-semibold">
            <Printer className="h-4 w-4" />
            <span>{locale === "ar" ? "طباعة PDF" : "Print PDF"}</span>
          </button>
        </div>
      </div>

      {/* 8 Role Dashboard Switcher */}
      <div className="no-print flex flex-wrap gap-1.5">
        {ROLE_VIEWS.map((rv) => (
          <button
            key={rv.key}
            onClick={() => setView(rv.key)}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold border ${
              view === rv.key ? "bg-primary text-primary-foreground border-primary" : "bg-card border-border hover:bg-muted"
            }`}
          >
            {locale === "ar" ? rv.ar : rv.en}
          </button>
        ))}
      </div>

      {/* KPI Row */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        <div className="rounded-2xl border border-border bg-card p-4">
          <div className="text-xs text-muted-foreground">{locale === "ar" ? "المشاريع النشطة" : "Active Projects"}</div>
          <div className="text-2xl font-extrabold mt-1">{data.kpis.activeProjects}</div>
          <div className="text-[11px] mt-1 flex gap-2">
            <span className="text-emerald-600">● {data.ragSummary.green}</span>
            <span className="text-amber-600">● {data.ragSummary.amber}</span>
            <span className="text-red-600">● {data.ragSummary.red}</span>
          </div>
        </div>

        {data.financialsVisible && (
          <>
            <div className="rounded-2xl border border-border bg-card p-4">
              <div className="text-xs text-muted-foreground">{locale === "ar" ? "قيمة العقود" : "Contract Value"}</div>
              <div className="text-lg font-extrabold mt-1">{formatSAR(data.kpis.totalContractValue, locale)}</div>
            </div>
            <div className="rounded-2xl border border-border bg-card p-4">
              <div className="text-xs text-muted-foreground">{locale === "ar" ? "المستخلصات / المحصل" : "Billed / Collected"}</div>
              <div className="text-sm font-bold mt-1">{formatSAR(data.kpis.totalBilled, locale)}</div>
              <div className="text-xs text-emerald-600 font-semibold">{formatSAR(data.kpis.totalCollected, locale)}</div>
            </div>
          </>
        )}

        <div className="rounded-2xl border border-border bg-card p-4">
          <div className="text-xs text-muted-foreground">{locale === "ar" ? "ضمانات قريبة الانتهاء" : "Expiring Bonds"}</div>
          <div className="text-2xl font-extrabold text-amber-600 mt-1">{data.kpis.expiringGuaranteesCount}</div>
        </div>

        <div className="rounded-2xl border border-border bg-card p-4">
          <div className="text-xs text-muted-foreground">{locale === "ar" ? "موافقات معلقة" : "Pending Approvals"}</div>
          <div className="text-2xl font-extrabold text-primary mt-1">{data.kpis.pendingApprovalsCount}</div>
        </div>
      </div>

      {/* Recharts Progress Chart & Notifications */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 rounded-2xl border border-border bg-card p-5 space-y-4">
          <h2 className="font-bold text-base">
            {view === "fin" && data.ipcByStatus.length > 0
              ? locale === "ar"
                ? "لوحة المالية: توزيع المستخلصات حسب الحالة (ر.س)"
                : "Finance View: IPCs by Status (SAR)"
              : locale === "ar"
              ? `تقرير الإنجاز (${ROLE_VIEWS.find((r) => r.key === view)?.ar ?? ""}): المخطط مقابل الفعلي`
              : `Progress Report (${ROLE_VIEWS.find((r) => r.key === view)?.en ?? ""}): Planned vs Actual %`}
          </h2>
          <div className="h-72 w-full" dir="ltr">
            <ResponsiveContainer width="100%" height="100%">
              {view === "fin" && data.ipcByStatus.length > 0 ? (
                <BarChart data={data.ipcByStatus}>
                  <CartesianGrid strokeDasharray="3 3" opacity={0.3} />
                  <XAxis dataKey="status" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Legend />
                  <Bar dataKey="amount" name={locale === "ar" ? "القيمة (ر.س)" : "Amount (SAR)"} fill="#0d1036" radius={[4, 4, 0, 0]} />
                </BarChart>
              ) : (
                <BarChart data={data.projectProgressChart}>
                  <CartesianGrid strokeDasharray="3 3" opacity={0.3} />
                  <XAxis dataKey="code" tick={{ fontSize: 11 }} />
                  <YAxis domain={[0, 100]} tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Legend />
                  <Bar dataKey="planned" name={locale === "ar" ? "المخطط %" : "Planned %"} fill="#6c82ea" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="actual" name={locale === "ar" ? "الفعلي %" : "Actual %"} fill="#b8861e" radius={[4, 4, 0, 0]} />
                </BarChart>
              )}
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-2xl border border-border bg-card p-5 space-y-3">
          <h2 className="font-bold text-base flex items-center gap-2">
            <Bell className="h-4 w-4 text-accent" />
            <span>{locale === "ar" ? "مركز التنبيهات (واتساب / إيميل / النظام)" : "Alerts & WhatsApp/Email Log"}</span>
          </h2>
          <div className="space-y-2.5">
            {data.notifications.map((n) => (
              <Link
                key={n.id}
                href={n.linkUrl ?? "/"}
                className="block p-3 rounded-xl bg-muted/40 border border-border hover:bg-muted transition-colors text-xs space-y-1"
              >
                <div className="flex items-center justify-between">
                  <span className="font-bold">{locale === "ar" ? n.titleAr : n.titleEn}</span>
                  <span className="px-1.5 py-0.5 rounded bg-secondary text-[10px] font-mono">{locale === "ar" ? (n.channel === "in_app" ? "داخل النظام" : n.channel === "email" ? "بريد إلكتروني" : n.channel === "sms" ? "رسالة نصية" : n.channel === "whatsapp" ? "واتساب" : n.channel) : n.channel}</span>
                </div>
                <div className="text-muted-foreground">{n.messageAr}</div>
              </Link>
            ))}
          </div>
        </div>
      </div>

      {/* Job Costing & WIP Table */}
      {data.financialsVisible && (
        <div className="rounded-2xl border border-border bg-card overflow-x-auto">
          <div className="p-4 border-b border-border font-bold text-sm">
            {locale === "ar" ? "تكاليف المشاريع والربح المتوقع (Job Costing & WIP)" : "Job Costing & Expected Profit (WIP)"}
          </div>
          <table className="w-full text-xs">
            <thead className="bg-muted/60 border-b border-border">
              <tr>
                <th className="p-3 text-start">{locale === "ar" ? "المشروع" : "Project"}</th>
                <th className="p-3 text-end">{locale === "ar" ? "قيمة العقد" : "Contract Value"}</th>
                <th className="p-3 text-end">{locale === "ar" ? "التكلفة الفعلية" : "Actual Cost"}</th>
                <th className="p-3 text-end">{locale === "ar" ? "الربح المتوقع" : "Expected Profit"}</th>
                <th className="p-3 text-center">RAG</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {data.projectProgressChart.map((p) => (
                <tr key={p.code}>
                  <td className="p-3 font-semibold">{p.code} — {p.nameAr}</td>
                  <td className="p-3 text-end font-mono">{formatSAR(p.contractValue, locale)}</td>
                  <td className="p-3 text-end font-mono">{formatSAR(p.actualCost, locale)}</td>
                  <td className="p-3 text-end font-bold text-emerald-600">{formatSAR(p.expectedProfit, locale)}</td>
                  <td className="p-3 text-center">
                    <span className={`inline-block h-2.5 w-2.5 rounded-full ${
                      p.ragStatus === "green" ? "bg-emerald-500" : p.ragStatus === "amber" ? "bg-amber-500" : "bg-red-500"
                    }`} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
