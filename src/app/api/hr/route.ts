import { NextResponse } from "next/server";
import { asc, eq } from "drizzle-orm";
import { z } from "zod";
import { db, employees, projects } from "@/db";
import { ensureOperationsSeeded } from "@/db/seed-operations";
import { getSessionUser, hasPermission, logAudit } from "@/lib/auth";

export const dynamic = "force-dynamic";

const empSchema = z.object({
  empNo: z.string().min(2),
  fullNameAr: z.string().min(2),
  fullNameEn: z.string().min(2),
  nationality: z.string().default("سعودي"),
  jobTitleAr: z.string().min(2),
  jobTitleEn: z.string().min(2),
  department: z.string().default("SITE"),
  assignedProjectId: z.coerce.number().int().optional().nullable(),
  iqamaExpiry: z.string().optional().nullable(),
});

export async function GET(request: Request) {
  const archived = new URL(request.url).searchParams.get("archived") === "1";
  try {
    await ensureOperationsSeeded();
    const user = await getSessionUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    if (!hasPermission(user, "hr", "view")) {
      return NextResponse.json({ error: "غير مصرح لك بعرض بيانات الموارد البشرية" }, { status: 403 });
    }

    const list = await db
      .select()
      .from(employees)
      .where(eq(employees.isArchived, archived))
      .orderBy(asc(employees.id));
    const projs = await db.select().from(projects).where(eq(projects.isArchived, false));
    const projMap = new Map(projs.map((p) => [p.id, p]));

    const canSeeSensitiveHr =
      user.roleCode === "GeneralManager" ||
      user.roleCode === "HR" ||
      user.roleCode === "ProjectsManagement";

    const today = new Date();
    const data = list.map((e) => {
      let iqamaDaysLeft: number | null = null;
      if (e.iqamaExpiry) {
        iqamaDaysLeft = Math.ceil(
          (new Date(e.iqamaExpiry).getTime() - today.getTime()) / (1000 * 60 * 60 * 24)
        );
      }
      return {
        id: e.id,
        empNo: e.empNo,
        fullNameAr: e.fullNameAr,
        fullNameEn: e.fullNameEn,
        nationality: e.nationality,
        jobTitleAr: e.jobTitleAr,
        jobTitleEn: e.jobTitleEn,
        department: e.department,
        assignedProjectId: e.assignedProjectId,
        iqamaExpiry: e.iqamaExpiry,
        status: e.status,
        project: e.assignedProjectId ? projMap.get(e.assignedProjectId) ?? null : null,
        iqamaDaysLeft,
        ...(canSeeSensitiveHr
          ? {
              iqamaNumber: e.iqamaNumber,
              insuranceExpiry: e.insuranceExpiry,
              salary: e.salary,
            }
          : {}),
      };
    });

    return NextResponse.json({ data, projects: projs });
  } catch (error) {
    console.error("GET /api/hr error:", error);
    return NextResponse.json({ error: "تعذر تحميل بيانات الموظفين" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const user = await getSessionUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    if (user.roleCode !== "GeneralManager" && user.roleCode !== "HR" && user.roleCode !== "ProjectsManagement") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const body = await request.json().catch(() => ({}));
    const parsed = empSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "بيانات الموظف غير صالحة" }, { status: 400 });
    }

    const [created] = await db.insert(employees).values(parsed.data).returning();
    await logAudit({
      userId: user.id,
      userEmail: user.email,
      action: "CREATE",
      entityType: "employee",
      entityId: created.id,
      newValues: { empNo: created.empNo, fullNameAr: created.fullNameAr },
    });
    return NextResponse.json({ data: created }, { status: 201 });
  } catch (error) {
    console.error("POST /api/hr error:", error);
    const msg = error instanceof Error ? error.message : "";
    if (msg.includes("unique") || msg.includes("duplicate")) {
      return NextResponse.json({ error: "الرقم الوظيفي مستخدم بالفعل" }, { status: 409 });
    }
    return NextResponse.json({ error: "تعذر إضافة الموظف" }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try {
    const user = await getSessionUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    if (
      !hasPermission(user, "hr", "view") ||
      !["GeneralManager", "HR", "ProjectsManagement"].includes(user.roleCode)
    ) {
      return NextResponse.json({ error: "غير مصرح لك بأرشفة الموظفين" }, { status: 403 });
    }
    const { searchParams } = new URL(request.url);
    const id = Number(searchParams.get("id"));
    if (!id) return NextResponse.json({ error: "Invalid id" }, { status: 400 });

    const [updated] = await db
      .update(employees)
      .set({ isArchived: true })
      .where(eq(employees.id, id))
      .returning();

    await logAudit({
      userId: user.id,
      userEmail: user.email,
      action: "DELETE",
      entityType: "employee",
      entityId: id,
      newValues: { isArchived: true },
    });

    return NextResponse.json({ data: updated });
  } catch {
    return NextResponse.json({ error: "تعذر أرشفة الموظف" }, { status: 500 });
  }
}

const employeeUpdateSchema = z.object({
  isArchived: z.boolean().optional(),
  id: z.coerce.number().int().positive(),
  fullNameAr: z.string().min(2).optional(),
  fullNameEn: z.string().min(2).optional(),
  jobTitleAr: z.string().min(2).optional(),
  jobTitleEn: z.string().min(2).optional(),
  department: z.string().optional(),
  assignedProjectId: z.coerce.number().int().nullable().optional(),
  iqamaExpiry: z.string().nullable().optional(),
});

export async function PATCH(request: Request) {
  try {
    const user = await getSessionUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    if (!hasPermission(user, "hr", "view")) {
      return NextResponse.json({ error: "غير مصرح لك بالتعديل" }, { status: 403 });
    }

    const body = await request.json().catch(() => ({}));
    const parsed = employeeUpdateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "بيانات التعديل غير صالحة", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const [row] = await db.select().from(employees).where(eq(employees.id, parsed.data.id)).limit(1);
    if (!row) return NextResponse.json({ error: "السجل غير موجود" }, { status: 404 });

    const { id, ...changes } = parsed.data;
    const patch = Object.fromEntries(Object.entries(changes).filter(([, v]) => v !== undefined));
    if (Object.keys(patch).length === 0) {
      return NextResponse.json({ error: "لا يوجد ما يُعدَّل" }, { status: 400 });
    }

    const [updated] = await db.update(employees).set(patch).where(eq(employees.id, id)).returning();

    await logAudit({
      userId: user.id,
      userEmail: user.email,
      action: "UPDATE",
      entityType: "employee",
      entityId: String(id),
      oldValues: row,
      newValues: patch,
    });

    return NextResponse.json({ data: updated });
  } catch (error) {
    console.error("PATCH /api/hr error:", error);
    return NextResponse.json({ error: "تعذر تحديث السجل" }, { status: 500 });
  }
}
