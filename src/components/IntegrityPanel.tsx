"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { AlertTriangle, CheckCircle2, RefreshCw, ShieldAlert } from "lucide-react";
import { useApp } from "@/components/providers/AppProviders";

type Finding = {
  key: string;
  severity: "high" | "medium" | "low";
  labelAr: string;
  labelEn: string;
  count: number;
  sample: string[];
  link: string | null;
  detailAr?: string;
  detailEn?: string;
  cleanAr?: string;
  cleanEn?: string;
};

const SEVERITY = {
  high: {
    cls: "border-red-500/40 bg-red-500/5",
    badge: "bg-red-500/15 text-red-700 dark:text-red-300",
    ar: "يؤذي العميل",
    en: "Client-facing",
  },
  medium: {
    cls: "border-amber-500/40 bg-amber-500/5",
    badge: "bg-amber-500/15 text-amber-700 dark:text-amber-300",
    ar: "يحتاج معالجة",
    en: "Needs work",
  },
  low: {
    cls: "border-border bg-card",
    badge: "bg-muted text-muted-foreground",
    ar: "للمتابعة",
    en: "Watch",
  },
} as const;

/** One panel that shows every data conflict instead of letting it disappear quietly. */
export function IntegrityPanel() {
  const { locale } = useApp();
  const [items, setItems] = useState<Finding[] | null>(null);
  const [checkedAt, setCheckedAt] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  async function load() {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/integrity");
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(json?.error ?? (locale === "ar" ? "تعذر الفحص" : "Check failed"));
        return;
      }
      setItems(json.data?.items ?? []);
      setCheckedAt(json.data?.checkedAt ?? null);
    } catch {
      setError(locale === "ar" ? "تعذر الاتصال بالخادم" : "Could not reach the server");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const open = (items ?? []).filter((f) => f.count > 0);
  const clean = (items ?? []).filter((f) => f.count === 0);

  return (
    <div className="rounded-2xl border border-border bg-card p-5 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <ShieldAlert className="h-5 w-5 text-primary" />
          <h2 className="font-bold text-sm">
            {locale === "ar" ? "فحص تكامل البيانات" : "Data integrity check"}
          </h2>
          {checkedAt && (
            <span className="text-[11px] text-muted-foreground" dir="ltr">
              {new Date(checkedAt).toLocaleString()}
            </span>
          )}
        </div>
        <button
          onClick={load}
          disabled={loading}
          className="inline-flex items-center gap-1.5 rounded-lg border border-border px-3 py-1.5 text-xs font-semibold hover:bg-muted disabled:opacity-60"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
          {locale === "ar" ? "إعادة الفحص" : "Re-check"}
        </button>
      </div>

      <p className="text-xs text-muted-foreground">
        {locale === "ar"
          ? "يقرأ من قاعدة البيانات مباشرة: صفوف بلا والد، ومال معلّق على سجلات لا تظهر، وأي رقم محصّل لا يطابق سجل التحصيل."
          : "Reads the database directly: rows with a missing parent, money attached to records no screen shows, and any paid amount that disagrees with the collection log."}
      </p>

      {error && <div className="rounded-lg bg-red-500/10 p-2 text-xs text-red-700">{error}</div>}

      {loading && !items && (
        <div className="text-xs text-muted-foreground">{locale === "ar" ? "جارٍ الفحص…" : "Checking…"}</div>
      )}

      {items && open.length === 0 && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-500/40 bg-emerald-500/5 p-3 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
          <CheckCircle2 className="h-4 w-4" />
          {locale === "ar" ? "لا يوجد أي تعارض في البيانات" : "No data conflicts found"}
        </div>
      )}

      <div className="space-y-2">
        {open.map((f) => {
          const s = SEVERITY[f.severity];
          return (
            <div key={f.key} className={`rounded-xl border p-3 space-y-1 ${s.cls}`}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <AlertTriangle className="h-4 w-4" />
                  <span className="text-xs font-bold">{locale === "ar" ? f.labelAr : f.labelEn}</span>
                  <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${s.badge}`}>
                    {locale === "ar" ? s.ar : s.en}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-xs font-mono font-bold">{f.count}</span>
                  {f.link && (
                    <Link href={f.link} className="text-[11px] font-semibold underline">
                      {locale === "ar" ? "فتح الشاشة" : "Open screen"}
                    </Link>
                  )}
                </div>
              </div>
              {(f.detailAr || f.detailEn) && (
                <p className="text-[11px] text-muted-foreground">{locale === "ar" ? f.detailAr : f.detailEn}</p>
              )}
              {f.sample.length > 0 && (
                <p className="text-[11px] font-mono text-muted-foreground" dir="ltr">
                  {f.sample.slice(0, 6).join(" · ")}
                  {f.sample.length > 6 ? " …" : ""}
                </p>
              )}
            </div>
          );
        })}
      </div>

      {clean.length > 0 && (
        <p className="text-[11px] text-muted-foreground">
          {locale === "ar" ? "سليم: " : "Clean: "}
          {clean
            .map((f) => (locale === "ar" ? f.cleanAr ?? f.labelAr : f.cleanEn ?? f.labelEn))
            .join(" · ")}
        </p>
      )}
    </div>
  );
}
