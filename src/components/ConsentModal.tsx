import React from "react";
import { ShieldAlert, CheckCircle2, XCircle, KeyRound, Lock, AlertTriangle } from "lucide-react";
import { UserConsentRequest } from "../types/empire";

interface ConsentModalProps {
  consent: UserConsentRequest | null;
  appName?: string;
  onApprove: () => void;
  onDeny: () => void;
}

export const ConsentModal: React.FC<ConsentModalProps> = ({
  consent,
  appName = "Empire Subsystem",
  onApprove,
  onDeny,
}) => {
  if (!consent) return null;

  const isHighRisk = consent.risk_level === "high";

  return (
    <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md animate-in fade-in duration-200">
      <div className={`relative w-full max-w-lg overflow-hidden rounded-xl border ${
        isHighRisk ? "border-rose-500/50 shadow-[0_0_40px_rgba(244,63,94,0.25)]" : "border-cyan-500/50 shadow-[0_0_40px_rgba(6,182,212,0.25)]"
      } bg-slate-900/95 p-6 text-slate-100`}>
        
        {/* Top Header Badge */}
        <div className="flex items-center justify-between border-b border-slate-800 pb-4">
          <div className="flex items-center gap-3">
            <div className={`p-2.5 rounded-lg ${isHighRisk ? "bg-rose-500/20 text-rose-400" : "bg-cyan-500/20 text-cyan-400"}`}>
              {isHighRisk ? <ShieldAlert className="w-6 h-6" /> : <Lock className="w-6 h-6" />}
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-xs font-mono tracking-widest uppercase text-slate-400">Security Gate</span>
                <span className={`px-2 py-0.5 text-[10px] font-semibold tracking-wider uppercase rounded-full ${
                  isHighRisk ? "bg-rose-500/20 text-rose-300 border border-rose-500/30" : "bg-amber-500/20 text-amber-300 border border-amber-500/30"
                }`}>
                  {consent.risk_level} Risk Tier
                </span>
              </div>
              <h3 className="text-lg font-bold text-slate-100 font-hud tracking-wide mt-0.5">
                Operator Consent Authorization
              </h3>
            </div>
          </div>
        </div>

        {/* Body content */}
        <div className="mt-4 space-y-4">
          <div className="p-3.5 rounded-lg bg-slate-950/60 border border-slate-800 text-sm text-slate-300 leading-relaxed font-sans">
            <div className="text-xs font-mono text-cyan-400 mb-1.5 flex items-center gap-1.5">
              <KeyRound className="w-3.5 h-3.5" />
              <span>REQUESTING ENTITY: {appName.toUpperCase()}</span>
            </div>
            {consent.text}
          </div>

          <div>
            <span className="text-xs font-mono text-slate-400 tracking-wider block mb-2">
              SENSITIVE SCOPES REQUESTED:
            </span>
            <div className="flex flex-wrap gap-2">
              {consent.scopes.map((scope, idx) => (
                <span
                  key={idx}
                  className="px-2.5 py-1 text-xs font-mono bg-cyan-950/60 text-cyan-300 border border-cyan-500/40 rounded flex items-center gap-1.5"
                >
                  <span className="w-1.5 h-1.5 rounded-full bg-cyan-400 animate-pulse" />
                  {scope}
                </span>
              ))}
            </div>
          </div>

          <div className="p-3 rounded-lg bg-amber-950/30 border border-amber-500/20 flex items-start gap-2.5 text-xs text-amber-300">
            <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
            <span>
              This decision will be cryptographically signed and archived into <code className="text-amber-200 bg-black/40 px-1 py-0.5 rounded font-mono">/security/audit/consents.jsonl</code>.
            </span>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="mt-6 flex items-center justify-end gap-3 pt-4 border-t border-slate-800">
          <button
            onClick={onDeny}
            className="px-4 py-2.5 rounded-lg border border-slate-700 bg-slate-800/80 hover:bg-slate-750 text-slate-300 text-sm font-medium transition-all flex items-center gap-2 hover:border-slate-600"
          >
            <XCircle className="w-4 h-4 text-slate-400" />
            Deny Access
          </button>
          <button
            onClick={onApprove}
            className={`px-5 py-2.5 rounded-lg text-sm font-bold tracking-wider uppercase font-hud transition-all flex items-center gap-2 ${
              isHighRisk
                ? "bg-rose-600 hover:bg-rose-500 text-white shadow-[0_0_20px_rgba(244,63,94,0.4)]"
                : "bg-cyan-500 hover:bg-cyan-400 text-slate-950 shadow-[0_0_20px_rgba(6,182,212,0.4)]"
            }`}
          >
            <CheckCircle2 className="w-4 h-4" />
            Authorize & Execute
          </button>
        </div>
      </div>
    </div>
  );
};
