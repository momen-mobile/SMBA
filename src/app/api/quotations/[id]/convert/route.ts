import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db, quotations, projects, contracts, boqItems, clients } from "@/db";
import { getSessionUser, logAudit } from "@/lib/auth";

export async function POST(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getSessionUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    if (
      user.roleCode !== "GeneralManager" &&
      user.roleCode !== "ProjectsManagement" &&
      user.roleCode !== "ProjectManager"
    ) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const { id } = await context.params;
    const quoteId = Number(id);
    const [quote] = await db
      .select()
      .from(quotations)
      .where(eq(quotations.id, quoteId))
      .limit(1);

    if (!quote) {
      return NextResponse.json({ error: "Quotation not found" }, { status: 404 });
    }
    if (quote.convertedContractId && quote.convertedProjectId) {
      return NextResponse.json({
        message: "Already converted",
        contractId: quote.convertedContractId,
        projectId: quote.convertedProjectId,
      });
    }

    const [client] = quote.clientId
      ? await db.select().from(clients).where(eq(clients.id, quote.clientId)).limit(1)
      : [];

    const suffix = String(Date.now()).slice(-4);
    const [newProject] = await db
      .insert(projects)
      .values({
        code: `PRJ-QT-${suffix}`,
        nameAr: quote.titleAr.replace(/^عرض سعر:\s*/u, ""),
        nameEn: quote.titleEn.replace(/^Quotation:\s*/iu, ""),
        clientNameAr: client?.nameAr ?? null,
        clientNameEn: client?.nameEn ?? null,
        sector: client?.sector ?? "private",
        region: client?.city ?? "الرياض",
        category: "مباني وتشطيبات",
        status: "active",
        ragStatus: "green",
        progressPct: 0,
        plannedPct: 5,
        contractValue: quote.totalBeforeVat,
        budgetCost: quote.subtotalCost,
        actualCost: "0.00",
        expectedProfit: (
          Number(quote.totalBeforeVat) - Number(quote.subtotalCost)
        ).toFixed(2),
        startDate: new Date().toISOString().slice(0, 10),
      })
      .returning();

    const [newContract] = await db
      .insert(contracts)
      .values({
        contractNo: `CNT-QT-${suffix}`,
        projectId: newProject.id,
        clientId: quote.clientId,
        titleAr: `عقد: ${newProject.nameAr}`,
        titleEn: `Contract: ${newProject.nameEn}`,
        contractType: "lump_sum",
        value: quote.totalBeforeVat,
        durationDays: 365,
        startDate: new Date().toISOString().slice(0, 10),
        advancePct: "10.00",
        retentionPct: "10.00",
        delayPenaltyCapPct: "10.00",
        status: "active",
      })
      .returning();

    await db
      .update(boqItems)
      .set({ projectId: newProject.id })
      .where(eq(boqItems.quotationId, quote.id));

    await db
      .update(quotations)
      .set({
        status: "won",
        convertedContractId: newContract.id,
        convertedProjectId: newProject.id,
      })
      .where(eq(quotations.id, quote.id));

    await logAudit({
      userId: user.id,
      userEmail: user.email,
      action: "UPDATE",
      entityType: "quotation_convert",
      entityId: quote.id,
      newValues: {
        projectId: newProject.id,
        projectCode: newProject.code,
        contractId: newContract.id,
        contractNo: newContract.contractNo,
      },
    });

    return NextResponse.json({
      project: newProject,
      contract: newContract,
    });
  } catch (error) {
    console.error("POST /api/quotations/[id]/convert error:", error);
    return NextResponse.json({ error: "Conversion failed" }, { status: 500 });
  }
}
