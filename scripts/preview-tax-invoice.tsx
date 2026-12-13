/**
 * Renders the tax invoice component with representative data and writes a
 * self-contained HTML file, so the document can be inspected (and screenshotted)
 * before it ever reaches a customer. Development utility, not part of the app.
 *
 * Usage: npx tsx scripts/preview-tax-invoice.tsx [outfile]
 */
import fs from "node:fs";
import path from "node:path";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import QRCode from "qrcode";
import TaxInvoiceDocument, { type TaxInvoiceData } from "../src/components/TaxInvoiceDocument";
import { buildZatcaQrPayload, computeZatcaTotals, money, zatcaTimestamp } from "../src/lib/zatca";

async function main() {
  const out = process.argv[2] ?? "/tmp/tax-invoice-preview.html";

  const taxable = 1600000;
  const totals = computeZatcaTotals(taxable);
  const timestamp = zatcaTimestamp(new Date("2026-12-13T15:04:05+03:00"));

  const qr = buildZatcaQrPayload({
    sellerName: "شركة صهيب الحافظ وشركاه للمقاولات",
    vatNumber: "310123456700003",
    timestamp,
    totalWithVat: money(totals.totalWithVat),
    vatTotal: money(totals.vatAmount),
  });
  const qrImageDataUrl = await QRCode.toDataURL(qr, { margin: 1, width: 190 });

  const data: TaxInvoiceData = {
    seller: {
      name: "شركة صهيب الحافظ وشركاه للمقاولات",
      vatNumber: "310123456700003",
      address: "الرياض — حي الملقا، طريق الملك فهد",
      crNumber: "1010456789",
    },
    buyer: {
      name: "شركة آفاق التعليمية",
      vatNumber: "310987654300003",
    },
    invoiceNumber: "IPC-2026-044",
    timestamp,
    projectName: "إنشاء المجمع التعليمي – حي الملقا (الرياض)",
    projectCode: "PRJ-2026-01",
    periodFrom: "2026-11-01",
    periodTo: "2026-11-30",
    currentAmount: 2000000,
    advanceDeduction: 200000,
    retentionDeduction: 200000,
    taxableAmount: totals.taxableAmount,
    vatAmount: totals.vatAmount,
    totalWithVat: totals.totalWithVat,
    qrImageDataUrl,
  };

  const body = renderToStaticMarkup(React.createElement(TaxInvoiceDocument, { data }));

  // Reuse the stylesheet the app itself ships, so the preview shows real styling.
  let css = "";
  const cssDir = path.join(process.cwd(), ".next/static/css");
  if (fs.existsSync(cssDir)) {
    css = fs
      .readdirSync(cssDir)
      .filter((f) => f.endsWith(".css"))
      .map((f) => fs.readFileSync(path.join(cssDir, f), "utf8"))
      .join("\n");
  }

  const devNote = `<div dir="rtl" style="max-width:48rem;margin:16px auto 0;padding:10px 14px;border:1px dashed #94a3b8;border-radius:8px;background:#f8fafc;font:12px/1.7 'DejaVu Sans',sans-serif;color:#475569">
  ملاحظة تطوير (لا تُطبع مع الفاتورة): رمز الاستجابة السريعة يحمل الوسوم 1-5 فقط وفق مواصفات هيئة الزكاة والضريبة والجمارك. الوسوم 6-9 (توقيع المستند والمفتاح العام) تتطلب شهادة تكامل (CSID) من الهيئة، ولم تُصدر لهذه المنصة بعد.
</div>`;

  const html = `<!DOCTYPE html><html lang="ar" dir="rtl"><head><meta charset="utf-8">
<style>${css}
body{background:#e5e7eb;margin:0;padding:24px}
article{box-shadow:0 1px 6px rgba(0,0,0,.18)}
</style></head><body>${body}${devNote}</body></html>`;

  fs.writeFileSync(out, html, "utf8");
  console.log(`written ${out} (css bytes: ${css.length}, qr payload chars: ${qr.length})`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
