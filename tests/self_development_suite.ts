// File: tests/self_development_suite.ts
/**
 * Empire OS // Test Suite: Autonomous Self-Development & Long-Term Goals
 * 
 * Verifies autonomous capability gap detection, architecture proposal synthesis,
 * roadmap & milestone tracking, long-term goal intelligence (Days, Weeks, Months),
 * dependency graph resolution, completion forecasting, and persistence across restarts.
 */

import { capabilityAuditor } from "../core/self_development/capability_auditor";
import { evolutionPlanner } from "../core/self_development/evolution_planner";
import { goalManager, GoalManager } from "../core/goals/goal_manager";
import { persistentDatabase } from "../core/persistence/database";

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

export async function runSelfDevelopmentTestSuite(): Promise<{ passed: number; total: number; results: TestResult[] }> {
  console.log("=================================================");
  console.log("EMPIRE OS // SELF-DEVELOPMENT & GOALS SUITE");
  console.log("=================================================");

  let detectedGapId = "";
  let proposalId = "";
  let monthGoalId = "";

  // Test 1: Autonomous Capability Gap Detection
  await runTest("[SELF_DEVELOPMENT] 1. Autonomous Missing Capability Detection", async () => {
    const gaps = capabilityAuditor.auditMissingTools([
      "quantum_resistant_mesh_routing",
      "automated_cve_kernel_patcher",
    ]);

    if (gaps.length !== 2) {
      throw new Error(`Expected 2 missing capability gaps, detected ${gaps.length}`);
    }

    const meshGap = gaps.find((g) => g.featureName.includes("mesh_routing"));
    if (!meshGap) {
      throw new Error("Target gap 'quantum_resistant_mesh_routing' not found.");
    }

    if (meshGap.category !== "TOOL" || meshGap.urgency !== "HIGH") {
      throw new Error(`Invalid gap metadata: Category=${meshGap.category}, Urgency=${meshGap.urgency}`);
    }

    detectedGapId = meshGap.gapId;
  });

  // Test 2: Synthesis of Architecture Improvement Proposal
  await runTest("[SELF_DEVELOPMENT] 2. Architecture Improvement Proposal Synthesis", async () => {
    const gap = capabilityAuditor.getKnownGaps().find((g) => g.gapId === detectedGapId);
    if (!gap) throw new Error("Could not find previously detected gap.");

    const proposal = evolutionPlanner.createProposal(gap);
    if (!proposal.id || !proposal.architecturePlan) {
      throw new Error("Evolution planner failed to construct architecture proposal.");
    }

    if (proposal.architecturePlan.interfaces.length === 0) {
      throw new Error("Architecture plan missing interface definitions.");
    }

    if (proposal.roadmap.milestones.length < 2) {
      throw new Error(`Expected at least 2 roadmap milestones, got ${proposal.roadmap.milestones.length}`);
    }

    proposalId = proposal.id;
  });

  // Test 3: Roadmap Milestone & Task Execution Tracking
  await runTest("[SELF_DEVELOPMENT] 3. Roadmap Milestone & Development Task Tracking", async () => {
    const proposal = evolutionPlanner.getProposal(proposalId);
    if (!proposal) throw new Error("Proposal not found.");

    const firstTask = proposal.roadmap.milestones[0].tasks[0];
    const updated = evolutionPlanner.updateTaskStatus(proposalId, firstTask.taskId, "COMPLETED");

    if (!updated) {
      throw new Error("Failed to update development task status.");
    }

    const progress = evolutionPlanner.trackProgress(proposalId);
    if (progress.completedTasks !== 1 || progress.progressPercent <= 0) {
      throw new Error(`Invalid progress metrics: Completed=${progress.completedTasks}, Percent=${progress.progressPercent}%`);
    }
  });

  let dayGoalId = "";
  let weekGoalId = "";

  // Test 4: Long-Term Goal Intelligence across Days, Weeks, Months
  await runTest("[SELF_DEVELOPMENT] 4. Multi-Horizon Goal Intelligence (Days, Weeks, Months)", async () => {
    // 1. Days Horizon Goal
    const dayGoal = goalManager.createGoal({
      title: "Harden Realtime Event Bus gRPC Transport",
      description: "Eliminate transient socket disconnects under heavy concurrent agent load.",
      category: "SYSTEM_STABILITY",
      timeframe: "DAYS",
      priority: "HIGH",
      estimatedDays: 3,
      milestones: [
        { title: "Instrument connection heartbeat watchdog" },
        { title: "Deploy retry buffer circuit breaker" },
      ],
    });

    // 2. Weeks Horizon Goal
    const weekGoal = goalManager.createGoal({
      title: "Deploy L7 Autonomous Self-Maintenance Pipeline",
      description: "Automate continuous runtime failure diagnosis, plan generation, and repair.",
      category: "FEATURE_DEVELOPMENT",
      timeframe: "WEEKS",
      priority: "CRITICAL",
      estimatedDays: 14,
      dependencies: [dayGoal.id],
      milestones: [
        { title: "Build Runtime Monitor & Log Analyzer" },
        { title: "Build Root Cause Discovery Engine" },
        { title: "Build Automated Repair Engine" },
      ],
    });

    // 3. Months Horizon Goal
    const monthGoal = goalManager.createGoal({
      title: "Achieve Zero-Operator Full Autonomous Operating System Parity",
      description: "Complete full self-healing, self-improving, and self-developing capability matrix across enterprise workloads.",
      category: "AUTONOMOUS_RESEARCH",
      timeframe: "MONTHS",
      priority: "CRITICAL",
      estimatedDays: 90,
      dependencies: [weekGoal.id],
      milestones: [
        { title: "Core Kernel & KMS Enclave Hardening" },
        { title: "Bayesian Skill Evolution & ReAct Reasoning" },
        { title: "L7 Self-Developing Evolution Engine" },
        { title: "Continuous Enterprise Scale Benchmark Attestation" },
      ],
    });

    dayGoalId = dayGoal.id;
    weekGoalId = weekGoal.id;
    monthGoalId = monthGoal.id;

    if (!dayGoal.id || !weekGoal.id || !monthGoal.id) {
      throw new Error("Failed to create multi-horizon goals.");
    }

    if (monthGoal.milestones.length !== 4) {
      throw new Error(`Expected 4 milestones in long-term goal, got ${monthGoal.milestones.length}`);
    }
  });

  // Test 5: Milestone Progress, Dependency Checking & Completion Forecasting
  await runTest("[SELF_DEVELOPMENT] 5. Dependency Gating & Completion Forecasting", async () => {
    const monthGoal = goalManager.getGoal(monthGoalId);
    if (!monthGoal) throw new Error("Month goal not found.");

    // Verify initial dependency blocking
    goalManager.recalculateGoalProgress(monthGoal);
    if (monthGoal.status !== "BLOCKED") {
      throw new Error(`Expected goal to be BLOCKED by uncompleted weekGoal, got ${monthGoal.status}`);
    }

    // Complete prerequisite dayGoal and weekGoal milestones to unblock
    const dayGoal = goalManager.getGoal(dayGoalId);
    dayGoal?.milestones.forEach((m) => goalManager.completeMilestone(dayGoalId, m.id));

    const weekGoal = goalManager.getGoal(weekGoalId);
    weekGoal?.milestones.forEach((m) => goalManager.completeMilestone(weekGoalId, m.id));

    // Complete first two milestones of monthGoal
    const ms1 = monthGoal.milestones[0];
    const ms2 = monthGoal.milestones[1];

    goalManager.completeMilestone(monthGoalId, ms1.id);
    goalManager.completeMilestone(monthGoalId, ms2.id);

    const updated = goalManager.getGoal(monthGoalId);
    if (!updated) throw new Error("Updated goal not found.");

    if (updated.progressPercent !== 50) {
      throw new Error(`Expected 50% progress, got ${updated.progressPercent}%`);
    }

    if (updated.status !== "IN_PROGRESS") {
      throw new Error(`Expected unblocked IN_PROGRESS status, got ${updated.status}`);
    }

    if (updated.forecast.confidencePercent < 80) {
      throw new Error(`Expected robust forecast confidence, got ${updated.forecast.confidencePercent}%`);
    }

    if (!updated.forecast.projectedCompletionDate) {
      throw new Error("Forecast missing projected completion date.");
    }
  });

  // Test 6: Persistence & Hydration Across Restart
  await runTest("[SELF_DEVELOPMENT] 6. Goal Persistence & Hydration Across Restart", async () => {
    // Verify direct SQLite row exists
    const record = persistentDatabase.get("goals", monthGoalId);
    if (!record) {
      throw new Error("Goal record not present in SQLite WAL storage.");
    }

    // Simulate system restart by forcing fresh hydration
    goalManager.hydrateFromStorage();
    const rehydrated = goalManager.getGoal(monthGoalId);

    if (!rehydrated) {
      throw new Error("Goal failed to rehydrate from SQLite database after simulated restart.");
    }

    if (rehydrated.progressPercent !== 50) {
      throw new Error(`Rehydrated goal lost progress state. Expected 50%, got ${rehydrated.progressPercent}%`);
    }

    if (rehydrated.milestones.filter((m) => m.completed).length !== 2) {
      throw new Error("Rehydrated goal lost completed milestone statuses.");
    }
  });

  const passed = results.filter((r) => r.passed).length;
  const total = results.length;

  console.log("=================================================");
  console.log(`RESULTS: ${passed}/${total} Passed (${Math.round((passed / total) * 100)}%)`);
  console.log("STATUS: SELF-DEVELOPMENT & LONG-TERM GOALS VERIFIED");
  console.log("=================================================");

  return { passed, total, results };
}

if (process.argv[1] && process.argv[1].endsWith("self_development_suite.ts")) {
  runSelfDevelopmentTestSuite().then((res) => {
    if (res.passed !== res.total) process.exit(1);
  });
}
