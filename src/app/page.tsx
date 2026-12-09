"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  CheckCircle2,
  AlertCircle,
  Building2,
  HardHat,
  Users,
  Percent,
  Coins,
  ArrowLeft,
  ArrowRight,
  Database,
  LogIn,
} from "lucide-react";
import { useApp } from "@/components/providers/AppProviders";
import { SmbaLoader } from "@/components/ui/SmbaLoader";

interface HealthResponse {
  status: "ok" | "error";
  database: string;
  provider?: string;
  serverTime?: string;
  company?: {
    id: number;
    nameAr: string;
    nameEn: string;
  };
  message?: string;
}

export default function HomePage() {
  const { locale, t, user, authLoading } = useApp();
  const router = useRouter();
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!authLoading && user) {
      router.replace("/reports");
    }
  }, [authLoading, user, router]);

  useEffect(() => {
    fetch("/api/health")
      .then((res) => res.json())
      .then((data) => setHealth(data))
      .catch(() =>
        setHealth({ status: "error", database: "disconnected", message: "Network error" })
      )
      .finally(() => setLoading(false));
  }, []);

  if (authLoading || user) {
    return <SmbaLoader messageAr="جاري تحويلك إلى لوحة التحكم..." messageEn="Redirecting to dashboard..." />;
  }

  const ArrowIcon = locale === "ar" ? ArrowLeft : ArrowRight;

  const kpis = [
    {
      label: t.phase0.activeProjects,
      value: "8",
      sub: locale === "ar" ? "مباني • صيانة • تشطيبات • MEP" : "Buildings • Maintenance • Finishing • MEP",
      icon: HardHat,
    },
    {
      label: t.phase0.staffCount,
      value: "35–40",
      sub: locale === "ar" ? "موظفاً وعاملاً (فرع رئيسي واحد)" : "Staff & Labor (1 Main Branch)",
      icon: Users,
    },
    {
      label: t.phase0.vatRate,
      value: "15%",
      sub: locale === "ar" ? "ضريبة القيمة المضافة السعودية" : "Saudi ZATCA VAT",
      icon: Percent,
    },
    {
      label: t.phase0.currency,
      value: locale === "ar" ? "ر.س (SAR)" : "SAR",
      sub: locale === "ar" ? "تواريخ هجرية + ميلادية" : "Hijri + Gregorian Dates",
      icon: Coins,
    },
  ];

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* Hero Banner */}
      <div className="relative overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
        <div className="p-6 lg:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-3 max-w-2xl">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-secondary text-secondary-foreground text-xs font-semibold">
              <span className="h-2 w-2 rounded-full bg-accent" />
              {t.phase0.foundationReady}
            </div>
            <h1 className="text-2xl lg:text-3xl font-extrabold text-foreground">
              {t.phase0.welcome}
            </h1>
            <p className="text-sm lg:text-base text-muted-foreground">
              {t.phase0.subtitle}
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-2">
              <Link
                href="/company"
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-primary text-primary-foreground text-sm font-semibold hover:opacity-90 transition-opacity"
              >
                <Building2 className="h-4 w-4" />
                <span>{t.companyProfile}</span>
                <ArrowIcon className="h-4 w-4" />
              </Link>
              <Link
                href="/login"
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-secondary text-secondary-foreground text-sm font-semibold hover:bg-secondary/80 transition-colors"
              >
                <LogIn className="h-4 w-4" />
                <span>{t.login}</span>
              </Link>
            </div>
          </div>

          {/* Live DB Status Card */}
          <div className="lg:w-80 shrink-0 rounded-xl border border-border bg-muted/50 p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-muted-foreground flex items-center gap-1.5">
                <Database className="h-3.5 w-3.5" />
                {t.phase0.systemHealth}
              </span>
              {loading ? (
                <span className="text-xs text-muted-foreground">...</span>
              ) : health?.status === "ok" ? (
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  OK
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-red-600 dark:text-red-400">
                  <AlertCircle className="h-3.5 w-3.5" />
                  Error
                </span>
              )}
            </div>
            <div className="text-sm font-bold text-foreground">
              {loading
                ? locale === "ar"
                  ? "جاري التحقق من الاتصال..."
                  : "Checking connection..."
                : health?.status === "ok"
                ? t.phase0.dbConnected
                : t.phase0.dbDisconnected}
            </div>
            {health?.company && (
              <div className="text-xs text-muted-foreground border-t border-border pt-2">
                {locale === "ar" ? health.company.nameAr : health.company.nameEn}
              </div>
            )}
            {health?.message && (
              <div className="text-xs text-red-600 dark:text-red-400">
                {health.message}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* KPI Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {kpis.map((kpi) => {
          const Icon = kpi.icon;
          return (
            <div
              key={kpi.label}
              className="rounded-xl border border-border bg-card p-5 flex items-start justify-between gap-4 shadow-xs"
            >
              <div className="space-y-1">
                <div className="text-xs font-medium text-muted-foreground">
                  {kpi.label}
                </div>
                <div className="text-2xl font-extrabold text-foreground">
                  {kpi.value}
                </div>
                <div className="text-xs text-muted-foreground">{kpi.sub}</div>
              </div>
              <div className="p-2.5 rounded-xl bg-secondary text-primary">
                <Icon className="h-5 w-5" />
              </div>
            </div>
          );
        })}
      </div>

      {/* Project Lifecycle Stepper */}
      <div className="rounded-2xl border border-border bg-card p-6 space-y-4">
        <h2 className="text-lg font-bold text-foreground">
          {t.phase0.lifecycleTitle}
        </h2>
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-3">
          {t.phase0.lifecycleSteps.map((step, idx) => (
            <div
              key={step}
              className="relative rounded-xl border border-border bg-muted/40 p-3 text-center space-y-1.5"
            >
              <div className="mx-auto h-7 w-7 rounded-full bg-primary text-primary-foreground text-xs font-bold flex items-center justify-center">
                {idx + 1}
              </div>
              <div className="text-xs font-semibold text-foreground">{step}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
