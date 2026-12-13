"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ClipboardList, Printer, Eraser, CheckCircle2, Lock, Pencil } from "lucide-react";
import { useApp } from "@/components/providers/AppProviders";
import { formatGregorianDate } from "@/lib/dates";
import { useProjectFromQuery } from "@/lib/use-project-query";
import { SmbaLoader } from "@/components/ui/SmbaLoader";

interface DailyReportRow {
  id: number;
  reportNo: string;
  reportDate: string;
  weather: string;
  laborCount: number;
  equipmentCount: number;
  workSummaryAr: string;
  workSummaryEn: string | null;
  notes: string | null;
  signatureDataUrl: string | null;
  status: string;
  project?: { id?: number; code: string; nameAr: string; nameEn: string } | null;
}

export default function DailyReportsPage() {
  const { locale, user } = useApp();
  const [reports, setReports] = useState<DailyReportRow[]>([]);
  const [projects, setProjects] = useState<{ id: number; code: string; nameAr: string; nameEn: string }[]>([]);
  const [unauth, setUnauth] = useState(false);
  const [loading, setLoading] = useState(true);
  const [savedMsg, setSavedMsg] = useState(false);
  const [editTarget, setEditTarget] = useState<DailyReportRow | null>(null);
  const [editForm, setEditForm] = useState({ workSummaryAr: "", workSummaryEn: "", notes: "" });
  const [editError, setEditError] = useState<string | null>(null);
  const [editSaving, setEditSaving] = useState(false);

  function openEdit(r: DailyReportRow) {
    setEditTarget(r);
    setEditError(null);
    setEditForm({ workSummaryAr: r.workSummaryAr ?? "", workSummaryEn: r.workSummaryEn ?? "", notes: r.notes ?? "" });
  }

  async function saveEdit() {
    if (!editTarget) return;
    setEditSaving(true);
    setEditError(null);
    try {
      const res = await fetch("/api/daily-reports", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: editTarget.id, ...editForm }),
      });
      const json = await res.json();
      if (!res.ok) {
        setEditError(json.error ?? "تعذر الحفظ");
        return;
      }
      setEditTarget(null);
      loadReports();
    } catch {
      setEditError("تعذر الاتصال بالخادم");
    } finally {
      setEditSaving(false);
    }
  }
  const [form, setForm] = useState({
    projectId: "",
    reportDate: new Date().toISOString().slice(0, 10),
    weather: "صحو – 31°م",
    laborCount: "20",
    equipmentCount: "4",
    workSummaryAr: "",
    notes: "",
  });

  const [projectFromQuery, setProjectFromQuery] = useProjectFromQuery();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const drawingRef = useRef(false);
  // A blank canvas still exports a PNG, so the report used to be saved with a signature
  // nobody drew. This flag is the difference between "drawn" and "untouched".
  const signatureDrawnRef = useRef(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [savedWithoutSignature, setSavedWithoutSignature] = useState(false);

  async function loadReports() {
    setLoading(true);
    try {
      const res = await fetch("/api/daily-reports");
      if (res.status === 401) {
        setUnauth(true);
        return;
      }
      const json = await res.json();
      setReports(json.data ?? []);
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
    loadReports();
  }, []);

  function getPos(e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    if ("touches" in e) {
      return {
        x: e.touches[0].clientX - rect.left,
        y: e.touches[0].clientY - rect.top,
      };
    }
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  }

  function startDraw(e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) {
    drawingRef.current = true;
    const ctx = canvasRef.current?.getContext("2d");
    if (!ctx) return;
    const { x, y } = getPos(e);
    ctx.beginPath();
    ctx.moveTo(x, y);
  }

  function moveDraw(e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) {
    if (!drawingRef.current) return;
    const ctx = canvasRef.current?.getContext("2d");
    if (!ctx) return;
    const { x, y } = getPos(e);
    ctx.lineWidth = 2;
    ctx.strokeStyle = "#0d1036";
    ctx.lineTo(x, y);
    ctx.stroke();
    signatureDrawnRef.current = true;
  }

  function endDraw() {
    drawingRef.current = false;
  }

  function clearSignature() {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    ctx?.clearRect(0, 0, canvas.width, canvas.height);
    signatureDrawnRef.current = false;
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSavedMsg(false);
    setSavedWithoutSignature(false);
    setFormError(null);
    if (!form.reportDate) {
      setFormError(locale === "ar" ? "تاريخ التقرير مطلوب" : "The report date is required");
      return;
    }
    if (!form.workSummaryAr.trim()) {
      setFormError(locale === "ar" ? "ملخص الأعمال المنفذة مطلوب" : "The work summary is required");
      return;
    }
    // Only a signature that was actually drawn is sent. An untouched canvas sends null,
    // and the message then says the report was saved without a signature.
    const sig = signatureDrawnRef.current ? canvasRef.current?.toDataURL("image/png") : null;
    const res = await fetch("/api/daily-reports", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...form, signatureDataUrl: sig }),
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) {
      setFormError(json.error || (locale === "ar" ? "تعذر حفظ التقرير اليومي" : "Could not save the daily report"));
      return;
    }
    setSavedMsg(true);
    setSavedWithoutSignature(!sig);
    setForm((f) => ({ ...f, workSummaryAr: "", notes: "" }));
    clearSignature();
    loadReports();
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

  const totalLabor = reports.reduce((acc, r) => acc + r.laborCount, 0);
  const totalEquip = reports.reduce((acc, r) => acc + r.equipmentCount, 0);

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      <div className="no-print flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold flex items-center gap-2">
            <ClipboardList className="h-6 w-6 text-primary" />
            <span>{locale === "ar" ? "التقارير اليومية للموقع (Mobile / PWA)" : "Daily Site Reports (Mobile-Ready)"}</span>
          </h1>
          <p className="text-sm text-muted-foreground">
            {locale === "ar"
              ? "إدخال العمالة والمعدات والأعمال المنفذة مع التوقيع الإلكتروني والتجميع الأسبوعي والطباعة"
              : "Log site labor, equipment, work done, drawn e-signature, roll-ups & PDF print"}
          </p>
        </div>
        <button
          onClick={() => window.print()}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-border bg-card hover:bg-muted text-sm font-semibold self-start"
        >
          <Printer className="h-4 w-4" />
          <span>{locale === "ar" ? "طباعة التقرير" : "Print Report"}</span>
        </button>
      </div>

      {/* Weekly / Monthly Roll-up Summary */}
      <div className="no-print grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-xl border border-border bg-card p-4">
          <div className="text-xs text-muted-foreground">{locale === "ar" ? "إجمالي التقارير المسجلة" : "Total Reports"}</div>
          <div className="text-2xl font-extrabold mt-1">{reports.length}</div>
        </div>
        <div className="rounded-xl border border-border bg-card p-4">
          <div className="text-xs text-muted-foreground">{locale === "ar" ? "مجموع العمالة المجمّع (أيام-عامل)" : "Cumulative Labor-Days"}</div>
          <div className="text-2xl font-extrabold mt-1">{totalLabor}</div>
        </div>
        <div className="rounded-xl border border-border bg-card p-4">
          <div className="text-xs text-muted-foreground">{locale === "ar" ? "مجموع المعدات المجمّع" : "Cumulative Equipment-Days"}</div>
          <div className="text-2xl font-extrabold mt-1">{totalEquip}</div>
        </div>
      </div>

      {/* Mobile-friendly Site Form */}
      {user?.roleCode !== "ClientViewer" && (
        <form onSubmit={handleSubmit} className="no-print rounded-2xl border border-border bg-card p-5 space-y-4">
          <h2 className="font-bold text-base">
            {locale === "ar" ? "إرسال تقرير يومي جديد" : "Submit New Daily Site Report"}
          </h2>

          {savedMsg && (
            <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-700 text-xs font-semibold flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4" />
              <span>
                {savedWithoutSignature
                  ? locale === "ar"
                    ? "تم حفظ التقرير اليومي بدون توقيع. أضف توقيع المهندس قبل الاعتماد النهائي."
                    : "Daily report saved without a signature. Add the engineer's signature before final approval."
                  : locale === "ar"
                  ? "تم حفظ التقرير اليومي بالتوقيع الإلكتروني!"
                  : "Daily report saved with e-signature!"}
              </span>
            </div>
          )}

          {formError && (
            <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-red-700 text-xs font-semibold">
              {formError}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <select
              required
              value={form.projectId}
              onChange={(e) => setForm({ ...form, projectId: e.target.value })}
              className="h-11 px-3 rounded-xl border border-input bg-background text-sm"
            >
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.code} — {locale === "ar" ? p.nameAr : p.nameEn}
                </option>
              ))}
            </select>
            <label className="block text-xs font-semibold">
              {locale === "ar" ? "تاريخ التقرير *" : "Report date *"}
              <input
                type="date"
                required
                value={form.reportDate}
                onChange={(e) => setForm({ ...form, reportDate: e.target.value })}
                className="mt-1 w-full h-11 px-3 rounded-xl border border-input bg-background text-sm"
              />
            </label>
            <label className="block text-xs font-semibold">
              {locale === "ar" ? "حالة الطقس *" : "Weather *"}
              <input
                required
                placeholder={locale === "ar" ? "صحو – 31°م" : "Clear – 31°C"}
                value={form.weather}
                onChange={(e) => setForm({ ...form, weather: e.target.value })}
                className="mt-1 w-full h-11 px-3 rounded-xl border border-input bg-background text-sm"
              />
            </label>
            <input
              type="number"
              min={0}
              required
              placeholder={locale === "ar" ? "عدد العمالة" : "Labor Count"}
              value={form.laborCount}
              onChange={(e) => setForm({ ...form, laborCount: e.target.value })}
              className="h-11 px-3 rounded-xl border border-input bg-background text-sm"
            />
            <input
              type="number"
              min={0}
              required
              placeholder={locale === "ar" ? "عدد المعدات" : "Equipment Count"}
              value={form.equipmentCount}
              onChange={(e) => setForm({ ...form, equipmentCount: e.target.value })}
              className="h-11 px-3 rounded-xl border border-input bg-background text-sm"
            />
          </div>

          <textarea
            required
            rows={3}
            placeholder={locale === "ar" ? "ملخص الأعمال المنفذة اليوم..." : "Work completed today..."}
            value={form.workSummaryAr}
            onChange={(e) => setForm({ ...form, workSummaryAr: e.target.value })}
            className="w-full p-3 rounded-xl border border-input bg-background text-sm"
          />

          {/* E-Signature Canvas */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs font-semibold">
              <span>{locale === "ar" ? "التوقيع الإلكتروني لمهندس الموقع" : "Site Engineer E-Signature"}</span>
              <button
                type="button"
                onClick={clearSignature}
                className="inline-flex items-center gap-1 text-muted-foreground hover:text-foreground"
              >
                <Eraser className="h-3.5 w-3.5" />
                <span>{locale === "ar" ? "مسح التوقيع" : "Clear"}</span>
              </button>
            </div>
            <canvas
              ref={canvasRef}
              width={420}
              height={110}
              onMouseDown={startDraw}
              onMouseMove={moveDraw}
              onMouseUp={endDraw}
              onMouseLeave={endDraw}
              onTouchStart={startDraw}
              onTouchMove={moveDraw}
              onTouchEnd={endDraw}
              className="w-full max-w-md h-28 rounded-xl border border-dashed border-border bg-white touch-none cursor-crosshair"
            />
          </div>

          <button
            type="submit"
            className="h-11 px-6 rounded-xl bg-primary text-primary-foreground text-sm font-semibold"
          >
            {locale === "ar" ? "اعتماد وإرسال التقرير" : "Submit Daily Report"}
          </button>
        </form>
      )}

      {projectFromQuery && (
        <div className="no-print flex items-center justify-between gap-2 rounded-xl bg-secondary/60 border border-border px-3 py-2 text-xs font-semibold">
          <span>{locale === "ar" ? "معروض لمشروع واحد فقط" : "Showing one project only"}</span>
          <button onClick={() => setProjectFromQuery("")} className="text-primary underline underline-offset-2">
            {locale === "ar" ? "عرض الكل" : "Show all"}
          </button>
        </div>
      )}

      {/* Printable Reports List */}
      <div className="space-y-4">
        {loading ? (
          <SmbaLoader compact messageAr="جاري تحميل التقارير اليومية..." messageEn="Loading daily reports..." />
        ) : (
          reports.filter((r) => !projectFromQuery || String(r.project?.id) === projectFromQuery).map((r) => (
            <div key={r.id} className="rounded-2xl border border-border bg-card p-5 space-y-3">
              <div className="flex items-center justify-between border-b border-border pb-3">
                <div className="flex items-center gap-3">
                  <img src="/brand/logo.png" alt="SMBA" className="h-10 w-10 object-contain bg-white p-0.5 rounded border border-border" />
                  <div>
                    <div className="font-bold text-sm">
                      {r.reportNo} — {r.project ? (locale === "ar" ? r.project.nameAr : r.project.nameEn) : ""}
                    </div>
                    <div className="text-xs text-muted-foreground font-mono">
                      {formatGregorianDate(r.reportDate, locale)} • {r.weather}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <div className="text-xs font-semibold flex gap-3">
                    <span>{locale === "ar" ? `عمالة: ${r.laborCount}` : `Labor: ${r.laborCount}`}</span>
                    <span>{locale === "ar" ? `معدات: ${r.equipmentCount}` : `Equip: ${r.equipmentCount}`}</span>
                  </div>
                  <button
                    onClick={() => openEdit(r)}
                    aria-label={locale === "ar" ? "تعديل التقرير" : "Edit report"}
                    className="inline-flex min-h-9 items-center gap-1 rounded-lg border border-border px-2 text-xs font-semibold hover:bg-muted"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                    {locale === "ar" ? "تعديل" : "Edit"}
                  </button>
                </div>
              </div>
              <p className="text-sm">{r.workSummaryAr}</p>
              {r.signatureDataUrl && (
                <div className="pt-2">
                  <img src={r.signatureDataUrl} alt="Signature" className="h-14 border border-border rounded bg-white p-1" />
                </div>
              )}
            </div>
          ))
        )}
      </div>

      {editTarget && (
        <div className="fixed inset-0 z-[90] flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-lg rounded-2xl border border-border bg-card p-5 space-y-3">
            <div className="text-sm font-bold">
              {locale === "ar" ? `تعديل التقرير ${editTarget.reportNo}` : `Edit ${editTarget.reportNo}`}
            </div>
            <label className="block text-xs font-semibold">
              {locale === "ar" ? "ملخص الأعمال (عربي)" : "Work summary (Arabic)"}
              <textarea
                value={editForm.workSummaryAr}
                onChange={(e) => setEditForm({ ...editForm, workSummaryAr: e.target.value })}
                rows={3}
                className="mt-1 w-full rounded-lg border border-input bg-background p-2 text-sm"
              />
            </label>
            <label className="block text-xs font-semibold">
              {locale === "ar" ? "ملخص الأعمال (إنجليزي)" : "Work summary (English)"}
              <textarea
                value={editForm.workSummaryEn}
                onChange={(e) => setEditForm({ ...editForm, workSummaryEn: e.target.value })}
                rows={2}
                className="mt-1 w-full rounded-lg border border-input bg-background p-2 text-sm"
              />
            </label>
            <label className="block text-xs font-semibold">
              {locale === "ar" ? "ملاحظات" : "Notes"}
              <textarea
                value={editForm.notes}
                onChange={(e) => setEditForm({ ...editForm, notes: e.target.value })}
                rows={2}
                className="mt-1 w-full rounded-lg border border-input bg-background p-2 text-sm"
              />
            </label>
            {editError && <div className="rounded-lg bg-red-500/10 p-2 text-xs text-red-700">{editError}</div>}
            <div className="flex justify-end gap-2 pt-1">
              <button onClick={() => setEditTarget(null)} className="rounded-lg border border-border px-3 py-2 text-xs font-semibold">
                {locale === "ar" ? "إلغاء" : "Cancel"}
              </button>
              <button
                onClick={saveEdit}
                disabled={editSaving}
                className="rounded-lg bg-primary px-3 py-2 text-xs font-semibold text-primary-foreground disabled:opacity-60"
              >
                {editSaving ? (locale === "ar" ? "جارٍ الحفظ…" : "Saving…") : locale === "ar" ? "حفظ" : "Save"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
