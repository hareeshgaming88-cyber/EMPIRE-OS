// File: core/learning/reflection_engine.ts
/**
 * Empire OS // Layer 6: Reflection Engine
 * 
 * Performs cognitive post-mortem analysis on completed executions.
 * Synthesizes root causes, improvement suggestions, reusable strategies,
 * and updates or promotes knowledge into the Skill Memory Engine.
 */

import crypto from "crypto";
import { persistentDatabase, DatabaseRecord } from "../persistence/database";
import { eventBusService, LogLevel } from "../../server/event_bus_service";
import { ExperienceRecord } from "./experience_extractor";
import { skillMemoryEngine, ReusableSkill, SkillStepDefinition } from "../memory/skill_memory";

export interface ReflectionSummary extends DatabaseRecord {
  id: string;
  experienceId: string;
  goal: string;
  category: ExperienceRecord["category"];
  taskOutcome: "SUCCESS" | "PARTIAL_SUCCESS" | "FAILURE";
  successFactors: string[];
  rootCauseAnalysis: string[];
  improvementSuggestions: string[];
  reusableKnowledge: {
    skillCreated?: boolean;
    skillId?: string;
    skillName?: string;
    updatedExistingSkill?: boolean;
    confidenceImpact: string;
  };
  timestamp: number;
}

export class ReflectionEngine {
  private static instance: ReflectionEngine;

  private constructor() {}

  public static getInstance(): ReflectionEngine {
    if (!ReflectionEngine.instance) {
      ReflectionEngine.instance = new ReflectionEngine();
    }
    return ReflectionEngine.instance;
  }

  /**
   * Performs systematic reflection over an ExperienceRecord,
   * generates insights, and updates or registers skills in SkillMemory.
   */
  public async reflectAndLearn(experience: ExperienceRecord): Promise<ReflectionSummary> {
    const now = Date.now();
    const id = `ref-${now}-${crypto.randomBytes(3).toString("hex")}`;

    const isSuccess = experience.executionStatus === "COMPLETED";
    const isPartial = experience.executionStatus === "PARTIAL" || experience.executionStatus === "AWAITING_CONSENT";
    const taskOutcome = isSuccess ? "SUCCESS" : isPartial ? "PARTIAL_SUCCESS" : "FAILURE";

    const successFactors: string[] = [];
    const rootCauses: string[] = [];
    const improvementSuggestions: string[] = [];

    // 1. Success Factor Analysis
    if (isSuccess) {
      successFactors.push(`All ${experience.totalSteps} planned steps completed nominally.`);
      if (experience.recoveryStrategiesApplied && experience.recoveryStrategiesApplied.length > 0) {
        successFactors.push(`Self-healing resilience mechanism successfully intercepted step faults.`);
      }
      if (experience.reusablePatterns && experience.reusablePatterns.length > 0) {
        successFactors.push(`Deterministic action sequence [${experience.reusablePatterns.map(p => p.action).join(" -> ")}] proved valid.`);
      }
    }

    // 2. Failure Root Cause Analysis
    if (!isSuccess || (experience.failedSteps && experience.failedSteps.length > 0)) {
      for (const fail of (experience.failedSteps || [])) {
        rootCauses.push(`Step ${fail.stepNumber} [${fail.action}]: ${fail.error}`);
        improvementSuggestions.push(`Add defensive pre-check or alternative tool fallback for action "${fail.action}".`);
      }
      if (experience.executionStatus === "AWAITING_CONSENT") {
        rootCauses.push("Sensitive capability execution paused at Operator Consent Gate.");
        improvementSuggestions.push("Ensure cryptographic capability token is pre-issued or requested prior to batch execution.");
      }
    }

    // 3. Efficiency & Optimization Checks
    if (experience.executionDurationMs > 3000) {
      improvementSuggestions.push("Execution latency exceeded 3000ms. Consider parallelizing non-dependent plan steps.");
    }

    // 4. Update or Synthesize Skill in Skill Memory
    const existingSkills = skillMemoryEngine.listSkills();
    const normalizedGoal = (experience.goal || "").toLowerCase().trim();

    // Check if an existing skill matches the goal
    const matchedSkill = existingSkills.find(s =>
      (s.triggerPatterns || []).some(p => normalizedGoal.includes(p.toLowerCase()) || p.toLowerCase().includes(normalizedGoal))
    );

    let skillActionDetails: ReflectionSummary["reusableKnowledge"] = {
      confidenceImpact: "NEUTRAL",
    };

    if (matchedSkill) {
      // Update existing skill
      const updated = skillMemoryEngine.recordExecutionOutcome(matchedSkill.id, isSuccess, {
        output: isSuccess ? `Successfully accomplished: ${experience.goal}` : undefined,
        failurePattern: (experience.failedSteps || []).map(f => f.error).join("; ") || undefined,
        recoveryPattern: (experience.recoveryStrategiesApplied || []).join("; ") || undefined,
      });

      skillActionDetails = {
        skillCreated: false,
        skillId: matchedSkill.id,
        skillName: matchedSkill.name,
        updatedExistingSkill: true,
        confidenceImpact: updated ? `Confidence recalibrated to ${(updated.confidence * 100).toFixed(1)}%` : "UNCHANGED",
      };
    } else if (isSuccess && experience.reusablePatterns && experience.reusablePatterns.length > 0) {
      // Synthesize a novel reusable skill if task succeeded
      const skillName = this.generateSkillName(experience.goal, experience.category);
      const executionSteps: SkillStepDefinition[] = (experience.reusablePatterns || []).map(p => ({
        action: p.action,
        module: p.module,
        subsystem: p.subsystem,
        parameters: p.parameters,
      }));

      const newSkill = skillMemoryEngine.registerSkill({
        name: skillName,
        category: experience.category,
        triggerPatterns: this.generateTriggerPatterns(experience.goal),
        executionSteps,
        successfulOutputs: [`Validated execution of "${experience.goal}"`],
        failurePatterns: (experience.failedSteps || []).map(f => f.error),
        recoveryPatterns: experience.recoveryStrategiesApplied || [],
        confidence: 0.85,
        usageCount: 1,
        successCount: 1,
        failureCount: 0,
      });

      skillActionDetails = {
        skillCreated: true,
        skillId: newSkill.id,
        skillName: newSkill.name,
        updatedExistingSkill: false,
        confidenceImpact: `Initial confidence set at ${(newSkill.confidence * 100).toFixed(1)}%`,
      };
    }

    const summary: ReflectionSummary = {
      id,
      experienceId: experience.id,
      goal: experience.goal,
      category: experience.category,
      taskOutcome,
      successFactors,
      rootCauseAnalysis: rootCauses,
      improvementSuggestions,
      reusableKnowledge: skillActionDetails,
      timestamp: now,
      createdAt: now,
      updatedAt: now,
    };

    persistentDatabase.insert("reflections", summary);

    eventBusService.emitLog({
      level: LogLevel.INFO,
      message: `[ReflectionEngine] Post-task reflection concluded for "${experience.goal}": ${taskOutcome}. ${skillActionDetails.skillCreated ? `Synthesized new skill "${skillActionDetails.skillName}"` : skillActionDetails.updatedExistingSkill ? `Updated skill "${skillActionDetails.skillName}"` : "Insights archived."}`,
      tokens: 18,
      source_agent: "LEARNING",
    });

    return summary;
  }

  private generateSkillName(goal: string, category: string): string {
    const cleaned = goal.replace(/^(build|create|run|execute|open|check|test)\s+/i, "");
    const words = cleaned.split(" ").slice(0, 3).map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(" ");
    return `Reusable Workflow: ${words || category} Routine`;
  }

  private generateTriggerPatterns(goal: string): string[] {
    const lower = goal.toLowerCase().trim();
    const words = lower.split(/\s+/).filter(w => w.length > 2);
    const patterns = [lower];
    if (words.length >= 2) {
      patterns.push(words.slice(0, 2).join(" "));
      patterns.push(words.slice(-2).join(" "));
    }
    return Array.from(new Set(patterns));
  }

  public listReflections(limit: number = 50): ReflectionSummary[] {
    return persistentDatabase.list<ReflectionSummary>("reflections").slice(-limit);
  }

  public getReflection(id: string): ReflectionSummary | null {
    return persistentDatabase.get<ReflectionSummary>("reflections", id);
  }
}

export const reflectionEngine = ReflectionEngine.getInstance();
