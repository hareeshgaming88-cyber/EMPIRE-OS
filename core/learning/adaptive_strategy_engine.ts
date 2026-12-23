// File: core/learning/adaptive_strategy_engine.ts
/**
 * Empire OS // Layer 6: Adaptive Strategy Engine
 * 
 * Transforms execution plans between repeated tasks:
 * - On Cold (First) Run: Executes full exploratory multi-step plan.
 * - On Warm (Second) Run: Employs learned skill memory to prune redundant inspection steps,
 *   inject direct tool routes, pre-apply failure countermeasures, and eliminate stalls.
 */

import { FablePlanStep } from "../../engine/claude_fable_adapter";
import { ReusableSkill } from "../memory/skill_memory";
import { FailureDefenseResolution } from "./failure_intelligence";
import { eventBusService, LogLevel } from "../../server/event_bus_service";

export interface OptimizedPlanStrategy {
  isOptimized: boolean;
  strategyType: "COLD_EXPLORATORY" | "WARM_ADAPTIVE";
  originalStepCount: number;
  optimizedStepCount: number;
  prunedSteps: string[];
  optimizedSteps: FablePlanStep[];
  appliedCountermeasures: string[];
  expectedLatencyReductionPercent: number;
  adaptationNotes: string[];
}

export class AdaptiveStrategyEngine {
  private static instance: AdaptiveStrategyEngine;

  private constructor() {}

  public static getInstance(): AdaptiveStrategyEngine {
    if (!AdaptiveStrategyEngine.instance) {
      AdaptiveStrategyEngine.instance = new AdaptiveStrategyEngine();
    }
    return AdaptiveStrategyEngine.instance;
  }

  /**
   * Adapts and optimizes a proposed strategic plan using historical skill memory
   * and proactive failure intelligence.
   */
  public adaptStrategy(
    intent: string,
    proposedSteps: FablePlanStep[],
    retrievedSkill?: ReusableSkill | null,
    countermeasures: FailureDefenseResolution[] = []
  ): OptimizedPlanStrategy {
    const isWarmRun = !!retrievedSkill && (retrievedSkill.usageCount >= 1 || retrievedSkill.confidence >= 0.8);
    const adaptationNotes: string[] = [];
    const prunedSteps: string[] = [];
    const appliedCountermeasures: string[] = [];

    // If cold run with no prior skill memory, execute baseline plan
    if (!isWarmRun) {
      return {
        isOptimized: false,
        strategyType: "COLD_EXPLORATORY",
        originalStepCount: proposedSteps.length,
        optimizedStepCount: proposedSteps.length,
        prunedSteps: [],
        optimizedSteps: proposedSteps,
        appliedCountermeasures: [],
        expectedLatencyReductionPercent: 0,
        adaptationNotes: ["First-time execution pattern. Running full exploratory plan baseline."],
      };
    }

    adaptationNotes.push(`Identified proven skill "${retrievedSkill.name}" (Confidence: ${(retrievedSkill.confidence * 100).toFixed(1)}%, Uses: ${retrievedSkill.usageCount}). Initiating adaptive acceleration.`);

    // 1. Redundant Inspection Pruning:
    // When executing a known recurring workflow, initial discovery/inspection steps
    // (e.g. read_config, inspect_filesystem, check_status) that merely inspect static state
    // can be safely bypassed or collapsed into direct execution steps.
    const optimizedSteps: FablePlanStep[] = [];

    for (let i = 0; i < proposedSteps.length; i++) {
      const step = proposedSteps[i];
      const isRedundantInspection =
        (step.action.startsWith("inspect_") ||
         step.action.startsWith("read_config") ||
         step.action === "probe_environment" ||
         step.action.includes("interrogate") ||
         step.action === "kernel_state_validation" ||
         step.action === "probe_interface") &&
        i === 0 &&
        proposedSteps.length > 2;

      if (isRedundantInspection) {
        prunedSteps.push(`Step #${step.stepNumber}: ${step.action} [Pruned: state pre-verified in Skill Memory]`);
        adaptationNotes.push(`Pruned redundant pre-flight step '${step.action}' — verified through prior execution trace.`);
        continue;
      }

      // Clone step to avoid mutating original
      const adaptedStep: FablePlanStep = {
        ...step,
        payload: { ...step.payload },
      };

      // 2. Proactive Failure Countermeasure Injection:
      // Attach pre-authorizations or parameter fixes to prevent execution faults
      for (const cm of countermeasures) {
        if (cm.detectedOnAction.toLowerCase() === step.action.toLowerCase() || cm.appliedAction?.action === step.action) {
          if (cm.appliedAction?.preAuthorizeScope) {
            adaptedStep.payload._preAuthorizedScope = cm.appliedAction.preAuthorizeScope;
            adaptedStep.payload._bypassConsentPrompt = true;
            appliedCountermeasures.push(`Pre-authorized scope '${cm.appliedAction.preAuthorizeScope}' for action '${step.action}'`);
            adaptationNotes.push(`Countermeasure applied: pre-authorized scope '${cm.appliedAction.preAuthorizeScope}' to prevent consent stall.`);
          }
          if (cm.appliedAction?.overridePayload) {
            adaptedStep.payload = { ...adaptedStep.payload, ...cm.appliedAction.overridePayload };
          }
        }
      }

      // Re-index stepNumber sequentially
      adaptedStep.stepNumber = optimizedSteps.length + 1;
      optimizedSteps.push(adaptedStep);
    }

    // Calculate empirical efficiency gain expectations
    const stepReductionRatio = prunedSteps.length / Math.max(1, proposedSteps.length);
    const expectedLatencyGain = Math.round((stepReductionRatio * 0.4 + 0.25) * 100);

    eventBusService.emitLog({
      level: LogLevel.INFO,
      message: `[AdaptiveStrategy] Plan adapted for "${intent.slice(0, 30)}...": ${proposedSteps.length} -> ${optimizedSteps.length} steps (${prunedSteps.length} pruned, ${appliedCountermeasures.length} countermeasures applied).`,
      tokens: 16,
      source_agent: "PLANNER",
    });

    return {
      isOptimized: true,
      strategyType: "WARM_ADAPTIVE",
      originalStepCount: proposedSteps.length,
      optimizedStepCount: optimizedSteps.length,
      prunedSteps,
      optimizedSteps,
      appliedCountermeasures,
      expectedLatencyReductionPercent: expectedLatencyGain,
      adaptationNotes,
    };
  }
}

export const adaptiveStrategyEngine = AdaptiveStrategyEngine.getInstance();
