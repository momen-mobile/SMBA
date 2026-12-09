"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { FileCheck2, Lock, Archive } from "lucide-react";
import { useApp } from "@/components/providers/AppProviders";
import { SmbaLoader } from "@/components/ui/SmbaLoader";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { formatSAR } from "@/lib/dates";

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
  const [availableProjects, setAvailableProjects] = useState<{ id: number; code: string; nameAr: string; nameEn: string }[]>([]);
  const [unauth, setUnauth] = useState(false);
  const [loading, setLoading] = useState(true);
  const [showAdd, setShowAdd] = useState(false);
  const [archiveTarget, setArchiveTarget] = useState<ContractRow | null>(null);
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
                  ? "كل المشاريع عليها عقود نشطة — أرشف عقداً أولاً"
                  : "All projects have active contracts — archive one first"
                : locale === "ar"
                ? "اختر المشروع المرتبط"
                : "Select Project"}
            </option>
            {availableProjects.map((p) => (
              <option key={p.id} value={p.id}>{p.code} — {locale === "ar" ? p.nameAr : p.nameEn}</option>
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
              {contracts.map((c) => {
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
                    <td className="p-3 font-mono text-xs">{c.advancePct}% / {c.retentionPct}%</td>
                    <td className="p-3 text-xs">{c.durationDays} {locale === "ar" ? "يوم" : "days"}</td>
                    <td className="p-3">
                      <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 text-xs font-semibold">
                        {c.status}
                      </span>
                    </td>
                    {user && user.roleCode !== "ClientViewer" && user.roleCode !== "SiteEngineer" && (
                      <td className="p-3 text-center">
                        <button
                          onClick={() => setArchiveTarget(c)}
                          title={locale === "ar" ? "أرشفة العقد" : "Archive Contract"}
                          className="p-1.5 rounded-lg hover:bg-red-500/10 text-red-600"
                        >
                          <Archive className="h-4 w-4" />
                        </button>
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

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
