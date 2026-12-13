import { NextResponse } from "next/server";
import { z } from "zod";
import { and, asc, eq, inArray } from "drizzle-orm";
import { db, projects, ipcs, contracts } from "@/db";
import { getSessionUser, hasPermission, logAudit } from "@/lib/auth";
import { ensureMasterSeeded } from "@/db/seed-master";
import { isFinancialViewer, seesAllProjects } from "@/lib/rbac";
import { arabicZodError } from "@/lib/validation";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const archived = new URL(request.url).searchParams.get("archived") === "1";
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    if (!hasPermission(user, "projects", "view")) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const allAccess = seesAllProjects(user.roleCode);
    const rows = allAccess
      ? await db.select().from(projects).where(eq(projects.isArchived, archived)).orderBy(asc(projects.id))
      : user.assignedProjectIds.length > 0
      ? await db
          .select()
          .from(projects)
          .where(and(inArray(projects.id, user.assignedProjectIds), eq(projects.isArchived, archived)))
          .orderBy(asc(projects.id))
      : [];

    const canSeeFinancials =
      isFinancialViewer(user.roleCode) &&
      hasPermission(user, "projects", "view_financials");

    const sanitized = rows.map((p) => {
      if (canSeeFinancials) {
        return p;
      }
      return {
        id: p.id,
        code: p.code,
        nameAr: p.nameAr,
        nameEn: p.nameEn,
        clientNameAr: p.clientNameAr,
        clientNameEn: p.clientNameEn,
        sector: p.sector,
        region: p.region,
        category: p.category,
        status: p.status,
        ragStatus: p.ragStatus,
        progressPct: p.progressPct,
        plannedPct: p.plannedPct,
        startDate: p.startDate,
        endDate: p.endDate,
        financialsHidden: true,
      };
    });

    return NextResponse.json({
      data: sanitized,
      meta: {
        roleCode: user.roleCode,
        allProjectsVisible: allAccess,
        financialsVisible: canSeeFinancials,
      },
    });
  } catch (error) {
    console.error("GET /api/projects error:", error);
    return NextResponse.json({ error: "Failed to load projects" }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try {
    const user = await getSessionUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    if (!hasPermission(user, "projects", "view") || !hasPermission(user, "admin", "manage")) {
      return NextResponse.json({ error: "غير مصرح لك بأرشفة المشاريع" }, { status: 403 });
    }

    const { searchParams } = new URL(request.url);
    const id = Number(searchParams.get("id"));
    if (!id) return NextResponse.json({ error: "معرّف المشروع غير صالح" }, { status: 400 });

    // Cascade-archive linked contracts & IPCs or block if paid IPCs exist
    const activeIpcs = await db
      .select({ id: ipcs.id })
      .from(ipcs)
      .where(and(eq(ipcs.projectId, id), eq(ipcs.isArchived, false)))
      .limit(1);

    const activeContracts = await db
      .select({ id: contracts.id })
      .from(contracts)
      .where(and(eq(contracts.projectId, id), eq(contracts.isArchived, false)))
      .limit(1);

    if (activeIpcs.length > 0 || activeContracts.length > 0) {
      return NextResponse.json(
        { error: "لا يمكن أرشفة مشروع عليه عقود أو مستخلصات نشطة؛ قم بأرشفتها أولاً" },
        { status: 400 }
      );
    }

    const [updated] = await db
      .update(projects)
      .set({ isArchived: true })
      .where(eq(projects.id, id))
      .returning();

    await logAudit({
      userId: user.id,
      userEmail: user.email,
      action: "DELETE",
      entityType: "project",
      entityId: id,
      newValues: { isArchived: true },
    });

    return NextResponse.json({ data: updated });
  } catch (error) {
    console.error("DELETE /api/projects error:", error);
    return NextResponse.json({ error: "تعذر أرشفة المشروع" }, { status: 500 });
  }
}

const requiredDate = (label: string) =>
  z
    .string({ required_error: `${label} مطلوب`, invalid_type_error: `${label} مطلوب` })
    .regex(/^\d{4}-\d{2}-\d{2}$/, `${label} مطلوب بصيغة تاريخ صحيحة (يوم-شهر-سنة)`);

const PROJECT_FIELDS_AR: Record<string, string> = {
  code: "رمز المشروع",
  nameAr: "اسم المشروع بالعربية",
  nameEn: "اسم المشروع بالإنجليزية",
  clientNameAr: "اسم العميل بالعربية",
  clientNameEn: "اسم العميل بالإنجليزية",
  sector: "قطاع المشروع",
  region: "منطقة المشروع",
  category: "تصنيف المشروع",
  status: "حالة المشروع",
  startDate: "تاريخ بداية المشروع",
  endDate: "تاريخ نهاية المشروع",
  contractValue: "قيمة عقد المشروع",
  budgetCost: "ميزانية المشروع",
  expectedProfit: "الربح المتوقع للمشروع",
};

const projectCreateSchema = z
  .object({
    code: z.string().min(2, "رمز المشروع مطلوب").max(32, "رمز المشروع أطول من المسموح"),
    nameAr: z.string().min(2, "اسم المشروع بالعربية مطلوب").max(255),
    nameEn: z.string().min(2, "اسم المشروع بالإنجليزية مطلوب").max(255),
    clientNameAr: z.string().max(255).nullable().optional(),
    clientNameEn: z.string().max(255).nullable().optional(),
    sector: z.enum(["private", "government", "semi_gov"], {
      errorMap: () => ({ message: "قطاع المشروع غير معتمد" }),
    }).default("private"),
    region: z.string().max(100).nullable().optional(),
    category: z.string().max(100).nullable().optional(),
    status: z.enum(["active", "on_hold", "delayed", "completed"], {
      errorMap: () => ({ message: "حالة المشروع غير معتمدة" }),
    }).default("active"),
    startDate: requiredDate("تاريخ بداية المشروع"),
    endDate: requiredDate("تاريخ نهاية المشروع"),
    contractValue: z.coerce.number().min(0).default(0),
    budgetCost: z.coerce.number().min(0).default(0),
    expectedProfit: z.coerce.number().optional(),
  })
  .refine((v) => !v.startDate || !v.endDate || v.endDate >= v.startDate, {
    message: "تاريخ نهاية المشروع يجب أن يكون بعد تاريخ البداية",
    path: ["endDate"],
  });

export async function POST(request: Request) {
  try {
    const user = await getSessionUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    if (!hasPermission(user, "projects", "view") || !hasPermission(user, "admin", "manage")) {
      return NextResponse.json({ error: "غير مصرح لك بإنشاء مشروع" }, { status: 403 });
    }

    const body = await request.json().catch(() => ({}));
    const parsed = projectCreateSchema.safeParse(body);
    if (!parsed.success) {
      const arabic = arabicZodError(parsed.error, PROJECT_FIELDS_AR, "بيانات المشروع غير مكتملة");
      return NextResponse.json({ error: arabic.error, fields: arabic.fields }, { status: 400 });
    }

    const [existing] = await db.select({ id: projects.id }).from(projects).where(eq(projects.code, parsed.data.code)).limit(1);
    if (existing) {
      return NextResponse.json({ error: "رمز المشروع مستخدم بالفعل" }, { status: 409 });
    }

    const data = parsed.data;
    const expectedProfit =
      data.expectedProfit !== undefined
        ? data.expectedProfit
        : Number((data.contractValue - data.budgetCost).toFixed(2));

    const [created] = await db
      .insert(projects)
      .values({
        code: data.code,
        nameAr: data.nameAr,
        nameEn: data.nameEn,
        clientNameAr: data.clientNameAr ?? null,
        clientNameEn: data.clientNameEn ?? null,
        sector: data.sector,
        region: data.region ?? null,
        category: data.category ?? null,
        status: data.status,
        startDate: data.startDate ?? null,
        endDate: data.endDate ?? null,
        contractValue: String(data.contractValue),
        budgetCost: String(data.budgetCost),
        expectedProfit: String(expectedProfit),
        progressPct: 0,
        plannedPct: 0,
        ragStatus: "green",
      })
      .returning();

    await logAudit({
      userId: user.id,
      userEmail: user.email,
      action: "CREATE",
      entityType: "project",
      entityId: created.code,
      newValues: { code: created.code, nameAr: created.nameAr },
    });

    return NextResponse.json({ data: created }, { status: 201 });
  } catch (error) {
    console.error("POST /api/projects error:", error);
    return NextResponse.json({ error: "تعذر إنشاء المشروع" }, { status: 500 });
  }
}

const projectUpdateSchema = z.object({
  isArchived: z.boolean().optional(),
  id: z.coerce.number().int().positive(),
  nameAr: z.string().min(2).max(255).optional(),
  nameEn: z.string().min(2).max(255).optional(),
  clientNameAr: z.string().max(255).nullable().optional(),
  clientNameEn: z.string().max(255).nullable().optional(),
  sector: z.enum(["private", "government", "semi_gov"]).optional(),
  region: z.string().max(100).nullable().optional(),
  category: z.string().max(100).nullable().optional(),
  status: z.enum(["active", "on_hold", "delayed", "completed"]).optional(),
  startDate: z.string().min(8).nullable().optional(),
  endDate: z.string().min(8).nullable().optional(),
  budgetCost: z.coerce.number().min(0).optional(),
});

export async function PATCH(request: Request) {
  try {
    const user = await getSessionUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    if (!hasPermission(user, "projects", "view") || !hasPermission(user, "admin", "manage")) {
      return NextResponse.json({ error: "غير مصرح لك بتعديل المشروع" }, { status: 403 });
    }

    const body = await request.json().catch(() => ({}));
    const parsedUpdate = projectUpdateSchema.safeParse(body);
    if (!parsedUpdate.success) {
      const arabic = arabicZodError(parsedUpdate.error, PROJECT_FIELDS_AR, "بيانات التعديل غير مكتملة");
      return NextResponse.json({ error: arabic.error, fields: arabic.fields }, { status: 400 });
    }
    const parsed = parsedUpdate;

    const [row] = await db.select().from(projects).where(eq(projects.id, parsed.data.id)).limit(1);
    if (!row) return NextResponse.json({ error: "المشروع غير موجود" }, { status: 404 });

    const { id, budgetCost, ...rest } = parsed.data;
    const patch: Record<string, unknown> = Object.fromEntries(
      Object.entries(rest).filter(([, v]) => v !== undefined)
    );
    if (budgetCost !== undefined) patch.budgetCost = String(budgetCost);
    // contract value and the code are deliberately immutable here: the code is the
    // reference used by IPCs, contracts and letters, and the value is set by the contract.
    if (Object.keys(patch).length === 0) {
      return NextResponse.json({ error: "لا يوجد ما يُعدَّل" }, { status: 400 });
    }

    const [updated] = await db.update(projects).set(patch).where(eq(projects.id, id)).returning();

    await logAudit({
      userId: user.id,
      userEmail: user.email,
      action: "UPDATE",
      entityType: "project",
      entityId: row.code,
      oldValues: {
        nameAr: row.nameAr,
        nameEn: row.nameEn,
        status: row.status,
        startDate: row.startDate,
        endDate: row.endDate,
        budgetCost: row.budgetCost,
      },
      newValues: patch,
    });

    return NextResponse.json({ data: updated });
  } catch (error) {
    console.error("PATCH /api/projects error:", error);
    return NextResponse.json({ error: "تعذر تحديث المشروع" }, { status: 500 });
  }
}
