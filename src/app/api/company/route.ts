import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db, company } from "@/db";
import { getSessionUser, hasPermission, logAudit } from "@/lib/auth";

export const dynamic = "force-dynamic";

const companyUpdateSchema = z.object({
  nameAr: z.string().min(2).max(255),
  nameEn: z.string().min(2).max(255),
  aboutAr: z.string().nullable().optional(),
  aboutEn: z.string().nullable().optional(),
  specializationAr: z.string().nullable().optional(),
  specializationEn: z.string().nullable().optional(),
  hqAr: z.string().max(255).nullable().optional(),
  hqEn: z.string().max(255).nullable().optional(),
  website: z.string().max(255).nullable().optional(),
  phone: z.string().max(50).nullable().optional(),
  email: z.string().max(255).nullable().optional(),
  crNumber: z
    .string()
    .max(50)
    .nullable()
    .optional()
    .refine((v) => !v || /^[12]\d{9}$/.test(v.trim()), {
      message: "رقم السجل التجاري يجب أن يكون ١٠ أرقام ويبدأ بـ ١ أو ٢",
    }),
  vatNumber: z
    .string()
    .max(50)
    .nullable()
    .optional()
    .refine((v) => !v || /^3\d{13}3$/.test(v.trim()), {
      message: "الرقم الضريبي يجب أن يكون ١٥ رقماً ويبدأ وينتهي بـ ٣",
    }),
  foundedYear: z.coerce.number().int().min(1900).max(2100).nullable().optional(),
  employeesRange: z.string().max(50).nullable().optional(),
  classification: z.string().max(100).nullable().optional(),
});

export async function GET() {
  try {
    const [data] = await db.select().from(company).limit(1);
    if (!data) return NextResponse.json({ error: "ملف الشركة غير مهيأ بعد" }, { status: 404 });
    return NextResponse.json({ data });
  } catch (error) {
    console.error("GET /api/company error:", error);
    return NextResponse.json(
      { error: "Failed to load company profile" },
      { status: 500 }
    );
  }
}

export async function PATCH(request: Request) {
  try {
    const actor = await getSessionUser();
    if (!actor) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    if (!hasPermission(actor, "company", "edit")) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const body = await request.json().catch(() => ({}));
    const parsed = companyUpdateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const [existing] = await db.select().from(company).limit(1);
    if (!existing) {
      return NextResponse.json({ error: "ملف الشركة غير مهيأ بعد" }, { status: 404 });
    }
    const [updated] = await db
      .update(company)
      .set({
        ...parsed.data,
        updatedAt: new Date(),
      })
      .where(eq(company.id, existing.id))
      .returning();

    await logAudit({
      userId: actor.id,
      userEmail: actor.email,
      action: "UPDATE",
      entityType: "company",
      entityId: existing.id,
      oldValues: { nameAr: existing.nameAr, nameEn: existing.nameEn, hqAr: existing.hqAr },
      newValues: { nameAr: updated.nameAr, nameEn: updated.nameEn, hqAr: updated.hqAr },
    });

    return NextResponse.json({ data: updated });
  } catch (error) {
    console.error("PATCH /api/company error:", error);
    return NextResponse.json(
      { error: "Failed to update company profile" },
      { status: 500 }
    );
  }
}
