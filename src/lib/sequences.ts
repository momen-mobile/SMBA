import { sql } from "drizzle-orm";
import { db, documentSequences, ipcs, correspondence, documents } from "@/db";

export async function getNextSequence(docType: string, year?: number): Promise<number> {
  const y = year ?? new Date().getFullYear();

  // Seeded, imported, and archived references all reserve their numbers: a new
  // letter must never take a number an existing letter already carries.
  const existingMax =
    docType === "ipc"
      ? sql`(
      SELECT COALESCE(MAX(substring(${ipcs.ipcNo} from ${`^IPC-${y}-([0-9]{1,10})$`})::bigint), 0)
      FROM ${ipcs}
      WHERE ${ipcs.ipcNo} LIKE ${`IPC-${y}-%`}
    )`
      : docType === "out" || docType === "in"
      ? sql`(
      SELECT COALESCE(MAX(substring(${correspondence.serialNo} from ${`^SMBA-${docType === "out" ? "OUT" : "IN"}-${y}-([0-9]{1,10})$`})::bigint), 0)
      FROM ${correspondence}
      WHERE ${correspondence.serialNo} LIKE ${`SMBA-${docType === "out" ? "OUT" : "IN"}-${y}-%`}
    )`
      : docType === "doc"
      ? sql`(
      SELECT COALESCE(MAX(substring(${documents.serialNo} from ${`^DOC-${y}-([0-9]{1,10})$`})::bigint), 0)
      FROM ${documents}
      WHERE ${documents.serialNo} LIKE ${`DOC-${y}-%`}
    )`
      : sql`0`;

  // Run lock + sequence allocation in one interactive transaction.
  const result = await db.transaction(async (tx) => {
    await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtext(${`smba:document-sequence:${docType}`}), ${y}::integer)`);
    return tx.execute<{ last_number: number }>(sql`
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
    `);
  });
  const next = result.rows[0]?.last_number;
  if (!Number.isSafeInteger(next) || next <= 0) throw new Error("Could not allocate a document number");
  return next;
}

export async function formatSerial(prefix: string, docType: string, pad = 4): Promise<string> {
  const year = new Date().getFullYear();
  const seq = await getNextSequence(docType, year);
  return `${prefix}-${year}-${String(seq).padStart(pad, "0")}`;
}
