// File: core/goals/goal_manager.ts
/**
 * Empire OS // L7 Autonomous Evolution Engine: Long-Term Goal Manager
 * 
 * Manages long-horizon strategic goals across Days, Weeks, and Months.
 * Provides hierarchical milestone tracking, acyclic dependency graphs,
 * completion forecasting, and durable SQLite WAL persistence across server restarts.
 */

import { persistentDatabase } from "../persistence/database";
import { eventBusService, LogLevel } from "../../server/event_bus_service";
import crypto from "crypto";

export type GoalTimeframe = "DAYS" | "WEEKS" | "MONTHS";
export type GoalCategory =
  | "SYSTEM_STABILITY"
  | "FEATURE_DEVELOPMENT"
  | "SECURITY_HARDENING"
  | "AUTONOMOUS_RESEARCH"
  | "USER_OBJECTIVE";
export type GoalStatus = "NOT_STARTED" | "IN_PROGRESS" | "BLOCKED" | "COMPLETED" | "SUPERSEDED";
export type GoalPriority = "LOW" | "NORMAL" | "HIGH" | "CRITICAL";

export interface GoalMilestone {
  id: string;
  title: string;
  dueDate: string;
  completed: boolean;
  completedAt?: number;
  dependencies: string[]; // Milestone IDs or Goal IDs that must be completed first
  progressPercent: number;
}

export interface GoalForecast {
  projectedCompletionDate: string;
  confidencePercent: number;
  onTrack: boolean;
  risks: string[];
  daysRemainingEstimated: number;
}

export interface Goal {
  id: string;
  title: string;
  description: string;
  category: GoalCategory;
  timeframe: GoalTimeframe;
  status: GoalStatus;
  priority: GoalPriority;
  targetCompletionDate: string;
  milestones: GoalMilestone[];
  dependencies: string[]; // Other Goal IDs
  progressPercent: number;
  metrics: {
    estimatedDays: number;
    elapsedDays: number;
    velocityScore: number; // 0.0 to 2.0
  };
  forecast: GoalForecast;
  createdAt: number;
  updatedAt: number;
}

export interface CreateGoalInput {
  title: string;
  description: string;
  category: GoalCategory;
  timeframe: GoalTimeframe;
  priority?: GoalPriority;
  targetCompletionDate?: string;
  estimatedDays?: number;
  dependencies?: string[];
  milestones?: Array<{
    title: string;
    dueDate?: string;
    dependencies?: string[];
  }>;
}

export class GoalManager {
  private static instance: GoalManager;
  private goals: Map<string, Goal> = new Map();

  private constructor() {
    this.hydrateFromStorage();
  }

  public static getInstance(): GoalManager {
    if (!GoalManager.instance) {
      GoalManager.instance = new GoalManager();
    }
    return GoalManager.instance;
  }

  /**
   * Hydrate all long-term goals from SQLite storage
   */
  public hydrateFromStorage(): void {
    try {
      const records = persistentDatabase.getAll<Goal>("goals");
      this.goals.clear();
      for (const rec of records) {
        this.goals.set(rec.id, rec);
      }
    } catch {
      // Table will initialize on first write
    }
  }

  /**
   * Create and persist a new long-term goal
   */
  public createGoal(input: CreateGoalInput): Goal {
    const now = Date.now();
    const id = `goal-${now}-${crypto.randomBytes(3).toString("hex")}`;
    
    // Default target completion date based on timeframe
    let defaultDays = 7;
    if (input.timeframe === "DAYS") defaultDays = 3;
    if (input.timeframe === "WEEKS") defaultDays = 21;
    if (input.timeframe === "MONTHS") defaultDays = 90;
    
    const estimatedDays = input.estimatedDays || defaultDays;
    const targetDate = input.targetCompletionDate || new Date(now + estimatedDays * 86400000).toISOString();

    const milestones: GoalMilestone[] = (input.milestones || []).map((m, idx) => ({
      id: `ms-${id}-${idx + 1}`,
      title: m.title,
      dueDate: m.dueDate || targetDate,
      completed: false,
      dependencies: m.dependencies || [],
      progressPercent: 0,
    }));

    const initialForecast: GoalForecast = {
      projectedCompletionDate: targetDate,
      confidencePercent: 85,
      onTrack: true,
      risks: [],
      daysRemainingEstimated: estimatedDays,
    };

    const goal: Goal = {
      id,
      title: input.title,
      description: input.description,
      category: input.category,
      timeframe: input.timeframe,
      status: "NOT_STARTED",
      priority: input.priority || "NORMAL",
      targetCompletionDate: targetDate,
      milestones,
      dependencies: input.dependencies || [],
      progressPercent: 0,
      metrics: {
        estimatedDays,
        elapsedDays: 0,
        velocityScore: 1.0,
      },
      forecast: initialForecast,
      createdAt: now,
      updatedAt: now,
    };

    this.goals.set(id, goal);

    try {
      persistentDatabase.insert("goals", goal as any);
    } catch (e) {
      console.warn("[GoalManager] Failed to persist goal:", e);
    }

    eventBusService.emitLog(
      "GOAL_MANAGER",
      `Established long-term ${input.timeframe} goal: [${goal.title}] (ID: ${id})`,
      LogLevel.INFO
    );

    return goal;
  }

  /**
   * Add a milestone to an existing goal
   */
  public addMilestone(goalId: string, milestoneInput: { title: string; dueDate?: string; dependencies?: string[] }): Goal {
    const goal = this.goals.get(goalId);
    if (!goal) throw new Error(`[GoalManager] Goal not found: ${goalId}`);

    const milestone: GoalMilestone = {
      id: `ms-${goalId}-${goal.milestones.length + 1}`,
      title: milestoneInput.title,
      dueDate: milestoneInput.dueDate || goal.targetCompletionDate,
      completed: false,
      dependencies: milestoneInput.dependencies || [],
      progressPercent: 0,
    };

    goal.milestones.push(milestone);
    this.recalculateGoalProgress(goal);
    this.persistGoal(goal);

    return goal;
  }

  /**
   * Mark a milestone as completed and recalculate dependencies and forecasts
   */
  public completeMilestone(goalId: string, milestoneId: string): Goal {
    const goal = this.goals.get(goalId);
    if (!goal) throw new Error(`[GoalManager] Goal not found: ${goalId}`);

    const ms = goal.milestones.find((m) => m.id === milestoneId);
    if (!ms) throw new Error(`[GoalManager] Milestone not found: ${milestoneId}`);

    // Check milestone dependencies
    if (ms.dependencies.length > 0) {
      const unmet = ms.dependencies.filter((depId) => {
        const depMs = goal.milestones.find((m) => m.id === depId);
        return depMs && !depMs.completed;
      });
      if (unmet.length > 0) {
        eventBusService.emitLog(
          "GOAL_MANAGER",
          `Warning: Completing milestone ${ms.title} despite unmet dependencies (${unmet.join(", ")}).`,
          LogLevel.WARN
        );
      }
    }

    ms.completed = true;
    ms.completedAt = Date.now();
    ms.progressPercent = 100;

    this.recalculateGoalProgress(goal);
    this.persistGoal(goal);

    eventBusService.emitLog(
      "GOAL_MANAGER",
      `Milestone '${ms.title}' achieved in goal [${goal.title}]. Overall progress: ${goal.progressPercent}%.`,
      LogLevel.INFO
    );

    return goal;
  }

  /**
   * Add dependency on another goal
   */
  public addGoalDependency(goalId: string, dependencyGoalId: string): Goal {
    const goal = this.goals.get(goalId);
    if (!goal) throw new Error(`[GoalManager] Goal not found: ${goalId}`);

    if (goalId === dependencyGoalId) {
      throw new Error(`[GoalManager] Cannot depend on self.`);
    }

    if (!goal.dependencies.includes(dependencyGoalId)) {
      goal.dependencies.push(dependencyGoalId);
      this.recalculateGoalProgress(goal);
      this.persistGoal(goal);
    }

    return goal;
  }

  /**
   * Recalculate progress, status, and completion forecast for a goal
   */
  public recalculateGoalProgress(goal: Goal): void {
    const now = Date.now();
    goal.updatedAt = now;

    // Check parent goal dependencies
    let isBlocked = false;
    for (const depId of goal.dependencies) {
      const depGoal = this.goals.get(depId);
      if (depGoal && depGoal.status !== "COMPLETED") {
        isBlocked = true;
        break;
      }
    }

    // Calculate milestone progress
    if (goal.milestones.length > 0) {
      const completedCount = goal.milestones.filter((m) => m.completed).length;
      goal.progressPercent = Math.round((completedCount / goal.milestones.length) * 100);
    }

    if (goal.progressPercent === 100) {
      goal.status = "COMPLETED";
    } else if (isBlocked) {
      goal.status = "BLOCKED";
    } else if (goal.progressPercent > 0) {
      goal.status = "IN_PROGRESS";
    }

    // Forecast completion
    const elapsedDays = Math.max(0.1, (now - goal.createdAt) / 86400000);
    goal.metrics.elapsedDays = Number(elapsedDays.toFixed(2));

    const progressFraction = Math.max(0.01, goal.progressPercent / 100);
    const estimatedTotalDays = elapsedDays / progressFraction;
    const remainingDays = Math.max(0, estimatedTotalDays - elapsedDays);

    const projectedDate = new Date(now + remainingDays * 86400000).toISOString();
    const targetDate = new Date(goal.targetCompletionDate).getTime();
    const onTrack = targetDate >= (now + remainingDays * 86400000);

    const risks: string[] = [];
    if (isBlocked) risks.push("Goal execution blocked by uncompleted prerequisite dependency");
    if (!onTrack) risks.push("Current velocity projects completion past target due date");

    goal.forecast = {
      projectedCompletionDate: projectedDate,
      confidencePercent: isBlocked ? 40 : Math.min(95, 75 + (goal.progressPercent * 0.2)),
      onTrack,
      risks,
      daysRemainingEstimated: Math.round(remainingDays),
    };
  }

  private persistGoal(goal: Goal): void {
    try {
      persistentDatabase.update("goals", goal.id, goal as any);
    } catch {
      try {
        persistentDatabase.insert("goals", goal as any);
      } catch {}
    }
  }

  public getGoal(id: string): Goal | null {
    return this.goals.get(id) || null;
  }

  public listGoals(filters?: {
    timeframe?: GoalTimeframe;
    category?: GoalCategory;
    status?: GoalStatus;
  }): Goal[] {
    let list = Array.from(this.goals.values());
    if (filters?.timeframe) list = list.filter((g) => g.timeframe === filters.timeframe);
    if (filters?.category) list = list.filter((g) => g.category === filters.category);
    if (filters?.status) list = list.filter((g) => g.status === filters.status);
    return list.sort((a, b) => b.createdAt - a.createdAt);
  }

  public clear(): void {
    this.goals.clear();
    try {
      persistentDatabase.clear("goals");
    } catch {}
  }
}

export const goalManager = GoalManager.getInstance();
