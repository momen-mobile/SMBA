"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ShieldCheck, AlertCircle, Lock } from "lucide-react";
import { useApp } from "@/components/providers/AppProviders";
import { formatNumber } from "@/lib/dates";

export default function ChangePasswordPage() {
  const { locale, user } = useApp();
  const ar = locale === "ar";
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [saving, setSaving] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setDone(false);
    if (!current) {
      setError(ar ? "أدخل كلمة المرور الحالية" : "Enter your current password");
      return;
    }
    if (next.length < 10) {
      setError(
        ar
          ? `كلمة المرور الجديدة ${formatNumber(10, "ar")} أحرف على الأقل (أدخلت ${formatNumber(next.length, "ar")})`
          : `The new password needs at least 10 characters (you typed ${next.length})`
      );
      return;
    }
    if (next !== confirm) {
      setError(ar ? "الكلمتان غير متطابقتين" : "The two passwords do not match");
      return;
    }
    setSaving(true);
    try {
      const res = await fetch("/api/auth/change-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentPassword: current, newPassword: next }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(json.error || (ar ? "تعذر تغيير كلمة المرور" : "Could not change the password"));
        return;
      }
      setDone(true);
      setCurrent("");
      setNext("");
      setConfirm("");
    } finally {
      setSaving(false);
    }
  }

  if (!user) {
    return (
      <div className="max-w-xl mx-auto rounded-2xl border border-border bg-card p-8 text-center space-y-3">
        <Lock className="h-8 w-8 mx-auto text-muted-foreground" />
        <Link href="/login" className="text-sm font-semibold text-primary hover:underline">
          {ar ? "تسجيل الدخول" : "Sign in"}
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-xl mx-auto space-y-4">
      <div>
        <h1 className="text-xl font-extrabold flex items-center gap-2">
          <ShieldCheck className="h-5 w-5 text-primary" />
          <span>{ar ? "تغيير كلمة المرور" : "Change password"}</span>
        </h1>
        <p className="text-xs text-muted-foreground mt-1">
          {ar
            ? "بعد الحفظ تُغلق كل الجلسات الأخرى لهذا الحساب، وتحتاج الدخول من جديد بكلمة المرور الجديدة."
            : "After saving, every other session of this account is closed and you sign in again with the new password."}
        </p>
      </div>

      {done && (
        <div className="rounded-xl bg-emerald-500/10 border border-emerald-500/30 p-3 text-xs text-emerald-700 dark:text-emerald-300">
          {ar ? "تم تغيير كلمة المرور. سجّل الخروج ثم ادخل بكلمة المرور الجديدة." : "Password changed. Sign out and sign in with the new one."}
        </div>
      )}

      <form onSubmit={submit} noValidate className="rounded-2xl border border-border bg-card p-5 space-y-3">
        <div>
          <label className="block text-xs font-semibold mb-1.5">{ar ? "كلمة المرور الحالية" : "Current password"}</label>
          <input
            type="password"
            dir="ltr"
            required
            value={current}
            onChange={(e) => setCurrent(e.target.value)}
            className="w-full h-11 px-3 rounded-xl border border-input bg-card text-sm focus:outline-none focus:ring-2 focus:ring-ring"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold mb-1.5">{ar ? "كلمة المرور الجديدة" : "New password"}</label>
          <input
            type="password"
            dir="ltr"
            required
            minLength={10}
            value={next}
            onChange={(e) => setNext(e.target.value)}
            className="w-full h-11 px-3 rounded-xl border border-input bg-card text-sm focus:outline-none focus:ring-2 focus:ring-ring"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold mb-1.5">{ar ? "تأكيد كلمة المرور" : "Confirm password"}</label>
          <input
            type="password"
            dir="ltr"
            required
            minLength={10}
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
            className="w-full h-11 px-3 rounded-xl border border-input bg-card text-sm focus:outline-none focus:ring-2 focus:ring-ring"
          />
        </div>
        {error && (
          <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-red-600 dark:text-red-400 text-xs flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}
        <button
          type="submit"
          disabled={saving}
          className="w-full h-11 rounded-xl bg-primary text-primary-foreground font-semibold text-sm hover:opacity-90 disabled:opacity-50"
        >
          {saving ? (ar ? "جارٍ الحفظ…" : "Saving…") : ar ? "حفظ كلمة المرور" : "Save password"}
        </button>
      </form>
    </div>
  );
}
