import React from "react";
import { ShieldAlert, Check, X, ChevronRight, ShieldCheck } from "lucide-react";
import { useGuardian } from "../../guardian/GuardianContext";

export const GuardianApprovalBanner: React.FC = () => {
  const {
    pendingApprovals,
    isBannerDismissed,
    isPanelOpen,
    lastActionToast,
    openPanel,
    dismissBanner,
    approveProposal,
    rejectProposal,
  } = useGuardian();

  const topIssue = pendingApprovals[0];

  return (
    <>
      {/* Action Confirmation Toast */}
      {lastActionToast && (
        <div
          role="status"
          className="fixed bottom-5 right-5 z-[60] max-w-sm flex items-center gap-2.5 px-4 py-3 rounded-xl bg-slate-900 border border-slate-700 text-xs text-slate-100 shadow-2xl"
        >
          <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{lastActionToast}</span>
        </div>
      )}

      {/* Prominent Human-in-the-Loop Action Approval Banner */}
      {topIssue && topIssue.diagnosis && !isBannerDismissed && !isPanelOpen && (
        <div
          role="alertdialog"
          aria-label="Action Approval Required"
          className="fixed bottom-20 sm:bottom-5 left-1/2 -translate-x-1/2 z-50 w-[94vw] max-w-3xl rounded-2xl bg-slate-950/95 backdrop-blur-xl border border-amber-500/50 shadow-2xl p-4 sm:p-5 space-y-3"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-3 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-amber-500/15 border border-amber-500/35 flex items-center justify-center shrink-0">
                <ShieldAlert className="w-4 h-4 text-amber-400" />
              </div>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2 text-xs text-amber-300 font-medium">
                  <span>Action Approval Required</span>
                  <span className="text-slate-600" aria-hidden="true">·</span>
                  <span className="text-slate-400 font-mono">{topIssue.source}</span>
                  {pendingApprovals.length > 1 && (
                    <>
                      <span className="text-slate-600" aria-hidden="true">·</span>
                      <span className="text-slate-400">
                        +{pendingApprovals.length - 1} more pending
                      </span>
                    </>
                  )}
                </div>
                <p className="text-sm font-medium text-slate-100 mt-0.5 leading-snug">
                  {topIssue.diagnosis.whatWentWrong}
                </p>
                <p className="text-xs text-slate-400 mt-1">
                  Proposed action: {topIssue.diagnosis.safeActionLabel}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={dismissBanner}
              aria-label="Dismiss banner temporarily"
              className="p-1.5 rounded-lg text-slate-500 hover:text-slate-200 hover:bg-slate-800 shrink-0 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-slate-800/80">
            <button
              type="button"
              onClick={openPanel}
              className="px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs font-medium text-slate-200 flex items-center gap-1 cursor-pointer"
            >
              <span>Inspect Diagnosis</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>

            <button
              type="button"
              onClick={() => rejectProposal(topIssue.id)}
              className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-rose-950/60 border border-slate-700 hover:border-rose-500/40 text-xs font-semibold text-slate-200 hover:text-rose-200 cursor-pointer"
            >
              Reject
            </button>

            <button
              type="button"
              onClick={() => void approveProposal(topIssue.id)}
              className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
            >
              <Check className="w-3.5 h-3.5 stroke-[2.5]" />
              <span>Approve & Apply Fix</span>
            </button>
          </div>
        </div>
      )}
    </>
  );
};
