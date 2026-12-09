import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { ensureAuthSeeded } from "@/db/seed-auth";

export const dynamic = "force-dynamic";

export async function GET() {
  await ensureAuthSeeded();
  const user = await getSessionUser();
  return NextResponse.json({ user });
}
