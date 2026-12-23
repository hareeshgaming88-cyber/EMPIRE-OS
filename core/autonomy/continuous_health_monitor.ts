// File: core/autonomy/continuous_health_monitor.ts
/**
 * Empire OS // Long Run Autonomy Engine: Continuous Health Monitor
 * 
 * Provides round-the-clock autonomous health probing, stall and deadlock detection,
 * memory leak telemetry, and automated self-healing triggers.
 */

import { EventEmitter } from "events";
import { runtimeMonitor } from "../self_maintenance/runtime_monitor";
import { repairEngine } from "../self_maintenance/repair_engine";
import { resourceManager } from "./resource_manager";
import { eventBusService, LogLevel } from "../../server/event_bus_service";

export type AutonomyHealthStatus = "HEALTHY" | "DEGRADED" | "HEALING" | "CRITICAL";

export interface AutonomyHealthTelemetry {
  timestamp: number;
  status: AutonomyHealthStatus;
  consecutiveHealthyChecks: number;
  activeStallsDetected: number;
  selfHealingEventsTriggered: number;
  resources: {
    heapUsedMb: number;
    rssMb: number;
    slotsAvailable: number;
    throttled: boolean;
  };
  lastSelfHealingIncident?: string;
  diagnostics: string[];
}

export class ContinuousHealthMonitor extends EventEmitter {
  private static instance: ContinuousHealthMonitor;
  private consecutiveHealthy: number = 0;
  private selfHealingCounter: number = 0;
  private lastHealingSummary?: string;

  private constructor() {
    super();
  }

  public static getInstance(): ContinuousHealthMonitor {
    if (!ContinuousHealthMonitor.instance) {
      ContinuousHealthMonitor.instance = new ContinuousHealthMonitor();
    }
    return ContinuousHealthMonitor.instance;
  }

  /**
   * Run comprehensive continuous health audit cycle
   */
  public async auditHealthCycle(activeMissions: Array<{ id: string; currentStepIndex: number; lastProgressAt: number; title: string }>): Promise<AutonomyHealthTelemetry> {
    const now = Date.now();
    const resStatus = resourceManager.getStatus();
    const unresolvedErrors = runtimeMonitor.getUnresolvedErrors();
    const diagnostics: string[] = [];
    let stallsDetected = 0;

    // 1. Audit active missions for stalls (no progress in > 60 seconds)
    for (const mission of activeMissions) {
      const elapsed = now - mission.lastProgressAt;
      if (elapsed > 60000) {
        stallsDetected++;
        diagnostics.push(`Mission [${mission.id}] "${mission.title}" stalled at step ${mission.currentStepIndex} (${Math.round(elapsed / 1000)}s elapsed)`);
      }
    }

    // 2. Audit memory pressure
    if (resStatus.throttleState === "CRITICAL_PRESSURE") {
      diagnostics.push(`Severe memory pressure: heap used ${resStatus.memoryUsageMb.heapUsed}MB`);
    }

    // 3. Autonomous Self-Healing Trigger: If stalls or critical errors found, trigger healing
    let currentStatus: AutonomyHealthStatus = "HEALTHY";
    if (stallsDetected > 0 || unresolvedErrors.length > 0 || resStatus.throttleState === "CRITICAL_PRESSURE") {
      currentStatus = stallsDetected > 0 ? "DEGRADED" : "HEALING";

      if (stallsDetected > 0) {
        // Automatically report error and trigger repair engine
        const recorded = runtimeMonitor.recordError({
          source: "continuous_health_monitor",
          message: `Stalled mission detected: ${diagnostics[0]}`,
          severity: "HIGH",
          context: { stallsDetected, activeMissionsCount: activeMissions.length },
        });

        this.selfHealingCounter++;
        try {
          const repairResult = await repairEngine.diagnoseAndRepair(recorded);
          this.lastHealingSummary = `Self-healed stall via ${repairResult.strategy} (Verified: ${repairResult.verified})`;
          diagnostics.push(this.lastHealingSummary);
        } catch (err: any) {
          diagnostics.push(`Automated self-healing failed: ${err.message}`);
        }
      }

      this.consecutiveHealthy = 0;
    } else {
      this.consecutiveHealthy++;
    }

    const telemetry: AutonomyHealthTelemetry = {
      timestamp: now,
      status: currentStatus,
      consecutiveHealthyChecks: this.consecutiveHealthy,
      activeStallsDetected: stallsDetected,
      selfHealingEventsTriggered: this.selfHealingCounter,
      resources: {
        heapUsedMb: resStatus.memoryUsageMb.heapUsed,
        rssMb: resStatus.memoryUsageMb.rss,
        slotsAvailable: resStatus.availableSlots,
        throttled: resStatus.throttleState !== "NOMINAL",
      },
      lastSelfHealingIncident: this.lastHealingSummary,
      diagnostics,
    };

    this.emit("healthTelemetry", telemetry);
    return telemetry;
  }

  public getSelfHealingCount(): number {
    return this.selfHealingCounter;
  }
}

export const continuousHealthMonitor = ContinuousHealthMonitor.getInstance();
