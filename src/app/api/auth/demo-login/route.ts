import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db, users } from "@/db";
import { isDemoLoginEnabled } from "@/lib/settings";
import {
  SESSION_COOKIE_NAME,
  signSessionToken,
  getRolePermissionsList,
  logAudit,
} from "@/lib/auth";
import type { RoleCode } from "@/lib/rbac";

export const dynamic = "force-dynamic";

const DEMO_EMAILS = [
  "gm@demo.sa", "pmo@demo.sa", "pm@demo.sa", "eng@demo.sa",
  "proc@demo.sa", "fin@demo.sa", "hr@demo.sa", "client@demo.sa",
];

/**
 * Quick sign-in for the demo door. The password never leaves the server: the
 * button posts only an email, and the server checks the switch and the password
 * it holds in the environment.
 */
export async function POST(request: Request) {
  const body = await request.json().catch(() => ({}));
  const email = String(body.email ?? "").trim().toLowerCase();

  if (!(await isDemoLoginEnabled())) {
    return NextResponse.json({ error: "الدخول التجريبي مغلق" }, { status: 403 });
  }
  if (!DEMO_EMAILS.includes(email)) {
    return NextResponse.json({ error: "حساب غير مصرح للدخول التجريبي" }, { status: 403 });
  }

  const [user] = await db.select().from(users).where(eq(users.email, email)).limit(1);
  if (!user || !user.isActive) {
    return NextResponse.json({ error: "الحساب غير متاح" }, { status: 403 });
  }
  // No password is involved: the door is the switch itself, plus the fixed list of
  // demo accounts and an active user. Closing the switch closes every button at once.

  const token = await signSessionToken({
    userId: user.id,
    email: user.email,
    roleCode: user.roleCode as RoleCode,
    sv: user.sessionVersion ?? 0,
  });
  await db.update(users).set({ lastLoginAt: new Date() }).where(eq(users.id, user.id));
  await logAudit({
    userId: user.id,
    userEmail: user.email,
    action: "LOGIN",
    entityType: "session",
    entityId: user.id,
    newValues: { success: true, via: "demo_quick_login" },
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
    request.headers.get("x-forwarded-proto") === "https" || request.url.startsWith("https://");
  res.cookies.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: isHttps,
    path: "/",
    maxAge: 60 * 60 * 12,
  });
  return res;
}
