// File: src/components/ArchitectureMapView.tsx

import React, { useState, useEffect } from "react";
import { 
  Cpu, 
  Layers, 
  Share2, 
  Lock, 
  Activity, 
  AppWindow, 
  Eye, 
  ChevronDown, 
  CheckCircle2, 
  Sparkles,
  ArrowRight,
  Terminal,
  Zap,
  Smartphone,
  Monitor,
  RefreshCw,
  Sliders,
  Shield,
  Radio,
  Compass,
  Crosshair,
  Volume2,
  Database,
  Wifi
} from "lucide-react";

interface SubModuleDetail {
  name: string;
  protocol: string;
  latency: string;
  status: "ACTIVE" | "IDLE" | "SYNCING";
}

interface LayerData {
  id: number;
  code: string;
  title: string;
  subtitle: string;
  category: string;
  description: string;
  subModules: SubModuleDetail[];
  neonColor: string;
  hexColor: string;
  borderColor: string;
  bgGlow: string;
  badgeBg: string;
  status: string;
  latency: string;
  securityLevel: string;
}

const SEVEN_LAYERS: LayerData[] = [
  {
    id: 1,
    code: "L1 // NEURAL",
    title: "AI Brain Layer",
    subtitle: "Cognition & MCP Dispatch",
    category: "Autonomous Intelligence",
    description: "Autonomous cognitive orchestration, Model Context Protocol (MCP), token-by-token streaming, and agentic tool dispatch powered by Gemini.",
    subModules: [
      { name: "Model Context Protocol (MCP)", protocol: "JSON-RPC 2.0", latency: "12ms", status: "ACTIVE" },
      { name: "App Factory Engine", protocol: "Sandbox IPC", latency: "18ms", status: "ACTIVE" },
      { name: "Memory Engine (Hive DB)", protocol: "Direct I/O", latency: "2ms", status: "ACTIVE" },
      { name: "Gemini Streaming Engine", protocol: "gRPC Stream", latency: "24ms", status: "ACTIVE" }
    ],
    neonColor: "text-[#00E5FF]",
    hexColor: "#00E5FF",
    borderColor: "border-[#00E5FF]",
    bgGlow: "bg-[#00E5FF]/10",
    badgeBg: "bg-[#00E5FF]/15 text-[#00E5FF] border-[#00E5FF]/40",
    status: "ACTIVE SYNC",
    latency: "14ms",
    securityLevel: "Tier 1 Cognitive",
  },
  {
    id: 2,
    code: "L2 // KERNEL",
    title: "OS Platform Layer",
    subtitle: "Microkernel & Thread Runtime",
    category: "System Core",
    description: "Microkernel runtime, process isolation sandbox, memory management, and thread scheduler with strict POSIX guards.",
    subModules: [
      { name: "Microkernel Runtime", protocol: "Ring 0 Syscall", latency: "1ms", status: "ACTIVE" },
      { name: "Process Sandbox", protocol: "cgroups/seccomp", latency: "2ms", status: "ACTIVE" },
      { name: "Memory Allocator", protocol: "Direct Pages", latency: "<1ms", status: "ACTIVE" },
      { name: "Thread Scheduler", protocol: "Preemptive CFS", latency: "1ms", status: "ACTIVE" }
    ],
    neonColor: "text-[#7CFFB2]",
    hexColor: "#7CFFB2",
    borderColor: "border-[#7CFFB2]",
    bgGlow: "bg-[#7CFFB2]/10",
    badgeBg: "bg-[#7CFFB2]/15 text-[#7CFFB2] border-[#7CFFB2]/40",
    status: "ENFORCED",
    latency: "2ms",
    securityLevel: "Ring 0 Hardware",
  },
  {
    id: 3,
    code: "L3 // PROTOCOL",
    title: "Event Bus & gRPC",
    subtitle: "Bi-Directional Event Stream",
    category: "Inter-Process Comm",
    description: "High-throughput inter-process communication (IPC), bidirectional gRPC event streams, and real-time state pub/sub bus.",
    subModules: [
      { name: "gRPC Bi-Directional Bus", protocol: "HTTP/2 Protobuf", latency: "4ms", status: "ACTIVE" },
      { name: "Event Dispatcher", protocol: "In-Memory PubSub", latency: "2ms", status: "ACTIVE" },
      { name: "IPC Socket Bridge", protocol: "Unix Domain Sockets", latency: "3ms", status: "ACTIVE" },
      { name: "Telemetry PubSub Hub", protocol: "Zero-Copy Stream", latency: "5ms", status: "ACTIVE" }
    ],
    neonColor: "text-[#FF9D00]",
    hexColor: "#FF9D00",
    borderColor: "border-[#FF9D00]",
    bgGlow: "bg-[#FF9D00]/10",
    badgeBg: "bg-[#FF9D00]/15 text-[#FF9D00] border-[#FF9D00]/40",
    status: "STREAMING",
    latency: "4ms",
    securityLevel: "Zero-Copy IPC",
  },
  {
    id: 4,
    code: "L4 // DEFENSE",
    title: "KMS & Cyber Defense",
    subtitle: "Cryptographic Guard & Audit",
    category: "Defense & Cryptography",
    description: "Hardware-backed Key Management Service (KMS), cryptographic consent gates, tamper-evident audit ledger, and air-gap isolator.",
    subModules: [
      { name: "Hardware KMS Vault", protocol: "PKCS#11 / HSM", latency: "1ms", status: "ACTIVE" },
      { name: "Capability Token Verifier", protocol: "Ed25519 Auth", latency: "2ms", status: "ACTIVE" },
      { name: "Consent Audit Trail", protocol: "Merkle Tree Ledger", latency: "3ms", status: "ACTIVE" },
      { name: "Firewall Air-Gap Gate", protocol: "Strict Zero-Trust", latency: "1ms", status: "ACTIVE" }
    ],
    neonColor: "text-[#FF0055]",
    hexColor: "#FF0055",
    borderColor: "border-[#FF0055]",
    bgGlow: "bg-[#FF0055]/10",
    badgeBg: "bg-[#FF0055]/15 text-[#FF0055] border-[#FF0055]/40",
    status: "ARMED 100%",
    latency: "1ms",
    securityLevel: "KMS Air-Gapped",
  },
  {
    id: 5,
    code: "L5 // SENSORS",
    title: "Telemetry & Sensors",
    subtitle: "Avionics & Real-Time Probes",
    category: "Avionics Instrumentation",
    description: "Avionics instrumentation, barometric altitude, Mach velocity tracker, 360° radar sweep matrix, and battery diagnostics.",
    subModules: [
      { name: "360° Radar Sweep Matrix", protocol: "SPI Bus @ 20MHz", latency: "6ms", status: "ACTIVE" },
      { name: "Avionics Barometers", protocol: "I2C Sensor Stream", latency: "4ms", status: "ACTIVE" },
      { name: "Battery Health Matrix", protocol: "SMBus Diagnostics", latency: "10ms", status: "ACTIVE" },
      { name: "Inertial Mach Lock", protocol: "6-DoF Gyroscope", latency: "8ms", status: "ACTIVE" }
    ],
    neonColor: "text-[#00E5FF]",
    hexColor: "#00E5FF",
    borderColor: "border-[#00E5FF]",
    bgGlow: "bg-[#00E5FF]/10",
    badgeBg: "bg-[#00E5FF]/15 text-[#00E5FF] border-[#00E5FF]/40",
    status: "LIVE SENSORS",
    latency: "8ms",
    securityLevel: "Read-Only Probe",
  },
  {
    id: 6,
    code: "L6 // APPS",
    title: "Modular App Subsystem",
    subtitle: "Sandboxed Capability Apps",
    category: "Application Framework",
    description: "Plug-and-play sandboxed applications with declared capability manifests (Empire VPN, Spatial Grid Nav, Shield Deflectors).",
    subModules: [
      { name: "Empire VPN Service", protocol: "WireGuard Tunnel", latency: "8ms", status: "ACTIVE" },
      { name: "Spatial Grid Navigator", protocol: "Cartesian 3D Matrix", latency: "5ms", status: "ACTIVE" },
      { name: "Shield Deflection Grid", protocol: "High-Freq Pulse", latency: "4ms", status: "ACTIVE" },
      { name: "Capability Manifest Verifier", protocol: "JSON Schema Guard", latency: "3ms", status: "ACTIVE" }
    ],
    neonColor: "text-[#BD00FF]",
    hexColor: "#BD00FF",
    borderColor: "border-[#BD00FF]",
    bgGlow: "bg-[#BD00FF]/10",
    badgeBg: "bg-[#BD00FF]/15 text-[#BD00FF] border-[#BD00FF]/40",
    status: "4 APPS ACTIVE",
    latency: "6ms",
    securityLevel: "Sandbox Isolated",
  },
  {
    id: 7,
    code: "L7 // HUD UI",
    title: "Cyberpunk Holographic HUD",
    subtitle: "High-Contrast Glass Terminal",
    category: "User Presentation",
    description: "High-contrast cyberpunk terminal interface, glass-accented avionics gauges, live AI agent grid, and streaming token terminal.",
    subModules: [
      { name: "Command Center HUD", protocol: "60 FPS Virtual DOM", latency: "16ms", status: "ACTIVE" },
      { name: "Agent Matrix Grid", protocol: "React Hooks Bus", latency: "12ms", status: "ACTIVE" },
      { name: "Live Token Feed Terminal", protocol: "Streaming SSE", latency: "14ms", status: "ACTIVE" },
      { name: "Neon Telemetry Gauges", protocol: "Canvas / SVG Hybrid", latency: "16ms", status: "ACTIVE" }
    ],
    neonColor: "text-[#FF9D00]",
    hexColor: "#FF9D00",
    borderColor: "border-[#FF9D00]",
    bgGlow: "bg-[#FF9D00]/10",
    badgeBg: "bg-[#FF9D00]/15 text-[#FF9D00] border-[#FF9D00]/40",
    status: "60 FPS OPTIMAL",
    latency: "16ms",
    securityLevel: "Presentation Ring",
  },
];

interface ArchitectureMapViewProps {
  onReturnToHud: () => void;
}

export function ArchitectureMapView({ onReturnToHud }: ArchitectureMapViewProps) {
  const [deviceOverride, setDeviceOverride] = useState<"auto" | "mobile" | "desktop">("auto");
  const [screenWidth, setScreenWidth] = useState<number>(window.innerWidth);

  useEffect(() => {
    const handleResize = () => setScreenWidth(window.innerWidth);
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  const isDesktop = deviceOverride === "desktop" || (deviceOverride === "auto" && screenWidth >= 1024);

  const [selectedLayerId, setSelectedLayerId] = useState<number>(1);
  const [expandedLayers, setExpandedLayers] = useState<number[]>([1, 2]);
  
  // Real-time audio waveform animation simulation
  const [waveformHeights, setWaveformHeights] = useState<number[]>([
    8, 14, 22, 16, 28, 34, 20, 12, 18, 30, 24, 16, 26, 32, 18, 14, 24, 30, 16, 22, 14, 28, 20, 10
  ]);

  // Voice waveform pulse jitter
  useEffect(() => {
    const interval = setInterval(() => {
      setWaveformHeights(prev => 
        prev.map(() => Math.floor(Math.random() * 26) + 6)
      );
    }, 180);
    return () => clearInterval(interval);
  }, []);

  // Interactive Diagnostic Simulator
  const [isDiagnosing, setIsDiagnosing] = useState(false);
  const [diagnosticLogs, setDiagnosticLogs] = useState<string[]>([
    "[NEURAL] JARVIS Core initialized. Quantum weights synchronized.",
    "[STREAM] MCP Dispatcher online via gRPC pipeline (14ms).",
    "[VAULT] Hardware KMS token authorization: 100% SECURE.",
  ]);

  const selectedLayer = SEVEN_LAYERS.find(l => l.id === selectedLayerId) || SEVEN_LAYERS[0];

  const toggleLayer = (id: number) => {
    setSelectedLayerId(id);
    setExpandedLayers(prev => 
      prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]
    );
  };

  const runSystemDiagnostic = () => {
    if (isDiagnosing) return;
    setIsDiagnosing(true);
    setDiagnosticLogs(prev => [...prev, "[INIT] Initiating JARVIS 7-tier neural sweep..."]);
    
    setTimeout(() => {
      setDiagnosticLogs(prev => [...prev, "[L1 NEURAL] Gemini 2.5 Flash token stream: 68.4 tok/s (OK)"]);
    }, 300);

    setTimeout(() => {
      setDiagnosticLogs(prev => [...prev, "[L3 BUS] gRPC HTTP/2 zero-copy bus: 4.8 GB/s @ 4ms (OK)"]);
    }, 600);

    setTimeout(() => {
      setDiagnosticLogs(prev => [...prev, "[L4 DEFENSE] Hardware KMS HSM Merkle root verified: 100% ARMED"]);
    }, 900);

    setTimeout(() => {
      setDiagnosticLogs(prev => [...prev, "[STATUS] All systems nominal. Cinematic HUD at 60.0 FPS."]);
      setIsDiagnosing(false);
    }, 1200);
  };

  const getLayerIcon = (id: number) => {
    switch (id) {
      case 1: return <Cpu className="w-4 h-4 text-[#00E5FF]" />;
      case 2: return <Layers className="w-4 h-4 text-[#7CFFB2]" />;
      case 3: return <Share2 className="w-4 h-4 text-[#FF9D00]" />;
      case 4: return <Lock className="w-4 h-4 text-[#FF0055]" />;
      case 5: return <Activity className="w-4 h-4 text-[#00E5FF]" />;
      case 6: return <AppWindow className="w-4 h-4 text-[#BD00FF]" />;
      case 7: return <Eye className="w-4 h-4 text-[#FF9D00]" />;
      default: return <Layers className="w-4 h-4 text-[#00E5FF]" />;
    }
  };

  return (
    <div className="relative min-h-screen pb-16 text-slate-100 px-2 sm:px-4 font-hud select-none overflow-hidden">
      
      {/* ========================================================================= */}
      {/* 1. CINEMATIC HOLLYWOOD SCI-FI BACKGROUND & RETICLES */}
      {/* ========================================================================= */}
      {/* Deep radial gradient (dark blue center to deep black edges) */}
      <div 
        className="fixed inset-0 pointer-events-none z-0"
        style={{
          background: "radial-gradient(ellipse at 50% 38%, #061938 0%, #030d1e 40%, #01050d 75%, #000205 100%)",
        }}
      />

      {/* Cyberpunk coordinate grid lines overlay */}
      <div 
        className="fixed inset-0 pointer-events-none opacity-25 z-0"
        style={{
          backgroundImage: `
            linear-gradient(to right, rgba(0, 229, 255, 0.15) 1px, transparent 1px),
            linear-gradient(to bottom, rgba(0, 229, 255, 0.15) 1px, transparent 1px)
          `,
          backgroundSize: "48px 48px",
        }}
      />

      {/* Subtle Scanlines overlay */}
      <div className="fixed inset-0 pointer-events-none scanlines opacity-35 z-0" />

      {/* Hollywood HUD Ambient Corner Crosshairs & Coordinates */}
      <div className="fixed top-3 left-4 text-[9px] font-mono text-[#00E5FF]/60 pointer-events-none z-10 flex items-center gap-2">
        <Crosshair className="w-3 h-3 text-[#00E5FF]" />
        <span>SYS_COORDS // LAT 45°12'08"N LON 122°40'55"W</span>
        <span className="text-[#FF9D00]">| FLIGHT LEVEL 340</span>
      </div>
      <div className="fixed top-3 right-4 text-[9px] font-mono text-[#FF9D00]/70 pointer-events-none z-10 flex items-center gap-2">
        <span>KMS HSM: ACTIVE</span>
        <span className="w-1.5 h-1.5 rounded-full bg-[#7CFFB2] animate-ping" />
        <span className="text-[#00E5FF]">FPS: 60.0</span>
      </div>

      {/* ========================================================================= */}
      {/* 2. TOP TACTICAL COMMAND BAR */}
      {/* ========================================================================= */}
      <div className="relative z-10 mb-4 max-w-7xl mx-auto pt-2">
        <div className="holo-panel rounded-xl p-3 sm:p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="relative">
              <div className="w-10 h-10 rounded-lg bg-[#00E5FF]/10 border border-[#00E5FF] flex items-center justify-center shadow-[0_0_15px_#00E5FF]">
                <Cpu className="w-6 h-6 text-[#00E5FF] animate-pulse" />
              </div>
              <span className="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-[#FF9D00] shadow-[0_0_8px_#FF9D00]" />
            </div>

            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-xs font-mono font-black text-[#7CFFB2] tracking-widest uppercase">
                  QUANTIX BRAIN // EMPIRE OS
                </span>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-[#FF9D00]/20 text-[#FF9D00] border border-[#FF9D00] font-bold shadow-[0_0_10px_rgba(255,157,0,0.3)]">
                  HOLLYWOOD JARVIS HUD
                </span>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-[#00E5FF]/15 text-[#00E5FF] border border-[#00E5FF]/40 font-bold">
                  MODE: {isDesktop ? "TACTICAL DUAL WING" : "TACTICAL MOBILE"}
                </span>
              </div>
              <h1 className="text-sm sm:text-lg font-black tracking-wider text-slate-100 neon-glow-cyan uppercase">
                7-LAYER HOLOGRAPHIC ARCHITECTURE COMMAND
              </h1>
            </div>
          </div>

          {/* Controls */}
          <div className="flex items-center gap-2 flex-wrap">
            <div className="bg-black/70 p-1 rounded-lg border border-[#00E5FF]/40 flex items-center gap-1 text-xs font-mono">
              <button
                onClick={() => setDeviceOverride("auto")}
                className={`px-2.5 py-1 rounded transition-all cursor-pointer ${
                  deviceOverride === "auto" 
                    ? "bg-[#00E5FF] text-slate-950 font-bold shadow-[0_0_12px_#00E5FF]" 
                    : "text-slate-400 hover:text-slate-200"
                }`}
              >
                Auto
              </button>
              <button
                onClick={() => setDeviceOverride("mobile")}
                className={`px-2 py-1 rounded transition-all flex items-center gap-1 cursor-pointer ${
                  deviceOverride === "mobile" 
                    ? "bg-[#FF9D00] text-slate-950 font-bold shadow-[0_0_12px_#FF9D00]" 
                    : "text-slate-400 hover:text-slate-200"
                }`}
              >
                <Smartphone className="w-3 h-3" />
                <span>Phone</span>
              </button>
              <button
                onClick={() => setDeviceOverride("desktop")}
                className={`px-2 py-1 rounded transition-all flex items-center gap-1 cursor-pointer ${
                  deviceOverride === "desktop" 
                    ? "bg-[#00E5FF] text-slate-950 font-bold shadow-[0_0_12px_#00E5FF]" 
                    : "text-slate-400 hover:text-slate-200"
                }`}
              >
                <Monitor className="w-3 h-3" />
                <span>HUD</span>
              </button>
            </div>

            <button
              onClick={onReturnToHud}
              className="px-3.5 py-1.5 rounded-lg bg-gradient-to-r from-[#00E5FF]/20 to-[#FF9D00]/20 border border-[#00E5FF] text-slate-100 text-xs font-bold flex items-center gap-1.5 hover:border-[#FF9D00] hover:shadow-[0_0_15px_#FF9D00] transition-all cursor-pointer"
            >
              <span>MAIN HUD</span>
              <ArrowRight className="w-3.5 h-3.5 text-[#00E5FF]" />
            </button>
          </div>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* 3. MAIN CINEMATIC WORKSPACE (Desktop: Left Wing - Hero Center - Right Wing) */}
      {/* ========================================================================= */}
      {isDesktop ? (
        <div className="relative z-10 max-w-7xl mx-auto grid grid-cols-12 gap-4 items-start">
          
          {/* ========================================================= */}
          {/* LEFT WING (Col 1-3): System Stats, Tasks & Layers 1-3 */}
          {/* ========================================================= */}
          <div className="col-span-12 lg:col-span-3 space-y-3">
            
            {/* Widget 1: Real-Time Tactical Compute Load */}
            <div className="holo-panel rounded-xl p-3.5 space-y-2.5">
              <div className="flex items-center justify-between border-b border-[#00E5FF]/30 pb-1.5">
                <div className="flex items-center gap-2">
                  <Activity className="w-4 h-4 text-[#00E5FF]" />
                  <span className="text-xs font-bold tracking-wider text-slate-100 uppercase neon-glow-cyan">
                    SYSTEM VITALS
                  </span>
                </div>
                <span className="text-[9px] font-mono text-[#7CFFB2] font-bold">100% NOMINAL</span>
              </div>

              <div className="space-y-2 text-xs font-mono">
                <div>
                  <div className="flex justify-between text-[10px] text-slate-400 mb-1">
                    <span>NEURAL CORE (GEMINI)</span>
                    <span className="text-[#00E5FF] font-bold">94.2%</span>
                  </div>
                  <div className="h-1.5 bg-slate-900 rounded-full overflow-hidden border border-[#00E5FF]/40">
                    <div className="h-full bg-gradient-to-r from-[#00E5FF] to-[#FF9D00] w-[94%]" />
                  </div>
                </div>

                <div>
                  <div className="flex justify-between text-[10px] text-slate-400 mb-1">
                    <span>IPC PROTOBUF BUS</span>
                    <span className="text-[#7CFFB2] font-bold">4.8 GB/s</span>
                  </div>
                  <div className="h-1.5 bg-slate-900 rounded-full overflow-hidden border border-[#7CFFB2]/40">
                    <div className="h-full bg-[#7CFFB2] w-[82%]" />
                  </div>
                </div>

                <div>
                  <div className="flex justify-between text-[10px] text-slate-400 mb-1">
                    <span>KMS VAULT SECURITY</span>
                    <span className="text-[#FF0055] font-bold">ARMED / HARDWARE</span>
                  </div>
                  <div className="h-1.5 bg-slate-900 rounded-full overflow-hidden border border-[#FF0055]/40">
                    <div className="h-full bg-[#FF0055] w-[100%]" />
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 pt-1">
                <div className="p-2 rounded bg-black/50 border border-slate-800 text-center">
                  <div className="text-[8px] font-mono text-slate-400">STREAM RATE</div>
                  <div className="text-xs font-bold font-mono text-[#00E5FF] neon-glow-cyan">68 tok/s</div>
                </div>
                <div className="p-2 rounded bg-black/50 border border-slate-800 text-center">
                  <div className="text-[8px] font-mono text-slate-400">BUS LATENCY</div>
                  <div className="text-xs font-bold font-mono text-[#FF9D00] neon-glow-orange">4.2 ms</div>
                </div>
              </div>
            </div>

            {/* Widget 2: Tactical Layer Stack (L1-L3) */}
            <div className="holo-panel rounded-xl p-3 space-y-2">
              <div className="flex items-center justify-between border-b border-[#00E5FF]/30 pb-1.5">
                <span className="text-[11px] font-bold text-slate-200 tracking-wider flex items-center gap-1.5">
                  <Layers className="w-3.5 h-3.5 text-[#00E5FF]" />
                  TACTICAL ARCHITECTURE (TIERS 1-4)
                </span>
                <span className="text-[9px] font-mono text-[#00E5FF]">SELECT FOR FOCUS</span>
              </div>

              <div className="space-y-1.5 max-h-[380px] overflow-y-auto pr-1">
                {SEVEN_LAYERS.slice(0, 4).map((layer) => {
                  const isSelected = layer.id === selectedLayerId;
                  return (
                    <div
                      key={layer.id}
                      onClick={() => setSelectedLayerId(layer.id)}
                      className={`p-2.5 rounded-lg border transition-all cursor-pointer ${
                        isSelected 
                          ? `${layer.borderColor} bg-cyan-950/40 shadow-[0_0_15px_rgba(0,229,255,0.3)] ring-1 ring-[#00E5FF]` 
                          : "border-slate-800/80 bg-black/50 hover:border-slate-700 hover:bg-slate-900/60"
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <div className={`p-1 rounded bg-black border ${layer.borderColor}`}>
                            {getLayerIcon(layer.id)}
                          </div>
                          <div>
                            <div className={`text-[9px] font-mono font-black ${layer.neonColor}`}>
                              {layer.code}
                            </div>
                            <div className="text-xs font-bold text-slate-100 truncate max-w-[130px]">
                              {layer.title}
                            </div>
                          </div>
                        </div>
                        <span className={`text-[8px] font-mono px-1.5 py-0.5 rounded border ${layer.badgeBg}`}>
                          {layer.latency}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Widget 3: Task & Agent Dispatch Queue */}
            <div className="holo-panel rounded-xl p-3 space-y-2">
              <div className="flex items-center justify-between border-b border-[#00E5FF]/30 pb-1">
                <span className="text-[10px] font-bold text-slate-300 flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-[#FF9D00]" />
                  AUTONOMOUS AGENT DISPATCH
                </span>
                <span className="text-[9px] font-mono text-[#7CFFB2]">SYNCED</span>
              </div>

              <div className="space-y-1 text-[10px] font-mono">
                <div className="p-1.5 rounded bg-black/60 border border-slate-800 flex justify-between">
                  <span className="text-slate-300">ToolExecutor // KMS Guard</span>
                  <span className="text-[#00E5FF]">IDLE</span>
                </div>
                <div className="p-1.5 rounded bg-black/60 border border-slate-800 flex justify-between">
                  <span className="text-slate-300">RadarSweep // SPI Port</span>
                  <span className="text-[#7CFFB2]">STREAM</span>
                </div>
                <div className="p-1.5 rounded bg-black/60 border border-slate-800 flex justify-between">
                  <span className="text-slate-300">MemoryHive // Sync Lock</span>
                  <span className="text-[#FF9D00]">OK (0ms)</span>
                </div>
              </div>
            </div>

          </div>

          {/* ========================================================= */}
          {/* CENTER WING (Col 4-9): HERO GLOWING 3D NEURAL SPHERE & HUD CORE */}
          {/* ========================================================= */}
          <div className="col-span-12 lg:col-span-6 flex flex-col items-center space-y-4">
            
            {/* The Central Holographic Stage */}
            <div className="w-full holo-panel rounded-2xl p-5 relative overflow-hidden flex flex-col items-center justify-center min-h-[480px]">
              
              {/* Background Concentric Targeting Reticles */}
              <div className="absolute inset-0 flex items-center justify-center pointer-events-none opacity-40">
                {/* Outermost compass degree circle */}
                <div className="w-[420px] h-[420px] rounded-full border border-[#00E5FF]/20 orbit-ring-4 border-dashed" />
                {/* Mid targeting ring with crosshairs */}
                <div className="absolute w-[330px] h-[330px] rounded-full border border-[#FF9D00]/30 flex items-center justify-center">
                  <div className="absolute w-full h-[1px] bg-gradient-to-r from-transparent via-[#00E5FF]/40 to-transparent" />
                  <div className="absolute h-full w-[1px] bg-gradient-to-b from-transparent via-[#00E5FF]/40 to-transparent" />
                </div>
                {/* Inner glowing pulse circle */}
                <div className="absolute w-[240px] h-[240px] rounded-full border border-[#00E5FF]/50 animate-ping opacity-20" />
              </div>

              {/* HUD Bearing readout */}
              <div className="absolute top-3 left-4 text-[9px] font-mono text-[#00E5FF] flex items-center gap-1.5">
                <Compass className="w-3.5 h-3.5 text-[#FF9D00] animate-spin" />
                <span>HEADING // 342° MAG (TRUE 340°)</span>
              </div>
              <div className="absolute top-3 right-4 text-[9px] font-mono text-[#7CFFB2] flex items-center gap-1">
                <span>ORBITAL SYNC: 100%</span>
              </div>

              {/* ===================================================== */}
              {/* 3D NEURAL SPHERE (The Hero Element) + 4 ORBITAL RINGS */}
              {/* ===================================================== */}
              <div className="relative my-8 w-[240px] h-[240px] flex items-center justify-center">
                
                {/* 3D Orbital Ring 1 (Electric Cyan) */}
                <div 
                  className="absolute w-[260px] h-[260px] rounded-full border-2 border-[#00E5FF] orbit-ring-1 pointer-events-none shadow-[0_0_20px_#00E5FF]"
                  style={{
                    borderStyle: "dashed",
                    borderColor: "rgba(0, 229, 255, 0.75)"
                  }}
                >
                  {/* Glowing orbital bead */}
                  <span className="absolute -top-2 left-1/2 -translate-x-1/2 w-4 h-4 rounded-full bg-[#00E5FF] shadow-[0_0_15px_#00E5FF]" />
                </div>

                {/* 3D Orbital Ring 2 (Bright Amber / Orange) */}
                <div 
                  className="absolute w-[285px] h-[285px] rounded-full border-2 border-[#FF9D00] orbit-ring-2 pointer-events-none shadow-[0_0_20px_#FF9D00]"
                  style={{
                    borderStyle: "dotted",
                    borderColor: "rgba(255, 157, 0, 0.85)"
                  }}
                >
                  {/* Glowing amber bead */}
                  <span className="absolute bottom-4 right-10 w-3.5 h-3.5 rounded-full bg-[#FF9D00] shadow-[0_0_15px_#FF9D00]" />
                </div>

                {/* 3D Orbital Ring 3 (Neon Green Precision Ticks) */}
                <div 
                  className="absolute w-[310px] h-[310px] rounded-full border border-[#7CFFB2]/60 orbit-ring-3 pointer-events-none shadow-[0_0_15px_rgba(124,255,178,0.4)]"
                >
                  <span className="absolute top-1/2 -left-2 w-3 h-3 rounded-full bg-[#7CFFB2] shadow-[0_0_10px_#7CFFB2]" />
                </div>

                {/* 3D Orbital Ring 4 (Outer Counter-Clockwise Frame) */}
                <div 
                  className="absolute w-[230px] h-[230px] rounded-full border border-[#00E5FF]/40 orbit-ring-4 pointer-events-none"
                />

                {/* THE 3D GLOWING NEURAL CORE SPHERE */}
                <div 
                  className="relative z-20 w-[140px] h-[140px] sm:w-[155px] sm:h-[155px] rounded-full jarvis-orb flex items-center justify-center cursor-pointer transition-transform hover:scale-105"
                  style={{
                    background: "radial-gradient(circle at 35% 35%, #ffffff 0%, #00E5FF 30%, #0077b6 60%, #020c1e 95%)",
                  }}
                  onClick={runSystemDiagnostic}
                  title="Click to trigger neural scan"
                >
                  {/* Interior core energy vortex */}
                  <div 
                    className="w-16 h-16 rounded-full animate-spin flex items-center justify-center"
                    style={{
                      background: "radial-gradient(circle, rgba(255,157,0,0.8) 0%, rgba(0,229,255,0.4) 60%, transparent 100%)",
                      animationDuration: "6s"
                    }}
                  >
                    <Crosshair className="w-8 h-8 text-white opacity-80" />
                  </div>
                </div>

              </div>

              {/* Glowing Hero Text Below Sphere */}
              <div className="text-center relative z-20 space-y-1">
                <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#00E5FF]/10 border border-[#00E5FF] shadow-[0_0_15px_rgba(0,229,255,0.3)]">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#7CFFB2] animate-pulse shadow-[0_0_10px_#7CFFB2]" />
                  <span className="text-xs font-black tracking-widest text-[#00E5FF] neon-glow-cyan uppercase">
                    AI CORE ACTIVE
                  </span>
                </div>
                
                <h2 className="text-lg font-black text-white tracking-widest neon-glow-cyan">
                  QUANTIX BRAIN // EMPIRE OS v4.2
                </h2>
                <p className="text-[11px] font-mono text-slate-300 max-w-md mx-auto leading-relaxed">
                  Autonomous cognitive orchestration hub. Streaming token-by-token via Gemini 2.5 Flash with Hive DB zero-copy memory.
                </p>
              </div>

              {/* Animated Voice Waveform Spectrum Analyzer */}
              <div className="mt-4 pt-3 border-t border-[#00E5FF]/30 w-full max-w-md flex flex-col items-center">
                <div className="flex items-center gap-1.5 text-[9px] font-mono text-slate-400 mb-2">
                  <Volume2 className="w-3 h-3 text-[#FF9D00]" />
                  <span>SYNAPSE VOICE WAVEFORM // AUDIO BUS 48kHz</span>
                </div>

                {/* 24 Frequency Bars */}
                <div className="flex items-end justify-center gap-1.5 h-10 w-full px-4">
                  {waveformHeights.map((h, idx) => (
                    <div
                      key={idx}
                      className="w-2 rounded-t transition-all duration-150 shadow-[0_0_8px_#00E5FF]"
                      style={{
                        height: `${h}px`,
                        background: idx % 3 === 0 
                          ? "linear-gradient(to top, #FF9D00, #FF0055)" 
                          : "linear-gradient(to top, #00E5FF, #7CFFB2)",
                      }}
                    />
                  ))}
                </div>
              </div>

            </div>

            {/* Selected Layer Deep-Dive Tactical Card */}
            <div className="w-full holo-panel rounded-xl p-4 space-y-3">
              <div className="flex items-center justify-between border-b border-[#00E5FF]/30 pb-2">
                <div className="flex items-center gap-2">
                  <div className={`p-1.5 rounded-md bg-black border ${selectedLayer.borderColor}`}>
                    {getLayerIcon(selectedLayer.id)}
                  </div>
                  <div>
                    <span className={`text-[10px] font-mono font-bold ${selectedLayer.neonColor}`}>
                      {selectedLayer.code}
                    </span>
                    <h3 className="text-sm font-bold text-white uppercase neon-glow-cyan">
                      {selectedLayer.title}
                    </h3>
                  </div>
                </div>

                <div className="text-right">
                  <span className={`px-2 py-0.5 text-[9px] font-mono font-bold rounded border ${selectedLayer.badgeBg}`}>
                    {selectedLayer.status}
                  </span>
                  <div className="text-[9px] font-mono text-slate-400 mt-0.5">
                    LATENCY: {selectedLayer.latency}
                  </div>
                </div>
              </div>

              <p className="text-xs text-slate-300 leading-relaxed font-sans">
                {selectedLayer.description}
              </p>

              {/* Sub-modules list */}
              <div className="grid grid-cols-2 gap-2 pt-1">
                {selectedLayer.subModules.map((sub, idx) => (
                  <div
                    key={idx}
                    className="p-2 rounded bg-black/60 border border-slate-800 hover:border-[#00E5FF] transition-all"
                  >
                    <div className="flex items-center gap-1.5">
                      <CheckCircle2 className={`w-3.5 h-3.5 ${selectedLayer.neonColor}`} />
                      <span className="text-[11px] font-mono text-slate-200 truncate">
                        {sub.name}
                      </span>
                    </div>
                    <div className="flex justify-between text-[9px] font-mono text-slate-500 mt-1 pl-5">
                      <span>{sub.protocol}</span>
                      <span className="text-[#7CFFB2]">{sub.latency}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>

          </div>

          {/* ========================================================= */}
          {/* RIGHT WING (Col 10-12): Radar Sweep, Defense, Memory & Console */}
          {/* ========================================================= */}
          <div className="col-span-12 lg:col-span-3 space-y-3">
            
            {/* Widget 4: Real-Time Radar Sweep Matrix */}
            <div className="holo-panel rounded-xl p-3 space-y-2">
              <div className="flex items-center justify-between border-b border-[#00E5FF]/30 pb-1.5">
                <span className="text-xs font-bold text-slate-100 flex items-center gap-1.5 uppercase neon-glow-cyan">
                  <Radio className="w-3.5 h-3.5 text-[#00E5FF] animate-pulse" />
                  360° AVIONICS RADAR
                </span>
                <span className="text-[9px] font-mono text-[#FF9D00]">MACH 1.42</span>
              </div>

              {/* Circular Radar Sweep Screen */}
              <div className="relative w-44 h-44 mx-auto rounded-full border-2 border-[#00E5FF]/60 bg-black/80 flex items-center justify-center overflow-hidden shadow-[0_0_20px_rgba(0,229,255,0.2)]">
                {/* Concentric radar range rings */}
                <div className="absolute w-32 h-32 rounded-full border border-[#00E5FF]/30" />
                <div className="absolute w-20 h-20 rounded-full border border-[#00E5FF]/40" />
                <div className="absolute w-8 h-8 rounded-full border border-[#00E5FF]/50" />
                
                {/* Crosshair axes */}
                <div className="absolute w-full h-[1px] bg-[#00E5FF]/30" />
                <div className="absolute h-full w-[1px] bg-[#00E5FF]/30" />

                {/* Rotating Radar Sweep Hand with green gradient fan */}
                <div 
                  className="absolute inset-0 radar-sweep-hand pointer-events-none"
                  style={{
                    background: "conic-gradient(from 0deg, rgba(0, 229, 255, 0.4) 0deg, rgba(0, 229, 255, 0) 65deg, transparent 65deg)",
                  }}
                />

                {/* Simulated Target Blips */}
                <span className="absolute top-10 left-12 w-2 h-2 rounded-full bg-[#FF0055] animate-ping shadow-[0_0_8px_#FF0055]" />
                <span className="absolute bottom-12 right-14 w-2 h-2 rounded-full bg-[#7CFFB2] animate-pulse shadow-[0_0_8px_#7CFFB2]" />
                <span className="absolute top-14 right-10 w-1.5 h-1.5 rounded-full bg-[#FF9D00]" />

                {/* Center dot */}
                <div className="w-2.5 h-2.5 rounded-full bg-[#00E5FF] shadow-[0_0_8px_#00E5FF]" />
              </div>

              <div className="grid grid-cols-2 gap-1.5 text-[9px] font-mono pt-1">
                <div className="bg-black/50 p-1.5 rounded border border-slate-800 text-center">
                  <span className="text-slate-400">ALTITUDE: </span>
                  <span className="text-[#00E5FF] font-bold">34,500 FT</span>
                </div>
                <div className="bg-black/50 p-1.5 rounded border border-slate-800 text-center">
                  <span className="text-slate-400">SHIELD: </span>
                  <span className="text-[#7CFFB2] font-bold">100% ARMED</span>
                </div>
              </div>
            </div>

            {/* Widget 5: Tactical Layer Stack (L5-L7) */}
            <div className="holo-panel rounded-xl p-3 space-y-2">
              <div className="flex items-center justify-between border-b border-[#00E5FF]/30 pb-1.5">
                <span className="text-[11px] font-bold text-slate-200 tracking-wider flex items-center gap-1.5">
                  <Shield className="w-3.5 h-3.5 text-[#FF9D00]" />
                  APPLICATION & DEFENSE (TIERS 5-7)
                </span>
                <span className="text-[9px] font-mono text-[#FF9D00]">LIVE</span>
              </div>

              <div className="space-y-1.5">
                {SEVEN_LAYERS.slice(4, 7).map((layer) => {
                  const isSelected = layer.id === selectedLayerId;
                  return (
                    <div
                      key={layer.id}
                      onClick={() => setSelectedLayerId(layer.id)}
                      className={`p-2.5 rounded-lg border transition-all cursor-pointer ${
                        isSelected 
                          ? `${layer.borderColor} bg-amber-950/40 shadow-[0_0_15px_rgba(255,157,0,0.3)] ring-1 ring-[#FF9D00]` 
                          : "border-slate-800/80 bg-black/50 hover:border-slate-700 hover:bg-slate-900/60"
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <div className={`p-1 rounded bg-black border ${layer.borderColor}`}>
                            {getLayerIcon(layer.id)}
                          </div>
                          <div>
                            <div className={`text-[9px] font-mono font-black ${layer.neonColor}`}>
                              {layer.code}
                            </div>
                            <div className="text-xs font-bold text-slate-100 truncate max-w-[130px]">
                              {layer.title}
                            </div>
                          </div>
                        </div>
                        <span className={`text-[8px] font-mono px-1.5 py-0.5 rounded border ${layer.badgeBg}`}>
                          {layer.latency}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Widget 6: Real-Time Diagnostic Terminal Probe */}
            <div className="holo-panel rounded-xl p-3 space-y-2">
              <div className="flex items-center justify-between border-b border-[#00E5FF]/30 pb-1">
                <div className="flex items-center gap-1.5">
                  <Terminal className="w-3.5 h-3.5 text-[#00E5FF]" />
                  <span className="text-xs font-bold text-slate-200">JARVIS STREAM LOG</span>
                </div>
                {isDiagnosing && (
                  <span className="text-[9px] font-mono text-[#00E5FF] animate-pulse">
                    DIAGNOSING...
                  </span>
                )}
              </div>

              <button
                onClick={runSystemDiagnostic}
                disabled={isDiagnosing}
                className="w-full py-1.5 rounded bg-gradient-to-r from-[#00E5FF] to-[#FF9D00] text-slate-950 font-black text-xs flex items-center justify-center gap-1.5 shadow-[0_0_15px_#00E5FF] hover:opacity-90 transition-all cursor-pointer disabled:opacity-50"
              >
                <RefreshCw className={`w-3 h-3 ${isDiagnosing ? "animate-spin" : ""}`} />
                <span>{isDiagnosing ? "PROBING NEURAL CORE..." : "PING ARCHITECTURE TIERS"}</span>
              </button>

              <div className="bg-black/90 p-2 rounded border border-slate-800 font-mono text-[9px] space-y-1 max-h-36 overflow-y-auto">
                {diagnosticLogs.map((log, idx) => (
                  <div
                    key={idx}
                    className={
                      log.includes("OK") || log.includes("nominal")
                        ? "text-[#7CFFB2]"
                        : log.includes("DEFENSE") || log.includes("KMS")
                        ? "text-[#FF0055]"
                        : "text-[#00E5FF]"
                    }
                  >
                    {log}
                  </div>
                ))}
              </div>
            </div>

          </div>

        </div>
      ) : (
        /* ========================================================================= */
        /* 4. MOBILE CINEMATIC HUD VIEW (Vertical, Hero AI Core at Top) */
        /* ========================================================================= */
        <div className="relative z-10 max-w-xl mx-auto space-y-4">
          
          {/* Hero AI Core at Top for Mobile */}
          <div className="holo-panel rounded-2xl p-4 relative overflow-hidden flex flex-col items-center">
            
            <div className="w-full flex items-center justify-between border-b border-[#00E5FF]/30 pb-2 mb-3">
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-[#7CFFB2] animate-pulse shadow-[0_0_8px_#7CFFB2]" />
                <span className="text-xs font-mono font-bold text-[#7CFFB2] tracking-wider">
                  AI CORE // ONLINE
                </span>
              </div>
              <span className="text-[9px] font-mono px-2 py-0.5 rounded bg-[#FF9D00]/20 text-[#FF9D00] border border-[#FF9D00] font-bold">
                MCP STREAMING
              </span>
            </div>

            {/* Glowing 3D Sphere for Mobile */}
            <div className="relative my-4 w-[170px] h-[170px] flex items-center justify-center">
              {/* Ring 1 */}
              <div 
                className="absolute w-[185px] h-[185px] rounded-full border border-[#00E5FF] orbit-ring-1 border-dashed" 
              />
              {/* Ring 2 */}
              <div 
                className="absolute w-[200px] h-[200px] rounded-full border border-[#FF9D00] orbit-ring-2 border-dotted" 
              />

              {/* Sphere */}
              <div 
                className="w-28 h-28 rounded-full jarvis-orb flex items-center justify-center cursor-pointer shadow-[0_0_30px_#00E5FF]"
                style={{
                  background: "radial-gradient(circle at 35% 35%, #ffffff 0%, #00E5FF 35%, #0077b6 65%, #020c1e 95%)",
                }}
                onClick={runSystemDiagnostic}
              >
                <Crosshair className="w-7 h-7 text-white opacity-80" />
              </div>
            </div>

            <h2 className="text-base font-black text-white tracking-wider neon-glow-cyan text-center">
              AI CORE ACTIVE // QUANTIX
            </h2>
            <p className="text-[11px] font-mono text-slate-300 text-center mt-1">
              Autonomous cognitive dispatch with Gemini 2.5 Flash streaming.
            </p>

            {/* Waveform on Mobile */}
            <div className="flex items-end justify-center gap-1 h-8 w-full max-w-xs mt-3 pt-2 border-t border-[#00E5FF]/20">
              {waveformHeights.slice(0, 16).map((h, i) => (
                <div
                  key={i}
                  className="w-2 rounded-t bg-[#00E5FF]"
                  style={{ height: `${Math.min(h, 24)}px` }}
                />
              ))}
            </div>

            {/* Micro Stats */}
            <div className="grid grid-cols-3 gap-2 w-full mt-3 pt-3 border-t border-slate-800">
              <div className="bg-black/60 p-2 rounded border border-slate-800 text-center">
                <div className="text-[8px] font-mono text-slate-400">STREAM</div>
                <div className="text-xs font-bold font-mono text-[#00E5FF]">68 tok/s</div>
              </div>
              <div className="bg-black/60 p-2 rounded border border-slate-800 text-center">
                <div className="text-[8px] font-mono text-slate-400">BUS</div>
                <div className="text-xs font-bold font-mono text-[#FF9D00]">4.2 ms</div>
              </div>
              <div className="bg-black/60 p-2 rounded border border-slate-800 text-center">
                <div className="text-[8px] font-mono text-slate-400">KMS</div>
                <div className="text-xs font-bold font-mono text-[#7CFFB2]">LOCKED</div>
              </div>
            </div>

          </div>

          {/* 7 Tactical Layers List */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between px-1">
              <span className="text-xs font-bold font-mono text-[#00E5FF] tracking-wider flex items-center gap-1.5">
                <Layers className="w-3.5 h-3.5" />
                7 SYSTEM ARCHITECTURE TIERS
              </span>
              <span className="text-[10px] font-mono text-[#7CFFB2]">ALL ONLINE</span>
            </div>

            {SEVEN_LAYERS.map((layer) => {
              const isExpanded = expandedLayers.includes(layer.id);
              return (
                <div
                  key={layer.id}
                  className={`holo-panel rounded-xl transition-all duration-200 ${
                    isExpanded ? "border-[#00E5FF] shadow-[0_0_15px_rgba(0,229,255,0.2)]" : "border-slate-800"
                  }`}
                >
                  <button
                    onClick={() => toggleLayer(layer.id)}
                    className="w-full text-left p-3 flex items-center justify-between gap-3 min-h-[50px] cursor-pointer"
                  >
                    <div className="flex items-center gap-2.5">
                      <div className={`w-8 h-8 rounded-lg border flex items-center justify-center ${layer.borderColor} bg-black`}>
                        {getLayerIcon(layer.id)}
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <span className={`text-[9px] font-mono font-bold ${layer.neonColor}`}>
                            {layer.code}
                          </span>
                          <span className="text-[8px] font-mono px-1.5 py-0.5 rounded bg-black text-slate-400 border border-slate-800">
                            {layer.latency}
                          </span>
                        </div>
                        <div className="text-xs font-bold text-slate-100 font-hud">
                          {layer.title}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <span className={`px-2 py-0.5 text-[8px] font-mono font-bold rounded border ${layer.badgeBg}`}>
                        {layer.status}
                      </span>
                      <ChevronDown className={`w-4 h-4 text-slate-400 transition-transform ${isExpanded ? "rotate-180" : ""}`} />
                    </div>
                  </button>

                  {isExpanded && (
                    <div className="px-3 pb-3 pt-1 border-t border-slate-800/80 font-sans">
                      <p className="text-xs text-slate-300 leading-relaxed mb-2">
                        {layer.description}
                      </p>

                      <div className="space-y-1">
                        {layer.subModules.map((sub, idx) => (
                          <div
                            key={idx}
                            className="flex items-center justify-between p-1.5 rounded bg-black/60 border border-slate-800 font-mono text-[10px]"
                          >
                            <span className="text-slate-200">{sub.name}</span>
                            <span className="text-[#7CFFB2]">{sub.latency}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Diagnostic Button */}
          <div className="holo-panel rounded-xl p-3">
            <button
              onClick={runSystemDiagnostic}
              disabled={isDiagnosing}
              className="w-full py-2.5 rounded-lg bg-gradient-to-r from-[#00E5FF] to-[#FF9D00] text-slate-950 font-black text-xs flex items-center justify-center gap-2 shadow-[0_0_15px_#00E5FF] disabled:opacity-50 cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isDiagnosing ? "animate-spin" : ""}`} />
              <span>{isDiagnosing ? "SCANNING ARCHITECTURE..." : "PING 7 ARCHITECTURE TIERS"}</span>
            </button>
          </div>

        </div>
      )}

      {/* ========================================================================= */}
      {/* 5. FOOTER RETURN & BLUEPRINT STATUS */}
      {/* ========================================================================= */}
      <div className="relative z-10 max-w-7xl mx-auto mt-5">
        <div className="holo-panel rounded-xl p-3 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2 text-slate-300 font-mono text-[11px]">
            <Zap className="w-4 h-4 text-[#00E5FF]" />
            <span>JARVIS Cinematic Interface online. Production Dart implementation in <code className="text-[#00E5FF]">lib/ui/screens/architecture_map_screen.dart</code></span>
          </div>

          <button
            onClick={onReturnToHud}
            className="w-full sm:w-auto px-4 py-2 rounded-lg bg-[#FF9D00] hover:bg-[#FF9D00]/90 text-slate-950 font-black tracking-wider transition-all cursor-pointer flex items-center justify-center gap-2 shadow-[0_0_15px_#FF9D00]"
          >
            <span>RETURN TO FULL HUD</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>

    </div>
  );
}
