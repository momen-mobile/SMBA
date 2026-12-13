import React from "react";
import Link from "next/link";

/** Arabic 404 so a mistyped or archived link never shows the framework default. */
export default function NotFound() {
  return (
    <div dir="rtl" className="mx-auto max-w-xl space-y-4 rounded-2xl border border-border bg-card p-8 text-center">
      <div className="text-3xl font-extrabold">٤٠٤</div>
      <div className="text-lg font-extrabold">الصفحة غير موجودة</div>
      <p className="text-sm text-muted-foreground">
        الرابط الذي فتحته غير صحيح أو أن السجل الذي يشير إليه مؤرشف. يمكنك العودة إلى لوحة التحكم أو استعراض الوحدات من
        القائمة الجانبية.
      </p>
      <div className="flex flex-wrap items-center justify-center gap-2 pt-2">
        <Link
          href="/"
          className="inline-flex min-h-10 items-center rounded-xl bg-primary px-5 text-sm font-semibold text-primary-foreground"
        >
          لوحة التحكم
        </Link>
        <Link
          href="/projects"
          className="inline-flex min-h-10 items-center rounded-xl border border-border px-5 text-sm font-semibold hover:bg-muted"
        >
          المشاريع
        </Link>
        <Link
          href="/guide"
          className="inline-flex min-h-10 items-center rounded-xl border border-border px-5 text-sm font-semibold hover:bg-muted"
        >
          دليل الاستخدام
        </Link>
      </div>
      <p className="text-[11px] text-muted-foreground">Page not found. Return to the dashboard or browse the modules.</p>
    </div>
  );
}
