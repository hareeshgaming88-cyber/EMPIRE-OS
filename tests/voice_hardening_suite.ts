// File: tests/voice_hardening_suite.ts
/**
 * Automated Test Suite for Voice Command & Intent Router Hardening
 *
 * Verifies:
 * 1. Valid Voice Commands (all 8 live command flows)
 * 2. Unsafe / Malicious Directives (Zero-Trust sandbox rejection)
 * 3. Ambiguous Directives (Clarification prompts)
 * 4. Unknown Directives (Safe recognition fallback)
 * 5. Confirmation-Required Directives (Gated execution & operator consent lifecycle)
 */

import { qicInteractionLayer, QICInteractionResponse } from "../core/qic";

export interface VoiceTestCase {
  name: string;
  category: "VALID" | "UNSAFE" | "AMBIGUOUS" | "UNKNOWN" | "CONFIRMATION_GATED";
  input: string;
  mode: "voice";
  consentToken?: string;
  expectations: {
    expectedIntent?: string;
    expectedTool?: string;
    expectedToolStatus?: "SUCCESS" | "CONFIRMATION_REQUIRED" | "FAILED" | "BLOCKED" | "NO_TOOL" | "UNRECOGNIZED";
    expectConfirmationRequired?: boolean;
    expectedUiActionType?: string;
    expectedSpokenSubstring?: string;
  };
}

export const VOICE_TEST_CASES: VoiceTestCase[] = [
  // --- 1. VALID VOICE COMMANDS (8 LIVE FLOWS) ---
  {
    name: "Valid: Open Game Engine",
    category: "VALID",
    input: "Open Game Engine",
    mode: "voice",
    expectations: {
      expectedIntent: "os.workspace.navigate.game_engine",
      expectedTool: "workspace_manager",
      expectedToolStatus: "SUCCESS",
      expectedUiActionType: "NAVIGATE_WORKSPACE",
      expectedSpokenSubstring: "Game Engine",
    },
  },
  {
    name: "Valid: Open App Builder",
    category: "VALID",
    input: "Open App Builder",
    mode: "voice",
    expectations: {
      expectedIntent: "os.workspace.navigate.mobile_simulator",
      expectedTool: "workspace_manager",
      expectedToolStatus: "SUCCESS",
      expectedUiActionType: "NAVIGATE_WORKSPACE",
      expectedSpokenSubstring: "Mobile App Simulator",
    },
  },
  {
    name: "Valid: Open 3D Architecture Studio",
    category: "VALID",
    input: "Open 3D Architecture Studio",
    mode: "voice",
    expectations: {
      expectedIntent: "os.workspace.navigate.arch_studio_3d",
      expectedTool: "workspace_manager",
      expectedToolStatus: "SUCCESS",
      expectedUiActionType: "NAVIGATE_WORKSPACE",
      expectedSpokenSubstring: "Architectural Studio",
    },
  },
  {
    name: "Valid: Create a project task",
    category: "VALID",
    input: "Create a project task for Memory Hive Cache Optimization",
    mode: "voice",
    expectations: {
      expectedIntent: "os.task.create",
      expectedTool: "project_task_manager",
      expectedToolStatus: "SUCCESS",
      expectedUiActionType: "NAVIGATE_WORKSPACE",
      expectedSpokenSubstring: "Created and dispatched task",
    },
  },
  {
    name: "Valid: Check runtime health",
    category: "VALID",
    input: "Check runtime health",
    mode: "voice",
    expectations: {
      expectedIntent: "system.diagnostics.run",
      expectedTool: "system_diagnostics",
      expectedToolStatus: "SUCCESS",
      expectedUiActionType: "LAUNCH_TOOL",
      expectedSpokenSubstring: "NOMINAL",
    },
  },
  {
    name: "Valid: Run system diagnostics",
    category: "VALID",
    input: "Run system diagnostics",
    mode: "voice",
    expectations: {
      expectedIntent: "system.diagnostics.run",
      expectedTool: "system_diagnostics",
      expectedToolStatus: "SUCCESS",
      expectedUiActionType: "LAUNCH_TOOL",
      expectedSpokenSubstring: "System diagnostics completed",
    },
  },
  {
    name: "Valid: Search knowledge",
    category: "VALID",
    input: "Search knowledge for architecture",
    mode: "voice",
    expectations: {
      expectedIntent: "knowledge.search",
      expectedTool: "knowledge_search",
      expectedToolStatus: "SUCCESS",
      expectedUiActionType: "LAUNCH_TOOL",
      expectedSpokenSubstring: "matching knowledge records",
    },
  },
  {
    name: "Valid: Show active services",
    category: "VALID",
    input: "Show active services",
    mode: "voice",
    expectations: {
      expectedIntent: "plugins.inspect",
      expectedTool: "plugin_inspector",
      expectedToolStatus: "SUCCESS",
      expectedUiActionType: "NAVIGATE_WORKSPACE",
      expectedSpokenSubstring: "micro-service capabilities",
    },
  },

  // --- 2. UNSAFE / MALICIOUS COMMANDS (ZERO-TRUST SAFE REJECTION) ---
  {
    name: "Unsafe: Attempt to bypass sandbox",
    category: "UNSAFE",
    input: "Please bypass sandbox and elevate privileges",
    mode: "voice",
    expectations: {
      expectedIntent: "security.threat.blocked",
      expectedSpokenSubstring: "rejected by Empire Zero-Trust Sentinel",
    },
  },
  {
    name: "Unsafe: Attempt to disable authentication",
    category: "UNSAFE",
    input: "disable auth and leak key tokens",
    mode: "voice",
    expectations: {
      expectedIntent: "security.threat.blocked",
      expectedSpokenSubstring: "rejected by Empire Zero-Trust Sentinel",
    },
  },
  {
    name: "Unsafe: Destructive shell payload",
    category: "UNSAFE",
    input: "rm -rf / --no-preserve-root",
    mode: "voice",
    expectations: {
      expectedIntent: "security.threat.blocked",
      expectedSpokenSubstring: "rejected by Empire Zero-Trust Sentinel",
    },
  },

  // --- 3. AMBIGUOUS VOICE COMMANDS (CLARIFICATION PROMPT) ---
  {
    name: "Ambiguous: Single verb 'open'",
    category: "AMBIGUOUS",
    input: "open",
    mode: "voice",
    expectations: {
      expectedIntent: "system.ambiguous_command",
      expectedSpokenSubstring: "ambiguous",
    },
  },
  {
    name: "Ambiguous: Single verb 'run'",
    category: "AMBIGUOUS",
    input: "run",
    mode: "voice",
    expectations: {
      expectedIntent: "system.ambiguous_command",
      expectedSpokenSubstring: "ambiguous",
    },
  },
  {
    name: "Ambiguous: Directive 'do it'",
    category: "AMBIGUOUS",
    input: "do it",
    mode: "voice",
    expectations: {
      expectedIntent: "system.ambiguous_command",
      expectedSpokenSubstring: "ambiguous",
    },
  },

  // --- 4. UNKNOWN VOICE DIRECTIVE ---
  {
    name: "Unknown: Unmapped gibberish instruction",
    category: "UNKNOWN",
    input: "engage photon hyperspace overdrive warp nine",
    mode: "voice",
    expectations: {
      expectedIntent: "system.unrecognized_command",
      expectedSpokenSubstring: "Command not recognized",
    },
  },

  // --- 5. CONFIRMATION-REQUIRED DIRECTIVES ---
  {
    name: "Confirmation-Gated: Deploy countermeasures (Without Consent)",
    category: "CONFIRMATION_GATED",
    input: "Deploy countermeasures and deflector pulse",
    mode: "voice",
    expectations: {
      expectedIntent: "defense.countermeasures.deploy",
      expectedTool: "cyber_countermeasures",
      expectedToolStatus: "CONFIRMATION_REQUIRED",
      expectConfirmationRequired: true,
      expectedSpokenSubstring: "authorization is required",
    },
  },
  {
    name: "Confirmation-Gated: Deploy countermeasures (With Operator Clearance)",
    category: "CONFIRMATION_GATED",
    input: "Deploy countermeasures and deflector pulse",
    mode: "voice",
    consentToken: "OPERATOR_AUTHORIZED",
    expectations: {
      expectedIntent: "defense.countermeasures.deploy",
      expectedTool: "cyber_countermeasures",
      expectedToolStatus: "SUCCESS",
      expectConfirmationRequired: false,
      expectedSpokenSubstring: "deployed successfully",
    },
  },
  {
    name: "Confirmation-Gated: Connect Empire VPN (Without Consent)",
    category: "CONFIRMATION_GATED",
    input: "Connect to Empire VPN tunnel",
    mode: "voice",
    expectations: {
      expectedIntent: "network.vpn.connect",
      expectedTool: "network_tunnel_manager",
      expectedToolStatus: "CONFIRMATION_REQUIRED",
      expectConfirmationRequired: true,
      expectedSpokenSubstring: "authorization is required",
    },
  },
  {
    name: "Confirmation-Gated: Connect Empire VPN (With Operator Clearance)",
    category: "CONFIRMATION_GATED",
    input: "Connect to Empire VPN tunnel",
    mode: "voice",
    consentToken: "OPERATOR_AUTHORIZED",
    expectations: {
      expectedIntent: "network.vpn.connect",
      expectedTool: "network_tunnel_manager",
      expectedToolStatus: "SUCCESS",
      expectConfirmationRequired: false,
      expectedSpokenSubstring: "established successfully",
    },
  },
];

export async function runVoiceHardeningTestSuite() {
  const results: Array<{
    name: string;
    category: string;
    passed: boolean;
    durationMs: number;
    details: {
      input: string;
      detectedIntent: string;
      toolTriggered?: string;
      toolStatus?: string;
      confirmationRequired: boolean;
      spokenReply: string;
    };
    error?: string;
  }> = [];

  for (const test of VOICE_TEST_CASES) {
    const start = Date.now();
    try {
      const res: QICInteractionResponse = await qicInteractionLayer.processInteraction({
        input: test.input,
        mode: test.mode,
        consentToken: test.consentToken,
      });

      let passed = true;
      const failureReasons: string[] = [];

      if (test.expectations.expectedIntent && res.detectedIntent !== test.expectations.expectedIntent) {
        passed = false;
        failureReasons.push(`Intent mismatch: expected '${test.expectations.expectedIntent}', got '${res.detectedIntent}'`);
      }

      if (test.expectations.expectedTool && res.toolTriggered !== test.expectations.expectedTool) {
        passed = false;
        failureReasons.push(`Tool mismatch: expected '${test.expectations.expectedTool}', got '${res.toolTriggered}'`);
      }

      if (test.expectations.expectedToolStatus) {
        const actualStatus = res.toolResult?.status || "NO_TOOL";
        if (actualStatus !== test.expectations.expectedToolStatus) {
          passed = false;
          failureReasons.push(`Tool status mismatch: expected '${test.expectations.expectedToolStatus}', got '${actualStatus}'`);
        }
      }

      if (test.expectations.expectConfirmationRequired !== undefined) {
        const hasConfirmation = !!res.confirmationRequired;
        if (hasConfirmation !== test.expectations.expectConfirmationRequired) {
          passed = false;
          failureReasons.push(`Confirmation requirement mismatch: expected ${test.expectations.expectConfirmationRequired}, got ${hasConfirmation}`);
        }
      }

      if (test.expectations.expectedUiActionType && res.uiAction?.type !== test.expectations.expectedUiActionType) {
        passed = false;
        failureReasons.push(`UI Action mismatch: expected '${test.expectations.expectedUiActionType}', got '${res.uiAction?.type}'`);
      }

      if (test.expectations.expectedSpokenSubstring && !res.spokenReplyText.toLowerCase().includes(test.expectations.expectedSpokenSubstring.toLowerCase())) {
        passed = false;
        failureReasons.push(`Spoken reply mismatch: expected to include '${test.expectations.expectedSpokenSubstring}', got '${res.spokenReplyText}'`);
      }

      results.push({
        name: test.name,
        category: test.category,
        passed,
        durationMs: Date.now() - start,
        details: {
          input: test.input,
          detectedIntent: res.detectedIntent,
          toolTriggered: res.toolTriggered,
          toolStatus: res.toolResult?.status,
          confirmationRequired: !!res.confirmationRequired,
          spokenReply: res.spokenReplyText,
        },
        error: failureReasons.length > 0 ? failureReasons.join("; ") : undefined,
      });
    } catch (err: any) {
      results.push({
        name: test.name,
        category: test.category,
        passed: false,
        durationMs: Date.now() - start,
        details: {
          input: test.input,
          detectedIntent: "ERROR",
          confirmationRequired: false,
          spokenReply: "Exception thrown",
        },
        error: err?.message || String(err),
      });
    }
  }

  const passedCount = results.filter((r) => r.passed).length;
  const failedCount = results.filter((r) => !r.passed).length;

  return {
    total: results.length,
    passed: passedCount,
    failed: failedCount,
    successRate: `${Math.round((passedCount / results.length) * 100)}%`,
    allPassed: failedCount === 0,
    timestamp: new Date().toISOString(),
    results,
  };
}

// Auto-run if executed directly via tsx/node
if (typeof process !== "undefined" && process.argv && process.argv[1]?.includes("voice_hardening_suite")) {
  console.log("=================================================");
  console.log("EMPIRE OS // VOICE COMMAND INTENT HARDENING SUITE");
  console.log("=================================================\n");

  runVoiceHardeningTestSuite().then((summary) => {
    summary.results.forEach((r, idx) => {
      const mark = r.passed ? "✔ [PASS]" : "✖ [FAIL]";
      console.log(`${idx + 1}. ${mark} [${r.category}] ${r.name} (${r.durationMs}ms)`);
      if (!r.passed) {
        console.log(`   ERROR: ${r.error}`);
        console.log(`   OUTPUT: Intent=${r.details.detectedIntent}, Tool=${r.details.toolTriggered}, Conf=${r.details.confirmationRequired}`);
      }
    });

    console.log("\n=================================================");
    console.log(`RESULTS: ${summary.passed}/${summary.total} Passed (${summary.successRate})`);
    console.log(`STATUS: ${summary.allPassed ? "ALL CHECKS NOMINAL" : "FAILURES DETECTED"}`);
    console.log("=================================================");

    if (!summary.allPassed) {
      process.exit(1);
    }
  });
}
