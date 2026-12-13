"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Grid, CheckCircle2, Clock, Sparkles, BookOpen } from "lucide-react";
import { useApp } from "@/components/providers/AppProviders";
import { formatNumber } from "@/lib/dates";

type FeatureStatus = "working" | "prototype" | "planned";

interface FeatureRow {
  id: number;
  module: string;
  titleAr: string;
  titleEn: string;
  route: string;
  status: FeatureStatus;
}

const FEATURES_LIST: Omit<FeatureRow, "id">[] = [
  // Auth & RBAC
  { module: "Auth & RBAC", titleAr: "تسجيل الدخول والخروج بجلسات JWT آمنة", titleEn: "JWT Sign-in & Sign-out", route: "/login", status: "working" },
  { module: "Auth & RBAC", titleAr: "نظام 8 أدوار وظيفية معتمدة (RBAC)", titleEn: "8-Role RBAC System", route: "/admin", status: "working" },
  { module: "Auth & RBAC", titleAr: "عزل المشاريع على مستوى أعضاء المشروع", titleEn: "Project-Level Isolation", route: "/projects", status: "working" },
  { module: "Auth & RBAC", titleAr: "إخفاء الأسعار والأرباح عن مهندس الموقع والعميل", titleEn: "Sensitive Financial Field Masking", route: "/projects", status: "working" },
  { module: "Auth & RBAC", titleAr: "مصفوفة صلاحيات تفاعلية من الخادم", titleEn: "Server-side Permissions Matrix", route: "/admin", status: "working" },
  { module: "Auth & RBAC", titleAr: "سجل التدقيق الكامل (من/متى/IP/التغيير)", titleEn: "Audit Log with IP & Diff", route: "/admin", status: "working" },
  { module: "Auth & RBAC", titleAr: "الحماية من محاولات الدخول المتكررة (429)", titleEn: "Login Rate Limiting", route: "/login", status: "working" },
  // Company & Brand
  { module: "Company & Brand", titleAr: "تعديل ملف الشركة والهوية المؤسسية", titleEn: "Editable Company Profile", route: "/company", status: "working" },
  { module: "Company & Brand", titleAr: "الهيكل التنظيمي المعتمد للشركة", titleEn: "Company Organization Chart", route: "/company", status: "working" },
  { module: "Company & Brand", titleAr: "ترويسة الطباعة الرسمية بالشعار والرقم الضريبي", titleEn: "Official Print Header with Logo & VAT", route: "/company", status: "working" },
  // Clients & Tenders
  { module: "Clients & Tenders", titleAr: "سجل العملاء (خاص / حكومي / شبه حكومي)", titleEn: "Client Registry", route: "/clients", status: "working" },
  { module: "Clients & Tenders", titleAr: "إنشاء وأرشفة العملاء مع التحقق", titleEn: "Client Create & Archive", route: "/clients", status: "working" },
  { module: "Clients & Tenders", titleAr: "خط أنابيب المناقصات وحالاتها الخمس", titleEn: "Tender Pipeline & Statuses", route: "/tenders", status: "working" },
  { module: "Clients & Tenders", titleAr: "تحديث حالة المناقصة بصلاحيات الاعتماد", titleEn: "Tender Status Transition", route: "/tenders", status: "working" },
  // BOQ & Quotations
  { module: "BOQ & Quotations", titleAr: "جدول كميات هرمي (أقسام وبنود)", titleEn: "Hierarchical BOQ Structure", route: "/quotations", status: "working" },
  { module: "BOQ & Quotations", titleAr: "تحليل سعر البند (مواد/عمالة/معدات/مقاول/مصاريف)", titleEn: "Item Cost Breakdown Analysis", route: "/quotations", status: "working" },
  { module: "BOQ & Quotations", titleAr: "حساب المصاريف الإدارية والأرباح والاحتياطي وVAT 15%", titleEn: "Overhead, Profit, Contingency & 15% VAT", route: "/quotations", status: "working" },
  { module: "BOQ & Quotations", titleAr: "طباعة عرض السعر PDF بقالب الشركة", titleEn: "Printable Quotation PDF", route: "/quotations", status: "working" },
  { module: "BOQ & Quotations", titleAr: "تحويل العرض الفائز إلى عقد + مشروع بضغطة واحدة", titleEn: "1-Click Convert Quote to Contract + Project", route: "/quotations", status: "working" },
  // Contracts & Bonds
  { module: "Contracts & Bonds", titleAr: "سجل العقود (مقطوعية/وحدات/تكلفة+نسبة/تسليم مفتاح)", titleEn: "Contracts Registry & Types", route: "/contracts", status: "working" },
  { module: "Contracts & Bonds", titleAr: "نسب الدفعة المقدمة والمحجوز وغرامات التأخير", titleEn: "Advance, Retention & Delay Cap", route: "/contracts", status: "working" },
  { module: "Contracts & Bonds", titleAr: "الضمانات البنكية وبوالص التأمين", titleEn: "Bank Guarantees & Insurance", route: "/guarantees", status: "working" },
  { module: "Contracts & Bonds", titleAr: "تنبيهات انتهاء الضمانات (30 / 60 / 90 يوماً)", titleEn: "30/60/90-Day Guarantee Expiry Alerts", route: "/guarantees", status: "working" },
  // Projects & Execution
  { module: "Projects & WBS", titleAr: "ملف المشروع الموحد مع حالة RAG", titleEn: "Unified Project File & RAG Status", route: "/projects", status: "working" },
  { module: "Projects & WBS", titleAr: "هيكل تجزئة العمل والجدول الزمني (WBS / Gantt)", titleEn: "WBS & Gantt Timeline", route: "/projects/1", status: "working" },
  { module: "Projects & WBS", titleAr: "منحنى S (المخطط مقابل الفعلي) وتحذير التأخير المبكر", titleEn: "S-Curve & Early Delay Warning", route: "/projects/1", status: "working" },
  { module: "Projects & WBS", titleAr: "سجل المخاطر والقضايا وخطط المعالجة", titleEn: "Risks & Issues Register", route: "/projects/1", status: "working" },
  { module: "Projects & WBS", titleAr: "محاضر الاستلام وقائمة الملاحظات (Punch List)", titleEn: "Handovers & Punch List", route: "/projects/1", status: "working" },
  // Daily Reports
  { module: "Daily Site Reports", titleAr: "التقرير اليومي للموقع المتوافق مع الجوال", titleEn: "Mobile-Friendly Daily Site Report", route: "/daily-reports", status: "working" },
  { module: "Daily Site Reports", titleAr: "التوقيع الإلكتروني المرسوم على التقرير اليومي", titleEn: "Drawn E-Signature on Daily Reports", route: "/daily-reports", status: "working" },
  { module: "Daily Site Reports", titleAr: "التجميع الأسبوعي والشهري للعمالة والمعدات", titleEn: "Weekly/Monthly Labor Roll-ups", route: "/daily-reports", status: "working" },
  { module: "Daily Site Reports", titleAr: "طباعة التقرير اليومي بشعار الشركة والتوقيع", titleEn: "Printable Daily Report PDF", route: "/daily-reports", status: "working" },
  // IPCs & Collections
  { module: "IPCs & Collections", titleAr: "المستخلص الجاري والختامي بترقيم تسلسلي", titleEn: "Interim & Final IPCs with Serial No.", route: "/ipcs", status: "working" },
  { module: "IPCs & Collections", titleAr: "خصم الدفعة المقدمة والمحجوز آلياً من نسب العقد", titleEn: "Contract-Driven Advance & Retention Deductions", route: "/ipcs", status: "working" },
  { module: "IPCs & Collections", titleAr: "التحصيل الفعلي والدفعات الجزئية ومنع التجاوز", titleEn: "Collections & Over-Collection Guard", route: "/ipcs", status: "working" },
  { module: "IPCs & Collections", titleAr: "تنبيهات المستخلصات المتأخرة وطباعة PDF", titleEn: "Overdue IPC Alerts & Print", route: "/ipcs", status: "working" },
  { module: "Change Orders", titleAr: "أوامر التغيير ومطالبات التمديد الزمني (EOT)", titleEn: "Change Orders & Time Extensions", route: "/change-orders", status: "working" },
  // Documents & Letters
  { module: "Documents & Letters", titleAr: "مستودع الوثائق الموحد لكل مشروع", titleEn: "Per-Project Document Hub", route: "/documents", status: "working" },
  { module: "Documents & Letters", titleAr: "ترقيم مسلسل تلقائي للخطابات الصادرة والواردة", titleEn: "Serial-Numbered Outgoing/Incoming Letters", route: "/documents", status: "working" },
  { module: "Documents & Letters", titleAr: "ربط مجلدات وملفات Google Drive", titleEn: "Google Drive Link Integration", route: "/documents", status: "working" },
  { module: "Documents & Letters", titleAr: "تتبع عدد مرات الفتح والبحث والتصفية", titleEn: "Open Tracking, Search & Category Filter", route: "/documents", status: "working" },
  // Approvals, Procurement, HR
  { module: "DOA Approvals", titleAr: "محرك الموافقات (إدارة المشاريع ← مدير المشروع ← المدير العام)", titleEn: "Multi-Step DOA Approval Chain", route: "/approvals", status: "working" },
  { module: "Procurement & HR", titleAr: "سجل الموردين ومقاولي الباطن", titleEn: "Suppliers & Subcontractors Registry", route: "/procurement", status: "working" },
  { module: "Procurement & HR", titleAr: "طلبات التسعير (RFQ) ومقارنة العروض والترسية", titleEn: "RFQ Quote Comparison & Award", route: "/procurement", status: "working" },
  { module: "Procurement & HR", titleAr: "ملفات الموظفين وتوزيعهم وتنبيهات الإقامات (30 يوم)", titleEn: "Employee Roster & Iqama Expiry Alerts", route: "/hr", status: "working" },
  // Dashboards, Import & Planned
  { module: "Dashboards & Import", titleAr: "لوحات الإدارة الـ 8 وتقارير الإنجاز والربحية (WIP)", titleEn: "8 Role Dashboards & Job Costing WIP", route: "/reports", status: "working" },
  { module: "Dashboards & Import", titleAr: "مركز استيراد CSV/Excel مع المعاينة وكشف المكرر", titleEn: "CSV/Excel Import with Duplicate Detection", route: "/imports", status: "working" },
  { module: "Dashboards & Import", titleAr: "تصدير التقارير CSV وطباعة PDF + التواريخ الهجرية", titleEn: "CSV/PDF Export & Hijri-Gregorian Dates", route: "/reports", status: "working" },
  { module: "Dashboards & Import", titleAr: "اللودر المعماري المخصص وتحسين الأداء", titleEn: "Branded SMBA Loader & Performance", route: "/", status: "working" },
  // Interactive Prototypes
  { module: "Dashboards & Import", titleAr: "محاكاة إشعارات واتساب والبريد الإلكتروني", titleEn: "Simulated WhatsApp & Email Notification Log", route: "/reports", status: "prototype" },
  { module: "Documents & Letters", titleAr: "رفع ملفات مباشرة على السحابة (S3/Blob)", titleEn: "Direct Cloud File Upload (S3/Blob)", route: "/documents", status: "prototype" },
  { module: "Daily Site Reports", titleAr: "تطبيق الموقع دون اتصال (Offline PWA Sync)", titleEn: "Offline PWA Site Sync", route: "/daily-reports", status: "prototype" },
  // Planned Phase 2+
  { module: "Planned Phase 2+", titleAr: "الربط مع الفوترة الإلكترونية (ZATCA المرحلة الثانية)", titleEn: "ZATCA Phase 2 E-Invoicing Integration", route: "/ipcs", status: "planned" },
  { module: "Planned Phase 2+", titleAr: "التكامل مع منصة اعتماد الحكومية", titleEn: "Etimad Platform Integration", route: "/tenders", status: "planned" },
  { module: "Planned Phase 2+", titleAr: "الربط المحاسبي الكامل (دفتر الأستاذ والقيود)", titleEn: "Full General Ledger & Accounting Integration", route: "/reports", status: "planned" },
  { module: "Planned Phase 2+", titleAr: "الربط المباشر مع Google Drive API (OAuth)", titleEn: "Live Google Drive API OAuth Sync", route: "/documents", status: "planned" },
];

const ALL_FEATURES: FeatureRow[] = FEATURES_LIST.map((f, i) => ({ id: i + 1, ...f }));

export default function CoveragePage() {
  const { locale } = useApp();
  const [moduleFilter, setModuleFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");

  const modules = Array.from(new Set(ALL_FEATURES.map((f) => f.module)));
  const filtered = ALL_FEATURES.filter((f) => {
    const mOk = moduleFilter === "all" || f.module === moduleFilter;
    const sOk = statusFilter === "all" || f.status === statusFilter;
    return mOk && sOk;
  });

  const workingCount = ALL_FEATURES.filter((f) => f.status === "working").length;
  const protoCount = ALL_FEATURES.filter((f) => f.status === "prototype").length;
  const plannedCount = ALL_FEATURES.filter((f) => f.status === "planned").length;

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold flex items-center gap-2">
          <Grid className="h-6 w-6 text-primary" />
          <span>
            {locale === "ar"
              ? `مصفوفة التغطية الكاملة (${formatNumber(ALL_FEATURES.length, locale)} ميزة فعلية)`
              : `Coverage Matrix (${ALL_FEATURES.length} Features)`}
          </span>
        </h1>
        <p className="text-sm text-muted-foreground">
          {locale === "ar"
            ? "ربط شفاف لكل ميزة مطلوبة بشاشتها الفعلية وحالتها الحقيقية في النظام"
            : "Transparent mapping of every feature to its live screen and actual status"}
        </p>
        <Link
          href="/guide"
          className="no-print inline-flex items-center gap-1.5 mt-2 px-3 py-1.5 rounded-lg border border-border bg-card hover:bg-muted text-xs font-semibold"
        >
          <BookOpen className="h-3.5 w-3.5 text-primary" />
          {locale === "ar" ? "شرح كل شاشة بالتفصيل في دليل الاستخدام" : "Every screen explained in the user guide"}
        </Link>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-4 flex items-center justify-between">
          <div>
            <div className="text-xs font-semibold text-emerald-700 dark:text-emerald-300">
              {locale === "ar" ? "✅ تعمل بالكامل (DB + RBAC)" : "✅ Working (DB + RBAC)"}
            </div>
            <div className="text-2xl font-extrabold mt-1">{formatNumber(workingCount, locale)}</div>
          </div>
          <CheckCircle2 className="h-6 w-6 text-emerald-600" />
        </div>
        <div className="rounded-2xl border border-amber-500/30 bg-amber-500/10 p-4 flex items-center justify-between">
          <div>
            <div className="text-xs font-semibold text-amber-700 dark:text-amber-300">
              {locale === "ar" ? "🟡 نموذج تفاعلي" : "🟡 Interactive Prototype"}
            </div>
            <div className="text-2xl font-extrabold mt-1">{formatNumber(protoCount, locale)}</div>
          </div>
          <Sparkles className="h-6 w-6 text-amber-600" />
        </div>
        <div className="rounded-2xl border border-border bg-card p-4 flex items-center justify-between">
          <div>
            <div className="text-xs font-semibold text-muted-foreground">
              {locale === "ar" ? "⏳ مخطط لها (المرحلة ٢)" : "⏳ Planned (Phase 2+)"}
            </div>
            <div className="text-2xl font-extrabold mt-1">{formatNumber(plannedCount, locale)}</div>
          </div>
          <Clock className="h-6 w-6 text-muted-foreground" />
        </div>
      </div>

      <div className="flex flex-wrap gap-3">
        <select value={moduleFilter} onChange={(e) => setModuleFilter(e.target.value)} className="h-10 px-3 rounded-xl border border-border bg-card text-sm">
          <option value="all">{locale === "ar" ? "جميع الوحدات" : "All Modules"}</option>
          {modules.map((m) => (
            <option key={m} value={m}>{m}</option>
          ))}
        </select>
        <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="h-10 px-3 rounded-xl border border-border bg-card text-sm">
          <option value="all">{locale === "ar" ? "جميع الحالات" : "All Statuses"}</option>
          <option value="working">{locale === "ar" ? "تعمل بالكامل" : "Working"}</option>
          <option value="prototype">{locale === "ar" ? "نموذج تفاعلي" : "Prototype"}</option>
          <option value="planned">{locale === "ar" ? "مخطط لها" : "Planned"}</option>
        </select>
      </div>

      <div className="rounded-2xl border border-border bg-card overflow-x-auto">
        <table className="w-full text-xs">
          <thead className="bg-muted/60 border-b border-border">
            <tr>
              <th className="p-3 text-start">#</th>
              <th className="p-3 text-start">{locale === "ar" ? "الوحدة" : "Module"}</th>
              <th className="p-3 text-start">{locale === "ar" ? "الميزة" : "Feature"}</th>
              <th className="p-3 text-start">{locale === "ar" ? "الحالة" : "Status"}</th>
              <th className="p-3 text-start">{locale === "ar" ? "الشاشة" : "Screen"}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {filtered.map((f) => (
              <tr key={f.id} className="hover:bg-muted/30">
                <td className="p-3 font-mono">{formatNumber(f.id, locale)}</td>
                <td className="p-3 font-semibold">{f.module}</td>
                <td className="p-3">{locale === "ar" ? f.titleAr : f.titleEn}</td>
                <td className="p-3">
                  <span className={`px-2 py-0.5 rounded-full font-semibold ${
                    f.status === "working"
                      ? "bg-emerald-500/15 text-emerald-700"
                      : f.status === "prototype"
                      ? "bg-amber-500/15 text-amber-700"
                      : "bg-muted text-muted-foreground"
                  }`}>
                    {f.status === "working"
                      ? locale === "ar" ? "✅ تعمل" : "Working"
                      : f.status === "prototype"
                      ? locale === "ar" ? "🟡 تفاعلي" : "Prototype"
                      : locale === "ar" ? "⏳ مخطط" : "Planned"}
                  </span>
                </td>
                <td className="p-3">
                  <Link href={f.route} className="font-mono text-primary hover:underline">
                    {f.route}
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
