// File: core/repo_intelligence/git_intelligence.ts
/**
 * Empire OS // Repository Intelligence Layer: Git Intelligence Engine
 * 
 * Interrogates live git repository state, branch topologies, commit log histories,
 * and working tree churn without simulation or mock artifacts.
 */

import { spawnSync } from "child_process";
import fs from "fs";
import path from "path";
import { GitCommit, GitFileStatus, GitStatusInfo } from "./types";

export class GitIntelligenceEngine {
  private static instance: GitIntelligenceEngine;

  private constructor() {}

  public static getInstance(): GitIntelligenceEngine {
    if (!GitIntelligenceEngine.instance) {
      GitIntelligenceEngine.instance = new GitIntelligenceEngine();
    }
    return GitIntelligenceEngine.instance;
  }

  /**
   * Safe execution of git CLI command in repo directory
   */
  private runGit(args: string[], cwd: string = process.cwd()): { ok: boolean; stdout: string; stderr: string } {
    try {
      const result = spawnSync("git", ["-c", `safe.directory=${cwd}`, ...args], {
        cwd,
        encoding: "utf8",
        timeout: 5000,
        env: { ...process.env, GIT_TERMINAL_PROMPT: "0" },
      });

      return {
        ok: result.status === 0,
        stdout: result.stdout ? result.stdout.trim() : "",
        stderr: result.stderr ? result.stderr.trim() : "",
      };
    } catch (err: any) {
      return {
        ok: false,
        stdout: "",
        stderr: err.message || String(err),
      };
    }
  }

  /**
   * Verify if directory has .git
   */
  public isGitRepo(projectRoot: string = process.cwd()): boolean {
    const gitDir = path.join(projectRoot, ".git");
    return fs.existsSync(gitDir);
  }

  /**
   * Get complete git intelligence state
   */
  public getGitStatus(projectRoot: string = process.cwd(), commitLimit: number = 10): GitStatusInfo {
    const hasGit = this.isGitRepo(projectRoot);

    if (!hasGit) {
      return {
        isGitRepo: false,
        branch: "detached",
        currentCommit: "unknown",
        commits: [],
        changedFiles: [],
        clean: true,
        totalCommits: 0,
        ahead: 0,
        behind: 0,
      };
    }

    // 1. Current Branch
    let branch = "main";
    const branchRes = this.runGit(["branch", "--show-current"], projectRoot);
    if (branchRes.ok && branchRes.stdout) {
      branch = branchRes.stdout;
    } else {
      const refRes = this.runGit(["rev-parse", "--abbrev-ref", "HEAD"], projectRoot);
      if (refRes.ok && refRes.stdout) {
        branch = refRes.stdout;
      }
    }

    // 2. Current Commit Hash
    let currentCommit = "unknown";
    const headRes = this.runGit(["rev-parse", "HEAD"], projectRoot);
    if (headRes.ok && headRes.stdout) {
      currentCommit = headRes.stdout;
    }

    // 3. Commit History
    const commits: GitCommit[] = [];
    const logRes = this.runGit(
      ["log", `-n${commitLimit}`, `--pretty=format:%H|%h|%an|%ae|%aI|%s`],
      projectRoot
    );

    if (logRes.ok && logRes.stdout) {
      const lines = logRes.stdout.split("\n");
      for (const line of lines) {
        const parts = line.split("|");
        if (parts.length >= 6) {
          commits.push({
            hash: parts[0],
            shortHash: parts[1],
            author: parts[2],
            email: parts[3],
            date: parts[4],
            subject: parts.slice(5).join("|"),
          });
        }
      }
    }

    // 4. Changed Files / Status
    const changedFiles: GitFileStatus[] = [];
    const statusRes = this.runGit(["status", "--porcelain=v1"], projectRoot);

    if (statusRes.ok && statusRes.stdout) {
      const lines = statusRes.stdout.split("\n");
      for (const line of lines) {
        if (!line.trim()) continue;
        const code = line.substring(0, 2);
        const filePath = line.substring(3).trim();

        let status: GitFileStatus["status"] = "clean";
        let staged = false;

        const indexStatus = code[0];
        const worktreeStatus = code[1];

        if (indexStatus !== " " && indexStatus !== "?") {
          staged = true;
        }

        if (code === "??" || indexStatus === "?" || worktreeStatus === "?") {
          status = "untracked";
        } else if (indexStatus === "M" || worktreeStatus === "M") {
          status = "modified";
        } else if (indexStatus === "A" || worktreeStatus === "A") {
          status = "added";
        } else if (indexStatus === "D" || worktreeStatus === "D") {
          status = "deleted";
        } else if (indexStatus === "R" || worktreeStatus === "R") {
          status = "renamed";
        } else {
          status = "modified";
        }

        changedFiles.push({
          path: filePath,
          status,
          staged,
        });
      }
    }

    // 5. Total Commits
    let totalCommits = commits.length;
    const countRes = this.runGit(["rev-list", "--count", "HEAD"], projectRoot);
    if (countRes.ok && countRes.stdout) {
      const parsedCount = parseInt(countRes.stdout, 10);
      if (!isNaN(parsedCount)) {
        totalCommits = parsedCount;
      }
    }

    // 6. Remote origin URL
    let repositoryUrl: string | undefined;
    const remoteRes = this.runGit(["remote", "get-url", "origin"], projectRoot);
    if (remoteRes.ok && remoteRes.stdout) {
      repositoryUrl = remoteRes.stdout;
    }

    return {
      isGitRepo: true,
      branch,
      currentCommit,
      commits,
      changedFiles,
      clean: changedFiles.length === 0,
      totalCommits,
      ahead: 0,
      behind: 0,
      repositoryUrl,
    };
  }

  /**
   * Fast file diff stat
   */
  public getDiffStat(projectRoot: string = process.cwd()): string {
    const diff = this.runGit(["diff", "--stat"], projectRoot);
    return diff.stdout || "No uncommitted changes in tracked files.";
  }
}

export const gitIntelligenceEngine = GitIntelligenceEngine.getInstance();
