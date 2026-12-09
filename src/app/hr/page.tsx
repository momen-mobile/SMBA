"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Users, AlertTriangle, Lock } from "lucide-react";
import { useApp } from "@/components/providers/AppProviders";
import { SmbaLoader } from "@/components/ui/SmbaLoader";

interface EmployeeRow {
  id: number;
  empNo: string;
  fullNameAr: string;
  fullNameEn: string;
  nationality: string;
  jobTitleAr: string;
  jobTitleEn: string;
  department: string;
  iqamaNumber: string | null;
  iqamaExpiry: string | null;
  iqamaDaysLeft: number | null;
  project?: { code: string } | null;
}

export default function HrPage() {
  const { locale } = useApp();
  const [employees, setEmployees] = useState<EmployeeRow[]>([]);
  const [unauth, setUnauth] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/hr")
      .then(async (res) => {
        if (res.status === 401) {
          setUnauth(true);
          return;
        }
        const json = await res.json();
        setEmployees(json.data ?? []);
      })
      .finally(() => setLoading(false));
  }, []);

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

  const expiringSoon = employees.filter((e) => e.iqamaDaysLeft !== null && e.iqamaDaysLeft <= 30);

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold flex items-center gap-2">
          <Users className="h-6 w-6 text-primary" />
          <span>{locale === "ar" ? "الموارد البشرية وتوزيع العمالة" : "HR & Workforce Allocation"}</span>
        </h1>
        <p className="text-sm text-muted-foreground">
          {locale === "ar"
            ? "ملفات الـ 40 موظفاً وعاملاً وتوزيعهم على المشاريع وتنبيهات انتهاء الإقامات والتأمين"
            : "40 staff & labor files, project assignments, and iqama/insurance expiry alerts"}
        </p>
      </div>

      {expiringSoon.length > 0 && (
        <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-amber-800 dark:text-amber-300 flex items-center gap-3 text-sm font-semibold">
          <AlertTriangle className="h-5 w-5 shrink-0" />
          <span>
            {locale === "ar"
              ? `تنبيه: توجد ${expiringSoon.length} إقامات تنتهي خلال 30 يوماً أو أقل وتحتاج إلى تجديد.`
              : `Alert: ${expiringSoon.length} iqama permits expire within 30 days.`}
          </span>
        </div>
      )}

      <div className="rounded-2xl border border-border bg-card overflow-x-auto">
        {loading ? (
          <SmbaLoader compact messageAr="جاري تحميل بيانات الموظفين..." messageEn="Loading employees..." />
        ) : (
          <table className="w-full text-xs">
            <thead className="bg-muted/60 border-b border-border">
              <tr>
                <th className="p-3 text-start">{locale === "ar" ? "الرقم" : "Emp No."}</th>
                <th className="p-3 text-start">{locale === "ar" ? "الاسم" : "Name"}</th>
                <th className="p-3 text-start">{locale === "ar" ? "المسمى الوظيفي" : "Job Title"}</th>
                <th className="p-3 text-start">{locale === "ar" ? "المشروع" : "Project"}</th>
                <th className="p-3 text-start">{locale === "ar" ? "الجنسية" : "Nationality"}</th>
                <th className="p-3 text-start">{locale === "ar" ? "انتهاء الإقامة" : "Iqama Expiry"}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {employees.map((e) => (
                <tr key={e.id} className="hover:bg-muted/30">
                  <td className="p-3 font-mono">{e.empNo}</td>
                  <td className="p-3 font-semibold">{locale === "ar" ? e.fullNameAr : e.fullNameEn}</td>
                  <td className="p-3">{locale === "ar" ? e.jobTitleAr : e.jobTitleEn}</td>
                  <td className="p-3 font-mono">{e.project?.code ?? "-"}</td>
                  <td className="p-3">{e.nationality}</td>
                  <td className="p-3">
                    {e.iqamaExpiry ? (
                      <span
                        className={`px-2 py-0.5 rounded font-mono ${
                          e.iqamaDaysLeft !== null && e.iqamaDaysLeft <= 30
                            ? "bg-red-500/15 text-red-700 font-bold"
                            : "text-muted-foreground"
                        }`}
                      >
                        {e.iqamaExpiry} ({e.iqamaDaysLeft}d)
                      </span>
                    ) : (
                      "-"
                    )}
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
