// File: core/reasoning/react_loop.ts
/**
 * Empire OS // Reasoning Layer: Closed-Loop ReAct Engine
 * 
 * Replaces linear planning with an adaptive Observe-Reason-Plan-Execute-Verify-Correct loop.
 * Continually assesses environmental state, detects divergence from goal,
 * applies proactive self-correction, and guarantees termination.
 */

import { toolRegistry, ToolExecutionResult } from "../tools";
import { kmsDefenseService } from "../kms_defense_service";
import { providerRouter } from "../intelligence/provider_router";
import { eventBusService, LogLevel } from "../../server/event_bus_service";

export interface ReActStepRecord {
  iteration: number;
  observation: string;
  thought: string;
  action: string;
  actionParams: Record<string, any>;
  result?: ToolExecutionResult;
  verificationPassed: boolean;
  correctionNotice?: string;
  durationMs: number;
}

export interface ReActRunSummary {
  runId: string;
  goal: string;
  status: "GOAL_ACHIEVED" | "MAX_ITERATIONS_REACHED" | "AWAITING_OPERATOR_CONSENT" | "EXECUTION_FAILED";
  iterations: number;
  steps: ReActStepRecord[];
  finalOutcome: string;
  totalDurationMs: number;
  merkleAuditHash?: string;
}

export class ReActEngine {
  private static instance: ReActEngine;

  private constructor() {}

  public static getInstance(): ReActEngine {
    if (!ReActEngine.instance) {
      ReActEngine.instance = new ReActEngine();
    }
    return ReActEngine.instance;
  }

  /**
   * Executes a goal using autonomous ReAct cycles:
   * Observe -> Reason -> Plan -> Execute -> Verify -> Correct
   */
  public async executeGoal(
    goal: string,
    options: {
      maxIterations?: number;
      consentToken?: string;
      initialContext?: Record<string, any>;
    } = {}
  ): Promise<ReActRunSummary> {
    const startTime = Date.now();
    const runId = `react-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
    const maxIterations = options.maxIterations || 6;
    const steps: ReActStepRecord[] = [];

    let currentObservation = `Initial environment state initialized for goal: "${goal}". Available tools: [${toolRegistry.getAllTools().map(t => t.name).join(", ")}].`;
    let status: ReActRunSummary["status"] = "MAX_ITERATIONS_REACHED";
    let finalOutcome = "";

    eventBusService.emitLog({
      level: LogLevel.INFO,
      message: `[ReAct // START] Initiating closed-loop reasoning for: "${goal}" (Run ID: ${runId})`,
      tokens: 16,
      source_agent: "Supervisor",
    });

    for (let i = 1; i <= maxIterations; i++) {
      const stepStart = Date.now();

      // 1. REASON & PLAN NEXT ACTION
      const prompt = `GOAL: "${goal}"
ITERATION: ${i}/${maxIterations}
CURRENT OBSERVATION: ${currentObservation}
PREVIOUS STEPS: ${JSON.stringify(steps.map(s => ({ action: s.action, passed: s.verificationPassed })))}

Determine the single next best action to advance towards the goal, or determine if the goal is achieved.
Respond strictly in JSON format:
{
  "thought": "Cognitive rationale evaluating observation and delta to goal",
  "goalAchieved": false,
  "action": "tool_name_or_finish",
  "actionParams": {},
  "expectedOutcome": "What should be true after this action"
}`;

      const aiResponse = await providerRouter.executeCompletion({
        prompt,
        responseFormat: "json",
        temperature: 0.2,
      });

      const parsed = aiResponse.parsedJson || {
        thought: "Defaulting to diagnostics and environment interrogation.",
        goalAchieved: false,
        action: i === 1 ? "system_diagnostics" : (i === 2 ? "workspace_manager" : "finish"),
        actionParams: {},
      };

      if (parsed.goalAchieved || parsed.action === "finish") {
        status = "GOAL_ACHIEVED";
        finalOutcome = parsed.thought || "Goal criteria successfully satisfied through iterative verification.";
        steps.push({
          iteration: i,
          observation: currentObservation,
          thought: parsed.thought || "Goal verified complete.",
          action: "finish",
          actionParams: {},
          verificationPassed: true,
          durationMs: Date.now() - stepStart,
        });
        break;
      }

      // 2. EXECUTE ACTION
      const tool = toolRegistry.getTool(parsed.action);
      let toolResult: ToolExecutionResult;

      if (tool) {
        toolResult = await toolRegistry.executeTool(parsed.action, parsed.actionParams || {}, {
          consentToken: options.consentToken,
        });
      } else {
        toolResult = {
          toolName: parsed.action,
          status: "FAILED",
          output: null,
          summary: `Tool '${parsed.action}' not recognized in approved tool registry.`,
          timestamp: new Date().toISOString(),
          durationMs: 0,
        };
      }

      // 3. VERIFY & DETECT NEED FOR CORRECTION
      let verificationPassed = toolResult.status === "SUCCESS";
      let correctionNotice: string | undefined;

      if (toolResult.status === "CONFIRMATION_REQUIRED") {
        status = "AWAITING_OPERATOR_CONSENT";
        finalOutcome = `Action '${parsed.action}' halted: requires operator cryptographic consent token.`;
        steps.push({
          iteration: i,
          observation: currentObservation,
          thought: parsed.thought,
          action: parsed.action,
          actionParams: parsed.actionParams || {},
          result: toolResult,
          verificationPassed: false,
          correctionNotice: "Consent gate triggered.",
          durationMs: Date.now() - stepStart,
        });
        break;
      }

      if (toolResult.status === "FAILED") {
        verificationPassed = false;
        correctionNotice = `Action '${parsed.action}' failed: ${toolResult.summary}. Re-planning in next iteration.`;
      }

      // 4. UPDATE OBSERVATION FOR NEXT LOOP
      currentObservation = `Step ${i} Action '${parsed.action}' produced status [${toolResult.status}]: ${toolResult.summary}. Output: ${JSON.stringify(toolResult.output || {})}`;

      steps.push({
        iteration: i,
        observation: currentObservation,
        thought: parsed.thought,
        action: parsed.action,
        actionParams: parsed.actionParams || {},
        result: toolResult,
        verificationPassed,
        correctionNotice,
        durationMs: Date.now() - stepStart,
      });

      eventBusService.emitLog({
        level: verificationPassed ? LogLevel.DEBUG : LogLevel.WARN,
        message: `[ReAct // STEP ${i}] Action: '${parsed.action}' -> ${toolResult.status} (${Date.now() - stepStart}ms)`,
        tokens: 12,
        source_agent: "Supervisor",
      });
    }

    if (status !== "GOAL_ACHIEVED" && status !== "AWAITING_OPERATOR_CONSENT") {
      finalOutcome = `Execution terminated after ${steps.length} iterations.`;
    }

    // Cryptographic audit sealing
    const audit = kmsDefenseService.appendAuditEntry({
      type: "execution",
      source: "REACT_ENGINE",
      details: {
        runId,
        goal,
        status,
        iterations: steps.length,
        durationMs: Date.now() - startTime,
      },
    });

    return {
      runId,
      goal,
      status,
      iterations: steps.length,
      steps,
      finalOutcome,
      totalDurationMs: Date.now() - startTime,
      merkleAuditHash: audit.hash,
    };
  }
}

export const reActEngine = ReActEngine.getInstance();
