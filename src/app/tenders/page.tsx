"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Briefcase, Plus, Lock, RotateCcw } from "lucide-react";
import { useApp } from "@/components/providers/AppProviders";
import { SmbaLoader } from "@/components/ui/SmbaLoader";
import { formatSAR } from "@/lib/dates";

interface TenderRow {
  id: number;
  tenderNo: string;
  titleAr: string;
  titleEn: string;
  sector: string;
  region: string | null;
  submissionDeadline: string | null;
  estimatedValue: string | null;
  status: string;
  client?: { id: number; nameAr: string; nameEn: string } | null;
}

const STATUS_LABELS: Record<string, { ar: string; en: string; cls: string }> = {
  under_study: { ar: "قيد الدراسة", en: "Under Study", cls: "bg-blue-500/15 text-blue-700 dark:text-blue-300" },
  submitted: { ar: "مقدّمة", en: "Submitted", cls: "bg-amber-500/15 text-amber-700 dark:text-amber-300" },
  won: { ar: "تم الترسية (فوز)", en: "Won", cls: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300" },
  lost: { ar: "خسارة", en: "Lost", cls: "bg-red-500/15 text-red-700 dark:text-red-300" },
  cancelled: { ar: "ملغاة", en: "Cancelled", cls: "bg-muted text-muted-foreground" },
};

export default function TendersPage() {
  const { locale, user } = useApp();
  const [tenders, setTenders] = useState<TenderRow[]>([]);
  const [clients, setClients] = useState<{ id: number; nameAr: string; nameEn: string }[]>([]);
  const [filter, setFilter] = useState("all");
  const [unauth, setUnauth] = useState(false);
  const [loading, setLoading] = useState(true);
  const [showAdd, setShowAdd] = useState(false);
  const [showArchived, setShowArchived] = useState(false);
  const [form, setForm] = useState({
    tenderNo: "",
    titleAr: "",
    titleEn: "",
    clientId: "",
    region: "الرياض",
    submissionDeadline: "",
    estimatedValue: "0",
  });

  async function loadData() {
    setLoading(true);
    try {
      const res = await fetch(`/api/tenders${showArchived ? "?archived=1" : ""}`);
      if (res.status === 401) {
        setUnauth(true);
        return;
      }
      const json = await res.json();
      setTenders(json.data ?? []);
      setClients(json.clients ?? []);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showArchived]);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/tenders", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...form,
        clientId: form.clientId ? Number(form.clientId) : null,
      }),
    });
    if (res.ok) {
      setShowAdd(false);
      setForm({ tenderNo: "", titleAr: "", titleEn: "", clientId: "", region: "الرياض", submissionDeadline: "", estimatedValue: "0" });
      loadData();
    }
  }

  async function updateStatus(id: number, status: string) {
    if (
      status === "cancelled" &&
      !window.confirm(
        locale === "ar"
          ? "إلغاء المناقصة يوقف متابعتها ويُبقي سجلها. هل تريد المتابعة؟"
          : "Cancelling a tender keeps its record but stops it. Continue?"
      )
    ) {
      loadData();
      return;
    }
    await fetch("/api/tenders", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, status }),
    });
    loadData();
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

  const filtered = tenders.filter((t) => filter === "all" || t.status === filter);
  const canEdit = user && user.roleCode !== "ClientViewer" && user.roleCode !== "SiteEngineer";

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold flex items-center gap-2">
            <Briefcase className="h-6 w-6 text-primary" />
            <span>{locale === "ar" ? "إدارة المناقصات" : "Tender Pipeline"}</span>
          </h1>
          <p className="text-sm text-muted-foreground">
            {locale === "ar" ? "متابعة الفرص والمناقصات من الدراسة حتى الترسية" : "Track opportunities from study through award"}
          </p>
        </div>

        {canEdit && (
          <button
            onClick={() => setShowAdd((v) => !v)}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-primary text-primary-foreground text-sm font-semibold"
          >
            <Plus className="h-4 w-4" />
            <span>{locale === "ar" ? "مناقصة جديدة" : "New Tender"}</span>
          </button>
        )}
      </div>

      {showAdd && (
        <form onSubmit={handleCreate} className="rounded-2xl border border-border bg-card p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <input required placeholder="TND-2026-07" value={form.tenderNo} onChange={(e) => setForm({ ...form, tenderNo: e.target.value })} className="h-10 px-3 rounded-lg border border-input bg-background text-sm" />
          <input required placeholder={locale === "ar" ? "عنوان المناقصة (عربي)" : "Title (AR)"} value={form.titleAr} onChange={(e) => setForm({ ...form, titleAr: e.target.value })} className="h-10 px-3 rounded-lg border border-input bg-background text-sm" />
          <input required dir="ltr" placeholder={locale === "ar" ? "العنوان (إنجليزي)" : "Title (EN)"} value={form.titleEn} onChange={(e) => setForm({ ...form, titleEn: e.target.value })} className="h-10 px-3 rounded-lg border border-input bg-background text-sm" />
          <select value={form.clientId} onChange={(e) => setForm({ ...form, clientId: e.target.value })} className="h-10 px-3 rounded-lg border border-input bg-background text-sm">
            <option value="">{locale === "ar" ? "اختر العميل" : "Select Client"}</option>
            {clients.map((c) => (
              <option key={c.id} value={c.id}>{locale === "ar" ? c.nameAr : c.nameEn}</option>
            ))}
          </select>
          <input placeholder={locale === "ar" ? "المنطقة" : "Region"} value={form.region} onChange={(e) => setForm({ ...form, region: e.target.value })} className="h-10 px-3 rounded-lg border border-input bg-background text-sm" />
          <input type="date" value={form.submissionDeadline} onChange={(e) => setForm({ ...form, submissionDeadline: e.target.value })} className="h-10 px-3 rounded-lg border border-input bg-background text-sm" />
          <input type="number" placeholder={locale === "ar" ? "القيمة التقديرية" : "Estimated Value"} value={form.estimatedValue} onChange={(e) => setForm({ ...form, estimatedValue: e.target.value })} className="h-10 px-3 rounded-lg border border-input bg-background text-sm" />
          <button type="submit" className="h-10 rounded-lg bg-primary text-primary-foreground text-sm font-semibold">
            {locale === "ar" ? "حفظ المناقصة" : "Save Tender"}
          </button>
        </form>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => setShowArchived((v) => !v)}
          className={`px-3 py-1.5 rounded-xl text-xs font-semibold border ${
            showArchived ? "border-primary bg-primary/10 text-primary" : "bg-card border-border hover:bg-muted"
          }`}
        >
          {showArchived
            ? locale === "ar"
              ? "عرض المناقصات النشطة"
              : "Show active"
            : locale === "ar"
            ? "المناقصات المؤرشفة"
            : "Archived"}
        </button>
        {["all", "under_study", "submitted", "won", "lost", "cancelled"].map((st) => (
          <button
            key={st}
            onClick={() => setFilter(st)}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold border ${
              filter === st ? "bg-primary text-primary-foreground border-primary" : "bg-card border-border hover:bg-muted"
            }`}
          >
            {st === "all" ? (locale === "ar" ? "الكل" : "All") : locale === "ar" ? STATUS_LABELS[st].ar : STATUS_LABELS[st].en}
          </button>
        ))}
      </div>

      <div className="rounded-2xl border border-border bg-card overflow-x-auto">
        {loading ? (
          <SmbaLoader compact messageAr="جاري تحميل المناقصات..." messageEn="Loading tenders..." />
        ) : (
          <table className="w-full text-sm">
            <thead className="bg-muted/60 border-b border-border text-xs">
              <tr>
                <th className="p-3 text-start">{locale === "ar" ? "الرقم" : "No."}</th>
                <th className="p-3 text-start">{locale === "ar" ? "المناقصة" : "Tender"}</th>
                <th className="p-3 text-start">{locale === "ar" ? "العميل" : "Client"}</th>
                <th className="p-3 text-start">{locale === "ar" ? "المنطقة" : "Region"}</th>
                <th className="p-3 text-start">{locale === "ar" ? "موعد التقديم" : "Deadline"}</th>
                <th className="p-3 text-start">{locale === "ar" ? "القيمة التقديرية" : "Est. Value"}</th>
                <th className="p-3 text-start">{locale === "ar" ? "الحالة" : "Status"}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {filtered.map((t) => {
                const st = STATUS_LABELS[t.status] ?? STATUS_LABELS.under_study;
                return (
                  <tr key={t.id} className="hover:bg-muted/30">
                    <td className="p-3 font-mono text-xs">{t.tenderNo}</td>
                    <td className="p-3 font-semibold">{locale === "ar" ? t.titleAr : t.titleEn}</td>
                    <td className="p-3 text-xs">{t.client ? (locale === "ar" ? t.client.nameAr : t.client.nameEn) : "-"}</td>
                    <td className="p-3 text-xs">{t.region}</td>
                    <td className="p-3 font-mono text-xs">{t.submissionDeadline ?? "-"}</td>
                    <td className="p-3 font-semibold">{formatSAR(t.estimatedValue, locale)}</td>
                    <td className="p-3">
                      {canEdit ? (
                        <select
                          value={t.status}
                          onChange={(e) => updateStatus(t.id, e.target.value)}
                          className={`px-2 py-1 rounded-lg text-xs font-semibold border border-border ${st.cls}`}
                        >
                          {Object.entries(STATUS_LABELS).map(([k, v]) => (
                            <option key={k} value={k}>
                              {locale === "ar" ? v.ar : v.en}
                            </option>
                          ))}
                        </select>
                      ) : (
                        <span className={`px-2.5 py-1 rounded-full text-xs font-semibold ${st.cls}`}>
                          {locale === "ar" ? st.ar : st.en}
                        </span>
                      )}
                      {showArchived && (
                        <button
                          onClick={async () => {
                            await fetch("/api/tenders", {
                              method: "PATCH",
                              headers: { "Content-Type": "application/json" },
                              body: JSON.stringify({ id: t.id, isArchived: false }),
                            });
                            loadData();
                          }}
                          className="ms-2 inline-flex min-h-8 items-center gap-1 rounded-lg border border-border px-2 text-xs font-semibold hover:bg-muted"
                        >
                          <RotateCcw className="h-3 w-3" />
                          {locale === "ar" ? "استرجاع" : "Restore"}
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
