import { NextResponse } from "next/server";
import { sql } from "drizzle-orm";
import { db } from "@/db";
import { getSessionUser, hasPermission } from "@/lib/auth";

export const dynamic = "force-dynamic";

type Finding = {
  key: string;
  severity: "high" | "medium" | "low";
  labelAr: string;
  labelEn: string;
  count: number;
  sample: string[];
  link: string | null;
  detailAr?: string;
  detailEn?: string;
  cleanAr: string;
  cleanEn: string;
};

async function scalar(query: ReturnType<typeof sql>): Promise<number> {
  const res = await db.execute<{ n: number }>(query);
  return Number(res.rows[0]?.n ?? 0);
}

async function rows(query: ReturnType<typeof sql>): Promise<Record<string, unknown>[]> {
  const res = await db.execute<Record<string, unknown>>(query);
  return res.rows as Record<string, unknown>[];
}

/**
 * Read-only data integrity report. Every check here is a conflict the app used to hide:
 * rows whose parent is missing, money attached to records nobody can see, and a paid
 * amount that disagrees with the collection log.
 */
export async function GET() {
  try {
    const user = await getSessionUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    if (!hasPermission(user, "admin", "manage") && user.roleCode !== "GeneralManager") {
      return NextResponse.json({ error: "غير مصرح لك بعرض فحص البيانات" }, { status: 403 });
    }

    const findings: Finding[] = [];

    const orphanIpc = await rows(sql`
      select i.id, i.ipc_no, i.project_id
      from ipcs i
      where i.project_id is not null
        and not exists (select 1 from projects p where p.id = i.project_id)
      order by i.id`);
    findings.push({
      key: "orphan_ipc_project",
      severity: "high",
      labelAr: "مستخلصات تشير إلى مشروع غير موجود",
      labelEn: "IPCs pointing at a project that does not exist",
      cleanAr: "كل مستخلص مرتبط بمشروع موجود",
      cleanEn: "every IPC points at an existing project",
      count: orphanIpc.length,
      sample: orphanIpc.map((r) => `${r.ipc_no} (id ${r.id}, project_id ${r.project_id})`),
      link: "/ipcs",
      detailAr: "هذه الصفوف لا تظهر في أي شاشة ولا تدخل في المجاميع.",
      detailEn: "These rows appear on no screen and are missing from every total.",
    });

    const paidMismatch = await rows(sql`
      select i.id, i.ipc_no, i.paid_amount, coalesce(sum(c.amount), 0) as ledger
      from ipcs i
      left join collections c on c.ipc_id = i.id and c.is_archived = false
      group by i.id, i.ipc_no, i.paid_amount
      having coalesce(sum(c.amount), 0) <> i.paid_amount
      order by i.id`);
    findings.push({
      key: "paid_vs_collections",
      severity: "high",
      labelAr: "المحصّل على المستخلص لا يساوي مجموع تحصيلاته",
      labelEn: "IPC paid amount disagrees with its collection log",
      cleanAr: "المحصّل على كل مستخلص يساوي مجموع تحصيلاته",
      cleanEn: "every IPC paid amount equals its collection log",
      count: paidMismatch.length,
      sample: paidMismatch.map(
        (r) => `${r.ipc_no}: المحصّل ${r.paid_amount} / السجل ${r.ledger}`
      ),
      link: "/ipcs",
      detailAr: "سجل التحصيلات هو المصدر؛ أي فرق يعني رقماً مالياً غير متسق بين شاشتين.",
      detailEn: "The collection log is the source of truth; a gap puts two different money figures on screen.",
    });

    const moneyOnArchived = await rows(sql`
      select i.id, i.ipc_no, count(c.id) as n, coalesce(sum(c.amount), 0) as total
      from collections c
      join ipcs i on i.id = c.ipc_id
      where i.is_archived = true and c.is_archived = false
      group by i.id, i.ipc_no
      order by i.id`);
    findings.push({
      key: "collections_on_archived_ipc",
      severity: "high",
      labelAr: "تحصيلات معلّقة على مستخلص مؤرشف",
      labelEn: "Collections attached to an archived IPC",
      cleanAr: "لا تحصيلات على سجلات مؤرشفة",
      cleanEn: "no collections sit on archived records",
      count: moneyOnArchived.reduce((s, r) => s + Number(r.n), 0),
      sample: moneyOnArchived.map((r) => `${r.ipc_no}: ${r.n} تحصيل بمجموع ${r.total}`),
      link: "/ipcs",
      detailAr: "مال مسجّل على سجل لا يظهر في أي شاشة ولا في المجاميع.",
      detailEn: "Money recorded against a record no screen shows, and outside every total.",
    });

    const collectionsNoIpc = await scalar(sql`
      select count(*)::int as n from collections c
      where c.ipc_id is not null and not exists (select 1 from ipcs i where i.id = c.ipc_id)`);
    findings.push({
      key: "orphan_collection",
      severity: "high",
      labelAr: "تحصيلات تشير إلى مستخلص غير موجود",
      labelEn: "Collections pointing at an IPC that does not exist",
      cleanAr: "كل تحصيل مرتبط بمستخلص موجود",
      cleanEn: "every collection points at an existing IPC",
      count: collectionsNoIpc,
      sample: [],
      link: "/ipcs",
    });

    const noSchedule = await scalar(sql`
      select count(*)::int as n from contracts c
      where not exists (select 1 from payment_schedule p where p.contract_id = c.id)`);
    findings.push({
      key: "contract_without_schedule",
      severity: "medium",
      labelAr: "عقود بلا جدول دفعات",
      labelEn: "Contracts with no payment schedule",
      cleanAr: "كل عقد له جدول دفعات",
      cleanEn: "every contract has a payment schedule",
      count: noSchedule,
      sample: [],
      link: "/contracts",
      detailAr: "لا يمكن مقارنة المستخلصات بالجدول الزمني لهذه العقود.",
      detailEn: "IPCs cannot be checked against a planned schedule for these contracts.",
    });

    const supplierVat = await scalar(sql`
      select count(*)::int as n from suppliers where vat_number is null or trim(vat_number) = ''`);
    findings.push({
      key: "supplier_without_vat",
      severity: "medium",
      labelAr: "موردون بلا رقم ضريبي",
      labelEn: "Suppliers with no VAT number",
      cleanAr: "كل الموردين لديهم رقم ضريبي",
      cleanEn: "every supplier has a VAT number",
      count: supplierVat,
      sample: [],
      link: "/procurement",
    });

    const subVat = await scalar(sql`
      select count(*)::int as n from subcontractors where vat_number is null or trim(vat_number) = ''`);
    findings.push({
      key: "subcontractor_without_vat",
      severity: "medium",
      labelAr: "مقاولو باطن بلا رقم ضريبي",
      labelEn: "Subcontractors with no VAT number",
      cleanAr: "كل مقاولي الباطن لديهم رقم ضريبي",
      cleanEn: "every subcontractor has a VAT number",
      count: subVat,
      sample: [],
      link: "/procurement",
    });

    const clientVat = await rows(sql`
      select id, code from clients where vat_number is null or trim(vat_number) = '' order by id`);
    findings.push({
      key: "client_without_vat",
      severity: "medium",
      labelAr: "عملاء بلا رقم ضريبي",
      labelEn: "Clients with no VAT number",
      cleanAr: "كل العملاء لديهم رقم ضريبي",
      cleanEn: "every client has a VAT number",
      count: clientVat.length,
      sample: clientVat.map((r) => `${r.code} (id ${r.id})`),
      link: "/clients",
      detailAr: "الفاتورة الضريبية تحتاج رقم المشتري الضريبي في البيع بين المنشآت.",
      detailEn: "A tax invoice needs the buyer VAT number for business-to-business sales.",
    });

    const ipcNoContract = await scalar(sql`
      select count(*)::int as n from ipcs where contract_id is null and is_archived = false`);
    findings.push({
      key: "ipc_without_contract",
      severity: "low",
      labelAr: "مستخلصات غير مرتبطة بعقد",
      labelEn: "IPCs not linked to a contract",
      cleanAr: "كل المستخلصات مرتبطة بعقود",
      cleanEn: "every IPC is linked to a contract",
      count: ipcNoContract,
      sample: [],
      link: "/ipcs",
    });

    const archived = await rows(sql`
      select 'contracts' as t, count(*)::int as n from contracts where is_archived = true
      union all select 'projects', count(*)::int from projects where is_archived = true
      union all select 'ipcs', count(*)::int from ipcs where is_archived = true
      union all select 'quotations', count(*)::int from quotations where is_archived = true`);
    const archivedTotal = archived.reduce((s, r) => s + Number(r.n), 0);
    findings.push({
      key: "archived_records",
      severity: "low",
      labelAr: "سجلات مؤرشفة",
      labelEn: "Archived records",
      cleanAr: "لا سجلات مؤرشفة",
      cleanEn: "no archived records",
      count: archivedTotal,
      sample: archived.filter((r) => Number(r.n) > 0).map((r) => `${r.t}: ${r.n}`),
      link: "/contracts",
      detailAr: "الأرشفة ليست حذفاً: يمكن استرجاع أي سجل من زر الاسترجاع في شاشته.",
      detailEn: "Archiving is not deletion: every record can be restored from its own screen.",
    });

    const order = { high: 0, medium: 1, low: 2 } as const;
    findings.sort((a, b) => order[a.severity] - order[b.severity] || b.count - a.count);

    return NextResponse.json({
      data: {
        checkedAt: new Date().toISOString(),
        totalFindings: findings.filter((f) => f.count > 0).length,
        items: findings,
      },
    });
  } catch (error) {
    console.error("GET /api/admin/integrity error:", error);
    return NextResponse.json({ error: "تعذر تنفيذ فحص البيانات" }, { status: 500 });
  }
}
