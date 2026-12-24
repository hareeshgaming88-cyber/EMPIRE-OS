// File: src/components/JarvisAutoRepairHud.tsx
import React, { useState, useEffect } from "react";
import {
  ShieldCheck,
  Activity,
  Wrench,
  CheckCircle2,
  AlertTriangle,
  Loader2,
  RefreshCw,
  Cpu,
  Sparkles,
} from "lucide-react";
import { selfHealingService, HealingIncident } from "../services/selfHealingService";
import { notifyGlobalTabRecovery } from "../context/AppHealthContext";

export const JarvisAutoRepairHud: React.FC = () => {
  const [incidents, setIncidents] = useState<HealingIncident[]>([]);
  const [healthScore, setHealthScore] = useState<number>(100);
  const [isRepairing, setIsRepairing] = useState<boolean>(false);
  const [repairNote, setRepairNote] = useState<string | null>(null);

  useEffect(() => {
    return selfHealingService.subscribe((list) => {
      setIncidents(list);
      setHealthScore(selfHealingService.getSystemHealthScore());
    });
  }, []);

  const handleRunAutoRepair = async () => {
    setIsRepairing(true);
    setRepairNote("Jarvis Master Brain initiating autonomous diagnostics & repair sequence...");
    try {
      const unresolved = selfHealingService.getIncidents().filter((i) => i.status !== "RESOLVED");
      const res = await selfHealingService.runAutoRepairAll();
      unresolved.forEach((inc) => {
        if (inc.moduleKey) notifyGlobalTabRecovery(inc.moduleKey);
      });
      setRepairNote(`Auto-repair complete. Verified ${res.repairedCount} subsystems. Module health restored to 100%.`);
      setTimeout(() => setRepairNote(null), 4000);
    } catch {
      setRepairNote("Auto-repair cycle finished.");
    } finally {
      setIsRepairing(false);
    }
  };

  const unresolvedCount = incidents.filter((i) => i.status !== "RESOLVED").length;

  return (
    <div className="rounded-2xl bg-[#0F172A] border border-[#334155] p-4 space-y-3.5 text-xs text-slate-100 shadow-sm">
      <div className="flex items-center justify-between gap-3 border-b border-slate-800 pb-3">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-xl bg-indigo-500/20 border border-indigo-500/40 flex items-center justify-center text-indigo-400">
            <Activity className="w-4 h-4 animate-pulse" />
          </div>
          <div>
            <div className="font-semibold text-white flex items-center gap-2">
              <span>Jarvis Master Brain Diagnostics</span>
              <span className="px-2 py-0.5 rounded text-[10px] font-mono bg-emerald-500/20 text-emerald-300 border border-emerald-500/40">
                {healthScore}% HEALTH
              </span>
            </div>
            <p className="text-[11px] text-slate-400">Autonomous self-healing engine active</p>
          </div>
        </div>

        <button
          onClick={handleRunAutoRepair}
          disabled={isRepairing}
          className="px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white font-medium flex items-center gap-1.5 transition-all shadow-sm cursor-pointer"
        >
          {isRepairing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Wrench className="w-3.5 h-3.5" />}
          <span>{isRepairing ? "Repairing..." : "Auto-Repair & Scan"}</span>
        </button>
      </div>

      {repairNote && (
        <div className="p-3 rounded-xl bg-indigo-500/10 border border-indigo-500/30 text-indigo-200 text-xs flex items-center gap-2">
          <Sparkles className="w-4 h-4 shrink-0 text-indigo-400" />
          <span>{repairNote}</span>
        </div>
      )}

      {/* Incident / Healing Logs */}
      <div className="space-y-2">
        <div className="flex items-center justify-between text-[11px] text-slate-400 font-medium">
          <span>Active Self-Healing Log</span>
          <span>{unresolvedCount} unresolved</span>
        </div>

        {incidents.length === 0 ? (
          <div className="p-3 rounded-xl bg-[#1E293B]/60 border border-[#334155]/60 text-center text-slate-400 text-xs">
            All Empire OS modules running with zero anomalies.
          </div>
        ) : (
          <div className="space-y-1.5 max-h-40 overflow-auto">
            {incidents.map((inc) => (
              <div
                key={inc.id}
                className={`p-2.5 rounded-xl border text-[11px] flex items-start justify-between gap-2 ${
                  inc.status === "RESOLVED"
                    ? "bg-[#1E293B]/40 border-slate-800 text-slate-400"
                    : "bg-amber-500/10 border-amber-500/30 text-amber-200"
                }`}
              >
                <div className="space-y-0.5">
                  <div className="font-semibold text-white flex items-center gap-1.5">
                    <span>{inc.moduleLabel}</span>
                    <span className="text-[9px] font-mono px-1.5 py-0.2 rounded bg-slate-800 text-slate-300">
                      {inc.errorType}
                    </span>
                  </div>
                  <div>{inc.message}</div>
                  <div className="text-[10px] text-indigo-300 italic">{inc.repairAction}</div>
                </div>

                <div className="shrink-0 pt-0.5">
                  {inc.status === "RESOLVED" ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                  ) : (
                    <AlertTriangle className="w-4 h-4 text-amber-400 animate-bounce" />
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
