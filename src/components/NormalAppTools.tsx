import React, { useState } from "react";
import { 
  Boxes, 
  Gamepad2, 
  Film, 
  Smartphone, 
  CheckSquare, 
  Server, 
  Wifi, 
  ShieldAlert, 
  Radio, 
  Layers, 
  FileCheck, 
  FolderTree, 
  Search, 
  ArrowLeft, 
  Sparkles, 
  BrainCircuit, 
  Bot,
  Activity,
  ExternalLink
} from "lucide-react";
import { EmpireTabKey } from "../App";

export interface ToolItem {
  id: EmpireTabKey;
  name: string;
  category: "Creative" | "Productivity" | "Security" | "System";
  description: string;
  icon: React.ComponentType<{ className?: string }>;
  badge: string;
}

export const ALL_TOOLS: ToolItem[] = [
  {
    id: "empire_v3",
    name: "Empire OS V3 (4 AI Pillars)",
    category: "System",
    description: "Quantix Brain V3 with the 4 AI Agent pillars: Model (Claude/GPT-4), Tools (Read/Bash/Web), Memory (CLAUDE.md/system.db), and Loop (built-in/manual).",
    icon: BrainCircuit,
    badge: "Quantix Core",
  },
  {
    id: "ai_face",
    name: "Main AI Interface Face",
    category: "Creative",
    description: "Four states (Face, Listening, Thinking, Searching) with 12,000 real-time reactive 3D particles.",
    icon: Sparkles,
    badge: "12,000 Particles",
  },
  {
    id: "arch_studio_3d",
    name: "3D Spatial CAD Studio",
    category: "Creative",
    description: "Holographic wireframe CAD editor with spatial architecture presets, room generation, and MCP tooling.",
    icon: Boxes,
    badge: "3D WebGL",
  },
  {
    id: "dock_demo",
    name: "macOS Dock Simulator",
    category: "Creative",
    description: "Authentic physics-driven macOS dock with smooth spring magnification, live status dots, and Unsplash avatars.",
    icon: Sparkles,
    badge: "macOS UI",
  },
  {
    id: "hero_designali",
    name: "Hero Designali Playground",
    category: "Creative",
    description: "Interactive dynamic particle trail canvas with typewriter effect, animated shine borders, and creative callouts.",
    icon: Sparkles,
    badge: "Design Canvas",
  },
  {
    id: "game_engine",
    name: "60 FPS Game Engine",
    category: "Creative",
    description: "Real-time HTML5 2D canvas physics simulator with particle effects, obstacle routing, and interactive controls.",
    icon: Gamepad2,
    badge: "Physics 60 FPS",
  },
  {
    id: "video_studio",
    name: "AI Video & Character Studio",
    category: "Creative",
    description: "Multi-character animated storyboard generator with synthetic speech timeline and video presets.",
    icon: Film,
    badge: "Animation",
  },
  {
    id: "mobile_simulator",
    name: "Mobile App Simulator",
    category: "Productivity",
    description: "Virtual smartphone simulator with interactive touch testing, mobile OS skin, and responsive viewport.",
    icon: Smartphone,
    badge: "Emulator",
  },
  {
    id: "project_agent",
    name: "Autonomous Task Agent",
    category: "Productivity",
    description: "Hierarchical project management agent that decomposes goals into step-by-step verified action milestones.",
    icon: CheckSquare,
    badge: "Autonomous",
  },
  {
    id: "hybrid_backend",
    name: "Hybrid Backend Console",
    category: "Productivity",
    description: "High-speed Groq LPU inference pipeline with automatic local Ollama failover and latency tracking.",
    icon: Server,
    badge: "850 tok/s",
  },
  {
    id: "netsec",
    name: "Wi-Fi & NetSec Auditor",
    category: "Security",
    description: "Passive RF beacon sniffer, wlan0 packet capture inspector, and dual-engine vulnerability auditor.",
    icon: Wifi,
    badge: "Audit / NetSec",
  },
  {
    id: "security",
    name: "Security Sandbox Inspector",
    category: "Security",
    description: "Permission policies, risk scoring heuristics, and execution isolation verification for AI tools.",
    icon: ShieldAlert,
    badge: "Zero-Trust",
  },
  {
    id: "diagnostics",
    name: "System Diagnostics & Observability",
    category: "System",
    description: "Real-time health telemetry across the gRPC EventBus, Gemini API connection, local model daemon, and TPM enclave.",
    icon: Activity,
    badge: "Health Telemetry",
  },
  {
    id: "eventbus",
    name: "gRPC Event Bus Sentinel",
    category: "System",
    description: "Real-time pub/sub event distribution channel synchronizing state across background services.",
    icon: Radio,
    badge: "Realtime",
  },
  {
    id: "archmap",
    name: "7-Layer Architecture Blueprint",
    category: "System",
    description: "Visual schematic of the 7 architectural tiers powering Empire OS from kernel to UI.",
    icon: Layers,
    badge: "System Schema",
  },
  {
    id: "tests",
    name: "Prompt Regression CI",
    category: "System",
    description: "Automated regression testing suite benchmarking safety, precision, and LLM output consistency.",
    icon: FileCheck,
    badge: "CI / QA",
  },
  {
    id: "bundle",
    name: "Handoff Bundle Browser",
    category: "System",
    description: "Production packaging inspector, export manifest generator, and deployment bundle verifier.",
    icon: FolderTree,
    badge: "Export",
  },
];

interface NormalAppToolsProps {
  activeToolKey: EmpireTabKey | null;
  onSelectTool: (toolKey: EmpireTabKey | null) => void;
  renderedToolContent?: React.ReactNode;
}

export const NormalAppTools: React.FC<NormalAppToolsProps> = ({
  activeToolKey,
  onSelectTool,
  renderedToolContent,
}) => {
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<string>("All");

  const categories = ["All", "Creative", "Productivity", "Security", "System"];

  const filteredTools = ALL_TOOLS.filter((tool) => {
    const matchesCategory = selectedCategory === "All" || tool.category === selectedCategory;
    const matchesSearch = 
      tool.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      tool.description.toLowerCase().includes(searchQuery.toLowerCase()) ||
      tool.badge.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesCategory && matchesSearch;
  });

  // If a tool is currently open inside the Tools view, render it with a clean back header
  if (activeToolKey) {
    const activeTool = ALL_TOOLS.find((t) => t.id === activeToolKey);
    return (
      <div className="space-y-4 animate-in fade-in duration-200">
        {/* Navigation Breadcrumb Bar */}
        <div className="flex items-center justify-between p-3 rounded-2xl bg-slate-900/80 border border-slate-800">
          <button
            onClick={() => onSelectTool(null)}
            className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold transition-all touch-manipulation"
          >
            <ArrowLeft className="w-4 h-4 text-cyan-400" />
            <span>Back to All Apps</span>
          </button>

          {activeTool && (
            <div className="flex items-center gap-2 text-xs">
              <span className="text-slate-400 font-medium hidden sm:inline">Workspace:</span>
              <span className="font-bold text-slate-100">{activeTool.name}</span>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-mono bg-cyan-950 text-cyan-300 border border-cyan-500/30">
                {activeTool.badge}
              </span>
            </div>
          )}
        </div>

        {/* The active tool's rendered content */}
        <div className="w-full">
          {renderedToolContent}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-in fade-in duration-200">
      
      {/* Header & Search */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-white tracking-tight">
            Apps & Specialized Tools
          </h1>
          <p className="text-xs sm:text-sm text-slate-400">
            Launch creative studios, productivity engines, security diagnostics, and system utilities.
          </p>
        </div>

        {/* Search input */}
        <div className="relative w-full sm:w-64">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search tools..."
            className="w-full bg-slate-900 border border-slate-800 rounded-xl pl-9 pr-3 py-2 text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:border-cyan-400"
          />
        </div>
      </div>

      {/* Category Filter Pills */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
        {categories.map((cat) => (
          <button
            key={cat}
            onClick={() => setSelectedCategory(cat)}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-medium whitespace-nowrap transition-all touch-manipulation ${
              selectedCategory === cat
                ? "bg-cyan-500 text-slate-950 font-bold shadow-[0_0_12px_rgba(0,229,255,0.25)]"
                : "bg-slate-900/80 hover:bg-slate-800 text-slate-300 border border-slate-800"
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      {/* Tools Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {filteredTools.map((tool) => {
          const Icon = tool.icon;
          return (
            <div
              key={tool.id}
              className="p-5 rounded-2xl bg-slate-900/50 hover:bg-slate-900/90 border border-slate-800/90 hover:border-slate-700 transition-all flex flex-col justify-between space-y-4 group"
            >
              <div className="flex items-start justify-between w-full">
                <div className="p-2.5 rounded-xl bg-slate-800/80 border border-slate-700 text-cyan-400 group-hover:text-cyan-300 group-hover:scale-105 transition-all">
                  <Icon className="w-5 h-5" />
                </div>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-slate-800 text-slate-300 border border-slate-700/60">
                  {tool.badge}
                </span>
              </div>

              <div className="space-y-1.5 flex-1">
                <h3 className="text-sm sm:text-base font-semibold text-slate-100 group-hover:text-cyan-300 transition-colors">
                  {tool.name}
                </h3>
                <p className="text-xs text-slate-400 leading-relaxed">
                  {tool.description}
                </p>
              </div>

              <button
                onClick={() => onSelectTool(tool.id)}
                className="w-full py-2 px-3 rounded-xl bg-slate-800 hover:bg-cyan-500 text-slate-200 hover:text-slate-950 text-xs font-semibold transition-all flex items-center justify-center gap-1.5 shadow-sm group-hover:shadow-[0_0_15px_rgba(0,229,255,0.2)]"
              >
                <span>Launch App</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </button>
            </div>
          );
        })}
      </div>

      {filteredTools.length === 0 && (
        <div className="text-center py-12 space-y-2 rounded-2xl border border-slate-800 bg-slate-900/30">
          <p className="text-sm font-medium text-slate-300">No applications matched your search</p>
          <p className="text-xs text-slate-500">Try searching for "3D", "Game", "Wi-Fi", or change category.</p>
        </div>
      )}

    </div>
  );
};
