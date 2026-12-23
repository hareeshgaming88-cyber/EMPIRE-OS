// File: core/maintenance/safe_patch_engine.ts
/**
 * Empire OS // Autonomous Software Maintenance Engine: Safe Patch Engine
 *
 * Applies CodePatches transactionally with workspace confinement checks,
 * optimistic SHA-256 locking, atomic pre-patch backup snapshots, and
 * immediate post-apply AST syntax verification.
 */

import fs from "fs";
import path from "path";
import crypto from "crypto";
import { sourceCodeParser } from "../repo_intelligence/source_parser";
import { eventBusService, LogLevel } from "../../server/event_bus_service";
import { ChangeImpactReport, CodePatch, PatchApplyResult } from "./types";

export class SafePatchEngine {
  private static instance: SafePatchEngine;
  private backupRoot: string;

  private constructor() {
    this.backupRoot = path.resolve(process.cwd(), "data", "maintenance_backups");
  }

  public static getInstance(): SafePatchEngine {
    if (!SafePatchEngine.instance) {
      SafePatchEngine.instance = new SafePatchEngine();
    }
    return SafePatchEngine.instance;
  }

  /**
   * Apply a CodePatch safely with pre-patch snapshot and AST validation
   */
  public applyPatch(patch: CodePatch, impact: ChangeImpactReport): PatchApplyResult {
    const projectRoot = path.resolve(process.cwd());
    const targetAbs = path.resolve(projectRoot, patch.filePath);

    // 1. Sandbox confinement check
    if (!targetAbs.startsWith(projectRoot + path.sep)) {
      throw new Error(`[SafePatchEngine] Path traversal blocked: ${patch.filePath}`);
    }

    if (!impact.safetyGatePassed) {
      throw new Error(`[SafePatchEngine] Change Impact safety gate rejected patch: ${impact.safetyReasons.join("; ")}`);
    }

    if (!fs.existsSync(targetAbs)) {
      throw new Error(`[SafePatchEngine] Target file missing on disk: ${patch.filePath}`);
    }

    // 2. Optimistic SHA-256 concurrency check
    const currentContent = fs.readFileSync(targetAbs, "utf8");
    const liveSha = this.sha256(currentContent);
    if (liveSha !== patch.beforeSha256) {
      throw new Error(
        `[SafePatchEngine] File modified concurrently (expected SHA ${patch.beforeSha256.slice(0, 12)}, got ${liveSha.slice(0, 12)})`
      );
    }

    // 3. Persist immutable pre-patch backup snapshot
    if (!fs.existsSync(this.backupRoot)) {
      fs.mkdirSync(this.backupRoot, { recursive: true });
    }
    const backupId = `bkp-${patch.patchId}`;
    const backupDir = path.join(this.backupRoot, backupId);
    fs.mkdirSync(backupDir, { recursive: true });

    const backupFilePath = path.join(backupDir, "original.snapshot");
    fs.writeFileSync(backupFilePath, currentContent, "utf8");
    fs.writeFileSync(
      path.join(backupDir, "manifest.json"),
      JSON.stringify(
        {
          backupId,
          patchId: patch.patchId,
          filePath: patch.filePath,
          beforeSha256: patch.beforeSha256,
          createdAt: Date.now(),
        },
        null,
        2
      ),
      "utf8"
    );

    // 4. Compute patched buffer
    const lines = currentContent.split(/\r?\n/);
    for (const hunk of patch.hunks) {
      if (hunk.startLine === 1 && hunk.endLine === lines.length && hunk.originalText === currentContent) {
        const nextContent = hunk.replacementText;
        return this.commitWriteAndValidate(patch, targetAbs, nextContent, backupId, backupFilePath);
      }
      const span = hunk.endLine - hunk.startLine + 1;
      lines.splice(hunk.startLine - 1, span, ...hunk.replacementText.split(/\r?\n/));
    }

    const updatedContent = lines.join("\n");
    return this.commitWriteAndValidate(patch, targetAbs, updatedContent, backupId, backupFilePath);
  }

  private commitWriteAndValidate(
    patch: CodePatch,
    targetAbs: string,
    updatedContent: string,
    backupId: string,
    backupFilePath: string
  ): PatchApplyResult {
    const actualSha = this.sha256(updatedContent);
    if (actualSha !== patch.afterSha256) {
      throw new Error(
        `[SafePatchEngine] Computed patched SHA mismatch (expected ${patch.afterSha256.slice(0, 12)}, got ${actualSha.slice(0, 12)})`
      );
    }

    // Write atomically via temp file + rename
    const tmpPath = `${targetAbs}.empire_patch_${Date.now()}.tmp`;
    fs.writeFileSync(tmpPath, updatedContent, "utf8");
    fs.renameSync(tmpPath, targetAbs);

    // Re-parse immediately to ensure zero AST syntax errors
    const parsed = sourceCodeParser.parseFile(targetAbs, patch.filePath, updatedContent);
    const postApplyParseOk = parsed.errors.length === 0;

    if (!postApplyParseOk) {
      // Automatically revert from snapshot if syntax validation failed
      const originalSnapshot = fs.readFileSync(backupFilePath, "utf8");
      fs.writeFileSync(targetAbs, originalSnapshot, "utf8");
      throw new Error(`[SafePatchEngine] Post-apply AST parse failed and auto-reverted: ${parsed.errors.join("; ")}`);
    }

    eventBusService.emitLog({
      level: LogLevel.INFO,
      message: `[SAFE_PATCH] Applied patch ${patch.patchId} to ${patch.filePath} (SHA ${actualSha.slice(0, 12)})`,
      source_agent: "SAFE_PATCH_ENGINE",
    });

    return {
      patchId: patch.patchId,
      filePath: patch.filePath,
      applied: true,
      backupId,
      backupPath: backupFilePath,
      actualAfterSha256: actualSha,
      postApplyParseOk,
      parseErrors: parsed.errors,
      appliedAt: Date.now(),
    };
  }

  /**
   * Restore file directly from backup snapshot (used for rollback when uncommitted or fallback)
   */
  public restoreFromBackup(backupId: string): { restored: boolean; filePath: string; restoredSha256: string } {
    const backupDir = path.join(this.backupRoot, backupId);
    const manifestPath = path.join(backupDir, "manifest.json");
    const snapshotPath = path.join(backupDir, "original.snapshot");

    if (!fs.existsSync(manifestPath) || !fs.existsSync(snapshotPath)) {
      throw new Error(`[SafePatchEngine] Backup snapshot not found: ${backupId}`);
    }

    const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
    const originalContent = fs.readFileSync(snapshotPath, "utf8");
    const targetAbs = path.resolve(process.cwd(), manifest.filePath);

    fs.writeFileSync(targetAbs, originalContent, "utf8");
    const restoredSha256 = this.sha256(fs.readFileSync(targetAbs, "utf8"));

    return {
      restored: restoredSha256 === manifest.beforeSha256,
      filePath: manifest.filePath,
      restoredSha256,
    };
  }

  private sha256(text: string): string {
    return crypto.createHash("sha256").update(text, "utf8").digest("hex");
  }
}

export const safePatchEngine = SafePatchEngine.getInstance();
