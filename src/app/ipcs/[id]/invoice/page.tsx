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
import TaxInvoiceDocument, { type TaxInvoiceData } from "@/components/TaxInvoiceDocument";

export const dynamic = "force-dynamic";

export default async function IpcTaxInvoicePage({ params }: { params: Promise<{ id: string }> }) {
  const user = await getSessionUser();
  if (!user) redirect("/login");

  const { id } = await params;
  const ipcId = Number(id);
  if (!Number.isInteger(ipcId) || ipcId <= 0) {
    return <Blocked reason="رقم المستخلص غير صالح." />;
  }

  const [ipc] = await db.select().from(ipcs).where(eq(ipcs.id, ipcId)).limit(1);
  if (!ipc) {
    return <Blocked reason="المستخلص غير موجود." />;
  }

  const [project] = await db.select().from(projects).where(eq(projects.id, ipc.projectId)).limit(1);
  const [client] = project?.clientNameAr
    ? await db.select().from(clients).where(eq(clients.nameAr, project.clientNameAr)).limit(1)
    : [];
  const [seller] = await db.select().from(company).limit(1);

  const sellerVat = seller?.vatNumber ?? "";
  const buyerVat = client?.vatNumber ?? "";

  // A standard tax invoice is not valid without both VAT registration numbers.
  // Issuance is blocked rather than printing a document with a placeholder.
  const blockers: string[] = [];
  if (!isValidSaudiVatNumber(sellerVat)) {
    blockers.push("الرقم الضريبي للشركة غير مسجل أو غير صحيح في ملف الشركة (15 رقماً يبدأ وينتهي بـ 3).");
  }
  if (!isValidSaudiVatNumber(buyerVat)) {
    blockers.push(
      `الرقم الضريبي للعميل «${client?.nameAr ?? project?.clientNameAr ?? "غير محدد"}» غير مسجل أو غير صحيح (15 رقماً يبدأ وينتهي بـ 3).`
    );
  }
  if (ipc.status === "draft") {
    blockers.push("المستخلص ما زال مسودة، والفاتورة الضريبية تُصدر بعد اعتماده.");
  }
  if (blockers.length > 0) {
    return <Blocked reason={blockers} invoiceNumber={ipc.ipcNo} />;
  }

  const taxable = Number(ipc.netBeforeVat);
  const totals = computeZatcaTotals(taxable);
  const timestamp = zatcaTimestamp(ipc.createdAt ?? new Date());

  const qrPayload = buildZatcaQrPayload({
    sellerName: seller?.nameAr ?? "",
    vatNumber: sellerVat,
    timestamp,
    totalWithVat: money(totals.totalWithVat),
    vatTotal: money(totals.vatAmount),
  });
  const qrImage = await QRCode.toDataURL(qrPayload, { margin: 1, width: 190 });

  const data: TaxInvoiceData = {
    seller: {
      name: seller?.nameAr ?? "",
      vatNumber: sellerVat,
      address: seller?.hqAr ?? null,
      crNumber: seller?.crNumber ?? null,
    },
    buyer: {
      name: client?.nameAr ?? project?.clientNameAr ?? "",
      vatNumber: buyerVat,
    },
    invoiceNumber: ipc.ipcNo,
    timestamp,
    projectName: project?.nameAr ?? "",
    projectCode: project?.code ?? "",
    periodFrom: ipc.periodFrom,
    periodTo: ipc.periodTo,
    currentAmount: Number(ipc.currentAmount),
    advanceDeduction: Number(ipc.advanceDeduction),
    retentionDeduction: Number(ipc.retentionDeduction),
    taxableAmount: totals.taxableAmount,
    vatAmount: totals.vatAmount,
    totalWithVat: totals.totalWithVat,
    qrImageDataUrl: qrImage,
  };

  return (
    <main className="mx-auto max-w-3xl p-6 print:p-0">
      <div className="no-print mb-4 flex items-center justify-between gap-3">
        <a href="/ipcs" className="text-xs font-semibold text-primary underline">
          ← رجوع إلى المستخلصات
        </a>
        <span className="text-xs text-muted-foreground">
          فاتورة ضريبية — المرحلة الأولى (الإصدار) وفق لائحة الفوترة الإلكترونية
        </span>
      </div>
      <TaxInvoiceDocument data={data} />
      <div className="no-print mt-6 text-xs text-muted-foreground">
        استخدم طباعة المتصفح لإخراج الفاتورة (Ctrl/Cmd + P).
      </div>
    </main>
  );
}

function Blocked({ reason, invoiceNumber }: { reason: string | string[]; invoiceNumber?: string }) {
  const reasons = Array.isArray(reason) ? reason : [reason];
  return (
    <main dir="rtl" className="mx-auto max-w-2xl p-6">
      <div className="rounded-2xl border border-red-500/40 bg-red-500/10 p-6">
        <h1 className="text-lg font-extrabold text-red-700">لا يمكن إصدار فاتورة ضريبية</h1>
        {invoiceNumber && (
          <p className="mt-1 text-xs text-red-700">
            المستخلص: <span className="font-mono">{invoiceNumber}</span>
          </p>
        )}
        <ul className="mt-3 list-disc space-y-2 pr-5 text-sm text-red-800">
          {reasons.map((r) => (
            <li key={r}>{r}</li>
          ))}
        </ul>
        <p className="mt-4 text-xs text-red-700">
          أكمل البيانات الناقصة في ملف الشركة أو في سجل العميل، ثم أعد المحاولة. النظام لا يطبع فاتورة ضريبية ناقصة.
        </p>
      </div>
      <a href="/ipcs" className="mt-4 inline-block text-xs font-semibold text-primary underline">
        ← رجوع إلى المستخلصات
      </a>
    </main>
  );
}
