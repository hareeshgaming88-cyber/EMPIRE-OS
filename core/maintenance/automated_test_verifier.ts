// File: core/maintenance/automated_test_verifier.ts
/**
 * Empire OS // Autonomous Software Maintenance Engine: Automated Test Verification
 *
 * Executes live verification checks against the patched repository:
 *  1. TypeScript compiler check (`tsc --noEmit`)
 *  2. Target issue re-scan to prove the exact defect is eliminated
 *  3. Impacted test suites execution (`tsx tests/<suite>.ts`)
 */

import { spawnSync } from "child_process";
import fs from "fs";
import path from "path";
import { issueDetectionEngine } from "./issue_detection_engine";
import { eventBusService, LogLevel } from "../../server/event_bus_service";
import {
  ChangeImpactReport,
  CodePatch,
  DetectedIssue,
  TestVerificationReport,
  VerificationCheckResult,
} from "./types";

export class AutomatedTestVerifier {
  private static instance: AutomatedTestVerifier;

  private constructor() {}

  public static getInstance(): AutomatedTestVerifier {
    if (!AutomatedTestVerifier.instance) {
      AutomatedTestVerifier.instance = new AutomatedTestVerifier();
    }
    return AutomatedTestVerifier.instance;
  }

  /**
   * Run all verification checks after a patch has been applied
   */
  public async verifyPatch(
    issue: DetectedIssue,
    patch: CodePatch,
    impact: ChangeImpactReport
  ): Promise<TestVerificationReport> {
    const startAll = Date.now();
    const projectRoot = process.cwd();
    const checks: VerificationCheckResult[] = [];

    // 1. Live TypeScript Compiler Verification (`tsc --noEmit`)
    const tscBin = path.join(projectRoot, "node_modules", ".bin", "tsc");
    if (fs.existsSync(tscBin)) {
      const t0 = Date.now();
      const res = spawnSync(tscBin, ["--noEmit"], {
        cwd: projectRoot,
        encoding: "utf8",
        timeout: 30000,
      });
      const out = `${res.stdout || ""}\n${res.stderr || ""}`.trim();
      checks.push({
        name: "TypeScript Static Typecheck (tsc --noEmit)",
        command: "tsc --noEmit",
        exitCode: res.status ?? 1,
        passed: res.status === 0,
        durationMs: Date.now() - t0,
        outputExcerpt: out ? out.slice(0, 400) : "0 errors",
      });
    }

    // 2. Live Issue Re-scan Verification on Patched File
    const tRescan = Date.now();
    const remainingIssues = await issueDetectionEngine.detectIssues(patch.filePath);
    const stillExists = remainingIssues.some((i) => i.id === issue.id);
    checks.push({
      name: `Targeted Defect Elimination Check (${patch.filePath})`,
      command: `issueDetectionEngine.detectIssues("${patch.filePath}")`,
      exitCode: stillExists ? 1 : 0,
      passed: !stillExists,
      durationMs: Date.now() - tRescan,
      outputExcerpt: stillExists
        ? `Issue ${issue.id} still detected`
        : `Issue ${issue.id} resolved (0 matching defects on ${patch.filePath})`,
    });

    // 3. Execute Impacted Test Suites (via tsx)
    const tsxBin = path.join(projectRoot, "node_modules", ".bin", "tsx");
    const suitesToRun = [...impact.impactedTestSuites];

    // Ensure at least self_maintenance_suite or repo_intelligence_suite runs as regression baseline
    if (suitesToRun.length === 0 && fs.existsSync(path.join(projectRoot, "tests/self_maintenance_suite.ts"))) {
      suitesToRun.push("tests/self_maintenance_suite.ts");
    }

    for (const suitePath of suitesToRun.slice(0, 2)) {
      if (!fs.existsSync(path.join(projectRoot, suitePath)) || !fs.existsSync(tsxBin)) continue;
      // Avoid recursive self-execution if suite is maintenance_engine_suite itself
      if (suitePath.includes("maintenance_engine_suite")) continue;

      const t0 = Date.now();
      const res = spawnSync(tsxBin, [suitePath], {
        cwd: projectRoot,
        encoding: "utf8",
        timeout: 30000,
      });
      const out = `${res.stdout || ""}\n${res.stderr || ""}`.trim();
      const lines = out.split(/\r?\n/);
      const tail = lines.slice(-6).join(" | ");
      checks.push({
        name: `Regression Suite: ${path.basename(suitePath)}`,
        command: `tsx ${suitePath}`,
        exitCode: res.status ?? 1,
        passed: res.status === 0,
        durationMs: Date.now() - t0,
        outputExcerpt: tail.slice(0, 400),
      });
    }

    const passedChecks = checks.filter((c) => c.passed).length;
    const failedChecks = checks.length - passedChecks;
    const allPassed = failedChecks === 0 && !stillExists;

    eventBusService.emitLog({
      level: allPassed ? LogLevel.INFO : LogLevel.ERROR,
      message: `[TEST_VERIFIER] Verification ${allPassed ? "PASSED" : "FAILED"} (${passedChecks}/${checks.length} checks) in ${Date.now() - startAll}ms`,
      source_agent: "AUTOMATED_TEST_VERIFIER",
    });

    return {
      patchId: patch.patchId,
      passed: allPassed,
      totalChecks: checks.length,
      passedChecks,
      failedChecks,
      issueResolvedOnRescan: !stillExists,
      durationMs: Date.now() - startAll,
      checks,
      verifiedAt: Date.now(),
    };
  }
}

export const automatedTestVerifier = AutomatedTestVerifier.getInstance();
