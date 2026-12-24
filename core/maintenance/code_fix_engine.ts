// File: core/maintenance/code_fix_engine.ts
/**
 * Empire OS // Autonomous Software Maintenance Engine: Code Fix Engine
 *
 * Synthesizes minimal, verifiable source code patches from detected issues
 * and root cause reports. Computes cryptographic before/after SHA-256 hashes
 * and standard unified diffs.
 */

import fs from "fs";
import path from "path";
import crypto from "crypto";
import { GoogleGenAI } from "@google/genai";
import { CodePatch, DetectedIssue, PatchHunk, RootCauseReport } from "./types";

export class CodeFixEngine {
  private static instance: CodeFixEngine;

  private constructor() {}

  public static getInstance(): CodeFixEngine {
    if (!CodeFixEngine.instance) {
      CodeFixEngine.instance = new CodeFixEngine();
    }
    return CodeFixEngine.instance;
  }

  /**
   * Generate a verified minimal patch for a detected issue
   */
  public async generatePatch(issue: DetectedIssue, rootCause: RootCauseReport): Promise<CodePatch> {
    const projectRoot = process.cwd();
    const absPath = path.join(projectRoot, issue.filePath);

    if (!fs.existsSync(absPath)) {
      throw new Error(`[CodeFixEngine] Target file does not exist: ${issue.filePath}`);
    }

    const originalContent = fs.readFileSync(absPath, "utf8");
    const lines = originalContent.split(/\r?\n/);
    const beforeSha256 = this.sha256(originalContent);

    const hunks: PatchHunk[] = [];
    let rationale = "";
    let generatedBy: CodePatch["generatedBy"] = "DETERMINISTIC_AST_FIXER";

    // Strategy 1: Interface Property Mismatch (e.g. LogEntry .agentId -> .source_agent)
    if (issue.source === "INTERFACE_MISMATCH" && issue.symbol?.endsWith(".agentId")) {
      const targetIdx = issue.line - 1;
      const origLine = lines[targetIdx];
      if (!origLine || !origLine.includes(".agentId")) {
        throw new Error(`[CodeFixEngine] Expected '.agentId' at line ${issue.line} of ${issue.filePath}`);
      }

      const fixedLine = origLine.replace(/\.agentId\b/g, ".source_agent");
      hunks.push({
        startLine: issue.line,
        endLine: issue.line,
        originalText: origLine,
        replacementText: fixedLine,
      });
      rationale = `Replaced invalid property access '.agentId' with authoritative 'LogEntry.source_agent' defined in server/event_bus_service.ts.`;
    }
    // Strategy 2: Unresolved Relative Import Path Rewrite
    else if (issue.source === "IMPORT_RESOLVER" && issue.symbol) {
      const matchEvidence = rootCause.evidence.find((e) => e.startsWith("Located matching module on disk:"));
      const replacementRel = matchEvidence?.split("Located matching module on disk:")[1]?.trim();

      if (replacementRel) {
        const targetIdx = issue.line - 1;
        const origLine = lines[targetIdx];
        if (origLine && origLine.includes(issue.symbol)) {
          const fixedLine = origLine.replace(issue.symbol, replacementRel);
          hunks.push({
            startLine: issue.line,
            endLine: issue.line,
            originalText: origLine,
            replacementText: fixedLine,
          });
          rationale = `Rewrote broken relative import '${issue.symbol}' to verified existing module '${replacementRel}'.`;
        }
      }
    }
    // Strategy 3: JSON Trailing Comma / Syntax Repair
    else if (issue.source === "SYNTAX_VALIDATOR" && issue.filePath.endsWith(".json")) {
      const sanitized = originalContent.replace(/,\s*([}\]])/g, "$1");
      JSON.parse(sanitized); // throws if still invalid
      hunks.push({
        startLine: 1,
        endLine: lines.length,
        originalText: originalContent,
        replacementText: sanitized,
      });
      rationale = `Removed trailing commas or malformed tokens to restore valid JSON syntax.`;
    }
    // Strategy 4: Gemini AI-Assisted Code Fixer when API key is configured
    else {
      const aiPatch = await this.tryGeminiPatch(issue, rootCause, lines);
      if (aiPatch) {
        hunks.push(aiPatch.hunk);
        rationale = aiPatch.rationale;
        generatedBy = "GEMINI_CODE_FIXER";
      }
    }

    if (hunks.length === 0) {
      throw new Error(`[CodeFixEngine] Unable to synthesize deterministic patch for issue ${issue.id} (${issue.title})`);
    }

    const updatedLines = [...lines];
    for (const hunk of hunks) {
      if (hunk.startLine === 1 && hunk.endLine === lines.length && hunk.originalText === originalContent) {
        // Full-file replacement
        const afterContent = hunk.replacementText;
        const afterSha256 = this.sha256(afterContent);
        const unifiedDiff = this.buildUnifiedDiff(issue.filePath, hunks);
        return {
          patchId: `patch-${Date.now()}-${crypto.randomBytes(3).toString("hex")}`,
          issueId: issue.id,
          filePath: issue.filePath,
          beforeSha256,
          afterSha256,
          patchDiffSha256: this.sha256(unifiedDiff),
          hunks,
          unifiedDiff,
          rationale,
          generatedBy,
          createdAt: Date.now(),
        };
      }
      const span = hunk.endLine - hunk.startLine + 1;
      updatedLines.splice(hunk.startLine - 1, span, ...hunk.replacementText.split(/\r?\n/));
    }

    const afterContent = updatedLines.join("\n");
    const afterSha256 = this.sha256(afterContent);
    const unifiedDiff = this.buildUnifiedDiff(issue.filePath, hunks);

    return {
      patchId: `patch-${Date.now()}-${crypto.randomBytes(3).toString("hex")}`,
      issueId: issue.id,
      filePath: issue.filePath,
      beforeSha256,
      afterSha256,
      patchDiffSha256: this.sha256(unifiedDiff),
      hunks,
      unifiedDiff,
      rationale,
      generatedBy,
      createdAt: Date.now(),
    };
  }

  private async tryGeminiPatch(
    issue: DetectedIssue,
    rootCause: RootCauseReport,
    lines: string[]
  ): Promise<{ hunk: PatchHunk; rationale: string } | null> {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey || apiKey === "MY_GEMINI_API_KEY") return null;

    try {
      const ai = new GoogleGenAI({ apiKey });
      const start = Math.max(1, issue.line - 8);
      const end = Math.min(lines.length, issue.line + 8);
      const contextWindow = lines
        .slice(start - 1, end)
        .map((l, idx) => `${start + idx}: ${l}`)
        .join("\n");

      const prompt = [
        `Fix the following verified code issue in ${issue.filePath} at line ${issue.line}.`,
        `Issue: ${issue.message}`,
        `Root Cause: ${rootCause.rootCause}`,
        `Code window:\n${contextWindow}`,
        `Return JSON with keys: {"replacementLine": "<exact replacement for line ${issue.line}>", "rationale": "<short explanation>"}.`,
      ].join("\n\n");

      const resp = await ai.interactions.create({
        model: "gemini-helium",
        input: prompt,
        generation_config: { thinking_level: "minimal" },
        response_format: { type: "text", mime_type: "application/json" },
        store: false,
      });

      const parsed = JSON.parse(resp?.output_text || "{}");
      if (typeof parsed.replacementLine === "string" && parsed.replacementLine.trim().length > 0) {
        return {
          hunk: {
            startLine: issue.line,
            endLine: issue.line,
            originalText: lines[issue.line - 1],
            replacementText: parsed.replacementLine,
          },
          rationale: parsed.rationale || rootCause.recommendedFixStrategy,
        };
      }
    } catch {
      return null;
    }
    return null;
  }

  private buildUnifiedDiff(filePath: string, hunks: PatchHunk[]): string {
    const out: string[] = [`--- a/${filePath}`, `+++ b/${filePath}`];
    for (const h of hunks) {
      const origLines = h.originalText.split(/\r?\n/);
      const repLines = h.replacementText.split(/\r?\n/);
      out.push(`@@ -${h.startLine},${origLines.length} +${h.startLine},${repLines.length} @@`);
      origLines.forEach((l) => out.push(`-${l}`));
      repLines.forEach((l) => out.push(`+${l}`));
    }
    return out.join("\n");
  }

  private sha256(text: string): string {
    return crypto.createHash("sha256").update(text, "utf8").digest("hex");
  }
}

export const codeFixEngine = CodeFixEngine.getInstance();
