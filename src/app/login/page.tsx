"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { LogIn, ArrowLeft, ArrowRight, ShieldCheck, AlertCircle } from "lucide-react";
import { useApp } from "@/components/providers/AppProviders";
import { ROLES_CATALOG } from "@/lib/rbac";

// The quick sign-in buttons are governed by a stored setting an administrator can
// flip from the admin screen, so the demo door closes without a redeploy.

const DEMO_ACCOUNTS = [
  { email: "gm@demo.sa", roleCode: "GeneralManager" },
  { email: "pmo@demo.sa", roleCode: "ProjectsManagement" },
  { email: "pm@demo.sa", roleCode: "ProjectManager" },
  { email: "eng@demo.sa", roleCode: "SiteEngineer" },
  { email: "proc@demo.sa", roleCode: "Procurement" },
  { email: "fin@demo.sa", roleCode: "Finance" },
  { email: "hr@demo.sa", roleCode: "HR" },
  { email: "client@demo.sa", roleCode: "ClientViewer" },
] as const;

export default function LoginPage() {
  const { locale, t, toggleLocale, refreshUser } = useApp();
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [demoMode, setDemoMode] = useState(false);
  // When the server says the password must change, the form below replaces the sign-in
  // form until the user sets a new one. The session is already valid at that point.
  const [pendingChange, setPendingChange] = useState(false);
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [changeError, setChangeError] = useState<string | null>(null);
  const [changing, setChanging] = useState(false);

  useEffect(() => {
    fetch("/api/auth/demo-mode")
      .then((r) => r.json())
      .then((d) => setDemoMode(Boolean(d?.enabled)))
      .catch(() => setDemoMode(false));
  }, []);
  const [error, setError] = useState<string | null>(null);

  const BackArrow = locale === "ar" ? ArrowRight : ArrowLeft;

  async function quickLogin(targetEmail: string) {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/auth/demo-login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: targetEmail }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "تعذر الدخول التجريبي");
        return;
      }
      await refreshUser();
      router.push("/reports");
    } catch {
      setError(locale === "ar" ? "تعذر الاتصال بالخادم" : "Network error");
    } finally {
      setLoading(false);
    }
  }

  async function performLogin(targetEmail: string, targetPassword: string) {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: targetEmail, password: targetPassword }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "فشل تسجيل الدخول");
        return;
      }
      if (json?.user?.mustChangePassword) {
        setPendingChange(true);
        return;
      }
      await refreshUser();
      const nextParam = new URLSearchParams(window.location.search).get("next");
      const safeNext =
        nextParam && nextParam.startsWith("/") && !nextParam.startsWith("//")
          ? nextParam
          : "/reports";
      router.push(safeNext);
    } catch {
      setError(locale === "ar" ? "تعذر الاتصال بالخادم" : "Network error");
    } finally {
      setLoading(false);
    }
  }

  async function submitPasswordChange(e: React.FormEvent) {
    e.preventDefault();
    setChangeError(null);
    if (newPassword.length < 10) {
      setChangeError(locale === "ar" ? "كلمة المرور الجديدة 10 أحرف على الأقل" : "The new password needs at least 10 characters");
      return;
    }
    if (newPassword !== confirmPassword) {
      setChangeError(locale === "ar" ? "الكلمتان غير متطابقتين" : "The two passwords do not match");
      return;
    }
    setChanging(true);
    try {
      const res = await fetch("/api/auth/change-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentPassword: password, newPassword }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setChangeError(json.error || (locale === "ar" ? "تعذر تغيير كلمة المرور" : "Could not change the password"));
        return;
      }
      await refreshUser();
      router.push("/reports");
    } finally {
      setChanging(false);
    }
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    performLogin(email, password);
  }

  return (
    <div className="min-h-screen grid grid-cols-1 lg:grid-cols-2 bg-background text-foreground">
      {/* Hero Cover */}
      <div className="relative hidden lg:flex flex-col justify-between p-10 bg-primary text-primary-foreground overflow-hidden">
        <img
          src="/brand/cover.jpg"
          alt="SMBA Cover"
          className="absolute inset-0 w-full h-full object-cover opacity-20"
        />
        <div className="relative z-10 flex items-center gap-3">
          <img
            src="/brand/logo.png"
            alt="SMBA Logo"
            className="h-14 w-14 rounded-xl bg-white p-1 object-contain"
          />
          <div>
            <div className="font-bold text-lg">{t.companyFull}</div>
            <div className="text-xs opacity-80">{t.appName}</div>
          </div>
        </div>

        <div className="relative z-10 space-y-4 max-w-md">
          <h1 className="text-3xl font-extrabold leading-snug">
            {locale === "ar"
              ? "منصة موحدة لإدارة المشاريع والمستخلصات والوثائق"
              : "Unified Contracting, IPC & Document Management Platform"}
          </h1>
          <p className="text-sm opacity-85">
            {locale === "ar"
              ? "من المناقصة إلى التسليم النهائي — صلاحيات دقيقة، تتبع لحظي، وتقارير تنفيذية."
              : "From tender to final handover — strict RBAC, live tracking, and executive reporting."}
          </p>
        </div>

        <div className="relative z-10 text-xs opacity-75">{t.demoBadge}</div>
      </div>

      {/* Form */}
      <div className="flex flex-col justify-center p-6 sm:p-10 max-w-lg w-full mx-auto space-y-6">
        <div className="flex items-center justify-between">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground"
          >
            <BackArrow className="h-3.5 w-3.5" />
            <span>{t.dashboard}</span>
          </Link>
          <button
            onClick={toggleLocale}
            className="text-xs font-medium px-2.5 py-1 rounded-lg border border-border hover:bg-muted"
          >
            {t.language}
          </button>
        </div>

        <div className="flex items-center gap-3 lg:hidden">
          <img
            src="/brand/logo.png"
            alt="SMBA Logo"
            className="h-12 w-12 rounded-xl bg-white p-1 border border-border object-contain"
          />
          <div>
            <div className="font-bold text-base">{t.companyShort}</div>
            <div className="text-xs text-muted-foreground">{t.appName}</div>
          </div>
        </div>

        <div className="space-y-1">
          <h2 className="text-2xl font-extrabold">{t.login}</h2>
          <p className="text-sm text-muted-foreground">
            {locale === "ar"
              ? "أدخل البريد الإلكتروني وكلمة المرور للوصول إلى بوابة الشركة"
              : "Enter your email and password to access the company portal"}
          </p>
        </div>

        {pendingChange ? (
          <form onSubmit={submitPasswordChange} className="space-y-4">
            <div className="rounded-xl bg-amber-500/10 border border-amber-500/30 p-3 text-xs text-amber-800 dark:text-amber-300">
              {locale === "ar"
                ? "هذا الحساب يعمل بكلمة مرور مؤقتة. اختر كلمة مرور خاصة بك قبل المتابعة."
                : "This account is on a temporary password. Choose your own before continuing."}
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1.5">
                {locale === "ar" ? "كلمة المرور الجديدة" : "New password"}
              </label>
              <input
                type="password"
                dir="ltr"
                required
                minLength={10}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="w-full h-11 px-3 rounded-xl border border-input bg-card text-sm focus:outline-none focus:ring-2 focus:ring-ring"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1.5">
                {locale === "ar" ? "تأكيد كلمة المرور" : "Confirm password"}
              </label>
              <input
                type="password"
                dir="ltr"
                required
                minLength={10}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className="w-full h-11 px-3 rounded-xl border border-input bg-card text-sm focus:outline-none focus:ring-2 focus:ring-ring"
              />
            </div>
            {changeError && (
              <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-red-600 dark:text-red-400 text-xs flex items-center gap-2">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{changeError}</span>
              </div>
            )}
            <button
              type="submit"
              disabled={changing}
              className="w-full h-11 rounded-xl bg-primary text-primary-foreground font-semibold text-sm flex items-center justify-center gap-2 hover:opacity-90 disabled:opacity-50"
            >
              <ShieldCheck className="h-4 w-4" />
              <span>
                {changing
                  ? locale === "ar" ? "جارٍ الحفظ…" : "Saving…"
                  : locale === "ar" ? "حفظ كلمة المرور والمتابعة" : "Save and continue"}
              </span>
            </button>
          </form>
        ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold mb-1.5">
              {locale === "ar" ? "البريد الإلكتروني" : "Email"}
            </label>
            <input
              type="email"
              dir="ltr"
              required
              placeholder="name@smba.sa"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full h-11 px-3 rounded-xl border border-input bg-card text-sm focus:outline-none focus:ring-2 focus:ring-ring"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1.5">
              {locale === "ar" ? "كلمة المرور" : "Password"}
            </label>
            <input
              type="password"
              dir="ltr"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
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
            disabled={loading}
            className="w-full h-11 rounded-xl bg-primary text-primary-foreground font-semibold text-sm flex items-center justify-center gap-2 hover:opacity-90 disabled:opacity-50"
          >
            <LogIn className="h-4 w-4" />
            <span>{loading ? "..." : t.login}</span>
          </button>
        </form>
        )}

        {/* Quick role sign-in, one button per role, shown only while the admin switch is on */}
        {demoMode && (
          <div className="pt-4 border-t border-border space-y-3">
            <div className="rounded-xl bg-amber-500/10 border border-amber-500/40 p-3 text-[11px] leading-relaxed text-amber-800 dark:text-amber-300">
              {locale === "ar"
                ? "تحذير: مفتاح الدخول التجريبي مفتوح الآن. أي شخص يملك رابط الموقع يستطيع الدخول كمدير عام بضغطة واحدة. أوقفه من شاشة الصلاحيات قبل مشاركة الرابط مع أي جهة خارجية."
                : "Warning: the demo quick sign-in is open. Anyone with the site link can sign in as the general manager in one click. Turn it off from the permissions screen before sharing the link outside the demo."}
            </div>
            <div className="flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
              <ShieldCheck className="h-4 w-4 text-accent" />
              <span>
                {locale === "ar"
                  ? "دخول تجريبي سريع حسب الدور (وضع العرض)"
                  : "Demo Mode Quick Sign-In"}
              </span>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {DEMO_ACCOUNTS.map((acc) => {
                const role = ROLES_CATALOG.find((r) => r.code === acc.roleCode);
                return (
                  <button
                    key={acc.email}
                    type="button"
                    disabled={loading}
                    onClick={() => {
                      setEmail(acc.email);
                      quickLogin(acc.email);
                    }}
                    className="text-start p-2.5 rounded-xl border border-border bg-card hover:bg-muted transition-colors"
                  >
                    <div className="text-xs font-bold truncate">
                      {locale === "ar" ? role?.nameAr : role?.nameEn}
                    </div>
                    <div className="text-[11px] font-mono text-muted-foreground truncate" dir="ltr">
                      {acc.email}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
