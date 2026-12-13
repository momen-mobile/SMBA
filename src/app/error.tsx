"use client";

import React from "react";
import Link from "next/link";

/**
 * Shown when a screen throws while rendering. Arabic first, with a retry that
 * reloads the screen the user was on instead of leaving a blank page behind.
 */
export default function AppError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div dir="rtl" className="mx-auto max-w-xl space-y-4 rounded-2xl border border-border bg-card p-8 text-center">
      <div className="text-lg font-extrabold">تعذر عرض هذه الشاشة</div>
      <p className="text-sm text-muted-foreground">
        حدث خطأ غير متوقع أثناء تحميل الصفحة. يمكنك إعادة المحاولة الآن، وإذا تكرر الخطأ فأبلغ مسؤول النظام مع الوقت
        واسم الشاشة.
      </p>
      <div className="flex flex-wrap items-center justify-center gap-2 pt-2">
        <button
          onClick={() => reset()}
          className="inline-flex min-h-10 items-center rounded-xl bg-primary px-5 text-sm font-semibold text-primary-foreground"
        >
          إعادة المحاولة
        </button>
        <Link
          href="/"
          className="inline-flex min-h-10 items-center rounded-xl border border-border px-5 text-sm font-semibold hover:bg-muted"
        >
          العودة إلى لوحة التحكم
        </Link>
      </div>
      <p className="text-[11px] text-muted-foreground">
        This screen could not be displayed. Retry, or return to the dashboard and report the time and screen name.
      </p>
    </div>
  );
}
