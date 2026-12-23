export interface PlanStep {
  stepid: string;
  app_id: string;
  action: string;
  description: string;
  requiredcapabilities: string[];
  sandboxcheck: {
    safe: boolean;
    notes: string;
  };
  uiupdates?: {
    title?: string;
    status?: string;
    vpn_active?: boolean;
    alert?: string;
    telemetry_override?: Record<string, any>;
  };
  status?: "pending" | "simulating" | "awaiting_consent" | "executing" | "completed" | "blocked" | "failed";
  execution_result?: any;
}

export interface UserConsentRequest {
  text: string;
  scopes: string[];
  risk_level: "low" | "medium" | "high";
}

export interface MasterPlan {
  intent: string;
  confidence: number;
  engine_used: string;
  plan: PlanStep[];
  user_consent: UserConsentRequest | null;
  summary: string;
  fallback_note?: string;
}

export interface CapabilityItem {
  name: string;
  description: string;
  sensitive: boolean;
}

export interface RegisteredApp {
  app_id: string;
  name: string;
  version: string;
  category: string;
  capabilities: CapabilityItem[];
  rpc_endpoint: string;
  auth: {
    type: string;
  };
}

export interface BusEvent {
  event_id: string;
  source: string;
  type: string;
  payload: any;
  timestamp: string;
}

export interface AuditLogEntry {
  id: string;
  index?: number;
  type: "consent" | "execution" | "violation" | "policy_change" | "kms_rotation" | "airgap_toggle";
  source?: string;
  timestamp: string;
  details: any;
  prevHash?: string;
  hash?: string;
  signature?: string;
}

export interface KMSVaultStatus {
  enclaveType: string;
  attestationStatus: "VERIFIED" | "UNVERIFIED";
  postQuantumCipher: string;
  masterKeyFingerprint: string;
  keyRotationEpoch: number;
  lastRotatedAt: string;
  activeKeyIds: string[];
  vaultAlgorithm: string;
}

export interface AuditChainVerificationResult {
  valid: boolean;
  totalEntries: number;
  merkleRoot: string;
  tamperedIndex?: number;
  error?: string;
  lastVerifiedAt: string;
}

export type AirGapState = "OPEN_MESH" | "FILTERED_INGRESS" | "AIR_GAPPED";

export interface AirGapStatusResponse {
  state: AirGapState;
  blockedCapabilities: string[];
  sensitiveCapabilities: string[];
  enforcementMode: string;
}

export interface PromptTestResult {
  id: string;
  user_input: string;
  expected_intent: string;
  actual_intent: string;
  passed: boolean;
  latency_ms: number;
  confidence: number;
}

export interface PromptTestSuiteSummary {
  timestamp: string;
  summary: {
    total: number;
    passed: number;
    failed: number;
    success_rate: string;
    status: string;
  };
  results: PromptTestResult[];
}

export interface TelemetryData {
  mach: number;
  altitude_ft: number;
  airspeed_kts: number;
  pitch_deg: number;
  roll_deg: number;
  heading_deg: number;
  battery_percent: number;
  signal_dbm: number;
  vpn_connected: boolean;
  shield_percent: number;
  g_force: number;
  active_target: string;
}
