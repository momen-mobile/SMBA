"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ShieldCheck, AlertTriangle, Lock } from "lucide-react";
import { useApp } from "@/components/providers/AppProviders";
import { formatSAR } from "@/lib/dates";

interface GuaranteeRow {
  id: number;
  guaranteeType: string;
  referenceNo: string;
  issuerBank: string;
  amount: string;
  expiryDate: string;
  daysRemaining: number;
  alertBucket: "expired" | "30d" | "60d" | "90d" | "ok";
  notes: string | null;
  contract?: { contractNo: string; titleAr: string; titleEn: string } | null;
}

export default function GuaranteesPage() {
  const { locale } = useApp();
  const [items, setItems] = useState<GuaranteeRow[]>([]);
  const [unauth, setUnauth] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/guarantees")
      .then(async (res) => {
        if (res.status === 401) {
          setUnauth(true);
          return;
        }
        const json = await res.json();
        setItems(json.data ?? []);
      })
      .finally(() => setLoading(false));
  }, []);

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

  const count30 = items.filter((i) => i.alertBucket === "30d" || i.alertBucket === "expired").length;
  const count60 = items.filter((i) => i.alertBucket === "60d").length;
  const count90 = items.filter((i) => i.alertBucket === "90d").length;

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold flex items-center gap-2">
          <ShieldCheck className="h-6 w-6 text-primary" />
          <span>{locale === "ar" ? "الضمانات البنكية والتأمينات" : "Guarantees & Insurance Policies"}</span>
        </h1>
        <p className="text-sm text-muted-foreground">
          {locale === "ar"
            ? "مراقبة ضمانات حسن التنفيذ والدفعات المقدمة والصيانة مع تنبيهات 30 / 60 / 90 يوماً"
            : "Monitor performance, advance, maintenance bonds & insurance with 30/60/90-day expiry alerts"}
        </p>
      </div>

      {/* 30/60/90-day Alert Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-2xl border border-red-500/30 bg-red-500/10 p-4 flex items-center justify-between">
          <div>
            <div className="text-xs font-semibold text-red-700 dark:text-red-300">
              {locale === "ar" ? "تنتهي خلال ≤ 30 يوماً (عاجل)" : "Expiring ≤ 30 Days (Critical)"}
            </div>
            <div className="text-2xl font-extrabold text-red-700 dark:text-red-300 mt-1">{count30}</div>
          </div>
          <AlertTriangle className="h-6 w-6 text-red-600" />
        </div>
        <div className="rounded-2xl border border-amber-500/30 bg-amber-500/10 p-4 flex items-center justify-between">
          <div>
            <div className="text-xs font-semibold text-amber-700 dark:text-amber-300">
              {locale === "ar" ? "تنتهي خلال 31–60 يوماً" : "Expiring 31–60 Days"}
            </div>
            <div className="text-2xl font-extrabold text-amber-700 dark:text-amber-300 mt-1">{count60}</div>
          </div>
          <AlertTriangle className="h-6 w-6 text-amber-600" />
        </div>
        <div className="rounded-2xl border border-blue-500/30 bg-blue-500/10 p-4 flex items-center justify-between">
          <div>
            <div className="text-xs font-semibold text-blue-700 dark:text-blue-300">
              {locale === "ar" ? "تنتهي خلال 61–90 يوماً" : "Expiring 61–90 Days"}
            </div>
            <div className="text-2xl font-extrabold text-blue-700 dark:text-blue-300 mt-1">{count90}</div>
          </div>
          <ShieldCheck className="h-6 w-6 text-blue-600" />
        </div>
      </div>

      <div className="rounded-2xl border border-border bg-card overflow-x-auto">
        {loading ? (
          <div className="p-8 text-center text-sm text-muted-foreground">...</div>
        ) : (
          <table className="w-full text-sm">
            <thead className="bg-muted/60 border-b border-border text-xs">
              <tr>
                <th className="p-3 text-start">{locale === "ar" ? "المرجع" : "Reference"}</th>
                <th className="p-3 text-start">{locale === "ar" ? "النوع" : "Type"}</th>
                <th className="p-3 text-start">{locale === "ar" ? "البنك / شركة التأمين" : "Issuer"}</th>
                <th className="p-3 text-start">{locale === "ar" ? "العقد" : "Contract"}</th>
                <th className="p-3 text-start">{locale === "ar" ? "المبلغ" : "Amount"}</th>
                <th className="p-3 text-start">{locale === "ar" ? "تاريخ الانتهاء" : "Expiry"}</th>
                <th className="p-3 text-start">{locale === "ar" ? "التنبيه" : "Alert"}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {items.map((g) => (
                <tr key={g.id} className="hover:bg-muted/30">
                  <td className="p-3 font-mono text-xs">{g.referenceNo}</td>
                  <td className="p-3 text-xs font-semibold">{g.guaranteeType}</td>
                  <td className="p-3 text-xs">{g.issuerBank}</td>
                  <td className="p-3 font-mono text-xs">{g.contract?.contractNo ?? "-"}</td>
                  <td className="p-3 font-bold">{formatSAR(g.amount, locale)}</td>
                  <td className="p-3 font-mono text-xs">{g.expiryDate}</td>
                  <td className="p-3">
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                        g.alertBucket === "30d" || g.alertBucket === "expired"
                          ? "bg-red-500/15 text-red-700 dark:text-red-300"
                          : g.alertBucket === "60d"
                          ? "bg-amber-500/15 text-amber-700 dark:text-amber-300"
                          : g.alertBucket === "90d"
                          ? "bg-blue-500/15 text-blue-700 dark:text-blue-300"
                          : "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                      }`}
                    >
                      {g.daysRemaining} {locale === "ar" ? "يوم" : "days"}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
