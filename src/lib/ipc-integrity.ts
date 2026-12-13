/**
 * Pure integrity rules for IPCs, approvals, and collections.
 * Kept free of database imports so both API routes and local unit tests use the exact same rules.
 */

export function validateApprovalDecisionInput(
  decision: "approved" | "rejected",
  comment: string | null | undefined
): { valid: true } | { valid: false; error: string } {
  if (decision === "rejected" && (!comment || !comment.trim())) {
    return { valid: false, error: "يجب إدخال سبب الرفض" };
  }
  return { valid: true };
}

export function canArchiveIpc(ipc: {
  status: string;
  paidAmount: string | number;
  isArchived?: boolean;
}): { allowed: true } | { allowed: false; error: string } {
  if (ipc.isArchived) {
    return { allowed: false, error: "المستخلص مؤرشف بالفعل" };
  }
  if (ipc.status === "approved" || ipc.status === "paid" || Number(ipc.paidAmount) > 0) {
    return {
      allowed: false,
      error: "لا يمكن أرشفة مستخلص معتمد أو محصّل؛ يتطلب قيدًا عكسيًا أو أمر تغيير",
    };
  }
  return { allowed: true };
}

export function computeCollectionUpdate(input: {
  status: string;
  netPayable: string | number;
  paidAmount: string | number;
  collectAmount: number;
}):
  | { ok: true; nextPaid: string; nextStatus: string; remaining: number }
  | { ok: false; error: string; remaining?: number } {
  if (input.status !== "approved" && input.status !== "overdue") {
    return { ok: false, error: "لا يمكن التحصيل قبل اعتماد المستخلص" };
  }
  if (!Number.isFinite(input.collectAmount) || input.collectAmount <= 0) {
    return { ok: false, error: "مبلغ التحصيل يجب أن يكون أكبر من صفر" };
  }
  const net = Number(input.netPayable);
  const paid = Number(input.paidAmount);
  const remaining = Number((net - paid).toFixed(2));
  if (input.collectAmount > remaining) {
    return {
      ok: false,
      remaining,
      error: `المبلغ أكبر من المتبقي على المستخلص (المتبقي: ${remaining.toFixed(2)})`,
    };
  }
  const nextPaidNum = Number((paid + input.collectAmount).toFixed(2));
  const nextStatus = nextPaidNum >= net ? "paid" : input.status;
  return {
    ok: true,
    nextPaid: nextPaidNum.toFixed(2),
    nextStatus,
    remaining,
  };
}
