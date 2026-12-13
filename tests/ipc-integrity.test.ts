import test from "node:test";
import assert from "node:assert/strict";
import {
  canArchiveIpc,
  computeCollectionUpdate,
  validateApprovalDecisionInput,
} from "../src/lib/ipc-integrity.ts";

test("Rejection requires a non-empty reason", () => {
  assert.equal(validateApprovalDecisionInput("rejected", "").valid, false);
  assert.equal(validateApprovalDecisionInput("rejected", "   ").valid, false);
  assert.equal(validateApprovalDecisionInput("rejected", null).valid, false);
  assert.equal(validateApprovalDecisionInput("rejected", "نقص في المستندات").valid, true);
  assert.equal(validateApprovalDecisionInput("approved", null).valid, true);
});

test("Collection blocks unapproved IPCs and over-collection", () => {
  const unapproved = computeCollectionUpdate({
    status: "submitted",
    netPayable: "1000.00",
    paidAmount: "0.00",
    collectAmount: 500,
  });
  assert.equal(unapproved.ok, false);

  const over = computeCollectionUpdate({
    status: "approved",
    netPayable: "1000.00",
    paidAmount: "600.00",
    collectAmount: 400.01,
  });
  assert.equal(over.ok, false);

  const partial = computeCollectionUpdate({
    status: "approved",
    netPayable: "1000.00",
    paidAmount: "600.00",
    collectAmount: 250,
  });
  assert.deepEqual(partial, {
    ok: true,
    nextPaid: "850.00",
    nextStatus: "approved",
    remaining: 400,
  });

  const full = computeCollectionUpdate({
    status: "approved",
    netPayable: "1000.00",
    paidAmount: "850.00",
    collectAmount: 150,
  });
  assert.deepEqual(full, {
    ok: true,
    nextPaid: "1000.00",
    nextStatus: "paid",
    remaining: 150,
  });
});

test("Archive guard blocks approved/paid IPCs and allows pending/rejected", () => {
  assert.equal(canArchiveIpc({ status: "submitted", paidAmount: "0.00" }).allowed, true);
  assert.equal(canArchiveIpc({ status: "rejected", paidAmount: "0.00" }).allowed, true);
  assert.equal(canArchiveIpc({ status: "approved", paidAmount: "0.00" }).allowed, false);
  assert.equal(canArchiveIpc({ status: "paid", paidAmount: "1000.00" }).allowed, false);
  assert.equal(canArchiveIpc({ status: "overdue", paidAmount: "100.00" }).allowed, false);
});

test("Simulated transaction rollback leaves no orphan IPC when workflow creation fails", async () => {
  const store = { ipcs: [] as number[], workflows: [] as number[] };
  async function runTx(fn: (draft: typeof store) => Promise<void>) {
    const snapshot = { ipcs: [...store.ipcs], workflows: [...store.workflows] };
    try {
      await fn(store);
    } catch {
      store.ipcs = snapshot.ipcs;
      store.workflows = snapshot.workflows;
    }
  }

  await runTx(async (tx) => {
    tx.ipcs.push(1);
    throw new Error("SIMULATED_WORKFLOW_FAILURE");
  });

  assert.equal(store.ipcs.length, 0);
  assert.equal(store.workflows.length, 0);
});

test("Simulated concurrent approval claims allow only one winner", async () => {
  let stepDecision = "pending";
  async function claimStep(decision: string) {
    await new Promise((r) => setTimeout(r, 5));
    if (stepDecision !== "pending") return { status: 409 };
    stepDecision = decision;
    return { status: 200 };
  }

  const [r1, r2] = await Promise.all([claimStep("approved"), claimStep("approved")]);
  const statuses = [r1.status, r2.status].sort();
  assert.deepEqual(statuses, [200, 409]);
});
