import { NextResponse } from "next/server";
import { asc, desc, eq, inArray } from "drizzle-orm";
import { z } from "zod";
import { db, quotations, boqItems, clients, projects, contracts } from "@/db";
import { ensureCommercialSeeded } from "@/db/seed-commercial";
import { getSessionUser, hasPermission, logAudit } from "@/lib/auth";
import { arabicZodError } from "@/lib/validation";

export const dynamic = "force-dynamic";

const boqInputSchema = z.object({
  itemCode: z.string().min(1),
  descriptionAr: z.string().min(1),
  descriptionEn: z.string().min(1),
  unit: z.string().default("م²"),
  quantity: z.coerce.number().min(0).default(1),
  materialsCost: z.coerce.number().min(0).default(0),
  laborCost: z.coerce.number().min(0).default(0),
  equipmentCost: z.coerce.number().min(0).default(0),
  subcontractCost: z.coerce.number().min(0).default(0),
  expensesCost: z.coerce.number().min(0).default(0),
  isSection: z.boolean().default(false),
});

const QUOTE_FIELDS_AR: Record<string, string> = {
  quoteNo: "رقم عرض السعر",
  titleAr: "عنوان العرض بالعربية",
  titleEn: "عنوان العرض بالإنجليزية",
  clientId: "العميل",
  overheadPct: "نسبة المصاريف الإدارية",
  profitPct: "نسبة الربح",
  contingencyPct: "نسبة الطوارئ",
  vatPct: "نسبة ضريبة القيمة المضافة",
  items: "بنود جدول الكميات",
};

const quoteSchema = z.object({
  quoteNo: z.string().min(2).max(64),
  titleAr: z.string().min(2).max(255),
  titleEn: z.string().min(2).max(255),
  clientId: z.coerce.number().int().optional().nullable(),
  overheadPct: z.coerce.number().min(0).max(50).default(8),
  profitPct: z.coerce.number().min(0).max(50).default(12),
  contingencyPct: z.coerce.number().min(0).max(30).default(3),
  vatPct: z.coerce.number().min(0).max(30).default(15),
  items: z.array(boqInputSchema).min(1),
});

export async function GET() {
  try {
    const user = await getSessionUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    if (!hasPermission(user, "quotations", "view")) {
      return NextResponse.json({ error: "غير مصرح لك بعرض عروض الأسعار" }, { status: 403 });
    }

    const allQuotes = await db
      .select()
      .from(quotations)
      .where(eq(quotations.isArchived, false))
      .orderBy(desc(quotations.id));
    const allItems = await db.select().from(boqItems).orderBy(asc(boqItems.sortOrder), asc(boqItems.id));
    const allClients = await db.select().from(clients);
    const clientMap = new Map(allClients.map((c) => [c.id, c]));

    // F2: surface whether the converted project/contract still exists and is visible,
    // so a quotation never claims a live conversion to an archived record.
    const convertedProjectIds = allQuotes
      .map((q) => q.convertedProjectId)
      .filter((v): v is number => typeof v === "number");
    const convertedContractIds = allQuotes
      .map((q) => q.convertedContractId)
      .filter((v): v is number => typeof v === "number");
    const [convProjects, convContracts] = await Promise.all([
      convertedProjectIds.length > 0
        ? db
            .select({ id: projects.id, code: projects.code, isArchived: projects.isArchived })
            .from(projects)
            .where(inArray(projects.id, convertedProjectIds))
        : Promise.resolve([]),
      convertedContractIds.length > 0
        ? db
            .select({ id: contracts.id, contractNo: contracts.contractNo, isArchived: contracts.isArchived })
            .from(contracts)
            .where(inArray(contracts.id, convertedContractIds))
        : Promise.resolve([]),
    ]);
    const convProjectMap = new Map(convProjects.map((p) => [p.id, p]));
    const convContractMap = new Map(convContracts.map((c) => [c.id, c]));

    const data = allQuotes.map((q) => {
      const convProject = q.convertedProjectId ? convProjectMap.get(q.convertedProjectId) ?? null : null;
      const convContract = q.convertedContractId ? convContractMap.get(q.convertedContractId) ?? null : null;
      return {
        ...q,
        client: q.clientId ? clientMap.get(q.clientId) ?? null : null,
        items: allItems.filter((i) => i.quotationId === q.id),
        convertedProjectArchived: q.convertedProjectId ? !convProject || convProject.isArchived : null,
        convertedContractArchived: q.convertedContractId ? !convContract || convContract.isArchived : null,
        convertedProjectCode: convProject?.code ?? null,
        convertedContractNo: convContract?.contractNo ?? null,
      };
    });

    return NextResponse.json({ data, clients: allClients });
  } catch (error) {
    console.error("GET /api/quotations error:", error);
    return NextResponse.json({ error: "Failed to load quotations" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const user = await getSessionUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    if (!hasPermission(user, "quotations", "view") || user.roleCode === "ClientViewer") {
      return NextResponse.json({ error: "غير مصرح لك بإنشاء عرض سعر" }, { status: 403 });
    }

    const body = await request.json().catch(() => ({}));
    const parsed = quoteSchema.safeParse(body);
    if (!parsed.success) {
      const arabic = arabicZodError(parsed.error, QUOTE_FIELDS_AR, "بيانات عرض السعر غير مكتملة");
      return NextResponse.json({ error: arabic.error, fields: arabic.fields }, { status: 400 });
    }

    const { overheadPct, profitPct, contingencyPct, vatPct, items } = parsed.data;
    const markupMultiplier = 1 + (overheadPct + profitPct + contingencyPct) / 100;

    let subtotalCost = 0;
    let totalBeforeVat = 0;

    const preparedItems = items.map((item, idx) => {
      if (item.isSection) {
        return {
          ...item,
          unitPrice: 0,
          totalPrice: 0,
          sortOrder: idx + 1,
        };
      }
      const directUnitCost =
        item.materialsCost +
        item.laborCost +
        item.equipmentCost +
        item.subcontractCost +
        item.expensesCost;
      const unitPrice = Number((directUnitCost * markupMultiplier).toFixed(2));
      const totalPrice = Number((unitPrice * item.quantity).toFixed(2));
      subtotalCost += directUnitCost * item.quantity;
      totalBeforeVat += totalPrice;
      return {
        ...item,
        unitPrice,
        totalPrice,
        sortOrder: idx + 1,
      };
    });

    const vatAmount = Number(((totalBeforeVat * vatPct) / 100).toFixed(2));
    const grandTotal = Number((totalBeforeVat + vatAmount).toFixed(2));

    const [createdQuote] = await db
      .insert(quotations)
      .values({
        quoteNo: parsed.data.quoteNo,
        version: 1,
        clientId: parsed.data.clientId ?? null,
        titleAr: parsed.data.titleAr,
        titleEn: parsed.data.titleEn,
        overheadPct: overheadPct.toFixed(2),
        profitPct: profitPct.toFixed(2),
        contingencyPct: contingencyPct.toFixed(2),
        vatPct: vatPct.toFixed(2),
        subtotalCost: subtotalCost.toFixed(2),
        totalBeforeVat: totalBeforeVat.toFixed(2),
        vatAmount: vatAmount.toFixed(2),
        grandTotal: grandTotal.toFixed(2),
        status: "submitted",
      })
      .returning();

    await db.insert(boqItems).values(
      preparedItems.map((it) => ({
        quotationId: createdQuote.id,
        itemCode: it.itemCode,
        descriptionAr: it.descriptionAr,
        descriptionEn: it.descriptionEn,
        unit: it.unit,
        quantity: it.quantity.toFixed(2),
        materialsCost: it.materialsCost.toFixed(2),
        laborCost: it.laborCost.toFixed(2),
        equipmentCost: it.equipmentCost.toFixed(2),
        subcontractCost: it.subcontractCost.toFixed(2),
        expensesCost: it.expensesCost.toFixed(2),
        unitPrice: it.unitPrice.toFixed(2),
        totalPrice: it.totalPrice.toFixed(2),
        isSection: it.isSection,
        sortOrder: it.sortOrder,
      }))
    );

    await logAudit({
      userId: user.id,
      userEmail: user.email,
      action: "CREATE",
      entityType: "quotation",
      entityId: createdQuote.id,
      newValues: { quoteNo: createdQuote.quoteNo, grandTotal },
    });

    return NextResponse.json({ data: createdQuote }, { status: 201 });
  } catch (error) {
    console.error("POST /api/quotations error:", error);
    const msg = error instanceof Error ? error.message : "";
    if (msg.includes("unique") || msg.includes("duplicate")) {
      return NextResponse.json(
        { error: "رقم عرض السعر مستخدم بالفعل، يرجى اختيار رقم آخر" },
        { status: 409 }
      );
    }
    return NextResponse.json({ error: "تعذر إنشاء عرض السعر" }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try {
    const user = await getSessionUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    if (!hasPermission(user, "quotations", "view") || user.roleCode === "SiteEngineer") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    const { searchParams } = new URL(request.url);
    const id = Number(searchParams.get("id"));
    if (!id) return NextResponse.json({ error: "Invalid id" }, { status: 400 });

    const [updated] = await db
      .update(quotations)
      .set({ isArchived: true })
      .where(eq(quotations.id, id))
      .returning();

    await logAudit({
      userId: user.id,
      userEmail: user.email,
      action: "DELETE",
      entityType: "quotation",
      entityId: id,
      newValues: { isArchived: true },
    });

    return NextResponse.json({ data: updated });
  } catch (error) {
    console.error("DELETE /api/quotations error:", error);
    return NextResponse.json({ error: "تعذر أرشفة عرض السعر" }, { status: 500 });
  }
}
