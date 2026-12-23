// File: core/maintenance/types.ts
/**
 * Empire OS // Autonomous Software Maintenance Engine: Type Definitions
 *
 * Formal types for live issue detection, root cause analysis, change impact
 * graphing, safe patching, test verification, git commit intelligence,
 * cryptographic patch attestation, deployment verification, and rollback.
 */

export type IssueSource =
  | "TSC_COMPILER"
  | "IMPORT_RESOLVER"
  | "INTERFACE_MISMATCH"
  | "SYNTAX_VALIDATOR"
  | "RUNTIME_MONITOR"
  | "AST_SCANNER";

export type IssueSeverity = "CRITICAL" | "HIGH" | "MEDIUM" | "LOW";

export interface DetectedIssue {
  id: string;
  title: string;
  source: IssueSource;
  severity: IssueSeverity;
  filePath: string;
  line: number;
  column?: number;
  symbol?: string;
  message: string;
  codeSnippet: string;
  evidence: string[];
  autoFixable: boolean;
  detectedAt: number;
}

export interface RootCauseReport {
  issueId: string;
  category:
    | "UNRESOLVED_IMPORT"
    | "PROPERTY_INTERFACE_MISMATCH"
    | "TYPE_ERROR"
    | "SYNTAX_DEFECT"
    | "RUNTIME_EXCEPTION";
  rootCause: string;
  confidence: number;
  evidence: string[];
  referencedFiles: string[];
  recommendedFixStrategy: string;
  analyzedAt: number;
}

export interface ChangeImpactReport {
  targetFile: string;
  targetModule: string;
  directDependents: string[];
  transitiveModules: string[];
  affectedServices: string[];
  impactedTestSuites: string[];
  blastRadiusScore: number; // 0 to 100
  riskLevel: "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";
  safetyGatePassed: boolean;
  safetyReasons: string[];
}

export interface PatchHunk {
  startLine: number;
  endLine: number;
  originalText: string;
  replacementText: string;
}

export interface CodePatch {
  patchId: string;
  issueId: string;
  filePath: string;
  beforeSha256: string;
  afterSha256: string;
  patchDiffSha256: string;
  hunks: PatchHunk[];
  unifiedDiff: string;
  rationale: string;
  generatedBy: "DETERMINISTIC_AST_FIXER" | "GEMINI_CODE_FIXER";
  createdAt: number;
}

export interface PatchApplyResult {
  patchId: string;
  filePath: string;
  applied: boolean;
  backupId: string;
  backupPath: string;
  actualAfterSha256: string;
  postApplyParseOk: boolean;
  parseErrors: string[];
  appliedAt: number;
}

export interface VerificationCheckResult {
  name: string;
  command: string;
  exitCode: number;
  passed: boolean;
  durationMs: number;
  outputExcerpt: string;
}

export interface TestVerificationReport {
  patchId: string;
  passed: boolean;
  totalChecks: number;
  passedChecks: number;
  failedChecks: number;
  issueResolvedOnRescan: boolean;
  durationMs: number;
  checks: VerificationCheckResult[];
  verifiedAt: number;
}

export interface GitCommitResult {
  committed: boolean;
  commitHash: string;
  shortHash: string;
  branch: string;
  commitMessage: string;
  filesCommitted: string[];
  diffStat: string;
  committedAt: number;
}

export interface DeploymentVerificationResult {
  deployed: boolean;
  verified: boolean;
  compilePassed: boolean;
  serverHealthy: boolean;
  httpStatus: number;
  endpointLatencyMs: number;
  runtimeErrorCount: number;
  details: string;
  verifiedAt: number;
}

export interface RollbackVerificationResult {
  rolledBack: boolean;
  verified: boolean;
  strategy: "GIT_REVERT" | "SNAPSHOT_RESTORE";
  originalCommitHash?: string;
  revertCommitHash?: string;
  filePath: string;
  expectedOriginalSha256: string;
  restoredSha256: string;
  matchesOriginalByteForByte: boolean;
  postRollbackLintPassed: boolean;
  postRollbackTestsPassed: boolean;
  details: string;
  verifiedAt: number;
}

export interface PatchAttestation {
  attestationId: string;
  patchId: string;
  issueId: string;
  filePath: string;
  rootCauseSummary: string;
  beforeSha256: string;
  afterSha256: string;
  patchDiffSha256: string;
  impactRiskLevel: string;
  testsPassed: boolean;
  gitCommitHash?: string;
  deploymentVerified: boolean;
  rollbackVerified: boolean;
  revertCommitHash?: string;
  status: "PATCHED" | "TESTED" | "COMMITTED" | "DEPLOYED" | "ROLLED_BACK" | "FAILED";
  signature: string;
  merkleEntryId?: string;
  attestedAt: number;
  updatedAt: number;
}

export interface MaintenanceCycleOptions {
  issueId?: string;
  preferredFile?: string;
  autoCommit?: boolean;
  verifyDeployment?: boolean;
  testRollback?: boolean;
}

export interface MaintenanceLifecycleResult {
  cycleId: string;
  status: "COMPLETED" | "ROLLED_BACK" | "ABORTED" | "NO_ISSUES_FOUND";
  problem: DetectedIssue | null;
  rootCause: RootCauseReport | null;
  impactAnalysis: ChangeImpactReport | null;
  patch: CodePatch | null;
  applyResult: PatchApplyResult | null;
  testResults: TestVerificationReport | null;
  gitCommit: GitCommitResult | null;
  deploymentVerification: DeploymentVerificationResult | null;
  rollbackVerification: RollbackVerificationResult | null;
  attestation: PatchAttestation | null;
  durationMs: number;
  error?: string;
}
