// File: core/self_maintenance/runtime_monitor.ts
/**
 * Empire OS // L7 Autonomous Evolution Engine: Runtime Monitor
 * 
 * Provides continuous runtime failure detection, log stream telemetry,
 * anomaly pattern detection, and error fingerprinting for autonomous self-healing.
 */

import { EventEmitter } from "events";
import { eventBusService, LogLevel } from "../../server/event_bus_service";
import { persistentDatabase, DatabaseRecord } from "../persistence/database";
import crypto from "crypto";

export type ErrorSeverity = "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";
export type ErrorStatus = "DETECTED" | "ANALYZING" | "REPAIR_PLANNED" | "RESOLVED" | "UNRESOLVED";

export interface RuntimeError extends DatabaseRecord {
  id: string;
  timestamp: number;
  source: string; // Service, agent, tool, or kernel
  severity: ErrorSeverity;
  message: string;
  stack?: string;
  context: Record<string, any>;
  fingerprint: string;
  status: ErrorStatus;
  resolutionId?: string;
  resolvedAt?: number;
  createdAt: number;
  updatedAt: number;
}

export interface LogAnalysisReport {
  windowStart: number;
  windowEnd: number;
  totalLogsScanned: number;
  errorCount: number;
  warnCount: number;
  anomaliesDetected: Array<{
    type: string;
    description: string;
    occurrences: number;
    sampleLog: string;
    severity: ErrorSeverity;
  }>;
  healthScore: number; // 0 to 100
}

export interface SystemHealthReport {
  timestamp: number;
  overallStatus: "HEALTHY" | "DEGRADED" | "CRITICAL";
  activeErrorCount: number;
  unresolvedErrors: RuntimeError[];
  recentAnomalies: string[];
  systemMetrics: {
    memoryRssMb: number;
    heapUsedMb: number;
    uptimeSeconds: number;
  };
}

export class RuntimeMonitor extends EventEmitter {
  private static instance: RuntimeMonitor;
  private errorBuffer: Map<string, RuntimeError> = new Map();
  private autoRepairEnabled: boolean = true;

  private constructor() {
    super();
    this.hydrateFromStorage();
    this.hookEventBus();
  }

  public static getInstance(): RuntimeMonitor {
    if (!RuntimeMonitor.instance) {
      RuntimeMonitor.instance = new RuntimeMonitor();
    }
    return RuntimeMonitor.instance;
  }

  private hydrateFromStorage(): void {
    try {
      const stored = persistentDatabase.getAll<RuntimeError>("runtime_errors");
      for (const err of stored) {
        this.errorBuffer.set(err.id, err);
      }
    } catch {
      // Storage will be initialized on first write
    }
  }

  private hookEventBus(): void {
    eventBusService.on("log", (log) => {
      if (log.level === LogLevel.ERROR) {
        this.recordError({
          source: log.source_agent || "SYSTEM_BUS",
          message: log.message,
          severity: "HIGH",
          context: { sourceLog: log },
        });
      }
    });
  }

  public computeFingerprint(source: string, message: string): string {
    const normalized = `${source.trim().toLowerCase()}::${message.trim().toLowerCase().replace(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/g, "<UUID>").replace(/\d+/g, "<N>")}`;
    return crypto.createHash("sha256").update(normalized).digest("hex").slice(0, 16);
  }

  /**
   * Automatically detect and record a runtime error
   */
  public recordError(partial: {
    source: string;
    message: string;
    severity?: ErrorSeverity;
    stack?: string;
    context?: Record<string, any>;
  }): RuntimeError {
    const now = Date.now();
    const id = `err-${now}-${Math.random().toString(36).substring(2, 7)}`;
    const fingerprint = this.computeFingerprint(partial.source, partial.message);
    const severity: ErrorSeverity = partial.severity || "MEDIUM";

    const errorRecord: RuntimeError = {
      id,
      timestamp: now,
      source: partial.source,
      severity,
      message: partial.message,
      stack: partial.stack,
      context: partial.context || {},
      fingerprint,
      status: "DETECTED",
      createdAt: now,
      updatedAt: now,
    };

    this.errorBuffer.set(id, errorRecord);

    try {
      persistentDatabase.insert("runtime_errors", errorRecord as any);
    } catch (e) {
      console.warn("[RuntimeMonitor] Failed to persist runtime error:", e);
    }

    eventBusService.emitLog(
      "MONITOR",
      `Runtime failure detected: [${partial.source}] ${partial.message} (Fingerprint: ${fingerprint})`,
      LogLevel.WARN
    );

    this.emit("errorDetected", errorRecord);
    return errorRecord;
  }

  /**
   * Update error status (e.g. ANALYZING, REPAIR_PLANNED, RESOLVED)
   */
  public updateErrorStatus(id: string, status: ErrorStatus, resolutionId?: string): RuntimeError | null {
    const error = this.errorBuffer.get(id);
    if (!error) return null;

    error.status = status;
    error.updatedAt = Date.now();
    if (resolutionId) {
      error.resolutionId = resolutionId;
    }
    if (status === "RESOLVED") {
      error.resolvedAt = Date.now();
    }

    this.errorBuffer.set(id, error);
    try {
      persistentDatabase.update("runtime_errors", id, error as any);
    } catch {
      // non-blocking
    }

    this.emit("errorStatusChanged", error);
    return error;
  }

  public getError(id: string): RuntimeError | null {
    return this.errorBuffer.get(id) || null;
  }

  public getUnresolvedErrors(): RuntimeError[] {
    return Array.from(this.errorBuffer.values())
      .filter((e) => e.status !== "RESOLVED")
      .sort((a, b) => b.timestamp - a.timestamp);
  }

  public getAllErrors(): RuntimeError[] {
    return Array.from(this.errorBuffer.values()).sort((a, b) => b.timestamp - a.timestamp);
  }

  /**
   * Read and analyze log stream for patterns and anomalies
   */
  public analyzeLogs(windowMs: number = 300000): LogAnalysisReport {
    const now = Date.now();
    const windowStart = now - windowMs;
    const logs = eventBusService.getRecentLogs ? eventBusService.getRecentLogs() : [];
    const relevantLogs = logs.filter((l: any) => {
      const t = l.timestamp ? new Date(l.timestamp).getTime() : now;
      return t >= windowStart;
    });

    let errorCount = 0;
    let warnCount = 0;
    const frequencyMap = new Map<string, { count: number; sample: string; severity: ErrorSeverity }>();

    for (const log of relevantLogs) {
      if (log.level === LogLevel.ERROR) {
        errorCount++;
        const key = `ERR:${log.source_agent || "SYSTEM"}:${log.message.slice(0, 40)}`;
        const curr = frequencyMap.get(key) || { count: 0, sample: log.message, severity: "HIGH" };
        curr.count++;
        frequencyMap.set(key, curr);
      } else if (log.level === LogLevel.WARN) {
        warnCount++;
        const key = `WARN:${log.source_agent || "SYSTEM"}:${log.message.slice(0, 40)}`;
        const curr = frequencyMap.get(key) || { count: 0, sample: log.message, severity: "MEDIUM" };
        curr.count++;
        frequencyMap.set(key, curr);
      }
    }

    const anomalies: LogAnalysisReport["anomaliesDetected"] = [];
    for (const [key, data] of frequencyMap.entries()) {
      if (data.count >= 2 || data.severity === "HIGH") {
        anomalies.push({
          type: key.startsWith("ERR") ? "REPEATED_ERROR" : "PERSISTENT_WARNING",
          description: `Pattern detected with ${data.count} occurrence(s)`,
          occurrences: data.count,
          sampleLog: data.sample,
          severity: data.severity,
        });
      }
    }

    // Health score: 100 base - (errors * 10) - (warns * 2) clamped to 0..100
    const healthScore = Math.max(0, Math.min(100, 100 - errorCount * 12 - warnCount * 3));

    return {
      windowStart,
      windowEnd: now,
      totalLogsScanned: relevantLogs.length,
      errorCount,
      warnCount,
      anomaliesDetected: anomalies,
      healthScore,
    };
  }

  /**
   * Run full system health scan
   */
  public scanSystemHealth(): SystemHealthReport {
    const memory = process.memoryUsage();
    const unresolved = this.getUnresolvedErrors();
    const analysis = this.analyzeLogs();

    let overallStatus: "HEALTHY" | "DEGRADED" | "CRITICAL" = "HEALTHY";
    if (unresolved.some((e) => e.severity === "CRITICAL") || unresolved.length >= 5) {
      overallStatus = "CRITICAL";
    } else if (unresolved.length > 0 || analysis.healthScore < 80) {
      overallStatus = "DEGRADED";
    }

    return {
      timestamp: Date.now(),
      overallStatus,
      activeErrorCount: unresolved.length,
      unresolvedErrors: unresolved,
      recentAnomalies: analysis.anomaliesDetected.map((a) => `${a.type}: ${a.sampleLog}`),
      systemMetrics: {
        memoryRssMb: Math.round(memory.rss / (1024 * 1024)),
        heapUsedMb: Math.round(memory.heapUsed / (1024 * 1024)),
        uptimeSeconds: Math.round(process.uptime()),
      },
    };
  }

  public setAutoRepair(enabled: boolean): void {
    this.autoRepairEnabled = enabled;
  }

  public isAutoRepairEnabled(): boolean {
    return this.autoRepairEnabled;
  }

  public clearErrors(): void {
    this.errorBuffer.clear();
    try {
      persistentDatabase.clear("runtime_errors");
    } catch {}
  }
}

export const runtimeMonitor = RuntimeMonitor.getInstance();
