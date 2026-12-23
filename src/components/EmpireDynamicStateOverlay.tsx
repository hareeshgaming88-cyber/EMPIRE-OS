import React, { useEffect, useState } from "react";
import { Mic, BrainCircuit, Sparkles, X, Check, Activity, Zap } from "lucide-react";
import { EmpireVisualState } from "./Empire8KNeuralSphere";

interface EmpireDynamicStateOverlayProps {
  state: EmpireVisualState;
  audioLevel?: number; // 0 - 100
  thinkingLatencyMs?: number;
  onCancelListening?: () => void;
  onConfirmListening?: () => void;
  activeCommandSummary?: string;
}

/**
 * EmpireDynamicStateOverlay
 * Context-aware dynamic state overlay for Empire OS.
 * - Initial State: Completely hidden (zero permanent static toolbars for Listening or Thinking).
 * - Listening Trigger: Dynamically displays active "Listening" indicator with synchronized audio-wave animations.
 * - Thinking Trigger: Seamlessly transitions to "Thinking" processing indicator with synaptic neural vortex animation.
 */
export const EmpireDynamicStateOverlay: React.FC<EmpireDynamicStateOverlayProps> = ({
  state,
  audioLevel = 35,
  thinkingLatencyMs = 0,
  onCancelListening,
  onConfirmListening,
  activeCommandSummary,
}) => {
  const [elapsedMs, setElapsedMs] = useState(0);

  // Track elapsed processing time in thinking state
  useEffect(() => {
    if (state === "thinking") {
      setElapsedMs(0);
      const timer = setInterval(() => {
        setElapsedMs((prev) => prev + 50);
      }, 50);
      return () => clearInterval(timer);
    } else {
      setElapsedMs(0);
    }
  }, [state]);

  // Synchronized audio bars generation
  const barCount = 18;
  const bars = Array.from({ length: barCount }, (_, i) => {
    // Generate organic wave contour with audio sensitivity
    const centerFactor = 1 - Math.abs(i - barCount / 2) / (barCount / 2);
    const wave = Math.sin((i / barCount) * Math.PI * 2 + Date.now() * 0.008);
    const dynamicHeight = Math.max(
      15,
      Math.min(100, (audioLevel * 0.8 + 20) * centerFactor + wave * 15)
    );
    return dynamicHeight;
  });

  if (state === "idle") {
    // Zero permanent display when idle - strictly adheres to requirement
    return null;
  }

  return (
    <div className="pointer-events-none fixed top-16 sm:top-20 inset-x-0 z-40 flex justify-center px-4 animate-in fade-in zoom-in-95 duration-200">
      
      {/* ================= DYNAMIC LISTENING STATE OVERLAY ================= */}
      {state === "listening" && (
        <div className="pointer-events-auto flex flex-col items-center gap-2.5 p-3 sm:p-4 rounded-2xl bg-slate-950/90 border border-emerald-500/40 shadow-[0_0_35px_rgba(16,185,129,0.35)] backdrop-blur-xl max-w-md w-full">
          <div className="flex items-center justify-between w-full">
            
            {/* Listening Badge */}
            <div className="flex items-center gap-2">
              <div className="relative flex items-center justify-center w-7 h-7 rounded-lg bg-emerald-500/20 text-emerald-400 border border-emerald-500/50">
                <span className="absolute inset-0 rounded-lg bg-emerald-400/20 animate-ping" />
                <Mic className="w-4 h-4 text-emerald-400 relative z-10" />
              </div>
              <div>
                <div className="flex items-center gap-1.5">
                  <span className="text-xs font-hud font-bold tracking-widest text-emerald-400 uppercase">
                    LISTENING
                  </span>
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                </div>
                <p className="text-[10px] font-mono text-slate-400">
                  ACOUSTIC RECEPTOR ACTIVE
                </p>
              </div>
            </div>

            {/* Sensitivity Meter */}
            <div className="flex items-center gap-2 text-[10px] font-mono text-slate-400">
              <span className="px-1.5 py-0.5 rounded bg-emerald-950 text-emerald-300 border border-emerald-500/30">
                MIC {Math.min(100, Math.round(audioLevel))}%
              </span>
              {onCancelListening && (
                <button
                  onClick={onCancelListening}
                  className="p-1 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-slate-200 transition-colors"
                  title="Cancel listening"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>

          {/* Synchronized Real-Time Audio Waveform Bars */}
          <div className="w-full flex items-center justify-center gap-1 sm:gap-1.5 h-10 px-2 bg-slate-900/60 rounded-xl border border-slate-800/80">
            {bars.map((heightPct, idx) => (
              <div
                key={idx}
                className="flex-1 max-w-[8px] bg-gradient-to-t from-emerald-600 via-emerald-400 to-cyan-300 rounded-full transition-all duration-75"
                style={{
                  height: `${heightPct}%`,
                  opacity: 0.5 + (heightPct / 100) * 0.5,
                  boxShadow: heightPct > 45 ? "0 0 8px rgba(16,185,129,0.5)" : "none",
                }}
              />
            ))}
          </div>

          {/* User Guidance / Finish action */}
          <div className="flex items-center justify-between w-full text-[11px] font-mono text-slate-300 px-1">
            <span className="text-slate-400 truncate">
              Speak command (e.g. &quot;Open Game Engine&quot; or ask any question)
            </span>
            {onConfirmListening && (
              <button
                onClick={onConfirmListening}
                className="px-2.5 py-1 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold flex items-center gap-1 transition-all text-[10px] ml-2 shrink-0"
              >
                <Check className="w-3 h-3 stroke-[3]" />
                <span>Process</span>
              </button>
            )}
          </div>
        </div>
      )}

      {/* ================= DYNAMIC THINKING STATE OVERLAY ================= */}
      {state === "thinking" && (
        <div className="pointer-events-auto flex flex-col items-center gap-2.5 p-3 sm:p-4 rounded-2xl bg-slate-950/90 border border-purple-500/40 shadow-[0_0_35px_rgba(168,85,247,0.35)] backdrop-blur-xl max-w-md w-full animate-in fade-in duration-150">
          <div className="flex items-center justify-between w-full">
            
            {/* Thinking Badge */}
            <div className="flex items-center gap-2">
              <div className="relative flex items-center justify-center w-7 h-7 rounded-lg bg-purple-500/20 text-purple-400 border border-purple-500/50">
                <BrainCircuit className="w-4 h-4 text-purple-400 animate-pulse" />
              </div>
              <div>
                <div className="flex items-center gap-1.5">
                  <span className="text-xs font-hud font-bold tracking-widest text-purple-400 uppercase">
                    THINKING
                  </span>
                  <span className="w-1.5 h-1.5 rounded-full bg-purple-400 animate-ping" />
                </div>
                <p className="text-[10px] font-mono text-slate-400">
                  SYNAPTIC VORTEX PROCESSING
                </p>
              </div>
            </div>

            {/* Telemetry pill */}
            <div className="flex items-center gap-1.5 text-[10px] font-mono">
              <span className="px-2 py-0.5 rounded bg-purple-950 text-purple-300 border border-purple-500/30 flex items-center gap-1">
                <Zap className="w-2.5 h-2.5 text-cyan-400" />
                GEMINI 3.8 FLASH
              </span>
              <span className="text-slate-400 font-bold">
                {thinkingLatencyMs > 0 ? `${thinkingLatencyMs}ms` : `+${elapsedMs}ms`}
              </span>
            </div>
          </div>

          {/* Animated Synaptic Vortex Neural Progress Ring / Bar */}
          <div className="w-full relative h-2.5 bg-slate-900 rounded-full overflow-hidden border border-slate-800">
            <div className="absolute inset-y-0 left-0 bg-gradient-to-r from-purple-600 via-cyan-400 to-amber-400 rounded-full animate-pulse w-full shadow-[0_0_12px_rgba(168,85,247,0.8)]" />
            <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/50 to-transparent animate-[shimmer_1.5s_infinite] w-full" />
          </div>

          <div className="flex items-center justify-between w-full text-[10px] font-mono text-slate-400 px-1">
            <span className="text-purple-300 truncate">
              {activeCommandSummary || "Synthesizing natural response & evaluating microkernel directives..."}
            </span>
            <span className="text-cyan-400 animate-pulse shrink-0 ml-2">
              ORCHESTRATING...
            </span>
          </div>
        </div>
      )}

    </div>
  );
};
