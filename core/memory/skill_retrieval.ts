// File: core/memory/skill_retrieval.ts
/**
 * Empire OS // Layer 6: Skill Retrieval Engine
 * 
 * Searches prior operational skills, historical successes, and proven workflows
 * matching user intent, and injects retrieved skills into the planning context.
 */

import { skillMemoryEngine, ReusableSkill, SkillMatchResult } from "./skill_memory";
import { experienceExtractor, ExperienceRecord } from "../learning/experience_extractor";
import { eventBusService, LogLevel } from "../../server/event_bus_service";
import { vectorMemoryStore } from "./vector_memory";

export interface SkillRetrievalQuery {
  intent: string;
  category?: string;
  minConfidence?: number;
  limit?: number;
}

export interface EnrichedPlanningContext {
  retrievedSkills: ReusableSkill[];
  topMatchScore: number;
  suggestedSteps: Array<{ action: string; module: string; subsystem?: string }>;
  contextString: string;
  historicalLessons: string[];
}

export class SkillRetrievalEngine {
  private static instance: SkillRetrievalEngine;

  private constructor() {}

  public static getInstance(): SkillRetrievalEngine {
    if (!SkillRetrievalEngine.instance) {
      SkillRetrievalEngine.instance = new SkillRetrievalEngine();
    }
    return SkillRetrievalEngine.instance;
  }

  /**
   * Evaluates query text against a skill using:
   * 1. 128-D Vector Cosine Similarity (Deep Semantic Retrieval)
   * 2. Trigger phrase & keyword overlap (Lexical Precision)
   * 3. Bayesian confidence & success streak weighting
   */
  private calculateMatchScore(queryText: string, skill: ReusableSkill): { score: number; matchedTriggers: string[]; semanticSimilarity: number } {
    const queryLower = queryText.toLowerCase().trim();
    const queryTokens = new Set(queryLower.split(/\s+/).filter(t => t.length > 2));
    const matchedTriggers: string[] = [];

    // 1. Semantic Cosine Similarity via 128-D Hyperspace Vector
    const queryVector = vectorMemoryStore.generateEmbedding(queryText);
    const triggerText = (skill.triggerPatterns || []).join(" ");
    const outputText = (skill.successfulOutputs || []).join(" ");
    const skillVector = skill.vectorEmbedding || vectorMemoryStore.generateEmbedding(
      `${skill.name || "Skill"} ${skill.category || "General"} ${triggerText} ${outputText}`
    );
    const semanticSimilarity = Math.max(0, vectorMemoryStore.cosineSimilarity(queryVector, skillVector));

    // 2. Lexical Trigger Matching
    let highestTriggerScore = 0;
    for (const pattern of (skill.triggerPatterns || [])) {
      const patternLower = pattern.toLowerCase();
      // Exact substring match
      if (queryLower.includes(patternLower) || patternLower.includes(queryLower)) {
        highestTriggerScore = Math.max(highestTriggerScore, 1.0);
        matchedTriggers.push(pattern);
        continue;
      }

      // Token overlap
      const patternTokens = patternLower.split(/\s+/).filter(t => t.length > 2);
      let matchCount = 0;
      for (const pt of patternTokens) {
        if (queryTokens.has(pt)) matchCount++;
      }
      if (patternTokens.length > 0) {
        const tokenRatio = matchCount / patternTokens.length;
        if (tokenRatio > 0.4) {
          highestTriggerScore = Math.max(highestTriggerScore, tokenRatio * 0.85);
          matchedTriggers.push(pattern);
        }
      }
    }

    // Blend Semantic Cosine Similarity (60%), Lexical Matching (20%), Confidence & Streak (20%)
    const blendedRelevance = Math.max(semanticSimilarity, highestTriggerScore);
    const streakBonus = Math.min(0.08, (skill.consecutiveSuccessStreak || 0) * 0.02);
    const finalScore = blendedRelevance * 0.60 + skill.confidence * 0.30 + streakBonus + 0.02;

    return {
      score: Math.min(1.0, Math.round(finalScore * 1000) / 1000),
      matchedTriggers,
      semanticSimilarity: Math.round(semanticSimilarity * 1000) / 1000,
    };
  }

  /**
   * Searches skill memory for relevant reusable skills matching intent
   */
  public searchSkills(query: SkillRetrievalQuery): SkillMatchResult[] {
    const minConfidence = query.minConfidence ?? 0.4;
    const limit = query.limit ?? 5;
    const allSkills = skillMemoryEngine.listSkills();

    const matched: SkillMatchResult[] = [];

    for (const skill of allSkills) {
      if (skill.confidence < minConfidence) continue;
      if (query.category && skill.category.toLowerCase() !== query.category.toLowerCase()) continue;

      const { score, matchedTriggers } = this.calculateMatchScore(query.intent, skill);
      if (score >= 0.35) {
        matched.push({ skill, score, matchedTriggers });
      }
    }

    // Sort descending by match score
    matched.sort((a, b) => b.score - a.score);

    eventBusService.emitLog({
      level: LogLevel.INFO,
      message: `[SkillRetrieval] Searched skills for "${query.intent.slice(0, 40)}..." -> Found ${matched.length} candidates (Top Score: ${matched[0]?.score || 0})`,
      tokens: 10,
      source_agent: "MEMORY",
    });

    return matched.slice(0, limit);
  }

  /**
   * Retrieves related historical experiences
   */
  public searchPriorExperiences(intent: string, limit: number = 3): ExperienceRecord[] {
    const queryTokens = new Set(intent.toLowerCase().split(/\s+/).filter(t => t.length > 2));
    const experiences = experienceExtractor.listExperiences(30);

    const scored = experiences.map(exp => {
      const expTokens = exp.goal.toLowerCase().split(/\s+/);
      let matches = 0;
      for (const t of expTokens) {
        if (queryTokens.has(t)) matches++;
      }
      const score = expTokens.length > 0 ? matches / expTokens.length : 0;
      return { exp, score };
    });

    return scored
      .filter(s => s.score > 0.2)
      .sort((a, b) => b.score - a.score)
      .slice(0, limit)
      .map(s => s.exp);
  }

  /**
   * Generates enriched planning context to inject into Quantix Brain
   */
  public buildEnrichedPlanningContext(intent: string): EnrichedPlanningContext {
    const matches = this.searchSkills({ intent, limit: 3 });
    const priorExperiences = this.searchPriorExperiences(intent, 2);

    const retrievedSkills = matches.map(m => m.skill);
    const topMatchScore = matches[0]?.score || 0;

    const suggestedSteps: Array<{ action: string; module: string; subsystem?: string }> = [];
    if (retrievedSkills.length > 0) {
      const steps = retrievedSkills[0].executionSteps || (retrievedSkills[0] as any).steps || [];
      for (const step of steps) {
        suggestedSteps.push({
          action: step.action,
          module: step.module,
          subsystem: step.subsystem,
        });
      }
    }

    const historicalLessons: string[] = [];
    for (const exp of priorExperiences) {
      historicalLessons.push(...exp.lessonsLearned);
    }

    // Format formatted context block for Claude Fable / Reasoning prompt
    let contextString = "";
    if (retrievedSkills.length > 0) {
      contextString += `\n[HISTORICAL SKILL MEMORY & REUSABLE WORKFLOWS DETECTED]:\n`;
      retrievedSkills.forEach((s, idx) => {
        contextString += `Skill #${idx + 1}: "${s.name}" (Confidence: ${((s.confidence || 0.5) * 100).toFixed(1)}%, Uses: ${s.usageCount || 0})\n`;
        if (s.executionSteps && s.executionSteps.length > 0) {
          contextString += `  - Proven Steps: ${s.executionSteps.map(st => `${st.action} [${st.module}]`).join(" -> ")}\n`;
        }
        if (s.recoveryPatterns && s.recoveryPatterns.length > 0) {
          contextString += `  - Proven Recoveries: ${s.recoveryPatterns.join("; ")}\n`;
        }
      });
      if (historicalLessons.length > 0) {
        contextString += `\n[LESSONS LEARNED FROM PAST EXECUTIONS]:\n`;
        historicalLessons.slice(0, 3).forEach(l => {
          contextString += `  • ${l}\n`;
        });
      }
    }

    return {
      retrievedSkills,
      topMatchScore,
      suggestedSteps,
      contextString,
      historicalLessons,
    };
  }
}

export const skillRetrievalEngine = SkillRetrievalEngine.getInstance();
