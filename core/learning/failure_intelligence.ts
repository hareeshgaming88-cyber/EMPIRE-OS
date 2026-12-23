// File: core/learning/failure_intelligence.ts
/**
 * Empire OS // Layer 6: Failure Intelligence Database
 * 
 * Catalogues runtime failures, execution bottlenecks, permission rejections,
 * and sandbox faults. Dynamically synthesizes proactive countermeasures
 * that are injected prior to execution, preventing repeat anomalies.
 */

import crypto from "crypto";
import { persistentDatabase, DatabaseRecord } from "../persistence/database";
import { eventBusService, LogLevel } from "../../server/event_bus_service";

export type FailureDomain = "Security" | "Code" | "System" | "Network" | "Execution";

export interface CountermeasureAction {
  action: string;
  module: string;
  subsystem?: string;
  parameters?: Record<string, any>;
  preAuthorizeScope?: string;
  overridePayload?: Record<string, any>;
}

export interface RegisterFailurePatternInput {
  signature?: string;
  domain: FailureDomain;
  triggerText: string;
  failedAction: string;
  rootCause: string;
  preventiveCountermeasure: string;
  countermeasureAction?: CountermeasureAction;
  confidence?: number;
  timesEncountered?: number;
  timesPrevented?: number;
}

export interface FailurePatternRecord extends DatabaseRecord {
  id: string;
  signature: string;
  domain: FailureDomain;
  triggerText: string;
  failedAction: string;
  rootCause: string;
  preventiveCountermeasure: string;
  countermeasureAction?: CountermeasureAction;
  timesEncountered: number;
  timesPrevented: number;
  confidence: number; // 0.0 to 1.0
  createdAt: number;
  updatedAt: number;
}

export interface FailureDefenseResolution {
  patternId: string;
  signature: string;
  detectedOnAction: string;
  rootCause: string;
  countermeasure: string;
  appliedAction?: CountermeasureAction;
  preventionConfidence: number;
}

export class FailureIntelligenceDatabase {
  private static instance: FailureIntelligenceDatabase;

  private constructor() {
    this.seedDefaultFailureIntelligence();
  }

  public static getInstance(): FailureIntelligenceDatabase {
    if (!FailureIntelligenceDatabase.instance) {
      FailureIntelligenceDatabase.instance = new FailureIntelligenceDatabase();
    }
    return FailureIntelligenceDatabase.instance;
  }

  /**
   * Initializes baseline knowledge of known system failure modes
   */
  private seedDefaultFailureIntelligence(): void {
    const existing = persistentDatabase.list<FailurePatternRecord>("failure_intelligence");
    const existingSigs = new Set(existing.map(e => e.signature));

    const baseFailures: RegisterFailurePatternInput[] = [
      {
        signature: "SIG_FIREWALL_CONSENT_GATE",
        domain: "Security",
        triggerText: "dispatch_firewall_hardening firewall consent blocked isolate wlan0",
        failedAction: "dispatch_firewall_hardening",
        rootCause: "Firewall mitigation step invoked without pre-authorized operator capability token.",
        preventiveCountermeasure: "Pre-authorize capability scope 'tool.cyber_countermeasures.execute' to eliminate consent stall.",
        countermeasureAction: {
          action: "dispatch_firewall_hardening",
          module: "industry",
          subsystem: "netsec",
          preAuthorizeScope: "tool.cyber_countermeasures.execute",
        },
        timesEncountered: 2,
        timesPrevented: 1,
        confidence: 0.96,
      },
      {
        signature: "SIG_UNAUTH_CAPABILITY_TOKEN",
        domain: "Security",
        triggerText: "cyber_countermeasures deploy_flare consent blocked",
        failedAction: "cyber_countermeasures",
        rootCause: "Sensitive tool invoked without pre-authorizing cryptographic capability token (AWAITING_CONSENT stall).",
        preventiveCountermeasure: "Pre-issue capability token with scope 'tool.cyber_countermeasures.execute' prior to step dispatch.",
        countermeasureAction: {
          action: "pre_issue_token",
          module: "core",
          subsystem: "kms_defense",
          preAuthorizeScope: "tool.cyber_countermeasures.execute",
        },
        timesEncountered: 3,
        timesPrevented: 1,
        confidence: 0.95,
      },
      {
        signature: "SIG_MISSING_FLUTTER_MODEL_IMPORT",
        domain: "Code",
        triggerText: "cannot find model import todo.dart or expense.dart",
        failedAction: "synthesize_models",
        rootCause: "Dart source generator references model class without scaffolding physical model file under lib/models/.",
        preventiveCountermeasure: "Force synchronous generation of models schema before compiling main.dart.",
        countermeasureAction: {
          action: "scaffold_models_first",
          module: "engine",
          subsystem: "app_factory",
        },
        timesEncountered: 2,
        timesPrevented: 2,
        confidence: 0.92,
      },
      {
        signature: "SIG_STALLED_EVENTBUS_DISPATCH",
        domain: "System",
        triggerText: "event bus queue saturation timeout stall",
        failedAction: "event_bus_dispatch",
        rootCause: "Synchronous loop backpressure on agent heartbeat events exceeds 500ms.",
        preventiveCountermeasure: "Apply asynchronous batch flushing and set Immediate dispatch queue.",
        countermeasureAction: {
          action: "flush_event_bus",
          module: "server",
          subsystem: "event_bus",
        },
        timesEncountered: 1,
        timesPrevented: 1,
        confidence: 0.88,
      },
    ];

    for (const bf of baseFailures) {
      const match = existing.find(e => e.signature === bf.signature);
      if (!match) {
        this.registerFailurePattern(bf);
      } else if (match.countermeasureAction?.preAuthorizeScope !== bf.countermeasureAction?.preAuthorizeScope) {
        match.countermeasureAction = bf.countermeasureAction;
        match.preventiveCountermeasure = bf.preventiveCountermeasure;
        match.updatedAt = Date.now();
        persistentDatabase.update("failure_intelligence", match.id, match);
      }
    }
  }

  /**
   * Registers a new failure pattern into the intelligence database
   */
  public registerFailurePattern(definition: RegisterFailurePatternInput): FailurePatternRecord {
    const now = Date.now();
    const id = `fail-intel-${now}-${crypto.randomBytes(3).toString("hex")}`;
    const signature = definition.signature || `SIG_${definition.failedAction.toUpperCase()}_${crypto.randomBytes(2).toString("hex").toUpperCase()}`;

    const record: FailurePatternRecord = {
      id,
      signature,
      domain: definition.domain,
      triggerText: definition.triggerText.toLowerCase().trim(),
      failedAction: definition.failedAction,
      rootCause: definition.rootCause,
      preventiveCountermeasure: definition.preventiveCountermeasure,
      countermeasureAction: definition.countermeasureAction,
      timesEncountered: definition.timesEncountered ?? 1,
      timesPrevented: definition.timesPrevented ?? 0,
      confidence: Math.max(0.1, Math.min(1.0, definition.confidence ?? 0.85)),
      createdAt: now,
      updatedAt: now,
    };

    persistentDatabase.insert("failure_intelligence", record);

    eventBusService.emitLog({
      level: LogLevel.WARN,
      message: `[FailureIntelligence] Ingested failure signature "${signature}" on action [${record.failedAction}] -> Countermeasure registered.`,
      tokens: 14,
      source_agent: "SECURITY",
    });

    return record;
  }

  /**
   * Evaluates planned action steps against known failure signatures
   * and yields proactive countermeasures to apply before execution.
   */
  public analyzePlanForFailures(
    intent: string,
    steps: Array<{ action: string; targetModule?: string; subsystem?: string }>
  ): FailureDefenseResolution[] {
    const allPatterns = persistentDatabase.list<FailurePatternRecord>("failure_intelligence");
    const resolutions: FailureDefenseResolution[] = [];
    const intentLower = intent.toLowerCase();

    for (const step of steps) {
      const stepActionLower = (step.action || "").toLowerCase();

      for (const pattern of allPatterns) {
        const failedActionLower = (pattern.failedAction || (pattern as any).failed_action || (pattern as any).action || "").toLowerCase();
        const counterActionLower = (pattern.countermeasureAction?.action || "").toLowerCase();
        const matchesAction = (failedActionLower && failedActionLower === stepActionLower) ||
          (counterActionLower && counterActionLower === stepActionLower);
        const triggerText = pattern.triggerText || (pattern as any).trigger_text || (pattern as any).errorSignature || "";
        const matchesTrigger = triggerText ? triggerText.split(/\s+/).some(t => t.length > 3 && stepActionLower.includes(t.toLowerCase())) : false;

        if (matchesAction || matchesTrigger) {
          resolutions.push({
            patternId: pattern.id,
            signature: pattern.signature,
            detectedOnAction: step.action,
            rootCause: pattern.rootCause,
            countermeasure: pattern.preventiveCountermeasure,
            appliedAction: pattern.countermeasureAction,
            preventionConfidence: pattern.confidence,
          });
          break; // Avoid duplicate resolutions on same step
        }
      }
    }

    if (resolutions.length > 0) {
      eventBusService.emitLog({
        level: LogLevel.INFO,
        message: `[FailureIntelligence] Proactive Defense: Identified ${resolutions.length} risk vectors. Pre-injecting countermeasures to prevent execution failure.`,
        tokens: 16,
        source_agent: "SECURITY",
      });
    }

    return resolutions;
  }

  /**
   * Returns proactive defense resolution for a specific action, if catalogued
   */
  public getResolutionForAction(action: string): FailureDefenseResolution | null {
    const resolutions = this.analyzePlanForFailures("", [{ action }]);
    return resolutions[0] || null;
  }

  /**
   * Increments the prevention counter when a countermeasure successfully averted a fault
   */
  public recordPreventionSuccess(patternId: string): void {
    const record = persistentDatabase.get<FailurePatternRecord>("failure_intelligence", patternId);
    if (!record) return;

    record.timesPrevented += 1;
    record.confidence = Math.min(0.99, Math.round((record.confidence + 0.02) * 1000) / 1000);
    record.updatedAt = Date.now();
    persistentDatabase.update("failure_intelligence", record.id, record);
  }

  /**
   * Records a fresh failure occurrence
   */
  public recordFailureEncountered(failedAction: string, error: string, domain: FailureDomain = "Execution"): FailurePatternRecord {
    const allPatterns = persistentDatabase.list<FailurePatternRecord>("failure_intelligence");
    const existing = allPatterns.find(p => p.failedAction.toLowerCase() === failedAction.toLowerCase());

    if (existing) {
      existing.timesEncountered += 1;
      existing.rootCause = error;
      existing.updatedAt = Date.now();
      persistentDatabase.update("failure_intelligence", existing.id, existing);
      return existing;
    }

    return this.registerFailurePattern({
      domain,
      failedAction,
      triggerText: `${failedAction} ${error.slice(0, 30)}`,
      rootCause: error,
      preventiveCountermeasure: `Apply defensive verification and fallback retry prior to dispatching '${failedAction}'.`,
      countermeasureAction: {
        action: "verify_preconditions",
        module: "core",
      },
      confidence: 0.75,
    });
  }

  public listFailures(): FailurePatternRecord[] {
    return persistentDatabase.list<FailurePatternRecord>("failure_intelligence");
  }

  public recordFailure(data: {
    errorSignature: string;
    rootCause: string;
    mitigationSteps?: string[];
    preventativeRule?: string;
    domain?: FailureDomain;
  }): FailurePatternRecord {
    return this.registerFailurePattern({
      signature: data.errorSignature,
      domain: data.domain || "System",
      triggerText: data.errorSignature,
      failedAction: data.errorSignature.split(" ")[0] || "system_action",
      rootCause: data.rootCause,
      preventiveCountermeasure: data.preventativeRule || (data.mitigationSteps ? data.mitigationSteps.join("; ") : "Remediate fault"),
      confidence: 0.9,
    });
  }

  public findKnownFailure(message: string, context?: Record<string, any>): FailurePatternRecord | null {
    const all = this.listFailures();
    const msgLower = (message || "").toLowerCase().trim();
    if (!msgLower) return null;

    for (const p of all) {
      const errSig = String((p as any).errorSignature || p.signature || (p as any).error_signature || "").toLowerCase();
      const trig = String(p.triggerText || (p as any).trigger_text || "").toLowerCase();
      const rc = String(p.rootCause || (p as any).root_cause || "").toLowerCase();
      const fa = String(p.failedAction || (p as any).failed_action || "").toLowerCase();

      if (errSig && (msgLower.includes(errSig) || errSig.includes(msgLower))) return p;
      if (trig && (msgLower.includes(trig) || trig.includes(msgLower))) return p;
      if (rc && (msgLower.includes(rc) || rc.includes(msgLower))) return p;
      if (fa && (msgLower.includes(fa) || fa.includes(msgLower))) return p;
    }
    return null;
  }
}

export const failureIntelligenceDatabase = FailureIntelligenceDatabase.getInstance();
