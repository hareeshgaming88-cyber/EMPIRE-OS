// File: core/self_development/capability_auditor.ts
/**
 * Empire OS // L7 Autonomous Evolution Engine: Capability Auditor
 * 
 * Inspects registered tool manifests, kernel services, runtime error histories,
 * and user directives to autonomously detect missing system features and architectural gaps.
 */

import { toolRegistry } from "../tools";
import { runtimeMonitor } from "../self_maintenance/runtime_monitor";
import { eventBusService, LogLevel } from "../../server/event_bus_service";
import crypto from "crypto";

export type CapabilityCategory = "TOOL" | "SERVICE" | "SECURITY" | "INTELLIGENCE" | "INTEGRATION" | "INFRASTRUCTURE";
export type GapUrgency = "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";

export interface CapabilityGap {
  gapId: string;
  category: CapabilityCategory;
  featureName: string;
  description: string;
  urgency: GapUrgency;
  impactScore: number; // 1 to 10
  detectionSource: "TOOL_AUDIT" | "FAILURE_LOGS" | "USER_DIRECTIVE" | "SECURITY_BASELINE" | "HEURISTIC_ANALYSIS";
  evidence: string[];
  recommendedInterface: {
    serviceOrToolName: string;
    expectedMethods: string[];
    securityGating: "NORMAL" | "ZERO_TRUST_GATED";
  };
  detectedAt: number;
}

export class CapabilityAuditor {
  private static instance: CapabilityAuditor;
  private knownGaps: Map<string, CapabilityGap> = new Map();

  private constructor() {}

  public static getInstance(): CapabilityAuditor {
    if (!CapabilityAuditor.instance) {
      CapabilityAuditor.instance = new CapabilityAuditor();
    }
    return CapabilityAuditor.instance;
  }

  /**
   * Audit registered tools against requested/required capability names
   */
  public auditMissingTools(desiredCapabilities: string[]): CapabilityGap[] {
    const existingTools = toolRegistry.getAllTools().map((t) => t.name.toLowerCase());
    const detected: CapabilityGap[] = [];

    for (const desired of desiredCapabilities) {
      const normalized = desired.trim().toLowerCase();
      const hasMatch = existingTools.some(
        (tool) => tool.includes(normalized) || normalized.includes(tool)
      );

      if (!hasMatch) {
        const gapId = `gap-tool-${crypto.randomBytes(3).toString("hex")}`;
        const gap: CapabilityGap = {
          gapId,
          category: "TOOL",
          featureName: desired,
          description: `System lacks registered tool implementation for '${desired}'.`,
          urgency: "HIGH",
          impactScore: 8,
          detectionSource: "TOOL_AUDIT",
          evidence: [`Requested tool capability '${desired}' not registered in ToolRegistry (${existingTools.length} tools present).`],
          recommendedInterface: {
            serviceOrToolName: desired.toLowerCase().replace(/\s+/g, "_"),
            expectedMethods: ["execute", "validate", "getSchema"],
            securityGating: desired.toLowerCase().includes("security") || desired.toLowerCase().includes("delete")
              ? "ZERO_TRUST_GATED"
              : "NORMAL",
          },
          detectedAt: Date.now(),
        };

        this.knownGaps.set(gapId, gap);
        detected.push(gap);

        eventBusService.emitLog(
          "CAPABILITY_AUDITOR",
          `Detected missing tool capability: ${desired} (Gap ID: ${gapId})`,
          LogLevel.WARN
        );
      }
    }

    return detected;
  }

  /**
   * Scan runtime errors and logs to discover capabilities that failed due to missing tools/services
   */
  public auditFailuresForGaps(): CapabilityGap[] {
    const errors = runtimeMonitor.getAllErrors();
    const detected: CapabilityGap[] = [];

    for (const err of errors) {
      const msg = err.message.toLowerCase();
      if (
        msg.includes("not found") ||
        msg.includes("unsupported") ||
        msg.includes("missing tool") ||
        msg.includes("cannot find module")
      ) {
        const gapId = `gap-fail-${crypto.randomBytes(3).toString("hex")}`;
        const featureName = err.context?.toolName || err.source || "unsupported_operation";
        
        const gap: CapabilityGap = {
          gapId,
          category: err.context?.toolName ? "TOOL" : "SERVICE",
          featureName: String(featureName),
          description: `Runtime failure indicated missing feature implementation: ${err.message}`,
          urgency: err.severity === "CRITICAL" ? "CRITICAL" : "HIGH",
          impactScore: 9,
          detectionSource: "FAILURE_LOGS",
          evidence: [`Runtime error: ${err.message}`, `Source: ${err.source}`],
          recommendedInterface: {
            serviceOrToolName: String(featureName),
            expectedMethods: ["execute", "handleFallback"],
            securityGating: "NORMAL",
          },
          detectedAt: Date.now(),
        };

        this.knownGaps.set(gapId, gap);
        detected.push(gap);
      }
    }

    return detected;
  }

  /**
   * Comprehensive System Architecture Audit against Next-Generation Autonomous OS Standards
   */
  public runComprehensiveAudit(customDirectives?: string[]): {
    totalGapsFound: number;
    gaps: CapabilityGap[];
    coverageScorePercent: number;
  } {
    const baselineRequirements = [
      "automated_container_sandbox",
      "p2p_mesh_discovery",
      "hardware_watchdog_gpio",
      "voice_intent_acoustic_beamforming",
      "cross_chain_verifiable_attestation",
    ];

    const toCheck = customDirectives && customDirectives.length > 0
      ? customDirectives
      : baselineRequirements;

    const toolGaps = this.auditMissingTools(toCheck);
    const failureGaps = this.auditFailuresForGaps();

    // Deduplicate by featureName
    const uniqueMap = new Map<string, CapabilityGap>();
    for (const g of [...toolGaps, ...failureGaps]) {
      uniqueMap.set(g.featureName.toLowerCase(), g);
    }

    const allGaps = Array.from(uniqueMap.values());
    const registeredTools = toolRegistry.getAllTools().length;
    const coverageScore = Math.max(
      10,
      Math.min(99, Math.round((registeredTools / (registeredTools + allGaps.length)) * 100))
    );

    return {
      totalGapsFound: allGaps.length,
      gaps: allGaps,
      coverageScorePercent: coverageScore,
    };
  }

  public getKnownGaps(): CapabilityGap[] {
    return Array.from(this.knownGaps.values());
  }

  public clear(): void {
    this.knownGaps.clear();
  }
}

export const capabilityAuditor = CapabilityAuditor.getInstance();
