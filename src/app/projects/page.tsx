"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { HardHat, Lock, EyeOff, ShieldCheck, Archive, Pencil } from "lucide-react";
import { RecordEditDialog, RestoreButton } from "@/components/crud/RecordEditDialog";
import { useApp } from "@/components/providers/AppProviders";
import { SmbaLoader } from "@/components/ui/SmbaLoader";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { formatSAR, formatPercent } from "@/lib/dates";
import { translateRole } from "@/lib/i18n";
import { redirectIfUnauthorized } from "@/lib/unauth";

interface ProjectItem {
  id: number;
  code: string;
  nameAr: string;
  nameEn: string;
  clientNameAr: string | null;
  clientNameEn: string | null;
  region: string | null;
  category: string | null;
  status: string;
  ragStatus: string;
  progressPct: number;
  plannedPct: number;
  contractValue?: string;
  expectedProfit?: string;
  financialsHidden?: boolean;
  startDate?: string | null;
  endDate?: string | null;
  budgetCost?: string | null;
  notes?: string | null;
  sector?: string;
}

export default function ProjectsPage() {
  const { locale, user, showToast } = useApp();
  const [projects, setProjects] = useState<ProjectItem[]>([]);
  const [meta, setMeta] = useState<{
    roleCode?: string;
    allProjectsVisible?: boolean;
    financialsVisible?: boolean;
  } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [archiveTarget, setArchiveTarget] = useState<ProjectItem | null>(null);
  const [editTarget, setEditTarget] = useState<ProjectItem | null>(null);
  const [showArchived, setShowArchived] = useState(false);

  async function loadProjects() {
    setLoading(true);
    try {
      const res = await fetch(`/api/projects${showArchived ? "?archived=1" : ""}`);
      if (redirectIfUnauthorized(res)) return;
      if (res.status === 401) {
        setError(
          locale === "ar"
            ? "يرجى تسجيل الدخول لعرض المشاريع وفق صلاحياتك."
            : "Please sign in to view projects according to your role."
        );
        return;
      }
      const json = await res.json();
      setProjects(json.data ?? []);
      setMeta(json.meta ?? null);
    } catch {
      setError("Failed to load projects");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadProjects();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [locale, showArchived]);

  async function confirmArchiveProject() {
    if (!archiveTarget) return;
    const res = await fetch(`/api/projects?id=${archiveTarget.id}`, { method: "DELETE" });
    const json = await res.json();
    if (res.ok) {
      showToast(locale === "ar" ? "تمت أرشفة المشروع بنجاح" : "Project archived");
      setArchiveTarget(null);
      loadProjects();
    } else {
      showToast(json.error || "تعذر أرشفة المشروع", "error");
      setArchiveTarget(null);
    }
  }

  if (error) {
    return (
      <div className="max-w-3xl mx-auto rounded-2xl border border-border bg-card p-8 text-center space-y-4">
        <Lock className="h-10 w-10 mx-auto text-accent" />
        <h1 className="text-lg font-bold">{error}</h1>
        <Link
          href="/login"
          className="inline-flex px-5 py-2.5 rounded-xl bg-primary text-primary-foreground text-sm font-semibold"
        >
          {locale === "ar" ? "تسجيل الدخول" : "Sign In"}
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold flex items-center gap-2">
            <HardHat className="h-6 w-6 text-primary" />
            <span>{locale === "ar" ? "المشاريع والتنفيذ" : "Projects & Execution"}</span>
          </h1>
          <p className="text-sm text-muted-foreground">
            {locale === "ar"
              ? "تُطبق صلاحيات المشاريع والحقول المالية الحساسة من الخادم (Server-side RBAC)"
              : "Project isolation and financial field masking enforced server-side"}
          </p>
        </div>

        {meta && (
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="px-3 py-1.5 rounded-lg bg-secondary text-secondary-foreground font-semibold inline-flex items-center gap-1.5">
              <ShieldCheck className="h-3.5 w-3.5" />
              {translateRole(user?.roleCode, locale)}
            </span>
            {!meta.financialsVisible && (
              <span className="px-3 py-1.5 rounded-lg bg-amber-500/15 text-amber-700 dark:text-amber-400 font-semibold inline-flex items-center gap-1.5">
                <EyeOff className="h-3.5 w-3.5" />
                {locale === "ar"
                  ? "الأرباح والأسعار مخفية لهذا الدور"
                  : "Prices & Profits Hidden for Role"}
              </span>
            )}
          </div>
        )}

        <button
          type="button"
          onClick={() => setShowArchived((v) => !v)}
          className={`h-9 rounded-lg border px-3 text-xs font-semibold ${
            showArchived ? "border-primary bg-primary/10 text-primary" : "border-border bg-card"
          }`}
        >
          {showArchived
            ? locale === "ar"
              ? "عرض المشاريع النشطة"
              : "Show active"
            : locale === "ar"
            ? "المشاريع المؤرشفة"
            : "Archived projects"}
        </button>
      </div>

      {loading ? (
        <SmbaLoader messageAr="جاري تحميل المشاريع..." messageEn="Loading projects..." />
      ) : projects.length === 0 ? (
        <div className="p-8 rounded-2xl border border-border bg-card text-center text-sm text-muted-foreground">
          {locale === "ar"
            ? "لا توجد مشاريع مسندة لحسابك حالياً."
            : "No projects are currently assigned to your account."}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {projects.map((p) => (
            <Link
              key={p.id}
              href={`/projects/${p.id}`}
              className="block rounded-2xl border border-border bg-card p-5 space-y-4 shadow-xs hover:border-primary/50 transition-colors"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="text-xs font-mono text-muted-foreground">
                    {p.code}
                  </span>
                  <h2 className="font-bold text-base mt-0.5">
                    {locale === "ar" ? p.nameAr : p.nameEn}
                  </h2>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  {user?.roleCode === "GeneralManager" &&
                    (showArchived ? (
                      <RestoreButton
                        endpoint="/api/projects"
                        recordId={p.id}
                        onDone={loadProjects}
                        labelAr="استرجاع"
                        labelEn="Restore"
                      />
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            setEditTarget(p);
                          }}
                          title={locale === "ar" ? "تعديل المشروع" : "Edit Project"}
                          className="inline-flex items-center gap-1 rounded-lg border border-border px-2 py-1 text-[11px] font-semibold hover:bg-muted"
                        >
                          <Pencil className="h-3 w-3" />
                          {locale === "ar" ? "تعديل" : "Edit"}
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            setArchiveTarget(p);
                          }}
                          title={locale === "ar" ? "أرشفة المشروع" : "Archive Project"}
                          className="p-1 rounded-lg hover:bg-red-500/10 text-red-600"
                        >
                          <Archive className="h-3.5 w-3.5" />
                        </button>
                      </>
                    ))}
                  <span
                    className={`h-3 w-3 rounded-full mt-0.5 ${
                      p.ragStatus === "green"
                        ? "bg-emerald-500"
                        : p.ragStatus === "amber"
                        ? "bg-amber-500"
                        : "bg-red-500"
                    }`}
                    title={p.ragStatus}
                  />
                </div>
              </div>

              <div className="text-xs text-muted-foreground space-y-1">
                <div>
                  {locale === "ar" ? "العميل: " : "Client: "}
                  <span className="text-foreground font-medium">
                    {locale === "ar" ? p.clientNameAr : p.clientNameEn}
                  </span>
                </div>
                <div>
                  {locale === "ar" ? "المنطقة / التصنيف: " : "Region / Category: "}
                  <span>
                    {p.region} • {p.category}
                  </span>
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="flex justify-between text-xs">
                  <span>{locale === "ar" ? "الإنجاز الفعلي" : "Actual Progress"}</span>
                  <span className="font-bold">{formatPercent(p.progressPct, locale)}</span>
                </div>
                <div className="h-2 rounded-full bg-muted overflow-hidden">
                  <div
                    className="h-full bg-primary rounded-full"
                    style={{ width: `${p.progressPct}%` }}
                  />
                </div>
              </div>

              {meta?.financialsVisible && !p.financialsHidden ? (
                <div className="pt-3 border-t border-border grid grid-cols-2 gap-2 text-xs">
                  <div>
                    <div className="text-muted-foreground">
                      {locale === "ar" ? "قيمة العقد" : "Contract Value"}
                    </div>
                    <div className="font-bold text-foreground">
                      {formatSAR(p.contractValue, locale)}
                    </div>
                  </div>
                  <div>
                    <div className="text-muted-foreground">
                      {locale === "ar" ? "الربح المتوقع" : "Expected Profit"}
                    </div>
                    <div className="font-bold text-emerald-600 dark:text-emerald-400">
                      {formatSAR(p.expectedProfit, locale)}
                    </div>
                  </div>
                </div>
              ) : (
                <div className="pt-3 border-t border-border text-[11px] text-muted-foreground flex items-center gap-1.5">
                  <EyeOff className="h-3.5 w-3.5" />
                  <span>
                    {locale === "ar"
                      ? "البيانات المالية والأرباح محجوبة"
                      : "Financials & profit masked"}
                  </span>
                </div>
              )}
            </Link>
          ))}
        </div>
      )}

      <RecordEditDialog
        open={Boolean(editTarget)}
        titleAr={`تعديل المشروع ${editTarget?.code ?? ""}`}
        titleEn={`Edit project ${editTarget?.code ?? ""}`}
        endpoint="/api/projects"
        recordId={editTarget?.id ?? 0}
        initial={(editTarget ?? {}) as unknown as Record<string, unknown>}
        onClose={() => setEditTarget(null)}
        onSaved={loadProjects}
        fields={[
          { key: "nameAr", labelAr: "الاسم (عربي)", labelEn: "Name (Arabic)" },
          { key: "nameEn", labelAr: "الاسم (إنجليزي)", labelEn: "Name (English)" },
          { key: "clientNameAr", labelAr: "العميل (عربي)", labelEn: "Client (Arabic)", nullable: true },
          { key: "clientNameEn", labelAr: "العميل (إنجليزي)", labelEn: "Client (English)", nullable: true },
          {
            key: "sector",
            labelAr: "القطاع",
            labelEn: "Sector",
            type: "select",
            options: [
              { value: "private", label: "خاص / Private" },
              { value: "government", label: "حكومي / Government" },
              { value: "semi_gov", label: "شبه حكومي / Semi-Gov" },
            ],
          },
          { key: "region", labelAr: "المنطقة", labelEn: "Region", nullable: true },
          { key: "category", labelAr: "التصنيف", labelEn: "Category", nullable: true },
          {
            key: "status",
            labelAr: "الحالة",
            labelEn: "Status",
            type: "select",
            options: [
              { value: "active", label: "active" },
              { value: "on_hold", label: "on_hold" },
              { value: "delayed", label: "delayed" },
              { value: "completed", label: "completed" },
            ],
          },
          { key: "startDate", labelAr: "تاريخ البداية", labelEn: "Start date", type: "date", nullable: true },
          { key: "endDate", labelAr: "تاريخ النهاية", labelEn: "End date", type: "date", nullable: true },
          { key: "budgetCost", labelAr: "الميزانية", labelEn: "Budget cost", type: "number" },
        ]}
      />

      <ConfirmDialog
        open={Boolean(archiveTarget)}
        title={locale === "ar" ? "تأكيد أرشفة المشروع" : "Archive Project"}
        message={
          locale === "ar"
            ? `هل تريد أرشفة المشروع "${archiveTarget?.code ?? ""}"؟`
            : `Archive project "${archiveTarget?.code ?? ""}"?`
        }
        onCancel={() => setArchiveTarget(null)}
        onConfirm={confirmArchiveProject}
      />
    </div>
  );
}
