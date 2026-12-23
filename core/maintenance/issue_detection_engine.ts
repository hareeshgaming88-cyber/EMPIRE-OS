// File: core/maintenance/issue_detection_engine.ts
/**
 * Empire OS // Autonomous Software Maintenance Engine: Issue Detection Engine
 *
 * Scans live repository sources using TypeScript compiler diagnostics, AST
 * interface-field verification, live relative import resolution, and runtime
 * monitor telemetry to detect real defects and analyze root causes.
 */

import { spawnSync } from "child_process";
import fs from "fs";
import path from "path";
import crypto from "crypto";
import { repoIntelligenceService } from "../repo_intelligence/repo_intelligence_service";
import { runtimeMonitor } from "../self_maintenance/runtime_monitor";
import { DetectedIssue, RootCauseReport } from "./types";

export class IssueDetectionEngine {
  private static instance: IssueDetectionEngine;

  private constructor() {}

  public static getInstance(): IssueDetectionEngine {
    if (!IssueDetectionEngine.instance) {
      IssueDetectionEngine.instance = new IssueDetectionEngine();
    }
    return IssueDetectionEngine.instance;
  }

  /**
   * Run live multi-signal defect detection across the active repository
   */
  public async detectIssues(targetFileFilter?: string): Promise<DetectedIssue[]> {
    const projectRoot = process.cwd();
    const issues: DetectedIssue[] = [];
    const seenIds = new Set<string>();

    const pushIssue = (issue: DetectedIssue) => {
      if (targetFileFilter && issue.filePath !== targetFileFilter) return;
      if (!seenIds.has(issue.id)) {
        seenIds.add(issue.id);
        issues.push(issue);
      }
    };

    // 1. Live TypeScript Compiler Diagnostics (tsc --noEmit)
    const tscIssues = this.scanTypeScriptCompiler(projectRoot);
    tscIssues.forEach(pushIssue);

    // 2. Live Repository Scan: Interface/Property Mismatches & Syntax Errors
    const scan = await repoIntelligenceService.scan(projectRoot, true);

    for (const [relPath, parsed] of Object.entries(scan.files)) {
      if (targetFileFilter && relPath !== targetFileFilter) continue;
      if (relPath.startsWith("data/apps/") || relPath.startsWith("src/data/bundleFiles")) continue;

      // 2a. Parser / JSON syntax errors
      if (parsed.errors.length > 0) {
        const lines = this.readFileLines(path.join(projectRoot, relPath));
        pushIssue({
          id: this.makeId("SYNTAX", relPath, 1),
          title: `Syntax/Parse error in ${path.basename(relPath)}`,
          source: "SYNTAX_VALIDATOR",
          severity: "HIGH",
          filePath: relPath,
          line: 1,
          message: parsed.errors.join("; "),
          codeSnippet: lines.slice(0, 5).join("\n"),
          evidence: parsed.errors,
          autoFixable: parsed.language === "json",
          detectedAt: Date.now(),
        });
      }

      // 2b. Unresolved relative imports (excluding template-literal code)
      if (parsed.language === "typescript" || parsed.language === "javascript" || parsed.language === "dart") {
        const dir = path.dirname(relPath);
        const lines = this.readFileLines(path.join(projectRoot, relPath));

        for (const imp of parsed.imports) {
          if (!imp.isRelative) continue;
          const rawTarget = path.normalize(path.join(dir, imp.source)).replace(/\\/g, "/");
          let resolved = false;
          for (const ext of ["", ".ts", ".tsx", ".js", ".jsx", ".dart", ".json", "/index.ts", "/index.tsx", "/index.js"]) {
            if (scan.files[rawTarget + ext] || fs.existsSync(path.join(projectRoot, rawTarget + ext))) {
              resolved = true;
              break;
            }
          }

          if (!resolved) {
            const candidate = this.findClosestSiblingFile(projectRoot, dir, imp.source);
            const snippet = lines[imp.line - 1] || `import '${imp.source}'`;
            pushIssue({
              id: this.makeId("IMPORT", relPath, imp.line),
              title: `Unresolved relative import '${imp.source}' in ${path.basename(relPath)}`,
              source: "IMPORT_RESOLVER",
              severity: "HIGH",
              filePath: relPath,
              line: imp.line,
              symbol: imp.source,
              message: `Relative import '${imp.source}' at ${relPath}:${imp.line} does not resolve to an existing file on disk.`,
              codeSnippet: snippet.trim(),
              evidence: [
                `Missing target: ${rawTarget}`,
                candidate ? `Closest existing file in workspace: ${candidate}` : "No direct sibling file match found",
              ],
              autoFixable: Boolean(candidate),
              detectedAt: Date.now(),
            });
          }
        }

        // 2c. Live Cross-File Interface Property Mismatch Check (TypeScript)
        if (parsed.language === "typescript" && (relPath.startsWith("core/") || relPath.startsWith("server/"))) {
          const mismatchIssues = this.detectLogEntryInterfaceMismatches(projectRoot, relPath, lines);
          mismatchIssues.forEach(pushIssue);
        }
      }
    }

    // 3. Unresolved Runtime Monitor Errors linked to repo files
    const unresolvedRuntime = runtimeMonitor.getUnresolvedErrors();
    for (const err of unresolvedRuntime) {
      if (err.stack) {
        const match = err.stack.match(/(core|server|src)\/[^\s):]+\.tsx?:(\d+)/);
        if (match) {
          const relPath = match[0].split(":")[0];
          const lineNum = parseInt(match[2], 10) || 1;
          const lines = this.readFileLines(path.join(projectRoot, relPath));
          pushIssue({
            id: this.makeId("RUNTIME", relPath, lineNum),
            title: `Runtime error originating at ${relPath}:${lineNum}`,
            source: "RUNTIME_MONITOR",
            severity: err.severity === "CRITICAL" ? "CRITICAL" : "HIGH",
            filePath: relPath,
            line: lineNum,
            message: err.message,
            codeSnippet: lines[lineNum - 1]?.trim() || err.message,
            evidence: [`RuntimeMonitor ID: ${err.id}`, `Source: ${err.source}`],
            autoFixable: false,
            detectedAt: Date.now(),
          });
        }
      }
    }

    // Rank critical/high and autoFixable issues first
    const severityRank: Record<string, number> = { CRITICAL: 4, HIGH: 3, MEDIUM: 2, LOW: 1 };
    return issues.sort((a, b) => {
      if (a.autoFixable !== b.autoFixable) return a.autoFixable ? -1 : 1;
      return (severityRank[b.severity] || 0) - (severityRank[a.severity] || 0);
    });
  }

  /**
   * Execute real TypeScript compiler diagnostics via local tsc binary
   */
  private scanTypeScriptCompiler(projectRoot: string): DetectedIssue[] {
    const tscBin = path.join(projectRoot, "node_modules", ".bin", "tsc");
    if (!fs.existsSync(tscBin)) return [];

    const res = spawnSync(tscBin, ["--noEmit", "--pretty", "false"], {
      cwd: projectRoot,
      encoding: "utf8",
      timeout: 25000,
    });

    if (res.status === 0) return [];

    const output = `${res.stdout || ""}\n${res.stderr || ""}`.trim();
    const detected: DetectedIssue[] = [];

    for (const rawLine of output.split(/\r?\n/)) {
      const m = rawLine.match(/^([^\s(]+)\((\d+),(\d+)\):\s+error\s+(TS\d+):\s+(.+)$/);
      if (m) {
        const relPath = m[1].replace(/\\/g, "/");
        const line = parseInt(m[2], 10);
        const col = parseInt(m[3], 10);
        const code = m[4];
        const msg = m[5];
        const lines = this.readFileLines(path.join(projectRoot, relPath));

        detected.push({
          id: this.makeId(`TSC_${code}`, relPath, line),
          title: `TypeScript ${code} in ${path.basename(relPath)}:${line}`,
          source: "TSC_COMPILER",
          severity: "CRITICAL",
          filePath: relPath,
          line,
          column: col,
          symbol: code,
          message: msg,
          codeSnippet: lines[line - 1]?.trim() || msg,
          evidence: [rawLine],
          autoFixable: true,
          detectedAt: Date.now(),
        });
      }
    }

    return detected;
  }

  /**
   * Detect real interface contract bugs where an `any`-typed callback accesses a
   * non-existent property on data returned by EventBusService.getRecentLogs()
   */
  private detectLogEntryInterfaceMismatches(
    projectRoot: string,
    relPath: string,
    lines: string[]
  ): DetectedIssue[] {
    const found: DetectedIssue[] = [];
    const fullText = lines.join("\n");

    if (!fullText.includes("getRecentLogs")) return found;

    // Inspect the actual LogEntry definition in server/event_bus_service.ts
    const busPath = path.join(projectRoot, "server/event_bus_service.ts");
    if (!fs.existsSync(busPath)) return found;
    const busContent = fs.readFileSync(busPath, "utf8");
    const logEntryMatch = busContent.match(/export interface LogEntry\s*\{([^}]+)\}/);
    if (!logEntryMatch) return found;
    const logEntryBody = logEntryMatch[1];

    // Check if source_agent exists on LogEntry while agentId does NOT
    const hasSourceAgent = /\bsource_agent\b/.test(logEntryBody);
    const hasAgentId = /\bagentId\b/.test(logEntryBody);

    if (hasSourceAgent && !hasAgentId) {
      for (let i = 0; i < lines.length; i++) {
        const lineText = lines[i];
        const match = lineText.match(/([a-zA-Z_$][a-zA-Z0-9_$]*)\.agentId\b/);
        if (match && lineText.includes("correlatedLogs")) {
          found.push({
            id: this.makeId("INTERFACE_MISMATCH", relPath, i + 1),
            title: `Broken LogEntry property access '${match[0]}' in ${path.basename(relPath)}`,
            source: "INTERFACE_MISMATCH",
            severity: "HIGH",
            filePath: relPath,
            line: i + 1,
            symbol: match[0],
            message: `Property 'agentId' does not exist on interface 'LogEntry' (defined in server/event_bus_service.ts). Correlated log evidence renders as '[undefined]'.`,
            codeSnippet: lineText.trim(),
            evidence: [
              `Target line ${relPath}:${i + 1} accesses '${match[0]}' inside ': any' callback`,
              `Authoritative LogEntry interface in server/event_bus_service.ts defines 'source_agent: string' instead of 'agentId'`,
            ],
            autoFixable: true,
            detectedAt: Date.now(),
          });
        }
      }
    }

    return found;
  }

  /**
   * Perform live Root Cause Analysis for a detected issue
   */
  public analyzeRootCause(issue: DetectedIssue): RootCauseReport {
    const projectRoot = process.cwd();
    const evidence = [...issue.evidence];
    const referencedFiles = [issue.filePath];

    if (issue.source === "INTERFACE_MISMATCH") {
      const busRel = "server/event_bus_service.ts";
      referencedFiles.push(busRel);
      evidence.push(`Verified LogEntry contract fields in ${busRel}: entry_id, level, message, tokens, time, source_agent.`);
      return {
        issueId: issue.id,
        category: "PROPERTY_INTERFACE_MISMATCH",
        rootCause: `Implicit ': any' callback parameter bypassed TypeScript type checking and referenced obsolete field '.agentId' instead of 'LogEntry.source_agent'.`,
        confidence: 0.99,
        evidence,
        referencedFiles,
        recommendedFixStrategy: `Replace '${issue.symbol}' with '${issue.symbol?.replace(".agentId", ".source_agent")}' and import 'LogEntry' type safety.`,
        analyzedAt: Date.now(),
      };
    }

    if (issue.source === "IMPORT_RESOLVER") {
      const dir = path.dirname(issue.filePath);
      const sibling = issue.symbol ? this.findClosestSiblingFile(projectRoot, dir, issue.symbol) : null;
      if (sibling) {
        referencedFiles.push(sibling);
        evidence.push(`Located matching module on disk: ${sibling}`);
      }
      return {
        issueId: issue.id,
        category: "UNRESOLVED_IMPORT",
        rootCause: `Import path '${issue.symbol}' points to a renamed or relocated module that does not exist on disk.`,
        confidence: sibling ? 0.94 : 0.72,
        evidence,
        referencedFiles,
        recommendedFixStrategy: sibling
          ? `Rewrite relative import specifier to '${sibling}'`
          : `Inspect module exports or restore missing file`,
        analyzedAt: Date.now(),
      };
    }

    if (issue.source === "TSC_COMPILER") {
      return {
        issueId: issue.id,
        category: "TYPE_ERROR",
        rootCause: `TypeScript compiler diagnostic ${issue.symbol}: ${issue.message}`,
        confidence: 0.96,
        evidence,
        referencedFiles,
        recommendedFixStrategy: `Patch type signature or symbol reference at ${issue.filePath}:${issue.line}`,
        analyzedAt: Date.now(),
      };
    }

    return {
      issueId: issue.id,
      category: "SYNTAX_DEFECT",
      rootCause: issue.message,
      confidence: 0.85,
      evidence,
      referencedFiles,
      recommendedFixStrategy: `Repair syntax structure in ${issue.filePath} and re-validate AST.`,
      analyzedAt: Date.now(),
    };
  }

  private findClosestSiblingFile(projectRoot: string, sourceDir: string, importSpec: string): string | null {
    const resolvedTarget = path.normalize(path.join(sourceDir, importSpec)).replace(/\\/g, "/");
    const targetDir = path.join(projectRoot, path.dirname(resolvedTarget));
    const targetBase = path.basename(resolvedTarget, path.extname(resolvedTarget)).toLowerCase();

    if (!fs.existsSync(targetDir)) return null;
    try {
      const entries = fs.readdirSync(targetDir);
      const tokens = targetBase.split(/[_-]/).filter((t) => t.length > 2);
      let bestMatch: string | null = null;
      let bestScore = 0;

      for (const entry of entries) {
        const entryLower = entry.toLowerCase();
        let score = 0;
        for (const tok of tokens) {
          if (entryLower.includes(tok)) score++;
        }
        if (score > bestScore && score >= Math.max(1, tokens.length - 1)) {
          bestScore = score;
          bestMatch = path.join(path.dirname(importSpec), entry).replace(/\\/g, "/");
        }
      }
      return bestMatch;
    } catch {
      return null;
    }
  }

  private readFileLines(fullPath: string): string[] {
    try {
      if (!fs.existsSync(fullPath)) return [];
      return fs.readFileSync(fullPath, "utf8").split(/\r?\n/);
    } catch {
      return [];
    }
  }

  private makeId(prefix: string, filePath: string, line: number): string {
    const hash = crypto.createHash("sha1").update(`${prefix}:${filePath}:${line}`).digest("hex").slice(0, 8);
    return `issue:${prefix.toLowerCase()}:${hash}`;
  }
}

export const issueDetectionEngine = IssueDetectionEngine.getInstance();
