"use client";

import React, { useEffect, useMemo, useState } from "react";
import { useApp } from "@/components/providers/AppProviders";

export type EditField = {
  key: string;
  labelAr: string;
  labelEn: string;
  type?: "text" | "number" | "date" | "select" | "textarea";
  options?: { value: string; label: string }[];
  nullable?: boolean;
  hintAr?: string;
  hintEn?: string;
  readOnly?: boolean;
};

type Props = {
  open: boolean;
  titleAr: string;
  titleEn: string;
  endpoint: string;
  recordId: number | string;
  fields: EditField[];
  initial: Record<string, unknown>;
  onClose: () => void;
  onSaved: () => void;
};

/**
 * One edit dialog shared by every module screen. Sends a PATCH with the record id
 * and the changed fields; the API writes the audit entry with old and new values.
 */
export function RecordEditDialog({
  open,
  titleAr,
  titleEn,
  endpoint,
  recordId,
  fields,
  initial,
  onClose,
  onSaved,
}: Props) {
  const { locale } = useApp();
  const [form, setForm] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const initialKey = useMemo(() => JSON.stringify(initial ?? {}), [initial]);

  useEffect(() => {
    if (!open) return;
    const next: Record<string, string> = {};
    for (const f of fields) {
      const raw = (initial ?? {})[f.key];
      next[f.key] = raw === null || raw === undefined ? "" : String(raw);
    }
    setForm(next);
    setError(null);
  }, [open, initialKey, fields]);

  if (!open) return null;

  async function save() {
    setSaving(true);
    setError(null);
    const body: Record<string, unknown> = { id: recordId };
    for (const f of fields) {
      if (f.readOnly) continue;
      const value = form[f.key] ?? "";
      if (f.type === "number") {
        if (value === "") {
          if (f.nullable) body[f.key] = null;
          continue;
        }
        body[f.key] = Number(value);
        continue;
      }
      if (value === "") {
        if (f.nullable) body[f.key] = null;
        continue;
      }
      body[f.key] = value;
    }
    try {
      const res = await fetch(endpoint, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        const detail = json?.details?.fieldErrors
          ? Object.values(json.details.fieldErrors).flat().filter(Boolean).join(" · ")
          : "";
        setError([json?.error ?? (locale === "ar" ? "تعذر الحفظ" : "Could not save"), detail]
          .filter(Boolean)
          .join(" — "));
        return;
      }
      onSaved();
      onClose();
    } catch {
      setError(locale === "ar" ? "تعذر الاتصال بالخادم" : "Could not reach the server");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-[90] flex items-center justify-center bg-black/50 p-4">
      <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-border bg-card p-5 space-y-3">
        <div className="text-sm font-bold">{locale === "ar" ? titleAr : titleEn}</div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {fields.map((f) => (
            <label
              key={f.key}
              className={`block text-xs font-semibold ${f.type === "textarea" ? "sm:col-span-2" : ""}`}
            >
              {locale === "ar" ? f.labelAr : f.labelEn}
              {f.type === "select" ? (
                <select
                  value={form[f.key] ?? ""}
                  disabled={f.readOnly}
                  onChange={(e) => setForm({ ...form, [f.key]: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-input bg-background p-2 text-sm disabled:opacity-60"
                >
                  <option value="">—</option>
                  {(f.options ?? []).map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </select>
              ) : f.type === "textarea" ? (
                <textarea
                  value={form[f.key] ?? ""}
                  readOnly={f.readOnly}
                  rows={3}
                  onChange={(e) => setForm({ ...form, [f.key]: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-input bg-background p-2 text-sm"
                />
              ) : (
                <input
                  type={f.type === "number" ? "number" : f.type === "date" ? "date" : "text"}
                  value={form[f.key] ?? ""}
                  readOnly={f.readOnly}
                  onChange={(e) => setForm({ ...form, [f.key]: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-input bg-background p-2 text-sm read-only:opacity-60"
                />
              )}
              {(f.hintAr || f.hintEn) && (
                <span className="mt-1 block text-[11px] font-normal text-amber-700">
                  {locale === "ar" ? f.hintAr : f.hintEn}
                </span>
              )}
            </label>
          ))}
        </div>
        {error && <div className="rounded-lg bg-red-500/10 p-2 text-xs text-red-700">{error}</div>}
        <div className="flex justify-end gap-2 pt-1">
          <button
            onClick={onClose}
            className="rounded-lg border border-border px-3 py-2 text-xs font-semibold"
          >
            {locale === "ar" ? "إلغاء" : "Cancel"}
          </button>
          <button
            onClick={save}
            disabled={saving}
            className="rounded-lg bg-primary px-3 py-2 text-xs font-semibold text-primary-foreground disabled:opacity-60"
          >
            {saving
              ? locale === "ar"
                ? "جارٍ الحفظ…"
                : "Saving…"
              : locale === "ar"
              ? "حفظ"
              : "Save"}
          </button>
        </div>
      </div>
    </div>
  );
}

type RestoreProps = {
  endpoint: string;
  recordId: number | string;
  body?: Record<string, unknown>;
  onDone: () => void;
  labelAr?: string;
  labelEn?: string;
  /** Extra fields sent with the restore, for records flagged with something other than isArchived. */
  restorePatch?: Record<string, unknown>;
};

/** Restores an archived record. Archiving stays one way until someone presses this. */
export function RestoreButton({ endpoint, recordId, body, onDone, labelAr, labelEn, restorePatch }: RestoreProps) {
  const { locale, showToast } = useApp();
  const [busy, setBusy] = useState(false);
  return (
    <button
      type="button"
      disabled={busy}
      onClick={async (e) => {
        e.preventDefault();
        e.stopPropagation();
        setBusy(true);
        try {
          const res = await fetch(endpoint, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ id: recordId, ...(body ?? {}), ...(restorePatch ?? { isArchived: false }) }),
          });
          const json = await res.json().catch(() => ({}));
          if (!res.ok) {
            showToast(json?.error ?? (locale === "ar" ? "تعذر الاسترجاع" : "Restore failed"), "error");
          } else {
            showToast(locale === "ar" ? "تم استرجاع السجل" : "Record restored");
            onDone();
          }
        } finally {
          setBusy(false);
        }
      }}
      className="inline-flex min-h-9 items-center gap-1 rounded-lg border border-border px-2 text-xs font-semibold hover:bg-muted disabled:opacity-60"
    >
      {locale === "ar" ? labelAr ?? "استرجاع" : labelEn ?? "Restore"}
    </button>
  );
}
