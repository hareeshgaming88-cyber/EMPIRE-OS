// File: src/components/BlueprintSuiteLauncher.tsx
import React, { useState } from "react";
import { 
  Server, 
  Orbit, 
  Gamepad2, 
  Film, 
  Smartphone, 
  CheckSquare, 
  Boxes, 
  ArrowUpRight, 
  Sparkles, 
  Activity,
  Zap,
  Terminal,
  Play,
  BrainCircuit,
  MessageSquare,
  Bot,
  Wifi,
  Layers,
  ChevronRight,
  ShieldCheck,
  Cpu,
  Gauge
} from "lucide-react";

export interface BlueprintModuleItem {
  id: string;
  name: string;
  shortName: string;
  category: "Inference & AI" | "Telemetry & Avionics" | "Graphics & Physics" | "Multimodal Generative" | "Flutter Sandbox" | "Autonomous Multi-Agent" | "Spatial CAD & MCP" | "Event Bus & Ollama Routing" | "RF Spectrum & Cyber Defense" | "Knowledge Graph & Synaptic Memory";
  routeKey: string;
  icon: React.ElementType;
  description: string;
  status: "ONLINE" | "STANDBY" | "INTEGRATED";
  accentColor: string;
  tag: string;
  metric: string;
  metricLabel: string;
  featured?: boolean;
}

export const BLUEPRINT_MODULES: BlueprintModuleItem[] = [
  {
    id: "empire_v3",
    name: "Empire OS V3 // 4-Pillar AI Core",
    shortName: "Empire OS V3",
    category: "Inference & AI",
    routeKey: "empire_v3",
    icon: BrainCircuit,
    description: "New generation Empire OS with the 4 AI Agent pillars: Model (Claude/GPT-4), Tools (Read/Bash/Web), Memory (CLAUDE.md/system.db), and Loop (built-in/manual), with animated 3D rotating globe and interactive terminal.",
    status: "ONLINE",
    accentColor: "#00D9FF",
    tag: "Flutter + Web V3",
    metric: "4 Pillars",
    metricLabel: "AI AGENT CORE",
    featured: true,
  },
  {
    id: "hybrid_backend",
    name: "Hybrid Backend",
    shortName: "Groq Hybrid LPU",
    category: "Inference & AI",
    routeKey: "hybrid_backend",
    icon: Server,
    description: "Multi-tier inference pipeline routing Groq LPU 850 t/s, Gemini 3.8 Flash, and Local Offline Microkernel with automatic latency balancing.",
    status: "ONLINE",
    accentColor: "#00E5FF",
    tag: "Groq API + Local",
    metric: "850 t/s",
    metricLabel: "INFERENCE SPEED",
    featured: true,
  },
  {
    id: "orbital_dashboard",
    name: "Orbital Node Dashboard",
    shortName: "Orbital Flight HUD",
    category: "Telemetry & Avionics",
    routeKey: "hud",
    icon: Orbit,
    description: "Supersonic flight HUD, Mach 1.42 avionics telemetry reticles, shield harmonizers, and real-time 3D planetary neural matrix nodes.",
    status: "ONLINE",
    accentColor: "#7CFFB2",
    tag: "interface/ HUD",
    metric: "Mach 1.42",
    metricLabel: "AVIONICS VELOCITY",
    featured: true,
  },
  {
    id: "jarvis_core",
    name: "Jarvis Central Command Core",
    shortName: "Jarvis Core",
    category: "Event Bus & Ollama Routing",
    routeKey: "jarvis",
    icon: Bot,
    description: "Central command brain with Ollama Local AI workload router and Inter-Module Event Bus coordinating Game Engine, Figma, and App Builder.",
    status: "ONLINE",
    accentColor: "#A855F7",
    tag: "jarvis/ Hub",
    metric: "gRPC Bus",
    metricLabel: "EVENT SYNC ACTIVE",
    featured: true,
  },
  {
    id: "game_engine",
    name: "Animated Game & Canvas Engine",
    shortName: "Game Engine",
    category: "Graphics & Physics",
    routeKey: "game_engine",
    icon: Gamepad2,
    description: "60 FPS Cyberpunk canvas physics simulator, laser blasters, collision matrix, and mobile virtual touch sticks.",
    status: "ONLINE",
    accentColor: "#FF0055",
    tag: "game/ 60FPS",
    metric: "60.0 FPS",
    metricLabel: "PHYSICS TICK",
  },
  {
    id: "video_studio",
    name: "AI Video & Character Studio",
    shortName: "Video Studio",
    category: "Multimodal Generative",
    routeKey: "video_studio",
    icon: Film,
    description: "Cyberpunk character avatars, vocoder voice models, cinematic video director, and timeline motion scrubbers.",
    status: "ONLINE",
    accentColor: "#FBBF24",
    tag: "video-studio/",
    metric: "24 kHz",
    metricLabel: "VOCODER AUDIO",
  },
  {
    id: "mobile_simulator",
    name: "In-OS App Builder & Mobile Sim",
    shortName: "Mobile Sim",
    category: "Flutter Sandbox",
    routeKey: "mobile_simulator",
    icon: Smartphone,
    description: "Run and test Empire OS Flutter apps inside an interactive smartphone bezel with instant hot-reload and sandbox permissions.",
    status: "ONLINE",
    accentColor: "#00E5FF",
    tag: "Flutter Bezel",
    metric: "v3.22 API",
    metricLabel: "RUNTIME ENGINE",
  },
  {
    id: "project_agent",
    name: "Project AI & Task Management Agent",
    shortName: "Task Agent",
    category: "Autonomous Multi-Agent",
    routeKey: "project_agent",
    icon: CheckSquare,
    description: "Autonomous sprint orchestrator dispatching Coder, Security, Researcher, and Architect sentinels across active epics.",
    status: "ONLINE",
    accentColor: "#7CFFB2",
    tag: "Multi-Agent",
    metric: "5 Sentinels",
    metricLabel: "ACTIVE WORKFORCE",
  },
  {
    id: "arch_studio_3d",
    name: "3D Architectural & Interior/Exterior Studio",
    shortName: "3D Studio",
    category: "Spatial CAD & MCP",
    routeKey: "arch_studio_3d",
    icon: Boxes,
    description: "Model Context Protocol (MCP) powered 3D holographic wireframes, room spatial layouts, and exterior structural grids.",
    status: "ONLINE",
    accentColor: "#FF0055",
    tag: "MCP Integrated",
    metric: "MCP CAD v1",
    metricLabel: "SPATIAL PROTOCOL",
  },
  {
    id: "netsec_auditor",
    name: "Network Security & Wi-Fi Auditing Suite",
    shortName: "Wi-Fi NetSec",
    category: "RF Spectrum & Cyber Defense",
    routeKey: "netsec",
    icon: Wifi,
    description: "wlan0 hardware bridge, passive beacon sniffer, 4-way handshake monitor, and Dual-Engine AI cyber threat evaluation.",
    status: "ONLINE",
    accentColor: "#00E5FF",
    tag: "industry/netsec",
    metric: "wlan0 Live",
    metricLabel: "RF INTERFACE",
  },
  {
    id: "second_brain",
    name: "Quantix Second Brain & Knowledge Graph",
    shortName: "Second Brain",
    category: "Knowledge Graph & Synaptic Memory",
    routeKey: "second_brain",
    icon: BrainCircuit,
    description: "Multi-cluster synaptic node canvas, holographic knowledge graph with interactive node inspection, and offline persistence.",
    status: "ONLINE",
    accentColor: "#00E5FF",
    tag: "interface/ Graph",
    metric: "32 Nodes",
    metricLabel: "SYNAPSE CLUSTER",
  },
];

interface BlueprintSuiteLauncherProps {
  onSelectModule: (routeKey: string) => void;
  activeModuleKey?: string;
}

export const BlueprintSuiteLauncher: React.FC<BlueprintSuiteLauncherProps> = ({
  onSelectModule,
  activeModuleKey,
}) => {
  const [selectedCategory, setSelectedCategory] = useState<string>("ALL");

  const categories = [
    { id: "ALL", label: "ALL MODULES (9)" },
    { id: "CORE", label: "CORE & TELEMETRY" },
    { id: "AI", label: "AI & INFERENCE" },
    { id: "CREATIVE", label: "CREATIVE & 3D" },
    { id: "SECURITY", label: "SECURITY & SIM" },
  ];

  const filteredModules = BLUEPRINT_MODULES.filter((mod) => {
    if (selectedCategory === "ALL") return true;
    if (selectedCategory === "CORE") return mod.id === "orbital_dashboard" || mod.id === "jarvis_core";
    if (selectedCategory === "AI") return mod.id === "hybrid_backend" || mod.id === "project_agent";
    if (selectedCategory === "CREATIVE") return mod.id === "game_engine" || mod.id === "video_studio" || mod.id === "arch_studio_3d";
    if (selectedCategory === "SECURITY") return mod.id === "netsec_auditor" || mod.id === "mobile_simulator";
    return true;
  });

  return (
    <section id="master-blueprint-bento" className="space-y-4">
      {/* Bento Header & Stats Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-1">
        <div>
          <div className="flex items-center gap-2">
            <div className="w-2.5 h-2.5 rounded-full bg-cyan-400 animate-ping" />
            <h2 className="text-base sm:text-lg font-bold font-hud tracking-wider text-slate-100 flex items-center gap-2">
              <span>MASTER BLUEPRINT BENTO GRID</span>
              <span className="px-2 py-0.5 rounded text-[10px] font-mono bg-cyan-950 text-cyan-300 border border-cyan-500/40 font-extrabold">
                9 / 9 ACTIVE
              </span>
            </h2>
          </div>
          <p className="text-xs font-mono text-slate-400 mt-1">
            Core operating modules of Empire OS. Launch any subsystem instantly into the active viewport.
          </p>
        </div>

        {/* Global System Telemetry Pill */}
        <div className="flex items-center gap-2 self-start sm:self-auto bg-slate-900/90 border border-slate-800 px-3 py-1.5 rounded-xl font-mono text-xs">
          <Activity className="w-3.5 h-3.5 text-emerald-400 animate-pulse" />
          <span className="text-slate-400">BUS STATUS:</span>
          <span className="text-emerald-400 font-bold">100% NOMINAL</span>
          <span className="text-slate-600">|</span>
          <span className="text-cyan-400 font-bold">0ms DROPS</span>
        </div>
      </div>

      {/* Filter Tabs - Mobile Friendly */}
      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-1">
        {categories.map((cat) => (
          <button
            key={cat.id}
            onClick={() => setSelectedCategory(cat.id)}
            className={`px-3 py-1.5 rounded-lg text-xs font-hud font-bold whitespace-nowrap transition-all touch-manipulation min-h-[36px] ${
              selectedCategory === cat.id
                ? "bg-cyan-500 text-slate-950 shadow-[0_0_12px_rgba(0,229,255,0.35)]"
                : "bg-slate-900/80 text-slate-400 hover:text-slate-200 border border-slate-800 hover:border-slate-700"
            }`}
          >
            {cat.label}
          </button>
        ))}
      </div>

      {/* Master Blueprint Bento Grid Layout */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-3 gap-3.5 sm:gap-4">
        {filteredModules.map((mod) => {
          const isCurrent = activeModuleKey === mod.routeKey;
          const IconComp = mod.icon;
          const isFeatured = mod.featured && selectedCategory === "ALL";

          return (
            <div
              key={mod.id}
              onClick={() => onSelectModule(mod.routeKey)}
              className={`group relative rounded-2xl border transition-all duration-200 flex flex-col justify-between overflow-hidden cursor-pointer p-4 sm:p-5 ${
                isFeatured ? "sm:col-span-2 lg:col-span-1 xl:col-span-1" : ""
              } ${
                isCurrent
                  ? "bg-gradient-to-br from-cyan-950/80 via-slate-950 to-slate-950 border-cyan-400 shadow-[0_0_30px_rgba(0,229,255,0.25)]"
                  : "bg-slate-900/70 hover:bg-slate-900/90 border-slate-800/90 hover:border-cyan-500/50 hover:shadow-[0_0_20px_rgba(0,229,255,0.12)]"
              }`}
            >
              {/* Subtle Cyber Corner Accents */}
              <div 
                className="absolute top-0 right-0 w-16 h-16 pointer-events-none opacity-20 group-hover:opacity-40 transition-opacity"
                style={{
                  background: `radial-gradient(circle at top right, ${mod.accentColor}, transparent 70%)`,
                }}
              />

              <div className="space-y-3">
                {/* Top Row: Icon, Status, Category Tag */}
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-3">
                    <div
                      className="w-10 h-10 sm:w-11 sm:h-11 rounded-xl flex items-center justify-center border transition-all duration-200 group-hover:scale-105 shadow-inner shrink-0"
                      style={{ 
                        backgroundColor: `${mod.accentColor}18`, 
                        borderColor: `${mod.accentColor}60`, 
                        color: mod.accentColor 
                      }}
                    >
                      <IconComp className="w-5 h-5" />
                    </div>

                    <div>
                      <span className="text-[10px] font-mono uppercase tracking-wider text-slate-400 block">
                        {mod.category}
                      </span>
                      <h3 className="text-sm sm:text-base font-hud font-bold text-slate-100 group-hover:text-cyan-300 transition-colors leading-tight">
                        {mod.name}
                      </h3>
                    </div>
                  </div>

                  <span
                    className="px-2 py-0.5 rounded-md text-[9px] font-mono font-bold uppercase border shrink-0 tracking-wider"
                    style={{ 
                      backgroundColor: "#07090E", 
                      borderColor: `${mod.accentColor}40`, 
                      color: mod.accentColor 
                    }}
                  >
                    {mod.tag}
                  </span>
                </div>

                {/* Description */}
                <p className="text-xs font-mono text-slate-400 leading-relaxed line-clamp-2 sm:line-clamp-3">
                  {mod.description}
                </p>

                {/* Live Metric Chip */}
                <div className="flex items-center justify-between bg-slate-950/70 border border-slate-800/80 rounded-xl px-3 py-1.5 text-xs font-mono">
                  <span className="text-slate-400 text-[11px] flex items-center gap-1.5">
                    <Gauge className="w-3.5 h-3.5 text-slate-500" />
                    <span>{mod.metricLabel}</span>
                  </span>
                  <span 
                    className="font-bold text-[11px] tracking-wide"
                    style={{ color: mod.accentColor }}
                  >
                    {mod.metric}
                  </span>
                </div>
              </div>

              {/* Bottom Action Footer */}
              <div className="pt-3.5 mt-3.5 border-t border-slate-800/70 flex items-center justify-between">
                {/* Live Status indicator */}
                <div className="flex items-center gap-1.5 text-[11px] font-mono text-emerald-400 font-bold">
                  <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                  <span>{mod.status}</span>
                </div>

                {/* Interactive LAUNCH Button */}
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onSelectModule(mod.routeKey);
                  }}
                  className={`px-3.5 py-1.5 rounded-xl text-xs font-hud font-extrabold flex items-center gap-1.5 transition-all shadow-sm active:scale-95 touch-manipulation min-h-[36px] ${
                    isCurrent
                      ? "bg-cyan-400 text-slate-950 shadow-[0_0_15px_rgba(0,229,255,0.4)]"
                      : "bg-slate-800 hover:bg-cyan-500 text-slate-200 hover:text-slate-950 border border-slate-700 hover:border-cyan-400"
                  }`}
                >
                  <span>LAUNCH</span>
                  <ArrowUpRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform" />
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
};

