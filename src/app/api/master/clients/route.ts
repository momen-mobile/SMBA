import { NextResponse } from "next/server";
import { asc, eq } from "drizzle-orm";
import { z } from "zod";
import { db, clients } from "@/db";
import { ensureMasterSeeded } from "@/db/seed-master";
import { getSessionUser, hasPermission, logAudit } from "@/lib/auth";
import { arabicZodError } from "@/lib/validation";

export const dynamic = "force-dynamic";

const CLIENT_FIELDS_AR: Record<string, string> = {
  code: "رمز العميل",
  nameAr: "اسم العميل بالعربية",
  nameEn: "اسم العميل بالإنجليزية",
  sector: "قطاع العميل",
  contactName: "مسؤول التواصل",
  phone: "هاتف العميل",
  email: "بريد العميل الإلكتروني",
  city: "مدينة العميل",
  vatNumber: "الرقم الضريبي للعميل",
};

const clientSchema = z.object({
  code: z.string().min(2, "رمز العميل مطلوب").max(32),
  nameAr: z.string().min(2, "اسم العميل بالعربية مطلوب").max(255),
  nameEn: z.string().min(2, "اسم العميل بالإنجليزية مطلوب").max(255),
  sector: z.enum(["private", "government", "semi_gov"]).default("private"),
  contactName: z.string().optional(),
  phone: z.string().optional(),
  email: z.string().optional(),
  city: z.string().optional(),
  vatNumber: z
    .string()
    .optional()
    .refine((v) => !v || /^3\d{13}3$/.test(v.trim()), {
      message: "الرقم الضريبي يجب أن يكون ١٥ رقماً ويبدأ وينتهي بـ ٣",
    }),
});

export async function GET(request: Request) {
  const archived = new URL(request.url).searchParams.get("archived") === "1";
  try {
    const user = await getSessionUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    if (!hasPermission(user, "tenders", "view")) {
      return NextResponse.json({ error: "غير مصرح لك بعرض سجل العملاء" }, { status: 403 });
    }

    const data = await db
      .select()
      .from(clients)
      .where(eq(clients.isActive, !archived))
      .orderBy(asc(clients.id));
    return NextResponse.json({ data });
  } catch (error) {
    console.error("GET /api/master/clients error:", error);
    return NextResponse.json({ error: "تعذر تحميل العملاء" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const user = await getSessionUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    if (!hasPermission(user, "tenders", "view") || user.roleCode === "ClientViewer" || user.roleCode === "SiteEngineer") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const body = await request.json().catch(() => ({}));
    const parsed = clientSchema.safeParse(body);
    if (!parsed.success) {
      const arabic = arabicZodError(parsed.error, CLIENT_FIELDS_AR, "يرجى استكمال الحقول المطلوبة بشكل صحيح");
      return NextResponse.json({ error: arabic.error, fields: arabic.fields }, { status: 400 });
    }

    const [created] = await db.insert(clients).values(parsed.data).returning();
    await logAudit({
      userId: user.id,
      userEmail: user.email,
      action: "CREATE",
      entityType: "client",
      entityId: created.id,
      newValues: created,
    });

    return NextResponse.json({ data: created }, { status: 201 });
  } catch (error) {
    console.error("POST /api/master/clients error:", error);
    const msg = error instanceof Error ? error.message : "";
    if (msg.includes("unique") || msg.includes("duplicate")) {
      return NextResponse.json(
        { error: "الكود مستخدم بالفعل، جرّب كوداً آخر" },
        { status: 409 }
      );
    }
    return NextResponse.json({ error: "تعذر حفظ العميل" }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try {
    const user = await getSessionUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    if (!hasPermission(user, "tenders", "view") || user.roleCode === "ClientViewer" || user.roleCode === "SiteEngineer") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    const { searchParams } = new URL(request.url);
    const id = Number(searchParams.get("id"));
    if (!id) return NextResponse.json({ error: "Invalid id" }, { status: 400 });

    const [updated] = await db
      .update(clients)
      .set({ isActive: false })
      .where(eq(clients.id, id))
      .returning();

    await logAudit({
      userId: user.id,
      userEmail: user.email,
      action: "DELETE",
      entityType: "client",
      entityId: id,
      newValues: { isActive: false },
    });

    return NextResponse.json({ data: updated });
  } catch {
    return NextResponse.json({ error: "تعذر أرشفة العميل" }, { status: 500 });
  }
}

const clientUpdateSchema = z.object({
  isActive: z.boolean().optional(),
  id: z.coerce.number().int().positive(),
  nameAr: z.string().min(2).max(255).optional(),
  nameEn: z.string().min(2).max(255).optional(),
  sector: z.enum(["private", "government", "semi_gov"]).optional(),
  contactName: z.string().nullable().optional(),
  phone: z.string().nullable().optional(),
  email: z.string().nullable().optional(),
  city: z.string().nullable().optional(),
  notes: z.string().nullable().optional(),
  vatNumber: z
    .string()
    .nullable()
    .optional()
    .refine((v) => !v || /^3\d{13}3$/.test(v.trim()), {
      message: "الرقم الضريبي يجب أن يكون ١٥ رقماً ويبدأ وينتهي بـ ٣",
    }),
});

export async function PATCH(request: Request) {
  try {
    const user = await getSessionUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    if (!hasPermission(user, "tenders", "view")) {
      return NextResponse.json({ error: "غير مصرح لك بالتعديل" }, { status: 403 });
    }

    const body = await request.json().catch(() => ({}));
    const parsed = clientUpdateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "بيانات التعديل غير صالحة", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const [row] = await db.select().from(clients).where(eq(clients.id, parsed.data.id)).limit(1);
    if (!row) return NextResponse.json({ error: "السجل غير موجود" }, { status: 404 });

    const { id, ...changes } = parsed.data;
    const patch = Object.fromEntries(Object.entries(changes).filter(([, v]) => v !== undefined));
    if (Object.keys(patch).length === 0) {
      return NextResponse.json({ error: "لا يوجد ما يُعدَّل" }, { status: 400 });
    }

    const [updated] = await db.update(clients).set(patch).where(eq(clients.id, id)).returning();

    await logAudit({
      userId: user.id,
      userEmail: user.email,
      action: "UPDATE",
      entityType: "client",
      entityId: String(id),
      oldValues: row,
      newValues: patch,
    });

    return NextResponse.json({ data: updated });
  } catch (error) {
    console.error("PATCH /api/master/clients error:", error);
    return NextResponse.json({ error: "تعذر تحديث السجل" }, { status: 500 });
  }
}
