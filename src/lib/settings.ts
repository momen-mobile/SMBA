import { db } from "@/db";
import { sql } from "drizzle-orm";

/**
 * Runtime settings that an administrator can flip without a redeploy.
 * Values live in the app_settings table; a missing row falls back to the
 * environment default so an existing deployment keeps behaving as before.
 */
export const DEMO_LOGIN_SETTING = "demo_login_enabled";

let ensured = false;

async function ensureTable() {
  if (ensured) return;
  await db.execute(sql`create table if not exists app_settings (
    key varchar(64) primary key,
    value text not null,
    updated_at timestamp not null default now()
  )`);
  ensured = true;
}

export async function getSetting(key: string): Promise<string | null> {
  try {
    await ensureTable();
    const rows = await db.execute(sql`select value from app_settings where key = ${key} limit 1`);
    const row = (rows as unknown as { rows?: { value: string }[] }).rows?.[0] ??
      (rows as unknown as { value: string }[])[0];
    return row?.value ?? null;
  } catch {
    return null;
  }
}

export async function setSetting(key: string, value: string): Promise<void> {
  await ensureTable();
  await db.execute(sql`insert into app_settings (key, value, updated_at) values (${key}, ${value}, now())
    on conflict (key) do update set value = ${value}, updated_at = now()`);
}

/** Quick demo sign-in is on only when the stored setting says so, or, with no row, the env default. */
export async function isDemoLoginEnabled(): Promise<boolean> {
  const stored = await getSetting(DEMO_LOGIN_SETTING);
  if (stored !== null) return stored === "true";
  return process.env.NEXT_PUBLIC_DEMO_MODE === "true";
}
