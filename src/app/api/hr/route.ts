import { NextResponse } from "next/server";
import { asc } from "drizzle-orm";
import { db, employees, projects } from "@/db";
import { ensureOperationsSeeded } from "@/db/seed-operations";
import { getSessionUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await ensureOperationsSeeded();
    const user = await getSessionUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const list = await db.select().from(employees).orderBy(asc(employees.id));
    const projs = await db.select().from(projects);
    const projMap = new Map(projs.map((p) => [p.id, p]));

    const today = new Date();
    const data = list.map((e) => {
      let iqamaDaysLeft: number | null = null;
      if (e.iqamaExpiry) {
        iqamaDaysLeft = Math.ceil(
          (new Date(e.iqamaExpiry).getTime() - today.getTime()) / (1000 * 60 * 60 * 24)
        );
      }
      return {
        ...e,
        project: e.assignedProjectId ? projMap.get(e.assignedProjectId) ?? null : null,
        iqamaDaysLeft,
      };
    });

    return NextResponse.json({ data });
  } catch (error) {
    console.error("GET /api/hr error:", error);
    return NextResponse.json({ error: "Failed to load employees" }, { status: 500 });
  }
}
