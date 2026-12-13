import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { and, eq, sql } from "drizzle-orm";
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

// The counter is per account AND per client address, and the penalty is a growing
// delay rather than a hard lock, so a stranger cannot lock the owner out.
const FREE_ATTEMPTS = 4;
const BASE_DELAY_SECONDS = 20;
const MAX_DELAY_SECONDS = 300;

function clientAddress(request: Request): string {
  const fwd = request.headers.get("x-forwarded-for");
  if (fwd) return fwd.split(",")[0].trim();
  return request.headers.get("x-real-ip") ?? "unknown";
}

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
    const ip = clientAddress(request);

    const [attempt] = await db
      .select()
      .from(loginAttempts)
      .where(and(eq(loginAttempts.email, email), eq(loginAttempts.ip, ip)))
      .limit(1);

    if (attempt?.lockedUntil && new Date(attempt.lockedUntil) > new Date()) {
      const wait = Math.max(1, Math.ceil((new Date(attempt.lockedUntil).getTime() - Date.now()) / 1000));
      return NextResponse.json(
        { error: `محاولات كثيرة من هذا الجهاز. أعد المحاولة بعد ${wait} ثانية.`, retryAfter: wait },
        { status: 429, headers: { "Retry-After": String(wait) } }
      );
    }

    const user = await getUserByEmail(email);
    const valid =
      user && user.isActive
        ? await bcrypt.compare(parsed.data.password, user.passwordHash)
        : false;

    if (!user || !user.isActive || !valid) {
      const nextCount = (attempt?.failedCount ?? 0) + 1;
      const over = nextCount - FREE_ATTEMPTS;
      const delaySeconds = over > 0 ? Math.min(MAX_DELAY_SECONDS, BASE_DELAY_SECONDS * 2 ** (over - 1)) : 0;
      const shouldLock = delaySeconds > 0;
      const lockedUntil = shouldLock ? new Date(Date.now() + delaySeconds * 1000) : null;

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
          ip,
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

      // The edge network rotates client addresses, so a per-address counter alone would
      // never bite. The account gets a growing delay that never blocks: an attacker is
      // slowed down, and a stranger can never lock the owner out.
      const [accountTotals] = await db
        .select({ total: sql<number>`coalesce(sum(${loginAttempts.failedCount}), 0)` })
        .from(loginAttempts)
        .where(eq(loginAttempts.email, email));
      const accountFailures = Number(accountTotals?.total ?? 0);
      if (accountFailures > 6) {
        const penalty = Math.min(1500, 150 * (accountFailures - 6));
        await new Promise((resolve) => setTimeout(resolve, penalty));
      }

      if (shouldLock) {
        return NextResponse.json(
          {
            error: `محاولات كثيرة فاشلة. أعد المحاولة بعد ${delaySeconds} ثانية.`,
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
      sv: user.sessionVersion ?? 0,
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
        mustChangePassword: user.mustChangePassword ?? false,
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
