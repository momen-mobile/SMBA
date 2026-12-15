"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { FolderOpen, Search, ExternalLink, Plus, Mail, Lock, Pencil } from "lucide-react";
import { useApp } from "@/components/providers/AppProviders";
import { SmbaLoader } from "@/components/ui/SmbaLoader";
import { translateDocCategory } from "@/lib/i18n";
import { formatNumber, formatGregorianDate } from "@/lib/dates";
import { useProjectFromQuery } from "@/lib/use-project-query";
import { redirectIfUnauthorized } from "@/lib/unauth";

interface DocRow {
  id: number;
  projectId: number | null;
  category: string;
  titleAr: string;
  titleEn: string;
  serialNo: string | null;
  revision: string | null;
  driveUrl: string | null;
  tags: string | null;
  openCount: number;
  project?: { id?: number; code: string; nameAr: string } | null;
}

interface CorrRow {
  id: number;
  direction: string;
  serialNo: string;
  subjectAr: string;
  subjectEn: string;
  partyName: string;
  letterDate: string;
  driveUrl: string | null;
  status: string;
  project?: { id?: number; code: string } | null;
}

export default function DocumentsPage() {
  const { locale, user, showToast } = useApp();
  // Read-only roles get no write controls: the client viewer can read documents,
  // but must not see add/edit/open-tracking actions at all.
  const canWrite = !!user && (user.roleCode === "GeneralManager" ||
    (user.roleCode !== "ClientViewer" && user.permissions.includes("documents:view")));
  const [tab, setTab] = useState<"docs" | "letters">("docs");
  const [docs, setDocs] = useState<DocRow[]>([]);
  const [letters, setLetters] = useState<CorrRow[]>([]);
  const [editLetter, setEditLetter] = useState<CorrRow | null>(null);
  const [letterForm, setLetterForm] = useState({ subjectAr: "", subjectEn: "", partyName: "" });
  const [letterError, setLetterError] = useState<string | null>(null);
  const [letterSaving, setLetterSaving] = useState(false);

  function openLetterEdit(l: CorrRow) {
    setEditLetter(l);
    setLetterError(null);
    setLetterForm({ subjectAr: l.subjectAr, subjectEn: l.subjectEn, partyName: l.partyName });
  }

  async function saveLetter() {
    if (!editLetter) return;
    setLetterSaving(true);
    setLetterError(null);
    try {
      const res = await fetch("/api/documents", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ letterId: editLetter.id, ...letterForm }),
      });
      const json = await res.json();
      if (!res.ok) {
        setLetterError(json.error ?? "تعذر الحفظ");
        return;
      }
      setEditLetter(null);
      loadData();
    } catch {
      setLetterError("تعذر الاتصال بالخادم");
    } finally {
      setLetterSaving(false);
    }
  }
  const [projects, setProjects] = useState<{ id: number; code: string; nameAr: string }[]>([]);
  const [search, setSearch] = useState("");
  const [catFilter, setCatFilter] = useState("all");
  const [unauth, setUnauth] = useState(false);
  const [loading, setLoading] = useState(true);
  const [showAdd, setShowAdd] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [projectFromQuery, setProjectFromQuery] = useProjectFromQuery();
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    kind: "correspondence",
    projectId: "",
    category: "contract",
    direction: "outgoing",
    titleAr: "",
    titleEn: "",
    partyName: "",
    driveUrl: "https://drive.google.com/drive/folders/smba-demo",
  });

  async function loadData() {
    setLoading(true);
    try {
      const res = await fetch("/api/documents");
      if (redirectIfUnauthorized(res)) return;
      if (res.status === 401) {
        setUnauth(true);
        return;
      }
      const json = await res.json();
      setDocs(json.documents ?? []);
      setLetters(json.correspondence ?? []);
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
    if (!canWrite) return;
    setFormError(null);
    if (!form.titleAr.trim()) {
      setFormError(locale === "ar" ? "العنوان بالعربية مطلوب" : "The Arabic title is required");
      return;
    }
    if (!form.titleEn.trim()) {
      setFormError(locale === "ar" ? "العنوان بالإنجليزية مطلوب" : "The English title is required");
      return;
    }
    if (!form.projectId) {
      setFormError(locale === "ar" ? "اختر المشروع قبل الحفظ" : "Pick a project before saving");
      return;
    }
    setSaving(true);
    try {
      const res = await fetch("/api/documents", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setFormError(json.error || (locale === "ar" ? "تعذر حفظ الوثيقة" : "Could not save the document"));
        return;
      }
      const serial = json?.serialNo ?? json?.data?.serialNo ?? "";
      showToast(
        locale === "ar"
          ? form.kind === "correspondence"
            ? `تم حفظ الخطاب برقم ${serial}`
            : `تم حفظ الوثيقة برقم ${serial}`
          : `Saved with number ${serial}`
      );
      setShowAdd(false);
      setForm((f) => ({ ...f, titleAr: "", titleEn: "", partyName: "" }));
      // Land the user on the tab where the record actually went, so the new row is visible.
      setTab(form.kind === "correspondence" ? "letters" : "docs");
      loadData();
    } catch {
      setFormError(locale === "ar" ? "تعذر الاتصال بالخادم" : "Network error");
    } finally {
      setSaving(false);
    }
  }

  async function trackOpen(docId: number) {
    if (!canWrite) return;
    await fetch("/api/documents", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ docId }),
    });
    loadData();
  }

  if (unauth) {
    return (
      <div className="max-w-3xl mx-auto rounded-2xl border border-border bg-card p-8 text-center space-y-4">
        <Lock className="h-10 w-10 mx-auto text-accent" />
        <Link href="/login" className="inline-flex px-5 py-2 rounded-xl bg-primary text-primary-foreground text-sm font-semibold">
          {locale === "ar" ? "تسجيل الدخول" : "Sign In"}
        </Link>
      </div>
    );
  }

  const q = search.trim().toLowerCase();
  const filteredDocs = docs.filter((d) => !projectFromQuery || String(d.project?.id ?? d.projectId) === projectFromQuery).filter(
    (d) =>
      (catFilter === "all" || d.category === catFilter) &&
      (!q ||
        d.titleAr.toLowerCase().includes(q) ||
        d.titleEn.toLowerCase().includes(q) ||
        (d.serialNo ?? "").toLowerCase().includes(q) ||
        (d.tags ?? "").toLowerCase().includes(q))
  );
  const filteredLetters = letters.filter((l) => !projectFromQuery || String(l.project?.id) === projectFromQuery).filter(
    (l) =>
      !q ||
      l.serialNo.toLowerCase().includes(q) ||
      l.subjectAr.toLowerCase().includes(q) ||
      l.partyName.toLowerCase().includes(q)
  );

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold flex items-center gap-2">
            <FolderOpen className="h-6 w-6 text-primary" />
            <span>{locale === "ar" ? "مستودع الوثائق والمراسلات" : "Document Hub & Serial Correspondence"}</span>
          </h1>
          <p className="text-sm text-muted-foreground">
            {locale === "ar"
              ? "أرشفة موحدة لكل مشروع مع ترقيم مسلسل للخطابات الصادرة والواردة وروابط Google Drive وسجل الفتح"
              : "Unified per-project archive, serial-numbered letters, Google Drive links & open tracking"}
          </p>
        </div>

        {canWrite && (
          <button onClick={() => setShowAdd((v) => !v)} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-primary text-primary-foreground text-sm font-semibold self-start">
            <Plus className="h-4 w-4" />
            <span>{locale === "ar" ? "إضافة وثيقة / خطاب" : "Add Document / Letter"}</span>
          </button>
        )}
      </div>

      {canWrite && showAdd && (
        <form onSubmit={handleCreate} className="rounded-2xl border border-border bg-card p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <select value={form.kind} onChange={(e) => setForm({ ...form, kind: e.target.value })} className="h-10 px-3 rounded-lg border border-input bg-background text-sm">
            <option value="correspondence">{locale === "ar" ? "خطاب مسلسل (صادر/وارد)" : "Serial Letter"}</option>
            <option value="document">{locale === "ar" ? "وثيقة مشروع" : "Project Document"}</option>
          </select>
          <select value={form.projectId} onChange={(e) => setForm({ ...form, projectId: e.target.value })} className="h-10 px-3 rounded-lg border border-input bg-background text-sm">
            {projects.map((p) => (
              <option key={p.id} value={p.id}>{p.code}</option>
            ))}
          </select>
          {form.kind === "correspondence" ? (
            <select value={form.direction} onChange={(e) => setForm({ ...form, direction: e.target.value })} className="h-10 px-3 rounded-lg border border-input bg-background text-sm">
              <option value="outgoing">{locale === "ar" ? "صادر (SMBA-OUT)" : "Outgoing"}</option>
              <option value="incoming">{locale === "ar" ? "وارد (SMBA-IN)" : "Incoming"}</option>
            </select>
          ) : (
            <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className="h-10 px-3 rounded-lg border border-input bg-background text-sm">
              <option value="contract">Contract</option>
              <option value="drawing">Drawing</option>
              <option value="submittal">Submittal</option>
              <option value="handover">Handover</option>
            </select>
          )}
          <input required placeholder={locale === "ar" ? "العنوان / الموضوع (عربي)" : "Title (AR)"} value={form.titleAr} onChange={(e) => setForm({ ...form, titleAr: e.target.value })} className="h-10 px-3 rounded-lg border border-input bg-background text-sm" />
          <input required dir="ltr" placeholder={locale === "ar" ? "العنوان (إنجليزي)" : "Title (EN)"} value={form.titleEn} onChange={(e) => setForm({ ...form, titleEn: e.target.value })} className="h-10 px-3 rounded-lg border border-input bg-background text-sm" />
          <input dir="ltr" placeholder="Google Drive URL" value={form.driveUrl} onChange={(e) => setForm({ ...form, driveUrl: e.target.value })} className="h-10 px-3 rounded-lg border border-input bg-background text-sm lg:col-span-2" />
          <button type="submit" disabled={saving} className="h-10 rounded-lg bg-primary text-primary-foreground text-sm font-semibold disabled:opacity-60">
            {saving
              ? locale === "ar"
                ? "جارٍ الحفظ…"
                : "Saving…"
              : locale === "ar"
              ? "حفظ وتوليد الرقم"
              : "Save & Generate Serial"}
          </button>
          {formError && (
            <div className="sm:col-span-2 lg:col-span-4 rounded-lg bg-red-500/10 border border-red-500/30 p-2 text-xs font-semibold text-red-700">
              {formError}
            </div>
          )}
        </form>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="bg-card border border-border p-1 rounded-xl flex gap-1">
          <button
            onClick={() => setTab("letters")}
            className="px-3 py-1.5 rounded-lg text-xs font-semibold border border-border hover:bg-muted"
            title={locale === "ar" ? "الخطابات تُعدَّل من تبويب المراسلات المسلسلة" : "Letters are edited in the serial correspondence tab"}
          >
            {locale === "ar" ? "تعديل خطاب" : "Edit a letter"}
          </button>
          <button onClick={() => setTab("docs")} className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${tab === "docs" ? "bg-primary text-primary-foreground" : "hover:bg-muted"}`}>
            {locale === "ar" ? `الوثائق والمخططات (${formatNumber(filteredDocs.length, locale)})` : `Documents (${filteredDocs.length})`}
          </button>
          <button onClick={() => setTab("letters")} className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 ${tab === "letters" ? "bg-primary text-primary-foreground" : "hover:bg-muted"}`}>
            <Mail className="h-3.5 w-3.5" />
            <span>{locale === "ar" ? `المراسلات المسلسلة (${formatNumber(filteredLetters.length, locale)})` : `Serial Letters (${filteredLetters.length})`}</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {tab === "docs" && (
            <select value={catFilter} onChange={(e) => setCatFilter(e.target.value)} className="h-10 px-3 rounded-xl border border-border bg-card text-xs font-semibold">
              <option value="all">{locale === "ar" ? "جميع التصنيفات" : "All Categories"}</option>
              <option value="contract">{translateDocCategory("contract", locale)}</option>
              <option value="drawing">{translateDocCategory("drawing", locale)}</option>
              <option value="submittal">{translateDocCategory("submittal", locale)}</option>
              <option value="ipc">{translateDocCategory("ipc", locale)}</option>
              <option value="handover">{translateDocCategory("handover", locale)}</option>
              <option value="minutes">{translateDocCategory("minutes", locale)}</option>
            </select>
          )}
          <div className="relative w-64">
            <Search className="h-4 w-4 absolute top-1/2 -translate-y-1/2 start-3 text-muted-foreground" />
            <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder={locale === "ar" ? "بحث في الوثائق والخطابات..." : "Search docs & letters..."} className="w-full h-10 ps-9 pe-3 rounded-xl border border-border bg-card text-sm" />
          </div>
        </div>
      </div>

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
          <SmbaLoader compact messageAr="جاري تحميل الوثائق والمراسلات..." messageEn="Loading documents & letters..." />
        ) : tab === "docs" ? (
          <table className="w-full text-xs">
            <thead className="bg-muted/60 border-b border-border">
              <tr>
                <th className="p-3 text-start">{locale === "ar" ? "الرقم المسلسل" : "Serial"}</th>
                <th className="p-3 text-start">{locale === "ar" ? "الوثيقة" : "Document"}</th>
                <th className="p-3 text-start">{locale === "ar" ? "التصنيف" : "Category"}</th>
                <th className="p-3 text-start">{locale === "ar" ? "الإصدار" : "Rev"}</th>
                <th className="p-3 text-center">{locale === "ar" ? "مرات الفتح" : "Opens"}</th>
                <th className="p-3 text-center">Google Drive</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {filteredDocs.map((d) => (
                <tr key={d.id} className="hover:bg-muted/30">
                  <td className="p-3 font-mono">{d.serialNo}</td>
                  <td className="p-3 font-semibold">{locale === "ar" ? d.titleAr : d.titleEn}</td>
                  <td className="p-3"><span className="px-2 py-0.5 rounded bg-secondary text-secondary-foreground">{translateDocCategory(d.category, locale)}</span></td>
                  <td className="p-3 font-mono">{d.revision}</td>
                  <td className="p-3 text-center font-mono">{formatNumber(d.openCount, locale)}</td>
                  <td className="p-3 text-center">
                    {d.driveUrl && (
                      <a href={d.driveUrl} target="_blank" rel="noreferrer" onClick={() => trackOpen(d.id)} className="inline-flex items-center gap-1 text-primary hover:underline font-semibold">
                        <ExternalLink className="h-3.5 w-3.5" />
                        <span>{locale === "ar" ? "درايف" : "Drive"}</span>
                      </a>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <table className="w-full text-xs">
            <thead className="bg-muted/60 border-b border-border">
              <tr>
                <th className="p-3 text-start">{locale === "ar" ? "الرقم المسلسل" : "Serial No."}</th>
                <th className="p-3 text-start">{locale === "ar" ? "النوع" : "Direction"}</th>
                <th className="p-3 text-start">{locale === "ar" ? "الموضوع" : "Subject"}</th>
                <th className="p-3 text-start">{locale === "ar" ? "الجهة" : "Party"}</th>
                <th className="p-3 text-start">{locale === "ar" ? "التاريخ" : "Date"}</th>
                <th className="p-3 text-center">{locale === "ar" ? "درايف" : "Drive"}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {filteredLetters.map((l) => (
                <tr key={l.id} className="hover:bg-muted/30">
                  <td className="p-3 font-mono font-bold">{l.serialNo}</td>
                  <td className="p-3">
                    <span className={`px-2 py-0.5 rounded font-semibold ${l.direction === "outgoing" ? "bg-blue-500/15 text-blue-700" : "bg-amber-500/15 text-amber-700"}`}>
                      {l.direction === "outgoing" ? (locale === "ar" ? "صادر" : "OUT") : (locale === "ar" ? "وارد" : "IN")}
                    </span>
                  </td>
                  <td className="p-3 font-semibold">{locale === "ar" ? l.subjectAr : l.subjectEn}</td>
                  <td className="p-3">{l.partyName}</td>
                  <td className="p-3 font-mono">{formatGregorianDate(l.letterDate, locale)}</td>
                  <td className="p-3">
                    <div className="flex items-center justify-center gap-2">
                      {l.driveUrl && (
                        <a href={l.driveUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-primary hover:underline">
                          <ExternalLink className="h-3.5 w-3.5" />
                        </a>
                      )}
                      {canWrite && (
                        <button
                          onClick={() => openLetterEdit(l)}
                          aria-label={locale === "ar" ? "تعديل الخطاب" : "Edit letter"}
                          className="inline-flex min-h-9 items-center gap-1 rounded-lg border border-border px-2 text-xs font-semibold hover:bg-muted"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                          {locale === "ar" ? "تعديل" : "Edit"}
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {editLetter && (
        <div className="fixed inset-0 z-[90] flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-lg rounded-2xl border border-border bg-card p-5 space-y-3">
            <div className="text-sm font-bold">
              {locale === "ar" ? `تعديل الخطاب ${editLetter.serialNo}` : `Edit ${editLetter.serialNo}`}
            </div>
            <p className="text-[11px] text-muted-foreground">
              {locale === "ar"
                ? "الرقم المسلسل والاتجاه والمشروع والتاريخ لا تتغير بعد الإصدار."
                : "Serial number, direction, project and date do not change after issue."}
            </p>
            <label className="block text-xs font-semibold">
              {locale === "ar" ? "الموضوع (عربي)" : "Subject (Arabic)"}
              <input
                value={letterForm.subjectAr}
                onChange={(e) => setLetterForm({ ...letterForm, subjectAr: e.target.value })}
                className="mt-1 w-full rounded-lg border border-input bg-background p-2 text-sm"
              />
            </label>
            <label className="block text-xs font-semibold">
              {locale === "ar" ? "الموضوع (إنجليزي)" : "Subject (English)"}
              <input
                value={letterForm.subjectEn}
                onChange={(e) => setLetterForm({ ...letterForm, subjectEn: e.target.value })}
                className="mt-1 w-full rounded-lg border border-input bg-background p-2 text-sm"
              />
            </label>
            <label className="block text-xs font-semibold">
              {locale === "ar" ? "الجهة" : "Party"}
              <input
                value={letterForm.partyName}
                onChange={(e) => setLetterForm({ ...letterForm, partyName: e.target.value })}
                className="mt-1 w-full rounded-lg border border-input bg-background p-2 text-sm"
              />
            </label>
            {letterError && <div className="rounded-lg bg-red-500/10 p-2 text-xs text-red-700">{letterError}</div>}
            <div className="flex justify-end gap-2 pt-1">
              <button onClick={() => setEditLetter(null)} className="rounded-lg border border-border px-3 py-2 text-xs font-semibold">
                {locale === "ar" ? "إلغاء" : "Cancel"}
              </button>
              <button
                onClick={saveLetter}
                disabled={letterSaving}
                className="rounded-lg bg-primary px-3 py-2 text-xs font-semibold text-primary-foreground disabled:opacity-60"
              >
                {letterSaving ? (locale === "ar" ? "جارٍ الحفظ…" : "Saving…") : locale === "ar" ? "حفظ" : "Save"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
