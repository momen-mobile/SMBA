import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { eq } from "drizzle-orm";
import { db, users } from "@/db";
import { getSessionUser, logAudit, revokeSessions } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const session = await getSessionUser();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await request.json().catch(() => ({}));
  const current = String(body.currentPassword ?? "");
  const next = String(body.newPassword ?? "");
  if (next.length < 10) {
    return NextResponse.json({ error: "كلمة المرور الجديدة يجب أن تكون ١٠ أحرف على الأقل" }, { status: 400 });
  }
  if (next === current) {
    return NextResponse.json({ error: "كلمة المرور الجديدة يجب أن تختلف عن الحالية" }, { status: 400 });
  }

  const [user] = await db.select().from(users).where(eq(users.id, session.id)).limit(1);
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!(await bcrypt.compare(current, user.passwordHash))) {
    return NextResponse.json({ error: "كلمة المرور الحالية غير صحيحة" }, { status: 400 });
  }

  await db
    .update(users)
    .set({ passwordHash: await bcrypt.hash(next, 10), mustChangePassword: false, updatedAt: new Date() })
    .where(eq(users.id, user.id));
  await logAudit({
    userId: user.id,
    userEmail: user.email,
    action: "UPDATE",
    entityType: "user_password",
    entityId: user.id,
    newValues: { changed: true, forced: user.mustChangePassword },
  });
  // every other session of this account dies with the change
  await revokeSessions(user.id);
  return NextResponse.json({ ok: true });
}
