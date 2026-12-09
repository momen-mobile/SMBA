import { NextResponse } from "next/server";
import { desc, eq, inArray, sql } from "drizzle-orm";
import { z } from "zod";
import { db, documents, correspondence, projects } from "@/db";
import { ensureOperationsSeeded } from "@/db/seed-operations";
import { getSessionUser, logAudit } from "@/lib/auth";
import { seesAllProjects } from "@/lib/rbac";

export const dynamic = "force-dynamic";

const createDocSchema = z.object({
  kind: z.enum(["document", "correspondence"]).default("document"),
  projectId: z.coerce.number().int().optional().nullable(),
  category: z.string().default("other"),
  titleAr: z.string().min(2),
  titleEn: z.string().min(2),
  direction: z.enum(["outgoing", "incoming"]).default("outgoing"),
  partyName: z.string().optional(),
  driveUrl: z.string().optional(),
  tags: z.string().optional(),
});

export async function GET() {
  try {
    await ensureOperationsSeeded();
    const user = await getSessionUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const allAccess = seesAllProjects(user.roleCode);
    const accessibleProjects = allAccess
      ? await db.select().from(projects)
      : user.assignedProjectIds.length > 0
      ? await db.select().from(projects).where(inArray(projects.id, user.assignedProjectIds))
      : [];

    const projIds = accessibleProjects.map((p) => p.id);
    const docs =
      projIds.length > 0
        ? await db.select().from(documents).where(inArray(documents.projectId, projIds)).orderBy(desc(documents.id))
        : [];
    const letters =
      projIds.length > 0
        ? await db.select().from(correspondence).where(inArray(correspondence.projectId, projIds)).orderBy(desc(correspondence.id))
        : [];

    const projMap = new Map(accessibleProjects.map((p) => [p.id, p]));

    return NextResponse.json({
      documents: docs.map((d) => ({ ...d, project: d.projectId ? projMap.get(d.projectId) ?? null : null })),
      correspondence: letters.map((l) => ({ ...l, project: l.projectId ? projMap.get(l.projectId) ?? null : null })),
      projects: accessibleProjects,
    });
  } catch (error) {
    console.error("GET /api/documents error:", error);
    return NextResponse.json({ error: "Failed to load documents" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const user = await getSessionUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    if (user.roleCode === "ClientViewer") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const body = await request.json();
    const parsed = createDocSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Validation failed" }, { status: 400 });
    }

    const suffix = String(Date.now()).slice(-4);
    if (parsed.data.kind === "correspondence") {
      const prefix = parsed.data.direction === "outgoing" ? "SMBA-OUT-2026" : "SMBA-IN-2026";
      const serialNo = `${prefix}-${suffix}`;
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

      return NextResponse.json({ data: created }, { status: 201 });
    }

    const serialNo = `DOC-2026-${suffix}`;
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

    return NextResponse.json({ data: created }, { status: 201 });
  } catch (error) {
    console.error("POST /api/documents error:", error);
    return NextResponse.json({ error: "Failed to save document" }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  try {
    const user = await getSessionUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    const body = await request.json();
    const docId = Number(body.docId);
    if (!docId) return NextResponse.json({ error: "Invalid docId" }, { status: 400 });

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
