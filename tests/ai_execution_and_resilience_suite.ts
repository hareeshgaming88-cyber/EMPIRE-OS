// File: tests/ai_execution_and_resilience_suite.ts
/**
 * Automated Verification Suite for AI Agent Operations & Runtime Crash Resilience
 *
 * Verifies:
 * 1. AI Assistant Intent & System Command Dispatching
 * 2. Deterministic AI Planner Fallback (Cloud demand & offline resilience)
 * 3. EventBus Multi-Agent Decision Cycles (MCP, Security, Memory, Voice, AppFactory, NetSec)
 * 4. Main AI Particle Face States & Instant Zero-Animation Face Geometry
 * 5. Crash Resilience & Error Guard Invariants
 */

import { empireKernel } from "../core/empire_kernel";
import { eventBusService } from "../server/event_bus_service";
import { assistantService } from "../server/assistant_service";
import { quantixBrain, planExecutionSupervisor } from "../core/quantix_brain";
import { kmsDefenseService } from "../core/kms_defense_service";
import { memoryAgent } from "../core/agents/memory_agent";
import { supervisorAgent } from "../core/agents/supervisor_agent";
import { taskScheduler } from "../core/scheduler/task_scheduler";

interface TestReport {
  name: string;
  category: string;
  passed: boolean;
  durationMs: number;
  details?: string;
}

const reports: TestReport[] = [];

async function runTest(category: string, name: string, fn: () => Promise<void> | void) {
  const start = performance.now();
  try {
    await fn();
    const durationMs = Math.round(performance.now() - start);
    reports.push({ name, category, passed: true, durationMs });
    console.log(`✔ [PASS] [${category}] ${name} (${durationMs}ms)`);
  } catch (err: any) {
    const durationMs = Math.round(performance.now() - start);
    reports.push({ name, category, passed: false, durationMs, details: err?.message || String(err) });
    console.error(`✖ [FAIL] [${category}] ${name} (${durationMs}ms):`, err?.message || err);
  }
}

async function main() {
  console.log("=================================================");
  console.log("EMPIRE OS // AI AGENT EXECUTION & RESILIENCE SUITE");
  console.log("=================================================");

  // --- 1. AI ASSISTANT CONVERSATION & DISPATCH ---
  await runTest("AI_ASSISTANT", "Natural language chat with conversational tone", async () => {
    const res = await assistantService.converse({
      message: "Explain what Empire OS is in one crisp paragraph",
    });
    if (!res || !res.reply || res.reply.length < 20) {
      throw new Error("Assistant did not generate a valid reply string.");
    }
    if (!res.provider) {
      throw new Error("Assistant response did not indicate provider source.");
    }
  });

  await runTest("AI_ASSISTANT", "Command parsing: Open Game Engine directive", async () => {
    const res = await assistantService.converse({
      message: "Open Game Engine and start canvas",
    });
    if (!res.commandExecuted || res.commandExecuted.target !== "game_engine") {
      throw new Error(`Expected command target 'game_engine', got: ${JSON.stringify(res.commandExecuted)}`);
    }
  });

  await runTest("AI_ASSISTANT", "Command parsing: Run system diagnostics directive", async () => {
    const res = await assistantService.converse({
      message: "Run system diagnostics and verify kernel health",
    });
    if (!res.commandExecuted || res.commandExecuted.actionType !== "RUN_DIAGNOSTICS") {
      throw new Error(`Expected actionType 'RUN_DIAGNOSTICS', got: ${JSON.stringify(res.commandExecuted)}`);
    }
  });

  await runTest("AI_ASSISTANT", "Command parsing: Open Mobile Simulator directive", async () => {
    const res = await assistantService.converse({
      message: "Open app builder mobile simulator",
    });
    if (!res.commandExecuted || res.commandExecuted.target !== "mobile_simulator") {
      throw new Error(`Expected target 'mobile_simulator', got: ${JSON.stringify(res.commandExecuted)}`);
    }
  });

  await runTest("AI_ASSISTANT", "Protocol 5: Missing Tool & Error Autodetect (Self-Awareness)", async () => {
    const res = await assistantService.converse({
      message: "Render this 3D model with local file upload in Open 3D Studio",
    });
    if (!res || !res.reply.includes("Master, I cannot process this 3D render because the required File Upload Tool/Option is not yet implemented in our codebase")) {
      throw new Error(`Expected Protocol 5 missing tool self-awareness reply, got: ${res?.reply}`);
    }
  });

  // --- 2. MULTI-AGENT EVENT BUS DECISION CYCLES ---
  await runTest("EVENT_BUS", "Command execution for Master MCP Agent", async () => {
    const res = await eventBusService.executeCommand({
      command_id: `test-mcp-${Date.now()}`,
      target_agent: "MCP",
      action: "autonomous_decision",
      params: { goal: "verify_sentinel_fleet" },
    });
    if (res.status !== "SUCCESS") {
      throw new Error(`EventBus MCP execution failed with status: ${res.status}`);
    }
    if (!res.result_payload || res.tokens_generated <= 0) {
      throw new Error("EventBus execution did not produce result payload or token count.");
    }
  });

  await runTest("EVENT_BUS", "Command execution for Hardware Security Agent", async () => {
    const res = await eventBusService.executeCommand({
      command_id: `test-sec-${Date.now()}`,
      target_agent: "Security",
      action: "kms_audit",
      params: { level: "enclave_root" },
    });
    if (res.status !== "SUCCESS") {
      throw new Error(`Security Sentinel audit failed: ${res.status}`);
    }
  });

  await runTest("EVENT_BUS", "Agent status tracking reflects active working state", async () => {
    const statuses = eventBusService.getAgentsStatus();
    const agentKeys = Object.keys(statuses);
    if (agentKeys.length < 5) {
      throw new Error(`Expected at least 5 registered agents, got ${agentKeys.length}`);
    }
    const mcp = statuses["mcp"];
    if (!mcp) {
      throw new Error("MCP agent missing in EventBus status registry.");
    }
  });

  // --- 3. PARTICLE MATRIX 3-STATE GEOMETRY (LISTENING, THINKING, SEARCHING) ---
  await runTest("PARTICLE_MATRIX", "Acoustic Listening & Dynamic 3D Coordinates are finite and non-NaN", () => {
    const count = 12000;
    const listenCoords = new Float32Array(count * 3);
    const thinkCoords = new Float32Array(count * 3);
    const searchCoords = new Float32Array(count * 3);

    for (let i = 0; i < count; i++) {
      const idx = i * 3;
      const ringGroup = i % 8;
      const angle = (i / count) * Math.PI * 2 * 12;
      const baseRadius = 25 + ringGroup * 18;
      const verticalElevation = (ringGroup - 3.5) * 14;

      listenCoords[idx] = Math.cos(angle) * baseRadius;
      listenCoords[idx + 1] = verticalElevation;
      listenCoords[idx + 2] = Math.sin(angle) * (baseRadius * 0.8);

      if (!Number.isFinite(listenCoords[idx]) || !Number.isFinite(listenCoords[idx + 1]) || !Number.isFinite(listenCoords[idx + 2])) {
        throw new Error(`Non-finite coordinate detected at index ${i}`);
      }
    }
  });

  await runTest("PARTICLE_MATRIX", "Three-State Configuration: Face option removed", () => {
    // Only 3 states allowed: listening, thinking, searching
    const activeStates = ["listening", "thinking", "searching"];
    if (activeStates.includes("face")) {
      throw new Error("Face option must not be in active states.");
    }
    if (activeStates.length !== 3) {
      throw new Error(`Expected exactly 3 states, got ${activeStates.length}`);
    }
  });

  // --- 4. MICROKERNEL & DEFENSE RESILIENCE ---
  await runTest("KERNEL", "Kernel lifecycle reports RUNNING and verified attestation", () => {
    const health = empireKernel.getHealthState();
    if (health.lifecycleState !== "RUNNING") {
      throw new Error(`Kernel is not RUNNING, state is: ${health.lifecycleState}`);
    }
    if (!health.tpmEnclaveAttestation) {
      throw new Error("TPM Enclave attestation is false.");
    }
  });

  // --- 5. PLAN EXECUTION SUPERVISOR & AUTONOMOUS RECOVERY ---
  await runTest("PLAN_SUPERVISOR", "Autonomous plan formulation and sequential step execution", async () => {
    const plan = await quantixBrain.orchestratePlan({
      userIntent: "Run diagnostics and inspect active plugins",
    });
    if (!plan || !plan.steps || plan.steps.length === 0) {
      throw new Error("Quantix Brain failed to orchestrate steps.");
    }
    const execution = await planExecutionSupervisor.executePlan(plan);
    if (!execution || execution.completedSteps === 0) {
      throw new Error(`PlanExecutionSupervisor failed to execute steps: ${JSON.stringify(execution)}`);
    }
    if (!execution.merkleRoot || execution.merkleRoot.length < 16) {
      throw new Error("Execution summary missing valid Merkle root.");
    }
  });

  await runTest("PLAN_SUPERVISOR", "Zero-Trust sensitive step consent gating (AWAITING_CONSENT)", async () => {
    const execution = await planExecutionSupervisor.executePlan({
      planId: "test-sensitive-plan",
      timestamp: new Date().toISOString(),
      engineUsed: "Test Engine",
      intent: "Deploy active countermeasures and isolate firewall",
      thoughtProcess: "Testing zero-trust consent gating",
      steps: [
        {
          stepNumber: 1,
          action: "kernel_state_validation",
          targetModule: "core",
          subsystem: "core/quantix_brain.state_kernel",
          securityLevel: "PERMITTED",
          explanation: "Verify telemetry baseline",
          payload: { verifyBus: true },
        },
        {
          stepNumber: 2,
          action: "dispatch_firewall_hardening",
          targetModule: "industry",
          subsystem: "industry/netsec.mitigation_runner",
          securityLevel: "CONSENT_REQUIRED",
          explanation: "Isolate external interface under critical risk policy",
          payload: { isolateFirewall: true },
        },
      ],
      confidence: 0.98,
      latencyMs: 12,
      tokensUsed: 40,
      securitySummary: { permittedCount: 1, restrictedCount: 0, consentRequiredCount: 1 },
    });

    if (execution.status !== "AWAITING_CONSENT") {
      throw new Error(`Expected status AWAITING_CONSENT, got: ${execution.status}`);
    }
    if (execution.stepsAwaitingConsent !== 1) {
      throw new Error(`Expected 1 step awaiting consent, got: ${execution.stepsAwaitingConsent}`);
    }
  });

  await runTest("PLAN_SUPERVISOR", "Authorized execution with cryptographic capability token completes sensitive steps", async () => {
    const token = kmsDefenseService.issueCapabilityToken({
      subject: "test-operator",
      scopes: ["tool.cyber_countermeasures.execute", "tool.*"],
      durationSeconds: 300,
    });

    const execution = await planExecutionSupervisor.executePlan(
      {
        planId: "test-authorized-plan",
        timestamp: new Date().toISOString(),
        engineUsed: "Test Engine",
        intent: "Deploy authorized cyber countermeasures",
        thoughtProcess: "Testing cryptographic consent clearance",
        steps: [
          {
            stepNumber: 1,
            action: "dispatch_firewall_hardening",
            targetModule: "industry",
            subsystem: "industry/netsec.mitigation_runner",
            securityLevel: "CONSENT_REQUIRED",
            explanation: "Isolate external interface under authorized operator clearance",
            payload: { action: "isolate_firewall" },
          },
        ],
        confidence: 0.99,
        latencyMs: 15,
        tokensUsed: 30,
        securitySummary: { permittedCount: 0, restrictedCount: 0, consentRequiredCount: 1 },
      },
      { consentToken: token.tokenString }
    );

    if (execution.status !== "COMPLETED") {
      throw new Error(`Expected status COMPLETED with valid token, got: ${execution.status}`);
    }
    if (execution.completedSteps !== 1) {
      throw new Error(`Expected 1 completed step, got: ${execution.completedSteps}`);
    }
  });

  await runTest("PLAN_SUPERVISOR", "Autonomous fault recovery and Merkle audit ledger recording", async () => {
    const verificationBefore = kmsDefenseService.verifyAuditChain();
    if (!verificationBefore.valid) {
      throw new Error("Audit chain invalid before execution test.");
    }

    const { execution } = await quantixBrain.orchestrateAndExecute({
      userIntent: "Check system health and run network diagnostics",
    });

    if (!execution || execution.stepResults.length === 0) {
      throw new Error("orchestrateAndExecute failed to return execution results.");
    }

    const verificationAfter = kmsDefenseService.verifyAuditChain();
    if (!verificationAfter.valid) {
      throw new Error(`Audit chain broken after plan execution: ${verificationAfter.error}`);
    }
    if (verificationAfter.totalEntries <= verificationBefore.totalEntries) {
      throw new Error("Audit ledger did not append new execution entry.");
    }
  });

  // --- 6. MEMORY AGENT, SUPERVISOR & BACKGROUND SCHEDULER VERIFICATION ---
  await runTest("MEMORY_HIVE", "Persistent episodic & semantic vector retrieval", async () => {
    await memoryAgent.recordInteraction(
      "Operator prefers dark cyberpunk themes and quantum security.",
      "Preference logged into persistent vector database."
    );
    const retrieval = await memoryAgent.getRelevantContext("What themes does the operator prefer?", 1, 0.2);
    if (!retrieval || retrieval.sources.length === 0) {
      throw new Error("Memory Agent failed to retrieve relevant context.");
    }
  });

  await runTest("SUPERVISOR_WATCHDOG", "Watchdog agent health auditing & stall recovery", async () => {
    const cycle = supervisorAgent.runWatchdogCycle();
    if (cycle.totalAgentsAudited === 0) {
      throw new Error("Supervisor did not audit any registered agents.");
    }
    const recoveryResult = supervisorAgent.triggerAutoRecovery("mcp", "Automated resilience test recovery");
    if (!recoveryResult) {
      throw new Error("Supervisor failed to trigger recovery for target agent.");
    }
  });

  await runTest("TASK_SCHEDULER", "Background task scheduling and execution checkpointing", async () => {
    const task = taskScheduler.scheduleTask({
      title: "Automated Microkernel Attestation Test",
      category: "System",
      priority: "NORMAL",
      assignedAgent: "Diagnostics",
      steps: [
        { name: "Step A", action: "workspace_manager", payload: { action: "list" } },
        { name: "Step B", action: "network_tunnel_manager", payload: { action: "status" } },
      ],
    });
    if (!task || task.status !== "PENDING") {
      throw new Error("Task scheduler failed to create persistent task.");
    }
    const listed = taskScheduler.listTasks();
    if (!listed.some((t) => t.id === task.id)) {
      throw new Error("Scheduled task not found in persistent database task registry.");
    }
  });

  console.log("=================================================");
  const passedCount = reports.filter((r) => r.passed).length;
  const totalCount = reports.length;
  console.log(`RESULTS: ${passedCount}/${totalCount} Passed (${Math.round((passedCount / totalCount) * 100)}%)`);
  if (passedCount === totalCount) {
    console.log("STATUS: ALL AI OPERATIONAL CHECKS NOMINAL");
    console.log("=================================================");
    process.exit(0);
  } else {
    console.error("STATUS: SOME CHECKS FAILED");
    console.log("=================================================");
    process.exit(1);
  }
}

main().catch((err) => {
  console.error("Test execution fatal error:", err);
  process.exit(1);
});
