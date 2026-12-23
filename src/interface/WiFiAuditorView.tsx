// File: src/interface/WiFiAuditorView.tsx
import React, { useState, useEffect } from "react";
import {
  Wifi,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Radio,
  RefreshCw,
  Cpu,
  Search,
  Lock,
  Unlock,
  AlertTriangle,
  Zap,
  KeyRound,
  FileText,
  Copy,
  Check,
  Terminal,
  Server,
  Activity,
  ArrowRight,
  Filter,
  Flame,
  Layers,
  Crosshair
} from "lucide-react";
import { 
  WiFiTargetNetwork, 
  WirelessInterfaceTelemetry, 
  AISecurityAssessmentReport 
} from "../../industry/netsec/types";

interface WiFiAuditorViewProps {
  onNavigateToModule?: (moduleKey: string) => void;
}

export const WiFiAuditorView: React.FC<WiFiAuditorViewProps> = ({ onNavigateToModule }) => {
  // Interface & Scanner State
  const [interfaceData, setInterfaceData] = useState<WirelessInterfaceTelemetry | null>(null);
  const [networks, setNetworks] = useState<WiFiTargetNetwork[]>([]);
  const [selectedBssid, setSelectedBssid] = useState<string | null>(null);
  const [isScanning, setIsScanning] = useState(false);
  const [filterBand, setFilterBand] = useState<"ALL" | "2.4GHz" | "5GHz">("ALL");
  const [filterSecurity, setFilterSecurity] = useState<"ALL" | "VULNERABLE" | "WPA3" | "WPA2" | "OPEN">("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  
  // AI Security Assessment State
  const [aiEngineChoice, setAiEngineChoice] = useState<"claude_fable" | "ollama_local">("claude_fable");
  const [isAuditing, setIsAuditing] = useState(false);
  const [activeReport, setActiveReport] = useState<AISecurityAssessmentReport | null>(null);
  const [auditLog, setAuditLog] = useState<string>("SYSTEM: Wireless interface wlan0 detected. Ready for spectrum audit.");
  const [isSniffingHandshake, setIsSniffingHandshake] = useState(false);
  const [copiedRules, setCopiedRules] = useState(false);

  // Fetch initial telemetry and scan
  useEffect(() => {
    fetchInterfaceStatus();
    runAirSpectrumScan();
  }, []);

  const fetchInterfaceStatus = async () => {
    try {
      const res = await fetch("/api/netsec/interface");
      if (res.ok) {
        const data = await res.json();
        setInterfaceData(data);
      }
    } catch (err) {
      console.error("Failed to load wlan0 status:", err);
    }
  };

  const runAirSpectrumScan = async () => {
    setIsScanning(true);
    setAuditLog("SPECTRUM SCAN: Passive beacon listening active on wlan0 (channels 1-149)...");
    try {
      const res = await fetch("/api/netsec/scan");
      if (res.ok) {
        const data = await res.json();
        setNetworks(data);
        if (data.length > 0 && !selectedBssid) {
          setSelectedBssid(data[0].bssid);
        }
        setAuditLog(`SPECTRUM SCAN: Acquired ${data.length} BSSIDs across 2.4GHz/5GHz bands.`);
      }
    } catch (err) {
      console.error("Scan error:", err);
      setAuditLog("SCAN ERROR: Unable to reach wlan0 interface daemon.");
    } finally {
      setIsScanning(false);
    }
  };

  const handleToggleMode = async () => {
    if (!interfaceData) return;
    const newMode = interfaceData.mode === "MANAGED" ? "MONITOR" : "MANAGED";
    setAuditLog(`INTERFACE RECONFIG: Switching wlan0 to ${newMode} mode...`);
    try {
      const res = await fetch("/api/netsec/interface", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode: newMode }),
      });
      if (res.ok) {
        const data = await res.json();
        setInterfaceData(data);
        setAuditLog(`INTERFACE ACTIVE: wlan0 is now in ${newMode} mode.`);
      }
    } catch (err) {
      console.error("Failed to toggle mode:", err);
    }
  };

  const handleCaptureHandshake = async (bssid: string) => {
    setIsSniffingHandshake(true);
    setAuditLog(`EAPOL SNIFFER: Listening for 4-way key exchange on BSSID: ${bssid}...`);
    try {
      const res = await fetch("/api/netsec/handshake", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ bssid }),
      });
      if (res.ok) {
        const data = await res.json();
        setAuditLog(`ACK [HANDSHAKE]: ${data.status} for ${bssid}`);
        // Refresh target
        runAirSpectrumScan();
      }
    } catch (err) {
      console.error("Handshake capture error:", err);
    } finally {
      setIsSniffingHandshake(false);
    }
  };

  const handleRunAiAudit = async (targetBssid: string) => {
    setIsAuditing(true);
    const engineLabel = aiEngineChoice === "claude_fable" ? "Claude Fable Engine" : "Ollama Local AI";
    setAuditLog(`QUANTIX AI: Routing wireless frame telemetry of ${targetBssid} to ${engineLabel}...`);

    try {
      const res = await fetch("/api/netsec/audit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          bssid: targetBssid,
          engineChoice: aiEngineChoice,
        }),
      });

      if (res.ok) {
        const report: AISecurityAssessmentReport = await res.json();
        setActiveReport(report);
        setAuditLog(`AUDIT COMPLETE: Threat rating ${report.threatScore}/100 [${report.threatCategory}] via ${report.engineUsed} in ${report.latencyMs}ms.`);
      }
    } catch (err) {
      console.error("Failed to run AI audit:", err);
      setAuditLog("AUDIT FAILED: Local dual-engine bridge offline.");
    } finally {
      setIsAuditing(false);
    }
  };

  const selectedTarget = networks.find((n) => n.bssid === selectedBssid) || networks[0];

  // Filtering
  const filteredNetworks = networks.filter((net) => {
    if (filterBand !== "ALL" && net.band !== filterBand) return false;
    if (filterSecurity === "OPEN" && net.protocol !== "OPEN") return false;
    if (filterSecurity === "WPA3" && !net.protocol.startsWith("WPA3")) return false;
    if (filterSecurity === "WPA2" && !net.protocol.startsWith("WPA2")) return false;
    if (filterSecurity === "VULNERABLE") {
      const isVuln = net.wps === "PIN_VULNERABLE" || net.protocol === "WEP" || net.protocol === "OPEN" || net.isRogueApSuspect;
      if (!isVuln) return false;
    }
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      return net.ssid.toLowerCase().includes(q) || net.bssid.toLowerCase().includes(q) || net.vendor.toLowerCase().includes(q);
    }
    return true;
  });

  const getSecurityBadgeColor = (protocol: string, wps: string, isRogue?: boolean) => {
    if (isRogue) return "bg-red-950 text-red-400 border-red-500/60";
    if (protocol === "WEP" || wps === "PIN_VULNERABLE") return "bg-red-950/80 text-red-300 border-red-500/40";
    if (protocol === "OPEN") return "bg-amber-950/80 text-amber-300 border-amber-500/40";
    if (protocol.startsWith("WPA3")) return "bg-emerald-950/80 text-emerald-300 border-emerald-500/40";
    return "bg-cyan-950/80 text-cyan-300 border-cyan-500/40";
  };

  return (
    <div className="space-y-6">
      {/* Top Header Card */}
      <div className="cyber-card p-5 rounded-2xl border border-cyan-500/30 bg-slate-950/80 shadow-[0_0_30px_rgba(0,229,255,0.08)]">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2.5">
              <div className="p-2 rounded-xl bg-cyan-950/90 text-cyan-400 border border-cyan-500/40 shadow-[0_0_15px_rgba(0,229,255,0.3)]">
                <Wifi className="w-6 h-6" />
              </div>
              <div>
                <h2 className="text-lg sm:text-xl font-hud font-black text-slate-100 flex items-center gap-2">
                  <span>NETWORK SECURITY & WI-FI AUDITING MODULE</span>
                  <span className="px-2 py-0.5 rounded text-[10px] font-mono bg-cyan-950 text-cyan-300 border border-cyan-500/40">
                    industry/netsec
                  </span>
                </h2>
                <p className="text-xs font-mono text-slate-400">
                  Hardware RF bridge for wlan0 • Spectrum reconnaissance • Dual-Engine (Claude Fable / Ollama) AI threat evaluation
                </p>
              </div>
            </div>
          </div>

          {/* Quick Actions & Runner Telemetry */}
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              onClick={runAirSpectrumScan}
              disabled={isScanning}
              className="px-4 py-2.5 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-hud text-xs font-bold transition-all shadow-[0_0_15px_rgba(0,229,255,0.4)] flex items-center gap-2 disabled:opacity-50 min-h-[40px]"
            >
              <RefreshCw className={`w-4 h-4 ${isScanning ? "animate-spin" : ""}`} />
              <span>{isScanning ? "LISTENING BEACONS..." : "SCAN AIR SPECTRUM"}</span>
            </button>

            <button
              onClick={handleToggleMode}
              className={`px-3.5 py-2.5 rounded-xl font-hud text-xs font-bold transition-all border flex items-center gap-1.5 min-h-[40px] ${
                interfaceData?.mode === "MONITOR"
                  ? "bg-purple-950 text-purple-200 border-purple-500 shadow-[0_0_15px_rgba(168,85,247,0.4)]"
                  : "bg-slate-900 hover:bg-slate-800 text-slate-300 border-slate-700"
              }`}
            >
              <Radio className="w-4 h-4 text-purple-400" />
              <span>MODE: {interfaceData?.mode || "MANAGED"}</span>
            </button>
          </div>
        </div>

        {/* Interface Hardware Telemetry Grid */}
        {interfaceData && (
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-3 mt-4 pt-4 border-t border-slate-800/80">
            <div className="p-2.5 rounded-xl bg-slate-900/60 border border-slate-800">
              <span className="text-[10px] font-mono text-slate-400 block">NIC INTERFACE</span>
              <span className="text-xs font-mono font-bold text-cyan-300">{interfaceData.interfaceName}</span>
            </div>
            <div className="p-2.5 rounded-xl bg-slate-900/60 border border-slate-800">
              <span className="text-[10px] font-mono text-slate-400 block">INTERFACE MAC</span>
              <span className="text-xs font-mono font-bold text-slate-200">{interfaceData.macAddress}</span>
            </div>
            <div className="p-2.5 rounded-xl bg-slate-900/60 border border-slate-800">
              <span className="text-[10px] font-mono text-slate-400 block">KERNEL DRIVER</span>
              <span className="text-xs font-mono font-bold text-emerald-400 truncate block" title={interfaceData.driver}>
                {interfaceData.driver}
              </span>
            </div>
            <div className="p-2.5 rounded-xl bg-slate-900/60 border border-slate-800">
              <span className="text-[10px] font-mono text-slate-400 block">TX POWER</span>
              <span className="text-xs font-mono font-bold text-slate-200">{interfaceData.txPowerDbm} dBm (100mW)</span>
            </div>
            <div className="p-2.5 rounded-xl bg-slate-900/60 border border-slate-800">
              <span className="text-[10px] font-mono text-slate-400 block">RX / TX FRAMES</span>
              <span className="text-xs font-mono font-bold text-cyan-400">
                {(interfaceData.rxPackets / 1000).toFixed(1)}k / {(interfaceData.txPackets / 1000).toFixed(1)}k
              </span>
            </div>
            <div className="p-2.5 rounded-xl bg-slate-900/60 border border-slate-800">
              <span className="text-[10px] font-mono text-slate-400 block">DEAUTH ANOMALIES</span>
              <span className="text-xs font-mono font-bold text-rose-400 flex items-center gap-1">
                <AlertTriangle className="w-3.5 h-3.5 text-rose-400" />
                {interfaceData.deauthFramesDetected} DETECTED
              </span>
            </div>
          </div>
        )}
      </div>

      {/* Main Two-Column Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        
        {/* Left Column: Network Scanner & BSSID Target Catalog (7 cols) */}
        <div className="lg:col-span-7 space-y-4">
          
          {/* Controls & Filters */}
          <div className="cyber-card p-3 rounded-xl border border-slate-800 flex flex-wrap items-center justify-between gap-3">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search SSID, BSSID MAC, or vendor..."
                className="w-full pl-8 pr-3 py-1.5 rounded-lg bg-slate-900 border border-slate-800 text-xs font-mono text-slate-200 placeholder-slate-500 focus:outline-none focus:border-cyan-500"
              />
            </div>

            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
              {(["ALL", "2.4GHz", "5GHz"] as const).map((band) => (
                <button
                  key={band}
                  onClick={() => setFilterBand(band)}
                  className={`px-2.5 py-1 rounded text-[11px] font-mono transition-all ${
                    filterBand === band
                      ? "bg-cyan-500 text-slate-950 font-bold"
                      : "bg-slate-900 text-slate-400 hover:text-slate-200 border border-slate-800"
                  }`}
                >
                  {band}
                </button>
              ))}

              <span className="text-slate-600">|</span>

              <button
                onClick={() => setFilterSecurity(filterSecurity === "VULNERABLE" ? "ALL" : "VULNERABLE")}
                className={`px-2 py-1 rounded text-[11px] font-mono transition-all flex items-center gap-1 ${
                  filterSecurity === "VULNERABLE"
                    ? "bg-rose-950 text-rose-300 border border-rose-500 font-bold"
                    : "bg-slate-900 text-slate-400 hover:text-rose-300 border border-slate-800"
                }`}
              >
                <Flame className="w-3 h-3 text-rose-400" />
                <span>VULNERABLE</span>
              </button>
            </div>
          </div>

          {/* Target Networks List */}
          <div className="cyber-card rounded-2xl border border-slate-800 divide-y divide-slate-800/80 overflow-hidden">
            <div className="p-3 bg-slate-900/90 text-slate-400 text-[10px] font-mono font-bold flex items-center justify-between">
              <span>ACTIVE AIR-SPECTRUM TARGETS ({filteredNetworks.length})</span>
              <span>CLICK AP TO SELECT & AUDIT</span>
            </div>

            <div className="max-h-[520px] overflow-y-auto divide-y divide-slate-800/60 no-scrollbar">
              {filteredNetworks.map((net) => {
                const isSelected = net.bssid === selectedTarget?.bssid;
                return (
                  <div
                    key={net.bssid}
                    onClick={() => setSelectedBssid(net.bssid)}
                    className={`p-3.5 transition-all cursor-pointer flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                      isSelected
                        ? "bg-cyan-950/40 border-l-4 border-l-cyan-400"
                        : "hover:bg-slate-900/60"
                    }`}
                  >
                    <div className="space-y-1 min-w-[200px]">
                      <div className="flex items-center gap-2">
                        {net.protocol === "OPEN" ? (
                          <Unlock className="w-4 h-4 text-amber-400 shrink-0" />
                        ) : (
                          <Lock className="w-4 h-4 text-cyan-400 shrink-0" />
                        )}
                        <span className="font-hud font-bold text-sm text-slate-100 flex items-center gap-2">
                          {net.ssid}
                          {net.isRogueApSuspect && (
                            <span className="px-1.5 py-0.5 rounded text-[9px] font-mono bg-red-950 text-red-300 border border-red-500 font-bold animate-pulse">
                              ROGUE AP
                            </span>
                          )}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-mono text-slate-400">
                        <span className="text-cyan-400 font-bold">{net.bssid}</span>
                        <span>• Ch {net.channel} ({net.band})</span>
                        <span>• {net.vendor}</span>
                        <span>• {net.clientsConnected} clients</span>
                      </div>

                      {/* Vulnerability badges */}
                      <div className="flex flex-wrap items-center gap-1 pt-0.5">
                        {net.vulnerabilityFlags.slice(0, 2).map((flag, idx) => (
                          <span
                            key={idx}
                            className="px-1.5 py-0.2 rounded text-[9px] font-mono bg-slate-900 text-slate-300 border border-slate-800"
                          >
                            {flag}
                          </span>
                        ))}
                      </div>
                    </div>

                    {/* Signal & Security Protocol Badges */}
                    <div className="flex sm:flex-col items-end justify-between sm:justify-center gap-2 shrink-0">
                      <div className="flex items-center gap-1.5">
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-mono font-bold border ${getSecurityBadgeColor(
                            net.protocol,
                            net.wps,
                            net.isRogueApSuspect
                          )}`}
                        >
                          {net.protocol.replace(/_/g, " ")}
                        </span>
                        {net.wps === "PIN_VULNERABLE" && (
                          <span className="px-1.5 py-0.5 rounded text-[9px] font-mono bg-rose-950 text-rose-300 border border-rose-500/50 font-bold">
                            WPS PIN
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-2 text-right">
                        <div className="w-16 h-1.5 rounded-full bg-slate-800 overflow-hidden">
                          <div
                            className={`h-full rounded-full ${
                              net.rssiDbm > -55
                                ? "bg-emerald-400"
                                : net.rssiDbm > -70
                                ? "bg-cyan-400"
                                : "bg-amber-400"
                            }`}
                            style={{ width: `${net.signalPercent}%` }}
                          />
                        </div>
                        <span className="text-[11px] font-mono text-slate-300 font-bold">
                          {net.rssiDbm} dBm
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Right Column: Target Deep Inspector & Quantix AI Security Assessment (5 cols) */}
        <div className="lg:col-span-5 space-y-4">
          
          {selectedTarget ? (
            <div className="cyber-card p-5 rounded-2xl border border-cyan-500/30 bg-slate-950/90 space-y-4">
              
              {/* Selected Target Header */}
              <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                <div>
                  <span className="text-[10px] font-mono text-cyan-400 block font-bold">INSPECTED TARGET AP</span>
                  <h3 className="font-hud text-base font-black text-slate-100">{selectedTarget.ssid}</h3>
                  <span className="text-xs font-mono text-slate-400">{selectedTarget.bssid}</span>
                </div>
                <div className="text-right">
                  <span className="text-xs font-mono font-bold text-slate-200 block">CH {selectedTarget.channel}</span>
                  <span className="text-[10px] font-mono text-slate-400">{selectedTarget.frequencyMhz} MHz</span>
                </div>
              </div>

              {/* Target Telemetry Grid */}
              <div className="grid grid-cols-2 gap-2 text-xs font-mono">
                <div className="p-2 rounded-lg bg-slate-900/80 border border-slate-800">
                  <span className="text-[10px] text-slate-400 block">SECURITY PROTOCOL</span>
                  <span className="font-bold text-cyan-300">{selectedTarget.protocol}</span>
                </div>
                <div className="p-2 rounded-lg bg-slate-900/80 border border-slate-800">
                  <span className="text-[10px] text-slate-400 block">WPS STATUS</span>
                  <span className={`font-bold ${selectedTarget.wps === "PIN_VULNERABLE" ? "text-rose-400" : "text-slate-300"}`}>
                    {selectedTarget.wps}
                  </span>
                </div>
                <div className="p-2 rounded-lg bg-slate-900/80 border border-slate-800">
                  <span className="text-[10px] text-slate-400 block">HANDSHAKE STATUS</span>
                  <span className={`font-bold ${selectedTarget.handshake.includes("CAPTURED") ? "text-emerald-400" : "text-amber-400"}`}>
                    {selectedTarget.handshake}
                  </span>
                </div>
                <div className="p-2 rounded-lg bg-slate-900/80 border border-slate-800">
                  <span className="text-[10px] text-slate-400 block">SIGNAL QUALITY</span>
                  <span className="font-bold text-slate-200">{selectedTarget.rssiDbm} dBm ({selectedTarget.signalPercent}%)</span>
                </div>
              </div>

              {/* Handshake Sniffer & Deauth Buttons */}
              <div className="flex items-center gap-2">
                <button
                  onClick={() => handleCaptureHandshake(selectedTarget.bssid)}
                  disabled={isSniffingHandshake || selectedTarget.protocol === "OPEN"}
                  className="flex-1 py-2 rounded-xl bg-purple-950/80 hover:bg-purple-900 text-purple-200 border border-purple-500/40 font-hud text-xs font-bold transition-all flex items-center justify-center gap-1.5 disabled:opacity-40"
                >
                  <KeyRound className="w-3.5 h-3.5 text-purple-400" />
                  <span>{isSniffingHandshake ? "SNIFFING EAPOL..." : "CAPTURE 4-WAY HANDSHAKE"}</span>
                </button>
              </div>

              {/* QUANTIX AI REASONING AUDIT SECTION */}
              <div className="p-4 rounded-xl bg-slate-900/90 border border-cyan-500/40 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Cpu className="w-4 h-4 text-cyan-400" />
                    <span className="font-hud text-xs font-bold text-cyan-300">QUANTIX AI SECURITY ASSESSMENT</span>
                  </div>
                  
                  {/* Dual-Engine Toggle */}
                  <div className="flex items-center gap-1 bg-slate-950 p-0.5 rounded-lg border border-slate-800 text-[10px] font-mono">
                    <button
                      onClick={() => setAiEngineChoice("claude_fable")}
                      className={`px-2 py-0.5 rounded ${
                        aiEngineChoice === "claude_fable"
                          ? "bg-purple-600 text-slate-950 font-bold"
                          : "text-slate-400 hover:text-slate-200"
                      }`}
                    >
                      CLAUDE FABLE
                    </button>
                    <button
                      onClick={() => setAiEngineChoice("ollama_local")}
                      className={`px-2 py-0.5 rounded ${
                        aiEngineChoice === "ollama_local"
                          ? "bg-cyan-500 text-slate-950 font-bold"
                          : "text-slate-400 hover:text-slate-200"
                      }`}
                    >
                      OLLAMA
                    </button>
                  </div>
                </div>

                <p className="text-[11px] font-mono text-slate-400">
                  Routes {selectedTarget.ssid} beacon frames, WPS PIN entropy, and cipher suites through our modular dual-engine dispatcher.
                </p>

                <button
                  onClick={() => handleRunAiAudit(selectedTarget.bssid)}
                  disabled={isAuditing}
                  className="w-full py-2.5 rounded-xl bg-gradient-to-r from-cyan-500 to-purple-600 hover:from-cyan-400 hover:to-purple-500 text-slate-950 font-hud text-xs font-black tracking-wider transition-all shadow-[0_0_20px_rgba(0,229,255,0.3)] flex items-center justify-center gap-2 disabled:opacity-50"
                >
                  <ShieldAlert className={`w-4 h-4 ${isAuditing ? "animate-spin" : ""}`} />
                  <span>{isAuditing ? "EVALUATING WITH CLAUDE FABLE..." : "RUN QUANTIX AI SECURITY AUDIT"}</span>
                </button>
              </div>

              {/* Active Audit Report Outcome */}
              {activeReport && activeReport.targetBssid === selectedTarget.bssid && (
                <div className="space-y-3 pt-2 border-t border-slate-800">
                  
                  {/* Threat Rating Header */}
                  <div className="p-3 rounded-xl bg-slate-900 border border-slate-800 flex items-center justify-between">
                    <div>
                      <span className="text-[10px] font-mono text-slate-400 block">THREAT SCORE CLASSIFICATION</span>
                      <div className="flex items-center gap-2">
                        <span className={`text-xl font-hud font-black ${
                          activeReport.threatScore > 75
                            ? "text-rose-400"
                            : activeReport.threatScore > 40
                            ? "text-amber-400"
                            : "text-emerald-400"
                        }`}>
                          {activeReport.threatScore} / 100
                        </span>
                        <span className="text-xs font-mono font-bold text-slate-200">
                          [{activeReport.threatCategory}]
                        </span>
                      </div>
                    </div>
                    <span className="px-2 py-1 rounded text-[10px] font-mono bg-purple-950 text-purple-300 border border-purple-500/40">
                      {activeReport.engineUsed}
                    </span>
                  </div>

                  {/* Vulnerability Vectors List */}
                  <div className="space-y-2">
                    <span className="text-[10px] font-mono text-slate-400 uppercase font-bold">
                      IDENTIFIED VECTORS ({activeReport.vectors.length})
                    </span>
                    {activeReport.vectors.map((vec) => (
                      <div
                        key={vec.id}
                        className="p-2.5 rounded-lg bg-slate-900/70 border border-slate-800 text-xs font-mono space-y-1"
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-bold text-slate-200">{vec.title}</span>
                          <span
                            className={`px-1.5 py-0.2 rounded text-[9px] font-bold ${
                              vec.severity === "CRITICAL"
                                ? "bg-rose-950 text-rose-400 border border-rose-500/50"
                                : vec.severity === "HIGH"
                                ? "bg-amber-950 text-amber-400 border border-amber-500/50"
                                : "bg-cyan-950 text-cyan-400 border border-cyan-500/50"
                            }`}
                          >
                            {vec.severity}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-400">{vec.description}</p>
                        <p className="text-[11px] text-emerald-400 font-medium">FIX: {vec.remediation}</p>
                      </div>
                    ))}
                  </div>

                  {/* Hardening Checklist */}
                  <div className="p-3 rounded-xl bg-slate-900/60 border border-slate-800 space-y-1.5">
                    <span className="text-[10px] font-mono text-slate-400 font-bold block uppercase">
                      HARDENING RECOMMENDATIONS
                    </span>
                    {activeReport.hardeningChecklist.map((item, idx) => (
                      <div key={idx} className="flex items-start gap-1.5 text-[11px] font-mono text-slate-300">
                        <Check className="w-3.5 h-3.5 text-cyan-400 shrink-0 mt-0.5" />
                        <span>{item}</span>
                      </div>
                    ))}
                  </div>

                  {/* Suggested Firewall & Mitigation Rules */}
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-mono text-slate-400 font-bold uppercase">
                        MITIGATION IPTABLES / FIREWALL RULES
                      </span>
                      <button
                        onClick={() => {
                          navigator.clipboard.writeText(activeReport.suggestedFirewallRules.join("\n"));
                          setCopiedRules(true);
                          setTimeout(() => setCopiedRules(false), 2000);
                        }}
                        className="text-[10px] font-mono text-cyan-400 hover:text-cyan-300 flex items-center gap-1"
                      >
                        {copiedRules ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                        <span>{copiedRules ? "COPIED" : "COPY RULES"}</span>
                      </button>
                    </div>
                    <pre className="p-2 rounded-lg bg-slate-950 border border-slate-800 text-[10px] font-mono text-slate-300 overflow-x-auto no-scrollbar">
                      {activeReport.suggestedFirewallRules.join("\n")}
                    </pre>
                  </div>

                </div>
              )}

            </div>
          ) : (
            <div className="cyber-card p-8 rounded-2xl border border-slate-800 text-center text-slate-500 font-mono text-xs">
              Select an access point from the spectrum catalog to inspect telemetry and trigger Quantix AI security audits.
            </div>
          )}

          {/* Real-time RF Audit Terminal Log */}
          <div className="cyber-card p-3 rounded-xl border border-slate-800 bg-slate-950 space-y-1 text-xs font-mono">
            <div className="flex items-center justify-between text-slate-400 text-[10px] font-bold">
              <span className="flex items-center gap-1">
                <Terminal className="w-3 h-3 text-cyan-400" />
                <span>WLAN0 RF AUDITOR TERMINAL</span>
              </span>
              <span className="text-emerald-400">IPC BUS CONNECTED</span>
            </div>
            <div className="p-2 rounded bg-slate-900/80 border border-slate-800/80 text-[11px] text-cyan-300 leading-relaxed break-words font-mono">
              {auditLog}
            </div>
          </div>

        </div>

      </div>
    </div>
  );
};
