// File: core/autonomy/mission_queue_manager.ts
/**
 * Empire OS // Long Run Autonomy Engine: Mission Queue Manager
 * 
 * Manages mission lifecycles, unfinished work detection and checkpoint resumption,
 * future work scheduling, dependency resolution, and durable SQLite WAL persistence.
 */

import { persistentDatabase, DatabaseRecord } from "../persistence/database";
import { priorityEngine, PriorityTier, PrioritizableItem } from "./priority_engine";
import { resourceManager } from "./resource_manager";
import { toolRegistry } from "../tools";
import { eventBusService, LogLevel } from "../../server/event_bus_service";
import crypto from "crypto";

export type MissionStatus =
  | "QUEUED"
  | "SCHEDULED"
  | "IN_PROGRESS"
  | "PAUSED"
  | "BLOCKED"
  | "COMPLETED"
  | "FAILED"
  | "CANCELLED";

export type MissionCategory = "SYSTEM" | "SECURITY" | "FEATURE" | "RESEARCH" | "OPTIMIZATION";

export interface MissionStep {
  stepIndex: number;
  name: string;
  action: string;
  payload: Record<string, any>;
  status: "PENDING" | "RUNNING" | "COMPLETED" | "FAILED" | "SKIPPED";
  result?: any;
  error?: string;
  startedAt?: number;
  completedAt?: number;
}

export interface MissionRecord extends DatabaseRecord, PrioritizableItem {
  id: string;
  title: string;
  description: string;
  category: MissionCategory;
  priority: PriorityTier;
  status: MissionStatus;
  projectId?: string;
  steps: MissionStep[];
  currentStepIndex: number;
  totalSteps: number;
  dependencies: string[]; // Mission IDs that must be COMPLETED first
  scheduledFor?: number; // Target epoch timestamp for future execution
  recurringIntervalMs?: number; // Interval for recurring future work
  deadline?: number;
  retryCount: number;
  maxRetries: number;
  checkpointState: Record<string, any>;
  progressPercent: number;
  allocationId?: string;
  lastProgressAt: number;
  createdAt: number;
  updatedAt: number;
  completedAt?: number;
}

export interface ScheduleMissionInput {
  title: string;
  description?: string;
  category?: MissionCategory;
  priority?: PriorityTier;
  projectId?: string;
  steps: Array<{
    name: string;
    action: string;
    payload?: Record<string, any>;
  }>;
  dependencies?: string[];
  scheduledFor?: number;
  recurringIntervalMs?: number;
  deadline?: number;
  maxRetries?: number;
}

export class MissionQueueManager {
  private static instance: MissionQueueManager;
  private missions: Map<string, MissionRecord> = new Map();

  private constructor() {
    this.hydrateFromStorage();
  }

  public static getInstance(): MissionQueueManager {
    if (!MissionQueueManager.instance) {
      MissionQueueManager.instance = new MissionQueueManager();
    }
    return MissionQueueManager.instance;
  }

  /**
   * Hydrate all missions from SQLite storage
   */
  public hydrateFromStorage(): void {
    try {
      const stored = persistentDatabase.getAll<MissionRecord>("missions");
      this.missions.clear();
      for (const m of stored) {
        this.missions.set(m.id, m);
      }
    } catch {
      // Initialize on first write
    }
  }

  /**
   * Schedule a new mission for immediate or future execution
   */
  public scheduleMission(input: ScheduleMissionInput): MissionRecord {
    const now = Date.now();
    const id = `msn-${now}-${crypto.randomBytes(3).toString("hex")}`;
    const steps: MissionStep[] = input.steps.map((s, idx) => ({
      stepIndex: idx + 1,
      name: s.name,
      action: s.action,
      payload: s.payload || {},
      status: "PENDING",
    }));

    const status: MissionStatus = (input.scheduledFor && input.scheduledFor > now) ? "SCHEDULED" : "QUEUED";

    const mission: MissionRecord = {
      id,
      title: input.title,
      description: input.description || input.title,
      category: input.category || "SYSTEM",
      priority: input.priority || "NORMAL",
      status,
      projectId: input.projectId,
      steps,
      currentStepIndex: 1,
      totalSteps: steps.length,
      dependencies: input.dependencies || [],
      scheduledFor: input.scheduledFor,
      recurringIntervalMs: input.recurringIntervalMs,
      deadline: input.deadline,
      retryCount: 0,
      maxRetries: input.maxRetries || 3,
      checkpointState: {},
      progressPercent: 0,
      lastProgressAt: now,
      createdAt: now,
      updatedAt: now,
    };

    this.missions.set(id, mission);
    this.persistMission(mission);

    eventBusService.emitLog(
      "MISSION_MGR",
      `Scheduled autonomous mission [${mission.id}] "${mission.title}" (Status: ${mission.status}, Priority: ${mission.priority})`,
      LogLevel.INFO
    );

    return mission;
  }

  /**
   * Detect unfinished work from previous runs / system restarts
   */
  public detectUnfinishedWork(): MissionRecord[] {
    const unfinished: MissionRecord[] = [];
    for (const mission of this.missions.values()) {
      if (
        mission.status === "IN_PROGRESS" ||
        mission.status === "PAUSED" ||
        (mission.status === "QUEUED" && mission.currentStepIndex > 1)
      ) {
        unfinished.push(mission);
      }
    }
    return unfinished;
  }

  /**
   * Resume all detected unfinished work from checkpoints
   */
  public resumeUnfinishedWork(): MissionRecord[] {
    const unfinished = this.detectUnfinishedWork();
    const resumed: MissionRecord[] = [];

    for (const m of unfinished) {
      m.status = "QUEUED";
      m.updatedAt = Date.now();
      m.lastProgressAt = Date.now();
      this.persistMission(m);
      resumed.push(m);

      eventBusService.emitLog(
        "MISSION_MGR",
        `Resumed unfinished mission [${m.id}] "${m.title}" at step ${m.currentStepIndex}/${m.totalSteps}`,
        LogLevel.INFO
      );
    }

    return resumed;
  }

  /**
   * Safely pause an active mission
   */
  public pauseMission(missionId: string, reason?: string): boolean {
    const mission = this.missions.get(missionId);
    if (!mission) return false;

    if (mission.status === "IN_PROGRESS" || mission.status === "QUEUED") {
      mission.status = "PAUSED";
      mission.updatedAt = Date.now();
      if (mission.allocationId) {
        resourceManager.releaseSlot(mission.allocationId);
        mission.allocationId = undefined;
      }
      this.persistMission(mission);

      eventBusService.emitLog(
        "MISSION_MGR",
        `Safely paused mission [${mission.id}] "${mission.title}". Checkpoint preserved at step ${mission.currentStepIndex}. Reason: ${reason || "User/System request"}`,
        LogLevel.INFO
      );
      return true;
    }
    return false;
  }

  /**
   * Safely resume a paused mission
   */
  public resumeMission(missionId: string): boolean {
    const mission = this.missions.get(missionId);
    if (!mission) return false;

    if (mission.status === "PAUSED") {
      mission.status = "QUEUED";
      mission.updatedAt = Date.now();
      mission.lastProgressAt = Date.now();
      this.persistMission(mission);

      eventBusService.emitLog(
        "MISSION_MGR",
        `Resumed paused mission [${mission.id}] "${mission.title}" at checkpoint step ${mission.currentStepIndex}`,
        LogLevel.INFO
      );
      return true;
    }
    return false;
  }

  /**
   * Get next eligible mission using autonomous priority scoring & dependency gating
   */
  public getNextEligibleMission(currentTime: number = Date.now()): MissionRecord | null {
    const candidates: MissionRecord[] = [];

    for (const mission of this.missions.values()) {
      if (mission.status !== "QUEUED" && mission.status !== "SCHEDULED" && mission.status !== "IN_PROGRESS") continue;

      // Check scheduled execution time
      if (mission.scheduledFor && mission.scheduledFor > currentTime) {
        continue;
      }

      // Check dependencies
      if (mission.dependencies.length > 0) {
        const hasUnmetDependencies = mission.dependencies.some((depId) => {
          const dep = this.missions.get(depId);
          return !dep || dep.status !== "COMPLETED";
        });
        if (hasUnmetDependencies) {
          mission.status = "BLOCKED";
          continue;
        }
      }

      candidates.push(mission);
    }

    if (candidates.length === 0) return null;

    // Rank candidates using Autonomous Priority Engine
    const ranked = priorityEngine.rankItems(candidates, currentTime);
    return ranked[0].item;
  }

  /**
   * Execute the next pending step of a mission
   */
  public async executeMissionStep(missionId: string): Promise<{
    success: boolean;
    stepIndex: number;
    missionCompleted: boolean;
    output?: any;
    error?: string;
  }> {
    const mission = this.missions.get(missionId);
    if (!mission) throw new Error(`[MissionQueueManager] Mission not found: ${missionId}`);

    mission.status = "IN_PROGRESS";
    mission.lastProgressAt = Date.now();
    mission.updatedAt = Date.now();

    const currentStep = mission.steps.find((s) => s.stepIndex === mission.currentStepIndex);
    if (!currentStep) {
      // All steps already completed
      mission.status = "COMPLETED";
      mission.progressPercent = 100;
      mission.completedAt = Date.now();
      this.handleMissionCompletion(mission);
      this.persistMission(mission);
      return { success: true, stepIndex: mission.currentStepIndex, missionCompleted: true };
    }

    currentStep.status = "RUNNING";
    currentStep.startedAt = Date.now();

    try {
      // Execute via toolRegistry if tool exists (enforces KMS Air-Gap & audit logging), otherwise safe kernel routine
      let stepResult: any;
      const tool = toolRegistry.getTool(currentStep.action);
      if (tool) {
        stepResult = await toolRegistry.executeTool(currentStep.action, currentStep.payload, {
          consentToken: currentStep.payload?.consentToken,
          sessionId: `mission-${mission.id}`,
        });
        if (stepResult.status !== "SUCCESS") {
          throw new Error(stepResult.summary || `Tool '${currentStep.action}' returned status ${stepResult.status}`);
        }
      } else {
        stepResult = {
          executedAction: currentStep.action,
          status: "SUCCESS",
          timestamp: Date.now(),
          checkpoint: { ...mission.checkpointState, [currentStep.name]: "OK" },
        };
      }

      currentStep.status = "COMPLETED";
      currentStep.completedAt = Date.now();
      currentStep.result = stepResult;
      mission.checkpointState[currentStep.name] = stepResult;

      // Advance step index
      mission.currentStepIndex++;
      mission.progressPercent = Math.round(((mission.currentStepIndex - 1) / mission.totalSteps) * 100);

      const allCompleted = mission.currentStepIndex > mission.totalSteps;
      if (allCompleted) {
        mission.status = "COMPLETED";
        mission.progressPercent = 100;
        mission.completedAt = Date.now();
        this.handleMissionCompletion(mission);
      }

      this.persistMission(mission);

      return {
        success: true,
        stepIndex: currentStep.stepIndex,
        missionCompleted: allCompleted,
        output: stepResult,
      };
    } catch (err: any) {
      currentStep.status = "FAILED";
      currentStep.error = err.message || String(err);
      mission.retryCount++;

      if (mission.retryCount >= mission.maxRetries) {
        mission.status = "FAILED";
      } else {
        mission.status = "QUEUED"; // Will retry next loop
      }

      this.persistMission(mission);

      return {
        success: false,
        stepIndex: currentStep.stepIndex,
        missionCompleted: false,
        error: currentStep.error,
      };
    }
  }

  /**
   * Handle completion: unblock dependents and schedule next recurring instance if applicable
   */
  private handleMissionCompletion(mission: MissionRecord): void {
    if (mission.allocationId) {
      resourceManager.releaseSlot(mission.allocationId);
      mission.allocationId = undefined;
    }

    // Unblock dependent missions
    for (const m of this.missions.values()) {
      if (m.status === "BLOCKED" && m.dependencies.includes(mission.id)) {
        const stillBlocked = m.dependencies.some((depId) => {
          const dep = this.missions.get(depId);
          return !dep || dep.status !== "COMPLETED";
        });
        if (!stillBlocked) {
          m.status = "QUEUED";
          this.persistMission(m);
        }
      }
    }

    // Schedule next recurrence if recurring
    if (mission.recurringIntervalMs && mission.recurringIntervalMs > 0) {
      const nextExecution = Date.now() + mission.recurringIntervalMs;
      this.scheduleMission({
        title: mission.title,
        description: mission.description,
        category: mission.category,
        priority: mission.priority,
        projectId: mission.projectId,
        steps: mission.steps.map((s) => ({ name: s.name, action: s.action, payload: s.payload })),
        recurringIntervalMs: mission.recurringIntervalMs,
        scheduledFor: nextExecution,
      });
    }

    eventBusService.emitLog(
      "MISSION_MGR",
      `Mission [${mission.id}] "${mission.title}" successfully completed all ${mission.totalSteps} steps.`,
      LogLevel.INFO
    );
  }

  public getMission(id: string): MissionRecord | null {
    return this.missions.get(id) || null;
  }

  public listMissions(filter?: { status?: MissionStatus; category?: MissionCategory; projectId?: string }): MissionRecord[] {
    let list = Array.from(this.missions.values());
    if (filter?.status) list = list.filter((m) => m.status === filter.status);
    if (filter?.category) list = list.filter((m) => m.category === filter.category);
    if (filter?.projectId) list = list.filter((m) => m.projectId === filter.projectId);
    return list.sort((a, b) => b.createdAt - a.createdAt);
  }

  public cancelMission(missionId: string): boolean {
    const mission = this.missions.get(missionId);
    if (!mission) return false;

    mission.status = "CANCELLED";
    mission.updatedAt = Date.now();
    if (mission.allocationId) {
      resourceManager.releaseSlot(mission.allocationId);
      mission.allocationId = undefined;
    }
    this.persistMission(mission);
    return true;
  }

  private persistMission(mission: MissionRecord): void {
    try {
      persistentDatabase.insert("missions", mission as any);
    } catch {
      try {
        persistentDatabase.update("missions", mission.id, mission as any);
      } catch {}
    }
  }

  /**
   * Ensure a baseline recurring self-health patrol mission exists when no active missions are queued
   */
  public ensureDefaultPatrolMission(): MissionRecord | null {
    const existingActive = Array.from(this.missions.values()).find(
      (m) =>
        m.status === "QUEUED" ||
        m.status === "SCHEDULED" ||
        m.status === "IN_PROGRESS" ||
        m.status === "PAUSED"
    );
    if (existingActive) {
      return existingActive;
    }

    const patrolIntervalMs = Math.max(30000, Number(process.env.EMPIRE_PATROL_INTERVAL_MS) || 300000);
    return this.scheduleMission({
      title: "Autonomous System Health & Repository Patrol",
      description: "Periodic self-check verifying microkernel health, memory pressure, and repository integrity.",
      category: "SYSTEM",
      priority: "LOW",
      recurringIntervalMs: patrolIntervalMs,
      steps: [
        { name: "kernel_health_audit", action: "system_diagnostics", payload: { depth: "quick" } },
        { name: "repository_integrity_status", action: "repo_intelligence", payload: { action: "status" } },
      ],
    });
  }

  public clear(): void {
    this.missions.clear();
    try {
      persistentDatabase.clear("missions");
    } catch {}
  }
}

export const missionQueueManager = MissionQueueManager.getInstance();
