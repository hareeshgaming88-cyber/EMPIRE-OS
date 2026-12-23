import React from "react";
import { 
  Sparkles, 
  Home, 
  MessageSquare, 
  Hexagon, 
  LayoutGrid, 
  Settings, 
  Mic, 
  BatteryCharging, 
  Flame, 
  Layers, 
  Activity 
} from "lucide-react";
import { NormalTabKey } from "./NormalAppBottomNav";
import { PowerState } from "../power/system_power_monitor";
import { GuardianStatusBadge } from "./guardian/GuardianStatusBadge";

interface NormalAppHeaderProps {
  activeTab: NormalTabKey;
  onSelectTab: (tab: NormalTabKey) => void;
  onToggleBlueprintMode: () => void;
  onOpenVoice: () => void;
  powerTelemetry: PowerState;
  backendStatus: string;
  latencyMs: number;
}

export const NormalAppHeader: React.FC<NormalAppHeaderProps> = ({
  activeTab,
  onSelectTab,
  onToggleBlueprintMode,
  onOpenVoice,
  powerTelemetry,
  backendStatus,
  latencyMs,
}) => {
  const tabs: { key: NormalTabKey; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { key: "home", label: "Home", icon: Home },
    { key: "studio", label: "AI Studio", icon: Sparkles },
    { key: "chat", label: "AI Chat", icon: MessageSquare },
    { key: "brain", label: "Brain", icon: Hexagon },
    { key: "tools", label: "Tools", icon: LayoutGrid },
    { key: "settings", label: "Settings", icon: Settings },
  ];

  return (
    <header className="sticky top-2 z-40 mx-2 sm:mx-4 lg:mx-6 my-2 rounded-2xl vision-floating-glass px-3.5 sm:px-6 py-2.5">
      <div className="max-w-7xl mx-auto flex items-center justify-between gap-3">
        
        {/* Left: Brand Identity with Violet-Cyan Aura */}
        <div className="flex items-center gap-3">
          <button 
            onClick={() => onSelectTab("home")}
            className="flex items-center gap-2.5 group text-left focus:outline-none cursor-pointer"
          >
            <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-purple-600 via-violet-500 to-cyan-400 p-[1.5px] shadow-[0_0_20px_rgba(168,85,247,0.4)] transition-all group-hover:scale-105 group-hover:shadow-[0_0_28px_rgba(0,245,255,0.5)]">
              <div className="w-full h-full rounded-[10px] bg-slate-950 flex items-center justify-center">
                <Sparkles className="w-4 h-4 text-cyan-300" />
              </div>
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <span className="text-sm sm:text-base font-extrabold text-white tracking-tight font-hud">
                  EMPIRE OS
                </span>
                <span className="hidden sm:inline-block px-1.5 py-0.2 rounded text-[9px] font-mono font-bold bg-violet-950/80 text-violet-300 border border-violet-500/40">
                  VISION PRO
                </span>
              </div>
              <p className="text-[10px] font-mono text-slate-400 hidden sm:block">
                Autonomous Neural Operating System
              </p>
            </div>
          </button>
        </div>

        {/* Center: Desktop Navigation Bar with Liquid Segmented Control */}
        <nav className="hidden sm:flex items-center gap-1 bg-slate-950/60 p-1 rounded-xl border border-white/10 text-xs font-semibold backdrop-blur-md">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.key;
            return (
              <button
                key={tab.key}
                onClick={() => onSelectTab(tab.key)}
                className={`flex items-center gap-2 px-3.5 py-1.5 rounded-lg transition-all min-h-[34px] cursor-pointer ${
                  isActive
                    ? "liquid-btn-cyan text-slate-950 font-bold shadow-[0_0_15px_rgba(0,245,255,0.4)]"
                    : "text-slate-300 hover:text-white hover:bg-white/5"
                }`}
              >
                <Icon className={`w-3.5 h-3.5 ${isActive ? "text-slate-950 stroke-[2.4]" : "text-slate-400"}`} />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Right: Guardian Status, Voice, Telemetry & Mode Switch */}
        <div className="flex items-center gap-2">
          <GuardianStatusBadge />

          {/* Quick Voice Assistant Button */}
          <button
            onClick={onOpenVoice}
            className="liquid-btn-violet px-3 py-1.5 rounded-xl text-xs flex items-center gap-1.5 cursor-pointer touch-manipulation min-h-[34px]"
            title="Speak Voice Command"
          >
            <Mic className="w-3.5 h-3.5 text-white animate-pulse" />
            <span className="hidden md:inline font-bold">Voice</span>
          </button>

          {/* Clean Battery & Telemetry Capsule (Desktop) */}
          <div className="hidden lg:flex items-center gap-2 px-2.5 py-1 rounded-xl bg-slate-950/70 border border-white/10 text-[11px] font-mono text-slate-300">
            <span className="flex items-center gap-1 text-emerald-400 font-bold" title={`Battery: ${powerTelemetry.batteryLevelPercent}%`}>
              <BatteryCharging className="w-3.5 h-3.5 text-emerald-400" />
              <span>{powerTelemetry.batteryLevelPercent}%</span>
            </span>
            <span className="text-slate-700">|</span>
            <span className="flex items-center gap-1 text-cyan-300 font-bold" title="Backend Latency">
              <Activity className="w-3 h-3 text-cyan-400" />
              <span>{latencyMs}ms</span>
            </span>
          </div>

          {/* Switch to Master Blueprint Mode Button */}
          <button
            onClick={onToggleBlueprintMode}
            className="liquid-btn-glass px-2.5 sm:px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
            title="Switch to Master Blueprint HUD"
          >
            <Layers className="w-3.5 h-3.5 text-cyan-400" />
            <span className="hidden sm:inline">Blueprint HUD</span>
            <span className="sm:hidden text-[10px] font-mono">HUD</span>
          </button>
        </div>

      </div>
    </header>
  );
};
