"use client";

import React from "react";

/** Last-resort boundary for errors thrown in the root layout itself. */
export default function GlobalError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <html lang="ar" dir="rtl">
      <body style={{ fontFamily: "system-ui, sans-serif", margin: 0, padding: "48px 16px", background: "#f8fafc" }}>
        <div style={{ maxWidth: 520, margin: "0 auto", textAlign: "center" }}>
          <div style={{ fontSize: 18, fontWeight: 800, color: "#0f172a" }}>تعذر تحميل النظام</div>
          <p style={{ fontSize: 14, color: "#475569", lineHeight: 1.7 }}>
            حدث خطأ أثناء تحميل التطبيق. أعد المحاولة، وإذا استمر الخطأ فأبلغ مسؤول النظام.
          </p>
          <button
            onClick={() => reset()}
            style={{
              marginTop: 12,
              padding: "10px 22px",
              borderRadius: 12,
              border: "none",
              background: "#0f766e",
              color: "#fff",
              fontSize: 14,
              fontWeight: 700,
              cursor: "pointer",
            }}
          >
            إعادة المحاولة
          </button>
          <p style={{ fontSize: 11, color: "#64748b", marginTop: 12 }}>
            The system could not load. Retry, or report the problem to the system administrator.
          </p>
        </div>
      </body>
    </html>
  );
}
