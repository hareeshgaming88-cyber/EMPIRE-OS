// File: tests/maintenance_engine_suite.ts
/**
 * Empire OS // Autonomous Software Maintenance Engine - Live Verification Suite
 *
 * Executes the complete self-maintenance pipeline against a REAL issue in the
 * live Empire OS repository:
 *   Detect Problem -> Analyze Root Cause -> Impact Analysis -> Generate Patch ->
 *   Apply Safe Patch -> Run Tests -> Git Commit -> Verify Deployment ->
 *   Execute & Verify Rollback -> Re-apply Verified Fix
 */

import { autonomousMaintenanceEngine } from "../core/maintenance/maintenance_engine";
import { gitCommitIntelligence } from "../core/maintenance/git_commit_intelligence";

export async function runMaintenanceEngineTestSuite(): Promise<boolean> {
  console.log("================================================================================");
  console.log("   EMPIRE OS // AUTONOMOUS SOFTWARE MAINTENANCE ENGINE - LIVE VERIFICATION      ");
  console.log("================================================================================");

  // Ensure git repository baseline exists
  gitCommitIntelligence.ensureGitInitialized();

  // Phase A: Detect real live issues across the repository
  const issues = await autonomousMaintenanceEngine.detectIssues();
  console.log(`\n[1. ISSUE DETECTION] Discovered ${issues.length} live repository issues:`);
  issues.slice(0, 5).forEach((iss, idx) => {
    console.log(`  ${idx + 1}. [${iss.severity}] ${iss.filePath}:${iss.line} — ${iss.title}`);
  });

  // Pick the real TypeScript LogEntry interface bug in core/self_maintenance/root_cause_engine.ts
  const targetIssue =
    issues.find((i) => i.filePath === "core/self_maintenance/root_cause_engine.ts") ||
    issues.find((i) => i.autoFixable);

  if (!targetIssue) {
    throw new Error("No live auto-fixable repository issue found to prove maintenance pipeline.");
  }

  // Phase B: Run full autonomous cycle WITH rollback verification enabled
  console.log(`\n[2. EXECUTING FULL MAINTENANCE LIFECYCLE ON: ${targetIssue.filePath}:${targetIssue.line}]`);
  const cycle = await autonomousMaintenanceEngine.runFullMaintenanceCycle({
    issueId: targetIssue.id,
    preferredFile: targetIssue.filePath,
    autoCommit: true,
    verifyDeployment: true,
    testRollback: true,
  });

  if (!cycle.problem || !cycle.rootCause || !cycle.impactAnalysis || !cycle.patch || !cycle.testResults) {
    throw new Error(`Maintenance cycle incomplete: ${cycle.error || cycle.status}`);
  }

  console.log("\n--- PROBLEM ---");
  console.log(`  ID:       ${cycle.problem.id}`);
  console.log(`  File:     ${cycle.problem.filePath}:${cycle.problem.line}`);
  console.log(`  Source:   ${cycle.problem.source} (${cycle.problem.severity})`);
  console.log(`  Message:  ${cycle.problem.message}`);
  console.log(`  RootCause:${cycle.rootCause.rootCause} (confidence: ${cycle.rootCause.confidence})`);

  console.log("\n--- CHANGE IMPACT ---");
  console.log(`  Module:      ${cycle.impactAnalysis.targetModule}`);
  console.log(`  Risk Level:  ${cycle.impactAnalysis.riskLevel} (blast score: ${cycle.impactAnalysis.blastRadiusScore}/100)`);
  console.log(`  Dependents:  ${cycle.impactAnalysis.directDependents.join(", ") || "none"}`);
  console.log(`  Test Suites: ${cycle.impactAnalysis.impactedTestSuites.join(", ")}`);

  console.log("\n--- PATCH ---");
  console.log(`  Patch ID:      ${cycle.patch.patchId}`);
  console.log(`  Before SHA256: ${cycle.patch.beforeSha256}`);
  console.log(`  After SHA256:  ${cycle.patch.afterSha256}`);
  console.log(`  Diff SHA256:   ${cycle.patch.patchDiffSha256}`);
  console.log(cycle.patch.unifiedDiff);

  console.log("\n--- TEST RESULTS ---");
  console.log(`  Passed: ${cycle.testResults.passed} (${cycle.testResults.passedChecks}/${cycle.testResults.totalChecks} checks in ${cycle.testResults.durationMs}ms)`);
  console.log(`  Defect Eliminated on Re-scan: ${cycle.testResults.issueResolvedOnRescan}`);
  cycle.testResults.checks.forEach((chk) => {
    console.log(`  - [${chk.passed ? "PASS" : "FAIL"}] ${chk.name} (exit ${chk.exitCode}, ${chk.durationMs}ms): ${chk.outputExcerpt}`);
  });

  console.log("\n--- GIT COMMIT INTELLIGENCE ---");
  if (cycle.gitCommit) {
    console.log(`  Commit Hash: ${cycle.gitCommit.commitHash} (${cycle.gitCommit.shortHash})`);
    console.log(`  Branch:      ${cycle.gitCommit.branch}`);
    console.log(`  Subject:     ${cycle.gitCommit.commitMessage.split("\n")[0]}`);
  }

  console.log("\n--- DEPLOYMENT VERIFICATION ---");
  if (cycle.deploymentVerification) {
    console.log(`  Deployed:       ${cycle.deploymentVerification.deployed}`);
    console.log(`  Verified:       ${cycle.deploymentVerification.verified}`);
    console.log(`  Compile Passed: ${cycle.deploymentVerification.compilePassed}`);
    console.log(`  Server Healthy: ${cycle.deploymentVerification.serverHealthy} (HTTP ${cycle.deploymentVerification.httpStatus}, ${cycle.deploymentVerification.endpointLatencyMs}ms)`);
    console.log(`  Details:        ${cycle.deploymentVerification.details}`);
  }

  console.log("\n--- ROLLBACK VERIFICATION ---");
  if (cycle.rollbackVerification) {
    console.log(`  Rolled Back:         ${cycle.rollbackVerification.rolledBack}`);
    console.log(`  Verified:            ${cycle.rollbackVerification.verified}`);
    console.log(`  Strategy:            ${cycle.rollbackVerification.strategy}`);
    console.log(`  Revert Commit Hash:  ${cycle.rollbackVerification.revertCommitHash || "N/A"}`);
    console.log(`  Byte-for-Byte Match: ${cycle.rollbackVerification.matchesOriginalByteForByte} (${cycle.rollbackVerification.restoredSha256})`);
    console.log(`  Post-Rollback Lint:  ${cycle.rollbackVerification.postRollbackLintPassed}`);
    console.log(`  Post-Rollback Tests: ${cycle.rollbackVerification.postRollbackTestsPassed}`);
  }

  console.log("\n--- PATCH ATTESTATION ---");
  if (cycle.attestation) {
    console.log(`  Attestation ID: ${cycle.attestation.attestationId}`);
    console.log(`  Signature:      ${cycle.attestation.signature}`);
    console.log(`  Merkle Entry:   ${cycle.attestation.merkleEntryId}`);
    console.log(`  Status:         ${cycle.attestation.status}`);
  }

  const allOk =
    Boolean(cycle.testResults?.passed) &&
    Boolean(cycle.gitCommit?.committed) &&
    Boolean(cycle.deploymentVerification?.verified) &&
    Boolean(cycle.rollbackVerification?.verified) &&
    Boolean(cycle.attestation?.signature);

  if (!allOk) {
    throw new Error("One or more verification gates failed.");
  }

  // Phase C: Now re-apply and commit the verified fix cleanly so the live codebase remains healed!
  console.log("\n[3. RE-APPLYING VERIFIED FIX TO LEAVE REPOSITORY HEALTHY]");
  const reApplyCycle = await autonomousMaintenanceEngine.runFullMaintenanceCycle({
    issueId: targetIssue.id,
    preferredFile: targetIssue.filePath,
    autoCommit: true,
    verifyDeployment: true,
    testRollback: false,
  });
  console.log(`  ✓ Final Live Fix Commit: ${reApplyCycle.gitCommit?.shortHash} | Status: ${reApplyCycle.status} | Deployment Verified: ${reApplyCycle.deploymentVerification?.verified}`);

  console.log("\n================================================================================");
  console.log("   AUTONOMOUS SOFTWARE MAINTENANCE ENGINE: VERIFIED END-TO-END");
  console.log("================================================================================");

  return true;
}

const isDirectCli =
  typeof process !== "undefined" &&
  Array.isArray(process.argv) &&
  Boolean(process.argv[1] && process.argv[1].endsWith("maintenance_engine_suite.ts"));

if (isDirectCli) {
  runMaintenanceEngineTestSuite()
    .then((ok) => process.exit(ok ? 0 : 1))
    .catch((err) => {
      console.error("❌ Maintenance Engine Suite Error:", err);
      process.exit(1);
    });
}
