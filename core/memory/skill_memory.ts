// File: core/memory/skill_memory.ts
/**
 * Empire OS // Layer 6: Self-Improving Skill Memory Engine
 * 
 * Provides persistent memory of proven operational skills, reusable execution patterns,
 * failure modes, and recovery strategies. Recalibrates confidence ratings based on
 * live execution outcomes and persists all knowledge to PersistentDatabase.
 */

import crypto from "crypto";
import { persistentDatabase, DatabaseRecord } from "../persistence/database";
import { eventBusService, LogLevel } from "../../server/event_bus_service";
import { vectorMemoryStore } from "./vector_memory";

export type SkillCategory = "Code" | "Security" | "Research" | "Architecture" | "System" | "Automation";

export interface SkillStepDefinition {
  action: string;
  module: string;
  subsystem?: string;
  parameters?: Record<string, any>;
  securityLevel?: "PERMITTED" | "RESTRICTED" | "CONSENT_REQUIRED";
}

export interface ReusableSkill extends DatabaseRecord {
  id: string;
  name: string;
  category: SkillCategory;
  triggerPatterns: string[];
  executionSteps: SkillStepDefinition[];
  successfulOutputs: string[];
  failurePatterns: string[];
  recoveryPatterns: string[];
  confidence: number; // 0.0 to 1.0
  usageCount: number;
  successCount: number;
  failureCount: number;
  consecutiveSuccessStreak: number;
  averageDurationMs: number;
  vectorEmbedding?: number[];
  lastUsed: number;
  createdAt: number;
  updatedAt: number;
}

export interface SkillMatchResult {
  skill: ReusableSkill;
  score: number;
  matchedTriggers: string[];
}

export class SkillMemoryEngine {
  private static instance: SkillMemoryEngine;

  private constructor() {
    this.seedDefaultCoreSkills();
  }

  public static getInstance(): SkillMemoryEngine {
    if (!SkillMemoryEngine.instance) {
      SkillMemoryEngine.instance = new SkillMemoryEngine();
    }
    return SkillMemoryEngine.instance;
  }

  /**
   * Initializes default baseline core skills if database is empty
   */
  private seedDefaultCoreSkills(): void {
    const existing = persistentDatabase.list<ReusableSkill>("skills");
    if (existing.length > 0) return;

    const baseSkills: Array<Parameters<SkillMemoryEngine["registerSkill"]>[0]> = [
      {
        name: "Autonomous Flutter Scaffolding",
        category: "Code",
        triggerPatterns: ["build flutter app", "create todo app", "generate mobile simulator", "scaffold flutter"],
        executionSteps: [
          { action: "inspect_workspace", module: "core", subsystem: "filesystem" },
          { action: "synthesize_models", module: "engine", subsystem: "app_factory" },
          { action: "verify_syntax", module: "core", subsystem: "analyzer" },
        ],
        successfulOutputs: ["Flutter project structure synthesized with valid models and pubspec."],
        failurePatterns: ["Missing dependencies in pubspec.yaml", "Unbalanced braces"],
        recoveryPatterns: ["Re-verify syntax and auto-inject standard Material3 boilerplate"],
        confidence: 0.95,
        usageCount: 1,
        successCount: 1,
        failureCount: 0,
        lastUsed: Date.now(),
      },
      {
        name: "Zero-Trust Security Red-Team Containment",
        category: "Security",
        triggerPatterns: ["security audit", "penetration testing", "contain adversary", "air gap check"],
        executionSteps: [
          { action: "audit_kms_vault", module: "core", subsystem: "kms_defense" },
          { action: "verify_merkle_chain", module: "core", subsystem: "ledger" },
          { action: "enforce_airgap", module: "core", subsystem: "firewall" },
        ],
        successfulOutputs: ["Zero-trust perimeter intact. All capabilities gated."],
        failurePatterns: ["Tampered capability token detected", "Unsigned root operation"],
        recoveryPatterns: ["Sever external network tunnel and demand Master consent"],
        confidence: 0.98,
        usageCount: 1,
        successCount: 1,
        failureCount: 0,
        lastUsed: Date.now(),
      },
      {
        name: "Kernel Health Diagnostics & Watchdog Recovery",
        category: "System",
        triggerPatterns: ["run diagnostics", "check kernel health", "watchdog audit", "system status"],
        executionSteps: [
          { action: "query_kernel_health", module: "core", subsystem: "empire_kernel" },
          { action: "audit_sentinel_agents", module: "core", subsystem: "supervisor_agent" },
          { action: "emit_telemetry", module: "server", subsystem: "event_bus" },
        ],
        successfulOutputs: ["Kernel lifecycle verified healthy. Sentinels audited."],
        failurePatterns: ["Agent heartbeat timeout", "Event bus queue saturation"],
        recoveryPatterns: ["Trigger watchdog reset on stalled sentinel"],
        confidence: 0.92,
        usageCount: 1,
        successCount: 1,
        failureCount: 0,
        lastUsed: Date.now(),
      },
    ];

    for (const b of baseSkills) {
      this.registerSkill(b);
    }
  }

  /**
   * Registers a new reusable skill into memory and persistence
   */
  public registerSkill(definition: {
    name: string;
    category: SkillCategory;
    triggerPatterns: string[];
    executionSteps: SkillStepDefinition[];
    successfulOutputs?: string[];
    failurePatterns?: string[];
    recoveryPatterns?: string[];
    confidence?: number;
    usageCount?: number;
    successCount?: number;
    failureCount?: number;
    consecutiveSuccessStreak?: number;
    averageDurationMs?: number;
    vectorEmbedding?: number[];
    lastUsed?: number;
  }): ReusableSkill {
    const now = Date.now();
    const id = `skill-${now}-${crypto.randomBytes(3).toString("hex")}`;

    const profileText = `${definition.name} ${definition.category} ${definition.triggerPatterns.join(" ")} ${definition.successfulOutputs?.join(" ") || ""}`;
    const embedding = definition.vectorEmbedding || vectorMemoryStore.generateEmbedding(profileText);

    const skill: ReusableSkill = {
      id,
      name: definition.name,
      category: definition.category,
      triggerPatterns: definition.triggerPatterns.map(p => p.toLowerCase().trim()),
      executionSteps: definition.executionSteps,
      successfulOutputs: definition.successfulOutputs || [],
      failurePatterns: definition.failurePatterns || [],
      recoveryPatterns: definition.recoveryPatterns || [],
      confidence: Math.max(0.1, Math.min(1.0, definition.confidence ?? 0.8)),
      usageCount: definition.usageCount ?? 0,
      successCount: definition.successCount ?? 0,
      failureCount: definition.failureCount ?? 0,
      consecutiveSuccessStreak: definition.consecutiveSuccessStreak ?? 0,
      averageDurationMs: definition.averageDurationMs ?? 100,
      vectorEmbedding: embedding,
      lastUsed: definition.lastUsed ?? now,
      createdAt: now,
      updatedAt: now,
    };

    persistentDatabase.insert("skills", skill);

    eventBusService.emitLog({
      level: LogLevel.INFO,
      message: `[SkillMemory] Registered new reusable skill: "${skill.name}" [${skill.category}] (Confidence: ${(skill.confidence * 100).toFixed(1)}%, Vector: 128-D)`,
      tokens: 12,
      source_agent: "MEMORY",
    });

    return skill;
  }

  private normalizeSkill(skill: ReusableSkill | null): ReusableSkill | null {
    if (!skill) return null;
    if (!skill.successfulOutputs) skill.successfulOutputs = [];
    if (!skill.failurePatterns) skill.failurePatterns = [];
    if (!skill.recoveryPatterns) skill.recoveryPatterns = [];
    if (!skill.triggerPatterns) skill.triggerPatterns = [];
    if (!skill.executionSteps) skill.executionSteps = (skill as any).steps || [];
    return skill;
  }

  /**
   * Retrieves a skill by ID
   */
  public getSkill(id: string): ReusableSkill | null {
    const skill = persistentDatabase.get<ReusableSkill>("skills", id);
    return this.normalizeSkill(skill);
  }

  /**
   * Lists all stored skills
   */
  public listSkills(): ReusableSkill[] {
    const skills = persistentDatabase.list<ReusableSkill>("skills");
    return skills.map(s => this.normalizeSkill(s)!);
  }

  /**
   * Updates an existing skill with outcome data and recalibrates confidence
   */
  public recordExecutionOutcome(
    skillId: string,
    success: boolean,
    details?: {
      output?: string;
      failurePattern?: string;
      recoveryPattern?: string;
      durationMs?: number;
      retriesAttempted?: number;
    }
  ): ReusableSkill | null {
    const skill = this.getSkill(skillId);
    if (!skill) return null;

    skill.usageCount += 1;
    skill.lastUsed = Date.now();
    skill.updatedAt = Date.now();

    const duration = details?.durationMs ?? 100;
    skill.averageDurationMs = Math.round((skill.averageDurationMs * (skill.usageCount - 1) + duration) / skill.usageCount);

    if (success) {
      skill.successCount += 1;
      skill.consecutiveSuccessStreak = (skill.consecutiveSuccessStreak || 0) + 1;
      if (details?.output && !skill.successfulOutputs.includes(details.output)) {
        skill.successfulOutputs.unshift(details.output);
        if (skill.successfulOutputs.length > 10) skill.successfulOutputs.pop();
      }
    } else {
      skill.failureCount += 1;
      skill.consecutiveSuccessStreak = 0;
      if (details?.failurePattern && !skill.failurePatterns.includes(details.failurePattern)) {
        skill.failurePatterns.unshift(details.failurePattern);
        if (skill.failurePatterns.length > 10) skill.failurePatterns.pop();
      }
      if (details?.recoveryPattern && !skill.recoveryPatterns.includes(details.recoveryPattern)) {
        skill.recoveryPatterns.unshift(details.recoveryPattern);
        if (skill.recoveryPatterns.length > 10) skill.recoveryPatterns.pop();
      }
    }

    // Automated Skill Confidence Evolution:
    // 1. Bayesian base smoothed ratio: (successes + 2) / (total + 3)
    const baseRatio = (skill.successCount + 2) / (skill.usageCount + 3);

    // 2. Streak momentum reward (+0.02 per consecutive success, capped at +0.08)
    const streakBonus = Math.min(0.08, skill.consecutiveSuccessStreak * 0.02);

    // 3. Latency efficiency bonus: if current execution improved over previous average (+0.02)
    const latencyBonus = (details?.durationMs && details.durationMs < skill.averageDurationMs) ? 0.02 : 0;

    // 4. Zero-retry reward: executions with 0 retries get +0.01
    const cleanExecBonus = (details?.retriesAttempted === 0) ? 0.01 : 0;

    const evolvedConfidence = Math.min(0.99, Math.max(0.1, baseRatio + streakBonus + latencyBonus + cleanExecBonus));
    skill.confidence = Math.round(evolvedConfidence * 1000) / 1000;

    persistentDatabase.update("skills", skill.id, skill);

    eventBusService.emitLog({
      level: success ? LogLevel.INFO : LogLevel.WARN,
      message: `[SkillMemory // ConfidenceEvolution] Skill "${skill.name}" evolved to ${(skill.confidence * 100).toFixed(1)}% (Streak: ${skill.consecutiveSuccessStreak}, AvgLatency: ${skill.averageDurationMs}ms, Uses: ${skill.usageCount})`,
      tokens: 16,
      source_agent: "MEMORY",
    });

    return skill;
  }

  /**
   * Updates skill confidence directly
   */
  public updateSkillConfidence(skillId: string, delta: number): ReusableSkill | null {
    const skill = this.getSkill(skillId);
    if (!skill) return null;

    skill.confidence = Math.max(0.05, Math.min(1.0, Math.round((skill.confidence + delta) * 1000) / 1000));
    skill.updatedAt = Date.now();
    persistentDatabase.update("skills", skill.id, skill);
    return skill;
  }

  /**
   * Deletes a skill by ID
   */
  public deleteSkill(skillId: string): boolean {
    return persistentDatabase.delete("skills", skillId);
  }

  public createSkill(data: {
    name: string;
    description?: string;
    triggerPatterns: string[];
    executionSteps: (string | SkillStepDefinition)[];
    domain?: string;
    category?: SkillCategory;
    initialConfidence?: number;
  }): ReusableSkill {
    const steps: SkillStepDefinition[] = (data.executionSteps || []).map((s) => {
      if (typeof s === "string") {
        return { action: s, module: "core" };
      }
      return s;
    });

    return this.registerSkill({
      name: data.name,
      category: data.category || (data.domain as SkillCategory) || "System",
      triggerPatterns: data.triggerPatterns,
      executionSteps: steps,
      confidence: data.initialConfidence ?? 0.8,
    });
  }

  public findSkillsForTask(taskQuery: string): Array<{ name: string; confidenceScore: number; executionSteps: string[] }> {
    const queryLower = taskQuery.toLowerCase();
    const all = this.listSkills();
    const matched: Array<{ name: string; confidenceScore: number; executionSteps: string[] }> = [];

    for (const skill of all) {
      const match =
        skill.triggerPatterns.some((tp) => queryLower.includes(tp.toLowerCase()) || tp.toLowerCase().includes(queryLower)) ||
        skill.name.toLowerCase().includes(queryLower);
      if (match) {
        matched.push({
          name: skill.name,
          confidenceScore: skill.confidence,
          executionSteps: (skill.executionSteps || []).map((s) => s.action || String(s)),
        });
      }
    }

    matched.sort((a, b) => b.confidenceScore - a.confidenceScore);
    return matched;
  }
}

export const skillMemoryEngine = SkillMemoryEngine.getInstance();
