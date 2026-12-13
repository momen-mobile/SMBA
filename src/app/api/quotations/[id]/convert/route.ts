import { NextResponse } from "next/server";
import { and, eq, isNull } from "drizzle-orm";
import { db, quotations, projects, contracts, boqItems, clients } from "@/db";
import { getSessionUser, hasPermission, logAudit } from "@/lib/auth";
import { formatSerial } from "@/lib/sequences";

export async function POST(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getSessionUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    if (
      !hasPermission(user, "quotations", "view") ||
      !["GeneralManager", "ProjectsManagement", "ProjectManager"].includes(user.roleCode)
    ) {
      return NextResponse.json({ error: "غير مصرح لك بتحويل عروض الأسعار" }, { status: 403 });
    }

    const { id } = await context.params;
    const quoteId = Number(id);
    if (!Number.isInteger(quoteId)) {
      return NextResponse.json({ error: "معرّف العرض غير صالح" }, { status: 400 });
    }

    // T1: Atomic conditional lock on conversionLockedAt + convertedProjectId
    const [lockedQuote] = await db
      .update(quotations)
      .set({ status: "won", conversionLockedAt: new Date() })
      .where(
        and(
          eq(quotations.id, quoteId),
          isNull(quotations.convertedProjectId),
          isNull(quotations.conversionLockedAt)
        )
      )
      .returning();

    if (!lockedQuote) {
      // Another concurrent or previous request already holds the lock / converted it
      for (let attempt = 0; attempt < 6; attempt++) {
        const [existingQuote] = await db
          .select()
          .from(quotations)
          .where(eq(quotations.id, quoteId))
          .limit(1);

        if (!existingQuote) {
          return NextResponse.json({ error: "عرض السعر غير موجود" }, { status: 404 });
        }

        if (existingQuote.convertedProjectId && existingQuote.convertedContractId) {
          const [existingProj] = await db
            .select()
            .from(projects)
            .where(eq(projects.id, existingQuote.convertedProjectId))
            .limit(1);
          const [existingCnt] = await db
            .select()
            .from(contracts)
            .where(eq(contracts.id, existingQuote.convertedContractId))
            .limit(1);

          return NextResponse.json({
            alreadyConverted: true,
            message: "تم تحويل هذا العرض مسبقاً",
            project: existingProj ?? null,
            contract: existingCnt ?? null,
          });
        }
        await new Promise((r) => setTimeout(r, 250));
      }

      return NextResponse.json({
        alreadyConverted: true,
        message: "تم تحويل هذا العرض مسبقاً",
        project: null,
        contract: null,
      });
    }

    const [client] = lockedQuote.clientId
      ? await db.select().from(clients).where(eq(clients.id, lockedQuote.clientId)).limit(1)
      : [];

    const projectCode = await formatSerial("PRJ-QT", "prj", 4);
    const contractNo = await formatSerial("CNT-QT", "cnt", 4);

    // T6: Expected profit excludes BOTH overheadPct AND contingencyPct
    const totalBeforeVat = Number(lockedQuote.totalBeforeVat);
    const subtotalCost = Number(lockedQuote.subtotalCost);
    const overheadPct = Number(lockedQuote.overheadPct);
    const contingencyPct = Number(lockedQuote.contingencyPct);
    const costWithLoads = subtotalCost * (1 + (overheadPct + contingencyPct) / 100);
    const expectedProfit = Math.max(0, Number((totalBeforeVat - costWithLoads).toFixed(2)));

    const [newProject] = await db
      .insert(projects)
      .values({
        code: projectCode,
        nameAr: lockedQuote.titleAr.replace(/^عرض سعر:\s*/u, ""),
        nameEn: lockedQuote.titleEn.replace(/^Quotation:\s*/iu, ""),
        clientNameAr: client?.nameAr ?? null,
        clientNameEn: client?.nameEn ?? null,
        sector: client?.sector ?? "private",
        region: client?.city ?? "الرياض",
        category: "مباني وتشطيبات",
        status: "active",
        ragStatus: "green",
        progressPct: 0,
        plannedPct: 5,
        contractValue: totalBeforeVat.toFixed(2),
        budgetCost: costWithLoads.toFixed(2),
        actualCost: "0.00",
        expectedProfit: expectedProfit.toFixed(2),
        startDate: new Date().toISOString().slice(0, 10),
      })
      .returning();

    const [newContract] = await db
      .insert(contracts)
      .values({
        contractNo,
        projectId: newProject.id,
        clientId: lockedQuote.clientId,
        titleAr: `عقد: ${newProject.nameAr}`,
        titleEn: `Contract: ${newProject.nameEn}`,
        contractType: "lump_sum",
        value: totalBeforeVat.toFixed(2),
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
      .where(eq(boqItems.quotationId, lockedQuote.id));

    await db
      .update(quotations)
      .set({
        convertedContractId: newContract.id,
        convertedProjectId: newProject.id,
      })
      .where(eq(quotations.id, lockedQuote.id));

    await logAudit({
      userId: user.id,
      userEmail: user.email,
      action: "UPDATE",
      entityType: "quotation_convert",
      entityId: lockedQuote.id,
      newValues: {
        projectId: newProject.id,
        projectCode: newProject.code,
        contractId: newContract.id,
        contractNo: newContract.contractNo,
        expectedProfit,
      },
    });

    return NextResponse.json({
      project: newProject,
      contract: newContract,
    });
  } catch (error) {
    console.error("POST /api/quotations/[id]/convert error:", error);
    return NextResponse.json({ error: "فشل تحويل العرض إلى عقد ومشروع" }, { status: 500 });
  }
}
