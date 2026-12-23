import React, { useState, useEffect, useCallback } from "react";
import {
  BatteryCharging,
  Cpu,
  Volume2,
  VolumeX,
  Check,
  Layers,
  Mic,
  MicOff,
  Palette,
  Cloud,
  AlertCircle,
} from "lucide-react";
import { systemPowerMonitor, PowerState } from "../power/system_power_monitor";

export const SETTINGS_STORAGE_KEY = "empire_os_settings_v1";

export type SettingsProvider = "auto" | "groq_lpu" | "gemini_flash" | "ollama_local" | "openai";
export type SettingsTheme = "cyberpunk" | "midnight" | "emerald" | "stealth";
export type SettingsHudLayout = "normal" | "blueprint";
export type SettingsPowerProfile = "PERFORMANCE" | "BALANCED" | "ECO_STEALTH";

export interface UserSettings {
  provider: SettingsProvider;
  model: string;
  theme: SettingsTheme;
  voiceEnabled: boolean;
  hudLayout: SettingsHudLayout;
  powerProfile: SettingsPowerProfile;
  streamingEnabled: boolean;
  soundEnabled: boolean;
  updatedAt?: string;
}

export const DEFAULT_USER_SETTINGS: UserSettings = {
  provider: "auto",
  model: "llama-3.3-70b-versatile",
  theme: "cyberpunk",
  voiceEnabled: true,
  hudLayout: "normal",
  powerProfile: "BALANCED",
  streamingEnabled: true,
  soundEnabled: true,
};

export function loadCachedSettings(): UserSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_USER_SETTINGS };
    const parsed = JSON.parse(raw);
    return {
      ...DEFAULT_USER_SETTINGS,
      ...(parsed && typeof parsed === "object" ? parsed : {}),
    };
  } catch {
    return { ...DEFAULT_USER_SETTINGS };
  }
}

export function saveCachedSettings(settings: UserSettings): void {
  try {
    localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage quota errors
  }
}

interface NormalAppSettingsProps {
  onToggleBlueprintMode: () => void;
  powerTelemetry: PowerState;
  onRefreshPower: () => void;
  currentHudLayout?: SettingsHudLayout;
  onSettingsUpdated?: (settings: UserSettings) => void;
}

const THEME_OPTIONS: { id: SettingsTheme; label: string; desc: string; swatch: string }[] = [
  { id: "cyberpunk", label: "Cyberpunk", desc: "Violet & electric cyan neon HUD.", swatch: "from-violet-500 to-cyan-400" },
  { id: "midnight", label: "Midnight", desc: "Deep obsidian slate with crisp blue.", swatch: "from-slate-600 to-sky-400" },
  { id: "emerald", label: "Emerald", desc: "Matrix green tactical terminal glow.", swatch: "from-emerald-600 to-teal-400" },
  { id: "stealth", label: "Stealth", desc: "Low-glare matte charcoal contrast.", swatch: "from-zinc-600 to-zinc-400" },
];

export const NormalAppSettings: React.FC<NormalAppSettingsProps> = ({
  onToggleBlueprintMode,
  powerTelemetry,
  onRefreshPower,
  currentHudLayout,
  onSettingsUpdated,
}) => {
  const [settings, setSettings] = useState<UserSettings>(() => {
    const cached = loadCachedSettings();
    return {
      ...cached,
      hudLayout: currentHudLayout ?? cached.hudLayout,
      powerProfile: powerTelemetry.powerProfile || cached.powerProfile,
    };
  });
  const [saveState, setSaveState] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const [saveError, setSaveError] = useState<string | null>(null);

  // Sync authoritative server settings on mount
  useEffect(() => {
    let active = true;
    fetch("/api/settings")
      .then((res) => res.json())
      .then((data) => {
        if (!active || !data?.settings) return;
        const merged: UserSettings = {
          ...DEFAULT_USER_SETTINGS,
          ...data.settings,
        };
        setSettings(merged);
        saveCachedSettings(merged);
        systemPowerMonitor.setPowerProfile(merged.powerProfile);
        onRefreshPower();
        onSettingsUpdated?.(merged);
      })
      .catch(() => {
        // Keep localStorage cache if backend unreachable
      });
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Keep layout synced if parent changes it externally
  useEffect(() => {
    if (currentHudLayout && currentHudLayout !== settings.hudLayout) {
      setSettings((prev) => ({ ...prev, hudLayout: currentHudLayout }));
    }
  }, [currentHudLayout, settings.hudLayout]);

  const persistPatch = useCallback(
    async (patch: Partial<UserSettings>) => {
      setSettings((prev) => {
        const next: UserSettings = { ...prev, ...patch };
        saveCachedSettings(next);
        onSettingsUpdated?.(next);
        return next;
      });

      setSaveState("saving");
      setSaveError(null);
      try {
        const res = await fetch("/api/settings", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(patch),
        });
        const data = await res.json();
        if (!res.ok || !data?.success) {
          throw new Error(data?.error || `HTTP ${res.status}`);
        }
        if (data.settings) {
          const synced: UserSettings = { ...DEFAULT_USER_SETTINGS, ...data.settings };
          setSettings(synced);
          saveCachedSettings(synced);
          onSettingsUpdated?.(synced);
        }
        setSaveState("saved");
      } catch (err: any) {
        setSaveState("error");
        setSaveError(err?.message || "Saved locally only");
      }
    },
    [onSettingsUpdated]
  );

  const handleProfileChange = (profile: SettingsPowerProfile) => {
    systemPowerMonitor.setPowerProfile(profile);
    onRefreshPower();
    void persistPatch({ powerProfile: profile });
  };

  const handleLayoutSwitch = (layout: SettingsHudLayout) => {
    void persistPatch({ hudLayout: layout });
    if (layout === "blueprint" && currentHudLayout !== "blueprint") {
      onToggleBlueprintMode();
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6 animate-in fade-in duration-200">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-white tracking-tight">
            Settings & Preferences
          </h1>
          <p className="text-xs sm:text-sm text-slate-400">
            Configure provider priority, model, theme, voice, HUD layout, and power profile.
          </p>
        </div>

        <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-900/80 border border-slate-800 text-[11px] font-mono">
          {saveState === "saving" && (
            <>
              <Cloud className="w-3.5 h-3.5 text-cyan-400 animate-pulse" />
              <span className="text-cyan-300">Saving...</span>
            </>
          )}
          {saveState === "saved" && (
            <>
              <Check className="w-3.5 h-3.5 text-emerald-400" />
              <span className="text-emerald-300">Saved to server</span>
            </>
          )}
          {saveState === "error" && (
            <>
              <AlertCircle className="w-3.5 h-3.5 text-amber-400" />
              <span className="text-amber-300">{saveError || "Cached locally"}</span>
            </>
          )}
          {saveState === "idle" && (
            <>
              <Cloud className="w-3.5 h-3.5 text-slate-500" />
              <span className="text-slate-400">Synced</span>
            </>
          )}
        </div>
      </div>

      {/* Mode Switch Card */}
      <div className="p-5 rounded-2xl bg-slate-900/60 border border-slate-800 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-xl bg-cyan-500/10 text-cyan-400 border border-cyan-500/20">
              <Layers className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm sm:text-base font-semibold text-slate-100">
                Operating Interface Mode
              </h3>
              <p className="text-xs text-slate-400">
                Current:{" "}
                <span className="text-cyan-400 font-semibold">
                  {settings.hudLayout === "blueprint"
                    ? "Master Blueprint HUD"
                    : "Normal App Mode (Minimalist)"}
                </span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => handleLayoutSwitch("normal")}
              className={`px-3.5 py-2 rounded-xl text-xs font-semibold border transition-all ${
                settings.hudLayout === "normal"
                  ? "bg-cyan-500 text-slate-950 border-cyan-400"
                  : "bg-slate-800 text-slate-300 border-slate-700 hover:border-cyan-400/50"
              }`}
            >
              Normal
            </button>
            <button
              onClick={() => handleLayoutSwitch("blueprint")}
              className={`px-3.5 py-2 rounded-xl text-xs font-semibold border transition-all ${
                settings.hudLayout === "blueprint"
                  ? "bg-cyan-500 text-slate-950 border-cyan-400"
                  : "bg-slate-800 text-slate-300 border-slate-700 hover:border-cyan-400/50"
              }`}
            >
              Blueprint HUD
            </button>
          </div>
        </div>
        <p className="text-xs text-slate-400 leading-relaxed">
          Normal App Mode provides clean consumer navigation with simplified mobile and desktop layouts. Switch to Master Blueprint HUD to access the heavy cyberpunk flight avionics, 3D holographic matrix, and raw telemetry counters.
        </p>
      </div>

      {/* Theme Selector */}
      <div className="p-5 rounded-2xl bg-slate-900/60 border border-slate-800 space-y-4">
        <div className="flex items-center gap-2.5 border-b border-slate-800 pb-3">
          <Palette className="w-5 h-5 text-cyan-400" />
          <h3 className="text-sm sm:text-base font-semibold text-slate-100">
            HUD Theme
          </h3>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {THEME_OPTIONS.map((t) => {
            const active = settings.theme === t.id;
            return (
              <button
                key={t.id}
                onClick={() => void persistPatch({ theme: t.id })}
                className={`p-3 rounded-xl border text-left transition-all ${
                  active
                    ? "bg-cyan-500/10 border-cyan-400 text-slate-100"
                    : "bg-slate-900/40 border-slate-800 text-slate-400 hover:border-slate-700"
                }`}
              >
                <div className="flex items-center justify-between mb-2">
                  <span className={`w-6 h-2 rounded-full bg-gradient-to-r ${t.swatch}`} />
                  {active && <Check className="w-3.5 h-3.5 text-cyan-400" />}
                </div>
                <div className="text-xs font-semibold text-slate-100">{t.label}</div>
                <p className="text-[11px] text-slate-400 mt-0.5">{t.desc}</p>
              </button>
            );
          })}
        </div>
      </div>

      {/* System Power & Energy Profile */}
      <div className="p-5 rounded-2xl bg-slate-900/60 border border-slate-800 space-y-4">
        <div className="flex items-center justify-between border-b border-slate-800 pb-3">
          <div className="flex items-center gap-2.5">
            <BatteryCharging className="w-5 h-5 text-emerald-400" />
            <h3 className="text-sm sm:text-base font-semibold text-slate-100">
              Energy & Thermal Management
            </h3>
          </div>
          <div className="flex items-center gap-2 text-xs font-mono">
            <span className="text-emerald-400 font-bold">{powerTelemetry.batteryLevelPercent}% Battery</span>
            <span className="text-slate-600">|</span>
            <span className="text-rose-400 font-bold">{powerTelemetry.thermalStateCelsius}°C</span>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {(
            [
              {
                id: "ECO_STEALTH",
                title: "Eco Stealth",
                desc: "Limits background rendering and caps animation rates to maximize battery life.",
              },
              {
                id: "BALANCED",
                title: "Balanced",
                desc: "Dynamic 60 FPS scaling with intelligent thermal throttling. Recommended.",
              },
              {
                id: "PERFORMANCE",
                title: "Performance Turbo",
                desc: "Uncaps GPU canvas shaders and maximizes inference throughput.",
              },
            ] as const
          ).map((p) => (
            <button
              key={p.id}
              onClick={() => handleProfileChange(p.id)}
              className={`p-3.5 rounded-xl border text-left transition-all ${
                settings.powerProfile === p.id
                  ? "bg-cyan-500/10 border-cyan-400 text-slate-100"
                  : "bg-slate-900/40 border-slate-800 text-slate-400 hover:border-slate-700"
              }`}
            >
              <div className="flex items-center justify-between font-semibold text-xs mb-1">
                <span>{p.title}</span>
                {settings.powerProfile === p.id && <Check className="w-3.5 h-3.5 text-cyan-400" />}
              </div>
              <p className="text-[11px] text-slate-400">{p.desc}</p>
            </button>
          ))}
        </div>
      </div>

      {/* AI Model Preferences */}
      <div className="p-5 rounded-2xl bg-slate-900/60 border border-slate-800 space-y-4">
        <div className="flex items-center gap-2.5 border-b border-slate-800 pb-3">
          <Cpu className="w-5 h-5 text-purple-400" />
          <h3 className="text-sm sm:text-base font-semibold text-slate-100">
            AI Inference Pipeline
          </h3>
        </div>

        <div className="space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <div className="text-xs font-semibold text-slate-200">Preferred Provider</div>
              <p className="text-[11px] text-slate-400">
                Auto follows Groq → Gemini → local Ollama fallback chain.
              </p>
            </div>
            <select
              value={settings.provider}
              onChange={(e) => void persistPatch({ provider: e.target.value as SettingsProvider })}
              className="bg-slate-900 border border-slate-700 text-slate-200 text-xs rounded-xl px-3 py-2 focus:outline-none focus:border-cyan-400"
            >
              <option value="auto">Auto Priority (Groq → Gemini → Ollama)</option>
              <option value="groq_lpu">Groq LPU (Cloud)</option>
              <option value="gemini_flash">Google Gemini (Cloud)</option>
              <option value="ollama_local">Local Ollama (Offline)</option>
              <option value="openai">OpenAI (Optional)</option>
            </select>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-3 border-t border-slate-800">
            <div>
              <div className="text-xs font-semibold text-slate-200">Primary Reasoning Model</div>
              <p className="text-[11px] text-slate-400">
                Select default model preference persisted across reloads.
              </p>
            </div>
            <select
              value={settings.model}
              onChange={(e) => void persistPatch({ model: e.target.value })}
              className="bg-slate-900 border border-slate-700 text-slate-200 text-xs rounded-xl px-3 py-2 focus:outline-none focus:border-cyan-400"
            >
              <option value="llama-3.3-70b-versatile">Groq — llama-3.3-70b-versatile</option>
              <option value="gemini-helium">Gemini — gemini-helium (Active Free-Tier)</option>
              <option value="gemini-4-hydrogen">Gemini — gemini-4-hydrogen</option>
              <option value="gemini-3.5-flash-lite">Gemini — gemini-3.5-flash-lite</option>
              <option value="qwen3.5:2b">Ollama Local — qwen3.5:2b</option>
            </select>
          </div>

          <div className="flex items-center justify-between pt-3 border-t border-slate-800">
            <div>
              <div className="text-xs font-semibold text-slate-200">Streaming Token Output</div>
              <p className="text-[11px] text-slate-400">Render assistant responses word-by-word with low latency.</p>
            </div>
            <button
              onClick={() => void persistPatch({ streamingEnabled: !settings.streamingEnabled })}
              aria-label="Toggle streaming token output"
              className={`w-12 h-6 rounded-full transition-colors relative ${
                settings.streamingEnabled ? "bg-cyan-500" : "bg-slate-800"
              }`}
            >
              <div
                className={`w-4 h-4 rounded-full bg-white transition-transform absolute top-1 ${
                  settings.streamingEnabled ? "left-7" : "left-1"
                }`}
              />
            </button>
          </div>
        </div>
      </div>

      {/* Voice & Audio Cues */}
      <div className="p-5 rounded-2xl bg-slate-900/60 border border-slate-800 space-y-4">
        <div className="flex items-center justify-between pb-3 border-b border-slate-800">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-xl bg-slate-800 text-slate-300">
              {settings.voiceEnabled ? (
                <Mic className="w-5 h-5 text-cyan-400" />
              ) : (
                <MicOff className="w-5 h-5 text-slate-500" />
              )}
            </div>
            <div>
              <h3 className="text-sm font-semibold text-slate-100">Voice Commands</h3>
              <p className="text-xs text-slate-400">Enable voice capture overlay and speech dispatch.</p>
            </div>
          </div>
          <button
            onClick={() => void persistPatch({ voiceEnabled: !settings.voiceEnabled })}
            aria-label="Toggle voice commands"
            className={`w-12 h-6 rounded-full transition-colors relative ${
              settings.voiceEnabled ? "bg-cyan-500" : "bg-slate-800"
            }`}
          >
            <div
              className={`w-4 h-4 rounded-full bg-white transition-transform absolute top-1 ${
                settings.voiceEnabled ? "left-7" : "left-1"
              }`}
            />
          </button>
        </div>

        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-xl bg-slate-800 text-slate-300">
              {settings.soundEnabled ? (
                <Volume2 className="w-5 h-5 text-cyan-400" />
              ) : (
                <VolumeX className="w-5 h-5 text-slate-500" />
              )}
            </div>
            <div>
              <h3 className="text-sm font-semibold text-slate-100">Audio Feedback</h3>
              <p className="text-xs text-slate-400">Subtle acoustic tones on voice command capture and plan execution.</p>
            </div>
          </div>
          <button
            onClick={() => void persistPatch({ soundEnabled: !settings.soundEnabled })}
            aria-label="Toggle audio feedback"
            className={`w-12 h-6 rounded-full transition-colors relative ${
              settings.soundEnabled ? "bg-cyan-500" : "bg-slate-800"
            }`}
          >
            <div
              className={`w-4 h-4 rounded-full bg-white transition-transform absolute top-1 ${
                settings.soundEnabled ? "left-7" : "left-1"
              }`}
            />
          </button>
        </div>
      </div>

      {/* About Box */}
      <div className="p-5 rounded-2xl bg-slate-950 border border-slate-800 text-center space-y-2">
        <p className="text-xs font-medium text-slate-300">
          Empire OS — Version 4.8 PRO (Normal App & Blueprint Edition)
        </p>
        <p className="text-[11px] text-slate-500">
          Settings are saved server-side under /data/user_settings.json and mirrored to localStorage for fast boot.
        </p>
      </div>
    </div>
  );
};
