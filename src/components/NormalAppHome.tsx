import React, { useState } from "react";
import { 
  Sparkles, 
  Search, 
  ArrowRight, 
  BrainCircuit, 
  Hexagon, 
  ShieldCheck, 
  Boxes, 
  Gamepad2, 
  Wifi, 
  CheckSquare, 
  BatteryCharging, 
  Flame, 
  Cpu, 
  Layers, 
  Mic,
  Zap,
  Activity,
  Bot
} from "lucide-react";
import { NormalTabKey } from "./NormalAppBottomNav";
import { EmpireTabKey } from "../App";
import { PowerState } from "../power/system_power_monitor";
import { MainAiParticleFace, AiFaceState } from "./MainAiParticleFace";

interface NormalAppHomeProps {
  onNavigateTab: (tab: NormalTabKey) => void;
  onLaunchTool: (toolKey: EmpireTabKey) => void;
  onQuickPrompt: (prompt: string) => void;
  onOpenVoice: () => void;
  onToggleBlueprintMode: () => void;
  powerTelemetry: PowerState;
  backendHealth: {
    status: string;
    latency_ms: number;
    primary_model: string;
    active_agents: number;
  };
  workMode?: AiFaceState;
}

export const NormalAppHome: React.FC<NormalAppHomeProps> = ({
  onNavigateTab,
  onLaunchTool,
  onQuickPrompt,
  onOpenVoice,
  onToggleBlueprintMode,
  powerTelemetry,
  backendHealth,
  workMode = "listening",
}) => {
  const [searchInput, setSearchInput] = useState("");
  const [currentFaceMode, setCurrentFaceMode] = useState<AiFaceState>(workMode);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchInput.trim()) return;
    onQuickPrompt(searchInput.trim());
  };

  const getGreeting = () => {
    const hour = new Date().getHours();
    if (hour < 12) return "Good morning";
    if (hour < 18) return "Good afternoon";
    return "Good evening";
  };

  const quickPrompts = [
    { label: "Launch Empire OS V3 (4 Pillars)", action: () => onLaunchTool("empire_v3") },
    { label: "Summarize knowledge graph", action: () => onNavigateTab("brain") },
    { label: "Scan Wi-Fi & network safety", action: () => onLaunchTool("netsec") },
    { label: "Launch 3D CAD Studio", action: () => onLaunchTool("arch_studio_3d") },
  ];

  const primaryCards = [
    {
      title: "Empire OS V3",
      tag: "4 AI Pillars",
      description: "Interactive AI Agent architecture with Model, Tools, Memory, Loop, animated 3D globe, and terminal.",
      icon: BrainCircuit,
      color: "text-cyan-400 bg-cyan-500/10 border-cyan-500/30",
      action: () => onLaunchTool("empire_v3"),
    },
    {
      title: "AI Assistant",
      tag: "Conversational",
      description: "Chat with multi-model intelligence powered by Gemini 3.8 and Groq LPU with voice input.",
      icon: Bot,
      color: "text-cyan-400 bg-cyan-500/10 border-cyan-500/30",
      action: () => onNavigateTab("chat"),
    },
    {
      title: "Second Brain",
      tag: "Knowledge Graph",
      description: "Explore your interconnected thoughts, memory vectors, and research clusters in interactive 2D/3D.",
      icon: Hexagon,
      color: "text-purple-400 bg-purple-500/10 border-purple-500/30",
      action: () => onNavigateTab("brain"),
    },
    {
      title: "Task & Project Agent",
      tag: "Autonomous",
      description: "Decompose complex workflows into automated plan steps with operator approval verification.",
      icon: CheckSquare,
      color: "text-emerald-400 bg-emerald-500/10 border-emerald-500/30",
      action: () => onLaunchTool("project_agent"),
    },
    {
      title: "Wi-Fi & NetSec Auditor",
      tag: "Security",
      description: "Passive beacon sniffing, wlan0 packet inspection, and real-time vulnerability scanning.",
      icon: Wifi,
      color: "text-blue-400 bg-blue-500/10 border-blue-500/30",
      action: () => onLaunchTool("netsec"),
    },
    {
      title: "3D Spatial CAD Studio",
      tag: "Creative",
      description: "Interactive 3D architectural modeling, room presets, wireframe shaders, and MCP exports.",
      icon: Boxes,
      color: "text-indigo-400 bg-indigo-500/10 border-indigo-500/30",
      action: () => onLaunchTool("arch_studio_3d"),
    },
    {
      title: "Physics & Video Sandbox",
      tag: "Entertainment",
      description: "High-speed 60 FPS particle physics canvas and AI video character animation suite.",
      icon: Gamepad2,
      color: "text-rose-400 bg-rose-500/10 border-rose-500/30",
      action: () => onLaunchTool("game_engine"),
    },
  ];

  return (
    <div className="space-y-6 sm:space-y-8 animate-in fade-in duration-200">
      
      {/* ================= MAIN AI INTERFACE CORE: THREE STATES, 12,000 PARTICLES ================= */}
      <section className="relative">
        <MainAiParticleFace
          initialState="listening"
          workMode={workMode}
          autoSyncWorkMode={true}
          onStateChange={(st) => setCurrentFaceMode(st)}
          height={390}
          onOpenVoice={onOpenVoice}
          onQuickPrompt={onQuickPrompt}
        />
      </section>

      {/* Hero Welcome & Vision Pro Natural Language Prompt Bar */}
      <section className="vision-floating-glass rounded-3xl p-6 sm:p-8 relative overflow-hidden">
        {/* Dynamic ambient lighting behind hero */}
        <div className="ambient-light-violet -top-24 -right-24" />
        <div className="ambient-light-cyan -bottom-24 -left-24" />
        
        <div className="max-w-3xl space-y-5 sm:space-y-6 relative z-10">
          <div className="space-y-2">
            <div className="flex items-center gap-2.5 text-xs font-semibold text-cyan-300">
              <span className="w-2.5 h-2.5 rounded-full bg-cyan-400 shadow-[0_0_10px_#00F5FF] animate-pulse" />
              <span className="font-hud tracking-wider text-transparent bg-clip-text bg-gradient-to-r from-violet-300 via-cyan-300 to-white">
                ALL SYSTEMS NOMINAL // VISION CORE ACTIVE
              </span>
              <span className="text-purple-400/60">•</span>
              <span className="text-purple-300 font-mono-tech">{backendHealth.primary_model}</span>
            </div>
            <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight text-white font-hud">
              {getGreeting()}, <span className="text-transparent bg-clip-text bg-gradient-to-r from-violet-400 via-purple-300 to-cyan-300">Operator.</span>
            </h1>
            <p className="text-sm sm:text-base text-slate-300 leading-relaxed max-w-2xl">
              What would you like to accomplish today? Query multi-agent intelligence, visualize knowledge graphs, or execute autonomous missions.
            </p>
          </div>

          {/* Liquid Glossy Prompt Input Bar */}
          <form onSubmit={handleSearchSubmit} className="relative flex items-center">
            <div className="relative flex-1 group">
              <Search className="w-5 h-5 absolute left-4 top-1/2 -translate-y-1/2 text-purple-400/80 group-focus-within:text-cyan-300 transition-colors" />
              <input
                type="text"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Ask Empire AI anything or command autonomous agents..."
                className="w-full bg-[#080718]/80 backdrop-blur-2xl border border-white/15 focus:border-cyan-400 rounded-2xl pl-12 pr-32 py-4 sm:py-4.5 text-sm sm:text-base text-slate-100 placeholder-slate-400 focus:outline-none shadow-[inset_0_2px_4px_rgba(0,0,0,0.6),0_0_25px_rgba(168,85,247,0.15)] transition-all"
              />
            </div>
            
            {/* Action buttons inside bar */}
            <div className="absolute right-2 top-1/2 -translate-y-1/2 flex items-center gap-2">
              <button
                type="button"
                onClick={onOpenVoice}
                className="p-2.5 rounded-xl text-purple-300 hover:text-cyan-300 hover:bg-white/10 transition-all touch-manipulation active:scale-95"
                title="Speak voice command"
              >
                <Mic className="w-4 h-4 text-cyan-300 drop-shadow-[0_0_8px_#00F5FF]" />
              </button>
              <button
                type="submit"
                className="liquid-btn-cyan px-4 py-2.5 rounded-xl font-bold text-xs sm:text-sm flex items-center gap-1.5 touch-manipulation cursor-pointer"
              >
                <span>Ask</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </form>

          {/* Quick Prompt Suggestions with Vision Pro Glass Badges */}
          <div className="flex flex-wrap items-center gap-2 pt-1">
            <span className="text-xs text-purple-300/80 font-medium font-tech-label uppercase tracking-wider">Quick Actions:</span>
            {quickPrompts.map((p, idx) => (
              <button
                key={idx}
                onClick={p.action}
                className="text-xs px-3 py-1.5 rounded-xl bg-white/[0.05] hover:bg-white/[0.12] border border-white/15 hover:border-cyan-400/50 text-slate-300 hover:text-cyan-200 transition-all touch-manipulation active:scale-95 shadow-[0_4px_12px_rgba(0,0,0,0.3)]"
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Vision Pro Telemetry & Avionics Strip */}
      <section className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4">
        <div className="vision-card p-4 flex flex-col justify-between">
          <div className="flex items-center justify-between text-slate-400 mb-2">
            <span className="text-xs font-semibold text-purple-300 font-tech-label tracking-wider uppercase">System Power</span>
            <BatteryCharging className="w-4 h-4 text-emerald-400 drop-shadow-[0_0_8px_#34D399]" />
          </div>
          <div>
            <div className="text-xl sm:text-2xl font-extrabold text-white font-hud tracking-tight">
              {powerTelemetry.batteryLevelPercent}%
            </div>
            <div className="text-[11px] text-cyan-300/90 font-mono-tech mt-0.5">
              {powerTelemetry.isCharging ? "Fast Charging" : "Battery Mode"}
            </div>
          </div>
        </div>

        <div className="vision-card p-4 flex flex-col justify-between">
          <div className="flex items-center justify-between text-slate-400 mb-2">
            <span className="text-xs font-semibold text-purple-300 font-tech-label tracking-wider uppercase">Thermal State</span>
            <Flame className="w-4 h-4 text-rose-400 drop-shadow-[0_0_8px_#FB7185]" />
          </div>
          <div>
            <div className="text-xl sm:text-2xl font-extrabold text-white font-hud tracking-tight">
              {powerTelemetry.thermalStateCelsius}°C
            </div>
            <div className="text-[11px] text-emerald-300 font-mono-tech mt-0.5">
              Cryo-Vapor Nominal
            </div>
          </div>
        </div>

        <div className="vision-card p-4 flex flex-col justify-between">
          <div className="flex items-center justify-between text-slate-400 mb-2">
            <span className="text-xs font-semibold text-purple-300 font-tech-label tracking-wider uppercase">Network Latency</span>
            <Activity className="w-4 h-4 text-cyan-300 drop-shadow-[0_0_8px_#00F5FF]" />
          </div>
          <div>
            <div className="text-xl sm:text-2xl font-extrabold text-white font-hud tracking-tight">
              {backendHealth.latency_ms} ms
            </div>
            <div className="text-[11px] text-cyan-300 font-mono-tech mt-0.5">
              Groq LPU 850 t/s
            </div>
          </div>
        </div>

        <div className="vision-card p-4 flex flex-col justify-between">
          <div className="flex items-center justify-between text-slate-400 mb-2">
            <span className="text-xs font-semibold text-purple-300 font-tech-label tracking-wider uppercase">Active Agents</span>
            <Cpu className="w-4 h-4 text-violet-400 drop-shadow-[0_0_8px_#C084FC]" />
          </div>
          <div>
            <div className="text-xl sm:text-2xl font-extrabold text-white font-hud tracking-tight">
              {backendHealth.active_agents} Sentinels
            </div>
            <div className="text-[11px] text-violet-300 font-mono-tech mt-0.5">
              Quantix Brain V3
            </div>
          </div>
        </div>
      </section>

      {/* Feature Cards Grid (Vision Pro Glass Cards with Liquid Glow Accents) */}
      <section className="space-y-4">
        <div className="flex items-center justify-between px-1">
          <div>
            <h2 className="text-lg sm:text-xl font-extrabold text-white font-hud tracking-wide">
              Core Modules & Workspaces
            </h2>
            <p className="text-xs text-purple-300/80">
              Direct access to multi-agent autonomy, knowledge mapping, and spatial CAD tools.
            </p>
          </div>
          <button
            onClick={() => onNavigateTab("tools")}
            className="text-xs font-bold text-cyan-300 hover:text-cyan-200 flex items-center gap-1.5 transition-colors group cursor-pointer"
          >
            <span>View all apps</span>
            <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
          {primaryCards.map((card, i) => {
            const Icon = card.icon;
            return (
              <button
                key={i}
                onClick={card.action}
                className="vision-card group text-left p-5 sm:p-6 transition-all duration-300 flex flex-col justify-between space-y-4 hover:shadow-[0_25px_50px_rgba(0,0,0,0.7),0_0_35px_rgba(168,85,247,0.25)] focus:outline-none cursor-pointer"
              >
                <div className="flex items-start justify-between w-full">
                  <div className="p-3 rounded-2xl bg-gradient-to-br from-violet-500/20 via-purple-500/10 to-cyan-500/20 border border-white/20 shadow-[0_0_20px_rgba(168,85,247,0.2)] group-hover:border-cyan-400/50 group-hover:scale-105 transition-all">
                    <Icon className="w-5 h-5 text-cyan-300 group-hover:text-cyan-200 drop-shadow-[0_0_8px_#00F5FF]" />
                  </div>
                  <span className="text-[11px] font-bold font-tech-label px-2.5 py-0.5 rounded-full bg-white/[0.08] border border-white/15 text-purple-200 tracking-wider uppercase">
                    {card.tag}
                  </span>
                </div>

                <div className="space-y-1.5 flex-1">
                  <h3 className="text-base font-bold text-white group-hover:text-cyan-300 transition-colors flex items-center justify-between font-hud">
                    <span>{card.title}</span>
                    <ArrowRight className="w-4 h-4 text-purple-400 group-hover:text-cyan-300 group-hover:translate-x-1 transition-all" />
                  </h3>
                  <p className="text-xs text-slate-300 leading-relaxed">
                    {card.description}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Master Blueprint Switch Banner with Liquid Button */}
      <section className="vision-glass rounded-2xl p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-t border-white/30">
        <div className="flex items-center gap-3.5">
          <div className="p-3 rounded-2xl bg-gradient-to-br from-violet-500/20 to-cyan-500/20 border border-white/20 text-cyan-300 shadow-[0_0_15px_rgba(0,245,255,0.3)]">
            <Layers className="w-5 h-5" />
          </div>
          <div>
            <h4 className="text-sm font-bold text-white font-hud tracking-wide">
              Need advanced flight HUD telemetry and orbital controls?
            </h4>
            <p className="text-xs text-purple-300/80">
              Switch anytime to the Master Blueprint HUD to view supersonic vector meters, 3D holographic neural matrix, and gRPC event streams.
            </p>
          </div>
        </div>

        <button
          onClick={onToggleBlueprintMode}
          className="liquid-btn-violet shrink-0 px-5 py-2.5 rounded-xl text-xs font-bold font-hud uppercase tracking-wider flex items-center justify-center gap-2 cursor-pointer"
        >
          <span>Open Master Blueprint HUD</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </section>

    </div>
  );
};
