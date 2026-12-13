"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Receipt, Plus, Printer, Banknote, AlertTriangle, Lock, Archive } from "lucide-react";
import { useApp } from "@/components/providers/AppProviders";
import { SmbaLoader } from "@/components/ui/SmbaLoader";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { formatSAR, formatNumber, formatPercent } from "@/lib/dates";
import { translateStatus } from "@/lib/i18n";

interface IpcRow {
  id: number;
  ipcNo: string;
  projectId: number;
  ipcType: string;
  currentAmount: string;
  advanceDeduction: string;
  retentionDeduction: string;
  vatAmount: string;
  netPayable: string;
  paidAmount: string;
  dueDate: string | null;
  status: string;
  hasApprovalWorkflow: boolean;
  project?: { code: string; nameAr: string; nameEn: string } | null;
}

export default function IpcsPage() {
  const { locale, showToast, user } = useApp();
  const canViewApprovals = user?.roleCode === "GeneralManager" ||
    user?.permissions.some((permission) => permission === "approvals:view" || permission === "approvals:approve");
  const [ipcs, setIpcs] = useState<IpcRow[]>([]);
  const [projects, setProjects] = useState<{ id: number; code: string; nameAr: string; nameEn: string }[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [showAdd, setShowAdd] = useState(false);
  const [form, setForm] = useState({ projectId: "", currentAmount: "500000", ipcType: "interim" });
  const [collectTarget, setCollectTarget] = useState<IpcRow | null>(null);
  const [collectForm, setCollectForm] = useState({ amount: "", method: "bank_transfer", referenceNo: "" });
  const [archiveTarget, setArchiveTarget] = useState<IpcRow | null>(null);

  async function loadData() {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/ipcs");
      if (res.status === 401 || res.status === 403) {
        setError(
          locale === "ar"
            ? "صلاحية المستخلصات والتحصيل متاحة للإدارة والمالية ومديري المشاريع فقط."
            : "IPCs & Collections access is restricted to Management, Finance, and PM roles."
        );
        return;
      }
      const json = await res.json();
      setIpcs(json.data ?? []);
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
    const res = await fetch("/api/ipcs", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form),
    });
    const json = await res.json();
    if (res.ok) {
      showToast(locale === "ar" ? "تم إنشاء المستخلص بنجاح" : "IPC created successfully");
      setShowAdd(false);
      loadData();
    } else {
      showToast(json.error || "تعذر إنشاء المستخلص", "error");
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
    if (res.ok) {
      showToast(locale === "ar" ? "تمت أرشفة المستخلص" : "IPC archived");
      setArchiveTarget(null);
      loadData();
    }
  }

  if (error) {
    return (
      <div className="max-w-3xl mx-auto rounded-2xl border border-border bg-card p-8 text-center space-y-4">
        <Lock className="h-10 w-10 mx-auto text-accent" />
        <h1 className="text-lg font-bold">{error}</h1>
        <Link href="/login" className="inline-flex px-5 py-2 rounded-xl bg-primary text-primary-foreground text-sm font-semibold">
          {locale === "ar" ? "تسجيل الدخول" : "Sign In"}
        </Link>
      </div>
    );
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
              ? "إعداد المستخلصات بخصم الدفعة المقدمة والمحجوز وضريبة 15% ومتابعة التحصيل الفعلي"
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
          <div className="text-2xl font-extrabold mt-1">{formatSAR(totalPayable, locale)}</div>
        </div>
        <div className="rounded-2xl border border-border bg-card p-5">
          <div className="text-xs text-muted-foreground">{locale === "ar" ? "المحصل فعلياً" : "Actual Collections"}</div>
          <div className="text-2xl font-extrabold text-emerald-600 dark:text-emerald-400 mt-1">{formatSAR(totalCollected, locale)}</div>
        </div>
        <div className="rounded-2xl border border-red-500/30 bg-red-500/10 p-5 flex items-center justify-between">
          <div>
            <div className="text-xs font-semibold text-red-700 dark:text-red-300">
              {locale === "ar" ? "مستخلصات متأخرة السداد" : "Overdue IPCs"}
            </div>
            <div className="text-2xl font-extrabold text-red-700 dark:text-red-300 mt-1">{formatNumber(overdueCount, locale)}</div>
          </div>
          <AlertTriangle className="h-6 w-6 text-red-600" />
        </div>
      </div>

      {showAdd && (
        <form onSubmit={handleCreate} className="no-print rounded-2xl border border-border bg-card p-5 grid grid-cols-1 sm:grid-cols-4 gap-3">
          <select value={form.projectId} onChange={(e) => setForm({ ...form, projectId: e.target.value })} className="h-10 px-3 rounded-lg border border-input bg-background text-sm">
            {projects.map((p) => (
              <option key={p.id} value={p.id}>{p.code} — {locale === "ar" ? p.nameAr : p.nameEn}</option>
            ))}
          </select>
          <input type="number" required placeholder={locale === "ar" ? "قيمة الأعمال الحالية" : "Current Amount"} value={form.currentAmount} onChange={(e) => setForm({ ...form, currentAmount: e.target.value })} className="h-10 px-3 rounded-lg border border-input bg-background text-sm" />
          <select value={form.ipcType} onChange={(e) => setForm({ ...form, ipcType: e.target.value })} className="h-10 px-3 rounded-lg border border-input bg-background text-sm">
            <option value="interim">{locale === "ar" ? "مستخلص جاري" : "Interim IPC"}</option>
            <option value="final">{locale === "ar" ? "مستخلص ختامي" : "Final IPC"}</option>
          </select>
          <button type="submit" className="h-10 rounded-lg bg-primary text-primary-foreground text-sm font-semibold">
            {locale === "ar" ? "إنشاء المستخلص" : "Create IPC"}
          </button>
        </form>
      )}

      <div className="rounded-2xl border border-border bg-card overflow-x-auto">
        {loading ? (
          <SmbaLoader compact messageAr="جاري تحميل المستخلصات والتحصيل..." messageEn="Loading IPCs & collections..." />
        ) : (
          <table className="w-full text-xs">
            <thead className="bg-muted/60 border-b border-border">
              <tr>
                <th className="p-3 text-start">{locale === "ar" ? "رقم المستخلص" : "IPC No."}</th>
                <th className="p-3 text-start">{locale === "ar" ? "المشروع" : "Project"}</th>
                <th className="p-3 text-end">{locale === "ar" ? "الأعمال الحالية" : "Current"}</th>
                <th className="p-3 text-end">{locale === "ar" ? `الضريبة ${formatPercent(15, locale)}` : "VAT 15%"}</th>
                <th className="p-3 text-end">{locale === "ar" ? "الصافي المستحق" : "Net Payable"}</th>
                <th className="p-3 text-end">{locale === "ar" ? "المحصّل" : "Collected"}</th>
                <th className="p-3 text-center">{locale === "ar" ? "الحالة" : "Status"}</th>
                <th className="p-3 text-center no-print">{locale === "ar" ? "تحصيل" : "Collect"}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {ipcs.map((ipc) => (
                <tr key={ipc.id} className="hover:bg-muted/30">
                  <td className="p-3 font-mono font-semibold">{ipc.ipcNo}</td>
                  <td className="p-3">{ipc.project ? `${ipc.project.code}` : "-"}</td>
                  <td className="p-3 text-end font-mono">{formatSAR(ipc.currentAmount, locale)}</td>
                  <td className="p-3 text-end font-mono">{formatSAR(ipc.vatAmount, locale)}</td>
                  <td className="p-3 text-end font-bold">{formatSAR(ipc.netPayable, locale)}</td>
                  <td className="p-3 text-end font-bold text-emerald-600">{formatSAR(ipc.paidAmount, locale)}</td>
                  <td className="p-3 text-center">
                    <span className={`px-2 py-0.5 rounded-full font-semibold ${
                      ipc.status === "paid"
                        ? "bg-emerald-500/15 text-emerald-700"
                        : ipc.status === "overdue"
                        ? "bg-red-500/15 text-red-700"
                        : "bg-amber-500/15 text-amber-700"
                    }`}>
                      {translateStatus(ipc.status, locale)}
                    </span>
                    {ipc.hasApprovalWorkflow && canViewApprovals && (
                      <Link href={`/approvals?ipc=${encodeURIComponent(ipc.ipcNo)}`} className="mt-1 block whitespace-nowrap font-semibold text-primary underline underline-offset-2">
                        {locale === "ar" ? "مسار الاعتماد" : "Approval workflow"}
                      </Link>
                    )}
                  </td>
                  <td className="p-3 text-center no-print">
                    <div className="inline-flex items-center gap-1.5">
                      {(ipc.status === "approved" || ipc.status === "overdue") &&
                        Number(ipc.paidAmount) < Number(ipc.netPayable) && (
                        <button
                          onClick={() => openCollectModal(ipc)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-secondary text-secondary-foreground hover:bg-secondary/80 font-semibold"
                        >
                          <Banknote className="h-3.5 w-3.5" />
                          <span>{locale === "ar" ? "تحصيل" : "Collect"}</span>
                        </button>
                      )}
                      <button
                        onClick={() => setArchiveTarget(ipc)}
                        title={locale === "ar" ? "أرشفة" : "Archive"}
                        className="p-1 rounded-lg hover:bg-red-500/10 text-red-600"
                      >
                        <Archive className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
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
