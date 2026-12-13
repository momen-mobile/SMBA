"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { FileSpreadsheet, Printer, ArrowRightCircle, CheckCircle2, Lock } from "lucide-react";
import { useApp } from "@/components/providers/AppProviders";
import { SmbaLoader } from "@/components/ui/SmbaLoader";
import { formatSAR, formatPercent, formatNumber, formatAmount } from "@/lib/dates";

interface BoqItemRow {
  id: number;
  itemCode: string;
  descriptionAr: string;
  descriptionEn: string;
  unit: string;
  quantity: string;
  materialsCost: string;
  laborCost: string;
  equipmentCost: string;
  subcontractCost: string;
  expensesCost: string;
  unitPrice: string;
  totalPrice: string;
  isSection: boolean;
}

interface QuotationRow {
  id: number;
  quoteNo: string;
  version: number;
  titleAr: string;
  titleEn: string;
  overheadPct: string;
  profitPct: string;
  contingencyPct: string;
  vatPct: string;
  subtotalCost: string;
  totalBeforeVat: string;
  vatAmount: string;
  grandTotal: string;
  status: string;
  convertedContractId: number | null;
  convertedProjectId: number | null;
  convertedProjectArchived?: boolean | null;
  convertedContractArchived?: boolean | null;
  convertedProjectCode?: string | null;
  convertedContractNo?: string | null;
  client?: { nameAr: string; nameEn: string } | null;
  items: BoqItemRow[];
}

export default function QuotationsPage() {
  const { locale, user, showToast } = useApp();
  const [quotes, setQuotes] = useState<QuotationRow[]>([]);
  const [clients, setClients] = useState<{ id: number; nameAr: string; nameEn: string }[]>([]);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [unauth, setUnauth] = useState(false);
  const [loading, setLoading] = useState(true);
  const [converting, setConverting] = useState(false);
  const [convertMsg, setConvertMsg] = useState<string | null>(null);
  const [showNew, setShowNew] = useState(false);
  const [newForm, setNewForm] = useState({
    quoteNo: `QT-2026-${String(Date.now()).slice(-3)}`,
    titleAr: "",
    titleEn: "",
    clientId: "",
    itemDescAr: "أعمال خرسانة وتشطيبات",
    itemDescEn: "Concrete & Finishing Works",
    quantity: "100",
    materialsCost: "800",
    laborCost: "300",
  });

  async function loadQuotes() {
    setLoading(true);
    try {
      const res = await fetch("/api/quotations");
      if (res.status === 401) {
        setUnauth(true);
        return;
      }
      const json = await res.json();
      const list = json.data ?? [];
      setQuotes(list);
      setClients(json.clients ?? []);
      if (list.length > 0 && !selectedId) {
        setSelectedId(list[0].id);
      }
    } finally {
      setLoading(false);
    }
  }

  async function handleCreateQuote(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/quotations", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        quoteNo: newForm.quoteNo,
        titleAr: newForm.titleAr,
        titleEn: newForm.titleEn,
        clientId: newForm.clientId ? Number(newForm.clientId) : null,
        items: [
          {
            itemCode: "01.01",
            descriptionAr: newForm.itemDescAr,
            descriptionEn: newForm.itemDescEn,
            unit: "م²",
            quantity: Number(newForm.quantity),
            materialsCost: Number(newForm.materialsCost),
            laborCost: Number(newForm.laborCost),
            isSection: false,
          },
        ],
      }),
    });
    const json = await res.json();
    if (res.ok) {
      showToast(locale === "ar" ? "تم حفظ عرض السعر بنجاح" : "Quotation saved");
      setShowNew(false);
      setSelectedId(json.data?.id ?? null);
      loadQuotes();
    } else {
      showToast(json.error || "تعذر حفظ عرض السعر", "error");
    }
  }

  useEffect(() => {
    loadQuotes();
  }, []);

  async function handleConvert(quoteId: number) {
    if (converting) return;
    const quote = quotes.find((q) => q.id === quoteId);
    const ok = window.confirm(
      locale === "ar"
        ? `تحويل العرض ${quote?.quoteNo ?? ""} إلى عقد ومشروع؟ سيُنشأ عقد ومشروع جديدان من بنود هذا العرض.`
        : `Convert quote ${quote?.quoteNo ?? ""} into a contract and a project? A new contract and project will be created from its items.`
    );
    if (!ok) return;
    setConverting(true);
    setConvertMsg(null);
    try {
      const res = await fetch(`/api/quotations/${quoteId}/convert`, { method: "POST" });
      const json = await res.json();
      if (res.ok) {
        const msg = json.alreadyConverted
          ? locale === "ar"
            ? `تم تحويل هذا العرض مسبقاً (${json.contract?.contractNo ?? ""} / ${json.project?.code ?? ""})`
            : `Already converted (${json.contract?.contractNo ?? ""})`
          : locale === "ar"
          ? `تم تحويل العرض بنجاح إلى عقد (${json.contract?.contractNo ?? ""}) ومشروع (${json.project?.code ?? ""})!`
          : `Converted to Contract (${json.contract?.contractNo ?? ""}) and Project (${json.project?.code ?? ""})!`;
        setConvertMsg(msg);
        showToast(msg);
        loadQuotes();
      } else {
        showToast(json.error || "تعذر التحويل", "error");
      }
    } finally {
      setConverting(false);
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

  const activeQuote = quotes.find((q) => q.id === selectedId) ?? quotes[0];
  const canConvert =
    user &&
    (user.roleCode === "GeneralManager" ||
      user.roleCode === "ProjectsManagement" ||
      user.roleCode === "ProjectManager");

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      <div className="no-print flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold flex items-center gap-2">
            <FileSpreadsheet className="h-6 w-6 text-primary" />
            <span>{locale === "ar" ? "عروض الأسعار وجداول الكميات (BOQ)" : "Quotations & Hierarchical BOQ"}</span>
          </h1>
          <p className="text-sm text-muted-foreground">
            {locale === "ar"
              ? "تحليل البنود (مواد/عمالة/معدات/مقاول باطن)، وضريبة القيمة المضافة، والطباعة، والتحويل المباشر إلى عقد ومشروع"
              : "Item price analysis, 15% VAT, printable client template, and 1-click convert to Contract + Project"}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {quotes.length > 1 && (
            <select
              value={selectedId ?? ""}
              onChange={(e) => setSelectedId(Number(e.target.value))}
              className="h-10 px-3 rounded-xl border border-border bg-card text-xs font-semibold"
            >
              {quotes.map((q) => (
                <option key={q.id} value={q.id}>
                  {q.quoteNo} — {locale === "ar" ? q.titleAr : q.titleEn}
                </option>
              ))}
            </select>
          )}
          {canConvert && (
            <button
              onClick={() => setShowNew((v) => !v)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-border bg-card hover:bg-muted text-sm font-semibold"
            >
              <span>{locale === "ar" ? "+ عرض سعر جديد" : "+ New Quotation"}</span>
            </button>
          )}
          {activeQuote && (
            <button
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-border bg-card hover:bg-muted text-sm font-semibold"
            >
              <Printer className="h-4 w-4" />
              <span>{locale === "ar" ? "طباعة / PDF" : "Print / PDF"}</span>
            </button>
          )}
          {activeQuote && canConvert && !activeQuote.convertedContractId && (
            <button
              onClick={() => handleConvert(activeQuote.id)}
              disabled={converting}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-primary text-primary-foreground text-sm font-semibold hover:opacity-90 disabled:opacity-50"
            >
              <ArrowRightCircle className="h-4 w-4" />
              <span>
                {converting
                  ? "..."
                  : locale === "ar"
                  ? "تحويل إلى عقد + مشروع"
                  : "Convert to Contract + Project"}
              </span>
            </button>
          )}
        </div>
      </div>

      {showNew && (
        <form onSubmit={handleCreateQuote} className="no-print rounded-2xl border border-border bg-card p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <input required placeholder="QT-2026-002" value={newForm.quoteNo} onChange={(e) => setNewForm({ ...newForm, quoteNo: e.target.value })} className="h-10 px-3 rounded-lg border border-input bg-background text-sm" />
          <input required placeholder={locale === "ar" ? "عنوان العرض (عربي)" : "Title (AR)"} value={newForm.titleAr} onChange={(e) => setNewForm({ ...newForm, titleAr: e.target.value })} className="h-10 px-3 rounded-lg border border-input bg-background text-sm" />
          <input required dir="ltr" placeholder={locale === "ar" ? "عنوان العرض (إنجليزي)" : "Title (EN)"} value={newForm.titleEn} onChange={(e) => setNewForm({ ...newForm, titleEn: e.target.value })} className="h-10 px-3 rounded-lg border border-input bg-background text-sm" />
          <select value={newForm.clientId} onChange={(e) => setNewForm({ ...newForm, clientId: e.target.value })} className="h-10 px-3 rounded-lg border border-input bg-background text-sm">
            <option value="">{locale === "ar" ? "اختر العميل" : "Select Client"}</option>
            {clients.map((c) => (
              <option key={c.id} value={c.id}>{locale === "ar" ? c.nameAr : c.nameEn}</option>
            ))}
          </select>
          <input required placeholder={locale === "ar" ? "وصف البند" : "BOQ Item Desc"} value={newForm.itemDescAr} onChange={(e) => setNewForm({ ...newForm, itemDescAr: e.target.value })} className="h-10 px-3 rounded-lg border border-input bg-background text-sm" />
          <input type="number" required placeholder={locale === "ar" ? "الكمية" : "Qty"} value={newForm.quantity} onChange={(e) => setNewForm({ ...newForm, quantity: e.target.value })} className="h-10 px-3 rounded-lg border border-input bg-background text-sm" />
          <input type="number" required placeholder={locale === "ar" ? "تكلفة المواد للوحدة" : "Materials/Unit"} value={newForm.materialsCost} onChange={(e) => setNewForm({ ...newForm, materialsCost: e.target.value })} className="h-10 px-3 rounded-lg border border-input bg-background text-sm" />
          <button type="submit" className="h-10 rounded-lg bg-primary text-primary-foreground text-sm font-semibold">
            {locale === "ar" ? "حفظ العرض وحساب VAT" : "Save & Compute VAT"}
          </button>
        </form>
      )}

      {convertMsg && (
        <div className="no-print p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-700 dark:text-emerald-300 text-sm font-semibold flex items-center gap-2">
          <CheckCircle2 className="h-4 w-4" />
          <span>{convertMsg}</span>
        </div>
      )}

      {loading ? (
        <SmbaLoader messageAr="جاري تحميل عروض الأسعار وجداول الكميات..." messageEn="Loading quotations & BOQ..." />
      ) : activeQuote ? (
        <div className="rounded-2xl border border-border bg-card p-6 space-y-6">
          {/* Official Printable Header */}
          <div className="flex items-center justify-between border-b border-border pb-4">
            <div className="flex items-center gap-3">
              <img src="/brand/logo.png" alt="SMBA Logo" className="h-14 w-14 object-contain bg-white p-1 rounded-lg border border-border" />
              <div>
                <div className="font-bold text-base">شركة صهيب الحافظ وشركاه للمقاولات</div>
                <div className="text-xs text-muted-foreground">Souhaib Alhafez Co. & Partners for Contracting</div>
              </div>
            </div>
            <div className="text-end text-xs space-y-1">
              <div className="font-mono font-bold text-sm">{activeQuote.quoteNo} (v{activeQuote.version})</div>
              <div className="text-muted-foreground">
                {activeQuote.client ? (locale === "ar" ? activeQuote.client.nameAr : activeQuote.client.nameEn) : "-"}
              </div>
              {activeQuote.convertedContractId && (
                activeQuote.convertedProjectArchived || activeQuote.convertedContractArchived ? (
                  <span className="inline-block px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-700 dark:text-amber-300 font-semibold">
                    {locale === "ar"
                      ? "تم التحويل — المشروع/العقد الناتج مؤرشف"
                      : "Converted — target project/contract is archived"}
                  </span>
                ) : (
                  <span className="flex flex-wrap items-center justify-end gap-1.5">
                    <span className="inline-block px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 font-semibold">
                      {locale === "ar" ? "تم التحويل" : "Converted"}
                    </span>
                    {activeQuote.convertedProjectId && (
                      <Link
                        href={`/projects/${activeQuote.convertedProjectId}`}
                        className="inline-block px-2 py-0.5 rounded-full border border-emerald-500/40 text-emerald-700 dark:text-emerald-300 font-mono hover:bg-emerald-500/10"
                      >
                        {activeQuote.convertedProjectCode ?? `#${activeQuote.convertedProjectId}`}
                      </Link>
                    )}
                    {activeQuote.convertedContractId && (
                      <Link
                        href={`/contracts?contract=${activeQuote.convertedContractId}`}
                        className="inline-block px-2 py-0.5 rounded-full border border-emerald-500/40 text-emerald-700 dark:text-emerald-300 font-mono hover:bg-emerald-500/10"
                      >
                        {activeQuote.convertedContractNo ?? `#${activeQuote.convertedContractId}`}
                      </Link>
                    )}
                  </span>
                )
              )}
            </div>
          </div>

          <h2 className="text-lg font-bold">
            {locale === "ar" ? activeQuote.titleAr : activeQuote.titleEn}
          </h2>

          {/* Hierarchical BOQ Table */}
          <div className="overflow-x-auto border border-border rounded-xl">
            <table className="w-full text-xs">
              <thead className="bg-muted/70 border-b border-border">
                <tr>
                  <th className="p-2.5 text-start">{locale === "ar" ? "البند" : "Code"}</th>
                  <th className="p-2.5 text-start">{locale === "ar" ? "الوصف" : "Description"}</th>
                  <th className="p-2.5 text-center">{locale === "ar" ? "الوحدة" : "Unit"}</th>
                  <th className="p-2.5 text-center">{locale === "ar" ? "الكمية" : "Qty"}</th>
                  <th className="p-2.5 text-end">{locale === "ar" ? "مواد" : "Mat."}</th>
                  <th className="p-2.5 text-end">{locale === "ar" ? "عمالة" : "Lab."}</th>
                  <th className="p-2.5 text-end">{locale === "ar" ? "سعر الوحدة" : "Unit Price"}</th>
                  <th className="p-2.5 text-end">{locale === "ar" ? "الإجمالي" : "Total"}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {activeQuote.items.map((item) => (
                  <tr
                    key={item.id}
                    className={item.isSection ? "bg-secondary/60 font-bold" : "hover:bg-muted/20"}
                  >
                    <td className="p-2.5 font-mono">{item.itemCode}</td>
                    <td className="p-2.5">{locale === "ar" ? item.descriptionAr : item.descriptionEn}</td>
                    <td className="p-2.5 text-center">{item.isSection ? "" : item.unit}</td>
                    <td className="p-2.5 text-center font-mono">{item.isSection ? "" : formatNumber(item.quantity, locale)}</td>
                    <td className="p-2.5 text-end font-mono">{item.isSection ? "" : formatAmount(item.materialsCost, locale)}</td>
                    <td className="p-2.5 text-end font-mono">{item.isSection ? "" : formatAmount(item.laborCost, locale)}</td>
                    <td className="p-2.5 text-end font-mono">{item.isSection ? "" : formatSAR(item.unitPrice, locale)}</td>
                    <td className="p-2.5 text-end font-bold">{formatSAR(item.totalPrice, locale)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Totals & VAT Summary */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-2">
            <div className="p-3 rounded-xl bg-muted/50 border border-border text-xs">
              <div className="text-muted-foreground">{locale === "ar" ? "نسب التحميل (إدارية/ربح/طوارئ)" : "Overhead / Profit / Contingency"}</div>
              <div className="font-bold mt-1 font-mono">
                {formatPercent(activeQuote.overheadPct, locale)} / {formatPercent(activeQuote.profitPct, locale)} / {formatPercent(activeQuote.contingencyPct, locale)}
              </div>
            </div>
            <div className="p-3 rounded-xl bg-muted/50 border border-border text-xs">
              <div className="text-muted-foreground">{locale === "ar" ? "الإجمالي قبل الضريبة" : "Total Before VAT"}</div>
              <div className="font-bold text-sm mt-1">{formatSAR(activeQuote.totalBeforeVat, locale)}</div>
            </div>
            <div className="p-3 rounded-xl bg-muted/50 border border-border text-xs">
              <div className="text-muted-foreground">{locale === "ar" ? `ضريبة القيمة المضافة (${formatPercent(activeQuote.vatPct, locale)})` : `VAT (${formatPercent(activeQuote.vatPct, locale)})`}</div>
              <div className="font-bold text-sm mt-1">{formatSAR(activeQuote.vatAmount, locale)}</div>
            </div>
            <div className="p-3 rounded-xl bg-primary text-primary-foreground text-xs">
              <div className="opacity-80">{locale === "ar" ? "الإجمالي شامل الضريبة" : "Grand Total (Incl. VAT)"}</div>
              <div className="font-extrabold text-base mt-1">{formatSAR(activeQuote.grandTotal, locale)}</div>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
