import { NextResponse } from "next/server";
import { getSessionUser, hasPermission, logAudit } from "@/lib/auth";
import { DEMO_LOGIN_SETTING, getSetting, setSetting } from "@/lib/settings";

export const dynamic = "force-dynamic";

export async function GET() {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!hasPermission(user, "admin", "manage")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const value = await getSetting(DEMO_LOGIN_SETTING);
  return NextResponse.json({ demoLoginEnabled: value === null ? null : value === "true" });
}

export async function POST(request: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!hasPermission(user, "admin", "manage")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const body = await request.json().catch(() => ({}));
  if (typeof body.demoLoginEnabled !== "boolean") {
    return NextResponse.json({ error: "قيمة غير صالحة" }, { status: 400 });
  }
  const before = await getSetting(DEMO_LOGIN_SETTING);
  await setSetting(DEMO_LOGIN_SETTING, body.demoLoginEnabled ? "true" : "false");
  await logAudit({
    userId: user.id,
    userEmail: user.email,
    action: "UPDATE",
    entityType: "AppSetting",
    entityId: 0,
    oldValues: { demoLoginEnabled: before },
    newValues: { demoLoginEnabled: String(body.demoLoginEnabled) },
  });
  return NextResponse.json({ demoLoginEnabled: body.demoLoginEnabled });
}
