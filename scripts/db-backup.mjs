#!/usr/bin/env node
/**
 * SMBA backup: writes every table to a single JSON file with a manifest.
 *
 *   DATABASE_URL=... node scripts/db-backup.mjs [outDir]
 *
 * The file is self-contained: rows only, no DDL. scripts/db-restore.mjs rebuilds
 * the tables from the live schema and loads the rows back.
 */
import fs from "node:fs";
import path from "node:path";
import { neon } from "@neondatabase/serverless";

const url = (process.env.DATABASE_URL || "").replace(/[?&]channel_binding=[^&]*/g, "");
if (!url) {
  console.error("DATABASE_URL is required");
  process.exit(1);
}
const sql = neon(url);
const outDir = process.argv[2] || "backups";
fs.mkdirSync(outDir, { recursive: true });

const stamp = new Date().toISOString().replace(/[:.]/g, "-");
const outFile = path.join(outDir, `smba-backup-${stamp}.json`);

const tables = (
  await sql(`select table_name from information_schema.tables
             where table_schema='public' and table_type='BASE TABLE' order by table_name`)
).map((r) => r.table_name);

const dump = { takenAt: new Date().toISOString(), source: "public", tables: {} };
for (const t of tables) {
  const rows = await sql(`select * from ${t}`);
  dump.tables[t] = rows;
  process.stdout.write(`${t}: ${rows.length}\n`);
}

fs.writeFileSync(outFile, JSON.stringify(dump));
const bytes = fs.statSync(outFile).size;
console.log(`\nwrote ${outFile} (${bytes} bytes, ${tables.length} tables)`);
