// File: core/maintenance/git_commit_intelligence.ts
/**
 * Empire OS // Autonomous Software Maintenance Engine: Git Commit Intelligence
 *
 * Inspects live git working tree diffs, synthesizes semantic Conventional Commit
 * messages grounded in root cause and test verification evidence, and performs
 * real repository commits via git CLI.
 */

import { spawnSync } from "child_process";
import fs from "fs";
import path from "path";
import { eventBusService, LogLevel } from "../../server/event_bus_service";
import {
  ChangeImpactReport,
  CodePatch,
  DetectedIssue,
  GitCommitResult,
  RootCauseReport,
  TestVerificationReport,
} from "./types";

export class GitCommitIntelligence {
  private static instance: GitCommitIntelligence;

  private constructor() {}

  public static getInstance(): GitCommitIntelligence {
    if (!GitCommitIntelligence.instance) {
      GitCommitIntelligence.instance = new GitCommitIntelligence();
    }
    return GitCommitIntelligence.instance;
  }

  private runGit(args: string[], cwd: string = process.cwd()): { ok: boolean; stdout: string; stderr: string } {
    const res = spawnSync("git", ["-c", `safe.directory=${cwd}`, ...args], {
      cwd,
      encoding: "utf8",
      timeout: 15000,
      env: { ...process.env, GIT_TERMINAL_PROMPT: "0" },
    });
    return {
      ok: res.status === 0,
      stdout: (res.stdout || "").trim(),
      stderr: (res.stderr || "").trim(),
    };
  }

  /**
   * Ensure the workspace has an initialized git repository with user identity configured
   */
  public ensureGitInitialized(projectRoot: string = process.cwd()): void {
    const gitDir = path.join(projectRoot, ".git");
    if (!fs.existsSync(gitDir)) {
      throw new Error(
        "[GitCommitIntelligence] Automatic `git init` is disabled. Initialize Git manually after reviewing .gitignore."
      );
    }

    const nameRes = this.runGit(["config", "user.name"], projectRoot);
    if (!nameRes.stdout) {
      this.runGit(["config", "user.name", "EmpireOS Maintenance Engine"], projectRoot);
      this.runGit(["config", "user.email", "maintenance@empireos.internal"], projectRoot);
    }

    // Require an existing baseline commit; never run `git add -A` automatically
    const headRes = this.runGit(["rev-parse", "--verify", "HEAD"], projectRoot);
    if (!headRes.ok) {
      throw new Error(
        "[GitCommitIntelligence] Repository has no baseline HEAD commit. Automatic `git add -A` is disabled; create an explicit initial commit manually."
      );
    }
  }

  /**
   * Build a semantic Conventional Commit message and commit patched file(s)
   */
  public commitPatch(
    issue: DetectedIssue,
    rootCause: RootCauseReport,
    impact: ChangeImpactReport,
    patch: CodePatch,
    tests: TestVerificationReport
  ): GitCommitResult {
    const projectRoot = process.cwd();
    this.ensureGitInitialized(projectRoot);

    const normalizedRel = patch.filePath.replace(/\\/g, "/");
    const blockedPrefixes = ["data/", "sandbox/", "secrets/", "models/", ".git/", "node_modules/"];
    if (
      path.isAbsolute(patch.filePath) ||
      normalizedRel.startsWith("..") ||
      normalizedRel.startsWith(".env") ||
      blockedPrefixes.some((p) => normalizedRel.startsWith(p))
    ) {
      throw new Error(`[GitCommitIntelligence] Refusing to stage protected or ignored path '${patch.filePath}'.`);
    }

    const scope = impact.targetModule.split(":").pop() || "core";
    const subject = `fix(${scope}): ${issue.title.replace(/['"`]/g, "")}`;
    const bodyLines = [
      `Issue-ID: ${issue.id}`,
      `Patch-ID: ${patch.patchId}`,
      `Root-Cause: ${rootCause.rootCause}`,
      `Impact: risk=${impact.riskLevel}, blastRadius=${impact.blastRadiusScore}, dependents=${impact.directDependents.length}`,
      `Tests-Passed: ${tests.passedChecks}/${tests.totalChecks} (${tests.durationMs}ms)`,
      `After-SHA256: ${patch.afterSha256}`,
    ];
    const commitMessage = `${subject}\n\n${bodyLines.join("\n")}`;

    // Stage target patched file explicitly
    const addRes = this.runGit(["add", "--", patch.filePath], projectRoot);
    if (!addRes.ok) {
      throw new Error(`[GitCommitIntelligence] Failed to stage '${patch.filePath}': ${addRes.stderr}`);
    }

    // Commit staged file
    const commitRes = this.runGit(["commit", "-m", commitMessage, "--", patch.filePath], projectRoot);
    if (!commitRes.ok) {
      throw new Error(`[GitCommitIntelligence] Git commit failed: ${commitRes.stderr || commitRes.stdout}`);
    }

    const headRes = this.runGit(["rev-parse", "HEAD"], projectRoot);
    const shortRes = this.runGit(["rev-parse", "--short", "HEAD"], projectRoot);
    const branchRes = this.runGit(["branch", "--show-current"], projectRoot);
    const statRes = this.runGit(["show", "--stat", "--format=", "HEAD"], projectRoot);

    const commitHash = headRes.stdout;
    const shortHash = shortRes.stdout;
    const branch = branchRes.stdout || "main";

    eventBusService.emitLog({
      level: LogLevel.INFO,
      message: `[GIT_INTELLIGENCE] Committed patch ${patch.patchId} at ${shortHash} (${branch})`,
      source_agent: "GIT_COMMIT_INTELLIGENCE",
    });

    return {
      committed: true,
      commitHash,
      shortHash,
      branch,
      commitMessage,
      filesCommitted: [patch.filePath],
      diffStat: statRes.stdout,
      committedAt: Date.now(),
    };
  }
}

export const gitCommitIntelligence = GitCommitIntelligence.getInstance();
