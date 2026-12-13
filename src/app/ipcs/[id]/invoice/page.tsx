import { redirect } from "next/navigation";
import QRCode from "qrcode";
import { eq } from "drizzle-orm";
import { db, ipcs, projects, clients, company } from "@/db";
import { getSessionUser } from "@/lib/auth";
import {
  buildZatcaQrPayload,
  computeZatcaTotals,
  isValidSaudiVatNumber,
  money,
  zatcaTimestamp,
} from "@/lib/zatca";

export const dynamic = "force-dynamic";

export default async function IpcTaxInvoicePage({ params }: { params: Promise<{ id: string }> }) {
  const user = await getSessionUser();
  if (!user) redirect("/login");

  const { id } = await params;
  const ipcId = Number(id);
  if (!Number.isInteger(ipcId) || ipcId <= 0) {
    return <main className="p-8">رقم المستخلص غير صالح.</main>;
  }

  const [ipc] = await db.select().from(ipcs).where(eq(ipcs.id, ipcId)).limit(1);
  if (!ipc) {
    return <main className="p-8">المستخلص غير موجود.</main>;
  }

  const [project] = await db.select().from(projects).where(eq(projects.id, ipc.projectId)).limit(1);
  const [client] = project?.clientNameAr
    ? await db.select().from(clients).where(eq(clients.nameAr, project.clientNameAr)).limit(1)
    : [];
  const [seller] = await db.select().from(company).limit(1);

  const taxable = Number(ipc.netBeforeVat);
  const totals = computeZatcaTotals(taxable);
  const timestamp = zatcaTimestamp(ipc.createdAt ?? new Date());

  const sellerName = seller?.nameAr ?? "شركة صهيب الحافظ وشركاه للمقاولات";
  const sellerVat = seller?.vatNumber ?? "";
  const buyerName = client?.nameAr ?? project?.clientNameAr ?? "—";
  const buyerVat = client?.vatNumber ?? "";

  const qrPayload = buildZatcaQrPayload({
    sellerName,
    vatNumber: sellerVat,
    timestamp,
    totalWithVat: money(totals.totalWithVat),
    vatTotal: money(totals.vatAmount),
  });
  const qrImage = await QRCode.toDataURL(qrPayload, { margin: 1, width: 190 });

  const warnings: string[] = [];
  if (!isValidSaudiVatNumber(sellerVat)) {
    warnings.push("الرقم الضريبي للشركة غير مسجل أو غير صحيح (15 رقماً يبدأ وينتهي بـ 3). أكمل ملف الشركة قبل إصدار الفاتورة.");
  }
  if (ipc.status === "draft") {
    warnings.push("المستخلص مسودة، والفاتورة الضريبية تُصدر بعد الاعتماد.");
  }

  return (
    <main dir="rtl" className="mx-auto max-w-3xl p-6 text-sm text-foreground print:p-0">
      <div className="no-print mb-4 flex items-center justify-between gap-3">
        <a href="/ipcs" className="text-xs font-semibold text-primary underline">
          ← رجوع إلى المستخلصات
        </a>
        <span className="text-xs text-muted-foreground">
          فاتورة ضريبية — المرحلة الأولى (الإصدار) وفق لائحة الفوترة الإلكترونية
        </span>
      </div>

      {warnings.length > 0 && (
        <div className="no-print mb-4 space-y-2">
          {warnings.map((w) => (
            <div key={w} className="rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 text-xs text-amber-800">
              {w}
            </div>
          ))}
        </div>
      )}

      <header className="flex items-start justify-between border-b-2 border-slate-400 pb-4">
        <div className="space-y-1">
          <div className="text-lg font-extrabold">{sellerName}</div>
          {seller?.hqAr && <div className="text-xs">{seller.hqAr}</div>}
          <div className="text-xs">
            الرقم الضريبي: <span className="font-mono">{sellerVat || "غير مسجل"}</span>
          </div>
          {seller?.crNumber && (
            <div className="text-xs">
              السجل التجاري: <span className="font-mono">{seller.crNumber}</span>
            </div>
          )}
        </div>
        <div className="text-left space-y-1">
          <div className="text-xl font-extrabold">فاتورة ضريبية</div>
          <div className="text-xs">Tax Invoice</div>
          <div className="text-xs">
            رقم الفاتورة: <span className="font-mono">{ipc.ipcNo}</span>
          </div>
          <div className="text-xs">
            تاريخ الإصدار: <span className="font-mono">{timestamp.replace("T", " ")}</span>
          </div>
        </div>
      </header>

      <section className="mt-4 grid grid-cols-2 gap-4">
        <div className="rounded-lg border border-slate-300 p-3">
          <div className="mb-1 text-xs font-bold text-muted-foreground">فاتورة إلى</div>
          <div className="font-semibold">{buyerName}</div>
          <div className="text-xs">
            الرقم الضريبي: <span className="font-mono">{buyerVat || "غير مسجل"}</span>
          </div>
        </div>
        <div className="rounded-lg border border-slate-300 p-3">
          <div className="mb-1 text-xs font-bold text-muted-foreground">بيانات المشروع</div>
          <div className="font-semibold">{project?.nameAr ?? "—"}</div>
          <div className="text-xs font-mono">{project?.code ?? ""}</div>
          <div className="text-xs">
            الفترة: {ipc.periodFrom ?? "—"} إلى {ipc.periodTo ?? "—"}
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
              أعمال تنفيذ — {project?.nameAr ?? ""} (صافي بعد خصم الدفعة المقدمة والمحجوز)
            </td>
            <td className="border border-slate-300 p-2 text-left font-mono">{money(totals.taxableAmount)}</td>
            <td className="border border-slate-300 p-2 text-left font-mono">{money(totals.vatAmount)}</td>
            <td className="border border-slate-300 p-2 text-left font-mono">{money(totals.totalWithVat)}</td>
          </tr>
          <tr className="bg-slate-50 font-bold">
            <td className="border border-slate-300 p-2">الإجمالي</td>
            <td className="border border-slate-300 p-2 text-left font-mono">{money(totals.taxableAmount)}</td>
            <td className="border border-slate-300 p-2 text-left font-mono">{money(totals.vatAmount)}</td>
            <td className="border border-slate-300 p-2 text-left font-mono">{money(totals.totalWithVat)}</td>
          </tr>
        </tbody>
      </table>

      <section className="mt-4 flex items-start justify-between gap-4">
        <div className="text-xs leading-relaxed">
          <div className="font-bold">تفاصيل الخصومات المطبقة على المستخلص</div>
          <div>الدفعة المقدمة: <span className="font-mono">{money(Number(ipc.advanceDeduction))}</span> ر.س</div>
          <div>المحجوز: <span className="font-mono">{money(Number(ipc.retentionDeduction))}</span> ر.س</div>
          <div>الأعمال الحالية: <span className="font-mono">{money(Number(ipc.currentAmount))}</span> ر.س</div>
        </div>
        <div className="text-center">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={qrImage} alt="رمز الاستجابة السريعة للفاتورة" width={150} height={150} />
          <div className="mt-1 text-[10px] text-muted-foreground">رمز الفاتورة الإلكترونية (ZATCA)</div>
        </div>
      </section>

      <footer className="mt-6 border-t border-slate-300 pt-3 text-[10px] text-muted-foreground">
        <p>
          رمز الاستجابة السريعة يحمل الوسوم 1–5 وفق مواصفات هيئة الزكاة والضريبة والجمارك: اسم البائع، الرقم الضريبي،
          وقت الإصدار، الإجمالي مع الضريبة، وإجمالي الضريبة. الوسوم 6–9 (توقيع المستند والمفتاح العام) تتطلب شهادة
          تكامل (CSID) من الهيئة، ولم تُصدر لهذه المنصة بعد.
        </p>
      </footer>

      <div className="no-print mt-6 text-xs text-muted-foreground">
        استخدم طباعة المتصفح لإخراج الفاتورة (Ctrl/Cmd + P).
      </div>
    </main>
  );
}
