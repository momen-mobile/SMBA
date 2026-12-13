import { NextResponse } from "next/server";
import { and, desc, eq, inArray, sql } from "drizzle-orm";
import { z } from "zod";
import { db, ipcs, collections, projects, contracts, approvalsWorkflow, approvalSteps } from "@/db";
import { ensureOperationsSeeded } from "@/db/seed-operations";
import { getSessionUser, hasPermission, logAudit } from "@/lib/auth";
import { isFinancialViewer, seesAllProjects } from "@/lib/rbac";
import { formatSerial } from "@/lib/sequences";
import {
  cancelPendingWorkflowsForEntity,
  createApprovalWorkflow,
} from "@/lib/approvals";
import { canArchiveIpc, computeCollectionUpdate } from "@/lib/ipc-integrity";
import { formatSAR } from "@/lib/dates";
import { arabicZodError } from "@/lib/validation";

export const dynamic = "force-dynamic";

const IPC_FIELDS_AR: Record<string, string> = {
  projectId: "المشروع",
  contractId: "العقد",
  ipcType: "نوع المستخلص",
  currentAmount: "قيمة الأعمال الحالية",
  changeOrdersAmount: "قيمة أوامر التغيير",
  periodFrom: "بداية فترة المستخلص",
  periodTo: "نهاية فترة المستخلص",
  dueDate: "تاريخ استحقاق المستخلص",
  notes: "وصف المستخلص",
};

const createIpcSchema = z
  .object({
    projectId: z.coerce.number().int({ message: "اختر المشروع" }),
    contractId: z.coerce.number().int().optional(),
    ipcType: z.enum(["interim", "final"], {
      errorMap: () => ({ message: "نوع المستخلص غير معتمد" }),
    }).default("interim"),
    currentAmount: z.coerce.number().positive("قيمة الأعمال الحالية يجب أن تكون أكبر من صفر"),
    changeOrdersAmount: z.coerce.number().min(0).default(0),
    periodFrom: z
      .string({ required_error: "بداية فترة المستخلص مطلوبة", invalid_type_error: "بداية فترة المستخلص مطلوبة" })
      .regex(/^\d{4}-\d{2}-\d{2}$/, "بداية فترة المستخلص مطلوبة بصيغة تاريخ صحيحة"),
    periodTo: z
      .string({ required_error: "نهاية فترة المستخلص مطلوبة", invalid_type_error: "نهاية فترة المستخلص مطلوبة" })
      .regex(/^\d{4}-\d{2}-\d{2}$/, "نهاية فترة المستخلص مطلوبة بصيغة تاريخ صحيحة"),
    dueDate: z.string().optional(),
    notes: z.string().min(3, "وصف المستخلص مطلوب").optional(),
  })
  .refine((v) => !v.periodFrom || !v.periodTo || v.periodTo >= v.periodFrom, {
    message: "نهاية فترة المستخلص يجب أن تكون بعد بدايتها",
    path: ["periodTo"],
  });

export async function GET() {
  try {
    const user = await getSessionUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    if (!isFinancialViewer(user.roleCode)) {
      return NextResponse.json({ error: "غير مصرح لك بعرض المستخلصات" }, { status: 403 });
    }

    const allAccess = seesAllProjects(user.roleCode);
    const allProjects = allAccess
      ? await db.select().from(projects).where(eq(projects.isArchived, false))
      : user.assignedProjectIds.length > 0
      ? await db
          .select()
          .from(projects)
          .where(and(inArray(projects.id, user.assignedProjectIds), eq(projects.isArchived, false)))
      : [];

    const projIds = allProjects.map((p) => p.id);
    const canViewApprovals = hasPermission(user, "approvals", "view") || hasPermission(user, "approvals", "approve");
    const [ipcList, workflowRows, colList, projectContracts] = projIds.length
      ? await Promise.all([
          db.select().from(ipcs)
            .where(and(inArray(ipcs.projectId, projIds), eq(ipcs.isArchived, false)))
            .orderBy(desc(ipcs.id)),
          canViewApprovals ? db.select({
            entityId: approvalsWorkflow.entityId,
            status: approvalsWorkflow.status,
            currentStep: approvalsWorkflow.currentStep,
            currentRole: approvalSteps.roleCode,
          }).from(approvalsWorkflow)
            .innerJoin(ipcs, and(eq(approvalsWorkflow.entityId, ipcs.id), eq(approvalsWorkflow.projectId, ipcs.projectId)))
            .leftJoin(approvalSteps, and(
              eq(approvalSteps.workflowId, approvalsWorkflow.id),
              eq(approvalSteps.stepOrder, approvalsWorkflow.currentStep),
            ))
            .where(and(eq(approvalsWorkflow.entityType, "ipc"), inArray(ipcs.projectId, projIds), eq(ipcs.isArchived, false)))
            .orderBy(desc(approvalsWorkflow.id), desc(approvalSteps.id)) : [],
          db.select().from(collections).where(and(inArray(collections.projectId, projIds), eq(collections.isArchived, false))).orderBy(desc(collections.id)),
          db
            .select({
              id: contracts.id,
              contractNo: contracts.contractNo,
              projectId: contracts.projectId,
              status: contracts.status,
            })
            .from(contracts)
            .where(and(inArray(contracts.projectId, projIds), eq(contracts.isArchived, false)))
            .orderBy(desc(contracts.id)),
        ])
      : [[], [], [], []];
    const projMap = new Map(allProjects.map((p) => [p.id, p]));
    const workflowsByIpc = new Map<number, Omit<(typeof workflowRows)[number], "entityId">>();
    for (const { entityId, ...workflow } of workflowRows) {
      if (!workflowsByIpc.has(entityId)) workflowsByIpc.set(entityId, workflow);
    }
    const collectionsByIpc = new Map<number, typeof colList>();
    for (const collection of colList) {
      const rows = collectionsByIpc.get(collection.ipcId);
      if (rows) rows.push(collection);
      else collectionsByIpc.set(collection.ipcId, [collection]);
    }

    const data = ipcList.map((i) => {
      const rows = collectionsByIpc.get(i.id) ?? [];
      const ledgerCollected = rows.reduce((sum, c) => sum + Number(c.amount), 0);
      return {
        ...i,
        project: projMap.get(i.projectId) ?? null,
        approvalWorkflow: workflowsByIpc.get(i.id) ?? null,
        collections: rows,
        ledgerCollected: ledgerCollected.toFixed(2),
        // A paid amount that disagrees with the collection log is a money figure the
        // screens disagree about, so the row says so instead of hiding it.
        paidMismatch: Math.abs(ledgerCollected - Number(i.paidAmount)) > 0.005,
      };
    });

    return NextResponse.json({ data, projects: allProjects, contracts: projectContracts });
  } catch (error) {
    console.error("GET /api/ipcs error:", error);
    return NextResponse.json({ error: "تعذر تحميل المستخلصات" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const user = await getSessionUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    if (!isFinancialViewer(user.roleCode)) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const body = await request.json().catch(() => ({}));
    const parsed = createIpcSchema.safeParse(body);
    if (!parsed.success) {
      const arabic = arabicZodError(parsed.error, IPC_FIELDS_AR, "بيانات المستخلص غير مكتملة");
      return NextResponse.json({ error: arabic.error, fields: arabic.fields }, { status: 400 });
    }

    // T14: Verify project exists
    const [proj] = await db
      .select()
      .from(projects)
      .where(and(eq(projects.id, parsed.data.projectId), eq(projects.isArchived, false)))
      .limit(1);
    if (!proj) {
      return NextResponse.json({ error: "المشروع غير موجود" }, { status: 400 });
    }
    if (!seesAllProjects(user.roleCode) && !user.assignedProjectIds.includes(proj.id)) {
      return NextResponse.json({ error: "غير مصرح لك بهذا المشروع" }, { status: 403 });
    }

    // T13: Read advance & retention percentages from the contract. A project may now carry
    // more than one contract, so the caller may name one; otherwise the newest active
    // contract of the project is used, deterministically.
    const projectContracts = await db
      .select()
      .from(contracts)
      .where(and(eq(contracts.projectId, proj.id), eq(contracts.isArchived, false)))
      .orderBy(desc(contracts.id));
    const contract = parsed.data.contractId
      ? projectContracts.find((c) => c.id === parsed.data.contractId)
      : projectContracts.find((c) => c.status === "active") ?? projectContracts[0];
    if (parsed.data.contractId && !contract) {
      return NextResponse.json({ error: "العقد المحدد غير تابع لهذا المشروع" }, { status: 400 });
    }
    if (!contract) {
      return NextResponse.json(
        { error: "لا يوجد عقد مرتبط بهذا المشروع" },
        { status: 400 }
      );
    }

    const prevIpcs = await db
      .select()
      .from(ipcs)
      .where(and(eq(ipcs.projectId, proj.id), eq(ipcs.isArchived, false)));
    const prevCum = prevIpcs.reduce((max, i) => Math.max(max, Number(i.cumulativeAmount)), 0);
    const totalAdvanceRecovered = prevIpcs.reduce(
      (sum, i) => sum + Number(i.advanceDeduction),
      0
    );

    const cur = parsed.data.currentAmount;
    const co = parsed.data.changeOrdersAmount;
    const advPct = Number(contract.advancePct ?? 10) / 100;
    const retPct = Number(contract.retentionPct ?? 10) / 100;
    const maxAdvanceTotal = Number(contract.value) * advPct;
    const remainingAdvanceToRecover = Math.max(0, maxAdvanceTotal - totalAdvanceRecovered);

    const advDed = Number(Math.min(cur * advPct, remainingAdvanceToRecover).toFixed(2));
    const retDed = Number((cur * retPct).toFixed(2));
    const netBeforeVat = Number((cur + co - advDed - retDed).toFixed(2));
    const vat = Number((netBeforeVat * 0.15).toFixed(2));
    const netPayable = Number((netBeforeVat + vat).toFixed(2));
    const ipcNo = await formatSerial("IPC", "ipc", 3);

    const created = await db.transaction(async (tx) => {
      const [inserted] = await tx
        .insert(ipcs)
        .values({
          ipcNo,
          projectId: proj.id,
          contractId: contract.id,
          ipcType: parsed.data.ipcType,
          periodFrom: parsed.data.periodFrom,
          periodTo: parsed.data.periodTo,
          previousCumulative: prevCum.toFixed(2),
          currentAmount: cur.toFixed(2),
          cumulativeAmount: (prevCum + cur).toFixed(2),
          advanceDeduction: advDed.toFixed(2),
          retentionDeduction: retDed.toFixed(2),
          changeOrdersAmount: co.toFixed(2),
          netBeforeVat: netBeforeVat.toFixed(2),
          vatAmount: vat.toFixed(2),
          netPayable: netPayable.toFixed(2),
          paidAmount: "0.00",
          dueDate: parsed.data.dueDate ?? new Date().toISOString().slice(0, 10),
          status: "submitted",
          notes: parsed.data.notes ?? null,
        })
        .returning();

      // T1: Automatically create 3-step DOA approval workflow inside the same transaction
      await createApprovalWorkflow(
        {
          entityType: "ipc",
          entityId: inserted.id,
          entityRef: ipcNo,
          projectId: proj.id,
          titleAr: `اعتماد المستخلص ${ipcNo} – ${proj.nameAr}`,
          titleEn: `Approve IPC ${ipcNo} – ${proj.nameEn}`,
          amount: netPayable.toFixed(2),
          requestedByEmail: user.email,
        },
        tx
      );

      await logAudit(
        {
          userId: user.id,
          userEmail: user.email,
          action: "CREATE",
          entityType: "ipc",
          entityId: inserted.id,
          newValues: { ipcNo, netPayable, advDed, retDed },
        },
        tx
      );

      return inserted;
    });

    return NextResponse.json({ data: created }, { status: 201 });
  } catch (error) {
    console.error("POST /api/ipcs error:", error);
    return NextResponse.json({ error: "تعذر إنشاء المستخلص" }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  try {
    const user = await getSessionUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    if (!isFinancialViewer(user.roleCode)) {
      return NextResponse.json({ error: "غير مصرح لك بتعديل المستخلصات" }, { status: 403 });
    }

    const body = await request.json().catch(() => ({}));

    // T5: Reject manual status overrides from client
    if (body.status !== undefined) {
      return NextResponse.json(
        { error: "لا يمكن تغيير حالة المستخلص يدوياً؛ تُحتسب الحالة من الموافقات والتحصيل فقط" },
        { status: 400 }
      );
    }

    // Archiving is its own path. It used to fall through to the collection branch and
    // fail with "collection amount must be greater than zero" on a request that carried
    // no collection at all, so the button looked broken and said nothing.
    if (body.isArchived === true) {
      const archiveId = Number(body.ipcId ?? new URL(request.url).searchParams.get("id"));
      if (!Number.isInteger(archiveId) || archiveId <= 0) {
        return NextResponse.json({ error: "رقم المستخلص غير صالح" }, { status: 400 });
      }
      const result = await archiveIpc(archiveId, user);
      if ("error" in result) {
        return NextResponse.json({ error: result.error }, { status: result.status });
      }
      return NextResponse.json({ data: result.data });
    }

    const ipcId = Number(body.ipcId);
    const collectAmount = Number(body.collectAmount);
    const paymentMethod = ["bank_transfer", "cheque", "cash"].includes(String(body.paymentMethod ?? ""))
      ? String(body.paymentMethod)
      : "bank_transfer";
    const rawRef = typeof body.referenceNo === "string" ? body.referenceNo.trim() : "";
    const referenceNo = rawRef || `COL-${String(Date.now()).slice(-5)}`;

    if (!Number.isInteger(ipcId) || Number.isNaN(collectAmount) || collectAmount <= 0) {
      return NextResponse.json(
        { error: "مبلغ التحصيل يجب أن يكون أكبر من صفر" },
        { status: 400 }
      );
    }
    const txResult = await db.transaction(async (tx) => {
      const [existing] = await tx
        .select()
        .from(ipcs)
        .where(and(eq(ipcs.id, ipcId), eq(ipcs.isArchived, false)))
        .limit(1);
      if (!existing) {
        return { error: "المستخلص غير موجود", status: 404 as const };
      }
      if (!seesAllProjects(user.roleCode) && !user.assignedProjectIds.includes(existing.projectId)) {
        return { error: "غير مصرح لك بهذا المشروع", status: 403 as const };
      }

      if (rawRef) {
        const [dupRef] = await tx
          .select({ id: collections.id })
          .from(collections)
          .where(and(eq(collections.ipcId, ipcId), eq(collections.referenceNo, rawRef)))
          .limit(1);
        if (dupRef) {
          return { error: "تم تسجيل تحصيل بنفس رقم المرجع مسبقًا", status: 409 as const };
        }
      }

      const calc = computeCollectionUpdate({
        status: existing.status,
        netPayable: existing.netPayable,
        paidAmount: existing.paidAmount,
        collectAmount,
      });
      if (!calc.ok) {
        return {
          error:
            calc.remaining !== undefined
              ? `المبلغ أكبر من المتبقي على المستخلص (المتبقي: ${formatSAR(calc.remaining, "ar")})`
              : calc.error,
          status: 400 as const,
        };
      }

      // The collection log is the record of money received; the paid amount is derived
      // from it, never incremented on its own, so the two can never drift apart.
      await tx.insert(collections).values({
        ipcId: existing.id,
        projectId: existing.projectId,
        paymentDate: new Date().toISOString().slice(0, 10),
        amount: collectAmount.toFixed(2),
        referenceNo,
        paymentMethod,
      });

      const [ledger] = await tx
        .select({ total: sql<string>`coalesce(sum(${collections.amount}), 0)` })
        .from(collections)
        .where(and(eq(collections.ipcId, ipcId), eq(collections.isArchived, false)));
      const ledgerTotal = Number(ledger?.total ?? 0);
      const derivedStatus =
        ledgerTotal >= Number(existing.netPayable)
          ? "paid"
          : existing.status === "overdue"
          ? "overdue"
          : "approved";

      const [updated] = await tx
        .update(ipcs)
        .set({ paidAmount: ledgerTotal.toFixed(2), status: derivedStatus })
        .where(
          and(
            eq(ipcs.id, ipcId),
            eq(ipcs.paidAmount, existing.paidAmount),
            eq(ipcs.status, existing.status),
            eq(ipcs.isArchived, false)
          )
        )
        .returning();

      if (!updated) {
        return {
          error: "تعارض مع عملية تحصيل متزامنة؛ يرجى إعادة المحاولة",
          status: 409 as const,
        };
      }

      await logAudit(
        {
          userId: user.id,
          userEmail: user.email,
          action: "UPDATE",
          entityType: "ipc_collection",
          entityId: ipcId,
          oldValues: { paidAmount: existing.paidAmount, status: existing.status },
          newValues: {
            paidAmount: updated.paidAmount,
            status: updated.status,
            collected: collectAmount,
            referenceNo,
          },
        },
        tx
      );

      return { data: updated, status: 200 as const };
    });

    if ("error" in txResult) {
      return NextResponse.json({ error: txResult.error }, { status: txResult.status });
    }

    return NextResponse.json({ data: txResult.data });
  } catch (error) {
    console.error("PATCH /api/ipcs error:", error);
    return NextResponse.json({ error: "تعذر تسجيل التحصيل" }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try {
    const user = await getSessionUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    if (!isFinancialViewer(user.roleCode)) {
      return NextResponse.json({ error: "غير مصرح لك بأرشفة المستخلصات" }, { status: 403 });
    }
    const { searchParams } = new URL(request.url);
    const id = Number(searchParams.get("id"));
    if (!id) return NextResponse.json({ error: "رقم المستخلص غير صالح" }, { status: 400 });

    const result = await archiveIpc(id, user);
    if ("error" in result) {
      return NextResponse.json({ error: result.error }, { status: result.status });
    }
    return NextResponse.json({ data: result.data });
  } catch (error) {
    console.error("DELETE /api/ipcs error:", error);
    return NextResponse.json({ error: "تعذر أرشفة المستخلص" }, { status: 500 });
  }
}

/**
 * Archives one IPC. Nothing is deleted: the row is hidden, its pending approval steps are
 * cancelled, and the change is written to the audit log. An IPC that is approved or has
 * money collected against it is never archived, and the caller gets the reason.
 */
async function archiveIpc(
  id: number,
  user: { id: number; email: string; roleCode: string; assignedProjectIds: number[] }
): Promise<{ data: unknown } | { error: string; status: 400 | 403 | 404 | 500 }> {
  const [existingIpc] = await db.select().from(ipcs).where(eq(ipcs.id, id)).limit(1);
  if (!existingIpc) return { error: "المستخلص غير موجود", status: 404 as const };
  if (!seesAllProjects(user.roleCode) && !user.assignedProjectIds.includes(existingIpc.projectId)) {
    return { error: "غير مصرح لك بهذا المشروع", status: 403 as const };
  }

  const archiveCheck = canArchiveIpc(existingIpc);
  if (!archiveCheck.allowed) {
    return { error: archiveCheck.error, status: 400 as const };
  }

  const updated = await db.transaction(async (tx) => {
    const [archived] = await tx
      .update(ipcs)
      .set({ isArchived: true })
      .where(and(eq(ipcs.id, id), eq(ipcs.isArchived, false)))
      .returning();

    const cancelledWorkflows = await cancelPendingWorkflowsForEntity(
      "ipc",
      id,
      `تمت أرشفة المستخلص بواسطة ${user.email}`,
      tx
    );

    await logAudit(
      {
        userId: user.id,
        userEmail: user.email,
        action: "DELETE",
        entityType: "ipc",
        entityId: id,
        oldValues: { status: existingIpc.status, isArchived: false },
        newValues: { isArchived: true, cancelledWorkflows },
      },
      tx
    );

    return archived;
  });

  return { data: updated };
}
