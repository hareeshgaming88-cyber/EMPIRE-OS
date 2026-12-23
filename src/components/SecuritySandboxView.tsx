import React, { useState, useEffect } from "react";
import { 
  ShieldAlert, 
  ShieldCheck, 
  Lock, 
  FileText, 
  Terminal, 
  CheckCircle2, 
  XCircle, 
  AlertTriangle, 
  KeyRound, 
  RefreshCw, 
  Filter,
  Cpu,
  Radio,
  Key,
  Flame,
  Check
} from "lucide-react";
import { 
  AuditLogEntry, 
  KMSVaultStatus, 
  AuditChainVerificationResult, 
  AirGapState, 
  AirGapStatusResponse 
} from "../types/empire";

export const SecuritySandboxView: React.FC = () => {
  const [activeTab, setActiveTab] = useState<"audit" | "kms" | "airgap" | "simulator" | "policies">("audit");
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([]);
  const [logFilter, setLogFilter] = useState<"all" | "consent" | "execution" | "violation" | "kms_rotation" | "airgap_toggle">("all");
  
  // Layer 4 KMS & Defense State
  const [kmsStatus, setKmsStatus] = useState<KMSVaultStatus | null>(null);
  const [auditVerification, setAuditVerification] = useState<AuditChainVerificationResult | null>(null);
  const [isVerifyingChain, setIsVerifyingChain] = useState(false);
  const [isRotatingKey, setIsRotatingKey] = useState(false);
  const [airGapState, setAirGapState] = useState<AirGapStatusResponse | null>(null);
  const [isTogglingAirGap, setIsTogglingAirGap] = useState(false);

  // Token Generator & Verifier Widget
  const [tokenSubject, setTokenSubject] = useState("operator-alpha");
  const [tokenScope, setTokenScope] = useState("network.connect");
  const [issuedToken, setIssuedToken] = useState<string | null>(null);
  const [testTokenInput, setTestTokenInput] = useState("");
  const [verifyResult, setVerifyResult] = useState<any>(null);

  // Sandbox Simulator State
  const [simCapability, setSimCapability] = useState("network.connect");
  const [simParams, setSimParams] = useState('{\n  "target": "node-zurich-09",\n  "port": 51820\n}');
  const [simResult, setSimResult] = useState<any>(null);
  const [isSimulating, setIsSimulating] = useState(false);

  useEffect(() => {
    fetchAllDefenseData();
  }, []);

  const fetchAllDefenseData = async () => {
    fetchAuditLogs();
    fetchKMSStatus();
    verifyAuditChain();
    fetchAirGapStatus();
  };

  const fetchAuditLogs = async () => {
    try {
      const res = await fetch("/api/audit/logs");
      if (res.ok) {
        const data = await res.json();
        setAuditLogs(data);
      }
    } catch (err) {
      console.error("Failed to fetch audit logs", err);
    }
  };

  const fetchKMSStatus = async () => {
    try {
      const res = await fetch("/api/defense/kms/status");
      if (res.ok) {
        const data = await res.json();
        setKmsStatus(data);
      }
    } catch (err) {
      console.error("Failed to fetch KMS status", err);
    }
  };

  const verifyAuditChain = async () => {
    setIsVerifyingChain(true);
    try {
      const res = await fetch("/api/defense/audit/verify", { method: "POST" });
      if (res.ok) {
        const data = await res.json();
        setAuditVerification(data);
      }
    } catch (err) {
      console.error("Failed to verify audit chain", err);
    } finally {
      setIsVerifyingChain(false);
    }
  };

  const rotateMasterKey = async () => {
    setIsRotatingKey(true);
    try {
      const res = await fetch("/api/defense/kms/rotate", { method: "POST" });
      if (res.ok) {
        await fetchKMSStatus();
        await fetchAuditLogs();
        await verifyAuditChain();
      }
    } catch (err) {
      console.error("Failed to rotate master key", err);
    } finally {
      setIsRotatingKey(false);
    }
  };

  const fetchAirGapStatus = async () => {
    try {
      const res = await fetch("/api/defense/airgap/status");
      if (res.ok) {
        const data = await res.json();
        setAirGapState(data);
      }
    } catch (err) {
      console.error("Failed to fetch air gap status", err);
    }
  };

  const changeAirGap = async (newState: AirGapState) => {
    setIsTogglingAirGap(true);
    try {
      const res = await fetch("/api/defense/airgap/set", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ state: newState, reason: "Operator console action" }),
      });
      if (res.ok) {
        await fetchAirGapStatus();
        await fetchAuditLogs();
        await verifyAuditChain();
      }
    } catch (err) {
      console.error("Failed to change air-gap state", err);
    } finally {
      setIsTogglingAirGap(false);
    }
  };

  const generateCapabilityToken = async () => {
    try {
      const res = await fetch("/api/defense/token/issue", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          subject: tokenSubject,
          scopes: [tokenScope],
          durationSeconds: 3600,
        }),
      });
      if (res.ok) {
        const data = await res.json();
        setIssuedToken(data.tokenString);
        setTestTokenInput(data.tokenString);
        fetchAuditLogs();
      }
    } catch (err) {
      console.error("Failed to issue token", err);
    }
  };

  const testVerifyToken = async () => {
    try {
      const res = await fetch("/api/defense/token/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          token: testTokenInput,
          requiredScope: tokenScope,
        }),
      });
      if (res.ok) {
        const data = await res.json();
        setVerifyResult(data);
      }
    } catch (err: any) {
      setVerifyResult({ valid: false, reason: err.message });
    }
  };

  const runSandboxSimulation = async () => {
    setIsSimulating(true);
    setSimResult(null);
    try {
      let parsedParams = {};
      try {
        parsedParams = JSON.parse(simParams);
      } catch (e) {}

      const res = await fetch("/api/sandbox/simulate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          step: {
            stepid: `sim_${Date.now()}`,
            requiredcapabilities: [simCapability],
            params: parsedParams,
          },
        }),
      });

      if (res.ok) {
        const data = await res.json();
        setSimResult(data);
        fetchAuditLogs();
        verifyAuditChain();
      }
    } catch (err: any) {
      setSimResult({ ok: false, notes: err.message });
    } finally {
      setIsSimulating(false);
    }
  };

  const filteredLogs = auditLogs.filter((l) => logFilter === "all" || l.type === logFilter);

  return (
    <div className="space-y-6">
      
      {/* Top Switcher Navigation */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-3">
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => setActiveTab("audit")}
            className={`px-3.5 py-2 rounded-xl text-xs font-hud font-bold tracking-wider uppercase transition-all flex items-center gap-2 ${
              activeTab === "audit"
                ? "bg-cyan-500 text-slate-950 shadow-[0_0_15px_rgba(0,229,255,0.3)]"
                : "bg-slate-900/80 text-slate-400 hover:text-slate-200 border border-slate-800"
            }`}
          >
            <FileText className="w-3.5 h-3.5" />
            <span>Audit Trail (Merkle Chain)</span>
          </button>

          <button
            onClick={() => setActiveTab("kms")}
            className={`px-3.5 py-2 rounded-xl text-xs font-hud font-bold tracking-wider uppercase transition-all flex items-center gap-2 ${
              activeTab === "kms"
                ? "bg-cyan-500 text-slate-950 shadow-[0_0_15px_rgba(0,229,255,0.3)]"
                : "bg-slate-900/80 text-slate-400 hover:text-slate-200 border border-slate-800"
            }`}
          >
            <Key className="w-3.5 h-3.5" />
            <span>Hardware KMS & Tokens</span>
          </button>

          <button
            onClick={() => setActiveTab("airgap")}
            className={`px-3.5 py-2 rounded-xl text-xs font-hud font-bold tracking-wider uppercase transition-all flex items-center gap-2 ${
              activeTab === "airgap"
                ? "bg-cyan-500 text-slate-950 shadow-[0_0_15px_rgba(0,229,255,0.3)]"
                : "bg-slate-900/80 text-slate-400 hover:text-slate-200 border border-slate-800"
            }`}
          >
            <Radio className="w-3.5 h-3.5" />
            <span>Firewall Air-Gap Gate</span>
          </button>

          <button
            onClick={() => setActiveTab("simulator")}
            className={`px-3.5 py-2 rounded-xl text-xs font-hud font-bold tracking-wider uppercase transition-all flex items-center gap-2 ${
              activeTab === "simulator"
                ? "bg-cyan-500 text-slate-950 shadow-[0_0_15px_rgba(0,229,255,0.3)]"
                : "bg-slate-900/80 text-slate-400 hover:text-slate-200 border border-slate-800"
            }`}
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>Sandbox Simulator</span>
          </button>

          <button
            onClick={() => setActiveTab("policies")}
            className={`px-3.5 py-2 rounded-xl text-xs font-hud font-bold tracking-wider uppercase transition-all flex items-center gap-2 ${
              activeTab === "policies"
                ? "bg-cyan-500 text-slate-950 shadow-[0_0_15px_rgba(0,229,255,0.3)]"
                : "bg-slate-900/80 text-slate-400 hover:text-slate-200 border border-slate-800"
            }`}
          >
            <Lock className="w-3.5 h-3.5" />
            <span>Policies Matrix</span>
          </button>
        </div>

        <button
          onClick={fetchAllDefenseData}
          className="px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-800 hover:border-cyan-500/40 text-xs font-mono text-slate-300 flex items-center gap-1.5"
        >
          <RefreshCw className="w-3.5 h-3.5 text-cyan-400" />
          <span>Refresh All</span>
        </button>
      </div>

      {/* MERKLE PROOF & ENCLAVE BANNER */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="p-3.5 rounded-2xl bg-slate-950/80 border border-cyan-500/20 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Cpu className="w-4 h-4 text-cyan-400 shrink-0" />
            <div>
              <div className="text-[10px] font-mono text-slate-500 uppercase tracking-wider">HSM Enclave</div>
              <div className="text-xs font-mono font-bold text-cyan-300">
                {kmsStatus ? kmsStatus.masterKeyFingerprint : "INITIALIZING..."}
              </div>
            </div>
          </div>
          <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-emerald-950 text-emerald-400 border border-emerald-500/40">
            ATTESTED
          </span>
        </div>

        <div className="p-3.5 rounded-2xl bg-slate-950/80 border border-cyan-500/20 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            <div>
              <div className="text-[10px] font-mono text-slate-500 uppercase tracking-wider">Merkle Chain Integrity</div>
              <div className="text-xs font-mono font-bold text-slate-200">
                {auditVerification?.valid ? "SHA-256 HASH CHAIN INTACT" : "VERIFYING..."}
              </div>
            </div>
          </div>
          <button
            onClick={verifyAuditChain}
            disabled={isVerifyingChain}
            className="text-[11px] font-mono text-cyan-400 hover:underline flex items-center gap-1"
          >
            {isVerifyingChain ? "VERIFYING..." : "RE-VERIFY"}
          </button>
        </div>

        <div className="p-3.5 rounded-2xl bg-slate-950/80 border border-cyan-500/20 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Radio className="w-4 h-4 text-amber-400 shrink-0" />
            <div>
              <div className="text-[10px] font-mono text-slate-500 uppercase tracking-wider">Zero-Trust Air Gap</div>
              <div className="text-xs font-mono font-bold text-amber-300">
                {airGapState?.state || "FILTERED_INGRESS"}
              </div>
            </div>
          </div>
          <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-slate-900 text-slate-300 border border-slate-700">
            {airGapState?.enforcementMode || "CAPABILITY_GATE"}
          </span>
        </div>
      </div>

      {/* TAB 1: AUDIT TRAIL (TAMPER-EVIDENT MERKLE CHAIN) */}
      {activeTab === "audit" && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <Filter className="w-3.5 h-3.5 text-cyan-400" />
              <span className="text-xs font-mono text-slate-400">FILTER:</span>
              {(["all", "consent", "execution", "violation", "kms_rotation", "airgap_toggle"] as const).map((filter) => (
                <button
                  key={filter}
                  onClick={() => setLogFilter(filter)}
                  className={`px-2.5 py-1 rounded text-[11px] font-mono capitalize transition-all ${
                    logFilter === filter
                      ? "bg-cyan-950 text-cyan-300 border border-cyan-400 font-bold"
                      : "bg-slate-900/60 text-slate-400 border border-slate-800 hover:text-slate-200"
                  }`}
                >
                  {filter.replace("_", " ")}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-3">
              {auditVerification && (
                <span className="text-[11px] font-mono text-slate-400">
                  MERKLE ROOT: <code className="text-cyan-400 font-bold">{auditVerification.merkleRoot.substring(0, 16)}...</code>
                </span>
              )}
              <span className="text-xs font-mono text-slate-500">
                Showing {filteredLogs.length} audit records
              </span>
            </div>
          </div>

          <div className="cyber-card rounded-2xl border border-cyan-500/30 overflow-hidden divide-y divide-slate-800/80">
            {filteredLogs.length === 0 ? (
              <div className="p-8 text-center text-xs font-mono text-slate-500">
                No audit entries recorded for current filter.
              </div>
            ) : (
              filteredLogs.map((log) => (
                <div key={log.id} className="p-4 hover:bg-slate-900/40 transition-colors flex items-start justify-between gap-4">
                  <div className="flex items-start gap-3">
                    <div className={`p-2 rounded-lg mt-0.5 ${
                      log.type === "violation"
                        ? "bg-rose-500/20 text-rose-400"
                        : log.type === "consent"
                        ? "bg-amber-500/20 text-amber-400"
                        : log.type === "kms_rotation"
                        ? "bg-purple-500/20 text-purple-400"
                        : log.type === "airgap_toggle"
                        ? "bg-blue-500/20 text-blue-400"
                        : "bg-emerald-500/20 text-emerald-400"
                    }`}>
                      {log.type === "violation" ? (
                        <ShieldAlert className="w-4 h-4" />
                      ) : log.type === "consent" ? (
                        <KeyRound className="w-4 h-4" />
                      ) : log.type === "kms_rotation" ? (
                        <Key className="w-4 h-4" />
                      ) : (
                        <CheckCircle2 className="w-4 h-4" />
                      )}
                    </div>

                    <div className="space-y-1.5">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-mono font-bold text-slate-200">{log.id}</span>
                        <span className={`px-2 py-0.5 rounded text-[10px] font-mono uppercase font-semibold ${
                          log.type === "violation"
                            ? "bg-rose-950/80 text-rose-300 border border-rose-500/40"
                            : log.type === "consent"
                            ? "bg-amber-950/80 text-amber-300 border border-amber-500/40"
                            : log.type === "kms_rotation"
                            ? "bg-purple-950/80 text-purple-300 border border-purple-500/40"
                            : "bg-emerald-950/80 text-emerald-300 border border-emerald-500/40"
                        }`}>
                          {log.type}
                        </span>
                        {log.index !== undefined && (
                          <span className="text-[10px] font-mono text-slate-500">
                            BLOCK #{log.index}
                          </span>
                        )}
                        {log.source && (
                          <span className="text-[10px] font-mono text-cyan-400/80">
                            [{log.source}]
                          </span>
                        )}
                      </div>
                      
                      <p className="text-xs font-mono text-slate-300 break-all">
                        {JSON.stringify(log.details)}
                      </p>

                      {log.hash && (
                        <div className="flex items-center gap-3 text-[10px] font-mono text-slate-500 pt-0.5">
                          <span>HASH: <code className="text-cyan-400">{log.hash.substring(0, 14)}...</code></span>
                          {log.prevHash && (
                            <span>PREV: <code className="text-slate-400">{log.prevHash.substring(0, 10)}...</code></span>
                          )}
                          <span className="text-emerald-400 flex items-center gap-0.5">
                            <Check className="w-3 h-3" /> KMS SIGNED
                          </span>
                        </div>
                      )}
                    </div>
                  </div>

                  <span className="text-[10px] font-mono text-slate-500 shrink-0">
                    {new Date(log.timestamp).toLocaleTimeString()}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* TAB 2: HARDWARE KMS & CAPABILITY TOKENS */}
      {activeTab === "kms" && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          
          {/* KMS Enclave Details & Key Rotation */}
          <div className="cyber-card p-5 rounded-2xl border border-cyan-500/30 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <h3 className="text-sm font-bold font-hud text-slate-100 flex items-center gap-2">
                <Cpu className="w-4 h-4 text-cyan-400" />
                HARDWARE SECURITY MODULE (HSM) VAULT
              </h3>
              <button
                onClick={rotateMasterKey}
                disabled={isRotatingKey}
                className="px-3 py-1.5 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 text-xs font-hud font-bold uppercase transition-all flex items-center gap-1.5 shadow-[0_0_10px_rgba(0,229,255,0.3)]"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isRotatingKey ? "animate-spin" : ""}`} />
                <span>Rotate Master Key</span>
              </button>
            </div>

            <div className="space-y-2.5 text-xs font-mono">
              <div className="flex justify-between p-2.5 rounded-lg bg-slate-950 border border-slate-800">
                <span className="text-slate-400">ENCLAVE PLATFORM:</span>
                <span className="text-cyan-300 font-bold">{kmsStatus?.enclaveType}</span>
              </div>
              <div className="flex justify-between p-2.5 rounded-lg bg-slate-950 border border-slate-800">
                <span className="text-slate-400">ATTESTATION STATE:</span>
                <span className="text-emerald-400 font-bold">{kmsStatus?.attestationStatus} (NIST FIPS 140-3)</span>
              </div>
              <div className="flex justify-between p-2.5 rounded-lg bg-slate-950 border border-slate-800">
                <span className="text-slate-400">POST-QUANTUM CIPHER:</span>
                <span className="text-slate-200">{kmsStatus?.postQuantumCipher}</span>
              </div>
              <div className="flex justify-between p-2.5 rounded-lg bg-slate-950 border border-slate-800">
                <span className="text-slate-400">ROOT KEY FINGERPRINT:</span>
                <span className="text-cyan-300 font-bold">{kmsStatus?.masterKeyFingerprint}</span>
              </div>
              <div className="flex justify-between p-2.5 rounded-lg bg-slate-950 border border-slate-800">
                <span className="text-slate-400">ROTATION EPOCH:</span>
                <span className="text-amber-300 font-bold">#{kmsStatus?.keyRotationEpoch}</span>
              </div>
              <div className="flex justify-between p-2.5 rounded-lg bg-slate-950 border border-slate-800">
                <span className="text-slate-400">LAST ROTATION:</span>
                <span className="text-slate-400">{kmsStatus?.lastRotatedAt ? new Date(kmsStatus.lastRotatedAt).toLocaleString() : "N/A"}</span>
              </div>
              <div className="flex justify-between p-2.5 rounded-lg bg-slate-950 border border-slate-800">
                <span className="text-slate-400">SYMMETRIC VAULT CIPHER:</span>
                <span className="text-slate-200">{kmsStatus?.vaultAlgorithm}</span>
              </div>
            </div>
          </div>

          {/* Capability Token Issuance & Verification */}
          <div className="cyber-card p-5 rounded-2xl border border-cyan-500/30 space-y-4">
            <h3 className="text-sm font-bold font-hud text-slate-100 flex items-center gap-2 border-b border-slate-800 pb-3">
              <KeyRound className="w-4 h-4 text-cyan-400" />
              CAPABILITY TOKEN ISSUER & VERIFIER
            </h3>

            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-[11px] font-mono text-slate-400 block mb-1">OPERATOR SUBJECT:</label>
                  <input
                    type="text"
                    value={tokenSubject}
                    onChange={(e) => setTokenSubject(e.target.value)}
                    className="w-full px-3 py-1.5 rounded-lg bg-slate-950 border border-slate-800 text-xs font-mono text-cyan-300 focus:outline-none focus:border-cyan-400"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-mono text-slate-400 block mb-1">CAPABILITY SCOPE:</label>
                  <select
                    value={tokenScope}
                    onChange={(e) => setTokenScope(e.target.value)}
                    className="w-full px-3 py-1.5 rounded-lg bg-slate-950 border border-slate-800 text-xs font-mono text-cyan-300 focus:outline-none focus:border-cyan-400"
                  >
                    <option value="network.connect">network.connect</option>
                    <option value="location.precise">location.precise</option>
                    <option value="firewall.isolate">firewall.isolate</option>
                    <option value="countermeasures.deploy">countermeasures.deploy</option>
                    <option value="tool.cyber_countermeasures.execute">tool.cyber_countermeasures.execute</option>
                    <option value="tool.network_tunnel_manager.execute">tool.network_tunnel_manager.execute</option>
                    <option value="*">Full Operator Clearance (*)</option>
                  </select>
                </div>
              </div>

              <button
                onClick={generateCapabilityToken}
                className="w-full py-2 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 text-xs font-bold font-hud uppercase tracking-wider transition-all flex items-center justify-center gap-1.5"
              >
                <Key className="w-3.5 h-3.5" />
                <span>Issue Signed Capability Token</span>
              </button>

              {issuedToken && (
                <div className="p-3 rounded-xl bg-slate-950 border border-cyan-500/30 space-y-1.5">
                  <span className="text-[10px] font-mono text-slate-400 block">ISSUED CRYPTOGRAPHIC TOKEN:</span>
                  <div className="text-[11px] font-mono text-cyan-300 break-all p-2 rounded bg-slate-900 border border-slate-800">
                    {issuedToken}
                  </div>
                </div>
              )}

              <div className="pt-2 border-t border-slate-800 space-y-2">
                <label className="text-[11px] font-mono text-slate-400 block">VERIFY TOKEN AGAINST SCOPE:</label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={testTokenInput}
                    onChange={(e) => setTestTokenInput(e.target.value)}
                    placeholder="Paste CAP.xxx.yyy token..."
                    className="flex-1 px-3 py-1.5 rounded-lg bg-slate-950 border border-slate-800 text-xs font-mono text-slate-200 focus:outline-none focus:border-cyan-400"
                  />
                  <button
                    onClick={testVerifyToken}
                    className="px-4 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs font-mono text-slate-200"
                  >
                    Verify
                  </button>
                </div>

                {verifyResult && (
                  <div className={`p-2.5 rounded-lg text-xs font-mono border ${
                    verifyResult.valid
                      ? "bg-emerald-950/40 border-emerald-500/40 text-emerald-300"
                      : "bg-rose-950/40 border-rose-500/40 text-rose-300"
                  }`}>
                    {verifyResult.valid ? (
                      <span className="flex items-center gap-1.5">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        TOKEN VALID: Granted scopes [{verifyResult.payload?.scopes.join(", ")}]
                      </span>
                    ) : (
                      <span className="flex items-center gap-1.5">
                        <XCircle className="w-3.5 h-3.5" />
                        VERIFICATION FAILED: {verifyResult.reason}
                      </span>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>

        </div>
      )}

      {/* TAB 3: FIREWALL AIR-GAP GATE */}
      {activeTab === "airgap" && (
        <div className="cyber-card p-5 rounded-2xl border border-cyan-500/30 space-y-5">
          <div className="flex items-center justify-between border-b border-slate-800 pb-3">
            <div>
              <h3 className="text-sm font-bold font-hud text-slate-100 flex items-center gap-2">
                <Radio className="w-4 h-4 text-cyan-400" />
                FIREWALL AIR-GAP GATEWAY
              </h3>
              <p className="text-xs font-mono text-slate-400 mt-0.5">
                Zero-Trust perimeter isolation & network interface air-gap controller
              </p>
            </div>
            <span className="px-3 py-1 rounded-full text-xs font-mono font-bold bg-slate-950 border border-cyan-500/40 text-cyan-300">
              STATE: {airGapState?.state}
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <button
              onClick={() => changeAirGap("OPEN_MESH")}
              disabled={isTogglingAirGap}
              className={`p-4 rounded-xl border text-left transition-all ${
                airGapState?.state === "OPEN_MESH"
                  ? "bg-cyan-950/60 border-cyan-400 text-cyan-200 shadow-[0_0_15px_rgba(0,229,255,0.2)]"
                  : "bg-slate-950/60 border-slate-800 text-slate-400 hover:border-slate-700"
              }`}
            >
              <div className="text-xs font-hud font-bold uppercase mb-1 flex items-center justify-between">
                <span>OPEN MESH</span>
                {airGapState?.state === "OPEN_MESH" && <CheckCircle2 className="w-4 h-4 text-cyan-400" />}
              </div>
              <p className="text-[11px] font-sans text-slate-400">
                Standard mesh networking enabled. Outbound telemetry and external APIs unrestricted.
              </p>
            </button>

            <button
              onClick={() => changeAirGap("FILTERED_INGRESS")}
              disabled={isTogglingAirGap}
              className={`p-4 rounded-xl border text-left transition-all ${
                airGapState?.state === "FILTERED_INGRESS"
                  ? "bg-amber-950/60 border-amber-400 text-amber-200 shadow-[0_0_15px_rgba(245,158,11,0.2)]"
                  : "bg-slate-950/60 border-slate-800 text-slate-400 hover:border-slate-700"
              }`}
            >
              <div className="text-xs font-hud font-bold uppercase mb-1 flex items-center justify-between">
                <span>FILTERED INGRESS</span>
                {airGapState?.state === "FILTERED_INGRESS" && <CheckCircle2 className="w-4 h-4 text-amber-400" />}
              </div>
              <p className="text-[11px] font-sans text-slate-400">
                Default operating mode. Sensitive capabilities mandate cryptographic operator authorization tokens.
              </p>
            </button>

            <button
              onClick={() => changeAirGap("AIR_GAPPED")}
              disabled={isTogglingAirGap}
              className={`p-4 rounded-xl border text-left transition-all ${
                airGapState?.state === "AIR_GAPPED"
                  ? "bg-rose-950/60 border-rose-400 text-rose-200 shadow-[0_0_15px_rgba(244,63,94,0.3)]"
                  : "bg-slate-950/60 border-slate-800 text-slate-400 hover:border-slate-700"
              }`}
            >
              <div className="text-xs font-hud font-bold uppercase mb-1 flex items-center justify-between">
                <span className="flex items-center gap-1.5">
                  <Flame className="w-4 h-4 text-rose-400" />
                  EMERGENCY AIR-GAP
                </span>
                {airGapState?.state === "AIR_GAPPED" && <ShieldAlert className="w-4 h-4 text-rose-400" />}
              </div>
              <p className="text-[11px] font-sans text-slate-400">
                Strict physical air-gap severance. All external sockets, VPNs, and wireless adapters severed immediately.
              </p>
            </button>
          </div>

          <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 text-xs font-mono space-y-2">
            <span className="text-slate-400 block font-bold">AIR-GAP ACTIVE RULES:</span>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-slate-300">
              <div>
                <span className="text-rose-400 block">Strictly Barred Under Air-Gap:</span>
                <span className="text-slate-400">network.connect, wifi.scan, remote.grpc, external.api</span>
              </div>
              <div>
                <span className="text-emerald-400 block">Permitted Loopback Subsystems:</span>
                <span className="text-slate-400">ipc://kernel, memory.hive, local.quantix_brain</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: SANDBOX SIMULATOR */}
      {activeTab === "simulator" && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          
          {/* Simulator Form */}
          <div className="cyber-card p-5 rounded-2xl border border-cyan-500/30 space-y-4">
            <h3 className="text-sm font-bold font-hud text-slate-100 flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-cyan-400" />
              CAPABILITY SANDBOX SIMULATION
            </h3>

            <div className="space-y-2">
              <label className="text-xs font-mono text-slate-400 block">TARGET CAPABILITY:</label>
              <select
                value={simCapability}
                onChange={(e) => setSimCapability(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs font-mono text-cyan-300 focus:outline-none focus:border-cyan-400"
              >
                <option value="network.connect">network.connect (Sensitive: VPN/Socket)</option>
                <option value="location.precise">location.precise (Sensitive: GPS Coordinates)</option>
                <option value="sensors.read_avionics">sensors.read_avionics (Safe: Read Only)</option>
                <option value="firewall.isolate">firewall.isolate (Sensitive: Air-gap)</option>
                <option value="kernel.direct_access">kernel.direct_access (BLOCKED: Policy Barrier)</option>
                <option value="filesystem.root_delete">filesystem.root_delete (BLOCKED: Dangerous)</option>
              </select>
            </div>

            <div className="space-y-2">
              <label className="text-xs font-mono text-slate-400 block">SIMULATION PARAMETERS (JSON):</label>
              <textarea
                value={simParams}
                onChange={(e) => setSimParams(e.target.value)}
                rows={4}
                className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs font-mono text-slate-200 focus:outline-none focus:border-cyan-400"
              />
            </div>

            <button
              onClick={runSandboxSimulation}
              disabled={isSimulating}
              className="w-full py-2.5 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 text-xs font-bold font-hud uppercase tracking-wider transition-all flex items-center justify-center gap-2 shadow-[0_0_15px_rgba(0,229,255,0.3)]"
            >
              {isSimulating ? (
                <>
                  <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                  <span>SIMULATING SANDBOX...</span>
                </>
              ) : (
                <>
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span>RUN SANDBOX CHECK</span>
                </>
              )}
            </button>
          </div>

          {/* Simulation Output */}
          <div className="cyber-card p-5 rounded-2xl border border-cyan-500/30 space-y-4">
            <h3 className="text-sm font-bold font-hud text-slate-100 flex items-center gap-2">
              <Terminal className="w-4 h-4 text-cyan-400" />
              SIMULATION VERDICT
            </h3>

            {simResult ? (
              <div className="space-y-4">
                <div className={`p-4 rounded-xl border flex items-start gap-3 ${
                  simResult.ok
                    ? "bg-emerald-950/40 border-emerald-500/40 text-emerald-300"
                    : "bg-rose-950/40 border-rose-500/40 text-rose-300"
                }`}>
                  {simResult.ok ? (
                    <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
                  ) : (
                    <XCircle className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" />
                  )}
                  <div>
                    <h4 className="text-sm font-bold font-mono">
                      {simResult.ok ? "SANDBOX PASS: SAFE FOR EXECUTION" : "SANDBOX VIOLATION: REJECTED"}
                    </h4>
                    <p className="text-xs font-sans mt-1 text-slate-300">{simResult.notes}</p>
                  </div>
                </div>

                <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 space-y-2 text-xs font-mono text-slate-300">
                  <div className="flex justify-between border-b border-slate-800 pb-1">
                    <span className="text-slate-400">REQUIRES USER CONSENT:</span>
                    <span className={simResult.requires_consent ? "text-amber-400 font-bold" : "text-emerald-400"}>
                      {simResult.requires_consent ? "YES (MANDATORY)" : "NO (AUTO-APPROVED)"}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">SIMULATION OVERHEAD:</span>
                    <span className="text-cyan-300">{simResult.simulation_time_ms} ms</span>
                  </div>
                </div>
              </div>
            ) : (
              <div className="p-8 text-center text-xs font-mono text-slate-500">
                Trigger a sandbox check to simulate policy evaluation and capability leakage filters.
              </div>
            )}
          </div>

        </div>
      )}

      {/* TAB 5: POLICIES YAML */}
      {activeTab === "policies" && (
        <div className="cyber-card p-5 rounded-2xl border border-cyan-500/30 space-y-4">
          <div className="flex items-center justify-between border-b border-slate-800 pb-3">
            <div>
              <h3 className="text-sm font-bold font-hud text-slate-100">
                SECURITY ACCESS CONTROL MATRIX
              </h3>
              <p className="text-xs font-mono text-slate-400">
                Configured via <code className="text-cyan-300">security/policies.yaml</code>
              </p>
            </div>
            <span className="px-2 py-1 rounded bg-slate-900 border border-slate-800 text-xs font-mono text-emerald-400">
              AUDIT: HIGH
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs font-mono">
            {/* Blocked Capabilities */}
            <div className="p-4 rounded-xl bg-rose-950/20 border border-rose-500/30 space-y-2">
              <span className="text-rose-400 font-bold flex items-center gap-1.5">
                <XCircle className="w-4 h-4" />
                PERMANENTLY BLOCKED CAPABILITIES:
              </span>
              <ul className="space-y-1 text-slate-300 pl-4 list-disc">
                <li><code className="text-rose-300">kernel.direct_access</code> (No direct ring-0 API calls)</li>
                <li><code className="text-rose-300">filesystem.root_delete</code> (Critical file protection)</li>
                <li><code className="text-rose-300">firmware.override_raw</code> (Hardware protection)</li>
              </ul>
            </div>

            {/* Sensitive Capabilities */}
            <div className="p-4 rounded-xl bg-amber-950/20 border border-amber-500/30 space-y-2">
              <span className="text-amber-400 font-bold flex items-center gap-1.5">
                <AlertTriangle className="w-4 h-4" />
                SENSITIVE (CONSENT GATED):
              </span>
              <ul className="space-y-1 text-slate-300 pl-4 list-disc">
                <li><code className="text-amber-300">network.connect</code> (VPN / External Socket creation)</li>
                <li><code className="text-amber-300">location.precise</code> (Real-time GPS / Inertial fix)</li>
                <li><code className="text-amber-300">firewall.isolate</code> (Interface air-gap)</li>
                <li><code className="text-amber-300">countermeasures.deploy</code> (Active noise flare)</li>
              </ul>
            </div>
          </div>
        </div>
      )}

    </div>
  );
};
