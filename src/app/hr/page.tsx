"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Users, AlertTriangle, Lock, Pencil } from "lucide-react";
import { RecordEditDialog, RestoreButton } from "@/components/crud/RecordEditDialog";
import { useApp } from "@/components/providers/AppProviders";
import { SmbaLoader } from "@/components/ui/SmbaLoader";
import { formatGregorianDate, formatNumber } from "@/lib/dates";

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
  assignedProjectId?: number | null;
  project?: { code: string } | null;
}

export default function HrPage() {
  const { locale } = useApp();
  const [employees, setEmployees] = useState<EmployeeRow[]>([]);
  const [unauth, setUnauth] = useState(false);
  const [loading, setLoading] = useState(true);
  const [showArchived, setShowArchived] = useState(false);
  const [editTarget, setEditTarget] = useState<EmployeeRow | null>(null);

  async function loadEmployees() {
    setLoading(true);
    try {
      const res = await fetch(`/api/hr${showArchived ? "?archived=1" : ""}`);
      if (res.status === 401) {
        setUnauth(true);
        return;
      }
      const json = await res.json();
      setEmployees(json.data ?? []);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadEmployees();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showArchived]);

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
                <th className="p-3 text-center">{locale === "ar" ? "إجراء" : "Action"}</th>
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
                        {formatGregorianDate(e.iqamaExpiry, locale)}
                        {e.iqamaDaysLeft !== null && (
                          <span className="ms-1 text-[11px]">
                            ({locale === "ar" ? `${formatNumber(e.iqamaDaysLeft, locale)} يوم` : `${e.iqamaDaysLeft}d`})
                          </span>
                        )}
                      </span>
                    ) : (
                      "-"
                    )}
                  </td>
                  <td className="p-3 text-center">
                    {showArchived ? (
                      <RestoreButton endpoint="/api/hr" recordId={e.id} onDone={loadEmployees} />
                    ) : (
                      <button
                        onClick={() => setEditTarget(e)}
                        title={locale === "ar" ? "تعديل الموظف" : "Edit employee"}
                        className="inline-flex min-h-9 items-center gap-1 rounded-lg border border-border px-2 text-xs font-semibold hover:bg-muted"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                        {locale === "ar" ? "تعديل" : "Edit"}
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      <div className="flex justify-end">
        <button
          type="button"
          onClick={() => setShowArchived((v) => !v)}
          className={`h-9 rounded-lg border px-3 text-xs font-semibold ${
            showArchived ? "border-primary bg-primary/10 text-primary" : "border-border bg-card"
          }`}
        >
          {showArchived
            ? locale === "ar"
              ? "عرض النشط"
              : "Show active"
            : locale === "ar"
            ? "الأرشيف"
            : "Archived employees"}
        </button>
        <span className="self-center text-[11px] text-muted-foreground">
          {locale === "ar"
            ? "الأرشيف مخفي عن القوائم افتراضياً؛ افتح زر الأرشيف لعرض السجلات المؤرشفة، ومن هناك يعيد زر استرجاع أي سجل."
            : "Archived records are hidden by default; open the Archive toggle to see them, and Restore brings any record back."}
        </span>

      </div>

      <RecordEditDialog
        open={Boolean(editTarget)}
        titleAr={`تعديل الموظف ${editTarget?.empNo ?? ""}`}
        titleEn={`Edit employee ${editTarget?.empNo ?? ""}`}
        endpoint="/api/hr"
        recordId={editTarget?.id ?? 0}
        initial={(editTarget ?? {}) as unknown as Record<string, unknown>}
        onClose={() => setEditTarget(null)}
        onSaved={loadEmployees}
        fields={[
          { key: "fullNameAr", labelAr: "الاسم (عربي)", labelEn: "Name (Arabic)" },
          { key: "fullNameEn", labelAr: "الاسم (إنجليزي)", labelEn: "Name (English)" },
          { key: "jobTitleAr", labelAr: "المسمى (عربي)", labelEn: "Job title (Arabic)" },
          { key: "jobTitleEn", labelAr: "المسمى (إنجليزي)", labelEn: "Job title (English)" },
          { key: "department", labelAr: "القسم", labelEn: "Department" },
          { key: "assignedProjectId", labelAr: "رقم المشروع", labelEn: "Assigned project id", type: "number", nullable: true },
          { key: "iqamaExpiry", labelAr: "انتهاء الإقامة", labelEn: "Iqama expiry", type: "date", nullable: true },
        ]}
      />
    </div>
  );
}
