"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { GitPullRequest, Plus, Lock, Ban } from "lucide-react";
import { useApp } from "@/components/providers/AppProviders";
import { useProjectFromQuery } from "@/lib/use-project-query";
import { SmbaLoader } from "@/components/ui/SmbaLoader";
import { formatSAR, formatNumber } from "@/lib/dates";
import { translateStatus } from "@/lib/i18n";

interface ChangeOrderRow {
  id: number;
  coNo: string;
  titleAr: string;
  titleEn: string;
  amount: string;
  timeExtensionDays: number;
  status: string;
  project?: { id?: number; code: string; nameAr: string } | null;
}

export default function ChangeOrdersPage() {
  const { locale, showToast } = useApp();
  const [items, setItems] = useState<ChangeOrderRow[]>([]);
  const [projects, setProjects] = useState<{ id: number; code: string; nameAr: string }[]>([]);
  const [unauth, setUnauth] = useState(false);
  const [loading, setLoading] = useState(true);
  const [showAdd, setShowAdd] = useState(false);
  const [form, setForm] = useState({ projectId: "", titleAr: "", titleEn: "", amount: "0", timeExtensionDays: "0" });
  const [formError, setFormError] = useState<string | null>(null);
  const [projectFromQuery, setProjectFromQuery] = useProjectFromQuery();
  const [cancelTarget, setCancelTarget] = useState<ChangeOrderRow | null>(null);
  const [cancelReason, setCancelReason] = useState("");
  const [cancelling, setCancelling] = useState(false);

  async function confirmCancel() {
    if (!cancelTarget) return;
    if (!cancelReason.trim()) {
      showToast(locale === "ar" ? "سبب الإلغاء مطلوب" : "A cancellation reason is required", "error");
      return;
    }
    setCancelling(true);
    try {
      const res = await fetch("/api/change-orders", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: cancelTarget.id, status: "cancelled", reasonAr: cancelReason.trim() }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        showToast(json?.error ?? (locale === "ar" ? "تعذر الإلغاء" : "Cancellation failed"), "error");
        return;
      }
      showToast(locale === "ar" ? "تم إلغاء أمر التغيير" : "Change order cancelled");
      setCancelTarget(null);
      setCancelReason("");
      loadData();
    } finally {
      setCancelling(false);
    }
  }

  async function loadData() {
    setLoading(true);
    try {
      const res = await fetch("/api/change-orders");
      if (res.status === 401) {
        setUnauth(true);
        return;
      }
      const json = await res.json();
      setItems(json.data ?? []);
      const projs = json.projects ?? [];
      setProjects(projs);
      if (projs.length > 0 && !form.projectId) {
        setForm((f) => ({ ...f, projectId: String(projs[0].id) }));
      }
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadData();
  }, []);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);
    if (!form.titleAr.trim()) {
      setFormError(locale === "ar" ? "وصف أمر التغيير بالعربية مطلوب" : "The Arabic description is required");
      return;
    }
    if (!form.titleEn.trim()) {
      setFormError(locale === "ar" ? "وصف أمر التغيير بالإنجليزية مطلوب" : "The English description is required");
      return;
    }
    if (form.amount === "" || Number.isNaN(Number(form.amount))) {
      setFormError(locale === "ar" ? "قيمة أمر التغيير مطلوبة" : "The change order amount is required");
      return;
    }
    const res = await fetch("/api/change-orders", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...form, timeExtensionDays: Number(form.timeExtensionDays || 0) }),
    });
    const json = await res.json().catch(() => ({}));
    if (res.ok) {
      showToast(
        locale === "ar"
          ? `تم إنشاء أمر التغيير ${json?.data?.coNo ?? ""} بنجاح`
          : `Change order ${json?.data?.coNo ?? ""} created`
      );
      setShowAdd(false);
      setForm((f) => ({ ...f, titleAr: "", titleEn: "", amount: "0", timeExtensionDays: "0" }));
      loadData();
    } else {
      setFormError(json.error || (locale === "ar" ? "تعذر حفظ أمر التغيير" : "Could not save the change order"));
    }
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

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-extrabold flex items-center gap-2">
            <GitPullRequest className="h-6 w-6 text-primary" />
            <span>{locale === "ar" ? "أوامر التغيير والمطالبات" : "Change Orders & Claims"}</span>
          </h1>
          <p className="text-sm text-muted-foreground">
            {locale === "ar" ? "إدارة أوامر التغيير المالية ومطالبات التمديد الزمني (EOT)" : "Manage scope variations, financial exposure & time extension claims"}
          </p>
        </div>
        <button onClick={() => setShowAdd((v) => !v)} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-primary text-primary-foreground text-sm font-semibold">
          <Plus className="h-4 w-4" />
          <span>{locale === "ar" ? "أمر تغيير جديد" : "New Change Order"}</span>
        </button>
      </div>

      {showAdd && (
        <form onSubmit={handleCreate} className="rounded-2xl border border-border bg-card p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <select value={form.projectId} onChange={(e) => setForm({ ...form, projectId: e.target.value })} className="h-10 px-3 rounded-lg border border-input bg-background text-sm">
            {projects.map((p) => (
              <option key={p.id} value={p.id}>{p.code}</option>
            ))}
          </select>
          <input required placeholder={locale === "ar" ? "الوصف (عربي)" : "Title (AR)"} value={form.titleAr} onChange={(e) => setForm({ ...form, titleAr: e.target.value })} className="h-10 px-3 rounded-lg border border-input bg-background text-sm" />
          <input required dir="ltr" placeholder={locale === "ar" ? "الوصف (إنجليزي)" : "Title (EN)"} value={form.titleEn} onChange={(e) => setForm({ ...form, titleEn: e.target.value })} className="h-10 px-3 rounded-lg border border-input bg-background text-sm" />
          <input type="number" placeholder={locale === "ar" ? "القيمة" : "Amount"} value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} className="h-10 px-3 rounded-lg border border-input bg-background text-sm" />
          <label className="block text-xs font-semibold">
            {locale === "ar" ? "أيام التمديد (EOT)" : "Extension days (EOT)"}
            <input
              type="number"
              min={0}
              value={form.timeExtensionDays}
              onChange={(e) => setForm({ ...form, timeExtensionDays: e.target.value })}
              className="mt-1 w-full h-10 px-3 rounded-lg border border-input bg-background text-sm"
            />
          </label>
          <button type="submit" className="h-10 rounded-lg bg-primary text-primary-foreground text-sm font-semibold">
            {locale === "ar" ? "حفظ" : "Save"}
          </button>
          {formError && (
            <div className="sm:col-span-2 lg:col-span-5 rounded-lg bg-red-500/10 border border-red-500/30 p-2 text-xs font-semibold text-red-700">
              {formError}
            </div>
          )}
        </form>
      )}

      {projectFromQuery && (
        <div className="no-print flex items-center justify-between gap-2 rounded-xl bg-secondary/60 border border-border px-3 py-2 text-xs font-semibold">
          <span>{locale === "ar" ? "معروض لمشروع واحد فقط" : "Showing one project only"}</span>
          <button onClick={() => setProjectFromQuery("")} className="text-primary underline underline-offset-2">
            {locale === "ar" ? "عرض الكل" : "Show all"}
          </button>
        </div>
      )}

      <div className="rounded-2xl border border-border bg-card overflow-x-auto">
        {loading ? (
          <SmbaLoader compact messageAr="جاري تحميل أوامر التغيير..." messageEn="Loading change orders..." />
        ) : (
          <table className="w-full text-sm">
          <thead className="bg-muted/60 border-b border-border text-xs">
            <tr>
              <th className="p-3 text-start">{locale === "ar" ? "رقم الأمر" : "CO No."}</th>
              <th className="p-3 text-start">{locale === "ar" ? "المشروع" : "Project"}</th>
              <th className="p-3 text-start">{locale === "ar" ? "الوصف" : "Description"}</th>
              <th className="p-3 text-end">{locale === "ar" ? "القيمة" : "Amount"}</th>
              <th className="p-3 text-center">{locale === "ar" ? "التمديد (يوم)" : "EOT (Days)"}</th>
              <th className="p-3 text-center">{locale === "ar" ? "الحالة" : "Status"}</th>
              <th className="p-3 text-center">{locale === "ar" ? "إجراء" : "Action"}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {items.filter((c) => !projectFromQuery || String(c.project?.id) === projectFromQuery).map((c) => (
              <tr key={c.id}>
                <td className="p-3 font-mono text-xs">{c.coNo}</td>
                <td className="p-3 font-mono text-xs">{c.project?.code ?? "-"}</td>
                <td className="p-3 font-semibold">{locale === "ar" ? c.titleAr : c.titleEn}</td>
                <td className="p-3 text-end font-bold">{formatSAR(c.amount, locale)}</td>
                <td className="p-3 text-center font-mono">{formatNumber(c.timeExtensionDays, locale)}</td>
                <td className="p-3 text-center">
                  <span className={`px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                    c.status === "approved" ? "bg-emerald-500/15 text-emerald-700" : "bg-amber-500/15 text-amber-700"
                  }`}>
                    {translateStatus(c.status, locale)}
                  </span>
                </td>
                <td className="p-3 text-center">
                  {c.status !== "approved" && c.status !== "cancelled" ? (
                    <button
                      onClick={() => {
                        setCancelTarget(c);
                        setCancelReason("");
                      }}
                      className="inline-flex min-h-9 items-center gap-1 rounded-lg border border-border px-2 text-xs font-semibold text-red-700 hover:bg-red-500/10"
                    >
                      <Ban className="h-3.5 w-3.5" />
                      {locale === "ar" ? "إلغاء" : "Cancel"}
                    </button>
                  ) : (
                    <span className="text-xs text-muted-foreground">—</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        )}
      </div>

      {cancelTarget && (
        <div className="fixed inset-0 z-[90] flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-lg rounded-2xl border border-border bg-card p-5 space-y-3">
            <div className="text-sm font-bold">
              {locale === "ar"
                ? `إلغاء أمر التغيير ${cancelTarget.coNo}`
                : `Cancel change order ${cancelTarget.coNo}`}
            </div>
            <p className="text-xs text-muted-foreground">
              {locale === "ar"
                ? "الإلغاء لا يحذف السجل: يبقى أمر التغيير في السجل مع سبب الإلغاء، وتُلغى أي موافقات معلّقة عليه."
                : "Cancelling keeps the record and its history, stores the reason, and clears any pending approvals."}
            </p>
            <label className="block text-xs font-semibold">
              {locale === "ar" ? "سبب الإلغاء" : "Cancellation reason"}
              <textarea
                value={cancelReason}
                onChange={(e) => setCancelReason(e.target.value)}
                rows={3}
                className="mt-1 w-full rounded-lg border border-input bg-background p-2 text-sm"
              />
            </label>
            <div className="flex justify-end gap-2 pt-1">
              <button
                onClick={() => setCancelTarget(null)}
                className="rounded-lg border border-border px-3 py-2 text-xs font-semibold"
              >
                {locale === "ar" ? "رجوع" : "Back"}
              </button>
              <button
                onClick={confirmCancel}
                disabled={cancelling}
                className="rounded-lg bg-red-600 px-3 py-2 text-xs font-semibold text-white disabled:opacity-60"
              >
                {cancelling
                  ? locale === "ar"
                    ? "جارٍ الإلغاء…"
                    : "Cancelling…"
                  : locale === "ar"
                  ? "تأكيد الإلغاء"
                  : "Confirm cancel"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
