import { and, eq, sql } from "drizzle-orm";
import { db, documentSequences } from "@/db";

export async function getNextSequence(docType: string, year?: number): Promise<number> {
  const y = year ?? new Date().getFullYear();

  const updated = await db
    .update(documentSequences)
    .set({ lastNumber: sql`${documentSequences.lastNumber} + 1` })
    .where(and(eq(documentSequences.docType, docType), eq(documentSequences.year, y)))
    .returning({ lastNumber: documentSequences.lastNumber });

  if (updated.length > 0) {
    return updated[0].lastNumber;
  }

  const [inserted] = await db
    .insert(documentSequences)
    .values({ docType, year: y, lastNumber: 1 })
    .returning({ lastNumber: documentSequences.lastNumber });

  return inserted.lastNumber;
}

export async function formatSerial(prefix: string, docType: string, pad = 4): Promise<string> {
  const year = new Date().getFullYear();
  const seq = await getNextSequence(docType, year);
  return `${prefix}-${year}-${String(seq).padStart(pad, "0")}`;
}
