import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db, users, loginAttempts } from "@/db";
import { getUserByEmail } from "@/db/seed-auth";
import {
  SESSION_COOKIE_NAME,
  signSessionToken,
  logAudit,
  getRolePermissionsList,
} from "@/lib/auth";
import type { RoleCode } from "@/lib/rbac";

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

const MAX_FAILED_ATTEMPTS = 5;
const LOCK_MINUTES = 15;

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => ({}));
    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "صيغة البريد الإلكتروني أو كلمة المرور غير صحيحة" },
        { status: 400 }
      );
    }

    const email = parsed.data.email.trim().toLowerCase();

    // T18: Check brute-force lockout
    const [attempt] = await db
      .select()
      .from(loginAttempts)
      .where(eq(loginAttempts.email, email))
      .limit(1);

    if (attempt?.lockedUntil && new Date(attempt.lockedUntil) > new Date()) {
      return NextResponse.json(
        {
          error:
            "تم تجاوز الحد الأقصى لمحاولات الدخول الفاشلة. يرجى المحاولة بعد 15 دقيقة.",
        },
        { status: 429 }
      );
    }

    const user = await getUserByEmail(email);
    const valid =
      user && user.isActive
        ? await bcrypt.compare(parsed.data.password, user.passwordHash)
        : false;

    if (!user || !user.isActive || !valid) {
      const nextCount = (attempt?.failedCount ?? 0) + 1;
      const shouldLock = nextCount >= MAX_FAILED_ATTEMPTS;
      const lockedUntil = shouldLock
        ? new Date(Date.now() + LOCK_MINUTES * 60 * 1000)
        : null;

      if (attempt) {
        await db
          .update(loginAttempts)
          .set({
            failedCount: nextCount,
            lockedUntil,
            updatedAt: new Date(),
          })
          .where(eq(loginAttempts.id, attempt.id));
      } else {
        await db.insert(loginAttempts).values({
          email,
          failedCount: nextCount,
          lockedUntil,
        });
      }

      await logAudit({
        userId: user?.id ?? null,
        userEmail: email,
        action: "LOGIN",
        entityType: "session",
        entityId: user?.id ?? null,
        newValues: { success: false, failedCount: nextCount, locked: shouldLock },
      });

      if (shouldLock) {
        return NextResponse.json(
          {
            error:
              "محاولات كثيرة فاشلة. تم قفل الحساب مؤقتاً، جرّب بعد 15 دقيقة.",
          },
          { status: 429 }
        );
      }

      return NextResponse.json(
        { error: "بيانات الدخول غير صحيحة" },
        { status: 401 }
      );
    }

    // Reset failed attempts on success
    if (attempt) {
      await db
        .update(loginAttempts)
        .set({ failedCount: 0, lockedUntil: null, updatedAt: new Date() })
        .where(eq(loginAttempts.id, attempt.id));
    }

    const token = await signSessionToken({
      userId: user.id,
      email: user.email,
      roleCode: user.roleCode as RoleCode,
    });

    await db
      .update(users)
      .set({ lastLoginAt: new Date() })
      .where(eq(users.id, user.id));

    await logAudit({
      userId: user.id,
      userEmail: user.email,
      action: "LOGIN",
      entityType: "session",
      entityId: user.id,
      newValues: { success: true },
    });

    const perms = await getRolePermissionsList(user.roleCode as RoleCode);

    const res = NextResponse.json({
      user: {
        id: user.id,
        email: user.email,
        fullNameAr: user.fullNameAr,
        fullNameEn: user.fullNameEn,
        roleCode: user.roleCode,
        department: user.department,
        permissions: perms,
      },
    });

    const isHttps =
      request.headers.get("x-forwarded-proto") === "https" ||
      request.url.startsWith("https://");

    res.cookies.set(SESSION_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: "lax",
      secure: isHttps,
      path: "/",
      maxAge: 60 * 60 * 24 * 7,
    });

    return res;
  } catch (error) {
    console.error("POST /api/auth/login error:", error);
    return NextResponse.json({ error: "فشل تسجيل الدخول" }, { status: 500 });
  }
}
