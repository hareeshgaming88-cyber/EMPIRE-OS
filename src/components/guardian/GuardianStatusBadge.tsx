import React from "react";
import { ShieldCheck, ShieldAlert, Loader2 } from "lucide-react";
import { useGuardian } from "../../guardian/GuardianContext";

export const GuardianStatusBadge: React.FC = () => {
  const { pendingApprovals, issues, overallStatus, isScanning, openPanel } = useGuardian();
  const diagnosingCount = issues.filter((i) => i.status === "diagnosing").length;
  const pendingCount = pendingApprovals.length;

  const needsReview = pendingCount > 0 || overallStatus === "error";
  const isBusy = diagnosingCount > 0 || isScanning;

  let classes =
    "bg-[#1E293B] hover:bg-slate-700/80 text-slate-200 border-[#334155]";
  let dotColor = "bg-emerald-400";
  let label = "System Healthy";
  let Icon = ShieldCheck;
  let iconClass = "text-emerald-400";
  let spin = false;

  if (needsReview) {
    classes =
      "bg-amber-500/10 hover:bg-amber-500/20 text-amber-200 border-amber-500/40";
    dotColor = "bg-amber-400";
    label = pendingCount > 0 ? `${pendingCount} Review Required` : "Check Required";
    Icon = ShieldAlert;
    iconClass = "text-amber-400";
  } else if (isBusy) {
    classes =
      "bg-[#6366F1]/15 hover:bg-[#6366F1]/25 text-indigo-200 border-[#6366F1]/40";
    dotColor = "bg-[#818CF8]";
    label = diagnosingCount > 0 ? "Analyzing..." : "Scanning...";
    Icon = Loader2;
    iconClass = "text-[#818CF8]";
    spin = true;
  }

  return (
    <button
      type="button"
      onClick={openPanel}
      className={`h-9 px-3 rounded-lg border text-xs font-medium flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${classes}`}
      title="Open unified System & Guardian hub"
    >
      <Icon className={`w-3.5 h-3.5 shrink-0 ${iconClass} ${spin ? "animate-spin" : ""}`} />
      <span className="hidden sm:inline">{label}</span>
      <span className="sm:hidden">System</span>
      <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${dotColor}`} aria-hidden="true" />
    </button>
  );
};
