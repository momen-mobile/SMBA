import { NextResponse } from "next/server";
import { asc } from "drizzle-orm";
import { z } from "zod";
import { db, contractGuarantees, contracts } from "@/db";
import { ensureCommercialSeeded } from "@/db/seed-commercial";
import { getSessionUser, hasPermission, logAudit } from "@/lib/auth";

export const dynamic = "force-dynamic";

const guaranteeSchema = z.object({
  contractId: z.coerce.number().int().optional().nullable(),
  guaranteeType: z.enum(["bid_bond", "performance", "advance_payment", "maintenance", "insurance"]),
  referenceNo: z.string().min(2).max(64),
  issuerBank: z.string().min(2).max(150),
  amount: z.coerce.number().min(0),
  issueDate: z.string().optional(),
  expiryDate: z.string().min(8),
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
    await ensureCommercialSeeded();
    const user = await getSessionUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    if (!hasPermission(user, "guarantees", "view")) {
      return NextResponse.json({ error: "غير مصرح لك بعرض الضمانات والتأمينات" }, { status: 403 });
    }

    const all = await db.select().from(contractGuarantees).orderBy(asc(contractGuarantees.expiryDate));
    const allContracts = await db.select().from(contracts);
    const contractMap = new Map(allContracts.map((c) => [c.id, c]));

    const data = all.map((g) => ({
      ...g,
      contract: g.contractId ? contractMap.get(g.contractId) ?? null : null,
      ...computeAlertBucket(g.expiryDate),
    }));

    return NextResponse.json({ data, contracts: allContracts });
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

    const body = await request.json();
    const parsed = guaranteeSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Validation failed", details: parsed.error.flatten() }, { status: 400 });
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
    return NextResponse.json({ error: "Failed to create guarantee" }, { status: 500 });
  }
}
