"use client";

import React, { useState } from "react";
import Link from "next/link";
import { LogIn, ArrowLeft, ArrowRight, Shield } from "lucide-react";
import { useApp } from "@/components/providers/AppProviders";

export default function LoginPage() {
  const { locale, t, toggleLocale } = useApp();
  const [email, setEmail] = useState("gm@demo.sa");
  const [password, setPassword] = useState("Demo@1234");
  const [message, setMessage] = useState<string | null>(null);

  const BackArrow = locale === "ar" ? ArrowRight : ArrowLeft;

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setMessage(
      locale === "ar"
        ? "سيتم تفعيل المصادقة الكاملة وصلاحيات RBAC في المرحلة 1 (Phase 1)."
        : "Full authentication & RBAC enforcement will be activated in Phase 1."
    );
  }

  return (
    <div className="min-h-screen grid grid-cols-1 lg:grid-cols-2 bg-background text-foreground">
      {/* Left / Hero Cover */}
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

        <div className="relative z-10 text-xs opacity-75">
          {t.demoBadge}
        </div>
      </div>

      {/* Right / Form */}
      <div className="flex flex-col justify-center p-6 sm:p-12 max-w-md w-full mx-auto space-y-6">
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

        <div className="space-y-1.5">
          <h2 className="text-2xl font-extrabold">{t.login}</h2>
          <p className="text-sm text-muted-foreground">
            {locale === "ar"
              ? "أدخل بيانات الدخول للوصول إلى بوابة الشركة"
              : "Enter your credentials to access the company portal"}
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold mb-1.5">
              {locale === "ar" ? "البريد الإلكتروني" : "Email"}
            </label>
            <input
              type="email"
              dir="ltr"
              required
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

          <button
            type="submit"
            className="w-full h-11 rounded-xl bg-primary text-primary-foreground font-semibold text-sm flex items-center justify-center gap-2 hover:opacity-90 transition-opacity"
          >
            <LogIn className="h-4 w-4" />
            <span>{t.login}</span>
          </button>
        </form>

        {message && (
          <div className="p-3.5 rounded-xl bg-secondary text-secondary-foreground text-xs flex items-start gap-2">
            <Shield className="h-4 w-4 shrink-0 mt-0.5 text-accent" />
            <span>{message}</span>
          </div>
        )}
      </div>
    </div>
  );
}
