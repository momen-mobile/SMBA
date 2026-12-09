"use client";

import React, { useEffect, useState } from "react";
import { Building2, Edit3, Save, X, CheckCircle2, Globe, Phone, Mail, MapPin } from "lucide-react";
import { useApp } from "@/components/providers/AppProviders";
import { SmbaLoader } from "@/components/ui/SmbaLoader";

interface CompanyData {
  id: number;
  nameAr: string;
  nameEn: string;
  aboutAr: string | null;
  aboutEn: string | null;
  specializationAr: string | null;
  specializationEn: string | null;
  hqAr: string | null;
  hqEn: string | null;
  website: string | null;
  phone: string | null;
  email: string | null;
  crNumber: string | null;
  vatNumber: string | null;
  foundedYear: number | null;
  employeesRange: string | null;
  classification: string | null;
}

export default function CompanyProfilePage() {
  const { locale, t } = useApp();
  const [company, setCompany] = useState<CompanyData | null>(null);
  const [form, setForm] = useState<CompanyData | null>(null);
  const [editing, setEditing] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/company")
      .then((res) => res.json())
      .then((res) => {
        if (res.data) {
          setCompany(res.data);
          setForm(res.data);
        }
      })
      .catch(() => setError("Failed to load company profile"))
      .finally(() => setLoading(false));
  }, []);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!form) return;
    setSaving(true);
    setError(null);
    setSavedMsg(false);
    try {
      const res = await fetch("/api/company", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Failed to save");
      } else {
        setCompany(json.data);
        setForm(json.data);
        setEditing(false);
        setSavedMsg(true);
        setTimeout(() => setSavedMsg(false), 4000);
      }
    } catch {
      setError("Network error while saving");
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <div className="max-w-5xl mx-auto">
        <SmbaLoader messageAr="جاري تحميل بيانات الشركة..." messageEn="Loading company profile..." />
      </div>
    );
  }

  if (!company || !form) {
    return (
      <div className="max-w-5xl mx-auto p-8 text-center text-red-600">
        {error || "Unable to load company data."}
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      {/* Cover Hero */}
      <div className="relative rounded-2xl overflow-hidden border border-border bg-card shadow-sm">
        <div className="h-44 sm:h-52 w-full relative bg-secondary">
          <img
            src="/brand/cover.jpg"
            alt="SMBA Cover"
            className="w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-transparent" />
        </div>

        <div className="p-6 flex flex-col sm:flex-row sm:items-end justify-between gap-4 -mt-12 relative z-10">
          <div className="flex items-end gap-4">
            <img
              src="/brand/logo.png"
              alt="SMBA Logo"
              className="h-24 w-24 rounded-2xl bg-white p-1.5 border-2 border-border shadow-md object-contain"
            />
            <div className="pb-1">
              <h1 className="text-xl sm:text-2xl font-extrabold text-foreground bg-card/90 backdrop-blur px-3 py-1 rounded-lg inline-block">
                {locale === "ar" ? company.nameAr : company.nameEn}
              </h1>
              <p className="text-xs sm:text-sm text-muted-foreground mt-1 px-1">
                {t.companyPage.subtitle}
              </p>
            </div>
          </div>

          {!editing && (
            <button
              onClick={() => setEditing(true)}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-primary text-primary-foreground text-sm font-semibold hover:opacity-90 transition-opacity self-start sm:self-auto"
            >
              <Edit3 className="h-4 w-4" />
              <span>{t.companyPage.edit}</span>
            </button>
          )}
        </div>
      </div>

      {savedMsg && (
        <div className="flex items-center gap-2 p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-700 dark:text-emerald-400 text-sm font-medium">
          <CheckCircle2 className="h-4 w-4" />
          <span>{t.companyPage.saved}</span>
        </div>
      )}

      {error && (
        <div className="p-4 rounded-xl bg-red-500/10 border border-red-500/30 text-red-600 text-sm">
          {error}
        </div>
      )}

      {editing ? (
        <form
          onSubmit={handleSave}
          className="rounded-2xl border border-border bg-card p-6 space-y-5"
        >
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold mb-1.5">
                {t.companyPage.nameAr}
              </label>
              <input
                type="text"
                required
                value={form.nameAr}
                onChange={(e) => setForm({ ...form, nameAr: e.target.value })}
                className="w-full h-10 px-3 rounded-lg border border-input bg-background text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1.5">
                {t.companyPage.nameEn}
              </label>
              <input
                type="text"
                required
                dir="ltr"
                value={form.nameEn}
                onChange={(e) => setForm({ ...form, nameEn: e.target.value })}
                className="w-full h-10 px-3 rounded-lg border border-input bg-background text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1.5">
                {t.companyPage.specializationAr}
              </label>
              <input
                type="text"
                value={form.specializationAr ?? ""}
                onChange={(e) =>
                  setForm({ ...form, specializationAr: e.target.value })
                }
                className="w-full h-10 px-3 rounded-lg border border-input bg-background text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1.5">
                {t.companyPage.specializationEn}
              </label>
              <input
                type="text"
                dir="ltr"
                value={form.specializationEn ?? ""}
                onChange={(e) =>
                  setForm({ ...form, specializationEn: e.target.value })
                }
                className="w-full h-10 px-3 rounded-lg border border-input bg-background text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1.5">
                {t.companyPage.hqAr}
              </label>
              <input
                type="text"
                value={form.hqAr ?? ""}
                onChange={(e) => setForm({ ...form, hqAr: e.target.value })}
                className="w-full h-10 px-3 rounded-lg border border-input bg-background text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1.5">
                {t.companyPage.hqEn}
              </label>
              <input
                type="text"
                dir="ltr"
                value={form.hqEn ?? ""}
                onChange={(e) => setForm({ ...form, hqEn: e.target.value })}
                className="w-full h-10 px-3 rounded-lg border border-input bg-background text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1.5">
                {t.companyPage.website}
              </label>
              <input
                type="text"
                dir="ltr"
                value={form.website ?? ""}
                onChange={(e) => setForm({ ...form, website: e.target.value })}
                className="w-full h-10 px-3 rounded-lg border border-input bg-background text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1.5">
                {t.companyPage.phone}
              </label>
              <input
                type="text"
                dir="ltr"
                value={form.phone ?? ""}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                className="w-full h-10 px-3 rounded-lg border border-input bg-background text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1.5">
                {t.companyPage.email}
              </label>
              <input
                type="email"
                dir="ltr"
                value={form.email ?? ""}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                className="w-full h-10 px-3 rounded-lg border border-input bg-background text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1.5">
                {t.companyPage.crNumber}
              </label>
              <input
                type="text"
                dir="ltr"
                value={form.crNumber ?? ""}
                onChange={(e) => setForm({ ...form, crNumber: e.target.value })}
                className="w-full h-10 px-3 rounded-lg border border-input bg-background text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1.5">
                {t.companyPage.vatNumber}
              </label>
              <input
                type="text"
                dir="ltr"
                value={form.vatNumber ?? ""}
                onChange={(e) => setForm({ ...form, vatNumber: e.target.value })}
                className="w-full h-10 px-3 rounded-lg border border-input bg-background text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1.5">
                {t.companyPage.employeesRange}
              </label>
              <input
                type="text"
                dir="ltr"
                value={form.employeesRange ?? ""}
                onChange={(e) =>
                  setForm({ ...form, employeesRange: e.target.value })
                }
                className="w-full h-10 px-3 rounded-lg border border-input bg-background text-sm"
              />
            </div>
            <div className="md:col-span-2">
              <label className="block text-xs font-semibold mb-1.5">
                {t.companyPage.aboutAr}
              </label>
              <textarea
                rows={3}
                value={form.aboutAr ?? ""}
                onChange={(e) => setForm({ ...form, aboutAr: e.target.value })}
                className="w-full p-3 rounded-lg border border-input bg-background text-sm"
              />
            </div>
            <div className="md:col-span-2">
              <label className="block text-xs font-semibold mb-1.5">
                {t.companyPage.aboutEn}
              </label>
              <textarea
                rows={3}
                dir="ltr"
                value={form.aboutEn ?? ""}
                onChange={(e) => setForm({ ...form, aboutEn: e.target.value })}
                className="w-full p-3 rounded-lg border border-input bg-background text-sm"
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => {
                setForm(company);
                setEditing(false);
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-border text-sm font-medium hover:bg-muted"
            >
              <X className="h-4 w-4" />
              <span>{t.companyPage.cancel}</span>
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-primary text-primary-foreground text-sm font-semibold hover:opacity-90 disabled:opacity-50"
            >
              <Save className="h-4 w-4" />
              <span>{saving ? "..." : t.companyPage.save}</span>
            </button>
          </div>
        </form>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="md:col-span-2 rounded-2xl border border-border bg-card p-6 space-y-4">
            <h2 className="font-bold text-base flex items-center gap-2">
              <Building2 className="h-4 w-4 text-primary" />
              {locale === "ar" ? "نبذة وتخصص الشركة" : "About & Specialization"}
            </h2>
            <p className="text-sm leading-relaxed text-foreground/90">
              {locale === "ar" ? company.aboutAr : company.aboutEn}
            </p>
            <div className="p-3 rounded-xl bg-muted/50 border border-border text-sm">
              <span className="font-semibold">
                {locale === "ar" ? "التخصص: " : "Specialization: "}
              </span>
              {locale === "ar" ? company.specializationAr : company.specializationEn}
            </div>
          </div>

          <div className="rounded-2xl border border-border bg-card p-6 space-y-3 text-sm">
            <div className="flex items-center gap-2.5">
              <MapPin className="h-4 w-4 text-muted-foreground shrink-0" />
              <span>{locale === "ar" ? company.hqAr : company.hqEn}</span>
            </div>
            <div className="flex items-center gap-2.5">
              <Globe className="h-4 w-4 text-muted-foreground shrink-0" />
              <span dir="ltr">{company.website}</span>
            </div>
            <div className="flex items-center gap-2.5">
              <Phone className="h-4 w-4 text-muted-foreground shrink-0" />
              <span dir="ltr">{company.phone}</span>
            </div>
            <div className="flex items-center gap-2.5">
              <Mail className="h-4 w-4 text-muted-foreground shrink-0" />
              <span dir="ltr">{company.email}</span>
            </div>
            <div className="pt-3 border-t border-border space-y-1.5 text-xs text-muted-foreground">
              <div>
                {t.companyPage.crNumber}:{" "}
                <span className="font-mono text-foreground">{company.crNumber}</span>
              </div>
              <div>
                {t.companyPage.vatNumber}:{" "}
                <span className="font-mono text-foreground">{company.vatNumber}</span>
              </div>
              <div>
                {t.companyPage.employeesRange}:{" "}
                <span className="font-mono text-foreground">{company.employeesRange}</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Org Chart & Print Header Preview (T2.1) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-2xl border border-border bg-card p-6 space-y-4">
          <h2 className="font-bold text-base">
            {locale === "ar" ? "الهيكل التنظيمي المعتمد" : "Organization Chart"}
          </h2>
          <div className="space-y-3 text-xs">
            <div className="p-3 rounded-xl bg-primary text-primary-foreground text-center font-bold">
              {locale === "ar" ? "المدير العام — محمد غياث صهيب حافظ" : "General Manager — Mohammed Ghiyath Hafez"}
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {[
                { ar: "إدارة المشاريع (PMO)", en: "Projects Management" },
                { ar: "مديرو المشاريع", en: "Project Managers" },
                { ar: "مهندسو المواقع", en: "Site Engineers" },
                { ar: "المالية والمستخلصات", en: "Finance & IPC" },
                { ar: "المشتريات والعقود", en: "Procurement" },
                { ar: "الموارد البشرية", en: "Human Resources" },
              ].map((dept) => (
                <div
                  key={dept.en}
                  className="p-2.5 rounded-xl bg-secondary text-secondary-foreground text-center font-semibold border border-border"
                >
                  {locale === "ar" ? dept.ar : dept.en}
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-border bg-card p-6 space-y-4">
          <h2 className="font-bold text-base">
            {locale === "ar" ? "معاينة ترويسة الطباعة الرسمية (PDF)" : "Official Print / PDF Header Preview"}
          </h2>
          <div className="rounded-xl border-2 border-dashed border-border p-4 bg-white text-slate-900 space-y-2">
            <div className="flex items-center justify-between gap-4 border-b border-slate-200 pb-3">
              <div className="flex items-center gap-3">
                <img src="/brand/logo.png" alt="Logo" className="h-12 w-12 object-contain" />
                <div>
                  <div className="font-bold text-sm">{company.nameAr}</div>
                  <div className="text-[11px] text-slate-600">{company.nameEn}</div>
                </div>
              </div>
              <div className="text-[10px] text-end text-slate-600 font-mono">
                <div>CR: {company.crNumber}</div>
                <div>VAT: {company.vatNumber}</div>
              </div>
            </div>
            <div className="text-[11px] text-slate-500 text-center pt-1">
              {locale === "ar"
                ? "تُعتمد هذه الترويسة في عروض الأسعار، المستخلصات، التقارير اليومية، والخطابات الرسمية"
                : "Used on all printed quotations, IPCs, daily reports, and official letters"}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
