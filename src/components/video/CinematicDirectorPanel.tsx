// File: src/components/video/CinematicDirectorPanel.tsx
// Mobile-friendly, touch-accessible Cinematic Director Engine control panel for
// Malayalam Video Studio: authentic director presets, Gemini realism injector,
// and Visual DNA continuity lock with live JSON preview.

import React, { useState } from "react";
import {
  Camera,
  Check,
  ChevronDown,
  ChevronUp,
  Clapperboard,
  Code2,
  Copy,
  Loader2,
  Lock,
  ShieldCheck,
  Sparkles,
  Unlock,
} from "lucide-react";
import {
  createDefaultVisualDna,
  DIRECTOR_PRESETS,
  DirectorPresetId,
  saveVisualDna,
  VisualDNA,
} from "./cinematicDirectorConfig";

export interface CinematicDirectorPanelProps {
  prompt: string;
  visualDna: VisualDNA;
  onChangeVisualDna: (next: VisualDNA) => void;
  onApplyEnhancedPrompt: (enhanced: string, metaNote: string) => void;
}

export const CinematicDirectorPanel: React.FC<CinematicDirectorPanelProps> = ({
  prompt,
  visualDna,
  onChangeVisualDna,
  onApplyEnhancedPrompt,
}) => {
  const [dnaOpen, setDnaOpen] = useState(false);
  const [showJson, setShowJson] = useState(false);
  const [isInjecting, setIsInjecting] = useState(false);
  const [lastPreview, setLastPreview] = useState<string | null>(null);
  const [lastMeta, setLastMeta] = useState<string | null>(null);
  const [copiedJson, setCopiedJson] = useState(false);

  const updateDna = (next: VisualDNA) => {
    onChangeVisualDna(next);
    saveVisualDna(next);
  };

  const handleSelectPreset = (presetId: DirectorPresetId) => {
    const fresh = createDefaultVisualDna(presetId);
    updateDna({
      ...fresh,
      enabled: visualDna.enabled,
      lockedAt: visualDna.lockedAt ? new Date().toISOString() : undefined,
    });
  };

  const handleToggleLock = () => {
    updateDna({
      ...visualDna,
      enabled: !visualDna.enabled,
      lockedAt: !visualDna.enabled ? new Date().toISOString() : undefined,
    });
  };

  const handleInjectRealism = async () => {
    const target = prompt.trim();
    if (!target) {
      setLastMeta("Write a short scene idea first, then click Inject Kerala Realism.");
      return;
    }
    setIsInjecting(true);
    setLastMeta(null);
    try {
      const resp = await fetch("/api/video/director-enhance", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          prompt: target,
          presetId: visualDna.presetId,
          visualDna,
        }),
      });
      const data = await resp.json();
      if (!resp.ok || !data?.success || !data?.enhancedPrompt) {
        throw new Error(data?.error || "Realism injector failed.");
      }
      const stripped = Number(data.removedCgiCount) || 0;
      const metaNote = `${data.presetLabel || "Director"} · ${data.model || "gemini-helium"}${
        stripped > 0 ? ` · stripped ${stripped} plastic/CGI term${stripped > 1 ? "s" : ""}` : ""
      }`;
      setLastPreview(data.enhancedPrompt);
      setLastMeta(metaNote);
      if (data.visualDna) {
        updateDna({
          ...visualDna,
          ...data.visualDna,
        });
      }
      onApplyEnhancedPrompt(data.enhancedPrompt, metaNote);
    } catch (err: any) {
      setLastMeta(err?.message || "Could not enrich prompt right now.");
    } finally {
      setIsInjecting(false);
    }
  };

  const handleCopyJson = async () => {
    try {
      await navigator.clipboard.writeText(JSON.stringify(visualDna, null, 2));
      setCopiedJson(true);
      window.setTimeout(() => setCopiedJson(false), 1800);
    } catch {
      // ignore clipboard restrictions
    }
  };

  const presetList = Object.values(DIRECTOR_PRESETS);

  return (
    <div className="rounded-xl border border-amber-500/30 bg-[#050c19]/90 p-3 space-y-2.5">
      {/* Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-amber-400/40 bg-amber-500/15">
            <Clapperboard className="h-3.5 w-3.5 text-amber-300" />
          </div>
          <div className="min-w-0">
            <p className="text-[11px] font-bold tracking-wide text-amber-100 truncate">
              Cinematic Director Engine
            </p>
            <p className="text-[9.5px] text-slate-400 truncate">
              Kerala lighting · 35mm grain · Anti-CGI realism
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleToggleLock}
          className={`min-h-[34px] flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[10px] font-bold transition cursor-pointer touch-manipulation ${
            visualDna.enabled
              ? "border-emerald-400/55 bg-emerald-500/20 text-emerald-200"
              : "border-slate-700 bg-slate-900 text-slate-400"
          }`}
        >
          {visualDna.enabled ? (
            <>
              <Lock className="h-3 w-3" />
              <span>Visual DNA Locked</span>
            </>
          ) : (
            <>
              <Unlock className="h-3 w-3" />
              <span>DNA Unlocked</span>
            </>
          )}
        </button>
      </div>

      {/* Responsive Scrollable Preset Pills (touch-friendly on mobile) */}
      <div className="flex gap-1.5 overflow-x-auto pb-1 sm:grid sm:grid-cols-2 lg:grid-cols-4 sm:overflow-visible">
        {presetList.map((preset) => {
          const active = visualDna.presetId === preset.id;
          return (
            <button
              key={preset.id}
              type="button"
              onClick={() => handleSelectPreset(preset.id)}
              className={`min-h-[44px] shrink-0 w-[160px] sm:w-auto rounded-lg border px-2.5 py-1.5 text-left transition cursor-pointer touch-manipulation ${
                active
                  ? preset.activeClass
                  : "border-slate-800 bg-slate-950/70 text-slate-300 hover:border-slate-600"
              }`}
            >
              <div className="text-[10.5px] font-bold leading-tight truncate">
                {preset.shortLabel}
              </div>
              <div className="text-[9px] opacity-80 truncate">{preset.mlLabel}</div>
            </button>
          );
        })}
      </div>

      {/* Action Bar: Realism Injector + DNA Drawer Toggle */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => void handleInjectRealism()}
          disabled={isInjecting}
          className="min-h-[38px] flex-1 min-w-[190px] flex items-center justify-center gap-1.5 rounded-lg border border-amber-400/55 bg-gradient-to-r from-amber-500/20 via-orange-500/15 to-cyan-500/15 px-3 py-1.5 text-[11px] font-bold text-amber-100 hover:brightness-110 disabled:opacity-60 cursor-pointer touch-manipulation"
        >
          {isInjecting ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <Camera className="h-3.5 w-3.5 text-amber-300" />
          )}
          <span>Inject Kerala Realism (Gemini)</span>
        </button>

        <button
          type="button"
          onClick={() => setDnaOpen((v) => !v)}
          className="min-h-[38px] flex items-center justify-center gap-1 rounded-lg border border-slate-700 bg-slate-900/90 px-3 py-1.5 text-[10.5px] font-semibold text-cyan-200 hover:border-cyan-400/50 cursor-pointer touch-manipulation"
        >
          <Sparkles className="h-3 w-3 text-cyan-300" />
          <span>Edit Visual DNA</span>
          {dnaOpen ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
        </button>
      </div>

      {/* Active Preset Summary / Enriched Prompt Feedback */}
      {lastMeta && (
        <div className="rounded-lg border border-cyan-500/25 bg-cyan-950/25 px-2.5 py-2 space-y-1">
          <div className="flex items-center gap-1.5 text-[10px] font-semibold text-emerald-300">
            <ShieldCheck className="h-3 w-3 shrink-0" />
            <span>{lastMeta}</span>
          </div>
          {lastPreview && (
            <p className="text-[10px] leading-relaxed text-slate-300 break-words">
              {lastPreview}
            </p>
          )}
        </div>
      )}

      {/* Editable Character & Scene DNA Continuity Drawer */}
      {dnaOpen && (
        <div className="space-y-2 rounded-lg border border-slate-800 bg-slate-950/80 p-2.5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {(
              [
                ["characterFeatures", "Facial Features / Subject DNA"],
                ["wardrobe", "Wardrobe Continuity"],
                ["lightingMood", "Kerala Lighting Mood"],
                ["colorGrading", "Film Color Grading"],
                ["cameraSpec", "35mm Lens & Camera Spec"],
                ["localTextures", "Authentic Local Textures"],
              ] as Array<[keyof VisualDNA, string]>
            ).map(([field, label]) => (
              <label key={field} className="block space-y-1">
                <span className="text-[9.5px] font-semibold tracking-wider text-slate-400 uppercase">
                  {label}
                </span>
                <textarea
                  rows={2}
                  value={String(visualDna[field] || "")}
                  onChange={(e) =>
                    updateDna({
                      ...visualDna,
                      [field]: e.target.value,
                    })
                  }
                  className="w-full resize-none rounded-md border border-slate-700 bg-slate-900 px-2 py-1.5 text-[10.5px] text-slate-100 focus:border-cyan-400/60 focus:outline-none"
                />
              </label>
            ))}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <button
              type="button"
              onClick={() => setShowJson((v) => !v)}
              className="min-h-[32px] flex items-center gap-1 rounded border border-slate-700 bg-slate-900 px-2 py-1 text-[10px] text-slate-300 hover:text-cyan-200 cursor-pointer touch-manipulation"
            >
              <Code2 className="h-3 w-3" />
              {showJson ? "Hide DNA JSON" : "View DNA JSON"}
            </button>

            <button
              type="button"
              onClick={() => void handleCopyJson()}
              className="min-h-[32px] flex items-center gap-1 rounded border border-cyan-500/35 bg-cyan-950/40 px-2.5 py-1 text-[10px] font-semibold text-cyan-200 hover:bg-cyan-900/50 cursor-pointer touch-manipulation"
            >
              {copiedJson ? <Check className="h-3 w-3 text-emerald-300" /> : <Copy className="h-3 w-3" />}
              {copiedJson ? "Copied!" : "Copy DNA JSON"}
            </button>
          </div>

          {showJson && (
            <pre className="max-h-40 overflow-auto rounded-md border border-cyan-500/20 bg-[#010409] p-2 font-mono text-[9.5px] text-cyan-200">
              {JSON.stringify(visualDna, null, 2)}
            </pre>
          )}
        </div>
      )}
    </div>
  );
};
