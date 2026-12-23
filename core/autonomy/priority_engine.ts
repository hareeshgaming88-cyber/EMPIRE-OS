// File: core/autonomy/priority_engine.ts
/**
 * Empire OS // Long Run Autonomy Engine: Autonomous Priority Engine
 * 
 * Computes dynamic, multi-factor priority scores for missions, tasks, and maintenance jobs.
 * Prevents queue starvation, accounts for approaching deadlines, and boosts tasks
 * that unblock downstream dependencies.
 */

export type PriorityTier = "CRITICAL" | "HIGH" | "NORMAL" | "LOW";

export interface PrioritizableItem {
  id: string;
  title: string;
  priority: PriorityTier;
  createdAt: number;
  scheduledFor?: number;
  deadline?: number;
  retryCount?: number;
  dependentMissionIds?: string[]; // Missions waiting for this item to finish
  requiresZeroTrustConsent?: boolean;
}

export interface PriorityScoreBreakdown {
  itemId: string;
  totalScore: number;
  baseScore: number;
  deadlineUrgencyBonus: number;
  starvationPreventionBonus: number;
  dependencyMultiplier: number;
  retryPenalty: number;
  calculatedAt: number;
}

export class AutonomousPriorityEngine {
  private static instance: AutonomousPriorityEngine;

  private constructor() {}

  public static getInstance(): AutonomousPriorityEngine {
    if (!AutonomousPriorityEngine.instance) {
      AutonomousPriorityEngine.instance = new AutonomousPriorityEngine();
    }
    return AutonomousPriorityEngine.instance;
  }

  /**
   * Calculate comprehensive multi-factor priority score
   */
  public calculateScore(item: PrioritizableItem, currentTime: number = Date.now()): PriorityScoreBreakdown {
    // 1. Base Score by Tier
    let baseScore = 100;
    switch (item.priority) {
      case "CRITICAL":
        baseScore = 500;
        break;
      case "HIGH":
        baseScore = 300;
        break;
      case "NORMAL":
        baseScore = 150;
        break;
      case "LOW":
        baseScore = 50;
        break;
    }

    // 2. Deadline Urgency Factor
    let deadlineUrgencyBonus = 0;
    if (item.deadline) {
      const msRemaining = item.deadline - currentTime;
      if (msRemaining <= 0) {
        deadlineUrgencyBonus = 400; // Overdue: Emergency boost
      } else if (msRemaining <= 86400000) {
        // Due within 24 hours
        deadlineUrgencyBonus = Math.round(250 * (1 - msRemaining / 86400000));
      } else if (msRemaining <= 86400000 * 3) {
        // Due within 3 days
        deadlineUrgencyBonus = 100;
      }
    }

    // 3. Starvation Prevention / Age Factor
    // Give +1 point for every 5 minutes in queue, capped at +150
    const ageMs = Math.max(0, currentTime - item.createdAt);
    const starvationPreventionBonus = Math.min(150, Math.floor(ageMs / (5 * 60 * 1000)));

    // 4. Dependency Multiplier (unblocking others)
    const depCount = item.dependentMissionIds ? item.dependentMissionIds.length : 0;
    const dependencyMultiplier = depCount * 40;

    // 5. Retry Penalty (avoids tight failing loops consuming whole quota)
    const retries = item.retryCount || 0;
    const retryPenalty = retries * 25;

    const totalScore = Math.max(1, baseScore + deadlineUrgencyBonus + starvationPreventionBonus + dependencyMultiplier - retryPenalty);

    return {
      itemId: item.id,
      totalScore,
      baseScore,
      deadlineUrgencyBonus,
      starvationPreventionBonus,
      dependencyMultiplier,
      retryPenalty,
      calculatedAt: currentTime,
    };
  }

  /**
   * Rank a list of items descending by priority score
   */
  public rankItems<T extends PrioritizableItem>(items: T[], currentTime: number = Date.now()): Array<{ item: T; score: PriorityScoreBreakdown }> {
    const scored = items.map((item) => ({
      item,
      score: this.calculateScore(item, currentTime),
    }));

    return scored.sort((a, b) => b.score.totalScore - a.score.totalScore);
  }
}

export const priorityEngine = AutonomousPriorityEngine.getInstance();
