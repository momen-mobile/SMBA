import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { asc, eq } from "drizzle-orm";
import { z } from "zod";
import { db, users, projectMembers, projects } from "@/db";
import { ensureAuthSeeded } from "@/db/seed-auth";
import { getSessionUser, hasPermission, logAudit } from "@/lib/auth";
import { ROLES_CATALOG } from "@/lib/rbac";

export const dynamic = "force-dynamic";

const VALID_ROLES = ROLES_CATALOG.map((r) => r.code) as [string, ...string[]];

const createUserSchema = z.object({
  email: z.string().email("صيغة البريد الإلكتروني غير صحيحة"),
  password: z
    .string()
    .min(8, "كلمة المرور يجب أن تكون 8 أحرف على الأقل")
    .regex(/[A-Za-z]/, "كلمة المرور يجب أن تحتوي على حرف واحد على الأقل")
    .regex(/[0-9]/, "كلمة المرور يجب أن تحتوي على رقم واحد على الأقل"),
  fullNameAr: z.string().min(2, "الاسم العربي مطلوب"),
  fullNameEn: z.string().min(2, "الاسم الإنجليزي مطلوب"),
  roleCode: z.enum(VALID_ROLES, { message: "الدور غير معتمد في النظام" }),
  department: z.string().optional(),
  phone: z.string().optional(),
  projectIds: z.array(z.number().int()).optional(),
});

export async function GET() {
  try {
    await ensureAuthSeeded();
    const user = await getSessionUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    if (!hasPermission(user, "admin", "manage")) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const allUsers = await db
      .select({
        id: users.id,
        email: users.email,
        fullNameAr: users.fullNameAr,
        fullNameEn: users.fullNameEn,
        roleCode: users.roleCode,
        department: users.department,
        phone: users.phone,
        isActive: users.isActive,
        lastLoginAt: users.lastLoginAt,
        createdAt: users.createdAt,
      })
      .from(users)
      .orderBy(asc(users.id));

    const memberships = await db.select().from(projectMembers);
    const allProjects = await db
      .select({ id: projects.id, code: projects.code, nameAr: projects.nameAr, nameEn: projects.nameEn })
      .from(projects)
      .where(eq(projects.isArchived, false))
      .orderBy(asc(projects.id));

    const usersWithProjects = allUsers.map((u) => ({
      ...u,
      projectIds: memberships.filter((m) => m.userId === u.id).map((m) => m.projectId),
    }));

    return NextResponse.json({ users: usersWithProjects, projects: allProjects });
  } catch (error) {
    console.error("GET /api/admin/users error:", error);
    return NextResponse.json({ error: "Failed to load users" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    await ensureAuthSeeded();
    const actor = await getSessionUser();
    if (!actor) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    if (!hasPermission(actor, "admin", "manage")) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const body = await request.json().catch(() => ({}));
    const parsed = createUserSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const normalizedEmail = parsed.data.email.trim().toLowerCase();
    const existing = await db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.email, normalizedEmail))
      .limit(1);

    if (existing.length > 0) {
      return NextResponse.json({ error: "Email already exists" }, { status: 409 });
    }

    const passwordHash = await bcrypt.hash(parsed.data.password, 10);
    const [created] = await db
      .insert(users)
      .values({
        email: normalizedEmail,
        passwordHash,
        fullNameAr: parsed.data.fullNameAr,
        fullNameEn: parsed.data.fullNameEn,
        roleCode: parsed.data.roleCode,
        department: parsed.data.department ?? null,
        phone: parsed.data.phone ?? null,
      })
      .returning({
        id: users.id,
        email: users.email,
        fullNameAr: users.fullNameAr,
        fullNameEn: users.fullNameEn,
        roleCode: users.roleCode,
        department: users.department,
        isActive: users.isActive,
      });

    if (parsed.data.projectIds && parsed.data.projectIds.length > 0) {
      await db.insert(projectMembers).values(
        parsed.data.projectIds.map((pid) => ({
          projectId: pid,
          userId: created.id,
          roleInProject: parsed.data.roleCode,
          canViewFinancials: false,
        }))
      );
    }

    await logAudit({
      userId: actor.id,
      userEmail: actor.email,
      action: "CREATE",
      entityType: "user",
      entityId: created.id,
      newValues: { ...created, projectIds: parsed.data.projectIds ?? [] },
    });

    return NextResponse.json({ data: created }, { status: 201 });
  } catch (error) {
    console.error("POST /api/admin/users error:", error);
    return NextResponse.json({ error: "Failed to create user" }, { status: 500 });
  }
}
