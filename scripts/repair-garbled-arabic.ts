/**
 * One-off repair for records whose Arabic text was stored as question marks.
 *
 * Scope: only the two records whose damage is visible in the app and whose
 * content cannot be recovered from anywhere (see the QA report, finding F3):
 *   - daily report  DR-1-8700            -> work summary
 *   - correspondence SMBA-OUT-2026-2756  -> subject and party name
 * The archived project PRJ-QT-2026-0025 is deliberately left untouched.
 *
 * It only rewrites a field that still contains a run of "?" characters, so it is
 * safe to run twice: the second run reports "nothing to do" and writes nothing.
 *
 * Usage (read-only preview, prints before/after and writes nothing):
 *   DATABASE_URL="<connection string>" npx tsx scripts/repair-garbled-arabic.ts
 * Usage (apply the change):
 *   DATABASE_URL="<connection string>" npx tsx scripts/repair-garbled-arabic.ts --apply
 */
import "dotenv/config";
import { eq } from "drizzle-orm";
import { db, dailyReports, correspondence, projects } from "../src/db/index";

const APPLY = process.argv.includes("--apply");
const GARBLED = /\?{2,}/;

const DAILY_REPORT_NO = "DR-1-8700";
const DAILY_SUMMARY_AR = "تيست — أعمال تنفيذ يومية بالموقع";
const DAILY_SUMMARY_EN = "Test - daily site works";

const LETTER_SERIAL = "SMBA-OUT-2026-2756";
const LETTER_SUBJECT_AR = "تيست — خطاب صادر لأغراض الاختبار";
const LETTER_SUBJECT_EN = "Test - outgoing letter for testing";
const LETTER_PARTY_FALLBACK = "شركة آفاق التعليمية";

async function main() {
  console.log(APPLY ? "MODE: apply" : "MODE: dry run (nothing will be written)");

  const [report] = await db
    .select()
    .from(dailyReports)
    .where(eq(dailyReports.reportNo, DAILY_REPORT_NO))
    .limit(1);

  if (!report) {
    console.log(`daily report ${DAILY_REPORT_NO}: not found, nothing to do`);
  } else if (!GARBLED.test(report.workSummaryAr)) {
    console.log(`daily report ${DAILY_REPORT_NO} (id ${report.id}): already readable, nothing to do`);
  } else {
    console.log(`daily report ${DAILY_REPORT_NO} (id ${report.id})`);
    console.log(`  work_summary_ar  before: ${report.workSummaryAr}`);
    console.log(`  work_summary_ar  after : ${DAILY_SUMMARY_AR}`);
    if (report.workSummaryEn && GARBLED.test(report.workSummaryEn)) {
      console.log(`  work_summary_en  before: ${report.workSummaryEn}`);
      console.log(`  work_summary_en  after : ${DAILY_SUMMARY_EN}`);
    }
    if (APPLY) {
      await db
        .update(dailyReports)
        .set({
          workSummaryAr: DAILY_SUMMARY_AR,
          workSummaryEn:
            report.workSummaryEn && GARBLED.test(report.workSummaryEn)
              ? DAILY_SUMMARY_EN
              : report.workSummaryEn,
        })
        .where(eq(dailyReports.id, report.id));
      console.log("  written");
    }
  }

  const [letter] = await db
    .select()
    .from(correspondence)
    .where(eq(correspondence.serialNo, LETTER_SERIAL))
    .limit(1);

  if (!letter) {
    console.log(`letter ${LETTER_SERIAL}: not found, nothing to do`);
  } else if (!GARBLED.test(letter.subjectAr) && !GARBLED.test(letter.partyName)) {
    console.log(`letter ${LETTER_SERIAL} (id ${letter.id}): already readable, nothing to do`);
  } else {
    let party = letter.partyName;
    if (GARBLED.test(party)) {
      party = LETTER_PARTY_FALLBACK;
      if (letter.projectId) {
        const [proj] = await db
          .select()
          .from(projects)
          .where(eq(projects.id, letter.projectId))
          .limit(1);
        const clientName = proj ? (proj as { clientNameAr?: string | null }).clientNameAr : null;
        if (clientName) party = clientName;
      }
    }
    console.log(`letter ${LETTER_SERIAL} (id ${letter.id})`);
    if (GARBLED.test(letter.subjectAr)) {
      console.log(`  subject_ar   before: ${letter.subjectAr}`);
      console.log(`  subject_ar   after : ${LETTER_SUBJECT_AR}`);
    }
    if (GARBLED.test(letter.partyName)) {
      console.log(`  party_name   before: ${letter.partyName}`);
      console.log(`  party_name   after : ${party}`);
    }
    if (APPLY) {
      await db
        .update(correspondence)
        .set({
          subjectAr: GARBLED.test(letter.subjectAr) ? LETTER_SUBJECT_AR : letter.subjectAr,
          subjectEn:
            letter.subjectEn && GARBLED.test(letter.subjectEn)
              ? LETTER_SUBJECT_EN
              : letter.subjectEn,
          partyName: party,
        })
        .where(eq(correspondence.id, letter.id));
      console.log("  written");
    }
  }

  console.log(APPLY ? "done" : "dry run finished - re-run with --apply to write these values");
  process.exit(0);
}

main().catch((error) => {
  console.error("repair failed:", error);
  process.exit(1);
});
