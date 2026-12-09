"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { FileCheck2, Lock } from "lucide-react";
import { useApp } from "@/components/providers/AppProviders";
import { formatSAR } from "@/lib/dates";

interface ContractRow {
  id: number;
  contractNo: string;
  titleAr: string;
  titleEn: string;
  contractType: string;
  value: string;
  durationDays: number;
  startDate: string | null;
  endDate: string | null;
  advancePct: string | null;
  retentionPct: string | null;
  status: string;
  client?: { nameAr: string; nameEn: string } | null;
}

const TYPE_LABELS: Record<string, { ar: string; en: string }> = {
  lump_sum: { ar: "مقطوعية (Lump Sum)", en: "Lump Sum" },
  unit_price: { ar: "أسعار وحدات (Unit Price)", en: "Unit Price" },
  cost_plus: { ar: "تكلفة + نسبة (Cost-Plus)", en: "Cost-Plus" },
  turnkey: { ar: "تسليم مفتاح (Turnkey)", en: "Turnkey" },
};

export default function ContractsPage() {
  const { locale } = useApp();
  const [contracts, setContracts] = useState<ContractRow[]>([]);
  const [unauth, setUnauth] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/contracts")
      .then(async (res) => {
        if (res.status === 401) {
          setUnauth(true);
          return;
        }
        const json = await res.json();
        setContracts(json.data ?? []);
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

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold flex items-center gap-2">
          <FileCheck2 className="h-6 w-6 text-primary" />
          <span>{locale === "ar" ? "سجل العقود" : "Contracts Registry"}</span>
        </h1>
        <p className="text-sm text-muted-foreground">
          {locale === "ar"
            ? "متابعة العقود، أنواعها، الدفعات المقدمة، المحجوزات، وجدول الدفعات"
            : "Manage contracts, types, advance recovery, retention, and payment schedules"}
        </p>
      </div>

      <div className="rounded-2xl border border-border bg-card overflow-x-auto">
        {loading ? (
          <div className="p-8 text-center text-sm text-muted-foreground">...</div>
        ) : (
          <table className="w-full text-sm">
            <thead className="bg-muted/60 border-b border-border text-xs">
              <tr>
                <th className="p-3 text-start">{locale === "ar" ? "رقم العقد" : "Contract No."}</th>
                <th className="p-3 text-start">{locale === "ar" ? "العنوان" : "Title"}</th>
                <th className="p-3 text-start">{locale === "ar" ? "النوع" : "Type"}</th>
                <th className="p-3 text-start">{locale === "ar" ? "القيمة" : "Value"}</th>
                <th className="p-3 text-start">{locale === "ar" ? "الدفعة / المحجوز" : "Adv / Ret"}</th>
                <th className="p-3 text-start">{locale === "ar" ? "المدة" : "Duration"}</th>
                <th className="p-3 text-start">{locale === "ar" ? "الحالة" : "Status"}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {contracts.map((c) => {
                const tp = TYPE_LABELS[c.contractType] ?? TYPE_LABELS.lump_sum;
                return (
                  <tr key={c.id} className="hover:bg-muted/30">
                    <td className="p-3 font-mono text-xs">{c.contractNo}</td>
                    <td className="p-3 font-semibold">
                      <div>{locale === "ar" ? c.titleAr : c.titleEn}</div>
                      {c.client && (
                        <div className="text-xs text-muted-foreground font-normal">
                          {locale === "ar" ? c.client.nameAr : c.client.nameEn}
                        </div>
                      )}
                    </td>
                    <td className="p-3 text-xs">{locale === "ar" ? tp.ar : tp.en}</td>
                    <td className="p-3 font-bold">{formatSAR(c.value, locale)}</td>
                    <td className="p-3 font-mono text-xs">{c.advancePct}% / {c.retentionPct}%</td>
                    <td className="p-3 text-xs">{c.durationDays} {locale === "ar" ? "يوم" : "days"}</td>
                    <td className="p-3">
                      <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 text-xs font-semibold">
                        {c.status}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
