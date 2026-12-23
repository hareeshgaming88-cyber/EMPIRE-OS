// File: industry/netsec/types.ts
/**
 * Master Quantix Blueprint - Industry Module: Network Security (netsec)
 * Data types and interfaces for Wi-Fi Auditing, wireless frames, and AI Security Assessments.
 */

export type WirelessSecurityProtocol = 
  | "OPEN" 
  | "WEP" 
  | "WPA_TKIP" 
  | "WPA2_PSK_CCMP" 
  | "WPA2_ENTERPRISE_8021X" 
  | "WPA3_SAE_PERSONAL" 
  | "WPA3_ENTERPRISE_192BIT";

export type WpsStatus = "DISABLED" | "LOCKED" | "PIN_VULNERABLE" | "PBC_ACTIVE";

export type HandshakeStatus = "NONE" | "LISTENING" | "PMKID_FOUND" | "EAPOL_4WAY_CAPTURED";

export interface WiFiTargetNetwork {
  bssid: string;            // MAC address e.g. "00:1A:2B:3C:4D:5E"
  ssid: string;             // Network name e.g. "CORP-HQ-SECURE"
  channel: number;          // e.g. 1, 6, 11, 36, 44, 149
  band: "2.4GHz" | "5GHz" | "6GHz";
  frequencyMhz: number;     // e.g. 2437, 5180
  rssiDbm: number;          // e.g. -42 (strong) to -88 (weak)
  signalPercent: number;    // 0 to 100%
  protocol: WirelessSecurityProtocol;
  wps: WpsStatus;
  clientsConnected: number;
  handshake: HandshakeStatus;
  beaconIntervalMs: number;
  vendor: string;           // e.g. "Cisco Systems", "Ubiquiti Networks", "Netgear", "Unknown AP"
  vulnerabilityFlags: string[];
  isRogueApSuspect?: boolean;
}

export interface WirelessInterfaceTelemetry {
  interfaceName: string;     // "wlan0"
  mode: "MANAGED" | "MONITOR";
  macAddress: string;
  driver: string;
  txPowerDbm: number;
  currentChannel: number;
  state: "UP" | "DOWN" | "SCANNING" | "SNIFFING";
  rxPackets: number;
  txPackets: number;
  deauthFramesDetected: number;
  airQualityScore: number;   // 0 - 100
}

export interface SecurityVulnerabilityVector {
  id: string;
  severity: "CRITICAL" | "HIGH" | "MEDIUM" | "LOW" | "INFORMATIONAL";
  title: string;
  description: string;
  remediation: string;
}

export interface AISecurityAssessmentReport {
  reportId: string;
  timestamp: string;
  targetBssid: string;
  targetSsid: string;
  engineUsed: "CLAUDE_FABLE" | "OLLAMA_LOCAL";
  threatScore: number;       // 0 (safe) to 100 (critical vulnerability)
  threatCategory: "CRITICAL COMPROMISE RISK" | "HIGH VULNERABILITY" | "MODERATE EXPOSURE" | "HARDENED DEFENSE";
  summary: string;
  vectors: SecurityVulnerabilityVector[];
  attackSurfaceAnalysis: {
    wpsPinAttackLikelihood: string;
    pmkidDictionaryVulnerability: string;
    deauthInterceptionRisk: string;
    evilTwinPossibility: string;
  };
  hardeningChecklist: string[];
  suggestedFirewallRules: string[];
  latencyMs: number;
}
