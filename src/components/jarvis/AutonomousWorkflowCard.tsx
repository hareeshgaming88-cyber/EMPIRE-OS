// File: src/components/jarvis/AutonomousWorkflowCard.tsx
// Inline real-time progress tracker and sleek 9:16 / 16:9 HD 4-Frame Video Player Card inside Jarvis Core.

import React, { useEffect, useRef, useState } from "react";
import {
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Download,
  Film,
  Loader2,
  Pause,
  Play,
  Sparkles,
  Volume2,
  VolumeX,
  Zap,
} from "lucide-react";
import type { OrchestratorRunState } from "../../services/jarvisOrchestrator";
import {
  speakMalayalamNarration,
  stopMalayalamNarration,
} from "../../services/photorealReelEngine";

interface AutonomousWorkflowCardProps {
  run: OrchestratorRunState;
  onOpenStudio: (targetStudio: string) => void;
}

const SFX_LABELS: Record<string, string> = {
  ambient_intro: "Ambient Intro + Hook",
  build_riser: "Hydraulic / Riser",
  peak_impact: "Bass Drop / Impact",
  outro_swell: "Outro Swell",
  engine_rumble: "Engine Rumble",
  hydraulic_lock: "Hydraulic Lock",
  rain_thunder: "Rain & Thunder",
  bass_drop: "Bass Drop",
};

export const AutonomousWorkflowCard: React.FC<AutonomousWorkflowCardProps> = ({
  run,
  onOpenStudio,
}) => {
  const [showScenes, setShowScenes] = useState(false);
  const [isMuted, setIsMuted] = useState(true);
  const [isPlaying, setIsPlaying] = useState(true);
  const [activeSceneIdx, setActiveSceneIdx] = useState(0);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const lastSpokenIdxRef = useRef<number>(-1);
  const isDone = run.status === "done" && Boolean(run.result);
  const res = run.result;

  useEffect(() => {
    return () => {
      stopMalayalamNarration();
    };
  }, []);

  const togglePlay = () => {
    const v = videoRef.current;
    if (!v) return;
    if (v.paused) {
      v.play().catch(() => {});
      setIsPlaying(true);
      if (!isMuted && res?.scenes?.[activeSceneIdx]?.subtitleMl) {
        speakMalayalamNarration(res.scenes[activeSceneIdx].subtitleMl);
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
        const line = res?.scenes?.[activeSceneIdx]?.subtitleMl;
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
    if (!res || !res.scenes.length) return;
    const v = videoRef.current;
    if (!v) return;
    const sceneDur = res.scenes[0]?.durationSec || 2.8;
    const idx = Math.min(
      res.scenes.length - 1,
      Math.floor(v.currentTime / Math.max(1, sceneDur))
    );
    if (idx !== activeSceneIdx) {
      setActiveSceneIdx(idx);
    }
    if (!isMuted && isPlaying && idx !== lastSpokenIdxRef.current) {
      lastSpokenIdxRef.current = idx;
      const line = res.scenes[idx]?.subtitleMl;
      if (line) speakMalayalamNarration(line);
    }
  };

  const handleDownload = () => {
    if (!res) return;
    const href = res.videoUrl || res.imageUrl;
    if (!href) return;
    const ext = res.videoUrl ? "webm" : "jpg";
    const slug = (res.title || "empire-4scene-reel")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");
    const a = document.createElement("a");
    a.href = href;
    a.download = `${slug || "empire-4scene-reel"}.${ext}`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  const activeScene = res?.scenes?.[activeSceneIdx];
  const activeSfxLabel =
    activeScene?.sfxLabel ||
    (activeScene?.sfxKind ? SFX_LABELS[activeScene.sfxKind] : "Synced Audio");

  return (
    <div className="mt-3 rounded-xl border border-cyan-400/45 bg-[#040c1c]/95 p-3 sm:p-4 space-y-3 shadow-[0_0_24px_rgba(0,240,255,0.12)]">
      {/* Header & Progress Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <div className="w-7 h-7 rounded-lg bg-cyan-500/15 border border-cyan-400/45 flex items-center justify-center shrink-0">
            {isDone ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-400" />
            ) : (
              <Zap className="w-4 h-4 text-amber-300 animate-pulse" />
            )}
          </div>
          <div className="min-w-0">
            <div className="text-[11px] font-mono font-bold text-cyan-200 tracking-wide truncate">
              AUTONOMOUS WORKFLOW {isDone ? "COMPLETE" : "RUNNING"}
            </div>
            <div className="text-[10px] text-slate-400 truncate">{run.headline}</div>
          </div>
        </div>
        <span className="text-[11px] font-mono font-bold text-cyan-300 tabular-nums">
          {run.progressPct}%
        </span>
      </div>

      <div className="h-1.5 w-full rounded-full bg-slate-800 overflow-hidden">
        <div
          className={`h-full rounded-full transition-all duration-500 ${
            isDone
              ? "bg-gradient-to-r from-cyan-400 via-sky-400 to-emerald-400"
              : "bg-gradient-to-r from-cyan-400 to-amber-400"
          }`}
          style={{ width: `${run.progressPct}%` }}
        />
      </div>

      {/* Real-time 4-Step Pipeline Tracker */}
      <div className="space-y-1.5">
        {run.steps.map((step) => {
          const isRunning = step.status === "running";
          const isStepDone = step.status === "done";
          const isFallback = step.status === "fallback";
          return (
            <div
              key={step.id}
              className={`flex items-start gap-2.5 rounded-lg border px-2.5 py-2 text-[11px] transition-colors ${
                isRunning
                  ? "border-cyan-400/55 bg-cyan-950/35 text-cyan-50"
                  : isStepDone
                  ? "border-emerald-500/30 bg-emerald-950/20 text-slate-200"
                  : isFallback
                  ? "border-amber-500/35 bg-amber-950/20 text-amber-100"
                  : "border-slate-800/80 bg-slate-950/50 text-slate-500"
              }`}
            >
              <div className="mt-0.5 shrink-0">
                {isRunning ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-cyan-300" />
                ) : isStepDone ? (
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                ) : isFallback ? (
                  <Sparkles className="w-3.5 h-3.5 text-amber-300" />
                ) : (
                  <span className="block w-3.5 h-3.5 rounded-full border border-slate-700" />
                )}
              </div>
              <div className="min-w-0 flex-1">
                <div className="font-semibold leading-tight">
                  <span className="font-mono text-[10px] mr-1.5 opacity-80">
                    [{step.index}/{step.total}]
                  </span>
                  {step.label}
                </div>
                <div className="text-[10px] opacity-80 mt-0.5 truncate">{step.detail}</div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Inline Sleek 9:16 / 16:9 HD 4-Frame Video Player Card */}
      {isDone && res && (
        <div className="pt-2 border-t border-cyan-500/25 space-y-3">
          <div className="flex flex-col sm:flex-row gap-3.5 items-start">
            <div
              className={`relative shrink-0 overflow-hidden rounded-xl border border-cyan-400/45 bg-black shadow-[0_0_24px_rgba(0,0,0,0.6)] w-full sm:w-auto ${
                res.aspectRatio === "9:16"
                  ? "sm:w-48 aspect-[9/16] max-h-80"
                  : "sm:w-72 aspect-video"
              } mx-auto sm:mx-0 flex items-center justify-center`}
            >
              {res.videoUrl ? (
                <>
                  <video
                    ref={videoRef}
                    src={res.videoUrl}
                    poster={res.imageUrl || undefined}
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

                  {/* Top Live Scene / Audio Badge */}
                  <div className="pointer-events-none absolute top-2 left-2 rounded-md border border-white/20 bg-slate-950/75 px-2 py-0.5 font-mono text-[9px] font-semibold text-cyan-100">
                    {activeSceneIdx + 1}/{res.scenes.length} · {activeSfxLabel}
                  </div>

                  {/* Quick Inline Play/Pause & Mute/Unmute Controls */}
                  <div className="absolute bottom-2 left-2 right-2 flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={togglePlay}
                      className="inline-flex items-center gap-1 rounded-lg border border-white/25 bg-slate-950/80 hover:bg-slate-900 px-2.5 py-1.5 text-[10px] font-semibold text-white cursor-pointer touch-manipulation"
                      aria-label={isPlaying ? "Pause video" : "Play video"}
                    >
                      {isPlaying ? (
                        <>
                          <Pause className="w-3 h-3 text-cyan-300" />
                          <span>Pause</span>
                        </>
                      ) : (
                        <>
                          <Play className="w-3 h-3 text-emerald-300" />
                          <span>Play</span>
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={toggleSound}
                      className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-[10px] font-semibold cursor-pointer touch-manipulation ${
                        isMuted
                          ? "border-white/25 bg-slate-950/80 text-slate-200 hover:bg-slate-900"
                          : "border-emerald-400/60 bg-emerald-950/85 text-emerald-100"
                      }`}
                      aria-label={isMuted ? "Unmute audio and Malayalam TTS" : "Mute audio"}
                    >
                      {isMuted ? (
                        <>
                          <VolumeX className="w-3 h-3" />
                          <span>Unmute</span>
                        </>
                      ) : (
                        <>
                          <Volume2 className="w-3 h-3 text-emerald-300" />
                          <span>Sound On</span>
                        </>
                      )}
                    </button>
                  </div>
                </>
              ) : res.imageUrl ? (
                <img
                  src={res.imageUrl}
                  alt={res.title}
                  className="w-full h-full object-cover"
                />
              ) : (
                <Film className="w-8 h-8 text-cyan-500/50" />
              )}
            </div>

            <div className="flex-1 min-w-0 w-full space-y-2.5">
              <div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-sm font-bold text-white">{res.title}</span>
                  <span className="rounded border border-cyan-400/35 bg-cyan-950/60 px-1.5 py-0.5 font-mono text-[9px] text-cyan-200">
                    {res.aspectRatio}
                  </span>
                  {res.hasAudio && (
                    <span className="rounded border border-emerald-400/45 bg-emerald-950/60 px-1.5 py-0.5 font-mono text-[9px] text-emerald-200">
                      4-Frame HD + 4-Layer Audio
                    </span>
                  )}
                  {res.continuitySeed && (
                    <span className="rounded border border-amber-400/35 bg-amber-950/50 px-1.5 py-0.5 font-mono text-[9px] text-amber-200">
                      SEED #{res.continuitySeed}
                    </span>
                  )}
                </div>
                <p className="mt-1.5 text-xs text-cyan-100 leading-snug">
                  {activeScene?.subtitleMl || res.subtitleMl}
                </p>
                <p className="mt-0.5 text-[11px] text-slate-300 leading-snug">
                  {activeScene?.subtitleEn || res.subtitleEn}
                </p>
                <p className="mt-1 text-[10px] text-slate-400">
                  {res.providerSummary} • Tap <strong className="text-cyan-200">Unmute</strong> for 4-layer SFX + Malayalam voiceover.
                </p>
              </div>

              <div className="flex flex-wrap gap-2 pt-0.5">
                <button
                  type="button"
                  onClick={handleDownload}
                  className="min-h-[42px] flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 rounded-lg border border-emerald-400/60 bg-emerald-500/25 hover:bg-emerald-500/35 px-4 py-2 text-xs font-bold text-emerald-50 cursor-pointer touch-manipulation"
                >
                  <Download className="w-4 h-4" />
                  <span>Download 4-Scene Video</span>
                </button>
                <button
                  type="button"
                  onClick={() => onOpenStudio(res.targetStudio)}
                  className="min-h-[42px] flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 rounded-lg border border-cyan-400/55 bg-cyan-500/20 hover:bg-cyan-500/30 px-3.5 py-2 text-xs font-semibold text-cyan-50 cursor-pointer touch-manipulation"
                >
                  <span>Open in Studio</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>

              {res.scenes.length > 0 && (
                <button
                  type="button"
                  onClick={() => setShowScenes((v) => !v)}
                  className="inline-flex items-center gap-1 text-[10px] font-mono text-cyan-300/85 hover:text-cyan-100 cursor-pointer"
                >
                  {showScenes ? (
                    <ChevronUp className="w-3 h-3" />
                  ) : (
                    <ChevronDown className="w-3 h-3" />
                  )}
                  <span>{showScenes ? "Hide" : "View"} 4-Frame Storyboard &amp; Audio Map</span>
                </button>
              )}
            </div>
          </div>

          {showScenes && res.scenes.length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
              {res.scenes.map((sc, idx) => {
                const isActive = idx === activeSceneIdx && isPlaying;
                return (
                  <div
                    key={`${run.runId}-sc-${idx}`}
                    className={`flex gap-2 rounded-lg border p-2 text-[10px] transition-colors ${
                      isActive
                        ? "border-cyan-400/65 bg-cyan-950/40"
                        : "border-slate-800 bg-slate-950/75"
                    }`}
                  >
                    {sc.imageUrl && (
                      <img
                        src={sc.imageUrl}
                        alt={sc.title}
                        className="w-12 h-16 rounded object-cover shrink-0 border border-slate-700"
                      />
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-1">
                        <span className="font-semibold text-cyan-200 truncate">{sc.title}</span>
                        <span className="text-[9px] font-mono text-emerald-300 shrink-0">
                          {sc.sfxLabel || (sc.sfxKind ? SFX_LABELS[sc.sfxKind] : "Audio")}
                        </span>
                      </div>
                      <div className="text-white mt-0.5 line-clamp-2">{sc.subtitleMl}</div>
                      {sc.subtitleEn && (
                        <div className="text-slate-400 mt-0.5 line-clamp-1">{sc.subtitleEn}</div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
