"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ShoppingCart, Star, Lock, Plus, Pencil } from "lucide-react";
import { RecordEditDialog, RestoreButton } from "@/components/crud/RecordEditDialog";
import { useApp } from "@/components/providers/AppProviders";
import { SmbaLoader } from "@/components/ui/SmbaLoader";
import { formatSAR, formatNumber } from "@/lib/dates";
import { translateStatus } from "@/lib/i18n";
import { redirectIfUnauthorized } from "@/lib/unauth";

interface SupplierRow {
  id: number;
  code: string;
  nameAr: string;
  nameEn: string;
  category: string;
  contactName: string | null;
  phone: string | null;
  city: string | null;
  rating: number;
  isArchived?: boolean;
}

interface SubcontractorRow {
  id: number;
  code: string;
  nameAr: string;
  nameEn: string;
  specialtyAr: string | null;
  specialtyEn: string | null;
  contactName: string | null;
  phone: string | null;
  city: string | null;
  rating: number;
  isArchived?: boolean;
}

export default function ProcurementPage() {
  const { locale, user } = useApp();
  const CATEGORY_AR: Record<string, string> = {
    materials: "مواد",
    mep: "كهروميكانيكا",
    finishing: "تشطيبات",
    services: "خدمات",
    equipment: "معدات",
  };
  const [tab, setTab] = useState<"suppliers" | "subcontractors" | "rfqs">("rfqs");
  const [toast, setToast] = useState<{ tone: "ok" | "err"; text: string } | null>(null);
  const [suppliersList, setSuppliersList] = useState<SupplierRow[]>([]);
  const [subsList, setSubsList] = useState<SubcontractorRow[]>([]);
  const [rfqList, setRfqList] = useState<{
    id: number;
    rfqNo: string;
    titleAr: string;
    titleEn: string;
    status: string;
    quotes: {
      id: number;
      supplierId: number;
      quotedAmount: string;
      deliveryDays: number;
      isSelected: boolean;
      supplier?: { nameAr: string; nameEn: string } | null;
    }[];
  }[]>([]);
  const [unauth, setUnauth] = useState(false);
  const [loading, setLoading] = useState(true);
  const [showAdd, setShowAdd] = useState(false);
  const [editSupplier, setEditSupplier] = useState<SupplierRow | null>(null);
  const [editSub, setEditSub] = useState<SubcontractorRow | null>(null);
  const [showArchived, setShowArchived] = useState(false);
  const [rfqTarget, setRfqTarget] = useState<{ id: number; rfqNo: string; status: string } | null>(null);

  const visibleSuppliers = suppliersList.filter((r) => Boolean(r.isArchived) === showArchived);
  const visibleSubs = subsList.filter((r) => Boolean(r.isArchived) === showArchived);
  const [newSupplier, setNewSupplier] = useState({
    code: "",
    nameAr: "",
    nameEn: "",
    category: "materials",
    contactName: "",
    phone: "",
    city: "الرياض",
  });

  async function loadData() {
    setLoading(true);
    try {
      const [sRes, subRes, rRes] = await Promise.all([
        fetch("/api/master/suppliers"),
        fetch("/api/master/subcontractors"),
        fetch("/api/procurement/rfqs"),
      ]);
      if (redirectIfUnauthorized(sRes)) return;
      if (sRes.status === 401) {
        setUnauth(true);
        return;
      }
      const sJson = await sRes.json();
      const subJson = await subRes.json();
      const rJson = await rRes.json();
      setSuppliersList(sJson.data ?? []);
      setSubsList(subJson.data ?? []);
      setRfqList(rJson.data ?? []);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadData();
  }, []);

  async function handleAddSupplier(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/master/suppliers", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(newSupplier),
    });
    if (res.ok) {
      setShowAdd(false);
      setNewSupplier({
        code: "",
        nameAr: "",
        nameEn: "",
        category: "materials",
        contactName: "",
        phone: "",
        city: "الرياض",
      });
      loadData();
    }
  }

  if (unauth) {
    return (
      <div className="max-w-3xl mx-auto rounded-2xl border border-border bg-card p-8 text-center space-y-4">
        <Lock className="h-10 w-10 mx-auto text-accent" />
        <h1 className="text-lg font-bold">
          {locale === "ar"
            ? "يرجى تسجيل الدخول لعرض الموردين ومقاولي الباطن"
            : "Sign in to view Suppliers & Subcontractors"}
        </h1>
        <Link
          href="/login"
          className="inline-flex px-5 py-2 rounded-xl bg-primary text-primary-foreground text-sm font-semibold"
        >
          {locale === "ar" ? "تسجيل الدخول" : "Sign In"}
        </Link>
      </div>
    );
  }

  const canCreate = user && user.roleCode !== "ClientViewer" && user.roleCode !== "SiteEngineer";

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      {toast && (
        <div
          role="status"
          className={`fixed bottom-6 start-6 z-50 flex max-w-sm items-start gap-2 rounded-xl border px-4 py-3 text-sm font-semibold shadow-lg ${
            toast.tone === "ok"
              ? "border-emerald-500/40 bg-emerald-50 text-emerald-900"
              : "border-red-500/40 bg-red-50 text-red-900"
          }`}
        >
          <span className="flex-1">{toast.text}</span>
          <button onClick={() => setToast(null)} className="text-xs opacity-70 hover:opacity-100" aria-label={locale === "ar" ? "إغلاق" : "Dismiss"}>
            ✕
          </button>
        </div>
      )}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold flex items-center gap-2">
            <ShoppingCart className="h-6 w-6 text-primary" />
            <span>
              {locale === "ar" ? "الموردون ومقاولو الباطن والمشتريات" : "Procurement, Suppliers & Subcontractors"}
            </span>
          </h1>
          <p className="text-sm text-muted-foreground">
            {locale === "ar"
              ? "قاعدة بيانات الموردين المعتمدين ومقاولي الباطن (يُضاف لها طلبات التسعير RFQ في المرحلة ٧)"
              : "Approved suppliers and subcontractors registry (RFQ & quote comparisons added in Phase 7)"}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="bg-card border border-border p-1 rounded-xl flex gap-1">
            <button
              onClick={() => { setTab("rfqs"); setEditSupplier(null); setEditSub(null); }}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${
                tab === "rfqs" ? "bg-primary text-primary-foreground" : "hover:bg-muted"
              }`}
            >
              {locale === "ar" ? `طلبات التسعير (${formatNumber(rfqList.length, locale)})` : `RFQs (${rfqList.length})`}
            </button>
            <button
              onClick={() => { setTab("suppliers"); setRfqTarget(null); setEditSub(null); }}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${
                tab === "suppliers" ? "bg-primary text-primary-foreground" : "hover:bg-muted"
              }`}
            >
              {locale === "ar" ? `الموردون (${formatNumber(suppliersList.length, locale)})` : `Suppliers (${suppliersList.length})`}
            </button>
            <button
              onClick={() => { setTab("subcontractors"); setRfqTarget(null); setEditSupplier(null); }}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${
                tab === "subcontractors" ? "bg-primary text-primary-foreground" : "hover:bg-muted"
              }`}
            >
              {locale === "ar" ? `مقاولو الباطن (${formatNumber(subsList.length, locale)})` : `Subcontractors (${subsList.length})`}
            </button>
          </div>
          {canCreate && tab === "suppliers" && (
            <button
              onClick={() => setShowAdd((v) => !v)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-primary text-primary-foreground text-xs font-semibold"
            >
              <Plus className="h-4 w-4" />
              <span>{locale === "ar" ? "مورد جديد" : "Add Supplier"}</span>
            </button>
          )}
        </div>
      </div>

      {showAdd && tab === "suppliers" && (
        <form
          onSubmit={handleAddSupplier}
          className="rounded-2xl border border-border bg-card p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3"
        >
          <input
            required
            placeholder="SUP-011"
            value={newSupplier.code}
            onChange={(e) => setNewSupplier({ ...newSupplier, code: e.target.value })}
            className="h-10 px-3 rounded-lg border border-input bg-background text-sm"
          />
          <input
            required
            placeholder={locale === "ar" ? "اسم المورد (عربي)" : "Name (AR)"}
            value={newSupplier.nameAr}
            onChange={(e) => setNewSupplier({ ...newSupplier, nameAr: e.target.value })}
            className="h-10 px-3 rounded-lg border border-input bg-background text-sm"
          />
          <input
            required
            dir="ltr"
            placeholder={locale === "ar" ? "اسم المورد (إنجليزي)" : "Name (EN)"}
            value={newSupplier.nameEn}
            onChange={(e) => setNewSupplier({ ...newSupplier, nameEn: e.target.value })}
            className="h-10 px-3 rounded-lg border border-input bg-background text-sm"
          />
          <button
            type="submit"
            className="h-10 rounded-lg bg-primary text-primary-foreground text-sm font-semibold"
          >
            {locale === "ar" ? "حفظ المورد" : "Save Supplier"}
          </button>
        </form>
      )}

      <div className="rounded-2xl border border-border bg-card overflow-x-auto">
        {loading ? (
          <SmbaLoader compact messageAr="جاري تحميل المشتريات والموردين..." messageEn="Loading procurement & suppliers..." />
        ) : tab === "rfqs" ? (
          <div className="p-5 space-y-4">
            {rfqList.map((rfq) => (
              <div key={rfq.id} className="rounded-xl border border-border p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="font-bold text-sm">
                    <span className="font-mono text-muted-foreground me-2">{rfq.rfqNo}</span>
                    {locale === "ar" ? rfq.titleAr : rfq.titleEn}
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="px-2.5 py-0.5 rounded-full bg-secondary text-xs font-semibold">{translateStatus(rfq.status, locale)}</span>
                    <button
                      onClick={() => setRfqTarget({ id: rfq.id, rfqNo: rfq.rfqNo, status: rfq.status })}
                      className="inline-flex min-h-9 items-center gap-1 rounded-lg border border-border px-2 text-xs font-semibold hover:bg-muted"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                      {locale === "ar" ? "تعديل" : "Edit"}
                    </button>
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {rfq.quotes.map((q) => (
                    <div
                      key={q.id}
                      className={`p-3 rounded-xl border text-xs space-y-1.5 ${
                        q.isSelected ? "border-emerald-500 bg-emerald-500/10" : "border-border bg-muted/30"
                      }`}
                    >
                      <div className="font-bold">{q.supplier ? (locale === "ar" ? q.supplier.nameAr : q.supplier.nameEn) : "-"}</div>
                      <div className="font-mono text-sm font-extrabold">{formatSAR(q.quotedAmount, locale)}</div>
                      <div className="text-muted-foreground">{formatNumber(q.deliveryDays, locale)} {locale === "ar" ? "يوم توريد" : "days"}</div>
                      {!q.isSelected && (
                        <button
                          onClick={async () => {
                            const supplierName = q.supplier
                              ? locale === "ar"
                                ? q.supplier.nameAr
                                : q.supplier.nameEn
                              : "-";
                            const ok = window.confirm(
                              locale === "ar"
                                ? `ترسية طلب التسعير ${rfq.rfqNo} على ${supplierName}؟ سيصبح هذا العرض هو العرض الفائز.`
                                : `Award RFQ ${rfq.rfqNo} to ${supplierName}? This quote becomes the winning offer.`
                            );
                            if (!ok) return;
                            try {
                              const res = await fetch("/api/procurement/rfqs", {
                                method: "POST",
                                headers: { "Content-Type": "application/json" },
                                body: JSON.stringify({ rfqId: rfq.id, quoteId: q.id, supplierId: q.supplierId }),
                              });
                              const json = await res.json().catch(() => ({}));
                              if (!res.ok) {
                                setToast({
                                  tone: "err",
                                  text: json.error || (locale === "ar" ? "تعذر ترسية العرض" : "Could not award the quote"),
                                });
                                return;
                              }
                              setToast({
                                tone: "ok",
                                text:
                                  locale === "ar"
                                    ? `تمت ترسية ${rfq.rfqNo} على ${supplierName}`
                                    : `Awarded ${rfq.rfqNo} to ${supplierName}`,
                              });
                              loadData();
                            } catch {
                              setToast({
                                tone: "err",
                                text: locale === "ar" ? "تعذر الاتصال بالخادم" : "Network error",
                              });
                            }
                          }}
                          className="mt-1 px-2.5 py-1 rounded-lg bg-primary text-primary-foreground text-[11px] font-semibold"
                        >
                          {locale === "ar" ? "ترسية العرض" : "Award Quote"}
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        ) : tab === "suppliers" ? (
          <table className="w-full text-sm">
            <thead className="bg-muted/60 border-b border-border text-xs">
              <tr>
                <th className="p-3 text-start">{locale === "ar" ? "الرمز" : "Code"}</th>
                <th className="p-3 text-start">{locale === "ar" ? "المورد" : "Supplier"}</th>
                <th className="p-3 text-start">{locale === "ar" ? "التصنيف" : "Category"}</th>
                <th className="p-3 text-start">{locale === "ar" ? "المدينة" : "City"}</th>
                <th className="p-3 text-start">{locale === "ar" ? "التقييم" : "Rating"}</th>
                <th className="p-3 text-center">{locale === "ar" ? "إجراء" : "Action"}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {visibleSuppliers.map((s) => (
                <tr key={s.id} className="hover:bg-muted/30">
                  <td className="p-3 font-mono text-xs">{s.code}</td>
                  <td className="p-3 font-semibold">{locale === "ar" ? s.nameAr : s.nameEn}</td>
                  <td className="p-3">
                    <span className="px-2 py-0.5 rounded bg-secondary text-secondary-foreground text-xs">
                      {locale === "ar" ? (CATEGORY_AR[s.category] ?? s.category) : s.category}
                    </span>
                  </td>
                  <td className="p-3">{s.city ?? "-"}</td>
                  <td className="p-3">
                    <span className="inline-flex items-center gap-1 text-xs font-bold text-amber-600">
                      <Star className="h-3.5 w-3.5 fill-amber-500 text-amber-500" />
                      {s.rating}/5
                    </span>
                  </td>
                  <td className="p-3 text-center">
                    {showArchived ? (
                      <RestoreButton endpoint="/api/master/suppliers" recordId={s.id} onDone={loadData} />
                    ) : (
                      <button
                        onClick={() => setEditSupplier(s)}
                        className="inline-flex min-h-9 items-center gap-1 rounded-lg border border-border px-2 text-xs font-semibold hover:bg-muted"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                        {locale === "ar" ? "تعديل" : "Edit"}
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <table className="w-full text-sm">
            <thead className="bg-muted/60 border-b border-border text-xs">
              <tr>
                <th className="p-3 text-start">{locale === "ar" ? "الرمز" : "Code"}</th>
                <th className="p-3 text-start">{locale === "ar" ? "مقاول الباطن" : "Subcontractor"}</th>
                <th className="p-3 text-start">{locale === "ar" ? "التخصص" : "Specialty"}</th>
                <th className="p-3 text-start">{locale === "ar" ? "المدينة" : "City"}</th>
                <th className="p-3 text-start">{locale === "ar" ? "التقييم" : "Rating"}</th>
                <th className="p-3 text-center">{locale === "ar" ? "إجراء" : "Action"}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {visibleSubs.map((s) => (
                <tr key={s.id} className="hover:bg-muted/30">
                  <td className="p-3 font-mono text-xs">{s.code}</td>
                  <td className="p-3 font-semibold">{locale === "ar" ? s.nameAr : s.nameEn}</td>
                  <td className="p-3 text-xs text-muted-foreground">
                    {locale === "ar" ? s.specialtyAr : s.specialtyEn}
                  </td>
                  <td className="p-3">{s.city ?? "-"}</td>
                  <td className="p-3">
                    <span className="inline-flex items-center gap-1 text-xs font-bold text-amber-600">
                      <Star className="h-3.5 w-3.5 fill-amber-500 text-amber-500" />
                      {s.rating}/5
                    </span>
                  </td>
                  <td className="p-3 text-center">
                    {showArchived ? (
                      <RestoreButton endpoint="/api/master/subcontractors" recordId={s.id} onDone={loadData} />
                    ) : (
                      <button
                        onClick={() => setEditSub(s)}
                        className="inline-flex min-h-9 items-center gap-1 rounded-lg border border-border px-2 text-xs font-semibold hover:bg-muted"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                        {locale === "ar" ? "تعديل" : "Edit"}
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {tab !== "rfqs" && (
        <div className="flex justify-end">
          <button
            type="button"
            onClick={() => setShowArchived((v) => !v)}
            className={`h-9 rounded-lg border px-3 text-xs font-semibold ${
              showArchived ? "border-primary bg-primary/10 text-primary" : "border-border bg-card"
            }`}
          >
            {showArchived
              ? locale === "ar"
                ? "عرض النشط"
                : "Show active"
              : locale === "ar"
              ? "الأرشيف"
              : "Archived records"}
          </button>
        <span className="self-center text-[11px] text-muted-foreground">
          {locale === "ar"
            ? "الأرشيف مخفي عن القوائم افتراضياً؛ افتح زر الأرشيف لعرض السجلات المؤرشفة، ومن هناك يعيد زر استرجاع أي سجل."
            : "Archived records are hidden by default; open the Archive toggle to see them, and Restore brings any record back."}
        </span>

        </div>
      )}

      <RecordEditDialog
        open={Boolean(editSupplier)}
        titleAr={`تعديل المورد ${editSupplier?.code ?? ""}`}
        titleEn={`Edit supplier ${editSupplier?.code ?? ""}`}
        endpoint="/api/master/suppliers"
        recordId={editSupplier?.id ?? 0}
        initial={(editSupplier ?? {}) as unknown as Record<string, unknown>}
        onClose={() => setEditSupplier(null)}
        onSaved={loadData}
        fields={[
          { key: "nameAr", labelAr: "الاسم (عربي)", labelEn: "Name (Arabic)" },
          { key: "nameEn", labelAr: "الاسم (إنجليزي)", labelEn: "Name (English)" },
          {
            key: "category",
            labelAr: "التصنيف",
            labelEn: "Category",
            type: "select",
            options: [
              { value: "materials", label: "materials / مواد" },
              { value: "mep", label: "mep / كهروميكانيكا" },
              { value: "finishing", label: "finishing / تشطيب" },
              { value: "services", label: "services / خدمات" },
              { value: "equipment", label: "equipment / معدات" },
            ],
          },
          { key: "contactName", labelAr: "مسؤول التواصل", labelEn: "Contact", nullable: true },
          { key: "phone", labelAr: "الهاتف", labelEn: "Phone", nullable: true },
          { key: "email", labelAr: "البريد", labelEn: "Email", nullable: true },
          { key: "city", labelAr: "المدينة", labelEn: "City", nullable: true },
          { key: "rating", labelAr: "التقييم (١-٥)", labelEn: "Rating (1-5)", type: "number" },
        ]}
      />

      <RecordEditDialog
        open={Boolean(editSub)}
        titleAr={`تعديل مقاول الباطن ${editSub?.code ?? ""}`}
        titleEn={`Edit subcontractor ${editSub?.code ?? ""}`}
        endpoint="/api/master/subcontractors"
        recordId={editSub?.id ?? 0}
        initial={(editSub ?? {}) as unknown as Record<string, unknown>}
        onClose={() => setEditSub(null)}
        onSaved={loadData}
        fields={[
          { key: "nameAr", labelAr: "الاسم (عربي)", labelEn: "Name (Arabic)" },
          { key: "nameEn", labelAr: "الاسم (إنجليزي)", labelEn: "Name (English)" },
          { key: "specialtyAr", labelAr: "التخصص (عربي)", labelEn: "Specialty (Arabic)", nullable: true },
          { key: "specialtyEn", labelAr: "التخصص (إنجليزي)", labelEn: "Specialty (English)", nullable: true },
          { key: "contactName", labelAr: "مسؤول التواصل", labelEn: "Contact", nullable: true },
          { key: "phone", labelAr: "الهاتف", labelEn: "Phone", nullable: true },
          { key: "email", labelAr: "البريد", labelEn: "Email", nullable: true },
          { key: "city", labelAr: "المدينة", labelEn: "City", nullable: true },
          { key: "rating", labelAr: "التقييم (١-٥)", labelEn: "Rating (1-5)", type: "number" },
        ]}
      />

      <RecordEditDialog
        open={Boolean(rfqTarget)}
        titleAr={`تعديل عرض السعر ${rfqTarget?.rfqNo ?? ""}`}
        titleEn={`Edit RFQ ${rfqTarget?.rfqNo ?? ""}`}
        endpoint="/api/procurement/rfqs"
        recordId={rfqTarget?.id ?? 0}
        initial={(rfqTarget ?? {}) as unknown as Record<string, unknown>}
        onClose={() => setRfqTarget(null)}
        onSaved={loadData}
        fields={[
          {
            key: "status",
            labelAr: "الحالة",
            labelEn: "Status",
            type: "select",
            options: [
              { value: "comparing", label: "comparing / قيد المقارنة" },
              { value: "awarded", label: "awarded / مرسّى" },
              { value: "closed", label: "closed / مغلق" },
              { value: "cancelled", label: "cancelled / ملغى" },
            ],
          },
          { key: "dueDate", labelAr: "تاريخ الاستحقاق", labelEn: "Due date", type: "date", nullable: true },
        ]}
      />
    </div>
  );
}
