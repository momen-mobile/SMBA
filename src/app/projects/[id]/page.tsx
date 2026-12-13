"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from "recharts";
import { AlertTriangle, ArrowLeft, ArrowRight, CheckSquare, Calendar, ShieldAlert } from "lucide-react";
import { useApp } from "@/components/providers/AppProviders";
import { SmbaLoader } from "@/components/ui/SmbaLoader";
import { formatSAR, formatPercent } from "@/lib/dates";
import { translateStatus } from "@/lib/i18n";

interface ProjectDetailResponse {
  project: {
    id: number;
    code: string;
    nameAr: string;
    nameEn: string;
    clientNameAr: string | null;
    clientNameEn: string | null;
    region: string | null;
    ragStatus: string;
    progressPct: number;
    plannedPct: number;
    contractValue?: string;
    expectedProfit?: string;
    financialsHidden?: boolean;
  };
  financialsVisible: boolean;
  wbs: {
    id: number;
    code: string;
    titleAr: string;
    titleEn: string;
    startDate: string;
    endDate: string;
    plannedPct: number;
    actualPct: number;
    isMilestone: boolean;
    status: string;
  }[];
  sCurve: { periodLabel: string; plannedPct: number; actualPct: number }[];
  risks: { id: number; titleAr: string; titleEn: string; severity: string; mitigationAr: string | null; status: string }[];
  punchItems: { id: number; location: string; descriptionAr: string; severity: string; status: string }[];
}

export default function ProjectDetailPage() {
  const params = useParams<{ id: string }>();
  const { locale } = useApp();
  const [data, setData] = useState<ProjectDetailResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  async function loadDetail() {
    setLoading(true);
    try {
      const res = await fetch(`/api/projects/${params.id}`);
      if (!res.ok) {
        setError(locale === "ar" ? "غير مصرح بعرض هذا المشروع" : "Access denied or project not found");
        return;
      }
      const json = await res.json();
      setData(json);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (params.id) loadDetail();
  }, [params.id]);

  async function cyclePunchStatus(id: number, current: string) {
    const next = current === "open" ? "rectified" : current === "rectified" ? "verified" : "open";
    await fetch("/api/handovers", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, status: next }),
    });
    loadDetail();
  }

  const BackArrow = locale === "ar" ? ArrowRight : ArrowLeft;

  if (loading) {
    return <SmbaLoader messageAr="جاري تحميل ملف المشروع ومنحنى S..." messageEn="Loading project file & S-curve..." />;
  }

  if (error || !data) {
    return (
      <div className="max-w-3xl mx-auto rounded-2xl border border-border bg-card p-8 text-center space-y-4">
        <div className="font-bold text-red-600">{error}</div>
        <Link href="/projects" className="inline-flex px-4 py-2 rounded-xl bg-primary text-primary-foreground text-sm">
          {locale === "ar" ? "العودة للمشاريع" : "Back to Projects"}
        </Link>
      </div>
    );
  }

  const { project, financialsVisible, wbs, sCurve, risks, punchItems } = data;
  const variance = project.progressPct - project.plannedPct;
  const isDelayed = variance < -10 || project.ragStatus === "red";

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <Link href="/projects" className="inline-flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground">
            <BackArrow className="h-3.5 w-3.5" />
            <span>{locale === "ar" ? "جميع المشاريع" : "All Projects"}</span>
          </Link>
          <h1 className="text-2xl font-extrabold">
            {project.code} — {locale === "ar" ? project.nameAr : project.nameEn}
          </h1>
          <p className="text-xs text-muted-foreground">
            {locale === "ar" ? project.clientNameAr : project.clientNameEn} • {project.region}
          </p>
        </div>

        <div className="flex items-center gap-3">
          {financialsVisible && !project.financialsHidden && (
            <div className="px-4 py-2 rounded-xl bg-card border border-border text-xs">
              <span className="text-muted-foreground">{locale === "ar" ? "قيمة العقد: " : "Contract: "}</span>
              <span className="font-bold">{formatSAR(project.contractValue, locale)}</span>
            </div>
          )}
          <div className="px-4 py-2 rounded-xl bg-primary text-primary-foreground text-xs font-bold">
            {locale === "ar" ? `الإنجاز: ${formatPercent(project.progressPct, locale)} (المخطط ${formatPercent(project.plannedPct, locale)})` : `Actual: ${project.progressPct}% (Plan ${project.plannedPct}%)`}
          </div>
        </div>
      </div>

      {/* One click from this project to its own records, already narrowed to it. */}
      <div className="flex flex-wrap items-center gap-2 no-print">
        <span className="text-xs font-semibold text-muted-foreground">
          {locale === "ar" ? "سجلات هذا المشروع:" : "This project's records:"}
        </span>
        {[
          { href: `/contracts?project=${project.id}`, ar: "العقود", en: "Contracts" },
          { href: `/ipcs?project=${project.id}`, ar: "المستخلصات", en: "IPCs" },
          { href: `/daily-reports?project=${project.id}`, ar: "التقارير اليومية", en: "Daily reports" },
          { href: `/change-orders?project=${project.id}`, ar: "أوامر التغيير", en: "Change orders" },
          { href: `/documents?project=${project.id}`, ar: "الوثائق والمراسلات", en: "Documents" },
          { href: `/guarantees?project=${project.id}`, ar: "الضمانات", en: "Guarantees" },
        ].map((l) => (
          <Link
            key={l.href}
            href={l.href}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-border bg-card text-xs font-semibold hover:bg-muted"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>{locale === "ar" ? l.ar : l.en}</span>
          </Link>
        ))}
      </div>

      {/* Early Delay Warning */}
      {isDelayed && (
        <div className="p-4 rounded-2xl bg-red-500/10 border border-red-500/30 text-red-700 dark:text-red-300 flex items-center gap-3 text-sm font-semibold">
          <AlertTriangle className="h-5 w-5 shrink-0" />
          <span>
            {locale === "ar"
              ? `تحذير تأخير مبكر: الانحراف عن المخطط (${variance}%) يتجاوز الحد المسموح ويتطلب خطة تسريع.`
              : `Early Delay Warning: Schedule variance (${variance}%) exceeds threshold; recovery plan required.`}
          </span>
        </div>
      )}

      {/* S-Curve Chart & WBS Gantt */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-2xl border border-border bg-card p-5 space-y-4">
          <h2 className="font-bold text-base">
            {locale === "ar" ? "منحنى S (الإنجاز المخطط مقابل الفعلي)" : "S-Curve (Planned vs Actual %)"}
          </h2>
          <div className="h-64 w-full" dir="ltr">
            {sCurve.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={sCurve}>
                  <CartesianGrid strokeDasharray="3 3" opacity={0.3} />
                  <XAxis dataKey="periodLabel" tick={{ fontSize: 11 }} />
                  <YAxis domain={[0, 100]} tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Legend />
                  <Line type="monotone" dataKey="plannedPct" name={locale === "ar" ? "المخطط %" : "Planned %"} stroke="#6c82ea" strokeWidth={2.5} />
                  <Line type="monotone" dataKey="actualPct" name={locale === "ar" ? "الفعلي %" : "Actual %"} stroke="#b8861e" strokeWidth={2.5} />
                </LineChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full flex items-center justify-center text-xs text-muted-foreground">
                {locale === "ar" ? "لا توجد بيانات منحنى S لهذا المشروع بعد" : "No S-curve data yet"}
              </div>
            )}
          </div>
        </div>

        {/* WBS & Gantt Timeline */}
        <div className="rounded-2xl border border-border bg-card p-5 space-y-4">
          <h2 className="font-bold text-base flex items-center gap-2">
            <Calendar className="h-4 w-4 text-primary" />
            <span>{locale === "ar" ? "هيكل تجزئة العمل والجدول الزمني (WBS / Gantt)" : "WBS & Gantt Timeline"}</span>
          </h2>
          <div className="space-y-3">
            {wbs.length === 0 ? (
              <div className="py-12 text-center text-xs text-muted-foreground">
                {locale === "ar" ? "لم يتم إدراج مهام WBS لهذا المشروع بعد" : "No WBS tasks yet"}
              </div>
            ) : (
              wbs.map((task) => (
                <div key={task.id} className="space-y-1 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold">
                      <span className="font-mono text-muted-foreground me-1.5">{task.code}</span>
                      {locale === "ar" ? task.titleAr : task.titleEn}
                    </span>
                    <span className="font-mono text-muted-foreground shrink-0">
                      {formatPercent(task.actualPct, locale)} / {formatPercent(task.plannedPct, locale)}
                    </span>
                  </div>
                  <div className="h-3 rounded-full bg-muted overflow-hidden relative">
                    <div
                      className="h-full bg-secondary-foreground/20 absolute inset-y-0 start-0 rounded-full"
                      style={{ width: `${task.plannedPct}%` }}
                    />
                    <div
                      className={`h-full relative rounded-full ${
                        task.status === "delayed" ? "bg-red-500" : task.isMilestone ? "bg-accent" : "bg-primary"
                      }`}
                      style={{ width: `${task.actualPct}%` }}
                    />
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Risks & Punch List */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-2xl border border-border bg-card p-5 space-y-3">
          <h2 className="font-bold text-base flex items-center gap-2">
            <ShieldAlert className="h-4 w-4 text-amber-600" />
            <span>{locale === "ar" ? "المخاطر والقضايا" : "Risks & Issues"}</span>
          </h2>
          {risks.length === 0 ? (
            <div className="text-xs text-muted-foreground py-4">{locale === "ar" ? "لا توجد مخاطر مسجلة" : "No risks logged"}</div>
          ) : (
            <div className="space-y-2">
              {risks.map((r) => (
                <div key={r.id} className="p-3 rounded-xl bg-muted/40 border border-border text-xs space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="font-bold">{locale === "ar" ? r.titleAr : r.titleEn}</span>
                    <span className="px-2 py-0.5 rounded bg-amber-500/15 text-amber-700 dark:text-amber-300 font-mono">
                      {r.severity}
                    </span>
                  </div>
                  {r.mitigationAr && <div className="text-muted-foreground">{r.mitigationAr}</div>}
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-2xl border border-border bg-card p-5 space-y-3">
          <h2 className="font-bold text-base flex items-center gap-2">
            <CheckSquare className="h-4 w-4 text-primary" />
            <span>{locale === "ar" ? "قائمة الملاحظات والاستلام (Punch List)" : "Handover Punch List"}</span>
          </h2>
          {punchItems.length === 0 ? (
            <div className="text-xs text-muted-foreground py-4">{locale === "ar" ? "لا توجد ملاحظات استلام" : "No punch items"}</div>
          ) : (
            <div className="space-y-2">
              {punchItems.map((pi) => (
                <div key={pi.id} className="p-3 rounded-xl bg-muted/40 border border-border text-xs flex items-center justify-between gap-3">
                  <div>
                    <div className="font-bold">{pi.location}</div>
                    <div className="text-muted-foreground">{pi.descriptionAr}</div>
                  </div>
                  <button
                    onClick={() => cyclePunchStatus(pi.id, pi.status)}
                    className={`px-2.5 py-1 rounded-lg font-semibold shrink-0 ${
                      pi.status === "verified"
                        ? "bg-emerald-500/15 text-emerald-700"
                        : pi.status === "rectified"
                        ? "bg-blue-500/15 text-blue-700"
                        : "bg-amber-500/15 text-amber-700"
                    }`}
                  >
                    {translateStatus(pi.status, locale)}
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
