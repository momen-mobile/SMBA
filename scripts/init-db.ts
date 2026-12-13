/**
 * Deploy-time database initialisation.
 *
 * Seeding used to run inside the first API request of every cold server instance, which
 * made the first load of the approvals screen take several seconds. It belongs here, in
 * the deploy step: `npm run db:init` after the migration, before the app serves traffic.
 *
 * Idempotent: every seed checks what already exists and adds only what is missing.
 */
import { ensureMasterSeeded } from "@/db/seed-master";
import { ensureOperationsSeeded } from "@/db/seed-operations";

async function main() {
  const started = Date.now();
  await ensureMasterSeeded();
  await ensureOperationsSeeded();
  console.log(`db:init done in ${Date.now() - started} ms`);
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error("db:init failed:", error instanceof Error ? error.message : error);
    process.exit(1);
  });
