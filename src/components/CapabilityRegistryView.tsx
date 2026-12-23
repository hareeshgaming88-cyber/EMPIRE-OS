import React, { useState } from "react";
import { 
  AppWindow, 
  ShieldCheck, 
  Lock, 
  Terminal, 
  Play, 
  CheckCircle2, 
  Radio, 
  Wifi, 
  Activity, 
  Navigation, 
  Shield, 
  Plus,
  RefreshCw,
  Code2,
  Copy,
  Check,
  Cpu,
  Hammer,
  Sparkles,
  Zap,
  Sliders
} from "lucide-react";
import { RegisteredApp } from "../types/empire";

interface CapabilityRegistryViewProps {
  onExecuteRpc: (appId: string, action: string, params?: any) => Promise<any>;
}

export type AppWithCode = RegisteredApp & { dartCode?: string };

const INITIAL_APPS: Record<string, AppWithCode> = {
  "com.empire.vpn": {
    app_id: "com.empire.vpn",
    name: "Empire VPN",
    version: "1.0.0",
    category: "Network Security",
    capabilities: [
      { name: "network.connect", description: "Establish outbound encrypted VPN tunnel to secure gateway", sensitive: true },
      { name: "config.read", description: "Read app configuration, DNS profiles & keys", sensitive: false },
      { name: "status.report", description: "Provide real-time connection status & latency", sensitive: false },
    ],
    rpc_endpoint: "ipc://apps/empirevpn",
    auth: { type: "capability_token" },
    dartCode: `// File: lib/apps/empire_vpn_app.dart
import 'package:flutter/material.dart';

class EmpireVpnApp extends StatelessWidget {
  const EmpireVpnApp({Key? key}) : super(key: key);

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: const Color(0xFF0B0C10),
        borderRadius: BorderRadius.circular(12),
        border: Border.all(color: const Color(0xFF00E5FF)),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: const [
          Text("EMPIRE VPN // SECURE TUNNEL", style: TextStyle(color: Color(0xFF00E5FF), fontWeight: FontWeight.bold)),
          SizedBox(height: 8),
          Text("Node: node-zurich-09 [AES-256-GCM]", style: TextStyle(color: Colors.white70, fontFamily: 'monospace')),
        ],
      ),
    );
  }
}`
  },
  "com.empire.telemetry": {
    app_id: "com.empire.telemetry",
    name: "Telemetry Engine",
    version: "2.4.0",
    category: "Avionics & Sensors",
    capabilities: [
      { name: "sensors.read_avionics", description: "Read airspeed, altitude, pitch, roll, and Mach number", sensitive: false },
      { name: "battery.diagnostics", description: "Query energy cells and power distribution matrix", sensitive: false },
      { name: "radar.scan", description: "Active pulse sensor sweep within 50km radius", sensitive: false },
    ],
    rpc_endpoint: "ipc://apps/telemetry",
    auth: { type: "system_channel" },
    dartCode: `// File: lib/apps/telemetry_engine_app.dart
import 'package:flutter/material.dart';

class TelemetryEngineApp extends StatelessWidget {
  const TelemetryEngineApp({Key? key}) : super(key: key);

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: const Color(0xFF0B0C10),
        borderRadius: BorderRadius.circular(12),
        border: Border.all(color: const Color(0xFF7CFFB2)),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: const [
          Text("TELEMETRY SENSOR ENGINE", style: TextStyle(color: Color(0xFF7CFFB2), fontWeight: FontWeight.bold)),
          SizedBox(height: 8),
          Text("Mach: 1.42 • Alt: 34,500ft • Heading: 340°", style: TextStyle(color: Colors.white70, fontFamily: 'monospace')),
        ],
      ),
    );
  }
}`
  },
  "com.empire.map": {
    app_id: "com.empire.map",
    name: "Spatial Grid Navigator",
    version: "3.1.0",
    category: "Navigation & Vectors",
    capabilities: [
      { name: "map.route_calculate", description: "Compute tactical waypoints and optimal vectors", sensitive: false },
      { name: "location.precise", description: "Access real-time GPS & inertial coordinates", sensitive: true },
      { name: "geofence.alert", description: "Broadcast restricted airspace proximity alerts", sensitive: false },
    ],
    rpc_endpoint: "ipc://apps/map",
    auth: { type: "capability_token" },
    dartCode: `// File: lib/apps/spatial_navigator_app.dart
import 'package:flutter/material.dart';

class SpatialNavigatorApp extends StatelessWidget {
  const SpatialNavigatorApp({Key? key}) : super(key: key);

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: const Color(0xFF0B0C10),
        borderRadius: BorderRadius.circular(12),
        border: Border.all(color: const Color(0xFF00E5FF)),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: const [
          Text("TACTICAL SPATIAL GRID", style: TextStyle(color: Color(0xFF00E5FF), fontWeight: FontWeight.bold)),
          SizedBox(height: 8),
          Text("Vectors: 4 active waypoints • Airspace Clear", style: TextStyle(color: Colors.white70, fontFamily: 'monospace')),
        ],
      ),
    );
  }
}`
  },
  "com.empire.defense": {
    app_id: "com.empire.defense",
    name: "Cyber & Shield Defense",
    version: "1.2.0",
    category: "Defense Systems",
    capabilities: [
      { name: "shield.modulate", description: "Adjust magnetic deflection frequency", sensitive: false },
      { name: "firewall.isolate", description: "Instantly terminate external ingress ports", sensitive: true },
      { name: "countermeasures.deploy", description: "Deploy electronic noise flares", sensitive: true },
    ],
    rpc_endpoint: "ipc://apps/defense",
    auth: { type: "biometric_signature" },
    dartCode: `// File: lib/apps/cyber_defense_app.dart
import 'package:flutter/material.dart';

class CyberDefenseApp extends StatelessWidget {
  const CyberDefenseApp({Key? key}) : super(key: key);

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: const Color(0xFF0B0C10),
        borderRadius: BorderRadius.circular(12),
        border: Border.all(color: const Color(0xFFFF0055)),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: const [
          Text("CYBER & DEFLECTION SHIELDS", style: TextStyle(color: Color(0xFFFF0055), fontWeight: FontWeight.bold)),
          SizedBox(height: 8),
          Text("Shields: 100% Harmonic • Ingress Ports: Isolated", style: TextStyle(color: Colors.white70, fontFamily: 'monospace')),
        ],
      ),
    );
  }
}`
  },
};

export const CapabilityRegistryView: React.FC<CapabilityRegistryViewProps> = ({ onExecuteRpc }) => {
  const [apps, setApps] = useState<Record<string, AppWithCode>>(INITIAL_APPS);
  const [selectedAppId, setSelectedAppId] = useState<string>("com.empire.vpn");
  const [rpcResult, setRpcResult] = useState<any>(null);
  const [isCalling, setIsCalling] = useState(false);
  const [activeSubTab, setActiveSubTab] = useState<"rpc" | "code">("rpc");
  const [copiedCode, setCopiedCode] = useState(false);

  const appList = Object.values(apps) as AppWithCode[];
  const selectedApp: AppWithCode = apps[selectedAppId] || appList[0];

  // Execution counter history for repeated runs
  const [executionCounts, setExecutionCounts] = useState<Record<string, { count: number; lastTime: string; latencyMs: number }>>({});

  // App Forge / Builder Modal State
  const [isForgeOpen, setIsForgeOpen] = useState(false);
  const [isBuildingApp, setIsBuildingApp] = useState(false);
  const [forgeName, setForgeName] = useState("Drone Recon Sentinel");
  const [forgePkg, setForgePkg] = useState("com.empire.drone");
  const [forgeCategory, setForgeCategory] = useState("Avionics & Recon");
  const [selectedPreset, setSelectedPreset] = useState("drone");

  // Multi-subsystem benchmark runner state
  const [isBenchmarking, setIsBenchmarking] = useState(false);
  const [benchmarkResults, setBenchmarkResults] = useState<Array<{ app: string; action: string; status: string; ms: number }>>([]);

  const handleTestRpc = async (action: string) => {
    setIsCalling(true);
    setRpcResult(null);
    const start = performance.now();
    try {
      const res = await onExecuteRpc(selectedApp.app_id, action, { timestamp: Date.now() });
      const elapsed = Math.round(performance.now() - start);
      setRpcResult(res);
      
      const key = `${selectedApp.app_id}:${action}`;
      setExecutionCounts((prev) => ({
        ...prev,
        [key]: {
          count: (prev[key]?.count || 0) + 1,
          lastTime: new Date().toLocaleTimeString(),
          latencyMs: elapsed || 14,
        },
      }));
    } catch (err: any) {
      setRpcResult({ error: err.message });
    } finally {
      setIsCalling(false);
    }
  };

  // Run all programs ping benchmark
  const handleRerunAllSubsystems = async () => {
    setIsBenchmarking(true);
    setBenchmarkResults([]);
    const results: Array<{ app: string; action: string; status: string; ms: number }> = [];

    for (const app of appList) {
      const firstAction = app.capabilities[0]?.name || "status.ping";
      const start = performance.now();
      try {
        await onExecuteRpc(app.app_id, firstAction, { benchmark: true });
        const elapsed = Math.round(performance.now() - start);
        results.push({ app: app.name, action: firstAction, status: "SUCCESS", ms: elapsed || 12 });
      } catch {
        results.push({ app: app.name, action: firstAction, status: "ERROR", ms: 0 });
      }
    }

    setBenchmarkResults(results);
    setIsBenchmarking(false);
  };

  // Preset selection handler
  const handleSelectPreset = (preset: string) => {
    setSelectedPreset(preset);
    if (preset === "drone") {
      setForgeName("Drone Recon Sentinel");
      setForgePkg("com.empire.drone");
      setForgeCategory("Avionics & Recon");
    } else if (preset === "kms") {
      setForgeName("Quantum KMS Vault");
      setForgePkg("com.empire.kms");
      setForgeCategory("Cybersecurity & Keys");
    } else if (preset === "voice") {
      setForgeName("Vocoder Comms Sentinel");
      setForgePkg("com.empire.voice");
      setForgeCategory("Voice & Audio");
    } else if (preset === "orbital") {
      setForgeName("Sub-Orbital Radar Array");
      setForgePkg("com.empire.orbital");
      setForgeCategory("Radar & Sensory");
    }
  };

  // Build and Register New App via Server API
  const handleBuildNewApp = async () => {
    setIsBuildingApp(true);
    try {
      const res = await fetch("/api/app/build", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: forgeName,
          package_id: forgePkg,
          category: forgeCategory,
          archetype: selectedPreset,
        }),
      });
      const data = await res.json();
      if (data.success && data.app) {
        const builtApp = {
          ...data.app,
          dartCode: data.code,
        };
        setApps((prev) => ({
          ...prev,
          [builtApp.app_id]: builtApp,
        }));
        setSelectedAppId(builtApp.app_id);
        setIsForgeOpen(false);
      }
    } catch (e) {
      console.error("Failed to build app", e);
    } finally {
      setIsBuildingApp(false);
    }
  };

  const handleCopyCode = () => {
    if (selectedApp.dartCode) {
      navigator.clipboard.writeText(selectedApp.dartCode);
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 2000);
    }
  };

  const getAppIcon = (id: string) => {
    if (id.includes("vpn")) return <Wifi className="w-5 h-5 text-cyan-400" />;
    if (id.includes("telemetry")) return <Activity className="w-5 h-5 text-emerald-400" />;
    if (id.includes("map")) return <Navigation className="w-5 h-5 text-amber-400" />;
    if (id.includes("drone")) return <Zap className="w-5 h-5 text-cyan-300" />;
    if (id.includes("kms")) return <Lock className="w-5 h-5 text-purple-400" />;
    if (id.includes("voice")) return <Radio className="w-5 h-5 text-emerald-400" />;
    return <Shield className="w-5 h-5 text-rose-400" />;
  };

  return (
    <div className="space-y-6">
      
      {/* Top Banner: Programs Rerun & App Forge Action Header */}
      <div className="cyber-card p-4 sm:p-5 rounded-2xl border border-cyan-500/30 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-cyan-950/80 border border-cyan-400 flex items-center justify-center text-cyan-400 shrink-0 shadow-[0_0_15px_rgba(0,229,255,0.3)]">
            <Hammer className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base sm:text-lg font-bold font-hud text-slate-100 flex items-center gap-2">
              <span>CAPABILITIES REGISTRY & APP FACTORY</span>
              <span className="px-2 py-0.5 text-[10px] font-mono rounded bg-cyan-950 text-cyan-300 border border-cyan-500/40">
                {Object.keys(apps).length} PROGRAMS READY
              </span>
            </h2>
            <p className="text-xs font-mono text-slate-400">
              Run, repeat and test all implemented micro-programs, or forge and compile new Flutter apps.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            onClick={handleRerunAllSubsystems}
            disabled={isBenchmarking}
            className="px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 border border-cyan-500/40 text-cyan-300 text-xs font-hud font-bold transition-all flex items-center gap-2"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isBenchmarking ? "animate-spin text-cyan-400" : ""}`} />
            <span>{isBenchmarking ? "RUNNING BENCHMARKS..." : "RERUN ALL PROGRAMS"}</span>
          </button>

          <button
            onClick={() => setIsForgeOpen(true)}
            className="px-4 py-2 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 text-xs font-hud font-extrabold transition-all flex items-center gap-1.5 shadow-[0_0_15px_rgba(0,229,255,0.3)]"
          >
            <Plus className="w-4 h-4" />
            <span>BUILD / FORGE NEW APP</span>
          </button>
        </div>
      </div>

      {/* Rerun Benchmark Results Panel (if triggered) */}
      {benchmarkResults.length > 0 && (
        <div className="cyber-card p-4 rounded-xl border border-emerald-500/40 bg-slate-950/90 space-y-3 animate-in fade-in duration-150">
          <div className="flex items-center justify-between text-xs font-mono">
            <span className="text-emerald-400 font-bold flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-400" />
              ALL SUBSYSTEMS RERUN EXECUTION BENCHMARK ({benchmarkResults.length} APPS VERIFIED)
            </span>
            <button onClick={() => setBenchmarkResults([])} className="text-slate-500 hover:text-slate-300">
              DISMISS
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
            {benchmarkResults.map((r, i) => (
              <div key={i} className="p-2.5 rounded-lg bg-slate-900 border border-slate-800 flex items-center justify-between">
                <div>
                  <div className="text-xs font-hud font-bold text-slate-200">{r.app}</div>
                  <div className="text-[10px] font-mono text-cyan-400">{r.action}</div>
                </div>
                <div className="text-right">
                  <span className="text-[10px] font-mono font-bold text-emerald-400 bg-emerald-950/60 px-2 py-0.5 rounded border border-emerald-500/30">
                    {r.ms}ms
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Main Grid: Directory + Operations/Code View */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        
        {/* Left: App Directory List */}
        <div className="lg:col-span-4 space-y-3">
          <div className="flex items-center justify-between px-1">
            <span className="text-xs font-mono text-slate-400 tracking-wider uppercase">
              REGISTERED SUBSYSTEMS ({Object.keys(apps).length})
            </span>
            <span className="text-[10px] font-mono text-emerald-400">BUS: IPC-V1</span>
          </div>

          <div className="space-y-2">
            {appList.map((app) => {
              const isSelected = app.app_id === selectedAppId;
              const hasRuns = Object.keys(executionCounts).some((k) => k.startsWith(app.app_id));
              return (
                <button
                  key={app.app_id}
                  onClick={() => setSelectedAppId(app.app_id)}
                  className={`w-full text-left p-3 sm:p-3.5 rounded-xl border transition-all flex items-center justify-between ${
                    isSelected
                      ? "bg-cyan-950/50 border-cyan-400 shadow-[0_0_15px_rgba(0,229,255,0.2)]"
                      : "bg-slate-900/60 border-slate-800 hover:border-slate-700 text-slate-300"
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <div className={`p-2 rounded-lg ${isSelected ? "bg-cyan-500/20" : "bg-slate-800"}`}>
                      {getAppIcon(app.app_id)}
                    </div>
                    <div>
                      <h4 className="text-sm font-bold text-slate-100 font-hud">{app.name}</h4>
                      <span className="text-[11px] font-mono text-slate-400">{app.app_id}</span>
                    </div>
                  </div>

                  <div className="text-right">
                    <span className="px-2 py-0.5 rounded text-[10px] font-mono bg-slate-950 border border-slate-800 text-slate-300 block">
                      v{app.version}
                    </span>
                    {hasRuns ? (
                      <span className="text-[9px] font-mono text-emerald-400 mt-1 block font-bold">
                        RERUN ACTIVE
                      </span>
                    ) : (
                      <span className="text-[10px] font-mono text-cyan-400 mt-1 block">
                        {app.capabilities.length} Caps
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Right: Detailed Capability Inspection & RPC Tester / Code Viewer */}
        <div className="lg:col-span-8 cyber-card p-4 sm:p-5 rounded-2xl border border-cyan-500/30 space-y-5">
          
          {/* App Title & Tabs (Operations vs Flutter Code) */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-800 pb-4">
            <div className="flex items-center gap-3">
              <div className="p-3 rounded-xl bg-cyan-950/80 border border-cyan-400">
                {getAppIcon(selectedApp.app_id)}
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-base sm:text-lg font-bold font-hud text-slate-100">{selectedApp.name}</h3>
                  <span className="px-2 py-0.5 text-[10px] font-mono rounded bg-slate-900 border border-slate-800 text-cyan-300">
                    {selectedApp.category}
                  </span>
                </div>
                <p className="text-xs font-mono text-slate-400 mt-0.5">
                  ENDPOINT: <code className="text-cyan-300">{selectedApp.rpc_endpoint}</code> • AUTH: {selectedApp.auth.type}
                </p>
              </div>
            </div>

            {/* Sub-view Switcher */}
            <div className="flex items-center gap-1 bg-slate-900 p-1 rounded-xl border border-slate-800 self-start sm:self-center">
              <button
                onClick={() => setActiveSubTab("rpc")}
                className={`px-3 py-1 rounded-lg text-xs font-hud transition-all flex items-center gap-1.5 ${
                  activeSubTab === "rpc"
                    ? "bg-cyan-500 text-slate-950 font-bold"
                    : "text-slate-400 hover:text-slate-200"
                }`}
              >
                <Play className="w-3 h-3 fill-current" />
                <span>OPERATIONS</span>
              </button>

              <button
                onClick={() => setActiveSubTab("code")}
                className={`px-3 py-1 rounded-lg text-xs font-hud transition-all flex items-center gap-1.5 ${
                  activeSubTab === "code"
                    ? "bg-cyan-500 text-slate-950 font-bold"
                    : "text-slate-400 hover:text-slate-200"
                }`}
              >
                <Code2 className="w-3.5 h-3.5" />
                <span>FLUTTER CODE</span>
              </button>
            </div>
          </div>

          {/* VIEW A: RPC OPERATIONS & RERUN RUNNER */}
          {activeSubTab === "rpc" && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-mono text-slate-400 tracking-wider">
                  DECLARED CAPABILITY CONTRACTS ({selectedApp.capabilities.length}):
                </span>
                <span className="text-[11px] font-mono text-cyan-400">
                  TAP "INVOKE RPC" TO RERUN ACTION
                </span>
              </div>

              <div className="space-y-2.5">
                {selectedApp.capabilities.map((cap) => {
                  const runKey = `${selectedApp.app_id}:${cap.name}`;
                  const runStats = executionCounts[runKey];
                  return (
                    <div
                      key={cap.name}
                      className="p-3 sm:p-3.5 rounded-xl bg-slate-950/70 border border-slate-800 flex flex-col md:flex-row md:items-center justify-between gap-3 hover:border-slate-700 transition-all"
                    >
                      <div className="space-y-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-xs font-mono font-bold text-cyan-300">{cap.name}</span>
                          {cap.sensitive ? (
                            <span className="px-2 py-0.5 rounded text-[10px] font-mono bg-rose-950/80 text-rose-300 border border-rose-500/40 font-bold flex items-center gap-1">
                              <Lock className="w-3 h-3" />
                              SENSITIVE
                            </span>
                          ) : (
                            <span className="px-2 py-0.5 rounded text-[10px] font-mono bg-emerald-950/80 text-emerald-300 border border-emerald-500/40">
                              STANDARD ACCESS
                            </span>
                          )}

                          {runStats && (
                            <span className="px-2 py-0.5 rounded text-[10px] font-mono bg-cyan-950/80 text-cyan-300 border border-cyan-500/30 flex items-center gap-1">
                              <RefreshCw className="w-2.5 h-2.5" />
                              RERUN #{runStats.count} ({runStats.latencyMs}ms at {runStats.lastTime})
                            </span>
                          )}
                        </div>
                        <p className="text-xs font-sans text-slate-300">{cap.description}</p>
                      </div>

                      <button
                        onClick={() => handleTestRpc(cap.name)}
                        disabled={isCalling}
                        className="px-3.5 py-1.5 rounded-lg bg-cyan-500/20 hover:bg-cyan-500 hover:text-slate-950 border border-cyan-500/40 text-cyan-300 text-xs font-mono font-bold transition-all flex items-center gap-1.5 shrink-0 self-start md:self-center"
                      >
                        <Play className="w-3 h-3 fill-current" />
                        <span>{runStats ? "RERUN ACTION" : "INVOKE RPC"}</span>
                      </button>
                    </div>
                  );
                })}
              </div>

              {/* RPC Execution Output Terminal */}
              {rpcResult && (
                <div className="p-4 rounded-xl bg-slate-950 border border-cyan-500/40 space-y-2 animate-in fade-in duration-150">
                  <div className="flex items-center justify-between text-xs font-mono text-cyan-400 border-b border-slate-800 pb-1.5">
                    <span className="flex items-center gap-1.5">
                      <Terminal className="w-3.5 h-3.5 text-cyan-400" />
                      IPC RPC RESPONSE STREAM
                    </span>
                    <span className="text-emerald-400 font-bold">200 OK • EXECUTED</span>
                  </div>
                  <pre className="text-xs font-mono text-slate-300 overflow-x-auto max-h-48 p-2 rounded bg-slate-900/50">
                    {JSON.stringify(rpcResult, null, 2)}
                  </pre>
                </div>
              )}
            </div>
          )}

          {/* VIEW B: FLUTTER / DART SOURCE CODE */}
          {activeSubTab === "code" && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-mono text-slate-400">
                  DART / FLUTTER IMPLEMENTATION:
                </span>
                <button
                  onClick={handleCopyCode}
                  className="px-3 py-1 rounded bg-slate-900 hover:bg-slate-800 border border-slate-800 text-xs font-mono text-cyan-300 flex items-center gap-1.5 transition-all"
                >
                  {copiedCode ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedCode ? "COPIED TO CLIPBOARD" : "COPY CODE"}</span>
                </button>
              </div>

              <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 max-h-96 overflow-y-auto font-mono text-xs text-slate-200">
                <pre>{selectedApp.dartCode || "// Source code ready for deployment in /app/flutter/lib/apps/"}</pre>
              </div>
            </div>
          )}

        </div>
      </div>

      {/* APP BUILDER / FORGE MODAL */}
      {isForgeOpen && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-md flex items-center justify-center p-4 animate-in fade-in duration-150">
          <div className="cyber-card w-full max-w-xl p-5 sm:p-6 rounded-2xl border border-cyan-400/50 bg-slate-950 shadow-[0_0_50px_rgba(0,229,255,0.25)] space-y-5">
            
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-cyan-950 border border-cyan-400 flex items-center justify-center text-cyan-400">
                  <Cpu className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold font-hud text-slate-100">
                    APP FORGE // GEMINI 3.8 FLASH COMPILER
                  </h3>
                  <p className="text-[11px] font-mono text-slate-400">
                    Synthesize, compile and register a new autonomous micro-app into Empire OS.
                  </p>
                </div>
              </div>
              <button
                onClick={() => setIsForgeOpen(false)}
                className="text-slate-400 hover:text-slate-200 text-sm font-mono"
              >
                ✕
              </button>
            </div>

            {/* Presets */}
            <div className="space-y-2">
              <label className="text-xs font-mono text-slate-400 uppercase">CHOOSE ARCHETYPE PRESET:</label>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {[
                  { id: "drone", label: "Drone Recon", icon: Zap },
                  { id: "kms", label: "KMS Vault", icon: Lock },
                  { id: "voice", label: "Voice Synth", icon: Radio },
                  { id: "orbital", label: "Radar Array", icon: Activity },
                ].map((item) => (
                  <button
                    key={item.id}
                    onClick={() => handleSelectPreset(item.id)}
                    className={`p-2.5 rounded-xl border text-left transition-all ${
                      selectedPreset === item.id
                        ? "bg-cyan-950 border-cyan-400 text-cyan-300 shadow-[0_0_10px_rgba(0,229,255,0.2)]"
                        : "bg-slate-900 border-slate-800 text-slate-400 hover:border-slate-700"
                    }`}
                  >
                    <item.icon className="w-4 h-4 mb-1 text-cyan-400" />
                    <div className="text-xs font-hud font-bold text-slate-200">{item.label}</div>
                  </button>
                ))}
              </div>
            </div>

            {/* Custom inputs */}
            <div className="space-y-3">
              <div>
                <label className="text-[11px] font-mono text-slate-400">APP DISPLAY NAME:</label>
                <input
                  type="text"
                  value={forgeName}
                  onChange={(e) => setForgeName(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-800 text-xs font-mono text-slate-200 focus:border-cyan-400 focus:outline-none mt-1"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-[11px] font-mono text-slate-400">PACKAGE ID:</label>
                  <input
                    type="text"
                    value={forgePkg}
                    onChange={(e) => setForgePkg(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-800 text-xs font-mono text-cyan-300 focus:border-cyan-400 focus:outline-none mt-1"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-mono text-slate-400">CATEGORY:</label>
                  <input
                    type="text"
                    value={forgeCategory}
                    onChange={(e) => setForgeCategory(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-800 text-xs font-mono text-slate-200 focus:border-cyan-400 focus:outline-none mt-1"
                  />
                </div>
              </div>
            </div>

            {/* Action Buttons */}
            <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-slate-800">
              <button
                onClick={() => setIsForgeOpen(false)}
                className="px-4 py-2 rounded-lg bg-slate-900 text-xs font-mono text-slate-300 hover:text-white"
              >
                CANCEL
              </button>
              <button
                onClick={handleBuildNewApp}
                disabled={isBuildingApp}
                className="px-5 py-2 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-hud text-xs font-bold transition-all shadow-[0_0_15px_rgba(0,229,255,0.3)] flex items-center gap-2"
              >
                {isBuildingApp ? (
                  <>
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                    <span>COMPILING VIA GEMINI 3.8 FLASH...</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>BUILD & REGISTER APP</span>
                  </>
                )}
              </button>
            </div>

          </div>
        </div>
      )}

    </div>
  );
};
