// File: core/self_maintenance/root_cause_engine.ts
/**
 * Empire OS // L7 Autonomous Evolution Engine: Root Cause Engine
 * 
 * Conducts automated diagnostic analysis over detected runtime failures,
 * correlating log telemetry, stack traces, failure intelligence, and memory state.
 */

import { RuntimeError, runtimeMonitor } from "./runtime_monitor";
import { failureIntelligenceDatabase } from "../learning/failure_intelligence";
import { eventBusService } from "../../server/event_bus_service";
import crypto from "crypto";

export type RootCauseCategory =
  | "STALLED_AGENT"
  | "INVALID_STATE"
  | "RESOURCE_EXHAUSTION"
  | "FAILED_TOOL_EXECUTION"
  | "PERMISSION_DENIED"
  | "NETWORK_OR_TIMEOUT"
  | "CONFIG_MISMATCH"
  | "SCHEMA_DRIFT"
  | "UNKNOWN_ANOMALY";

export interface RootCauseAnalysis {
  rootCauseId: string;
  errorId: string;
  category: RootCauseCategory;
  confidence: number; // 0.0 to 1.0
  hypothesis: string;
  contributingFactors: string[];
  evidence: string[];
  knownMitigation?: string;
  recommendedRepairAction: string;
  analyzedAt: number;
}

export class RootCauseEngine {
  private static instance: RootCauseEngine;

  private constructor() {}

  public static getInstance(): RootCauseEngine {
    if (!RootCauseEngine.instance) {
      RootCauseEngine.instance = new RootCauseEngine();
    }
    return RootCauseEngine.instance;
  }

  /**
   * Perform root-cause discovery on a runtime error
   */
  public async analyzeError(errorOrId: RuntimeError | string): Promise<RootCauseAnalysis> {
    const error: RuntimeError | null =
      typeof errorOrId === "string" ? runtimeMonitor.getError(errorOrId) : errorOrId;

    if (!error) {
      throw new Error(`[RootCauseEngine] Cannot analyze non-existent error: ${errorOrId}`);
    }

    runtimeMonitor.updateErrorStatus(error.id, "ANALYZING");

    // 1. Check Failure Intelligence Database for known historical signatures
    const knownFailure = failureIntelligenceDatabase.findKnownFailure(
      error.message,
      error.context
    );

    // 2. Scan recent event bus logs for temporal correlation
    const recentLogs = eventBusService.getRecentLogs ? eventBusService.getRecentLogs() : [];
    const errorTime = error.timestamp;
    const correlatedLogs = recentLogs
      .filter((l: any) => {
        const t = l.timestamp ? new Date(l.timestamp).getTime() : errorTime;
        return Math.abs(t - errorTime) <= 15000;
      })
      .slice(-10);

    const evidence: string[] = [];
    const factors: string[] = [];
    let category: RootCauseCategory = "UNKNOWN_ANOMALY";
    let hypothesis = "";
    let confidence = 0.5;
    let recommendedRepair = "RETRY_WITH_BACKOFF";

    const msgLower = (error.message || "").toLowerCase();
    const stackLower = (error.stack || "").toLowerCase();

    // Check known signature match first
    if (knownFailure) {
      category = this.mapKnownCategory(knownFailure.rootCause);
      hypothesis = `Catalogued Failure Pattern: ${knownFailure.rootCause}`;
      confidence = 0.95;
      evidence.push(`Matched Failure Intelligence ID: ${knownFailure.id}`);
      if (knownFailure.mitigationSteps && knownFailure.mitigationSteps.length > 0) {
        recommendedRepair = knownFailure.mitigationSteps[0];
      }
    } else if (msgLower.includes("timeout") || msgLower.includes("socket hang up") || msgLower.includes("econnreset")) {
      category = "NETWORK_OR_TIMEOUT";
      hypothesis = "Subsystem request exceeded time boundary or encountered severed socket connection.";
      confidence = 0.88;
      factors.push("Network latency spike or hung upstream endpoint");
      evidence.push(`Error message contains network/timeout keywords: "${error.message}"`);
      recommendedRepair = "RETRY_WITH_BACKOFF";
    } else if (
      msgLower.includes("heap") ||
      msgLower.includes("out of memory") ||
      msgLower.includes("resource limit") ||
      msgLower.includes("429") ||
      msgLower.includes("rate limit")
    ) {
      category = "RESOURCE_EXHAUSTION";
      hypothesis = "Memory footprint or API rate limits reached threshold capacity.";
      confidence = 0.92;
      factors.push("High concurrent load", "Uncollected garbage or bloated vector buffers");
      evidence.push(`Memory RSS: ${Math.round(process.memoryUsage().rss / (1024 * 1024))}MB`);
      recommendedRepair = "CLEAR_CORRUPTED_CACHE";
    } else if (
      msgLower.includes("stalled") ||
      msgLower.includes("deadlock") ||
      msgLower.includes("watchdog") ||
      msgLower.includes("heartbeat missed")
    ) {
      category = "STALLED_AGENT";
      hypothesis = "Autonomous agent entered an unyielding loop or deadlocked waiting on mutex.";
      confidence = 0.9;
      factors.push("Agent loop stall", "Unresolved promise cycle");
      evidence.push(`Source agent: ${error.source}`);
      recommendedRepair = "RESET_AGENT_STATE";
    } else if (
      msgLower.includes("permission") ||
      msgLower.includes("unauthorized") ||
      msgLower.includes("clearance") ||
      msgLower.includes("forbidden") ||
      msgLower.includes("token")
    ) {
      category = "PERMISSION_DENIED";
      hypothesis = "Execution requested sensitive action without valid Zero-Trust cryptographic clearance token.";
      confidence = 0.94;
      factors.push("Missing capability token or expired KMS session");
      evidence.push(`Security context: ${JSON.stringify(error.context.security || {})}`);
      recommendedRepair = "ROTATE_KMS_SESSION";
    } else if (
      msgLower.includes("tool") ||
      msgLower.includes("tool_not_found") ||
      msgLower.includes("execution failed") ||
      error.context?.toolName
    ) {
      category = "FAILED_TOOL_EXECUTION";
      hypothesis = `Tool '${error.context?.toolName || error.source}' returned execution failure or threw unhandled exception.`;
      confidence = 0.86;
      factors.push("Invalid tool arguments or unhandled runtime edge case");
      evidence.push(`Target tool: ${error.context?.toolName || error.source}`);
      recommendedRepair = "FALLBACK_PROVIDER";
    } else if (
      msgLower.includes("column") ||
      msgLower.includes("no such table") ||
      msgLower.includes("sqlite") ||
      msgLower.includes("migration")
    ) {
      category = "SCHEMA_DRIFT";
      hypothesis = "Persistence schema mismatch or missing column in SQLite table.";
      confidence = 0.91;
      factors.push("Unapplied schema migration or unindexed column insert");
      evidence.push(`Persistence error: ${error.message}`);
      recommendedRepair = "ROLLBACK_MIGRATION";
    } else if (
      msgLower.includes("cannot read properties of undefined") ||
      msgLower.includes("null pointer") ||
      msgLower.includes("typeerror")
    ) {
      category = "INVALID_STATE";
      hypothesis = "Component attempted to access uninitialized memory reference or corrupted internal state.";
      confidence = 0.89;
      factors.push("Missing state null-check or race condition during state mutation");
      evidence.push(`Stack snippet: ${stackLower.slice(0, 150)}`);
      recommendedRepair = "HEAL_MEMORY_INDEX";
    } else {
      category = "UNKNOWN_ANOMALY";
      hypothesis = `Unclassified anomaly originating from ${error.source}: ${error.message}`;
      confidence = 0.6;
      factors.push("Transient runtime discrepancy");
      evidence.push(`Log message: ${error.message}`);
      recommendedRepair = "RESTART_SERVICE";
    }

    // Append correlated logs to evidence
    if (correlatedLogs.length > 0) {
      evidence.push(`Correlated recent logs: ${correlatedLogs.map((l: any) => `[${l.source_agent}] ${l.message}`).join(" | ")}`);
    }

    const rootCauseId = `rc-${Date.now()}-${crypto.randomBytes(3).toString("hex")}`;

    const analysis: RootCauseAnalysis = {
      rootCauseId,
      errorId: error.id,
      category,
      confidence,
      hypothesis,
      contributingFactors: factors,
      evidence,
      knownMitigation: knownFailure ? knownFailure.mitigationSteps[0] : undefined,
      recommendedRepairAction: recommendedRepair,
      analyzedAt: Date.now(),
    };

    return analysis;
  }

  private mapKnownCategory(rootCause: string): RootCauseCategory {
    const rc = rootCause.toLowerCase();
    if (rc.includes("network") || rc.includes("timeout")) return "NETWORK_OR_TIMEOUT";
    if (rc.includes("memory") || rc.includes("exhaustion")) return "RESOURCE_EXHAUSTION";
    if (rc.includes("stalled") || rc.includes("agent")) return "STALLED_AGENT";
    if (rc.includes("permission") || rc.includes("token")) return "PERMISSION_DENIED";
    if (rc.includes("tool")) return "FAILED_TOOL_EXECUTION";
    if (rc.includes("schema") || rc.includes("table")) return "SCHEMA_DRIFT";
    return "INVALID_STATE";
  }
}

export const rootCauseEngine = RootCauseEngine.getInstance();
