"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Users, Plus, Search, Lock, Archive, Pencil } from "lucide-react";
import { RecordEditDialog, RestoreButton } from "@/components/crud/RecordEditDialog";
import { useApp } from "@/components/providers/AppProviders";
import { SmbaLoader } from "@/components/ui/SmbaLoader";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";

interface ClientRow {
  id: number;
  code: string;
  nameAr: string;
  nameEn: string;
  sector: string;
  contactName: string | null;
  phone: string | null;
  email: string | null;
  city: string | null;
  vatNumber: string | null;
  notes: string | null;
}

export default function ClientsPage() {
  const { locale, user, showToast } = useApp();
  const [clients, setClients] = useState<ClientRow[]>([]);
  const [search, setSearch] = useState("");
  const [sectorFilter, setSectorFilter] = useState("all");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [unauth, setUnauth] = useState(false);
  const [archiveTarget, setArchiveTarget] = useState<ClientRow | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [showArchived, setShowArchived] = useState(false);
  const [editTarget, setEditTarget] = useState<ClientRow | null>(null);
  const [form, setForm] = useState({
    code: "",
    nameAr: "",
    nameEn: "",
    sector: "private",
    contactName: "",
    phone: "",
    email: "",
    vatNumber: "",
    city: "الرياض",
  });

  async function loadClients() {
    setLoading(true);
    try {
      const res = await fetch(`/api/master/clients${showArchived ? "?archived=1" : ""}`);
      if (res.status === 401) {
        setUnauth(true);
        return;
      }
      const json = await res.json();
      setClients(json.data ?? []);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadClients();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showArchived]);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);
    if (!form.code.trim() || !form.nameAr.trim() || !form.nameEn.trim()) {
      const msg = locale === "ar" ? "يرجى تعبئة الرمز والاسم بالعربية والإنجليزية" : "Code, AR & EN names are required";
      setFormError(msg);
      showToast(msg, "error");
      return;
    }
    setSaving(true);
    try {
      const res = await fetch("/api/master/clients", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const json = await res.json();
      if (res.ok) {
        showToast(locale === "ar" ? "تم حفظ العميل بنجاح" : "Client saved successfully");
        setShowForm(false);
        setForm({
          code: "",
          nameAr: "",
          nameEn: "",
          sector: "private",
          contactName: "",
          phone: "",
          email: "",
          vatNumber: "",
          city: "الرياض",
        });
        loadClients();
      } else {
        const msg = json.error || "تعذر حفظ العميل";
        setFormError(msg);
        showToast(msg, "error");
      }
    } finally {
      setSaving(false);
    }
  }

  async function confirmArchive() {
    if (!archiveTarget) return;
    const res = await fetch(`/api/master/clients?id=${archiveTarget.id}`, { method: "DELETE" });
    if (res.ok) {
      showToast(locale === "ar" ? "تمت أرشفة العميل بنجاح" : "Client archived");
      setArchiveTarget(null);
      loadClients();
    } else {
      showToast(locale === "ar" ? "تعذر أرشفة العميل" : "Failed to archive", "error");
    }
  }

  if (unauth) {
    return (
      <div className="max-w-3xl mx-auto rounded-2xl border border-border bg-card p-8 text-center space-y-4">
        <Lock className="h-10 w-10 mx-auto text-accent" />
        <h1 className="text-lg font-bold">
          {locale === "ar" ? "يرجى تسجيل الدخول لعرض سجل العملاء" : "Sign in to view Client Registry"}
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

  const filtered = clients.filter((c) => {
    const matchesSector = sectorFilter === "all" || c.sector === sectorFilter;
    const q = search.trim().toLowerCase();
    const matchesSearch =
      !q ||
      c.nameAr.toLowerCase().includes(q) ||
      c.nameEn.toLowerCase().includes(q) ||
      c.code.toLowerCase().includes(q) ||
      (c.city ?? "").toLowerCase().includes(q);
    return matchesSector && matchesSearch;
  });

  const canCreate = user && user.roleCode !== "ClientViewer" && user.roleCode !== "SiteEngineer";

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold flex items-center gap-2">
            <Users className="h-6 w-6 text-primary" />
            <span>{locale === "ar" ? "سجل العملاء" : "Client Registry"}</span>
          </h1>
          <p className="text-sm text-muted-foreground">
            {locale === "ar"
              ? "العملاء من القطاع الخاص وشبه الحكومي والحكومي"
              : "Private, semi-government, and government clients"}
          </p>
        </div>

        {canCreate && (
          <button
            onClick={() => setShowForm((v) => !v)}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-primary text-primary-foreground text-sm font-semibold"
          >
            <Plus className="h-4 w-4" />
            <span>{locale === "ar" ? "عميل جديد" : "New Client"}</span>
          </button>
        )}
      </div>

      {showForm && (
        <form
          onSubmit={handleCreate}
          noValidate
          className="rounded-2xl border border-border bg-card p-5 space-y-3"
        >
          {formError && (
            <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-red-600 text-xs font-semibold">
              {formError}
            </div>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <input
            placeholder={locale === "ar" ? "الرمز (مثال CL-011)" : "Code (e.g. CL-011)"}
            value={form.code}
            onChange={(e) => setForm({ ...form, code: e.target.value })}
            className="h-10 px-3 rounded-lg border border-input bg-background text-sm"
          />
          <input
            placeholder={locale === "ar" ? "الاسم بالعربية" : "Name (AR)"}
            value={form.nameAr}
            onChange={(e) => setForm({ ...form, nameAr: e.target.value })}
            className="h-10 px-3 rounded-lg border border-input bg-background text-sm"
          />
          <input
            dir="ltr"
            placeholder={locale === "ar" ? "الاسم بالإنجليزية" : "Name (EN)"}
            value={form.nameEn}
            onChange={(e) => setForm({ ...form, nameEn: e.target.value })}
            className="h-10 px-3 rounded-lg border border-input bg-background text-sm"
          />
          <select
            value={form.sector}
            onChange={(e) => setForm({ ...form, sector: e.target.value })}
            className="h-10 px-3 rounded-lg border border-input bg-background text-sm"
          >
            <option value="private">{locale === "ar" ? "قطاع خاص" : "Private"}</option>
            <option value="semi_gov">{locale === "ar" ? "شبه حكومي" : "Semi-Gov"}</option>
            <option value="government">{locale === "ar" ? "حكومي" : "Government"}</option>
          </select>
          <input
            placeholder={locale === "ar" ? "مسؤول التواصل" : "Contact Name"}
            value={form.contactName}
            onChange={(e) => setForm({ ...form, contactName: e.target.value })}
            className="h-10 px-3 rounded-lg border border-input bg-background text-sm"
          />
          <input
            dir="ltr"
            placeholder={locale === "ar" ? "الهاتف" : "Phone"}
            value={form.phone}
            onChange={(e) => setForm({ ...form, phone: e.target.value })}
            className="h-10 px-3 rounded-lg border border-input bg-background text-sm"
          />
          <input
            dir="ltr"
            type="email"
            placeholder={locale === "ar" ? "البريد الإلكتروني" : "Email"}
            value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
            className="h-10 px-3 rounded-lg border border-input bg-background text-sm"
          />
          <input
            dir="ltr"
            placeholder={locale === "ar" ? "الرقم الضريبي (15 رقماً)" : "VAT number (15 digits)"}
            value={form.vatNumber}
            onChange={(e) => setForm({ ...form, vatNumber: e.target.value })}
            className="h-10 px-3 rounded-lg border border-input bg-background text-sm"
          />
          <input
            placeholder={locale === "ar" ? "المدينة" : "City"}
            value={form.city}
            onChange={(e) => setForm({ ...form, city: e.target.value })}
            className="h-10 px-3 rounded-lg border border-input bg-background text-sm"
          />
          <button
            type="submit"
            disabled={saving}
            className="h-10 rounded-lg bg-primary text-primary-foreground text-sm font-semibold disabled:opacity-50"
          >
            {saving ? (locale === "ar" ? "جاري الحفظ..." : "Saving...") : locale === "ar" ? "حفظ العميل" : "Save Client"}
          </button>
          </div>
        </form>
      )}

      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-60 max-w-sm">
          <Search className="h-4 w-4 absolute top-1/2 -translate-y-1/2 start-3 text-muted-foreground" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={locale === "ar" ? "بحث عن عميل..." : "Search clients..."}
            className="w-full h-10 ps-9 pe-3 rounded-xl border border-border bg-card text-sm"
          />
        </div>
        <select
          value={sectorFilter}
          onChange={(e) => setSectorFilter(e.target.value)}
          className="h-10 px-3 rounded-xl border border-border bg-card text-sm"
        >
          <option value="all">{locale === "ar" ? "جميع القطاعات" : "All Sectors"}</option>
          <option value="private">{locale === "ar" ? "قطاع خاص" : "Private"}</option>
          <option value="semi_gov">{locale === "ar" ? "شبه حكومي" : "Semi-Gov"}</option>
          <option value="government">{locale === "ar" ? "حكومي" : "Government"}</option>
        </select>
        <button
          type="button"
          onClick={() => setShowArchived((v) => !v)}
          className={`h-10 rounded-xl border px-3 text-sm font-semibold ${
            showArchived ? "border-primary bg-primary/10 text-primary" : "border-border bg-card"
          }`}
        >
          {showArchived
            ? locale === "ar"
              ? "عرض النشط"
              : "Show active"
            : locale === "ar"
            ? "الأرشيف"
            : "Archived"}
        </button>
        <span className="self-center text-[11px] text-muted-foreground">
          {locale === "ar"
            ? "الأرشيف مخفي عن القوائم افتراضياً؛ افتح زر الأرشيف لعرض السجلات المؤرشفة، ومن هناك يعيد زر استرجاع أي سجل."
            : "Archived records are hidden by default; open the Archive toggle to see them, and Restore brings any record back."}
        </span>

      </div>

      <div className="rounded-2xl border border-border bg-card overflow-x-auto">
        {loading ? (
          <SmbaLoader compact messageAr="جاري تحميل سجل العملاء..." messageEn="Loading clients..." />
        ) : (
          <table className="w-full text-sm">
            <thead className="bg-muted/60 border-b border-border text-xs">
              <tr>
                <th className="p-3 text-start">{locale === "ar" ? "الرمز" : "Code"}</th>
                <th className="p-3 text-start">{locale === "ar" ? "العميل" : "Client"}</th>
                <th className="p-3 text-start">{locale === "ar" ? "القطاع" : "Sector"}</th>
                <th className="p-3 text-start">{locale === "ar" ? "مسؤول التواصل" : "Contact"}</th>
                <th className="p-3 text-start">{locale === "ar" ? "المدينة" : "City"}</th>
                <th className="p-3 text-start">{locale === "ar" ? "الهاتف" : "Phone"}</th>
                {canCreate && <th className="p-3 text-center">{locale === "ar" ? "إجراء" : "Action"}</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {filtered.map((c) => (
                <tr key={c.id} className="hover:bg-muted/30">
                  <td className="p-3 font-mono text-xs">{c.code}</td>
                  <td className="p-3 font-semibold">{locale === "ar" ? c.nameAr : c.nameEn}</td>
                  <td className="p-3">
                    <span className="px-2 py-0.5 rounded-full bg-secondary text-secondary-foreground text-xs">
                      {c.sector === "private"
                        ? locale === "ar"
                          ? "خاص"
                          : "Private"
                        : c.sector === "government"
                        ? locale === "ar"
                          ? "حكومي"
                          : "Gov"
                        : locale === "ar"
                        ? "شبه حكومي"
                        : "Semi-Gov"}
                    </span>
                  </td>
                  <td className="p-3 text-muted-foreground">{c.contactName ?? "-"}</td>
                  <td className="p-3">{c.city ?? "-"}</td>
                  <td className="p-3 font-mono text-xs" dir="ltr">
                    {c.phone ?? "-"}
                  </td>
                  {canCreate && (
                    <td className="p-3 text-center">
                      <div className="inline-flex items-center gap-1">
                        {showArchived ? (
                          <RestoreButton
                            endpoint="/api/master/clients"
                            recordId={c.id}
                            restorePatch={{ isActive: true }}
                            onDone={loadClients}
                          />
                        ) : (
                          <>
                            <button
                              onClick={() => setEditTarget(c)}
                              title={locale === "ar" ? "تعديل العميل" : "Edit client"}
                              className="inline-flex min-h-9 items-center gap-1 rounded-lg border border-border px-2 text-xs font-semibold hover:bg-muted"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                              {locale === "ar" ? "تعديل" : "Edit"}
                            </button>
                            <button
                              onClick={() => setArchiveTarget(c)}
                              title={locale === "ar" ? "أرشفة" : "Archive"}
                              className="p-1.5 rounded-lg hover:bg-red-500/10 text-red-600"
                            >
                              <Archive className="h-4 w-4" />
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      <RecordEditDialog
        open={Boolean(editTarget)}
        titleAr={`تعديل العميل ${editTarget?.code ?? ""}`}
        titleEn={`Edit client ${editTarget?.code ?? ""}`}
        endpoint="/api/master/clients"
        recordId={editTarget?.id ?? 0}
        initial={(editTarget ?? {}) as unknown as Record<string, unknown>}
        onClose={() => setEditTarget(null)}
        onSaved={loadClients}
        fields={[
          { key: "nameAr", labelAr: "الاسم (عربي)", labelEn: "Name (Arabic)" },
          { key: "nameEn", labelAr: "الاسم (إنجليزي)", labelEn: "Name (English)" },
          {
            key: "sector",
            labelAr: "القطاع",
            labelEn: "Sector",
            type: "select",
            options: [
              { value: "private", label: locale === "ar" ? "خاص" : "Private" },
              { value: "government", label: locale === "ar" ? "حكومي" : "Government" },
              { value: "semi_gov", label: locale === "ar" ? "شبه حكومي" : "Semi-Gov" },
            ],
          },
          { key: "vatNumber", labelAr: "الرقم الضريبي", labelEn: "VAT number", nullable: true, hintAr: "15 رقماً يبدأ وينتهي بـ 3", hintEn: "15 digits starting and ending with 3" },
          { key: "contactName", labelAr: "مسؤول التواصل", labelEn: "Contact", nullable: true },
          { key: "phone", labelAr: "الهاتف", labelEn: "Phone", nullable: true },
          { key: "email", labelAr: "البريد", labelEn: "Email", nullable: true },
          { key: "city", labelAr: "المدينة", labelEn: "City", nullable: true },
          { key: "notes", labelAr: "ملاحظات", labelEn: "Notes", type: "textarea", nullable: true },
        ]}
      />

      <ConfirmDialog
        open={Boolean(archiveTarget)}
        title={locale === "ar" ? "تأكيد أرشفة العميل" : "Archive Client"}
        message={
          locale === "ar"
            ? `هل تريد أرشفة العميل "${archiveTarget?.nameAr ?? ""}"؟`
            : `Archive client "${archiveTarget?.nameEn ?? ""}"?`
        }
        onCancel={() => setArchiveTarget(null)}
        onConfirm={confirmArchive}
      />
    </div>
  );
}
