import { NextResponse } from "next/server";
import { asc, eq, inArray } from "drizzle-orm";
import { z } from "zod";
import { db, contractGuarantees, contracts } from "@/db";
import { ensureCommercialSeeded } from "@/db/seed-commercial";
import {
  canAccessProject,
  canViewFinancialFields,
  getSessionUser,
  hasPermission,
  logAudit,
} from "@/lib/auth";
import { seesAllProjects } from "@/lib/rbac";
import { arabicZodError } from "@/lib/validation";

export const dynamic = "force-dynamic";

const GUARANTEE_FIELDS_AR: Record<string, string> = {
  contractId: "العقد المرتبط بالضمان",
  guaranteeType: "نوع الضمان",
  referenceNo: "رقم مرجع الضمان",
  issuerBank: "البنك أو شركة التأمين",
  amount: "قيمة الضمان",
  issueDate: "تاريخ إصدار الضمان",
  expiryDate: "تاريخ انتهاء الضمان",
  notes: "ملاحظات الضمان",
};

const guaranteeSchema = z.object({
  contractId: z.coerce.number().int().optional().nullable(),
  guaranteeType: z.enum(["bid_bond", "performance", "advance_payment", "maintenance", "insurance"], {
    errorMap: () => ({ message: "نوع الضمان غير معتمد" }),
  }),
  referenceNo: z.string().min(2, "رقم مرجع الضمان مطلوب").max(64),
  issuerBank: z.string().min(2, "البنك أو شركة التأمين مطلوب").max(150),
  amount: z.coerce.number().min(0, "قيمة الضمان يجب ألا تكون سالبة"),
  issueDate: z.string().optional(),
  expiryDate: z
    .string({ required_error: "تاريخ انتهاء الضمان مطلوب", invalid_type_error: "تاريخ انتهاء الضمان مطلوب" })
    .regex(/^\d{4}-\d{2}-\d{2}$/, "تاريخ انتهاء الضمان مطلوب بصيغة تاريخ صحيحة"),
  notes: z.string().optional(),
});

function computeAlertBucket(expiryDateStr: string) {
  const today = new Date();
  const exp = new Date(expiryDateStr);
  const diffDays = Math.ceil((exp.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
  let bucket: "expired" | "30d" | "60d" | "90d" | "ok" = "ok";
  if (diffDays <= 0) bucket = "expired";
  else if (diffDays <= 30) bucket = "30d";
  else if (diffDays <= 60) bucket = "60d";
  else if (diffDays <= 90) bucket = "90d";
  return { daysRemaining: diffDays, alertBucket: bucket };
}

export async function GET() {
  try {
    const user = await getSessionUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    if (!hasPermission(user, "guarantees", "view")) {
      return NextResponse.json({ error: "غير مصرح لك بعرض الضمانات والتأمينات" }, { status: 403 });
    }

    const allAccess = seesAllProjects(user.roleCode);
    const canSeeFin = canViewFinancialFields(user);
    const allContracts = allAccess
      ? await db.select().from(contracts)
      : user.assignedProjectIds.length > 0
      ? await db.select().from(contracts).where(inArray(contracts.projectId, user.assignedProjectIds))
      : [];
    const contractIds = allContracts.map((c) => c.id);
    const all =
      allAccess
        ? await db.select().from(contractGuarantees).orderBy(asc(contractGuarantees.expiryDate))
        : contractIds.length > 0
        ? await db
            .select()
            .from(contractGuarantees)
            .where(inArray(contractGuarantees.contractId, contractIds))
            .orderBy(asc(contractGuarantees.expiryDate))
        : [];
    const contractMap = new Map(allContracts.map((c) => [c.id, c]));

    const data = all.map((g) => ({
      ...g,
      amount: canSeeFin ? g.amount : null,
      financialsHidden: !canSeeFin,
      contract: g.contractId ? contractMap.get(g.contractId) ?? null : null,
      ...computeAlertBucket(g.expiryDate),
    }));

    return NextResponse.json({ data, contracts: allContracts, financialsVisible: canSeeFin });
  } catch (error) {
    console.error("GET /api/guarantees error:", error);
    return NextResponse.json({ error: "Failed to load guarantees" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const user = await getSessionUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    if (!hasPermission(user, "guarantees", "view") || user.roleCode === "ClientViewer" || user.roleCode === "SiteEngineer") {
      return NextResponse.json({ error: "غير مصرح لك بإضافة ضمان" }, { status: 403 });
    }

    const body = await request.json().catch(() => ({}));
    const parsed = guaranteeSchema.safeParse(body);
    if (!parsed.success) {
      const arabic = arabicZodError(parsed.error, GUARANTEE_FIELDS_AR, "بيانات الضمان غير مكتملة");
      return NextResponse.json({ error: arabic.error, fields: arabic.fields }, { status: 400 });
    }

    if (parsed.data.contractId) {
      const [contract] = await db
        .select({ projectId: contracts.projectId })
        .from(contracts)
        .where(eq(contracts.id, parsed.data.contractId))
        .limit(1);
      if (!contract) {
        return NextResponse.json({ error: "العقد المحدد غير موجود" }, { status: 400 });
      }
      if (!canAccessProject(user, contract.projectId)) {
        return NextResponse.json({ error: "غير مصرح لك بهذا المشروع" }, { status: 403 });
      }
    } else if (!seesAllProjects(user.roleCode)) {
      return NextResponse.json({ error: "يرجى ربط الضمان بعقد ضمن مشاريعك المسندة" }, { status: 400 });
    }

    const [created] = await db
      .insert(contractGuarantees)
      .values({
        contractId: parsed.data.contractId ?? null,
        guaranteeType: parsed.data.guaranteeType,
        referenceNo: parsed.data.referenceNo,
        issuerBank: parsed.data.issuerBank,
        amount: parsed.data.amount.toFixed(2),
        issueDate: parsed.data.issueDate ?? null,
        expiryDate: parsed.data.expiryDate,
        status: "active",
        notes: parsed.data.notes ?? null,
      })
      .returning();

    await logAudit({
      userId: user.id,
      userEmail: user.email,
      action: "CREATE",
      entityType: "guarantee",
      entityId: created.id,
      newValues: created,
    });

    return NextResponse.json({ data: created }, { status: 201 });
  } catch (error) {
    console.error("POST /api/guarantees error:", error);
    return NextResponse.json({ error: "تعذر حفظ الضمان، يرجى المحاولة مرة أخرى" }, { status: 500 });
  }
}

const guaranteeUpdateSchema = z.object({
  id: z.coerce.number().int().positive(),
  issuerBank: z.string().min(2).max(150).optional(),
  amount: z.coerce.number().min(0).optional(),
  expiryDate: z.string().min(8).optional(),
  notes: z.string().nullable().optional(),
  status: z.enum(["active", "expiring_soon", "expired", "released"]).optional(),
});

export async function PATCH(request: Request) {
  try {
    const user = await getSessionUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    if (!hasPermission(user, "guarantees", "view")) {
      return NextResponse.json({ error: "غير مصرح لك بالتعديل" }, { status: 403 });
    }

    const body = await request.json().catch(() => ({}));
    const parsedUpdate = guaranteeUpdateSchema.safeParse(body);
    if (!parsedUpdate.success) {
      const arabic = arabicZodError(parsedUpdate.error, GUARANTEE_FIELDS_AR, "بيانات التعديل غير مكتملة");
      return NextResponse.json({ error: arabic.error, fields: arabic.fields }, { status: 400 });
    }
    const parsed = parsedUpdate;

    const [row] = await db.select().from(contractGuarantees).where(eq(contractGuarantees.id, parsed.data.id)).limit(1);
    if (!row) return NextResponse.json({ error: "السجل غير موجود" }, { status: 404 });

    const { id, ...changes } = parsed.data;
    const patch = Object.fromEntries(Object.entries(changes).filter(([, v]) => v !== undefined));
    if (Object.keys(patch).length === 0) {
      return NextResponse.json({ error: "لا يوجد ما يُعدَّل" }, { status: 400 });
    }

    const [updated] = await db.update(contractGuarantees).set(patch).where(eq(contractGuarantees.id, id)).returning();

    await logAudit({
      userId: user.id,
      userEmail: user.email,
      action: "UPDATE",
      entityType: "guarantee",
      entityId: String(id),
      oldValues: row,
      newValues: patch,
    });

    return NextResponse.json({ data: updated });
  } catch (error) {
    console.error("PATCH /api/guarantees error:", error);
    return NextResponse.json({ error: "تعذر تحديث السجل" }, { status: 500 });
  }
}
