"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ShieldCheck, AlertTriangle, Lock, Pencil } from "lucide-react";
import { RecordEditDialog } from "@/components/crud/RecordEditDialog";
import { useApp } from "@/components/providers/AppProviders";
import { useProjectFromQuery } from "@/lib/use-project-query";
import { SmbaLoader } from "@/components/ui/SmbaLoader";
import { formatSAR, formatNumber, formatGregorianDate } from "@/lib/dates";
import { translateGuaranteeType } from "@/lib/i18n";

interface GuaranteeRow {
  id: number;
  contractId?: number | null;
  guaranteeType: string;
  referenceNo: string;
  issuerBank: string;
  amount: string;
  expiryDate: string;
  daysRemaining: number;
  alertBucket: "expired" | "30d" | "60d" | "90d" | "ok";
  notes: string | null;
  status?: string;
  contract?: { contractNo: string; titleAr: string; titleEn: string } | null;
}

export default function GuaranteesPage() {
  const { locale, user, showToast } = useApp();
  const [items, setItems] = useState<GuaranteeRow[]>([]);
  const [projectFromQuery, setProjectFromQuery] = useProjectFromQuery();
  const [contracts, setContracts] = useState<{ id: number; contractNo: string; projectId?: number | null }[]>([]);
  const [unauth, setUnauth] = useState(false);
  const [loading, setLoading] = useState(true);
  const [showAdd, setShowAdd] = useState(false);
  const [editTarget, setEditTarget] = useState<GuaranteeRow | null>(null);
  const [form, setForm] = useState({
    contractId: "",
    guaranteeType: "performance",
    referenceNo: "",
    issuerBank: "البنك الأهلي السعودي (SNB)",
    amount: "500000",
    expiryDate: "",
  });
  const [formError, setFormError] = useState<string | null>(null);

  async function loadGuarantees() {
    setLoading(true);
    try {
      const res = await fetch("/api/guarantees");
      if (res.status === 401) {
        setUnauth(true);
        return;
      }
      const json = await res.json();
      setItems(json.data ?? []);
      setContracts(json.contracts ?? []);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadGuarantees();
  }, []);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);
    if (!form.expiryDate) {
      setFormError(
        locale === "ar"
          ? "تاريخ انتهاء الضمان مطلوب: أدخله قبل الحفظ"
          : "Guarantee expiry date is required: enter it before saving"
      );
      return;
    }
    const res = await fetch("/api/guarantees", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...form,
        contractId: form.contractId ? Number(form.contractId) : null,
      }),
    });
    const json = await res.json().catch(() => ({}));
    if (res.ok) {
      showToast(
        locale === "ar"
          ? `تم حفظ الضمان ${json?.data?.referenceNo ?? ""} بنجاح`
          : `Guarantee ${json?.data?.referenceNo ?? ""} saved`
      );
      setShowAdd(false);
      setForm({ contractId: "", guaranteeType: "performance", referenceNo: "", issuerBank: "البنك الأهلي السعودي (SNB)", amount: "500000", expiryDate: "" });
      loadGuarantees();
    } else {
      setFormError(json.error || (locale === "ar" ? "تعذر حفظ الضمان" : "Could not save the guarantee"));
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

  const count30 = items.filter((i) => i.alertBucket === "30d" || i.alertBucket === "expired").length;
  const count60 = items.filter((i) => i.alertBucket === "60d").length;
  const count90 = items.filter((i) => i.alertBucket === "90d").length;

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold flex items-center gap-2">
            <ShieldCheck className="h-6 w-6 text-primary" />
            <span>{locale === "ar" ? "الضمانات البنكية والتأمينات" : "Guarantees & Insurance Policies"}</span>
          </h1>
          <p className="text-sm text-muted-foreground">
            {locale === "ar"
              ? "مراقبة ضمانات حسن التنفيذ والدفعات المقدمة والصيانة مع تنبيهات ٣٠ / ٦٠ / ٩٠ يوماً"
              : "Monitor performance, advance, maintenance bonds & insurance with 30/60/90-day expiry alerts"}
          </p>
        </div>
        {user && user.roleCode !== "ClientViewer" && user.roleCode !== "SiteEngineer" && (
          <button
            onClick={() => setShowAdd((v) => !v)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-primary text-primary-foreground text-sm font-semibold self-start"
          >
            <span>{locale === "ar" ? "+ ضمان / تأمين جديد" : "+ New Bond / Policy"}</span>
          </button>
        )}
      </div>

      {showAdd && (
        <form onSubmit={handleCreate} className="rounded-2xl border border-border bg-card p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          <select value={form.contractId} onChange={(e) => setForm({ ...form, contractId: e.target.value })} className="h-10 px-3 rounded-lg border border-input bg-background text-sm">
            <option value="">{locale === "ar" ? "اختر العقد" : "Select Contract"}</option>
            {contracts.map((c) => (
              <option key={c.id} value={c.id}>{c.contractNo}</option>
            ))}
          </select>
          <select value={form.guaranteeType} onChange={(e) => setForm({ ...form, guaranteeType: e.target.value })} className="h-10 px-3 rounded-lg border border-input bg-background text-sm">
            <option value="performance">Performance Bond</option>
            <option value="advance_payment">Advance Payment</option>
            <option value="maintenance">Maintenance Bond</option>
            <option value="insurance">Insurance Policy</option>
          </select>
          <input required placeholder="LG-2026-999" value={form.referenceNo} onChange={(e) => setForm({ ...form, referenceNo: e.target.value })} className="h-10 px-3 rounded-lg border border-input bg-background text-sm" />
          <input required placeholder={locale === "ar" ? "البنك / شركة التأمين" : "Issuer Bank"} value={form.issuerBank} onChange={(e) => setForm({ ...form, issuerBank: e.target.value })} className="h-10 px-3 rounded-lg border border-input bg-background text-sm" />
          <input type="number" required placeholder={locale === "ar" ? "المبلغ" : "Amount"} value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} className="h-10 px-3 rounded-lg border border-input bg-background text-sm" />
          <label className="block text-xs font-semibold">
            {locale === "ar" ? "تاريخ انتهاء الضمان *" : "Expiry date *"}
            <input
              type="date"
              required
              value={form.expiryDate}
              onChange={(e) => setForm({ ...form, expiryDate: e.target.value })}
              className="mt-1 w-full h-10 px-3 rounded-lg border border-input bg-background text-sm"
            />
          </label>
          {formError && (
            <div className="sm:col-span-2 lg:col-span-3 rounded-lg bg-red-500/10 border border-red-500/30 p-2 text-xs font-semibold text-red-700">
              {formError}
            </div>
          )}
          <div className="flex gap-2">
            <button type="submit" className="px-4 h-10 rounded-lg bg-primary text-primary-foreground text-sm font-semibold">
              {locale === "ar" ? "حفظ" : "Save"}
            </button>
          </div>
        </form>
      )}

      {/* 30/60/90-day Alert Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-2xl border border-red-500/30 bg-red-500/10 p-4 flex items-center justify-between">
          <div>
            <div className="text-xs font-semibold text-red-700 dark:text-red-300">
              {locale === "ar" ? "تنتهي خلال ٣٠ يوماً أو أقل (عاجل)" : "Expiring ≤ 30 Days (Critical)"}
            </div>
            <div className="text-2xl font-extrabold text-red-700 dark:text-red-300 mt-1">{count30}</div>
          </div>
          <AlertTriangle className="h-6 w-6 text-red-600" />
        </div>
        <div className="rounded-2xl border border-amber-500/30 bg-amber-500/10 p-4 flex items-center justify-between">
          <div>
            <div className="text-xs font-semibold text-amber-700 dark:text-amber-300">
              {locale === "ar" ? "تنتهي خلال ٣١–٦٠ يوماً" : "Expiring 31–60 Days"}
            </div>
            <div className="text-2xl font-extrabold text-amber-700 dark:text-amber-300 mt-1">{count60}</div>
          </div>
          <AlertTriangle className="h-6 w-6 text-amber-600" />
        </div>
        <div className="rounded-2xl border border-blue-500/30 bg-blue-500/10 p-4 flex items-center justify-between">
          <div>
            <div className="text-xs font-semibold text-blue-700 dark:text-blue-300">
              {locale === "ar" ? "تنتهي خلال ٦١–٩٠ يوماً" : "Expiring 61–90 Days"}
            </div>
            <div className="text-2xl font-extrabold text-blue-700 dark:text-blue-300 mt-1">{count90}</div>
          </div>
          <ShieldCheck className="h-6 w-6 text-blue-600" />
        </div>
      </div>

      <div className="rounded-2xl border border-border bg-card overflow-x-auto">
        {loading ? (
          <SmbaLoader compact messageAr="جاري تحميل الضمانات والتأمينات..." messageEn="Loading guarantees..." />
        ) : (
          <table className="w-full text-sm">
            <thead className="bg-muted/60 border-b border-border text-xs">
              <tr>
                <th className="p-3 text-start">{locale === "ar" ? "المرجع" : "Reference"}</th>
                <th className="p-3 text-start">{locale === "ar" ? "النوع" : "Type"}</th>
                <th className="p-3 text-start">{locale === "ar" ? "البنك / شركة التأمين" : "Issuer"}</th>
                <th className="p-3 text-start">{locale === "ar" ? "العقد" : "Contract"}</th>
                <th className="p-3 text-start">{locale === "ar" ? "المبلغ" : "Amount"}</th>
                <th className="p-3 text-start">{locale === "ar" ? "تاريخ الانتهاء" : "Expiry"}</th>
                <th className="p-3 text-start">{locale === "ar" ? "التنبيه" : "Alert"}</th>
                <th className="p-3 text-center">{locale === "ar" ? "إجراء" : "Action"}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {items.filter((g) => !projectFromQuery || String(contracts.find((c) => c.id === g.contractId)?.projectId) === projectFromQuery).map((g) => (
                <tr key={g.id} className="hover:bg-muted/30">
                  <td className="p-3 font-mono text-xs">{g.referenceNo}</td>
                  <td className="p-3 text-xs font-semibold">{translateGuaranteeType(g.guaranteeType, locale)}</td>
                  <td className="p-3 text-xs">{g.issuerBank}</td>
                  <td className="p-3 font-mono text-xs">{g.contract?.contractNo ?? "-"}</td>
                  <td className="p-3 font-bold">{formatSAR(g.amount, locale)}</td>
                  <td className="p-3 text-xs">{formatGregorianDate(g.expiryDate, locale)}</td>
                  <td className="p-3">
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                        g.alertBucket === "30d" || g.alertBucket === "expired"
                          ? "bg-red-500/15 text-red-700 dark:text-red-300"
                          : g.alertBucket === "60d"
                          ? "bg-amber-500/15 text-amber-700 dark:text-amber-300"
                          : g.alertBucket === "90d"
                          ? "bg-blue-500/15 text-blue-700 dark:text-blue-300"
                          : "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                      }`}
                    >
                      {formatNumber(g.daysRemaining, locale)} {locale === "ar" ? "يوم" : "days"}
                    </span>
                  </td>
                  <td className="p-3 text-center">
                    <button
                      onClick={() => setEditTarget(g)}
                      title={locale === "ar" ? "تعديل الضمان" : "Edit guarantee"}
                      className="inline-flex min-h-9 items-center gap-1 rounded-lg border border-border px-2 text-xs font-semibold hover:bg-muted"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                      {locale === "ar" ? "تعديل" : "Edit"}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      <RecordEditDialog
        open={Boolean(editTarget)}
        titleAr={`تعديل الضمان ${editTarget?.referenceNo ?? ""}`}
        titleEn={`Edit guarantee ${editTarget?.referenceNo ?? ""}`}
        endpoint="/api/guarantees"
        recordId={editTarget?.id ?? 0}
        initial={(editTarget ?? {}) as unknown as Record<string, unknown>}
        onClose={() => setEditTarget(null)}
        onSaved={loadGuarantees}
        fields={[
          { key: "issuerBank", labelAr: "البنك المُصدر", labelEn: "Issuer bank" },
          { key: "amount", labelAr: "المبلغ", labelEn: "Amount", type: "number" },
          { key: "expiryDate", labelAr: "تاريخ الانتهاء", labelEn: "Expiry date", type: "date" },
          {
            key: "status",
            labelAr: "الحالة",
            labelEn: "Status",
            type: "select",
            options: [
              { value: "active", label: "active" },
              { value: "expiring_soon", label: "expiring_soon" },
              { value: "expired", label: "expired" },
              { value: "released", label: "released" },
            ],
          },
          { key: "notes", labelAr: "ملاحظات", labelEn: "Notes", type: "textarea", nullable: true },
        ]}
      />
    </div>
  );
}
