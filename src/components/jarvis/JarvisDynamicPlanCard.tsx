// File: src/components/jarvis/JarvisDynamicPlanCard.tsx
// Collapsible "Jarvis Dynamic Plan" card displaying real-time Gemini reasoning,
// the chained tool execution sequence, per-step Self-Heal / Retry buttons, and
// the final combined HD output preview / download card inside Jarvis Core.

import React, { useEffect, useRef, useState } from "react";
import {
  ArrowRight,
  BrainCircuit,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Download,
  Loader2,
  Pause,
  Play,
  RefreshCw,
  Sparkles,
  Volume2,
  VolumeX,
  Wrench,
} from "lucide-react";
import type { DynamicAgentRun } from "../../services/jarvisAgentBrain";
import {
  speakMalayalamNarration,
  stopMalayalamNarration,
} from "../../services/photorealReelEngine";

interface JarvisDynamicPlanCardProps {
  run: DynamicAgentRun;
  onRetryStep: (runId: string, stepIdx: number) => void;
  onOpenStudio: (targetTab: string) => void;
}

export const JarvisDynamicPlanCard: React.FC<JarvisDynamicPlanCardProps> = ({
  run,
  onRetryStep,
  onOpenStudio,
}) => {
  const [expanded, setExpanded] = useState(true);
  const [showReasoning, setShowReasoning] = useState(true);
  const [isMuted, setIsMuted] = useState(true);
  const [isPlaying, setIsPlaying] = useState(true);
  const [activeSceneIdx, setActiveSceneIdx] = useState(0);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const lastSpokenIdxRef = useRef<number>(-1);

  useEffect(() => {
    return () => {
      stopMalayalamNarration();
    };
  }, []);

  const finalOut = run.finalOutput;
  const isFinished = run.status === "done" || run.status === "partial";

  const togglePlay = () => {
    const v = videoRef.current;
    if (!v) return;
    if (v.paused) {
      v.play().catch(() => {});
      setIsPlaying(true);
      if (!isMuted && finalOut?.scenes?.[activeSceneIdx]?.subtitleMl) {
        speakMalayalamNarration(finalOut.scenes[activeSceneIdx].subtitleMl);
        lastSpokenIdxRef.current = activeSceneIdx;
      }
    } else {
      v.pause();
      setIsPlaying(false);
      stopMalayalamNarration();
    }
  };

  const toggleSound = () => {
    const nextMuted = !isMuted;
    setIsMuted(nextMuted);
    const v = videoRef.current;
    if (v) {
      v.muted = nextMuted;
      if (!nextMuted) {
        lastSpokenIdxRef.current = -1;
        v.play().catch(() => {});
        setIsPlaying(true);
        const line = finalOut?.scenes?.[activeSceneIdx]?.subtitleMl;
        if (line) {
          speakMalayalamNarration(line);
          lastSpokenIdxRef.current = activeSceneIdx;
        }
      } else {
        stopMalayalamNarration();
      }
    }
  };

  const handleTimeUpdate = () => {
    if (!finalOut?.scenes?.length || !videoRef.current) return;
    const dur = finalOut.scenes[0]?.durationSec || 2.8;
    const idx = Math.min(
      finalOut.scenes.length - 1,
      Math.floor(videoRef.current.currentTime / Math.max(1, dur))
    );
    if (idx !== activeSceneIdx) setActiveSceneIdx(idx);
    if (!isMuted && isPlaying && idx !== lastSpokenIdxRef.current) {
      lastSpokenIdxRef.current = idx;
      const line = finalOut.scenes[idx]?.subtitleMl;
      if (line) speakMalayalamNarration(line);
    }
  };

  const handleDownload = () => {
    if (!finalOut) return;
    const href = finalOut.videoUrl || finalOut.imageUrl;
    if (!href) return;
    const ext = finalOut.videoUrl ? "webm" : "jpg";
    const slug = (finalOut.title || "empire-agent-output")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");
    const a = document.createElement("a");
    a.href = href;
    a.download = `${slug || "empire-agent-output"}.${ext}`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  return (
    <div className="mt-3 rounded-xl border border-cyan-400/45 bg-[#040d1e]/95 p-3 sm:p-4 space-y-3 shadow-[0_0_26px_rgba(0,240,255,0.12)]">
      {/* Header / Collapse Toggle */}
      <button
        type="button"
        onClick={() => setExpanded((v) => !v)}
        className="w-full flex items-center justify-between gap-2 text-left cursor-pointer"
      >
        <div className="flex items-center gap-2 min-w-0">
          <div className="w-7 h-7 rounded-lg bg-cyan-500/15 border border-cyan-400/45 flex items-center justify-center shrink-0">
            {isFinished ? (
              <BrainCircuit className="w-4 h-4 text-emerald-400" />
            ) : (
              <Loader2 className="w-4 h-4 text-cyan-300 animate-spin" />
            )}
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] font-mono font-bold text-cyan-200 tracking-wide">
                JARVIS DYNAMIC PLAN
              </span>
              <span className="rounded border border-cyan-400/30 bg-cyan-950/60 px-1.5 py-0.5 font-mono text-[9px] text-cyan-200">
                {run.plannerProvider === "gemini_api" ? "GEMINI PLANNER" : "SMART LOCAL"}
              </span>
            </div>
            <div className="text-[11px] font-semibold text-white truncate">
              {run.planTitle}
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <span className="text-[11px] font-mono font-bold text-cyan-300 tabular-nums">
            {run.progressPct}%
          </span>
          {expanded ? (
            <ChevronUp className="w-4 h-4 text-slate-400" />
          ) : (
            <ChevronDown className="w-4 h-4 text-slate-400" />
          )}
        </div>
      </button>

      {/* Progress Bar */}
      <div className="h-1.5 w-full rounded-full bg-slate-800 overflow-hidden">
        <div
          className={`h-full rounded-full transition-all duration-500 ${
            run.status === "done"
              ? "bg-gradient-to-r from-cyan-400 to-emerald-400"
              : run.status === "partial"
              ? "bg-gradient-to-r from-cyan-400 to-amber-400"
              : "bg-gradient-to-r from-sky-400 via-cyan-300 to-indigo-400"
          }`}
          style={{ width: `${run.progressPct}%` }}
        />
      </div>

      {expanded && (
        <div className="space-y-2.5">
          {/* AI Reasoning Section */}
          <div className="rounded-lg border border-indigo-400/30 bg-indigo-950/25 px-3 py-2">
            <button
              type="button"
              onClick={() => setShowReasoning((v) => !v)}
              className="w-full flex items-center justify-between text-[10px] font-mono font-semibold text-indigo-200 cursor-pointer"
            >
              <span className="inline-flex items-center gap-1.5">
                <Sparkles className="w-3 h-3 text-indigo-300" />
                AI THINKING &amp; REASONING
              </span>
              <span>{showReasoning ? "Hide" : "Show"}</span>
            </button>
            {showReasoning && (
              <p className="mt-1.5 text-[11px] text-slate-200 leading-relaxed">
                {run.reasoning}
              </p>
            )}
          </div>

          {/* Tool Chain Visual Flow */}
          {run.steps.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5">
              {run.steps.map((s, idx) => (
                <React.Fragment key={`${run.runId}-pill-${s.id}`}>
                  <span
                    className={`inline-flex items-center gap-1 rounded border px-2 py-0.5 font-mono text-[9.5px] ${
                      s.status === "done"
                        ? "border-emerald-400/45 bg-emerald-950/40 text-emerald-200"
                        : s.status === "running"
                        ? "border-cyan-400/60 bg-cyan-950/50 text-cyan-100"
                        : s.status === "error"
                        ? "border-rose-400/60 bg-rose-950/40 text-rose-200"
                        : s.status === "fallback"
                        ? "border-amber-400/45 bg-amber-950/40 text-amber-100"
                        : "border-slate-700 bg-slate-900/60 text-slate-400"
                    }`}
                  >
                    <Wrench className="w-2.5 h-2.5" />
                    {s.tool.replace("tool_", "")}
                  </span>
                  {idx < run.steps.length - 1 && (
                    <ChevronRight className="w-3 h-3 text-slate-600 shrink-0" />
                  )}
                </React.Fragment>
              ))}
            </div>
          )}

          {/* Step-by-Step Live Execution List */}
          <div className="space-y-1.5">
            {run.steps.map((step, idx) => (
              <div
                key={step.id}
                className={`rounded-lg border px-2.5 py-2 text-[11px] transition-colors ${
                  step.status === "running"
                    ? "border-cyan-400/55 bg-cyan-950/35 text-cyan-50"
                    : step.status === "done"
                    ? "border-emerald-500/30 bg-emerald-950/20 text-slate-200"
                    : step.status === "error"
                    ? "border-rose-500/45 bg-rose-950/25 text-rose-100"
                    : step.status === "fallback"
                    ? "border-amber-500/35 bg-amber-950/20 text-amber-100"
                    : "border-slate-800/80 bg-slate-950/50 text-slate-500"
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-start gap-2 min-w-0">
                    <div className="mt-0.5 shrink-0">
                      {step.status === "running" ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin text-cyan-300" />
                      ) : step.status === "done" ? (
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                      ) : step.status === "fallback" ? (
                        <Sparkles className="w-3.5 h-3.5 text-amber-300" />
                      ) : step.status === "error" ? (
                        <RefreshCw className="w-3.5 h-3.5 text-rose-400" />
                      ) : (
                        <span className="block w-3.5 h-3.5 rounded-full border border-slate-700" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <div className="font-semibold leading-tight">
                        <span className="font-mono text-[10px] mr-1.5 opacity-80">
                          [{step.index}/{run.steps.length}]
                        </span>
                        {step.label}
                      </div>
                      <div className="text-[10px] opacity-85 mt-0.5">{step.detail}</div>
                      {step.reason && step.status === "pending" && (
                        <div className="text-[10px] text-slate-500 mt-0.5">{step.reason}</div>
                      )}
                    </div>
                  </div>

                  {(step.status === "error" || step.status === "fallback") && (
                    <button
                      type="button"
                      onClick={() => onRetryStep(run.runId, idx)}
                      className="shrink-0 inline-flex items-center gap-1 rounded-md border border-amber-400/50 bg-amber-500/20 hover:bg-amber-500/30 px-2 py-1 text-[10px] font-semibold text-amber-100 cursor-pointer touch-manipulation"
                    >
                      <RefreshCw className="w-3 h-3" />
                      <span>Self-Heal / Retry</span>
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Final Combined Output Preview / Download Card */}
      {isFinished && finalOut && (
        <div className="pt-2.5 border-t border-cyan-500/25 space-y-3">
          <div className="flex flex-col sm:flex-row gap-3 items-start">
            {finalOut.videoUrl ? (
              <div
                className={`relative shrink-0 overflow-hidden rounded-xl border border-cyan-400/45 bg-black shadow-xl w-full sm:w-auto ${
                  finalOut.aspectRatio === "9:16"
                    ? "sm:w-44 aspect-[9/16] max-h-72"
                    : "sm:w-64 aspect-video"
                } mx-auto sm:mx-0 flex items-center justify-center`}
              >
                <video
                  ref={videoRef}
                  src={finalOut.videoUrl}
                  poster={finalOut.imageUrl || undefined}
                  autoPlay
                  loop
                  muted={isMuted}
                  playsInline
                  onPlay={() => setIsPlaying(true)}
                  onPause={() => setIsPlaying(false)}
                  onTimeUpdate={handleTimeUpdate}
                  onClick={togglePlay}
                  className="w-full h-full object-cover cursor-pointer"
                />
                {finalOut.scenes && finalOut.scenes.length > 0 && (
                  <div className="pointer-events-none absolute top-2 left-2 rounded-md border border-white/20 bg-slate-950/75 px-2 py-0.5 font-mono text-[9px] font-semibold text-cyan-100">
                    {activeSceneIdx + 1}/{finalOut.scenes.length} ·{" "}
                    {finalOut.scenes[activeSceneIdx]?.sfxLabel || "Synced Audio"}
                  </div>
                )}
                <div className="absolute bottom-2 left-2 right-2 flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={togglePlay}
                    className="inline-flex items-center gap-1 rounded-lg border border-white/25 bg-slate-950/80 px-2 py-1 text-[10px] font-semibold text-white cursor-pointer"
                  >
                    {isPlaying ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
                    <span>{isPlaying ? "Pause" : "Play"}</span>
                  </button>
                  <button
                    type="button"
                    onClick={toggleSound}
                    className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[10px] font-semibold cursor-pointer ${
                      isMuted
                        ? "border-white/25 bg-slate-950/80 text-slate-200"
                        : "border-emerald-400/60 bg-emerald-950/85 text-emerald-100"
                    }`}
                  >
                    {isMuted ? <VolumeX className="w-3 h-3" /> : <Volume2 className="w-3 h-3" />}
                    <span>{isMuted ? "Unmute" : "Sound On"}</span>
                  </button>
                </div>
              </div>
            ) : finalOut.imageUrl ? (
              <div className="shrink-0 overflow-hidden rounded-xl border border-cyan-400/40 bg-black w-full sm:w-52 aspect-video mx-auto sm:mx-0">
                <img
                  src={finalOut.imageUrl}
                  alt={finalOut.title}
                  className="w-full h-full object-cover"
                />
              </div>
            ) : null}

            <div className="flex-1 min-w-0 w-full space-y-2">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-xs font-bold text-white">{finalOut.title}</span>
                {finalOut.hasAudio && (
                  <span className="rounded border border-emerald-400/45 bg-emerald-950/60 px-1.5 py-0.5 font-mono text-[9px] text-emerald-200">
                    4-Frame HD + Audio
                  </span>
                )}
              </div>
              <p className="text-xs text-cyan-100 leading-snug">{finalOut.summary}</p>
              {finalOut.highlights.length > 0 && (
                <div className="space-y-1 pt-0.5">
                  {finalOut.highlights.map((h, i) => (
                    <div
                      key={`${run.runId}-hl-${i}`}
                      className="rounded-md border border-slate-800 bg-slate-950/60 px-2 py-1 text-[10px]"
                    >
                      <span className="font-semibold text-cyan-300">{h.label}: </span>
                      <span className="text-slate-300">{h.value}</span>
                    </div>
                  ))}
                </div>
              )}

              <div className="flex flex-wrap gap-2 pt-1">
                {(finalOut.videoUrl || finalOut.imageUrl) && (
                  <button
                    type="button"
                    onClick={handleDownload}
                    className="min-h-[38px] flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 rounded-lg border border-emerald-400/60 bg-emerald-500/20 hover:bg-emerald-500/30 px-3.5 py-1.5 text-xs font-semibold text-emerald-100 cursor-pointer touch-manipulation"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>{finalOut.videoUrl ? "Download 4-Scene Video" : "Download Render"}</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => onOpenStudio(finalOut.targetTab)}
                  className="min-h-[38px] flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 rounded-lg border border-cyan-400/55 bg-cyan-500/20 hover:bg-cyan-500/30 px-3.5 py-1.5 text-xs font-semibold text-cyan-50 cursor-pointer touch-manipulation"
                >
                  <span>Open in {finalOut.targetTabLabel}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
