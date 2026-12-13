import { NextResponse } from "next/server";
import { isDemoLoginEnabled } from "@/lib/settings";

export const dynamic = "force-dynamic";

/** Public: tells the sign-in page whether the quick role buttons are open. */
export async function GET() {
  const enabled = await isDemoLoginEnabled();
  return NextResponse.json({ enabled });
}
