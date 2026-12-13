import React from "react";

export interface TaxInvoiceParty {
  name: string;
  vatNumber: string;
  address?: string | null;
  crNumber?: string | null;
}

export interface TaxInvoiceData {
  seller: TaxInvoiceParty;
  buyer: TaxInvoiceParty;
  invoiceNumber: string;
  timestamp: string;
  projectName: string;
  projectCode: string;
  periodFrom?: string | null;
  periodTo?: string | null;
  currentAmount: number;
  advanceDeduction: number;
  retentionDeduction: number;
  taxableAmount: number;
  vatAmount: number;
  totalWithVat: number;
  qrImageDataUrl: string;
}

function money(value: number): string {
  return (Math.round(value * 100) / 100).toFixed(2);
}

/**
 * Presentational ZATCA phase-1 tax invoice. Kept separate from the page so it can be
 * rendered with fixture data and inspected before it ever reaches a customer.
 */
export default function TaxInvoiceDocument({ data }: { data: TaxInvoiceData }) {
  return (
    <article dir="rtl" className="mx-auto max-w-3xl bg-white p-6 text-sm text-slate-900">
      <header className="flex items-start justify-between border-b-2 border-slate-400 pb-4">
        <div className="space-y-1">
          <div className="text-lg font-extrabold">{data.seller.name}</div>
          {data.seller.address && <div className="text-xs">{data.seller.address}</div>}
          <div className="text-xs">
            الرقم الضريبي: <span className="font-mono">{data.seller.vatNumber}</span>
          </div>
          {data.seller.crNumber && (
            <div className="text-xs">
              السجل التجاري: <span className="font-mono">{data.seller.crNumber}</span>
            </div>
          )}
        </div>
        <div className="space-y-1 text-left">
          <div className="text-xl font-extrabold">فاتورة ضريبية</div>
          <div className="text-xs">Tax Invoice</div>
          <div className="text-xs">
            رقم الفاتورة: <span className="font-mono">{data.invoiceNumber}</span>
          </div>
          <div className="text-xs">
            تاريخ الإصدار: <span className="font-mono">{data.timestamp.replace("T", " ")}</span>
          </div>
        </div>
      </header>

      <section className="mt-4 grid grid-cols-2 gap-4">
        <div className="rounded-lg border border-slate-300 p-3">
          <div className="mb-1 text-xs font-bold text-slate-500">فاتورة إلى</div>
          <div className="font-semibold">{data.buyer.name}</div>
          <div className="text-xs">
            الرقم الضريبي: <span className="font-mono">{data.buyer.vatNumber}</span>
          </div>
        </div>
        <div className="rounded-lg border border-slate-300 p-3">
          <div className="mb-1 text-xs font-bold text-slate-500">بيانات المشروع</div>
          <div className="font-semibold">{data.projectName}</div>
          <div className="font-mono text-xs">{data.projectCode}</div>
          <div className="text-xs">
            الفترة: {data.periodFrom ?? "—"} إلى {data.periodTo ?? "—"}
          </div>
        </div>
      </section>

      <table className="mt-4 w-full border-collapse text-xs">
        <thead>
          <tr className="bg-slate-100">
            <th className="border border-slate-300 p-2 text-right">البيان</th>
            <th className="border border-slate-300 p-2 text-left">المبلغ الخاضع للضريبة (ر.س)</th>
            <th className="border border-slate-300 p-2 text-left">ضريبة القيمة المضافة 15% (ر.س)</th>
            <th className="border border-slate-300 p-2 text-left">الإجمالي مع الضريبة (ر.س)</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td className="border border-slate-300 p-2">
              أعمال تنفيذ — {data.projectName} (صافي بعد خصم الدفعة المقدمة والمحجوز)
            </td>
            <td className="border border-slate-300 p-2 text-left font-mono">{money(data.taxableAmount)}</td>
            <td className="border border-slate-300 p-2 text-left font-mono">{money(data.vatAmount)}</td>
            <td className="border border-slate-300 p-2 text-left font-mono">{money(data.totalWithVat)}</td>
          </tr>
          <tr className="bg-slate-50 font-bold">
            <td className="border border-slate-300 p-2">الإجمالي</td>
            <td className="border border-slate-300 p-2 text-left font-mono">{money(data.taxableAmount)}</td>
            <td className="border border-slate-300 p-2 text-left font-mono">{money(data.vatAmount)}</td>
            <td className="border border-slate-300 p-2 text-left font-mono">{money(data.totalWithVat)}</td>
          </tr>
        </tbody>
      </table>

      <section className="mt-4 flex items-start justify-between gap-4">
        <div className="space-y-1 text-xs leading-relaxed">
          <div className="font-bold">تفاصيل الخصومات المطبقة على المستخلص</div>
          <div>
            الأعمال الحالية: <span className="font-mono">{money(data.currentAmount)}</span> ر.س
          </div>
          <div>
            الدفعة المقدمة: <span className="font-mono">{money(data.advanceDeduction)}</span> ر.س
          </div>
          <div>
            المحجوز: <span className="font-mono">{money(data.retentionDeduction)}</span> ر.س
          </div>
        </div>
        <div className="text-center">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={data.qrImageDataUrl} alt="رمز الاستجابة السريعة للفاتورة" width={150} height={150} />
          <div className="mt-1 text-[10px] text-slate-500">رمز الفاتورة الإلكترونية (ZATCA)</div>
        </div>
      </section>

      <footer className="mt-6 border-t border-slate-300 pt-3 text-[10px] text-slate-500">
        <p>
          رمز الاستجابة السريعة يحمل الوسوم 1–5 وفق مواصفات هيئة الزكاة والضريبة والجمارك: اسم البائع، الرقم الضريبي،
          وقت الإصدار، الإجمالي مع الضريبة، وإجمالي الضريبة. الوسوم 6–9 (توقيع المستند والمفتاح العام) تتطلب شهادة
          تكامل (CSID) من الهيئة، ولم تُصدر لهذه المنصة بعد.
        </p>
      </footer>
    </article>
  );
}
