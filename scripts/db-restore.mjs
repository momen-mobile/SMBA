#!/usr/bin/env node
/**
 * SMBA restore: loads a JSON backup produced by scripts/db-backup.mjs.
 *
 *   DATABASE_URL=... node scripts/db-restore.mjs <backup.json> [targetSchema]
 *
 * With no targetSchema it restores into the live public schema (this truncates the
 * listed tables first). With a targetSchema it builds that schema from the live
 * table definitions and loads the rows there — that is the drill path, and it never
 * touches the live data.
 */
import fs from "node:fs";
import { neon } from "@neondatabase/serverless";

const url = (process.env.DATABASE_URL || "").replace(/[?&]channel_binding=[^&]*/g, "");
const file = process.argv[2];
const target = process.argv[3] || null;
if (!url || !file) {
  console.error("usage: DATABASE_URL=... node scripts/db-restore.mjs <backup.json> [schema]");
  process.exit(1);
}
const sql = neon(url);
const dump = JSON.parse(fs.readFileSync(file, "utf8"));
const schema = target || "public";

if (target) {
  await sql(`create schema if not exists ${target}`);
  for (const t of Object.keys(dump.tables)) {
    await sql(`drop table if exists ${target}.${t}`);
    await sql(`create table ${target}.${t} (like public.${t} including all)`);
  }
} else {
  // live restore: children before parents
  const order = Object.keys(dump.tables).reverse();
  for (const t of order) await sql(`truncate table public.${t} cascade`).catch(() => {});
}

let total = 0;
for (const [t, rows] of Object.entries(dump.tables)) {
  if (!rows.length) {
    console.log(`${t}: 0`);
    continue;
  }
  const cols = Object.keys(rows[0]);
  const colList = cols.map((c) => `"${c}"`).join(", ");
  // insert in chunks so a wide table does not exceed parameter limits
  const chunk = Math.max(1, Math.floor(1000 / cols.length));
  for (let i = 0; i < rows.length; i += chunk) {
    const slice = rows.slice(i, i + chunk);
    const values = [];
    const params = [];
    slice.forEach((row, r) => {
      values.push(`(${cols.map((_, c) => `$${r * cols.length + c + 1}`).join(", ")})`);
      cols.forEach((c) => params.push(row[c]));
    });
    await sql(`insert into ${schema}.${t} (${colList}) values ${values.join(", ")}`, params);
  }
  total += rows.length;
  console.log(`${t}: ${rows.length}`);
}
console.log(`\nrestored ${total} rows into schema ${schema}`);
