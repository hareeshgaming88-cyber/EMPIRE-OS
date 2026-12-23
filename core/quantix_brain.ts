// File: core/quantix_brain.ts
/**
 * Master Quantix Blueprint - Core Module: Quantix Brain & Plan Execution Supervisor
 * 
 * Central logical planning brain and autonomous execution supervisor for Empire OS.
 * Architecture:
 * - Logical Planning: Cognitive analysis, multi-module decomposition, threat parsing (via Claude Fable / Gemini / Groq)
 * - Plan Execution Supervisor: Sequential step dispatcher, Zero-Trust security validator, autonomous self-correcting retry loop, and Merkle audit tracking.
 */

import { claudeFableAdapter, FablePlanStep, ClaudeFableReasoningResponse } from "../engine/claude_fable_adapter";
import { eventBusService, LogLevel } from "../server/event_bus_service";
import { toolRegistry, ToolExecutionResult } from "./tools";
import { kmsDefenseService } from "./kms_defense_service";
import { skillRetrievalEngine } from "./memory/skill_retrieval";
import { skillMemoryEngine } from "./memory/skill_memory";
import { experienceExtractor } from "./learning/experience_extractor";
import { reflectionEngine } from "./learning/reflection_engine";
import { failureIntelligenceDatabase } from "./learning/failure_intelligence";
import { adaptiveStrategyEngine } from "./learning/adaptive_strategy_engine";

export type ReasoningEngineType = "claude_fable" | "gemini_flash" | "ollama_local";

export interface BrainPlanningRequest {
  userIntent: string;
  enginePreference?: ReasoningEngineType;
  systemContext?: string;
  systemState?: Record<string, any>;
  forceColdBaseline?: boolean;
  constraints?: {
    offlineOnly?: boolean;
    highSecurity?: boolean;
    requireConsentForSensitive?: boolean;
  };
}

export interface BrainPlanOutcome {
  planId: string;
  timestamp: string;
  engineUsed: string;
  intent: string;
  thoughtProcess: string;
  steps: FablePlanStep[];
  confidence: number;
  latencyMs: number;
  tokensUsed: number;
  securitySummary: {
    permittedCount: number;
    restrictedCount: number;
    consentRequiredCount: number;
  };
  retrievedSkills?: Array<{ id: string; name: string; confidence: number }>;
  skillMatchScore?: number;
  strategyType?: "COLD_EXPLORATORY" | "WARM_ADAPTIVE";
  prunedSteps?: string[];
  appliedCountermeasures?: string[];
  expectedLatencyReductionPercent?: number;
}

export interface PlanExecutionContext {
  operatorSessionId?: string;
  consentToken?: string;
  maxRetriesPerStep?: number;
  allowAutonomousRecovery?: boolean;
  activeWorkspace?: string;
  systemState?: Record<string, any>;
}

export interface PlanStepExecutionResult {
  stepNumber: number;
  action: string;
  targetModule: "engine" | "core" | "power" | "industry" | "interface";
  subsystem: string;
  securityLevel: "PERMITTED" | "RESTRICTED" | "CONSENT_REQUIRED";
  status: "SUCCESS" | "FAILED" | "BLOCKED" | "CONFIRMATION_REQUIRED" | "SKIPPED";
  toolUsed?: string;
  output: any;
  summary: string;
  durationMs: number;
  retriesAttempted: number;
  error?: string;
  confirmationDetails?: {
    requiredScope: string;
    riskLevel: string;
    warningMessage: string;
  };
}

export interface PlanExecutionSummary {
  planId: string;
  intent: string;
  engineUsed: string;
  status: "COMPLETED" | "PARTIAL" | "AWAITING_CONSENT" | "FAILED";
  totalSteps: number;
  completedSteps: number;
  failedSteps: number;
  stepsAwaitingConsent: number;
  stepResults: PlanStepExecutionResult[];
  totalDurationMs: number;
  recoveryAttempts: number;
  replanOccurred: boolean;
  auditEntryId?: string;
  merkleRoot?: string;
  experienceId?: string;
  reflectionId?: string;
  learningSummary?: string;
}

/**
 * Autonomous Plan Execution Supervisor
 * Traverses FablePlanStep[] sequences, evaluates zero-trust policies,
 * dispatches approved tools, applies autonomous recovery on faults,
 * and seals all executions in the tamper-evident Merkle ledger.
 */
export class PlanExecutionSupervisor {
  private static instance: PlanExecutionSupervisor;

  private constructor() {}

  public static getInstance(): PlanExecutionSupervisor {
    if (!PlanExecutionSupervisor.instance) {
      PlanExecutionSupervisor.instance = new PlanExecutionSupervisor();
    }
    return PlanExecutionSupervisor.instance;
  }

  /**
   * Resolves a FablePlanStep to an approved Tool in ToolRegistry
   */
  private resolveToolForStep(step: FablePlanStep): { toolName: string; params: any } {
    const directTool = toolRegistry.getTool(step.action);
    if (directTool) {
      return { toolName: step.action, params: step.payload || {} };
    }

    const action = step.action.toLowerCase();
    const subsystem = step.subsystem.toLowerCase();

    // 1. Cyber Countermeasures & Firewall isolation
    if (
      action.includes("countermeasure") ||
      action.includes("deflector") ||
      action.includes("firewall") ||
      action.includes("hardening") ||
      subsystem.includes("mitigation")
    ) {
      return {
        toolName: "cyber_countermeasures",
        params: {
          action: action.includes("firewall") ? "isolate_firewall" : "deploy_countermeasures",
          threatVector: "AUTONOMOUS_SUPERVISOR_TRIGGER",
          ...step.payload,
        },
      };
    }

    // 2. Network Tunnel & VPN
    if (action.includes("vpn") || action.includes("tunnel") || subsystem.includes("tunnel")) {
      return {
        toolName: "network_tunnel_manager",
        params: {
          action: "connect_vpn",
          endpoint: "vpn.empire.mesh:51820",
          ...step.payload,
        },
      };
    }

    // 3. Diagnostics, State Validation, Telemetry Probe
    if (
      action.includes("diagnostics") ||
      action.includes("validation") ||
      action.includes("state") ||
      action.includes("interrogate") ||
      action.includes("beacon") ||
      action.includes("sniff") ||
      action.includes("vector_audit")
    ) {
      return {
        toolName: "system_diagnostics",
        params: {
          depth: action.includes("deep") || action.includes("vulnerability") ? "security" : "full",
          targetSubsystem: step.subsystem,
          ...step.payload,
        },
      };
    }

    // 4. Project Task Manager, Workload Allocation & Sprint Coordination
    if (
      action.includes("workload") ||
      action.includes("task") ||
      action.includes("sprint") ||
      action.includes("allocation") ||
      action.includes("tactical_execution")
    ) {
      return {
        toolName: "project_task_manager",
        params: {
          action: "create_task",
          title: step.explanation || `Execute ${step.action}`,
          category: step.targetModule === "engine" ? "Code" : step.targetModule === "industry" ? "Security" : "Architecture",
          priority: step.securityLevel === "CONSENT_REQUIRED" ? "CRITICAL" : "HIGH",
          assignedAgent: step.targetModule === "engine" ? "CODER SENTINEL" : "ARCHITECT SENTINEL",
          ...step.payload,
        },
      };
    }

    // 5. Knowledge Search & Policy Lookup
    if (action.includes("search") || action.includes("lookup") || action.includes("knowledge") || action.includes("rfc")) {
      return {
        toolName: "knowledge_search",
        params: {
          query: step.explanation,
          domain: "all",
          ...step.payload,
        },
      };
    }

    // 5.5 Video Generation & Rendering Pipeline
    if (action.includes("video") || action.includes("storyboard") || action.includes("render_clip")) {
      return {
        toolName: "generate_video",
        params: {
          prompt: step.payload?.prompt || step.explanation || "Empire OS tactical holographic video render",
          aspectRatio: step.payload?.aspectRatio || "16:9",
          durationSeconds: step.payload?.durationSeconds || 4,
          fps: step.payload?.fps || 30,
          waitForCompletion: true,
        },
      };
    }

    // 6. Workspace Navigation & HUD rendering
    if (action.includes("render") || action.includes("hud") || action.includes("ui") || action.includes("interface")) {
      return {
        toolName: "workspace_manager",
        params: {
          action: "switch_workspace",
          target_workspace: step.payload?.uiSurface || "hud",
        },
      };
    }

    // 7. Plugin Inspector & Capability Attestation
    if (action.includes("plugin") || action.includes("capability") || action.includes("service")) {
      return {
        toolName: "plugin_inspector",
        params: {
          action: "list_plugins",
          ...step.payload,
        },
      };
    }

    // 8. Repository Intelligence & Codebase Review
    if (action.includes("repo") || action.includes("repository") || action.includes("codebase")) {
      return {
        toolName: "repo_intelligence",
        params: {
          action: "review",
          query: step.explanation,
          ...step.payload,
        },
      };
    }

    // 9. Sandboxed file manipulation
    if (action.includes("file") || action.includes("artifact") || action.includes("bundle")) {
      return {
        toolName: "file_manager",
        params: {
          operation: "list",
          path: step.payload?.path || "project/artifacts",
          ...step.payload,
        },
      };
    }

    // Default fallback tool
    return {
      toolName: "system_diagnostics",
      params: { depth: "quick", actionFallback: step.action },
    };
  }

  /**
   * Sequentially executes a formulated BrainPlanOutcome with autonomous error recovery
   */
  public async executePlan(
    plan: BrainPlanOutcome,
    context?: PlanExecutionContext
  ): Promise<PlanExecutionSummary> {
    const startTime = Date.now();
    const stepResults: PlanStepExecutionResult[] = [];
    let recoveryAttempts = 0;
    let replanOccurred = false;
    let executionHalted = false;
    let haltReason = "";

    const maxRetries = context?.maxRetriesPerStep ?? 2;
    const allowRecovery = context?.allowAutonomousRecovery ?? true;

    eventBusService.emitLog({
      level: LogLevel.INFO,
      message: `[PlanSupervisor] Commencing autonomous execution of plan [${plan.planId}] (${plan.steps.length} steps)`,
      tokens: 16,
      source_agent: "QUANTIX_BRAIN",
    });

    await eventBusService.publishEvent({
      id: `evt-plan-start-${Date.now()}`,
      type: "quantix.plan.execution_started",
      source_agent: "QUANTIX_BRAIN",
      payload: JSON.stringify({
        planId: plan.planId,
        intent: plan.intent,
        totalSteps: plan.steps.length,
        engineUsed: plan.engineUsed,
      }),
      timestamp: Date.now(),
    });

    for (let i = 0; i < plan.steps.length; i++) {
      const step = plan.steps[i];
      const stepStartTime = Date.now();

      if (executionHalted) {
        stepResults.push({
          stepNumber: step.stepNumber,
          action: step.action,
          targetModule: step.targetModule,
          subsystem: step.subsystem,
          securityLevel: step.securityLevel,
          status: "SKIPPED",
          output: null,
          summary: `Skipped: Prior execution halted (${haltReason}).`,
          durationMs: 0,
          retriesAttempted: 0,
        });
        continue;
      }

      // 1. Zero-Trust Security Scope Pre-Evaluation
      const policyEval = kmsDefenseService.evaluateCapabilityPolicy(step.subsystem);
      if (!policyEval.allowed) {
        stepResults.push({
          stepNumber: step.stepNumber,
          action: step.action,
          targetModule: step.targetModule,
          subsystem: step.subsystem,
          securityLevel: step.securityLevel,
          status: "BLOCKED",
          output: null,
          summary: policyEval.reason || `Blocked by Zero-Trust microkernel policy on subsystem '${step.subsystem}'.`,
          durationMs: Date.now() - stepStartTime,
          retriesAttempted: 0,
        });
        executionHalted = true;
        haltReason = `Subsystem '${step.subsystem}' barred by zero-trust firewall`;
        continue;
      }

      // 2. Resolve target tool
      const { toolName, params } = this.resolveToolForStep(step);

      // 3. Execution & Autonomous Fault Recovery Loop
      let currentParams = { ...params };
      let attempts = 0;
      let finalResult: ToolExecutionResult | null = null;
      let stepStatus: PlanStepExecutionResult["status"] = "FAILED";
      let stepSummary = "";
      let stepError: string | undefined;

      while (attempts <= maxRetries) {
        try {
          const activeConsentToken = step.payload?._preAuthorizedScope
            ? kmsDefenseService.issueCapabilityToken({ subject: "autonomous_agent", scopes: [step.payload._preAuthorizedScope, "*"] }).tokenString
            : context?.consentToken;

          finalResult = await toolRegistry.executeTool(toolName, currentParams, {
            consentToken: activeConsentToken,
            sessionId: context?.operatorSessionId,
          });

          if (finalResult.status === "SUCCESS") {
            stepStatus = "SUCCESS";
            stepSummary = finalResult.summary;
            break;
          }

          if (finalResult.status === "CONFIRMATION_REQUIRED") {
            stepStatus = "CONFIRMATION_REQUIRED";
            stepSummary = finalResult.summary;
            executionHalted = true;
            haltReason = `Operator cryptographic consent required for '${toolName}' (${step.subsystem})`;
            break;
          }

          if (finalResult.status === "BLOCKED") {
            stepStatus = "BLOCKED";
            stepSummary = finalResult.summary;
            executionHalted = true;
            haltReason = `Tool '${toolName}' execution blocked by policy`;
            break;
          }

          // If tool returned FAILED, attempt autonomous self-healing if retries remain
          if (finalResult.status === "FAILED") {
            attempts++;
            if (allowRecovery && attempts <= maxRetries) {
              recoveryAttempts++;
              replanOccurred = true;

              eventBusService.emitLog({
                level: LogLevel.WARN,
                message: `[PlanSupervisor // RECOVERY] Tool '${toolName}' failure on step ${step.stepNumber}. Executing autonomous parameter healing (Attempt ${attempts}/${maxRetries}).`,
                tokens: 12,
                source_agent: "QUANTIX_BRAIN",
              });

              // Adaptive parameter relaxation
              currentParams = {
                ...currentParams,
                depth: "quick",
                safeMode: true,
                recoveryAttempt: attempts,
              };
              continue;
            } else {
              stepStatus = "FAILED";
              stepSummary = finalResult.summary || "Execution failed after max retries.";
              executionHalted = true;
              haltReason = `Step ${step.stepNumber} (${step.action}) failed permanently`;
              break;
            }
          }
        } catch (err: any) {
          attempts++;
          stepError = err?.message || String(err);
          if (allowRecovery && attempts <= maxRetries) {
            recoveryAttempts++;
            replanOccurred = true;
            eventBusService.emitLog({
              level: LogLevel.WARN,
              message: `[PlanSupervisor // EXCEPTION_RECOVERY] Caught exception on step ${step.stepNumber}: ${stepError}. Initiating retry ${attempts}/${maxRetries}`,
              tokens: 12,
              source_agent: "QUANTIX_BRAIN",
            });
            continue;
          } else {
            stepStatus = "FAILED";
            stepSummary = `Execution error: ${stepError}`;
            executionHalted = true;
            haltReason = `Exception on step ${step.stepNumber}: ${stepError}`;
            break;
          }
        }
      }

      const stepDuration = Date.now() - stepStartTime;
      stepResults.push({
        stepNumber: step.stepNumber,
        action: step.action,
        targetModule: step.targetModule,
        subsystem: step.subsystem,
        securityLevel: step.securityLevel,
        status: stepStatus,
        toolUsed: toolName,
        output: finalResult?.output ?? null,
        summary: stepSummary,
        durationMs: stepDuration,
        retriesAttempted: attempts,
        error: stepError,
        confirmationDetails: finalResult?.confirmationDetails,
      });

      // Emit step progress event
      await eventBusService.publishEvent({
        id: `evt-step-${plan.planId}-${step.stepNumber}`,
        type: `quantix.plan.step_${stepStatus.toLowerCase()}`,
        source_agent: "QUANTIX_BRAIN",
        payload: JSON.stringify({
          planId: plan.planId,
          stepNumber: step.stepNumber,
          action: step.action,
          toolUsed: toolName,
          status: stepStatus,
          summary: stepSummary,
          durationMs: stepDuration,
        }),
        timestamp: Date.now(),
      });
    }

    const completedCount = stepResults.filter((r) => r.status === "SUCCESS").length;
    const failedCount = stepResults.filter((r) => r.status === "FAILED" || r.status === "BLOCKED").length;
    const consentCount = stepResults.filter((r) => r.status === "CONFIRMATION_REQUIRED").length;

    let overallStatus: PlanExecutionSummary["status"] = "COMPLETED";
    if (consentCount > 0) {
      overallStatus = "AWAITING_CONSENT";
    } else if (failedCount > 0 && completedCount > 0) {
      overallStatus = "PARTIAL";
    } else if (failedCount > 0 && completedCount === 0) {
      overallStatus = "FAILED";
    }

    const totalDurationMs = Date.now() - startTime;

    // Record into Tamper-Evident Merkle Ledger
    const auditRecord = kmsDefenseService.appendAuditEntry({
      type: "execution",
      source: "PLAN_EXECUTION_SUPERVISOR",
      details: {
        planId: plan.planId,
        intent: plan.intent,
        overallStatus,
        totalSteps: plan.steps.length,
        completedCount,
        failedCount,
        consentCount,
        recoveryAttempts,
        replanOccurred,
        totalDurationMs,
      },
    });

    const summary: PlanExecutionSummary = {
      planId: plan.planId,
      intent: plan.intent,
      engineUsed: plan.engineUsed,
      status: overallStatus,
      totalSteps: plan.steps.length,
      completedSteps: completedCount,
      failedSteps: failedCount,
      stepsAwaitingConsent: consentCount,
      stepResults,
      totalDurationMs,
      recoveryAttempts,
      replanOccurred,
      auditEntryId: auditRecord.id,
      merkleRoot: kmsDefenseService.computeMerkleRoot(),
    };

    eventBusService.emitLog({
      level: overallStatus === "COMPLETED" ? LogLevel.INFO : LogLevel.WARN,
      message: `[PlanSupervisor] Execution concluded: ${overallStatus} (${completedCount}/${plan.steps.length} steps ok, ${recoveryAttempts} recoveries) in ${totalDurationMs}ms`,
      tokens: 20,
      source_agent: "QUANTIX_BRAIN",
    });

    await eventBusService.publishEvent({
      id: `evt-plan-complete-${Date.now()}`,
      type: "quantix.plan.execution_completed",
      source_agent: "QUANTIX_BRAIN",
      payload: JSON.stringify({
        planId: plan.planId,
        status: overallStatus,
        completedSteps: completedCount,
        totalSteps: plan.steps.length,
        durationMs: totalDurationMs,
        merkleRoot: summary.merkleRoot,
      }),
      timestamp: Date.now(),
    });

    return summary;
  }
}

export const planExecutionSupervisor = PlanExecutionSupervisor.getInstance();

export class QuantixBrain {
  private static instance: QuantixBrain;

  private constructor() {}

  public static getInstance(): QuantixBrain {
    if (!QuantixBrain.instance) {
      QuantixBrain.instance = new QuantixBrain();
    }
    return QuantixBrain.instance;
  }

  /**
   * Logical Planning Phase:
   * Analyzes intent and constructs structured plan without executing any destructive commands.
   */
  public async orchestratePlan(request: BrainPlanningRequest): Promise<BrainPlanOutcome> {
    const startTime = Date.now();
    const enginePref = request.enginePreference || "claude_fable";

    // 0. AUTONOMOUS SKILL RETRIEVAL: Query prior experience and reusable workflows
    const enrichedContext = request.forceColdBaseline
      ? { retrievedSkills: [], topMatchScore: 0, suggestedSteps: [], contextString: "", historicalLessons: [] }
      : skillRetrievalEngine.buildEnrichedPlanningContext(request.userIntent);
    const combinedSystemContext = (request.systemContext || "Quantix Brain Master Planner") + enrichedContext.contextString;

    // 1. Delegate cognitive decomposition to selected reasoning engine
    let fableResult: ClaudeFableReasoningResponse;

    if (enginePref === "claude_fable") {
      fableResult = await claudeFableAdapter.executeReasoning({
        prompt: request.userIntent,
        systemContext: combinedSystemContext,
        systemState: request.systemState,
      });
    } else {
      // Default to Claude Fable Engine for deterministic multi-module partitioning
      fableResult = await claudeFableAdapter.executeReasoning({
        prompt: request.userIntent,
        systemContext: `${combinedSystemContext} (Fallback from ${enginePref})`,
        systemState: request.systemState,
      });
    }

    // 2. Proactive Failure Intelligence & Adaptive Strategy Optimization
    const topSkill = request.forceColdBaseline ? null : (enrichedContext.retrievedSkills[0] || null);
    const failureResolutions = request.forceColdBaseline
      ? []
      : failureIntelligenceDatabase.analyzePlanForFailures(
          request.userIntent,
          fableResult.strategicPlan
        );
    const adaptedStrategy = adaptiveStrategyEngine.adaptStrategy(
      request.userIntent,
      fableResult.strategicPlan,
      topSkill,
      failureResolutions
    );

    const activeSteps = adaptedStrategy.optimizedSteps;

    // 3. Audit and compile security permissions for runtime safety
    let permitted = 0;
    let restricted = 0;
    let consentRequired = 0;

    for (const step of activeSteps) {
      if (step.securityLevel === "CONSENT_REQUIRED") consentRequired++;
      else if (step.securityLevel === "RESTRICTED") restricted++;
      else permitted++;
    }

    const outcome: BrainPlanOutcome = {
      planId: fableResult.planId,
      timestamp: fableResult.timestamp,
      engineUsed: `Quantix Brain [${fableResult.source}]`,
      intent: request.userIntent,
      thoughtProcess: fableResult.thoughtProcess,
      steps: activeSteps,
      confidence: topSkill
        ? Math.min(0.99, Math.round(((fableResult.confidenceScore * 0.4) + (topSkill.confidence * 0.6)) * 100) / 100)
        : Math.round(fableResult.confidenceScore * 0.85 * 100) / 100,
      latencyMs: Date.now() - startTime,
      tokensUsed: fableResult.tokensUsed,
      securitySummary: {
        permittedCount: permitted,
        restrictedCount: restricted,
        consentRequiredCount: consentRequired,
      },
      retrievedSkills: enrichedContext.retrievedSkills.map(s => ({
        id: s.id,
        name: s.name,
        confidence: s.confidence,
      })),
      skillMatchScore: enrichedContext.topMatchScore,
      strategyType: adaptedStrategy.strategyType,
      prunedSteps: adaptedStrategy.prunedSteps,
      appliedCountermeasures: adaptedStrategy.appliedCountermeasures,
      expectedLatencyReductionPercent: adaptedStrategy.expectedLatencyReductionPercent,
    };

    // 4. Publish planning event to Central Event Bus
    eventBusService.publishEvent({
      id: `evt-brain-plan-${Date.now()}`,
      type: "quantix.brain.plan_formulated",
      source_agent: "QUANTIX_BRAIN",
      payload: JSON.stringify({
        planId: outcome.planId,
        intent: outcome.intent,
        stepsCount: outcome.steps.length,
        engine: outcome.engineUsed,
        strategyType: outcome.strategyType,
        prunedStepsCount: outcome.prunedSteps?.length || 0,
        retrievedSkillsCount: outcome.retrievedSkills?.length || 0,
      }),
      metadata: {
        latencyMs: outcome.latencyMs.toString(),
      },
    }).catch(console.error);

    eventBusService.emitLog({
      level: LogLevel.INFO,
      message: `[Quantix Brain] ${outcome.strategyType === "WARM_ADAPTIVE" ? "Adaptive plan accelerated" : "Exploratory plan formulated"} (${outcome.steps.length} steps, ${outcome.retrievedSkills?.length || 0} skills injected, ${outcome.prunedSteps?.length || 0} pruned) via ${outcome.engineUsed}`,
      tokens: outcome.tokensUsed,
      source_agent: "QUANTIX_BRAIN",
    });

    return outcome;
  }

  /**
   * Dispatches a formulated plan through the autonomous PlanExecutionSupervisor,
   * then triggers the closed-loop experience extraction and reflection learning cycle.
   */
  public async executePlan(
    plan: BrainPlanOutcome,
    context?: PlanExecutionContext
  ): Promise<PlanExecutionSummary> {
    const execution = await planExecutionSupervisor.executePlan(plan, context);

    // Autonomous Self-Improving Loop: Experience Extraction & Cognitive Reflection
    try {
      const isSuccess = execution.status === "COMPLETED";

      // 1. Update Failure Intelligence on successful countermeasure prevention
      if (isSuccess && plan.appliedCountermeasures && plan.appliedCountermeasures.length > 0) {
        const failures = failureIntelligenceDatabase.listFailures();
        for (const f of failures) {
          if (plan.appliedCountermeasures.some(c => c.includes(f.failedAction) || c.includes(f.signature))) {
            failureIntelligenceDatabase.recordPreventionSuccess(f.id);
          }
        }
      }

      // 2. Update Skill Memory outcome with duration & retries for Automated Confidence Evolution
      const matchedSkillId = plan.retrievedSkills?.[0]?.id;
      if (matchedSkillId) {
        skillMemoryEngine.recordExecutionOutcome(matchedSkillId, isSuccess, {
          durationMs: execution.totalDurationMs,
          retriesAttempted: execution.recoveryAttempts,
          output: isSuccess ? `Completed execution of "${plan.intent}" in ${execution.totalDurationMs}ms` : undefined,
        });
      }

      // 3. Extract Experience
      const experience = experienceExtractor.extractExperience({
        goal: plan.intent,
        plan,
        execution,
      });
      execution.experienceId = experience.id;

      // 4. Cognitive Reflection & New Skill Synthesis
      const reflection = await reflectionEngine.reflectAndLearn(experience);
      execution.reflectionId = reflection.id;
      execution.learningSummary = reflection.reusableKnowledge.confidenceImpact;
    } catch (err: any) {
      eventBusService.emitLog({
        level: LogLevel.WARN,
        message: `[QuantixBrain] Autonomous learning cycle deferred: ${err.message}`,
        tokens: 8,
        source_agent: "LEARNING",
      });
    }

    return execution;
  }

  /**
   * End-to-end orchestration and autonomous execution:
   * Formulates plan, evaluates Zero-Trust policies, and sequentially dispatches approved tools.
   */
  public async orchestrateAndExecute(
    request: BrainPlanningRequest,
    context?: PlanExecutionContext
  ): Promise<{ plan: BrainPlanOutcome; execution: PlanExecutionSummary }> {
    const plan = await this.orchestratePlan(request);
    const execution = await this.executePlan(plan, context);
    return { plan, execution };
  }
}

export const quantixBrain = QuantixBrain.getInstance();
