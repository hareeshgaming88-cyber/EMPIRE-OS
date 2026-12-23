// File: core/autonomy/autonomous_work_loop.ts
/**
 * Empire OS // Long Run Autonomy Engine: Autonomous Work Loop Daemon
 * 
 * Drives continuous autonomous operations:
 * - Boot-time detection and resumption of unfinished work
 * - Prioritized mission dispatch with dynamic resource gating
 * - Continuous self-healing telemetry and health auditing
 * - Graceful pause and resume lifecycle without state loss
 */

import { EventEmitter } from "events";
import { missionQueueManager, MissionRecord } from "./mission_queue_manager";
import { resourceManager } from "./resource_manager";
import { continuousHealthMonitor, AutonomyHealthTelemetry } from "./continuous_health_monitor";
import { projectTracker } from "./project_tracker";
import { eventBusService, LogLevel } from "../../server/event_bus_service";

export type WorkLoopState = "STOPPED" | "STARTING" | "RUNNING" | "PAUSED" | "DRAINING";

export interface WorkLoopTelemetry {
  state: WorkLoopState;
  cyclesExecuted: number;
  activeMissionId?: string;
  unfinishedMissionsResumed: number;
  totalStepsExecuted: number;
  lastCycleDurationMs: number;
  health: AutonomyHealthTelemetry;
  startedAt: number;
}

export class AutonomousWorkLoop extends EventEmitter {
  private static instance: AutonomousWorkLoop;
  private state: WorkLoopState = "STOPPED";
  private timer: NodeJS.Timeout | null = null;
  private isProcessingCycle: boolean = false;
  private activeMissionId?: string;
  private activeIntervalMs: number = 250;
  private idleIntervalMs: number = Math.max(1000, Number(process.env.EMPIRE_WORK_LOOP_INTERVAL_MS) || 5000);
  private cyclesExecuted: number = 0;
  private totalStepsExecuted: number = 0;
  private startedAt: number = Date.now();
  private lastCycleDuration: number = 0;
  private unfinishedResumedCount: number = 0;
  private latestHealthTelemetry?: AutonomyHealthTelemetry;

  private constructor() {
    super();
    // Automatically detect and resume unfinished work on boot
    setImmediate(() => this.initializeOnBoot());
  }

  public static getInstance(): AutonomousWorkLoop {
    if (!AutonomousWorkLoop.instance) {
      AutonomousWorkLoop.instance = new AutonomousWorkLoop();
    }
    return AutonomousWorkLoop.instance;
  }

  private initializeOnBoot(): void {
    const unfinished = missionQueueManager.detectUnfinishedWork();
    if (unfinished.length > 0) {
      const resumed = missionQueueManager.resumeUnfinishedWork();
      this.unfinishedResumedCount = resumed.length;
      eventBusService.emitLog(
        "WORK_LOOP",
        `Autonomous Work Loop boot check: detected and resumed ${resumed.length} unfinished mission(s).`,
        LogLevel.INFO
      );
    }
  }

  private configureIntervals(cycleIntervalMs?: number): void {
    const envIdle = Number(process.env.EMPIRE_WORK_LOOP_INTERVAL_MS);
    if (typeof cycleIntervalMs === "number" && Number.isFinite(cycleIntervalMs) && cycleIntervalMs > 0) {
      this.activeIntervalMs = Math.max(50, cycleIntervalMs);
      this.idleIntervalMs = Math.max(this.activeIntervalMs, Number.isFinite(envIdle) && envIdle > 0 ? envIdle : Math.max(cycleIntervalMs, 1000));
    } else {
      this.activeIntervalMs = 250;
      this.idleIntervalMs = Math.max(1000, Number.isFinite(envIdle) && envIdle > 0 ? envIdle : 5000);
    }
  }

  /**
   * Start the continuous autonomous work loop
   */
  public start(cycleIntervalMs?: number): boolean {
    if (this.state === "RUNNING") return false;

    this.configureIntervals(cycleIntervalMs);
    this.state = "RUNNING";
    this.startedAt = Date.now();

    eventBusService.emitLog(
      "WORK_LOOP",
      `Autonomous Work Loop started (Active: ${this.activeIntervalMs}ms, Idle: ${this.idleIntervalMs}ms). Operating continuously.`,
      LogLevel.INFO
    );

    this.scheduleNextCycle(this.activeIntervalMs);
    this.emit("stateChanged", this.state);
    return true;
  }

  /**
   * Safely pause the work loop without discarding state
   */
  public pause(): boolean {
    if (this.state !== "RUNNING") return false;

    this.state = "PAUSED";
    if (this.timer) {
      clearTimeout(this.timer);
      this.timer = null;
    }

    eventBusService.emitLog(
      "WORK_LOOP",
      `Autonomous Work Loop safely paused. Active mission checkpoints preserved.`,
      LogLevel.INFO
    );

    this.emit("stateChanged", this.state);
    return true;
  }

  /**
   * Resume the work loop from pause
   */
  public resume(cycleIntervalMs?: number): boolean {
    if (this.state !== "PAUSED") return false;

    if (cycleIntervalMs !== undefined) {
      this.configureIntervals(cycleIntervalMs);
    }

    this.state = "RUNNING";
    eventBusService.emitLog(
      "WORK_LOOP",
      `Autonomous Work Loop resumed. Continuing mission execution.`,
      LogLevel.INFO
    );

    this.scheduleNextCycle(this.activeIntervalMs);
    this.emit("stateChanged", this.state);
    return true;
  }

  /**
   * Stop the work loop
   */
  public stop(): boolean {
    this.state = "STOPPED";
    this.activeMissionId = undefined;
    if (this.timer) {
      clearTimeout(this.timer);
      this.timer = null;
    }
    this.emit("stateChanged", this.state);
    return true;
  }

  private scheduleNextCycle(delayMs: number): void {
    if (this.state !== "RUNNING") return;

    this.timer = setTimeout(async () => {
      let didWork = false;
      try {
        didWork = await this.executeSingleCycle();
      } catch (err: any) {
        eventBusService.emitLog(
          "WORK_LOOP",
          `Autonomous work cycle error recovered: ${err?.message || String(err)}`,
          LogLevel.WARN
        );
      }

      if (this.state !== "RUNNING") return;

      const hasPendingWork = didWork || missionQueueManager.getNextEligibleMission() !== null;
      const nextDelay = hasPendingWork ? this.activeIntervalMs : this.idleIntervalMs;
      this.scheduleNextCycle(nextDelay);
    }, delayMs);

    if (this.timer.unref) {
      this.timer.unref();
    }
  }

  /**
   * Execute a single autonomous work cycle
   */
  public async executeSingleCycle(currentTime: number = Date.now()): Promise<boolean> {
    if (this.isProcessingCycle) return false;
    this.isProcessingCycle = true;
    const start = Date.now();

    try {
      this.cyclesExecuted++;

      // 1. Health Audit & Stall Monitoring
      const activeMissions = missionQueueManager
        .listMissions({ status: "IN_PROGRESS" })
        .map((m) => ({
          id: m.id,
          currentStepIndex: m.currentStepIndex,
          lastProgressAt: m.lastProgressAt,
          title: m.title,
        }));

      this.latestHealthTelemetry = await continuousHealthMonitor.auditHealthCycle(activeMissions);

      // 2. Select Next Eligible Mission based on Priority Engine & Dependencies
      const mission = missionQueueManager.getNextEligibleMission(currentTime);
      if (!mission) {
        // Idle cycle
        return false;
      }

      // 3. Acquire Resource Slot
      const allocation = resourceManager.acquireSlot(mission.id, mission.priority);
      if (!allocation) {
        // Resources momentarily constrained: back off
        return false;
      }

      mission.allocationId = allocation.id;
      this.activeMissionId = mission.id;

      // 4. Execute Next Mission Step
      const result = await missionQueueManager.executeMissionStep(mission.id);
      this.totalStepsExecuted++;

      // 5. Update linked Project if applicable
      if (mission.projectId) {
        const prj = projectTracker.getProject(mission.projectId);
        if (prj) {
          projectTracker.recalculateProjectProgress(prj, currentTime);
        }
      }

      return result.success;
    } finally {
      this.activeMissionId = undefined;
      this.lastCycleDuration = Date.now() - start;
      this.isProcessingCycle = false;
    }
  }

  public getTelemetry(): WorkLoopTelemetry {
    return {
      state: this.state,
      cyclesExecuted: this.cyclesExecuted,
      activeMissionId: this.activeMissionId,
      unfinishedMissionsResumed: this.unfinishedResumedCount,
      totalStepsExecuted: this.totalStepsExecuted,
      lastCycleDurationMs: this.lastCycleDuration,
      health: this.latestHealthTelemetry || {
        timestamp: Date.now(),
        status: "HEALTHY",
        consecutiveHealthyChecks: 1,
        activeStallsDetected: 0,
        selfHealingEventsTriggered: continuousHealthMonitor.getSelfHealingCount(),
        resources: {
          heapUsedMb: Math.round(process.memoryUsage().heapUsed / (1024 * 1024)),
          rssMb: Math.round(process.memoryUsage().rss / (1024 * 1024)),
          slotsAvailable: 4,
          throttled: false,
        },
        diagnostics: [],
      },
      startedAt: this.startedAt,
    };
  }
}

export const autonomousWorkLoop = AutonomousWorkLoop.getInstance();
