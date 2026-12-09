import { NextResponse } from "next/server";
import { sql } from "drizzle-orm";
import { db } from "@/db";
import { ensureCompanySeeded } from "@/db/seed-company";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const timeRes = await db.execute(sql`SELECT NOW() AS now`);
    const companyRow = await ensureCompanySeeded();

    return NextResponse.json({
      status: "ok",
      database: "connected",
      provider: "Neon Postgres",
      serverTime: timeRes.rows?.[0]?.now ?? new Date().toISOString(),
      company: {
        id: companyRow.id,
        nameAr: companyRow.nameAr,
        nameEn: companyRow.nameEn,
      },
    });
  } catch (error) {
    console.error("Health check failed:", error);
    return NextResponse.json(
      {
        status: "error",
        database: "disconnected",
        message: error instanceof Error ? error.message : "Unknown database error",
      },
      { status: 500 }
    );
  }
}
