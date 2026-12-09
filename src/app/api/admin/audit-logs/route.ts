import { NextResponse } from "next/server";
import { desc } from "drizzle-orm";
import { db, auditLog } from "@/db";
import { getSessionUser, hasPermission } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const actor = await getSessionUser();
    if (!actor) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    if (!hasPermission(actor, "admin", "manage")) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const logs = await db
      .select()
      .from(auditLog)
      .orderBy(desc(auditLog.createdAt))
      .limit(100);

    return NextResponse.json({ data: logs });
  } catch (error) {
    console.error("GET /api/admin/audit-logs error:", error);
    return NextResponse.json({ error: "Failed to load audit logs" }, { status: 500 });
  }
}
