import React, { useState } from "react";
import {
  ShieldCheck,
  ShieldAlert,
  X,
  RefreshCw,
  Check,
  Copy,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  Loader2,
  FlaskConical,
  Trash2,
} from "lucide-react";
import { useGuardian, GuardianIssue } from "../../guardian/GuardianContext";

export const GuardianPanel: React.FC = () => {
  const {
    healthChecks,
    overallStatus,
    isScanning,
    lastScanAt,
    issues,
    pendingApprovals,
    isPanelOpen,
    closePanel,
    runFullDiagnostic,
    approveProposal,
    rejectProposal,
    simulateTestIssue,
    clearResolvedIssues,
  } = useGuardian();

  const [copiedId, setCopiedId] = useState<string | null>(null);

  if (!isPanelOpen) return null;

  const copyPatch = async (id: string, code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1600);
    } catch {
      // Ignore clipboard denial
    }
  };

  const renderIssueCard = (issue: GuardianIssue) => {
    const diag = issue.diagnosis;
    const isPending = issue.status === "awaiting_approval" && diag;

    return (
      <div
        key={issue.id}
        className={`rounded-xl border p-4 space-y-3 ${
          isPending
            ? "bg-amber-950/15 border-amber-500/40"
            : issue.status === "approved"
            ? "bg-emerald-950/10 border-emerald-500/25"
            : issue.status === "rejected"
            ? "bg-slate-900/50 border-slate-800"
            : "bg-slate-900/80 border-slate-800"
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-slate-300">{issue.source}</span>
            <span className="text-slate-600" aria-hidden="true">·</span>
            <span className="text-slate-400 capitalize">{issue.type.replace(/_/g, " ")}</span>
            {issue.statusCode && (
              <>
                <span className="text-slate-600" aria-hidden="true">·</span>
                <span className="font-mono tabular-nums text-amber-300">HTTP {issue.statusCode}</span>
              </>
            )}
            {issue.latencyMs && (
              <>
                <span className="text-slate-600" aria-hidden="true">·</span>
                <span className="font-mono tabular-nums text-slate-400">{issue.latencyMs}ms</span>
              </>
            )}
          </div>
          <span className="text-[11px] font-mono tabular-nums text-slate-500">
            {issue.timestamp}
          </span>
        </div>

        <p className="text-xs font-mono text-slate-300 bg-slate-950 rounded-lg px-3 py-2 border border-slate-800/80 break-words">
          {issue.message}
        </p>

        {issue.status === "diagnosing" && (
          <div className="flex items-center gap-2 text-xs text-sky-300">
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
            <span>AI Guardian is analyzing this issue with free Gemini Flash...</span>
          </div>
        )}

        {issue.status === "diagnosis_failed" && (
          <p className="text-xs text-rose-300">
            Diagnosis unavailable: {issue.diagnosisError || "Please retry the diagnostic scan."}
          </p>
        )}

        {diag && (
          <div className="space-y-3 pt-1 text-xs">
            <div className="space-y-2 leading-relaxed">
              <div>
                <span className="font-semibold text-slate-200">What went wrong: </span>
                <span className="text-slate-300">{diag.whatWentWrong}</span>
              </div>
              <div>
                <span className="font-semibold text-slate-200">Why it happened: </span>
                <span className="text-slate-300">{diag.whyItHappened}</span>
              </div>
              <div>
                <span className="font-semibold text-slate-200">Recommended fix: </span>
                <span className="text-slate-300">{diag.recommendedFix}</span>
              </div>
            </div>

            {diag.patchCode && (
              <div className="rounded-lg bg-slate-950 border border-slate-800 overflow-hidden">
                <div className="flex items-center justify-between px-3 py-1.5 border-b border-slate-800 text-[11px] text-slate-400">
                  <span className="font-mono truncate">{diag.filePath}</span>
                  <button
                    type="button"
                    onClick={() => void copyPatch(issue.id, diag.patchCode)}
                    className="flex items-center gap-1 text-sky-400 hover:text-sky-300 cursor-pointer shrink-0 ml-2"
                  >
                    {copiedId === issue.id ? (
                      <>
                        <Check className="w-3 h-3 text-emerald-400" />
                        <span>Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3 h-3" />
                        <span>Copy Patch</span>
                      </>
                    )}
                  </button>
                </div>
                <pre className="p-3 overflow-x-auto font-mono text-[11px] leading-relaxed text-slate-200">
                  {diag.patchCode}
                </pre>
              </div>
            )}

            <div className="text-[11px] text-slate-400">
              <span>Safe action on approval: </span>
              <span className="text-slate-200">{diag.safeActionLabel}</span>
            </div>

            {isPending ? (
              <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-slate-800/80">
                <button
                  type="button"
                  onClick={() => rejectProposal(issue.id)}
                  className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-rose-950/60 border border-slate-700 hover:border-rose-500/40 text-xs font-semibold text-slate-200 hover:text-rose-200 cursor-pointer"
                >
                  Reject
                </button>
                <button
                  type="button"
                  onClick={() => void approveProposal(issue.id)}
                  className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                >
                  <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                  <span>Approve & Apply Fix</span>
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-1.5 text-[11px] pt-1">
                {issue.status === "approved" ? (
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                ) : (
                  <XCircle className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                )}
                <span className={issue.status === "approved" ? "text-emerald-300" : "text-slate-400"}>
                  {issue.resolutionNote}
                </span>
              </div>
            )}
          </div>
        )}
      </div>
    );
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex justify-end"
      onClick={closePanel}
    >
      <aside
        role="dialog"
        aria-modal="true"
        aria-label="AI System Guardian & Self-Repair"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl h-full bg-[#0b0f19] border-l border-slate-800 flex flex-col shadow-2xl"
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-4 px-5 py-4 border-b border-slate-800 bg-slate-950/70">
          <div className="flex items-center gap-3 min-w-0">
            <div
              className={`w-9 h-9 rounded-xl flex items-center justify-center border shrink-0 ${
                pendingApprovals.length > 0 || overallStatus === "error"
                  ? "bg-amber-500/15 border-amber-500/35 text-amber-400"
                  : "bg-emerald-500/15 border-emerald-500/35 text-emerald-400"
              }`}
            >
              {pendingApprovals.length > 0 || overallStatus === "error" ? (
                <ShieldAlert className="w-5 h-5" />
              ) : (
                <ShieldCheck className="w-5 h-5" />
              )}
            </div>
            <div className="min-w-0">
              <h2 className="text-base font-semibold text-white truncate">
                AI System Guardian & Self-Repair
              </h2>
              <p className="text-xs text-slate-400 truncate">
                Human-in-the-loop protection · No changes apply without your approval
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={closePanel}
            aria-label="Close Guardian panel"
            className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Action Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3 border-b border-slate-800 bg-slate-950/40">
          <div className="text-xs text-slate-400 font-mono tabular-nums">
            {lastScanAt ? `Last scan: ${lastScanAt}` : "Ready to scan"}
            {pendingApprovals.length > 0 && (
              <span className="ml-2 text-amber-300">
                · {pendingApprovals.length} awaiting approval
              </span>
            )}
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={simulateTestIssue}
              className="px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs text-slate-300 flex items-center gap-1.5 cursor-pointer"
              title="Send a sample warning to preview the approval workflow"
            >
              <FlaskConical className="w-3.5 h-3.5 text-slate-400" />
              <span>Test Approval Flow</span>
            </button>
            <button
              type="button"
              onClick={() => void runFullDiagnostic()}
              disabled={isScanning}
              className="px-4 py-1.5 rounded-lg bg-sky-500 hover:bg-sky-400 disabled:opacity-50 text-slate-950 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isScanning ? "animate-spin" : ""}`} />
              <span>{isScanning ? "Scanning..." : "Run Full System Diagnostic"}</span>
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-6">
          {/* Health Matrix */}
          <div className="space-y-3">
            <h3 className="text-sm font-semibold text-slate-200">Subsystem Health</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {healthChecks.map((check) => {
                const isOk = check.status === "healthy";
                const isWarn = check.status === "warning";
                const isErr = check.status === "error";
                return (
                  <div
                    key={check.id}
                    className="rounded-xl bg-slate-900/70 border border-slate-800 p-3.5 space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-slate-100">{check.name}</span>
                      <span
                        className={`flex items-center gap-1 text-[11px] font-medium ${
                          isOk
                            ? "text-emerald-400"
                            : isWarn
                            ? "text-amber-300"
                            : isErr
                            ? "text-rose-400"
                            : "text-slate-400"
                        }`}
                      >
                        {isOk && <CheckCircle2 className="w-3.5 h-3.5" />}
                        {isWarn && <AlertTriangle className="w-3.5 h-3.5" />}
                        {isErr && <XCircle className="w-3.5 h-3.5" />}
                        {check.status === "checking" && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                        <span className="capitalize">{check.status}</span>
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-400 leading-relaxed">{check.message}</p>
                    {typeof check.latencyMs === "number" && (
                      <p className="text-[10px] font-mono tabular-nums text-slate-500">
                        Check time: {check.latencyMs}ms
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Pending Approvals & Diagnostic Log */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-slate-200">
                Diagnostics & Approval Queue ({issues.length})
              </h3>
              {issues.some((i) => i.status === "approved" || i.status === "rejected" || i.status === "diagnosis_failed") && (
                <button
                  type="button"
                  onClick={clearResolvedIssues}
                  className="text-xs text-slate-400 hover:text-slate-200 flex items-center gap-1 cursor-pointer"
                >
                  <Trash2 className="w-3 h-3" />
                  <span>Clear resolved</span>
                </button>
              )}
            </div>

            {issues.length === 0 ? (
              <div className="rounded-xl bg-slate-900/40 border border-slate-800 p-8 text-center space-y-1.5">
                <ShieldCheck className="w-6 h-6 text-emerald-400 mx-auto" />
                <p className="text-sm font-medium text-slate-200">All systems nominal</p>
                <p className="text-xs text-slate-400">
                  Background monitoring is watching all 4 AI Studio tabs, API requests, and console errors. Any issue will appear here for your approval.
                </p>
              </div>
            ) : (
              <div className="space-y-3">{issues.map(renderIssueCard)}</div>
            )}
          </div>
        </div>
      </aside>
    </div>
  );
};
