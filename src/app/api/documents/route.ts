import { NextResponse } from "next/server";
import { and, desc, eq, inArray, sql } from "drizzle-orm";
import { z } from "zod";
import { db, documents, correspondence, projects } from "@/db";
import { ensureOperationsSeeded } from "@/db/seed-operations";
import { getSessionUser, hasPermission, logAudit } from "@/lib/auth";
import { seesAllProjects } from "@/lib/rbac";
import { formatSerial } from "@/lib/sequences";
import { arabicZodError } from "@/lib/validation";

export const dynamic = "force-dynamic";

const DOCUMENT_FIELDS_AR: Record<string, string> = {
  kind: "نوع السجل (وثيقة أو خطاب)",
  projectId: "المشروع",
  category: "تصنيف الوثيقة",
  titleAr: "العنوان بالعربية",
  titleEn: "العنوان بالإنجليزية",
  direction: "اتجاه الخطاب (صادر أو وارد)",
  partyName: "الجهة",
  driveUrl: "رابط الملف",
  tags: "الوسوم",
};

const createDocSchema = z.object({
  kind: z.enum(["document", "correspondence"], {
    errorMap: () => ({ message: "نوع السجل غير معتمد" }),
  }).default("document"),
  projectId: z.coerce.number().int().optional().nullable(),
  category: z.string().default("other"),
  titleAr: z.string().min(2, "العنوان بالعربية مطلوب"),
  titleEn: z.string().min(2, "العنوان بالإنجليزية مطلوب"),
  direction: z.enum(["outgoing", "incoming"], {
    errorMap: () => ({ message: "اتجاه الخطاب غير معتمد" }),
  }).default("outgoing"),
  partyName: z.string().optional(),
  driveUrl: z.string().optional(),
  tags: z.string().optional(),
});

export async function GET(request: Request) {
  try {
    const user = await getSessionUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    if (!hasPermission(user, "documents", "view")) {
      return NextResponse.json({ error: "غير مصرح لك بعرض الوثائق والمراسلات" }, { status: 403 });
    }

    const allAccess = seesAllProjects(user.roleCode);
    const { searchParams } = new URL(request.url);
    const projectIdParam = searchParams.get("projectId");
    let requestedProjectId: number | null = null;
    if (projectIdParam !== null && projectIdParam !== "") {
      requestedProjectId = Number(projectIdParam);
      if (!Number.isInteger(requestedProjectId) || requestedProjectId <= 0) {
        return NextResponse.json({ error: "رقم المشروع غير صالح" }, { status: 400 });
      }
      if (!allAccess && !user.assignedProjectIds.includes(requestedProjectId)) {
        return NextResponse.json({ error: "غير مصرح لك بهذا المشروع" }, { status: 403 });
      }
    }

    let accessibleProjects = allAccess
      ? await db.select().from(projects).where(eq(projects.isArchived, false))
      : user.assignedProjectIds.length > 0
      ? await db
          .select()
          .from(projects)
          .where(and(inArray(projects.id, user.assignedProjectIds), eq(projects.isArchived, false)))
      : [];

    if (requestedProjectId !== null) {
      accessibleProjects = accessibleProjects.filter((p) => p.id === requestedProjectId);
      if (accessibleProjects.length === 0) {
        return NextResponse.json({ error: "المشروع غير موجود" }, { status: 404 });
      }
    }

    const projIds = accessibleProjects.map((p) => p.id);
    const docs =
      projIds.length > 0
        ? await db
            .select()
            .from(documents)
            .where(and(inArray(documents.projectId, projIds), eq(documents.isArchived, false)))
            .orderBy(desc(documents.id))
        : [];
    const letters =
      projIds.length > 0
        ? await db
            .select()
            .from(correspondence)
            .where(inArray(correspondence.projectId, projIds))
            .orderBy(desc(correspondence.id))
        : [];

    const projMap = new Map(accessibleProjects.map((p) => [p.id, p]));

    return NextResponse.json({
      documents: docs.map((d) => ({ ...d, project: d.projectId ? projMap.get(d.projectId) ?? null : null })),
      correspondence: letters.map((l) => ({ ...l, project: l.projectId ? projMap.get(l.projectId) ?? null : null })),
      projects: accessibleProjects,
    });
  } catch (error) {
    console.error("GET /api/documents error:", error);
    return NextResponse.json({ error: "تعذر تحميل الوثائق" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const user = await getSessionUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    if (!hasPermission(user, "documents", "view") || user.roleCode === "ClientViewer") {
      return NextResponse.json({ error: "غير مصرح لك بإضافة وثيقة" }, { status: 403 });
    }

    const body = await request.json().catch(() => ({}));
    const parsed = createDocSchema.safeParse(body);
    if (!parsed.success) {
      const arabic = arabicZodError(parsed.error, DOCUMENT_FIELDS_AR, "بيانات الوثيقة غير مكتملة");
      return NextResponse.json({ error: arabic.error, fields: arabic.fields }, { status: 400 });
    }

    const allAccess = seesAllProjects(user.roleCode);

    if (parsed.data.projectId) {
      const [proj] = await db
        .select({ id: projects.id })
        .from(projects)
        .where(and(eq(projects.id, parsed.data.projectId), eq(projects.isArchived, false)))
        .limit(1);
      if (!proj) {
        return NextResponse.json({ error: "المشروع غير موجود" }, { status: 400 });
      }
      if (!allAccess && !user.assignedProjectIds.includes(parsed.data.projectId)) {
        return NextResponse.json({ error: "غير مصرح لك بهذا المشروع" }, { status: 403 });
      }
    } else if (!allAccess) {
      return NextResponse.json({ error: "يجب تحديد المشروع" }, { status: 400 });
    }

    if (parsed.data.kind === "correspondence") {
      const prefix = parsed.data.direction === "outgoing" ? "SMBA-OUT" : "SMBA-IN";
      const seqKey = parsed.data.direction === "outgoing" ? "out" : "in";
      const serialNo = await formatSerial(prefix, seqKey, 4);
      const [created] = await db
        .insert(correspondence)
        .values({
          projectId: parsed.data.projectId ?? null,
          direction: parsed.data.direction,
          serialNo,
          subjectAr: parsed.data.titleAr,
          subjectEn: parsed.data.titleEn,
          partyName: parsed.data.partyName || "طرف خارجي",
          letterDate: new Date().toISOString().slice(0, 10),
          driveUrl: parsed.data.driveUrl || null,
          status: parsed.data.direction === "outgoing" ? "sent" : "received",
        })
        .returning();

      await logAudit({
        userId: user.id,
        userEmail: user.email,
        action: "CREATE",
        entityType: "correspondence",
        entityId: created.id,
        newValues: { serialNo },
      });

      return NextResponse.json({ data: created, serialNo }, { status: 201 });
    }

    const serialNo = await formatSerial("DOC", "doc", 4);
    const [created] = await db
      .insert(documents)
      .values({
        projectId: parsed.data.projectId ?? null,
        category: parsed.data.category,
        titleAr: parsed.data.titleAr,
        titleEn: parsed.data.titleEn,
        serialNo,
        driveUrl: parsed.data.driveUrl || null,
        tags: parsed.data.tags || null,
        uploadedByEmail: user.email,
      })
      .returning();

    await logAudit({
      userId: user.id,
      userEmail: user.email,
      action: "CREATE",
      entityType: "document",
      entityId: created.id,
      newValues: { serialNo, titleAr: created.titleAr },
    });

    return NextResponse.json({ data: created, serialNo }, { status: 201 });
  } catch (error) {
    console.error("POST /api/documents error:", error);
    return NextResponse.json({ error: "تعذر حفظ الوثيقة، يرجى المحاولة مرة أخرى" }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  try {
    const user = await getSessionUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    if (!hasPermission(user, "documents", "view") || user.roleCode === "ClientViewer") {
      return NextResponse.json({ error: "غير مصرح لك بتعديل الوثيقة" }, { status: 403 });
    }
    const body = await request.json().catch(() => ({}));

    // Editing a serial letter's content: subject and party only. The serial number,
    // direction, project and date are immutable once issued.
    if (body.letterId) {
      const letterId = Number(body.letterId);
      if (!Number.isInteger(letterId) || letterId <= 0) {
        return NextResponse.json({ error: "رقم الخطاب غير صالح" }, { status: 400 });
      }
      const patchSchema = z
        .object({
          subjectAr: z.string().min(3).max(255).optional(),
          subjectEn: z.string().min(3).max(255).optional(),
          partyName: z.string().min(2).max(255).optional(),
        })
        .refine((v) => Object.keys(v).length > 0, { message: "لا يوجد ما يُعدَّل" });
      const parsedPatch = patchSchema.safeParse(body);
      if (!parsedPatch.success) {
        return NextResponse.json(
          { error: "بيانات التعديل غير صالحة", details: parsedPatch.error.flatten() },
          { status: 400 }
        );
      }
      const [letter] = await db
        .select()
        .from(correspondence)
        .where(eq(correspondence.id, letterId))
        .limit(1);
      if (!letter) return NextResponse.json({ error: "الخطاب غير موجود" }, { status: 404 });
      if (
        !seesAllProjects(user.roleCode) &&
        (!letter.projectId || !user.assignedProjectIds.includes(letter.projectId))
      ) {
        return NextResponse.json({ error: "غير مصرح لك بهذا المشروع" }, { status: 403 });
      }
      const [updated] = await db
        .update(correspondence)
        .set(parsedPatch.data)
        .where(eq(correspondence.id, letterId))
        .returning();
      await logAudit({
        userId: user.id,
        userEmail: user.email,
        action: "UPDATE",
        entityType: "correspondence",
        entityId: letter.serialNo,
        oldValues: { subjectAr: letter.subjectAr, subjectEn: letter.subjectEn, partyName: letter.partyName },
        newValues: parsedPatch.data,
      });
      return NextResponse.json({ data: updated });
    }

    const docId = Number(body.docId);
    if (!docId) return NextResponse.json({ error: "Invalid docId" }, { status: 400 });

    const [doc] = await db.select().from(documents).where(eq(documents.id, docId)).limit(1);
    if (!doc) return NextResponse.json({ error: "الوثيقة غير موجودة" }, { status: 404 });

    if (
      !seesAllProjects(user.roleCode) &&
      (!doc.projectId || !user.assignedProjectIds.includes(doc.projectId))
    ) {
      return NextResponse.json({ error: "غير مصرح لك بهذا المشروع" }, { status: 403 });
    }

    await db
      .update(documents)
      .set({
        openCount: sql`${documents.openCount} + 1`,
        lastOpenedAt: new Date(),
      })
      .where(eq(documents.id, docId));

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Failed to track open" }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try {
    const user = await getSessionUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    if (!hasPermission(user, "documents", "view") || user.roleCode === "ClientViewer") {
      return NextResponse.json({ error: "غير مصرح لك بأرشفة الوثيقة" }, { status: 403 });
    }
    const { searchParams } = new URL(request.url);
    const id = Number(searchParams.get("id"));
    if (!id) return NextResponse.json({ error: "Invalid id" }, { status: 400 });

    const [existingDoc] = await db.select().from(documents).where(eq(documents.id, id)).limit(1);
    if (!existingDoc) return NextResponse.json({ error: "الوثيقة غير موجودة" }, { status: 404 });
    if (
      !seesAllProjects(user.roleCode) &&
      (!existingDoc.projectId || !user.assignedProjectIds.includes(existingDoc.projectId))
    ) {
      return NextResponse.json({ error: "غير مصرح لك بهذا المشروع" }, { status: 403 });
    }

    const [updated] = await db
      .update(documents)
      .set({ isArchived: true })
      .where(eq(documents.id, id))
      .returning();

    await logAudit({
      userId: user.id,
      userEmail: user.email,
      action: "DELETE",
      entityType: "document",
      entityId: id,
      newValues: { isArchived: true },
    });

    return NextResponse.json({ data: updated });
  } catch {
    return NextResponse.json({ error: "تعذر أرشفة الوثيقة" }, { status: 500 });
  }
}
