import { sql } from "drizzle-orm";
import { db, documentSequences, ipcs } from "@/db";

export async function getNextSequence(docType: string, year?: number): Promise<number> {
  const y = year ?? new Date().getFullYear();

  // Seeded, imported, and archived IPC references all reserve their numbers.
  const existingMax = docType === "ipc"
    ? sql`(
      SELECT COALESCE(MAX(substring(${ipcs.ipcNo} from ${`^IPC-${y}-([0-9]{1,10})$`})::bigint), 0)
      FROM ${ipcs}
      WHERE ${ipcs.ipcNo} LIKE ${`IPC-${y}-%`}
    )`
    : sql`0`;

  // Neon HTTP runs the batch in one transaction. Acquire the lock in a separate
  // statement so the allocation query gets a fresh snapshot after waiting.
  // This does not require a new constraint on an existing deployment.
  const [, result] = await db.batch([
    db.execute(sql`SELECT pg_advisory_xact_lock(hashtext(${`smba:document-sequence:${docType}`}), ${y}::integer)`),
    db.execute<{ last_number: number }>(sql`
      WITH next_number AS (
        SELECT (GREATEST(
          COALESCE(MAX(${documentSequences.lastNumber}), 0), ${existingMax}
        ) + 1)::integer AS value
        FROM ${documentSequences}
        WHERE ${documentSequences.docType} = ${docType} AND ${documentSequences.year} = ${y}
      ), updated AS (
        UPDATE ${documentSequences}
        SET last_number = (SELECT value FROM next_number)
        WHERE ${documentSequences.docType} = ${docType} AND ${documentSequences.year} = ${y}
        RETURNING last_number
      ), inserted AS (
        INSERT INTO ${documentSequences} (doc_type, year, last_number)
        SELECT ${docType}, ${y}, value FROM next_number
        WHERE NOT EXISTS (SELECT 1 FROM updated)
        RETURNING last_number
      )
      SELECT last_number FROM updated UNION ALL SELECT last_number FROM inserted LIMIT 1
    `),
  ]);
  const next = result.rows[0]?.last_number;
  if (!Number.isSafeInteger(next) || next <= 0) throw new Error("Could not allocate a document number");
  return next;
}

export async function formatSerial(prefix: string, docType: string, pad = 4): Promise<string> {
  const year = new Date().getFullYear();
  const seq = await getNextSequence(docType, year);
  return `${prefix}-${year}-${String(seq).padStart(pad, "0")}`;
}
