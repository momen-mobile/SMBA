"use client";

import React, { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { CheckSquare, Check, X, Lock } from "lucide-react";
import { useApp } from "@/components/providers/AppProviders";
import { SmbaLoader } from "@/components/ui/SmbaLoader";
import { formatSAR, formatNumber } from "@/lib/dates";
import { translateRole, translateStatus } from "@/lib/i18n";

interface WorkflowRow {
  id: number;
  entityType: string;
  entityRef: string;
  entityStatus?: string | null;
  titleAr: string;
  titleEn: string;
  amount: string | null;
  financialsHidden?: boolean;
  currentStep: number;
  status: string;
  steps: {
    id: number;
    stepOrder: number;
    roleCode: string;
    approverEmail: string | null;
    decision: string;
    comment: string | null;
  }[];
}

export default function ApprovalsPage() {
  return <Suspense><ApprovalList /></Suspense>;
}

function ApprovalList() {
  const { locale, user } = useApp();
  const [workflows, setWorkflows] = useState<WorkflowRow[]>([]);
  const [unauth, setUnauth] = useState(false);
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState<string | null>(null);
  const ipcRef = useSearchParams().get("ipc");
  const visibleWorkflows = ipcRef
    ? workflows.filter((wf) => wf.entityType === "ipc" && wf.entityRef === ipcRef)
    : workflows;

  async function loadData() {
    setLoading(true);
    try {
      const res = await fetch("/api/approvals");
      if (res.status === 401) {
        setUnauth(true);
        return;
      }
      const json = await res.json();
      setWorkflows(json.data ?? []);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadData();
  }, []);

  async function decide(workflowId: number, decision: "approved" | "rejected") {
    setMsg(null);
    let comment: string | undefined;
    if (decision === "rejected") {
      const reason = window.prompt(
        locale === "ar" ? "يرجى كتابة سبب الرفض:" : "Please enter a rejection reason:"
      );
      if (!reason || !reason.trim()) {
        setMsg(locale === "ar" ? "يجب إدخال سبب الرفض" : "Rejection reason is required");
        return;
      }
      comment = reason.trim();
    }

    // Separation of duties: the general manager may pass a second step of the same
    // chain, but only after an explicit confirmation, which the server audits.
    let confirmSameApprover = false;
    const wf = workflows.find((w) => w.id === workflowId);
    const approvedEarlier =
      wf?.steps.some(
        (st) => st.stepOrder < wf.currentStep && st.decision !== "cancelled" && st.approverEmail === user?.email
      ) ?? false;
    if (approvedEarlier && user?.roleCode === "GeneralManager") {
      const ok = window.confirm(
        locale === "ar"
          ? "أنت اعتمدت خطوة سابقة على نفس الطلب. المتابعة تعني تمرير خطوتين بنفس المستخدم، وستُسجَّل في سجل التدقيق كتجاوز لفصل المهام. هل تريد المتابعة؟"
          : "You approved an earlier step of this request. Continuing means two steps by the same person and is written to the audit log as a separation-of-duties override. Continue?"
      );
      if (!ok) return;
      confirmSameApprover = true;
    }

    const fail =
      locale === "ar" ? "تعذر حفظ قرار الاعتماد. حاول مرة تانية." : "Could not save the approval decision. Try again.";
    try {
      const res = await fetch("/api/approvals", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ workflowId, decision, comment, confirmSameApprover }),
      });
      if (res.ok) {
        loadData();
        return;
      }
      if (res.status === 401) {
        setMsg(locale === "ar" ? "انتهت الجلسة. سجل الدخول مرة تانية." : "Your session expired. Sign in again.");
        return;
      }
      if (res.status === 403) {
        setMsg(locale === "ar" ? "مش مسموح لك باتخاذ قرار في المرحلة دي." : "You cannot decide this approval at its current step.");
        return;
      }
      const json = await res.json().catch(() => null);
      setMsg(
        locale === "ar" && typeof json?.error === "string" && /[\u0600-\u06FF]/u.test(json.error)
          ? json.error
          : fail
      );
    } catch {
      setMsg(fail);
    }
  }

  if (unauth) {
    return (
      <div className="max-w-3xl mx-auto rounded-2xl border border-border bg-card p-8 text-center space-y-4">
        <Lock className="h-10 w-10 mx-auto text-accent" />
        <Link href="/login" className="inline-flex px-5 py-2 rounded-xl bg-primary text-primary-foreground text-sm font-semibold">
          {locale === "ar" ? "تسجيل الدخول" : "Sign In"}
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold flex items-center gap-2">
          <CheckSquare className="h-6 w-6 text-primary" />
          <span>{locale === "ar" ? "محرك الموافقات والاعتمادات (DOA)" : "Approvals Workflow (DOA)"}</span>
        </h1>
        <p className="text-sm text-muted-foreground">
          {locale === "ar"
            ? "سلسلة الاعتماد المعتمدة: إدارة المشاريع ← مدير المشروع ← المدير العام"
            : "Approval chain: Projects Management → Project Manager → General Manager"}
        </p>
      </div>

      {ipcRef && (
        <div className="flex flex-wrap items-center gap-3 text-sm">
          <bdi className="font-mono">{ipcRef}</bdi>
          <Link href="/ipcs" className="text-primary underline">
            {locale === "ar" ? "العودة إلى المستخلصات" : "Back to IPCs"}
          </Link>
          <Link href="/approvals" className="text-primary underline">
            {locale === "ar" ? "كل مسارات الاعتماد" : "All approval workflows"}
          </Link>
        </div>
      )}

      {msg && (
        <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-700 text-xs font-semibold">
          {msg}
        </div>
      )}

      <div className="space-y-4">
        {loading ? (
          <SmbaLoader compact messageAr="جاري تحميل مسارات الموافقات..." messageEn="Loading approval workflows..." />
        ) : visibleWorkflows.length === 0 ? (
          <p className="rounded-2xl border border-border bg-card p-5 text-sm text-muted-foreground">
            {locale === "ar" ? "لا توجد مسارات اعتماد لعرضها." : "No approval workflows to show."}
          </p>
        ) : (
          visibleWorkflows.map((wf) => (
          <div key={wf.id} className="rounded-2xl border border-border bg-card p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <span className="font-mono text-xs text-muted-foreground">{wf.entityRef}</span>
                <h2 className="font-bold text-base">{locale === "ar" ? wf.titleAr : wf.titleEn}</h2>
              </div>
              <div className="flex items-center gap-3">
                {wf.amount !== null && !wf.financialsHidden && (
                  <span className="font-bold text-sm">{formatSAR(wf.amount, locale)}</span>
                )}
                {wf.entityStatus && (
                  <span className="px-2 py-0.5 rounded-full bg-secondary text-secondary-foreground text-[11px] font-semibold">
                    {locale === "ar" ? `السجل: ${translateStatus(wf.entityStatus, locale)}` : `Record: ${wf.entityStatus}`}
                  </span>
                )}
                <span className={`px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                  wf.status === "approved"
                    ? "bg-emerald-500/15 text-emerald-700"
                    : wf.status === "rejected"
                    ? "bg-red-500/15 text-red-700"
                    : "bg-amber-500/15 text-amber-700"
                }`}>
                  {translateStatus(wf.status, locale)}
                </span>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {wf.steps.map((st) => {
                const isCurrent = wf.status === "pending" && st.stepOrder === wf.currentStep;
                return (
                  <div
                    key={st.id}
                    className={`p-3 rounded-xl border text-xs space-y-1 ${
                      st.decision === "approved"
                        ? "border-emerald-500/40 bg-emerald-500/10"
                        : isCurrent
                        ? "border-primary bg-secondary/50"
                        : "border-border bg-muted/30"
                    }`}
                  >
                    <div className="font-bold">
                      {formatNumber(st.stepOrder, locale)}. {translateRole(st.roleCode, locale)}
                    </div>
                    <div className="text-muted-foreground">
                      {translateStatus(st.decision, locale)} {st.approverEmail ? `(${st.approverEmail})` : ""}
                    </div>
                  </div>
                );
              })}
            </div>

            {wf.status === "pending" &&
              user &&
              (() => {
                const currentStepObj = wf.steps.find((s) => s.stepOrder === wf.currentStep);
                const canAct =
                  user.roleCode === "GeneralManager" ||
                  (currentStepObj && user.roleCode === currentStepObj.roleCode);
                return canAct ? (
                  <div className="flex items-center gap-2 pt-2">
                    <button
                      onClick={() => decide(wf.id, "approved")}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-semibold hover:opacity-90"
                    >
                      <Check className="h-3.5 w-3.5" />
                      <span>{locale === "ar" ? "اعتماد" : "Approve"}</span>
                    </button>
                    <button
                      onClick={() => decide(wf.id, "rejected")}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-red-600 text-white text-xs font-semibold hover:opacity-90"
                    >
                      <X className="h-3.5 w-3.5" />
                      <span>{locale === "ar" ? "رفض" : "Reject"}</span>
                    </button>
                  </div>
                ) : null;
              })()}
          </div>
        ))
        )}
      </div>
    </div>
  );
}
