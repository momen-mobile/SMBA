"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { FileCheck2, Lock, Archive, Pencil } from "lucide-react";
import { useApp } from "@/components/providers/AppProviders";
import { useProjectFromQuery, useIdFromQuery } from "@/lib/use-project-query";
import { SmbaLoader } from "@/components/ui/SmbaLoader";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { formatSAR, formatPercent, formatNumber } from "@/lib/dates";
import { translateStatus } from "@/lib/i18n";
import { redirectIfUnauthorized } from "@/lib/unauth";

interface ContractRow {
  id: number;
  contractNo: string;
  titleAr: string;
  titleEn: string;
  contractType: string;
  value: string;
  durationDays: number;
  startDate: string | null;
  endDate: string | null;
  advancePct: string | null;
  retentionPct: string | null;
  status: string;
  notes: string | null;
  projectId?: number | null;
  project?: { id?: number; code: string; nameAr: string; nameEn: string } | null;
  paymentSchedule?: {
    id: number;
    milestoneAr: string;
    milestoneEn: string;
    percentage: string;
    amount: string;
    dueDate: string | null;
    status: string;
  }[];
  client?: { nameAr: string; nameEn: string } | null;
}

const TYPE_LABELS: Record<string, { ar: string; en: string }> = {
  lump_sum: { ar: "مقطوعية (Lump Sum)", en: "Lump Sum" },
  unit_price: { ar: "أسعار وحدات (Unit Price)", en: "Unit Price" },
  cost_plus: { ar: "تكلفة + نسبة (Cost-Plus)", en: "Cost-Plus" },
  turnkey: { ar: "تسليم مفتاح (Turnkey)", en: "Turnkey" },
};

export default function ContractsPage() {
  const { locale, user, showToast } = useApp();
  const [contracts, setContracts] = useState<ContractRow[]>([]);
  const [clients, setClients] = useState<{ id: number; nameAr: string; nameEn: string }[]>([]);
  const [availableProjects, setAvailableProjects] = useState<
    { id: number; code: string; nameAr: string; nameEn: string; hasActiveContract?: boolean }[]
  >([]);
  const [unauth, setUnauth] = useState(false);
  const [loading, setLoading] = useState(true);
  const [showAdd, setShowAdd] = useState(false);
  const [projectFromQuery, setProjectFromQuery] = useProjectFromQuery();
  const [contractFromQuery, setContractFromQuery] = useIdFromQuery("contract");
  const [archiveTarget, setArchiveTarget] = useState<ContractRow | null>(null);
  const [editTarget, setEditTarget] = useState<ContractRow | null>(null);
  const [editForm, setEditForm] = useState({
    titleAr: "",
    titleEn: "",
    value: "",
    durationDays: "",
    advancePct: "",
    retentionPct: "",
    status: "active",
    notes: "",
  });
  const [editError, setEditError] = useState<string | null>(null);
  const [editSaving, setEditSaving] = useState(false);

  function openEdit(c: ContractRow) {
    setEditTarget(c);
    setEditError(null);
    setEditForm({
      titleAr: c.titleAr,
      titleEn: c.titleEn,
      value: String(c.value ?? ""),
      durationDays: String(c.durationDays ?? ""),
      advancePct: String(c.advancePct ?? ""),
      retentionPct: String(c.retentionPct ?? ""),
      status: c.status,
      notes: c.notes ?? "",
    });
  }

  async function saveEdit() {
    if (!editTarget) return;
    setEditSaving(true);
    setEditError(null);
    try {
      const res = await fetch("/api/contracts", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: editTarget.id,
          titleAr: editForm.titleAr,
          titleEn: editForm.titleEn,
          value: editForm.value,
          durationDays: editForm.durationDays,
          advancePct: editForm.advancePct,
          retentionPct: editForm.retentionPct,
          status: editForm.status,
          notes: editForm.notes,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setEditError(json.error ?? "تعذر الحفظ");
        return;
      }
      setEditTarget(null);
      loadContracts();
    } catch {
      setEditError("تعذر الاتصال بالخادم");
    } finally {
      setEditSaving(false);
    }
  }
  const [form, setForm] = useState({
    contractNo: "",
    titleAr: "",
    titleEn: "",
    contractType: "lump_sum",
    value: "1000000",
    durationDays: "365",
    clientId: "",
    projectId: "",
    advancePct: "10",
    retentionPct: "10",
  });

  async function loadContracts() {
    setLoading(true);
    try {
      const res = await fetch("/api/contracts");
      if (redirectIfUnauthorized(res)) return;
      if (res.status === 401 || res.status === 403) {
        setUnauth(true);
        return;
      }
      const json = await res.json();
      setContracts(json.data ?? []);
      setClients(json.clients ?? []);
      setAvailableProjects(json.availableProjects ?? []);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadContracts();
  }, []);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!form.projectId) {
      showToast(locale === "ar" ? "اختر المشروع المرتبط بالعقد" : "Select the linked project", "error");
      return;
    }
    const res = await fetch("/api/contracts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...form,
        clientId: form.clientId ? Number(form.clientId) : null,
        projectId: Number(form.projectId),
        advancePct: Number(form.advancePct),
        retentionPct: Number(form.retentionPct),
      }),
    });
    const json = await res.json();
    if (res.ok) {
      showToast(locale === "ar" ? "تم حفظ العقد بنجاح" : "Contract saved");
      setShowAdd(false);
      setForm({
        contractNo: "",
        titleAr: "",
        titleEn: "",
        contractType: "lump_sum",
        value: "1000000",
        durationDays: "365",
        clientId: "",
        projectId: "",
        advancePct: "10",
        retentionPct: "10",
      });
      loadContracts();
    } else {
      showToast(json.error || "تعذر حفظ العقد", "error");
    }
  }

  async function confirmArchiveContract() {
    if (!archiveTarget) return;
    const res = await fetch(`/api/contracts?id=${archiveTarget.id}`, { method: "DELETE" });
    if (res.ok) {
      showToast(locale === "ar" ? "تمت أرشفة العقد بنجاح" : "Contract archived");
      setArchiveTarget(null);
      loadContracts();
    } else {
      showToast(locale === "ar" ? "تعذر أرشفة العقد" : "Failed to archive contract", "error");
    }
  }

  if (unauth) {
    return (
      <div className="max-w-3xl mx-auto rounded-2xl border border-border bg-card p-8 text-center space-y-4">
        <Lock className="h-10 w-10 mx-auto text-accent" />
        <h1 className="text-lg font-bold">{locale === "ar" ? "يرجى تسجيل الدخول" : "Please Sign In"}</h1>
        <Link href="/login" className="inline-flex px-5 py-2 rounded-xl bg-primary text-primary-foreground text-sm font-semibold">
          {locale === "ar" ? "تسجيل الدخول" : "Sign In"}
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold flex items-center gap-2">
            <FileCheck2 className="h-6 w-6 text-primary" />
            <span>{locale === "ar" ? "سجل العقود" : "Contracts Registry"}</span>
          </h1>
          <p className="text-sm text-muted-foreground">
            {locale === "ar"
              ? "متابعة العقود، أنواعها، الدفعات المقدمة، المحجوزات، وجدول الدفعات"
              : "Manage contracts, types, advance recovery, retention, and payment schedules"}
          </p>
        </div>
        {user && user.roleCode !== "ClientViewer" && user.roleCode !== "SiteEngineer" && (
          <button
            onClick={() => setShowAdd((v) => !v)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-primary text-primary-foreground text-sm font-semibold self-start"
          >
            <span>{locale === "ar" ? "+ عقد جديد" : "+ New Contract"}</span>
          </button>
        )}
      </div>

      {showAdd && (
        <form onSubmit={handleCreate} className="rounded-2xl border border-border bg-card p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <input required placeholder="CNT-2026-09" value={form.contractNo} onChange={(e) => setForm({ ...form, contractNo: e.target.value })} className="h-10 px-3 rounded-lg border border-input bg-background text-sm" />
          <input required placeholder={locale === "ar" ? "عنوان العقد (عربي)" : "Title (AR)"} value={form.titleAr} onChange={(e) => setForm({ ...form, titleAr: e.target.value })} className="h-10 px-3 rounded-lg border border-input bg-background text-sm" />
          <input required dir="ltr" placeholder={locale === "ar" ? "العنوان (إنجليزي)" : "Title (EN)"} value={form.titleEn} onChange={(e) => setForm({ ...form, titleEn: e.target.value })} className="h-10 px-3 rounded-lg border border-input bg-background text-sm" />
          <select value={form.contractType} onChange={(e) => setForm({ ...form, contractType: e.target.value })} className="h-10 px-3 rounded-lg border border-input bg-background text-sm">
            {Object.entries(TYPE_LABELS).map(([k, v]) => (
              <option key={k} value={k}>{locale === "ar" ? v.ar : v.en}</option>
            ))}
          </select>
          <select value={form.clientId} onChange={(e) => setForm({ ...form, clientId: e.target.value })} className="h-10 px-3 rounded-lg border border-input bg-background text-sm">
            <option value="">{locale === "ar" ? "اختر العميل" : "Select Client"}</option>
            {clients.map((c) => (
              <option key={c.id} value={c.id}>{locale === "ar" ? c.nameAr : c.nameEn}</option>
            ))}
          </select>
          <select required value={form.projectId} onChange={(e) => setForm({ ...form, projectId: e.target.value })} className="h-10 px-3 rounded-lg border border-input bg-background text-sm">
            <option value="">
              {availableProjects.length === 0
                ? locale === "ar"
                  ? "لا توجد مشاريع نشطة — أنشئ مشروعاً أولاً"
                  : "No live projects — create one first"
                : locale === "ar"
                ? "اختر المشروع المرتبط"
                : "Select Project"}
            </option>
            {availableProjects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.code} — {locale === "ar" ? p.nameAr : p.nameEn}
                {(p as { hasActiveContract?: boolean }).hasActiveContract
                  ? locale === "ar"
                    ? " (لديه عقد نشط — سيُسجَّل كعقد إضافي)"
                    : " (has an active contract — saved as an additional one)"
                  : ""}
              </option>
            ))}
          </select>
          <input type="number" required placeholder={locale === "ar" ? "القيمة" : "Value"} value={form.value} onChange={(e) => setForm({ ...form, value: e.target.value })} className="h-10 px-3 rounded-lg border border-input bg-background text-sm" />
          <input type="number" required placeholder={locale === "ar" ? "المدة (يوم)" : "Duration (Days)"} value={form.durationDays} onChange={(e) => setForm({ ...form, durationDays: e.target.value })} className="h-10 px-3 rounded-lg border border-input bg-background text-sm" />
          <input type="number" min={0} max={50} step="0.5" required placeholder={locale === "ar" ? "نسبة الدفعة المقدمة %" : "Advance %"} value={form.advancePct} onChange={(e) => setForm({ ...form, advancePct: e.target.value })} className="h-10 px-3 rounded-lg border border-input bg-background text-sm" />
          <input type="number" min={0} max={25} step="0.5" required placeholder={locale === "ar" ? "نسبة المحجوز %" : "Retention %"} value={form.retentionPct} onChange={(e) => setForm({ ...form, retentionPct: e.target.value })} className="h-10 px-3 rounded-lg border border-input bg-background text-sm" />
          <button type="submit" className="h-10 rounded-lg bg-primary text-primary-foreground text-sm font-semibold">
            {locale === "ar" ? "حفظ العقد" : "Save Contract"}
          </button>
        </form>
      )}

      {contractFromQuery && (
        <div className="no-print flex items-center justify-between gap-2 rounded-xl bg-emerald-500/10 border border-emerald-500/30 px-3 py-2 text-xs font-semibold">
          <span>{locale === "ar" ? "معروض عقد واحد فقط (من رابط عرض السعر)" : "Showing one contract only (linked from a quotation)"}</span>
          <button onClick={() => setContractFromQuery("")} className="text-primary underline underline-offset-2">
            {locale === "ar" ? "عرض الكل" : "Show all"}
          </button>
        </div>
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
          <SmbaLoader compact messageAr="جاري تحميل العقود..." messageEn="Loading contracts..." />
        ) : (
          <table className="w-full text-sm">
            <thead className="bg-muted/60 border-b border-border text-xs">
              <tr>
                <th className="p-3 text-start">{locale === "ar" ? "رقم العقد" : "Contract No."}</th>
                <th className="p-3 text-start">{locale === "ar" ? "العنوان" : "Title"}</th>
                <th className="p-3 text-start">{locale === "ar" ? "النوع" : "Type"}</th>
                <th className="p-3 text-start">{locale === "ar" ? "القيمة" : "Value"}</th>
                <th className="p-3 text-start">{locale === "ar" ? "الدفعة / المحجوز" : "Adv / Ret"}</th>
                <th className="p-3 text-start">{locale === "ar" ? "المدة" : "Duration"}</th>
                <th className="p-3 text-start">{locale === "ar" ? "الحالة" : "Status"}</th>
                {user && user.roleCode !== "ClientViewer" && user.roleCode !== "SiteEngineer" && (
                  <th className="p-3 text-center">{locale === "ar" ? "إجراء" : "Action"}</th>
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {contracts.filter((c) => (!projectFromQuery || String(c.projectId ?? c.project?.id) === projectFromQuery) && (!contractFromQuery || String(c.id) === contractFromQuery)).map((c) => {
                const tp = TYPE_LABELS[c.contractType] ?? TYPE_LABELS.lump_sum;
                return (
                  <tr key={c.id} className="hover:bg-muted/30">
                    <td className="p-3 font-mono text-xs">{c.contractNo}</td>
                    <td className="p-3 font-semibold">
                      <div>{locale === "ar" ? c.titleAr : c.titleEn}</div>
                      {c.client && (
                        <div className="text-xs text-muted-foreground font-normal">
                          {locale === "ar" ? c.client.nameAr : c.client.nameEn}
                        </div>
                      )}
                    </td>
                    <td className="p-3 text-xs">{locale === "ar" ? tp.ar : tp.en}</td>
                    <td className="p-3 font-bold">{formatSAR(c.value, locale)}</td>
                    <td className="p-3 font-mono text-xs">{formatPercent(c.advancePct, locale)} / {formatPercent(c.retentionPct, locale)}</td>
                    <td className="p-3 text-xs">{formatNumber(c.durationDays, locale)} {locale === "ar" ? "يوم" : "days"}</td>
                    <td className="p-3">
                      <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 text-xs font-semibold">
                        {translateStatus(c.status, locale)}
                      </span>
                    </td>
                    {user && user.roleCode !== "ClientViewer" && user.roleCode !== "SiteEngineer" && (
                      <td className="p-3 text-center">
                        <div className="inline-flex items-center gap-1">
                          <button
                            onClick={() => openEdit(c)}
                            title={locale === "ar" ? "تعديل العقد" : "Edit Contract"}
                            className="inline-flex min-h-9 items-center gap-1 rounded-lg border border-border px-2 text-xs font-semibold hover:bg-muted"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                            {locale === "ar" ? "تعديل" : "Edit"}
                          </button>
                          <button
                            onClick={() => setArchiveTarget(c)}
                            title={locale === "ar" ? "أرشفة العقد" : "Archive Contract"}
                            className="p-1.5 rounded-lg hover:bg-red-500/10 text-red-600"
                          >
                            <Archive className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      {editTarget && (
        <div className="fixed inset-0 z-[90] flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-lg rounded-2xl border border-border bg-card p-5 space-y-3">
            <div className="text-sm font-bold">
              {locale === "ar" ? `تعديل العقد ${editTarget.contractNo}` : `Edit ${editTarget.contractNo}`}
            </div>
            <div className="grid grid-cols-2 gap-3">
              <label className="block text-xs font-semibold">
                {locale === "ar" ? "العنوان (عربي)" : "Title (Arabic)"}
                <input value={editForm.titleAr} onChange={(e) => setEditForm({ ...editForm, titleAr: e.target.value })} className="mt-1 w-full rounded-lg border border-input bg-background p-2 text-sm" />
              </label>
              <label className="block text-xs font-semibold">
                {locale === "ar" ? "العنوان (إنجليزي)" : "Title (English)"}
                <input value={editForm.titleEn} onChange={(e) => setEditForm({ ...editForm, titleEn: e.target.value })} className="mt-1 w-full rounded-lg border border-input bg-background p-2 text-sm" />
              </label>
              <label className="block text-xs font-semibold">
                {locale === "ar" ? "قيمة العقد" : "Contract value"}
                <input type="number" value={editForm.value} onChange={(e) => setEditForm({ ...editForm, value: e.target.value })} className="mt-1 w-full rounded-lg border border-input bg-background p-2 text-sm" />
              </label>
              <label className="block text-xs font-semibold">
                {locale === "ar" ? "المدة (يوم)" : "Duration (days)"}
                <input type="number" value={editForm.durationDays} onChange={(e) => setEditForm({ ...editForm, durationDays: e.target.value })} className="mt-1 w-full rounded-lg border border-input bg-background p-2 text-sm" />
              </label>
              <label className="block text-xs font-semibold">
                {locale === "ar" ? "الدفعة المقدمة %" : "Advance %"}
                <input type="number" value={editForm.advancePct} onChange={(e) => setEditForm({ ...editForm, advancePct: e.target.value })} className="mt-1 w-full rounded-lg border border-input bg-background p-2 text-sm" />
              </label>
              <label className="block text-xs font-semibold">
                {locale === "ar" ? "المحجوز %" : "Retention %"}
                <input type="number" value={editForm.retentionPct} onChange={(e) => setEditForm({ ...editForm, retentionPct: e.target.value })} className="mt-1 w-full rounded-lg border border-input bg-background p-2 text-sm" />
              </label>
            </div>
            <div className="rounded-xl border border-border">
              <div className="border-b border-border bg-muted/50 px-3 py-2 text-xs font-bold">
                {locale === "ar" ? "جدول الدفعات" : "Payment schedule"}
              </div>
              {editTarget.paymentSchedule && editTarget.paymentSchedule.length > 0 ? (
                <table className="w-full text-[11px]">
                  <thead>
                    <tr className="text-muted-foreground">
                      <th className="p-2 text-start">{locale === "ar" ? "المرحلة" : "Milestone"}</th>
                      <th className="p-2 text-end">{locale === "ar" ? "النسبة %" : "Percent"}</th>
                      <th className="p-2 text-end">{locale === "ar" ? "المبلغ" : "Amount"}</th>
                      <th className="p-2 text-start">{locale === "ar" ? "الاستحقاق" : "Due"}</th>
                      <th className="p-2 text-start">{locale === "ar" ? "الحالة" : "Status"}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {editTarget.paymentSchedule.map((m) => (
                      <tr key={m.id}>
                        <td className="p-2">{locale === "ar" ? m.milestoneAr : m.milestoneEn}</td>
                        <td className="p-2 text-end font-mono">{Number(m.percentage).toFixed(2)}</td>
                        <td className="p-2 text-end font-mono">{formatSAR(m.amount, locale)}</td>
                        <td className="p-2 font-mono">{m.dueDate ?? "-"}</td>
                        <td className="p-2">{m.status}</td>
                      </tr>
                    ))}
                    <tr className="bg-muted/40 font-bold">
                      <td className="p-2">{locale === "ar" ? "الإجمالي" : "Total"}</td>
                      <td className="p-2 text-end font-mono">
                        {editTarget.paymentSchedule.reduce((sum, m) => sum + Number(m.percentage), 0).toFixed(2)}
                      </td>
                      <td className="p-2 text-end font-mono">
                        {formatSAR(
                          editTarget.paymentSchedule.reduce((sum, m) => sum + Number(m.amount), 0).toFixed(2),
                          locale
                        )}
                      </td>
                      <td className="p-2" colSpan={2} />
                    </tr>
                  </tbody>
                </table>
              ) : (
                <div className="p-3 text-[11px] text-muted-foreground">
                  {locale === "ar"
                    ? "لا يوجد جدول دفعات مسجّل لهذا العقد."
                    : "No payment schedule recorded for this contract."}
                </div>
              )}
            </div>

            <p className="text-[11px] text-amber-700">
              {locale === "ar"
                ? "تغيير القيمة أو النسب يمس مستخلصات قادمة. المستخلصات المعتمدة سابقاً لا تتغير."
                : "Changing value or percentages affects future IPCs. Already approved IPCs do not change."}
            </p>
            <label className="block text-xs font-semibold">
              {locale === "ar" ? "الحالة" : "Status"}
              <select value={editForm.status} onChange={(e) => setEditForm({ ...editForm, status: e.target.value })} className="mt-1 w-full rounded-lg border border-input bg-background p-2 text-sm">
                <option value="draft">draft</option>
                <option value="active">active</option>
                <option value="suspended">suspended</option>
                <option value="finished">finished</option>
                <option value="closed">closed</option>
              </select>
            </label>
            {editError && <div className="rounded-lg bg-red-500/10 p-2 text-xs text-red-700">{editError}</div>}
            <div className="flex justify-end gap-2 pt-1">
              <button onClick={() => setEditTarget(null)} className="rounded-lg border border-border px-3 py-2 text-xs font-semibold">
                {locale === "ar" ? "إلغاء" : "Cancel"}
              </button>
              <button onClick={saveEdit} disabled={editSaving} className="rounded-lg bg-primary px-3 py-2 text-xs font-semibold text-primary-foreground disabled:opacity-60">
                {editSaving ? (locale === "ar" ? "جارٍ الحفظ…" : "Saving…") : locale === "ar" ? "حفظ" : "Save"}
              </button>
            </div>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(archiveTarget)}
        title={locale === "ar" ? "تأكيد أرشفة العقد" : "Archive Contract"}
        message={
          locale === "ar"
            ? `هل تريد أرشفة العقد "${archiveTarget?.contractNo ?? ""}"؟`
            : `Archive contract "${archiveTarget?.contractNo ?? ""}"?`
        }
        onCancel={() => setArchiveTarget(null)}
        onConfirm={confirmArchiveContract}
      />
    </div>
  );
}
