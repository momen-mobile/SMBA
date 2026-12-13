import { NextResponse } from "next/server";
import { desc } from "drizzle-orm";
import { z } from "zod";
import { db, clients, suppliers, projects, contracts, importJobs } from "@/db";
import { ensureMasterSeeded } from "@/db/seed-master";
import { getSessionUser, hasPermission, logAudit } from "@/lib/auth";

export const dynamic = "force-dynamic";

const importRequestSchema = z.object({
  entityType: z.enum(["clients", "suppliers", "projects", "contracts"]),
  fileName: z.string().min(1).default("import.csv"),
  rows: z.array(z.record(z.string(), z.string())).min(1).max(500),
});

export async function GET() {
  try {
    const user = await getSessionUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    if (!hasPermission(user, "admin", "manage")) {
      return NextResponse.json({ error: "غير مصرح لك بعرض سجل الاستيراد" }, { status: 403 });
    }

    const jobs = await db.select().from(importJobs).orderBy(desc(importJobs.createdAt)).limit(50);
    return NextResponse.json({ data: jobs });
  } catch (error) {
    console.error("GET /api/imports error:", error);
    return NextResponse.json({ error: "تعذر تحميل سجل الاستيراد" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    await ensureMasterSeeded();
    const user = await getSessionUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    if (!hasPermission(user, "admin", "manage")) {
      return NextResponse.json({ error: "غير مصرح لك باستيراد البيانات" }, { status: 403 });
    }

    const body = await request.json().catch(() => ({}));
    const parsed = importRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "بيانات الاستيراد غير صالحة", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const { entityType, fileName, rows } = parsed.data;
    const errors: { row: number; message: string }[] = [];
    let successRows = 0;

    for (let i = 0; i < rows.length; i++) {
      const r = rows[i];
      const rowNum = i + 1;
      try {
        if (entityType === "clients") {
          if (!r.code || !r.nameAr || !r.nameEn) {
            throw new Error("أعمدة مطلوبة مفقودة: code, nameAr, nameEn");
          }
          const ins = await db
            .insert(clients)
            .values({
              code: r.code.trim(),
              nameAr: r.nameAr.trim(),
              nameEn: r.nameEn.trim(),
              sector: r.sector?.trim() || "private",
              contactName: r.contactName?.trim() || null,
              phone: r.phone?.trim() || null,
              email: r.email?.trim() || null,
              city: r.city?.trim() || null,
            })
            .onConflictDoNothing()
            .returning({ id: clients.id });
          if (ins.length === 0) {
            errors.push({ row: rowNum, message: `تم تخطيه: الكود ${r.code.trim()} موجود بالفعل` });
          } else {
            successRows++;
          }
        } else if (entityType === "suppliers") {
          if (!r.code || !r.nameAr || !r.nameEn) {
            throw new Error("أعمدة مطلوبة مفقودة: code, nameAr, nameEn");
          }
          const ins = await db
            .insert(suppliers)
            .values({
              code: r.code.trim(),
              nameAr: r.nameAr.trim(),
              nameEn: r.nameEn.trim(),
              category: r.category?.trim() || "materials",
              contactName: r.contactName?.trim() || null,
              phone: r.phone?.trim() || null,
              email: r.email?.trim() || null,
              city: r.city?.trim() || null,
            })
            .onConflictDoNothing()
            .returning({ id: suppliers.id });
          if (ins.length === 0) {
            errors.push({ row: rowNum, message: `تم تخطيه: الكود ${r.code.trim()} موجود بالفعل` });
          } else {
            successRows++;
          }
        } else if (entityType === "projects") {
          if (!r.code || !r.nameAr || !r.nameEn) {
            throw new Error("أعمدة مطلوبة مفقودة: code, nameAr, nameEn");
          }
          const ins = await db
            .insert(projects)
            .values({
              code: r.code.trim(),
              nameAr: r.nameAr.trim(),
              nameEn: r.nameEn.trim(),
              clientNameAr: r.clientNameAr?.trim() || null,
              region: r.region?.trim() || "الرياض",
              category: r.category?.trim() || "مباني",
              contractValue: r.contractValue?.trim() || "0",
              status: "active",
              ragStatus: "green",
            })
            .onConflictDoNothing()
            .returning({ id: projects.id });
          if (ins.length === 0) {
            errors.push({ row: rowNum, message: `تم تخطيه: الكود ${r.code.trim()} موجود بالفعل` });
          } else {
            successRows++;
          }
        } else if (entityType === "contracts") {
          if (!r.contractNo || !r.titleAr || !r.titleEn) {
            throw new Error("أعمدة مطلوبة مفقودة: contractNo, titleAr, titleEn");
          }
          const ins = await db
            .insert(contracts)
            .values({
              contractNo: r.contractNo.trim(),
              titleAr: r.titleAr.trim(),
              titleEn: r.titleEn.trim(),
              contractType: r.contractType?.trim() || "lump_sum",
              value: r.value?.trim() || "0",
              durationDays: Number(r.durationDays) || 365,
              status: "active",
            })
            .onConflictDoNothing()
            .returning({ id: contracts.id });
          if (ins.length === 0) {
            errors.push({ row: rowNum, message: `تم تخطيه: رقم العقد ${r.contractNo.trim()} موجود بالفعل` });
          } else {
            successRows++;
          }
        }
      } catch (err) {
        errors.push({
          row: rowNum,
          message: err instanceof Error ? err.message : "فشل استيراد الصف",
        });
      }
    }

    const [job] = await db
      .insert(importJobs)
      .values({
        entityType,
        fileName,
        totalRows: rows.length,
        successRows,
        errorRows: errors.length,
        errors,
        importedByUserId: user.id,
        importedByEmail: user.email,
      })
      .returning();

    await logAudit({
      userId: user.id,
      userEmail: user.email,
      action: "CREATE",
      entityType: "import_job",
      entityId: job.id,
      newValues: { entityType, fileName, totalRows: rows.length, successRows, errorRows: errors.length },
    });

    return NextResponse.json({ data: job }, { status: 201 });
  } catch (error) {
    console.error("POST /api/imports error:", error);
    return NextResponse.json({ error: "فشل الاستيراد" }, { status: 500 });
  }
}
