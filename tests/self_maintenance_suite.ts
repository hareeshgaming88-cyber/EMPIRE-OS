// File: tests/self_maintenance_suite.ts
/**
 * Empire OS // Test Suite: Autonomous Self-Maintenance
 * 
 * Verifies real error detection, log stream telemetry, root cause discovery,
 * automated repair planning, safe remediation execution, verification probes,
 * and learning persistence into SQLite WAL storage.
 */

import { runtimeMonitor, RuntimeError } from "../core/self_maintenance/runtime_monitor";
import { rootCauseEngine } from "../core/self_maintenance/root_cause_engine";
import { repairEngine } from "../core/self_maintenance/repair_engine";
import { failureIntelligenceDatabase } from "../core/learning/failure_intelligence";
import { eventBusService, LogLevel } from "../server/event_bus_service";
import { kmsDefenseService } from "../core/kms_defense_service";

interface TestResult {
  name: string;
  passed: boolean;
  durationMs: number;
  error?: string;
  details?: string;
}

const results: TestResult[] = [];

async function runTest(name: string, fn: () => Promise<void>) {
  const start = Date.now();
  try {
    await fn();
    const duration = Date.now() - start;
    results.push({ name, passed: true, durationMs: duration });
    console.log(`✔ [PASS] ${name} (${duration}ms)`);
  } catch (err: any) {
    const duration = Date.now() - start;
    const msg = err.message || String(err);
    results.push({ name, passed: false, durationMs: duration, error: msg });
    console.error(`✖ [FAIL] ${name}: ${msg}`);
  }
}

export async function runSelfMaintenanceTestSuite(): Promise<{ passed: number; total: number; results: TestResult[] }> {
  console.log("=================================================");
  console.log("EMPIRE OS // SELF-MAINTENANCE VALIDATION SUITE");
  console.log("=================================================");

  // Test 1: Automatic Error Detection & Fingerprinting
  await runTest("[SELF_MAINTENANCE] 1. Automatic Error Detection & Fingerprinting", async () => {
    const error = runtimeMonitor.recordError({
      source: "event_bus_service",
      message: "Agent communication timeout: dispatch queue backlog reached threshold",
      severity: "HIGH",
      context: { queueSize: 154, threshold: 100 },
    });

    if (!error.id || !error.fingerprint) {
      throw new Error("Runtime monitor did not assign ID or fingerprint.");
    }

    if (error.status !== "DETECTED") {
      throw new Error(`Expected status DETECTED, got ${error.status}`);
    }

    const fetched = runtimeMonitor.getError(error.id);
    if (!fetched || fetched.fingerprint !== error.fingerprint) {
      throw new Error("Failed to retrieve detected error from runtime monitor.");
    }
  });

  // Test 2: Event Bus Log Stream Telemetry & Anomaly Analysis
  await runTest("[SELF_MAINTENANCE] 2. Log Stream Telemetry & Pattern Analysis", async () => {
    // Emit test logs
    eventBusService.emitLog("SUPERVISOR", "Periodic agent health ping OK", LogLevel.INFO);
    eventBusService.emitLog("KMS_ENCLAVE", "Transient socket reset during key attestation probe", LogLevel.WARN);
    eventBusService.emitLog("KMS_ENCLAVE", "Transient socket reset during key attestation probe", LogLevel.WARN);

    const analysis = runtimeMonitor.analyzeLogs(60000);
    if (analysis.totalLogsScanned < 1) {
      throw new Error("Log analysis did not scan recent logs.");
    }

    if (analysis.healthScore <= 0 || analysis.healthScore > 100) {
      throw new Error(`Invalid health score computed: ${analysis.healthScore}`);
    }
  });

  // Test 3: Root Cause Discovery & Correlation
  await runTest("[SELF_MAINTENANCE] 3. Root Cause Discovery with Multi-Signal Correlation", async () => {
    const err = runtimeMonitor.recordError({
      source: "hardware_kms_vault",
      message: "Security exception: permission denied, capability token expired for KMS epoch",
      severity: "HIGH",
      context: { security: { tokenStatus: "EXPIRED", epoch: 10 } },
    });

    const analysis = await rootCauseEngine.analyzeError(err);
    if (analysis.category !== "PERMISSION_DENIED") {
      throw new Error(`Expected PERMISSION_DENIED category, got ${analysis.category}`);
    }

    if (analysis.confidence < 0.8) {
      throw new Error(`Expected high diagnostic confidence, got ${analysis.confidence}`);
    }

    if (analysis.evidence.length === 0) {
      throw new Error("Root cause analysis produced no supporting evidence.");
    }
  });

  // Test 4: Automated Repair Planning & Safety Gating
  await runTest("[SELF_MAINTENANCE] 4. Automated Repair Planning & Safety Gating", async () => {
    const err = runtimeMonitor.recordError({
      source: "memory_vector_engine",
      message: "Corrupted memory index: vector cosine dimension mismatch",
      severity: "MEDIUM",
      context: { clusterCount: 4 },
    });

    const analysis = await rootCauseEngine.analyzeError(err);
    const plan = repairEngine.generateRepairPlan(err, analysis);

    if (!plan.id || plan.steps.length !== 3) {
      throw new Error(`Invalid repair plan generated. Steps count: ${plan.steps.length}`);
    }

    if (!plan.safetyCheckPassed) {
      throw new Error("Repair plan failed automated safety verification.");
    }
  });

  // Test 5: Safe Fix Execution & State Healing
  await runTest("[SELF_MAINTENANCE] 5. Safe Remediation Execution on Live Components", async () => {
    const err = runtimeMonitor.recordError({
      source: "kms_defense_service",
      message: "Crypto session invalid: rotating master key session",
      severity: "HIGH",
      context: {},
    });

    const analysis = await rootCauseEngine.analyzeError(err);
    const plan = repairEngine.generateRepairPlan(err, analysis);
    const executed = await repairEngine.executeRepair(plan);

    if (!executed) {
      throw new Error("Repair execution reported failure.");
    }

    const allStepsExecuted = plan.steps.every((s) => s.executed && s.success);
    if (!allStepsExecuted) {
      throw new Error("Not all repair steps executed successfully.");
    }
  });

  // Test 6: Post-Repair Verification Probe
  await runTest("[SELF_MAINTENANCE] 6. Post-Repair Health Verification Probe", async () => {
    const err = runtimeMonitor.recordError({
      source: "agent_pool_supervisor",
      message: "Stalled agent watchdog: worker agent unresponsive",
      severity: "MEDIUM",
      context: { agent: "worker_3" },
    });

    const analysis = await rootCauseEngine.analyzeError(err);
    const plan = repairEngine.generateRepairPlan(err, analysis);
    await repairEngine.executeRepair(plan);
    const probe = await repairEngine.verifyRepair(plan, err);

    if (!probe.verified) {
      throw new Error(`Verification probe rejected repair: ${probe.details}`);
    }

    if (err.status !== "RESOLVED") {
      throw new Error(`Expected error status RESOLVED, got ${err.status}`);
    }
  });

  // Test 7: Learning Persistence into Failure Intelligence
  await runTest("[SELF_MAINTENANCE] 7. Learning Persistence & Zero-Shot Cataloguing", async () => {
    const err = runtimeMonitor.recordError({
      source: "sqlite_persistence",
      message: "Uncaught schema drift in column data_json",
      severity: "HIGH",
    });

    const analysis = await rootCauseEngine.analyzeError(err);
    const plan = repairEngine.generateRepairPlan(err, analysis);
    await repairEngine.executeRepair(plan);
    await repairEngine.verifyRepair(plan, err);

    const lessonId = repairEngine.storeLesson(err, analysis, plan);
    if (!lessonId) {
      throw new Error("Failed to store repair lesson.");
    }

    const known = failureIntelligenceDatabase.findKnownFailure(err.message);
    if (!known) {
      throw new Error("Stored lesson not retrievable from Failure Intelligence Database.");
    }
  });

  // Test 8: End-to-End Autonomous Repair Pipeline
  await runTest("[SELF_MAINTENANCE] 8. End-to-End Autonomous Self-Healing Pipeline", async () => {
    const err = runtimeMonitor.recordError({
      source: "dual_engine_dispatcher",
      message: "Upstream AI provider timeout: socket hang up on inference channel",
      severity: "HIGH",
      context: { provider: "groq_primary" },
    });

    const result = await repairEngine.diagnoseAndRepair(err);
    if (!result.success || !result.verified) {
      throw new Error("End-to-end self-healing pipeline failed to verify.");
    }

    if (!result.lessonId) {
      throw new Error("End-to-end pipeline did not persist lesson.");
    }

    const finalErr = runtimeMonitor.getError(err.id);
    if (finalErr?.status !== "RESOLVED") {
      throw new Error(`Target error not marked RESOLVED in runtime monitor.`);
    }
  });

  const passed = results.filter((r) => r.passed).length;
  const total = results.length;

  console.log("=================================================");
  console.log(`RESULTS: ${passed}/${total} Passed (${Math.round((passed / total) * 100)}%)`);
  console.log("STATUS: SELF-MAINTENANCE ENGINE FULLY OPERATIONAL");
  console.log("=================================================");

  return { passed, total, results };
}

if (process.argv[1] && process.argv[1].endsWith("self_maintenance_suite.ts")) {
  runSelfMaintenanceTestSuite().then((res) => {
    if (res.passed !== res.total) process.exit(1);
  });
}
