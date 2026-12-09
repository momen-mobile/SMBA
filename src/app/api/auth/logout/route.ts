import { NextResponse } from "next/server";
import { getSessionUser, logAudit, SESSION_COOKIE_NAME } from "@/lib/auth";

export async function POST() {
  const user = await getSessionUser();
  if (user) {
    await logAudit({
      userId: user.id,
      userEmail: user.email,
      action: "LOGOUT",
      entityType: "session",
      entityId: user.id,
    });
  }

  const res = NextResponse.json({ ok: true });
  res.cookies.set(SESSION_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
  return res;
}
