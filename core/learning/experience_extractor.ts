// File: core/learning/experience_extractor.ts
/**
 * Empire OS // Layer 6: Experience Extraction Engine
 * 
 * Ingests multi-step plan outcomes, step execution details, fault recovery events,
 * and errors to synthesize structured, immutable ExperienceRecords.
 */

import crypto from "crypto";
import { persistentDatabase, DatabaseRecord } from "../persistence/database";
import { eventBusService, LogLevel } from "../../server/event_bus_service";
import { BrainPlanOutcome, PlanExecutionSummary } from "../quantix_brain";

export interface ExperienceRecord extends DatabaseRecord {
  id: string;
  planId: string;
  goal: string;
  category: "Code" | "Security" | "Research" | "Architecture" | "System" | "Automation";
  executionStatus: "COMPLETED" | "PARTIAL" | "FAILED" | "AWAITING_CONSENT";
  totalSteps: number;
  successfulSteps: string[];
  failedSteps: Array<{ stepNumber: number; action: string; error: string }>;
  recoveryStrategiesApplied: string[];
  lessonsLearned: string[];
  reusablePatterns: Array<{
    action: string;
    module: string;
    subsystem?: string;
    parameters?: Record<string, any>;
  }>;
  executionDurationMs: number;
  timestamp: number;
}

export interface ExperienceInput {
  goal: string;
  plan: BrainPlanOutcome;
  execution: PlanExecutionSummary;
  category?: ExperienceRecord["category"];
}

export class ExperienceExtractor {
  private static instance: ExperienceExtractor;

  private constructor() {}

  public static getInstance(): ExperienceExtractor {
    if (!ExperienceExtractor.instance) {
      ExperienceExtractor.instance = new ExperienceExtractor();
    }
    return ExperienceExtractor.instance;
  }

  /**
   * Infers task domain category based on goal intent text
   */
  private inferCategory(goal: string): ExperienceRecord["category"] {
    const lower = goal.toLowerCase();
    if (lower.includes("app") || lower.includes("build") || lower.includes("code") || lower.includes("flutter")) {
      return "Code";
    }
    if (lower.includes("security") || lower.includes("vault") || lower.includes("token") || lower.includes("air gap")) {
      return "Security";
    }
    if (lower.includes("diagnostics") || lower.includes("kernel") || lower.includes("health") || lower.includes("watchdog")) {
      return "System";
    }
    if (lower.includes("research") || lower.includes("search") || lower.includes("knowledge")) {
      return "Research";
    }
    if (lower.includes("architecture") || lower.includes("blueprint") || lower.includes("studio")) {
      return "Architecture";
    }
    return "Automation";
  }

  /**
   * Analyzes completed task execution and extracts structured lessons & reusable patterns
   */
  public extractExperience(input: ExperienceInput): ExperienceRecord {
    const now = Date.now();
    const id = `exp-${now}-${crypto.randomBytes(3).toString("hex")}`;
    const category = input.category || this.inferCategory(input.goal);

    const successfulSteps: string[] = [];
    const failedSteps: Array<{ stepNumber: number; action: string; error: string }> = [];
    const recoveryStrategies: string[] = [];
    const lessonsLearned: string[] = [];
    const reusablePatterns: ExperienceRecord["reusablePatterns"] = [];

    // 1. Analyze Step Results
    for (const stepRes of input.execution.stepResults) {
      if (stepRes.status === "SUCCESS") {
        successfulSteps.push(`Step ${stepRes.stepNumber}: ${stepRes.action} [${stepRes.subsystem}]`);
        reusablePatterns.push({
          action: stepRes.action,
          module: stepRes.targetModule,
          subsystem: stepRes.subsystem,
          parameters: stepRes.output?.parameters,
        });
      } else if (stepRes.status === "FAILED" || stepRes.status === "BLOCKED") {
        failedSteps.push({
          stepNumber: stepRes.stepNumber,
          action: stepRes.action,
          error: stepRes.error || "Step failed during dispatch.",
        });
      }

      if (stepRes.retriesAttempted > 0) {
        recoveryStrategies.push(`Step ${stepRes.stepNumber} required ${stepRes.retriesAttempted} retries to stabilize.`);
      }
    }

    // 2. Synthesize High-Level Lessons Learned
    if (input.execution.status === "COMPLETED") {
      lessonsLearned.push(`Workflow for "${input.goal}" completed with ${successfulSteps.length}/${input.execution.totalSteps} steps nominal.`);
      if (input.execution.recoveryAttempts > 0) {
        lessonsLearned.push(`Autonomous fault recovery resolved ${input.execution.recoveryAttempts} runtime anomalies without human interruption.`);
      }
    } else {
      lessonsLearned.push(`Workflow halted with status ${input.execution.status}. Blockers: ${failedSteps.map(f => f.action).join(", ")}`);
    }

    // Capture latency and throughput observation
    if (input.execution.totalDurationMs < 500) {
      lessonsLearned.push("High execution velocity achieved (< 500ms). Pattern demonstrates low latency overhead.");
    }

    const record: ExperienceRecord = {
      id,
      planId: input.plan.planId,
      goal: input.goal,
      category,
      executionStatus: input.execution.status,
      totalSteps: input.execution.totalSteps,
      successfulSteps,
      failedSteps,
      recoveryStrategiesApplied: recoveryStrategies,
      lessonsLearned,
      reusablePatterns,
      executionDurationMs: input.execution.totalDurationMs,
      timestamp: now,
      createdAt: now,
      updatedAt: now,
    };

    persistentDatabase.insert("experiences", record);

    eventBusService.emitLog({
      level: LogLevel.INFO,
      message: `[ExperienceExtractor] Extracted experience from "${input.goal}" (${successfulSteps.length} successes, ${failedSteps.length} faults, ${lessonsLearned.length} lessons)`,
      tokens: 16,
      source_agent: "LEARNING",
    });

    return record;
  }

  /**
   * Retrieves past experiences
   */
  public listExperiences(limit: number = 50): ExperienceRecord[] {
    return persistentDatabase.list<ExperienceRecord>("experiences").slice(-limit);
  }

  /**
   * Retrieves experience by ID
   */
  public getExperience(id: string): ExperienceRecord | null {
    return persistentDatabase.get<ExperienceRecord>("experiences", id);
  }
}

export const experienceExtractor = ExperienceExtractor.getInstance();
