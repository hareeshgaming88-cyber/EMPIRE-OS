import React from "react";
import { ShieldCheck, ShieldAlert, Loader2 } from "lucide-react";
import { useGuardian } from "../../guardian/GuardianContext";

export const GuardianStatusBadge: React.FC = () => {
  const { pendingApprovals, issues, overallStatus, isScanning, openPanel } = useGuardian();
  const diagnosingCount = issues.filter((i) => i.status === "diagnosing").length;
  const pendingCount = pendingApprovals.length;

  let label = "System Healthy";
  let classes =
    "bg-emerald-950/60 hover:bg-emerald-950 text-emerald-300 border-emerald-500/35";
  let Icon = ShieldCheck;
  let spin = false;

  if (pendingCount > 0) {
    label = `${pendingCount} ${pendingCount === 1 ? "Issue" : "Issues"} Found - Review Required`;
    classes = "bg-amber-950/80 hover:bg-amber-900/80 text-amber-200 border-amber-500/50";
    Icon = ShieldAlert;
  } else if (diagnosingCount > 0 || isScanning) {
    label = diagnosingCount > 0 ? "Analyzing Issue..." : "Checking System...";
    classes = "bg-sky-950/70 hover:bg-sky-900/70 text-sky-200 border-sky-500/40";
    Icon = Loader2;
    spin = true;
  } else if (overallStatus === "error") {
    label = "1 Issue Found - Review Required";
    classes = "bg-amber-950/80 hover:bg-amber-900/80 text-amber-200 border-amber-500/50";
    Icon = ShieldAlert;
  } else if (overallStatus === "warning") {
    label = "System Healthy · Notice";
    classes = "bg-slate-900 hover:bg-slate-800 text-amber-200 border-amber-500/30";
    Icon = ShieldCheck;
  }

  return (
    <button
      type="button"
      onClick={openPanel}
      className={`px-3 py-1.5 rounded-xl border text-xs font-medium flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${classes}`}
      title="Open AI System Guardian & Self-Repair"
    >
      <Icon className={`w-3.5 h-3.5 shrink-0 ${spin ? "animate-spin" : ""}`} />
      <span className="hidden xl:inline">{label}</span>
      <span className="xl:hidden">
        {pendingCount > 0
          ? `${pendingCount} Review`
          : overallStatus === "error"
          ? "Review"
          : "Healthy"}
      </span>
    </button>
  );
};
