// File: core/maintenance/maintenance_engine.ts
/**
 * Empire OS // Autonomous Software Maintenance Engine: Master Orchestrator
 *
 * Implements the full autonomous closed-loop software maintenance lifecycle:
 *   Detect Problem -> Analyze Root Cause -> Analyze Change Impact ->
 *   Generate Patch -> Apply Safe Patch -> Run Automated Tests ->
 *   Validate -> Git Commit -> Deploy & Verify -> Monitor -> Rollback if Needed
 */

import crypto from "crypto";
import { runtimeMonitor } from "../self_maintenance/runtime_monitor";
import { eventBusService, LogLevel } from "../../server/event_bus_service";
import { issueDetectionEngine } from "./issue_detection_engine";
import { changeImpactAnalyzer } from "./change_impact_analyzer";
import { codeFixEngine } from "./code_fix_engine";
import { safePatchEngine } from "./safe_patch_engine";
import { automatedTestVerifier } from "./automated_test_verifier";
import { gitCommitIntelligence } from "./git_commit_intelligence";
import { patchAttestationSystem } from "./patch_attestation_system";
import { rollbackManager } from "./rollback_manager";
import {
  DetectedIssue,
  MaintenanceCycleOptions,
  MaintenanceLifecycleResult,
  PatchAttestation,
} from "./types";

export class AutonomousMaintenanceEngine {
  private static instance: AutonomousMaintenanceEngine;
  private history: MaintenanceLifecycleResult[] = [];

  private constructor() {}

  public static getInstance(): AutonomousMaintenanceEngine {
    if (!AutonomousMaintenanceEngine.instance) {
      AutonomousMaintenanceEngine.instance = new AutonomousMaintenanceEngine();
    }
    return AutonomousMaintenanceEngine.instance;
  }

  /**
   * Detect live issues across the repository
   */
  public async detectIssues(targetFile?: string): Promise<DetectedIssue[]> {
    return issueDetectionEngine.detectIssues(targetFile);
  }

  /**
   * Execute complete autonomous software maintenance pipeline on a live repository issue
   */
  public async runFullMaintenanceCycle(
    options: MaintenanceCycleOptions = {}
  ): Promise<MaintenanceLifecycleResult> {
    const startTime = Date.now();
    const cycleId = `maint-${Date.now()}-${crypto.randomBytes(3).toString("hex")}`;
    const autoCommit = options.autoCommit ?? false;
    const verifyDeployment = options.verifyDeployment ?? true;
    const testRollback = options.testRollback ?? false;

    const baselineRuntimeErrors = runtimeMonitor.getUnresolvedErrors().length;

    eventBusService.emitLog({
      level: LogLevel.INFO,
      message: `[MAINTENANCE_ENGINE] Starting autonomous maintenance cycle [${cycleId}]`,
      source_agent: "MAINTENANCE_ENGINE",
    });

    // 1. Ensure clean git baseline if committing
    if (autoCommit) {
      gitCommitIntelligence.ensureGitInitialized();
    }

    // 2. Detect Problem
    const allIssues = await issueDetectionEngine.detectIssues(options.preferredFile);
    const problem = options.issueId
      ? allIssues.find((i) => i.id === options.issueId) || allIssues[0]
      : allIssues.find((i) => i.autoFixable) || allIssues[0];

    if (!problem) {
      return {
        cycleId,
        status: "NO_ISSUES_FOUND",
        problem: null,
        rootCause: null,
        impactAnalysis: null,
        patch: null,
        applyResult: null,
        testResults: null,
        gitCommit: null,
        deploymentVerification: null,
        rollbackVerification: null,
        attestation: null,
        durationMs: Date.now() - startTime,
      };
    }

    // 3. Analyze Root Cause
    const rootCause = issueDetectionEngine.analyzeRootCause(problem);

    // 4. Analyze Change Impact
    const impactAnalysis = await changeImpactAnalyzer.analyzeImpact(problem.filePath);
    if (!impactAnalysis.safetyGatePassed) {
      return {
        cycleId,
        status: "ABORTED",
        problem,
        rootCause,
        impactAnalysis,
        patch: null,
        applyResult: null,
        testResults: null,
        gitCommit: null,
        deploymentVerification: null,
        rollbackVerification: null,
        attestation: null,
        durationMs: Date.now() - startTime,
        error: `Safety gate rejected change: ${impactAnalysis.safetyReasons.join("; ")}`,
      };
    }

    // 5. Generate Patch
    const patch = await codeFixEngine.generatePatch(problem, rootCause);

    // 6. Apply Safe Patch (atomic write + snapshot + AST check)
    const applyResult = safePatchEngine.applyPatch(patch, impactAnalysis);

    // Record initial attestation
    let attestation = patchAttestationSystem.createOrUpdateAttestation({
      patchId: patch.patchId,
      issueId: problem.id,
      filePath: patch.filePath,
      rootCauseSummary: rootCause.rootCause,
      beforeSha256: patch.beforeSha256,
      afterSha256: patch.afterSha256,
      patchDiffSha256: patch.patchDiffSha256,
      impactRiskLevel: impactAnalysis.riskLevel,
      testsPassed: false,
      deploymentVerified: false,
      rollbackVerified: false,
      status: "PATCHED",
    });

    // 7. Run Automated Tests & Validate
    const testResults = await automatedTestVerifier.verifyPatch(problem, patch, impactAnalysis);
    if (!testResults.passed) {
      // Automatic rollback on test failure!
      const rollbackVerification = await rollbackManager.executeAndVerifyRollback(
        patch,
        applyResult,
        impactAnalysis,
        null,
        "Automated test verification failed"
      );

      attestation = patchAttestationSystem.createOrUpdateAttestation({
        ...attestation,
        testsPassed: false,
        rollbackVerified: rollbackVerification.verified,
        status: "ROLLED_BACK",
      });

      const failedResult: MaintenanceLifecycleResult = {
        cycleId,
        status: "ROLLED_BACK",
        problem,
        rootCause,
        impactAnalysis,
        patch,
        applyResult,
        testResults,
        gitCommit: null,
        deploymentVerification: null,
        rollbackVerification,
        attestation,
        durationMs: Date.now() - startTime,
        error: "Verification tests failed; patch automatically rolled back.",
      };
      this.history.unshift(failedResult);
      return failedResult;
    }

    attestation = patchAttestationSystem.createOrUpdateAttestation({
      ...attestation,
      testsPassed: true,
      status: "TESTED",
    });

    // 8. Git Commit Intelligence
    let gitCommit = null;
    if (autoCommit) {
      gitCommit = gitCommitIntelligence.commitPatch(problem, rootCause, impactAnalysis, patch, testResults);
      attestation = patchAttestationSystem.createOrUpdateAttestation({
        ...attestation,
        gitCommitHash: gitCommit.commitHash,
        status: "COMMITTED",
      });
    }

    // 9. Deploy & Monitor Verification
    let deploymentVerification = null;
    if (verifyDeployment) {
      deploymentVerification = await rollbackManager.verifyDeployment(patch, baselineRuntimeErrors);

      if (!deploymentVerification.verified) {
        // Auto-rollback if post-deployment monitor detects degradation
        const rollbackVerification = await rollbackManager.executeAndVerifyRollback(
          patch,
          applyResult,
          impactAnalysis,
          gitCommit,
          "Post-deployment monitor detected degradation"
        );
        const degradedResult: MaintenanceLifecycleResult = {
          cycleId,
          status: "ROLLED_BACK",
          problem,
          rootCause,
          impactAnalysis,
          patch,
          applyResult,
          testResults,
          gitCommit,
          deploymentVerification,
          rollbackVerification,
          attestation: patchAttestationSystem.getAttestationByPatchId(patch.patchId),
          durationMs: Date.now() - startTime,
        };
        this.history.unshift(degradedResult);
        return degradedResult;
      }

      attestation = patchAttestationSystem.createOrUpdateAttestation({
        ...attestation,
        deploymentVerified: true,
        status: "DEPLOYED",
      });
    }

    // 10. Execute Rollback Verification if requested (proves deterministic revert & restoration)
    let rollbackVerification = null;
    if (testRollback) {
      rollbackVerification = await rollbackManager.executeAndVerifyRollback(
        patch,
        applyResult,
        impactAnalysis,
        gitCommit,
        "End-to-end rollback verification protocol"
      );
      attestation = patchAttestationSystem.getAttestationByPatchId(patch.patchId) || attestation;
    }

    const result: MaintenanceLifecycleResult = {
      cycleId,
      status: testRollback ? "ROLLED_BACK" : "COMPLETED",
      problem,
      rootCause,
      impactAnalysis,
      patch,
      applyResult,
      testResults,
      gitCommit,
      deploymentVerification,
      rollbackVerification,
      attestation,
      durationMs: Date.now() - startTime,
    };

    this.history.unshift(result);
    return result;
  }

  public getAttestations(): PatchAttestation[] {
    return patchAttestationSystem.getAllAttestations();
  }

  public getHistory(): MaintenanceLifecycleResult[] {
    return this.history;
  }
}

export const autonomousMaintenanceEngine = AutonomousMaintenanceEngine.getInstance();
