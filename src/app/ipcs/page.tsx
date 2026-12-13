"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Receipt, Plus, Printer, Banknote, AlertTriangle, Lock, Archive, FileText } from "lucide-react";
import { useApp } from "@/components/providers/AppProviders";
import { useProjectFromQuery } from "@/lib/use-project-query";
import { SmbaLoader } from "@/components/ui/SmbaLoader";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { formatSAR, formatNumber, formatPercent } from "@/lib/dates";
import { translateRole, translateStatus } from "@/lib/i18n";

interface IpcRow {
  id: number;
  ipcNo: string;
  projectId: number;
  ipcType: string;
  currentAmount: string;
  advanceDeduction: string;
  retentionDeduction: string;
  netBeforeVat: string;
  vatAmount: string;
  netPayable: string;
  paidAmount: string;
  ledgerCollected?: string;
  paidMismatch?: boolean;
  dueDate: string | null;
  status: string;
  approvalWorkflow: { status: string; currentStep: number; currentRole: string | null } | null;
  project?: { code: string; nameAr: string; nameEn: string } | null;
}

export default function IpcsPage() {
  const { locale, showToast, user } = useApp();
  const canViewApprovals = user?.roleCode === "GeneralManager" ||
    user?.permissions.some((permission) => permission === "approvals:view" || permission === "approvals:approve");
  const [ipcs, setIpcs] = useState<IpcRow[]>([]);
  const [projects, setProjects] = useState<{ id: number; code: string; nameAr: string; nameEn: string }[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loginRequired, setLoginRequired] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [query, setQuery] = useState("");
  const [projectFilter, setProjectFilter] = useProjectFromQuery();
  const [statusFilter, setStatusFilter] = useState("");
  const [showAdd, setShowAdd] = useState(false);
  const [form, setForm] = useState({
    projectId: "",
    contractId: "",
    currentAmount: "",
    ipcType: "interim",
    periodFrom: new Date().toISOString().slice(0, 8) + "01",
    periodTo: new Date().toISOString().slice(0, 10),
    notes: "",
  });
  const [contractsList, setContractsList] = useState<{ id: number; contractNo: string; projectId: number }[]>([]);
  const [formError, setFormError] = useState<string | null>(null);
  const [collectTarget, setCollectTarget] = useState<IpcRow | null>(null);
  const [collectForm, setCollectForm] = useState({ amount: "", method: "bank_transfer", referenceNo: "" });
  const [archiveTarget, setArchiveTarget] = useState<IpcRow | null>(null);
  const projectContracts = contractsList.filter((c) => String(c.projectId) === String(form.projectId));

  async function loadData() {
    setLoading(true);
    setError(null);
    setLoginRequired(false);
    try {
      const res = await fetch("/api/ipcs");
      if (res.status === 401 || res.status === 403) {
        setLoginRequired(res.status === 401);
        setError(
          locale === "ar"
            ? "صلاحية المستخلصات والتحصيل متاحة للإدارة والمالية ومديري المشاريع فقط."
            : "IPCs & Collections access is restricted to Management, Finance, and PM roles."
        );
        return;
      }
      if (!res.ok) throw new Error();
      const json = await res.json();
      setIpcs(json.data ?? []);
      const projs = json.projects ?? [];
      setProjects(projs);
      setContractsList(json.contracts ?? []);
      if (projs.length > 0 && !form.projectId) {
        setForm((f) => ({ ...f, projectId: String(projs[0].id) }));
      }
    } catch {
      setError(locale === "ar" ? "تعذر تحميل المستخلصات. حاول مرة أخرى." : "Could not load IPCs. Try again.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadData();
  }, []);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (saving) return;
    setFormError(null);
    if (!form.periodFrom || !form.periodTo) {
      setFormError(locale === "ar" ? "فترة المستخلص (من/إلى) مطلوبة" : "The IPC period (from/to) is required");
      return;
    }
    if (form.periodTo < form.periodFrom) {
      setFormError(
        locale === "ar" ? "نهاية الفترة يجب أن تكون بعد بدايتها" : "The period end must be after its start"
      );
      return;
    }
    if (!form.notes.trim()) {
      setFormError(locale === "ar" ? "وصف المستخلص مطلوب" : "The IPC description is required");
      return;
    }
    setSaving(true);
    try {
      const res = await fetch("/api/ipcs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...form,
          contractId: form.contractId ? Number(form.contractId) : undefined,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || (locale === "ar" ? "تعذر إنشاء المستخلص" : "Could not create IPC"));
      showToast(
        locale === "ar"
          ? `تم إنشاء المستخلص ${json?.data?.ipcNo ?? ""} بنجاح`
          : `IPC ${json?.data?.ipcNo ?? ""} created`
      );
      setForm((f) => ({ ...f, currentAmount: "", notes: "" }));
      setQuery("");
      setProjectFilter("");
      setStatusFilter("");
      setShowAdd(false);
      await loadData();
    } catch (err) {
      const message = err instanceof Error ? err.message : locale === "ar" ? "تعذر إنشاء المستخلص" : "Could not create IPC";
      setFormError(message);
      showToast(message, "error");
    } finally {
      setSaving(false);
    }
  }

  function openCollectModal(ipc: IpcRow) {
    const remaining = Number((Number(ipc.netPayable) - Number(ipc.paidAmount)).toFixed(2));
    if (remaining <= 0) return;
    setCollectTarget(ipc);
    setCollectForm({ amount: String(remaining), method: "bank_transfer", referenceNo: "" });
  }

  async function submitCollection(e: React.FormEvent) {
    e.preventDefault();
    if (!collectTarget) return;
    const remaining = Number((Number(collectTarget.netPayable) - Number(collectTarget.paidAmount)).toFixed(2));
    const val = Number(collectForm.amount);
    if (Number.isNaN(val) || val <= 0 || val > remaining) {
      showToast(
        locale === "ar"
          ? `المبلغ غير صالح أو أكبر من المتبقي (${formatSAR(remaining, locale)})`
          : `Invalid or exceeds remaining (${remaining})`,
        "error"
      );
      return;
    }
    const res = await fetch("/api/ipcs", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ipcId: collectTarget.id,
        collectAmount: val,
        paymentMethod: collectForm.method,
        referenceNo: collectForm.referenceNo.trim(),
      }),
    });
    const json = await res.json();
    if (res.ok) {
      showToast(locale === "ar" ? "تم تسجيل التحصيل بنجاح" : "Collection recorded");
      setCollectTarget(null);
      loadData();
    } else {
      showToast(json.error || "تعذر تسجيل التحصيل", "error");
    }
  }

  async function confirmArchiveIpc() {
    if (!archiveTarget) return;
    const res = await fetch(`/api/ipcs?id=${archiveTarget.id}`, { method: "DELETE" });
    const json = await res.json().catch(() => ({}));
    if (res.ok) {
      showToast(locale === "ar" ? "تمت أرشفة المستخلص" : "IPC archived");
      setArchiveTarget(null);
      loadData();
    } else {
      // A refused archive has to say why, otherwise the row just stays there.
      showToast(
        json.error || (locale === "ar" ? "تعذر أرشفة المستخلص" : "Could not archive the IPC"),
        "error"
      );
      setArchiveTarget(null);
    }
  }

  if (error) {
    return (
      <div className="max-w-3xl mx-auto rounded-2xl border border-border bg-card p-8 text-center space-y-4">
        <Lock className="h-10 w-10 mx-auto text-accent" />
        <h1 className="text-lg font-bold">{error}</h1>
        {loginRequired ? (
          <Link href="/login" className="inline-flex px-5 py-2 rounded-xl bg-primary text-primary-foreground text-sm font-semibold">
            {locale === "ar" ? "تسجيل الدخول" : "Sign In"}
          </Link>
        ) : <button onClick={() => void loadData()} className="inline-flex px-5 py-2 rounded-xl bg-primary text-primary-foreground text-sm font-semibold">
          {locale === "ar" ? "إعادة المحاولة" : "Try again"}
        </button>}
      </div>
    );
  }

  const statuses = [...new Set(ipcs.map((ipc) => ipc.status))];
  const visibleIpcs = ipcs.filter((ipc) => (!query.trim() || ipc.ipcNo.toLowerCase().includes(query.trim().toLowerCase())) &&
    (!projectFilter || String(ipc.projectId) === projectFilter) && (!statusFilter || ipc.status === statusFilter));

  function renderStatus(ipc: IpcRow) {
    const workflow = ipc.approvalWorkflow;
    return <>
      <span className="rounded-full bg-secondary px-2 py-0.5 text-secondary-foreground font-semibold">
        {translateStatus(ipc.status, locale)}
      </span>
      {workflow && canViewApprovals && <div className="mt-2 space-y-1">
        {workflow.status === "pending" && workflow.currentRole ? (
          <div>{locale === "ar" ? "بانتظار" : "With"} {translateRole(workflow.currentRole, locale)} ({formatNumber(workflow.currentStep, locale)})</div>
        ) : <div>{locale === "ar" ? "الاعتماد:" : "Approval:"} {translateStatus(workflow.status, locale)}</div>}
        <Link href={`/approvals?ipc=${encodeURIComponent(ipc.ipcNo)}`} className="inline-block font-semibold text-primary underline underline-offset-2">
          {locale === "ar" ? "مسار الاعتماد" : "Approval workflow"}
        </Link>
      </div>}
    </>;
  }

  function renderActions(ipc: IpcRow) {
    const archiveLabel = locale === "ar" ? "أرشفة" : "Archive";
    return <div className="inline-flex flex-wrap items-center gap-2">
      {(ipc.status === "approved" || ipc.status === "overdue") && Number(ipc.paidAmount) < Number(ipc.netPayable) && (
        <button onClick={() => openCollectModal(ipc)} className="inline-flex min-h-11 items-center gap-1 px-2.5 rounded-lg bg-secondary text-secondary-foreground hover:bg-secondary/80 font-semibold">
          <Banknote className="h-4 w-4" />{locale === "ar" ? "تحصيل" : "Collect"}
        </button>
      )}
      <a href={`/ipcs/${ipc.id}/invoice`} className="inline-flex min-h-11 items-center gap-1 px-2.5 rounded-lg border border-border hover:bg-muted font-semibold">
        <FileText className="h-4 w-4" />{locale === "ar" ? "فاتورة ضريبية" : "Tax invoice"}
      </a>
      <button onClick={() => setArchiveTarget(ipc)} title={archiveLabel} aria-label={archiveLabel} className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg hover:bg-red-500/10 text-red-600">
        <Archive className="h-4 w-4" />
      </button>
    </div>;
  }

  const totalPayable = ipcs.reduce((s, i) => s + Number(i.netPayable), 0);
  const totalCollected = ipcs.reduce((s, i) => s + Number(i.paidAmount), 0);
  const overdueCount = ipcs.filter((i) => i.status === "overdue").length;

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      <div className="no-print flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold flex items-center gap-2">
            <Receipt className="h-6 w-6 text-primary" />
            <span>{locale === "ar" ? "المستخلصات والتحصيل (IPCs)" : "IPCs & Collections"}</span>
          </h1>
          <p className="text-sm text-muted-foreground">
            {locale === "ar"
              ? "إعداد المستخلصات بخصم الدفعة المقدمة والمحجوز وضريبة القيمة المضافة ومتابعة التحصيل الفعلي"
              : "Interim & final IPCs with advance/retention deductions, 15% VAT, collections & overdue alerts"}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-border bg-card hover:bg-muted text-sm font-semibold"
          >
            <Printer className="h-4 w-4" />
            <span>{locale === "ar" ? "طباعة PDF" : "Print PDF"}</span>
          </button>
          <button
            onClick={() => setShowAdd((v) => !v)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-primary text-primary-foreground text-sm font-semibold"
          >
            <Plus className="h-4 w-4" />
            <span>{locale === "ar" ? "مستخلص جديد" : "New IPC"}</span>
          </button>
        </div>
      </div>

      {/* Print Header */}
      <div className="hidden print:flex items-center justify-between border-b border-slate-300 pb-4 mb-4">
        <div className="flex items-center gap-3">
          <img src="/brand/logo.png" alt="SMBA" className="h-12 w-12 object-contain" />
          <div>
            <div className="font-bold">شركة صهيب الحافظ وشركاه للمقاولات</div>
            <div className="text-xs">كشف المستخلصات والتحصيل</div>
          </div>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-2xl border border-border bg-card p-5">
          <div className="text-xs text-muted-foreground">{locale === "ar" ? "إجمالي صافي المستخلصات" : "Total Net Billed"}</div>
          <div className="text-2xl font-extrabold mt-1">{loading ? "…" : formatSAR(totalPayable, locale)}</div>
        </div>
        <div className="rounded-2xl border border-border bg-card p-5">
          <div className="text-xs text-muted-foreground">{locale === "ar" ? "المحصل فعلياً" : "Actual Collections"}</div>
          <div className="text-2xl font-extrabold text-emerald-600 dark:text-emerald-400 mt-1">{loading ? "…" : formatSAR(totalCollected, locale)}</div>
        </div>
        <div className="rounded-2xl border border-red-500/30 bg-red-500/10 p-5 flex items-center justify-between">
          <div>
            <div className="text-xs font-semibold text-red-700 dark:text-red-300">
              {locale === "ar" ? "مستخلصات متأخرة السداد" : "Overdue IPCs"}
            </div>
            <div className="text-2xl font-extrabold text-red-700 dark:text-red-300 mt-1">{loading ? "…" : formatNumber(overdueCount, locale)}</div>
          </div>
          <AlertTriangle className="h-6 w-6 text-red-600" />
        </div>
      </div>

      {showAdd && (
        <form onSubmit={handleCreate} className="no-print rounded-2xl border border-border bg-card p-5 grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-4 gap-3">
          <label className="grid gap-1 text-xs font-semibold">
            {locale === "ar" ? "المشروع *" : "Project *"}
            <select aria-label={locale === "ar" ? "المشروع" : "Project"} value={form.projectId} onChange={(e) => setForm({ ...form, projectId: e.target.value, contractId: "" })} className="h-10 px-3 rounded-lg border border-input bg-background text-sm font-normal">
              {projects.map((p) => (
                <option key={p.id} value={p.id}>{p.code} — {locale === "ar" ? p.nameAr : p.nameEn}</option>
              ))}
            </select>
          </label>
          {projectContracts.length > 1 && (
            <label className="grid gap-1 text-xs font-semibold">
              {locale === "ar" ? "العقد (المشروع عليه أكثر من عقد) *" : "Contract (project has more than one) *"}
              <select aria-label={locale === "ar" ? "العقد" : "Contract"} value={form.contractId} onChange={(e) => setForm({ ...form, contractId: e.target.value })} className="h-10 px-3 rounded-lg border border-input bg-background text-sm font-normal">
                <option value="">{locale === "ar" ? "الأحدث نشاطاً" : "Newest active"}</option>
                {projectContracts.map((c) => (
                  <option key={c.id} value={c.id}>{c.contractNo}</option>
                ))}
              </select>
            </label>
          )}
          <label className="grid gap-1 text-xs font-semibold">
            {locale === "ar" ? "قيمة الأعمال الحالية *" : "Current amount *"}
            <input type="number" min="0.01" step="0.01" required aria-label={locale === "ar" ? "قيمة الأعمال الحالية" : "Current Amount"} placeholder={locale === "ar" ? "قيمة الأعمال الحالية" : "Current Amount"} value={form.currentAmount} onChange={(e) => setForm({ ...form, currentAmount: e.target.value })} className="h-10 px-3 rounded-lg border border-input bg-background text-sm font-normal" />
          </label>
          <label className="grid gap-1 text-xs font-semibold">
            {locale === "ar" ? "نوع المستخلص" : "IPC type"}
            <select aria-label={locale === "ar" ? "نوع المستخلص" : "IPC type"} value={form.ipcType} onChange={(e) => setForm({ ...form, ipcType: e.target.value })} className="h-10 px-3 rounded-lg border border-input bg-background text-sm font-normal">
              <option value="interim">{locale === "ar" ? "مستخلص جاري" : "Interim IPC"}</option>
              <option value="final">{locale === "ar" ? "مستخلص ختامي" : "Final IPC"}</option>
            </select>
          </label>
          <label className="grid gap-1 text-xs font-semibold">
            {locale === "ar" ? "من تاريخ *" : "Period from *"}
            <input type="date" required value={form.periodFrom} onChange={(e) => setForm({ ...form, periodFrom: e.target.value })} className="h-10 px-3 rounded-lg border border-input bg-background text-sm font-normal" />
          </label>
          <label className="grid gap-1 text-xs font-semibold">
            {locale === "ar" ? "إلى تاريخ *" : "Period to *"}
            <input type="date" required value={form.periodTo} onChange={(e) => setForm({ ...form, periodTo: e.target.value })} className="h-10 px-3 rounded-lg border border-input bg-background text-sm font-normal" />
          </label>
          <label className="grid gap-1 text-xs font-semibold sm:col-span-2">
            {locale === "ar" ? "وصف المستخلص *" : "Description *"}
            <input required placeholder={locale === "ar" ? "وصف الأعمال المنفذة في هذه الفترة" : "Work covered in this period"} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} className="h-10 px-3 rounded-lg border border-input bg-background text-sm font-normal" />
          </label>
          <button type="submit" disabled={saving || !form.projectId} className="h-10 disabled:opacity-60 rounded-lg bg-primary text-primary-foreground text-sm font-semibold self-end">
            {saving ? (locale === "ar" ? "جاري الإنشاء…" : "Creating…") : (locale === "ar" ? "إنشاء المستخلص" : "Create IPC")}
          </button>
          {formError && (
            <div className="sm:col-span-3 lg:col-span-4 rounded-lg bg-red-500/10 border border-red-500/30 p-2 text-xs font-semibold text-red-700">
              {formError}
            </div>
          )}
        </form>
      )}

      <section aria-label={locale === "ar" ? "تصفية المستخلصات" : "Filter IPCs"} className="no-print grid gap-3 sm:grid-cols-3">
        <label className="grid gap-1 text-sm">{locale === "ar" ? "رقم المستخلص" : "IPC number"}
          <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} className="min-w-0 w-full rounded-lg border border-input bg-background px-3 h-11" placeholder="IPC-" />
        </label>
        <label className="grid gap-1 min-w-0 text-sm">{locale === "ar" ? "المشروع" : "Project"}
          <select value={projectFilter} onChange={(e) => setProjectFilter(e.target.value)} className="min-w-0 w-full rounded-lg border border-input bg-background px-3 h-11">
            <option value="">{locale === "ar" ? "كل المشاريع" : "All projects"}</option>
            {projects.map((project) => <option key={project.id} value={project.id}>{project.code} · {locale === "ar" ? project.nameAr : project.nameEn}</option>)}
          </select>
        </label>
        <label className="grid gap-1 text-sm">{locale === "ar" ? "حالة المستخلص" : "IPC status"}
          <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="min-w-0 w-full rounded-lg border border-input bg-background px-3 h-11">
            <option value="">{locale === "ar" ? "كل الحالات" : "All statuses"}</option>
            {statuses.map((status) => <option key={status} value={status}>{translateStatus(status, locale)}</option>)}
          </select>
        </label>
      </section>

      <div className="rounded-2xl border border-border bg-card overflow-x-auto">
        {loading ? (
          <SmbaLoader compact messageAr="جاري تحميل المستخلصات والتحصيل..." messageEn="Loading IPCs & collections..." />
        ) : visibleIpcs.length === 0 ? (
          <p className="p-5 text-sm text-muted-foreground">{locale === "ar" ? (ipcs.length ? "لا توجد مستخلصات مطابقة للتصفية." : "لا توجد مستخلصات بعد.") : (ipcs.length ? "No IPCs match the filters." : "No IPCs yet.")}</p>
        ) : <>
          <ul className="divide-y divide-border md:hidden print:hidden">
            {visibleIpcs.map((ipc) => (
              <li key={ipc.id} className="p-4 space-y-3" data-ipc-ref={ipc.ipcNo}>
                <div className="flex flex-wrap justify-between gap-x-3 gap-y-1">
                  <bdi className="font-mono font-bold">{ipc.ipcNo}</bdi><bdi className="text-sm">{ipc.project?.code}</bdi>
                </div>
                <dl className="grid grid-cols-2 gap-3 text-sm">
                  <div><dt className="text-muted-foreground">{locale === "ar" ? "الأعمال الحالية" : "Current"}</dt><dd>{formatSAR(ipc.currentAmount, locale)}</dd></div>
                  <div><dt className="text-muted-foreground">{locale === "ar" ? "الدفعة المقدمة (10%)" : "Advance (10%)"}</dt><dd className="text-red-600">-{formatSAR(ipc.advanceDeduction, locale)}</dd></div>
                  <div><dt className="text-muted-foreground">{locale === "ar" ? "المحجوز (10%)" : "Retention (10%)"}</dt><dd className="text-red-600">-{formatSAR(ipc.retentionDeduction, locale)}</dd></div>
                  <div><dt className="text-muted-foreground">{locale === "ar" ? "الصافي قبل الضريبة" : "Net before VAT"}</dt><dd>{formatSAR(ipc.netBeforeVat, locale)}</dd></div>
                  <div><dt className="text-muted-foreground">{locale === "ar" ? `الضريبة (${formatPercent(15, locale)})` : "VAT (15%)"}</dt><dd>{formatSAR(ipc.vatAmount, locale)}</dd></div>
                  <div><dt className="text-muted-foreground">{locale === "ar" ? "الصافي المستحق" : "Net payable"}</dt><dd className="font-bold">{formatSAR(ipc.netPayable, locale)}</dd></div>
                  <div><dt className="text-muted-foreground">{locale === "ar" ? "المحصّل" : "Collected"}</dt><dd>{formatSAR(ipc.paidAmount, locale)}</dd></div>
                </dl>
                <div className="flex flex-wrap items-start justify-between gap-2 pt-2 border-t border-border">
                  <div className="text-sm">{renderStatus(ipc)}</div>{renderActions(ipc)}
                </div>
              </li>
            ))}
          </ul>
          <table className="hidden md:table print:table w-full text-xs">
            <thead className="bg-muted/60 border-b border-border">
              <tr>
                <th className="p-3 text-start">{locale === "ar" ? "رقم المستخلص" : "IPC No."}</th>
                <th className="p-3 text-start">{locale === "ar" ? "المشروع" : "Project"}</th>
                <th className="p-3 text-end">{locale === "ar" ? "الأعمال الحالية" : "Current"}</th>
                <th className="p-3 text-end">{locale === "ar" ? "الدفعة المقدمة (10%)" : "Advance (10%)"}</th>
                <th className="p-3 text-end">{locale === "ar" ? "المحجوز (10%)" : "Retention (10%)"}</th>
                <th className="p-3 text-end">{locale === "ar" ? "الصافي قبل الضريبة" : "Net before VAT"}</th>
                <th className="p-3 text-end">{locale === "ar" ? `الضريبة ${formatPercent(15, locale)}` : "VAT 15%"}</th>
                <th className="p-3 text-end">{locale === "ar" ? "الصافي المستحق" : "Net Payable"}</th>
                <th className="p-3 text-end">{locale === "ar" ? "المحصّل" : "Collected"}</th>
                <th className="p-3 text-center">{locale === "ar" ? "الحالة" : "Status"}</th>
                <th className="p-3 text-center no-print">{locale === "ar" ? "تحصيل" : "Collect"}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {visibleIpcs.map((ipc) => (
                <tr key={ipc.id} className="hover:bg-muted/30">
                  <td className="p-3 font-mono font-semibold">{ipc.ipcNo}</td>
                  <td className="p-3">{ipc.project ? `${ipc.project.code}` : "-"}</td>
                  <td className="p-3 text-end font-mono">{formatSAR(ipc.currentAmount, locale)}</td>
                  <td className="p-3 text-end font-mono text-red-600">-{formatSAR(ipc.advanceDeduction, locale)}</td>
                  <td className="p-3 text-end font-mono text-red-600">-{formatSAR(ipc.retentionDeduction, locale)}</td>
                  <td className="p-3 text-end font-mono">{formatSAR(ipc.netBeforeVat, locale)}</td>
                  <td className="p-3 text-end font-mono">{formatSAR(ipc.vatAmount, locale)}</td>
                  <td className="p-3 text-end font-bold">{formatSAR(ipc.netPayable, locale)}</td>
                  <td className="p-3 text-end font-bold text-emerald-600">
                    {formatSAR(ipc.paidAmount, locale)}
                    {ipc.paidMismatch && (
                      <span
                        title={
                          locale === "ar"
                            ? `المحصّل المسجّل لا يطابق سجل التحصيل (السجل: ${ipc.ledgerCollected ?? "0.00"})`
                            : `Paid amount does not match the collection log (log: ${ipc.ledgerCollected ?? "0.00"})`
                        }
                        className="ms-1 inline-flex items-center rounded bg-amber-500/20 px-1 text-[10px] font-bold text-amber-700 dark:text-amber-300"
                      >
                        !
                      </span>
                    )}
                  </td>
                  <td className="p-3 text-center">{renderStatus(ipc)}</td>
                  <td className="p-3 text-center no-print">{renderActions(ipc)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </>}
      </div>

      {/* In-Page Collection Modal (T5) */}
      {collectTarget && (
        <div className="no-print fixed inset-0 z-[90] flex items-center justify-center bg-black/50 p-4">
          <form onSubmit={submitCollection} className="w-full max-w-md rounded-2xl border border-border bg-card p-6 shadow-xl space-y-4">
            <h3 className="font-bold text-base">
              {locale === "ar" ? `تسجيل تحصيل — ${collectTarget.ipcNo}` : `Record Collection — ${collectTarget.ipcNo}`}
            </h3>
            <div className="p-3 rounded-xl bg-muted/60 text-xs">
              {locale === "ar" ? "المتبقي على المستخلص: " : "Remaining Balance: "}
              <span className="font-bold">
                {formatSAR(Number(collectTarget.netPayable) - Number(collectTarget.paidAmount), locale)}
              </span>
            </div>
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-semibold mb-1">{locale === "ar" ? "مبلغ التحصيل" : "Amount"}</label>
                <input
                  type="number"
                  step="0.01"
                  required
                  value={collectForm.amount}
                  onChange={(e) => setCollectForm({ ...collectForm, amount: e.target.value })}
                  className="w-full h-10 px-3 rounded-lg border border-input bg-background text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">{locale === "ar" ? "طريقة الدفع" : "Payment Method"}</label>
                <select
                  value={collectForm.method}
                  onChange={(e) => setCollectForm({ ...collectForm, method: e.target.value })}
                  className="w-full h-10 px-3 rounded-lg border border-input bg-background text-sm"
                >
                  <option value="bank_transfer">{locale === "ar" ? "تحويل بنكي" : "Bank Transfer"}</option>
                  <option value="cheque">{locale === "ar" ? "شيك" : "Cheque"}</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">{locale === "ar" ? "رقم المرجع (اختياري)" : "Reference No."}</label>
                <input
                  value={collectForm.referenceNo}
                  onChange={(e) => setCollectForm({ ...collectForm, referenceNo: e.target.value })}
                  className="w-full h-10 px-3 rounded-lg border border-input bg-background text-sm"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setCollectTarget(null)} className="px-4 py-2 rounded-xl border border-border text-xs font-semibold">
                {locale === "ar" ? "إلغاء" : "Cancel"}
              </button>
              <button type="submit" className="px-4 py-2 rounded-xl bg-primary text-primary-foreground text-xs font-semibold">
                {locale === "ar" ? "حفظ التحصيل" : "Save Collection"}
              </button>
            </div>
          </form>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(archiveTarget)}
        title={locale === "ar" ? "تأكيد أرشفة المستخلص" : "Archive IPC"}
        message={
          locale === "ar"
            ? `هل تريد أرشفة المستخلص ${archiveTarget?.ipcNo ?? ""}؟ سيختفي من القائمة.`
            : `Archive IPC ${archiveTarget?.ipcNo ?? ""}?`
        }
        onCancel={() => setArchiveTarget(null)}
        onConfirm={confirmArchiveIpc}
      />
    </div>
  );
}
