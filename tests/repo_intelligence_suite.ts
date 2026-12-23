// File: tests/repo_intelligence_suite.ts
/**
 * Empire OS // Repository Intelligence Layer Verification Suite
 * 
 * Validates the Source Code Parser, Repository Scanner, Git Intelligence Engine,
 * Knowledge Graph, and AI Query Interface against the live Empire OS codebase.
 */

import { repoIntelligenceService } from "../core/repo_intelligence/repo_intelligence_service";
import { sourceCodeParser } from "../core/repo_intelligence/source_parser";
import { gitIntelligenceEngine } from "../core/repo_intelligence/git_intelligence";

export async function runRepoIntelligenceTestSuite(): Promise<boolean> {
  console.log("================================================================================");
  console.log("   EMPIRE OS // REPOSITORY INTELLIGENCE LAYER - LIVE VERIFICATION SUITE       ");
  console.log("================================================================================");

  let passedTests = 0;
  const totalTests = 5;

  try {
    // -------------------------------------------------------------------------
    // TEST 1: Source Code Parser Verification (TS, JS, Dart, JSON)
    // -------------------------------------------------------------------------
    console.log("\n[TEST 1] Testing Multi-Language Source Code Parser...");

    // Test 1a: TypeScript
    const tsSample = `
      import express, { Request, Response } from "express";
      import { EmpireKernel } from "./empire_kernel";

      export interface KernelConfig {
        heartbeatMs: number;
        secureMode: boolean;
      }

      export class NeuralController {
        private active: boolean = true;
        constructor(public config: KernelConfig) {}

        public async dispatchAction(actionName: string): Promise<boolean> {
          if (!this.active) return false;
          return true;
        }
      }
      export const defaultHeartbeat = 1000;
    `;
    const parsedTs = sourceCodeParser.parseFile("src/test_sample.ts", "src/test_sample.ts", tsSample);
    const hasTsImports = parsedTs.imports.length >= 2;
    const hasTsClass = parsedTs.symbols.some((s) => s.name === "NeuralController" && s.kind === "class");
    const hasTsInterface = parsedTs.symbols.some((s) => s.name === "KernelConfig" && s.kind === "interface");
    const hasTsExports = parsedTs.exports.length >= 3;

    if (!hasTsImports || !hasTsClass || !hasTsInterface || !hasTsExports) {
      throw new Error(`TypeScript parsing failed: imports=${parsedTs.imports.length}, symbols=${parsedTs.symbols.length}, exports=${parsedTs.exports.length}`);
    }
    console.log(`  ✓ TypeScript Parser: verified (${parsedTs.imports.length} imports, ${parsedTs.symbols.length} symbols, ${parsedTs.exports.length} exports, ${parsedTs.metrics.totalLines} lines)`);

    // Test 1b: JavaScript
    const jsSample = `
      const path = require("path");
      const { createServer } = require("http");

      function serveStaticFile(filePath) {
        return path.resolve(filePath);
      }
      module.exports = { serveStaticFile };
    `;
    const parsedJs = sourceCodeParser.parseFile("server/util.js", "server/util.js", jsSample);
    const hasJsImports = parsedJs.imports.length >= 2;
    const hasJsFunction = parsedJs.symbols.some((s) => s.name === "serveStaticFile" && s.kind === "function");

    if (!hasJsImports || !hasJsFunction) {
      throw new Error(`JavaScript parsing failed: imports=${parsedJs.imports.length}, symbols=${parsedJs.symbols.length}`);
    }
    console.log(`  ✓ JavaScript Parser: verified (${parsedJs.imports.length} imports, ${parsedJs.symbols.length} symbols)`);

    // Test 1c: Dart
    const dartSample = `
      import 'package:flutter/material.dart';
      import 'models/expense.dart';

      class ExpenseDashboard extends StatelessWidget {
        const ExpenseDashboard({Key? key}) : super(key: key);

        @override
        Widget build(BuildContext context) {
          return MaterialApp(home: Scaffold(body: Container()));
        }
      }

      void main() {
        runApp(const ExpenseDashboard());
      }
    `;
    const parsedDart = sourceCodeParser.parseFile("lib/main.dart", "lib/main.dart", dartSample);
    const hasDartImports = parsedDart.imports.length === 2 && parsedDart.imports.some((i) => i.isExternal);
    const hasDartWidget = parsedDart.symbols.some((s) => s.name === "ExpenseDashboard" && s.kind === "widget");
    const hasDartMain = parsedDart.symbols.some((s) => s.name === "main" && s.kind === "function");

    if (!hasDartImports || !hasDartWidget || !hasDartMain) {
      throw new Error(`Dart parsing failed: imports=${parsedDart.imports.length}, symbols=${parsedDart.symbols.length}`);
    }
    console.log(`  ✓ Dart Parser: verified (${parsedDart.imports.length} imports, ${parsedDart.symbols.length} symbols, Widget & main detected)`);

    // Test 1d: JSON
    const jsonSample = `
      {
        "name": "empire-kernel",
        "version": "1.0.0",
        "dependencies": {
          "express": "^4.21.2",
          "@google/genai": "^2.4.0"
        }
      }
    `;
    const parsedJson = sourceCodeParser.parseFile("package.json", "package.json", jsonSample);
    const hasJsonDeps = parsedJson.imports.some((i) => i.source === "express") && parsedJson.imports.some((i) => i.source === "@google/genai");

    if (!hasJsonDeps || parsedJson.errors.length > 0) {
      throw new Error(`JSON parsing failed: deps=${parsedJson.imports.length}, errors=${parsedJson.errors.length}`);
    }
    console.log(`  ✓ JSON Parser: verified (${parsedJson.imports.length} package dependencies extracted)`);
    passedTests++;

    // -------------------------------------------------------------------------
    // TEST 2: Live Repository Scanner
    // -------------------------------------------------------------------------
    console.log("\n[TEST 2] Testing Live Repository Scanner...");
    const scanResult = await repoIntelligenceService.scan(undefined, true);

    if (scanResult.totalFiles < 20 || scanResult.totalLinesOfCode < 1000) {
      throw new Error(`Scan result too small: ${scanResult.totalFiles} files, ${scanResult.totalLinesOfCode} LOC`);
    }

    const moduleCount = Object.keys(scanResult.modules).length;
    if (moduleCount < 5) {
      throw new Error(`Expected at least 5 modules, got ${moduleCount}`);
    }

    console.log(`  ✓ Scan Complete in ${scanResult.durationMs}ms`);
    console.log(`  ✓ Total Files Indexed: ${scanResult.totalFiles}`);
    console.log(`  ✓ Total Lines of Code: ${scanResult.totalLinesOfCode.toLocaleString()} LOC`);
    console.log(`  ✓ Total Size: ${(scanResult.totalSizeBytes / 1024 / 1024).toFixed(2)} MB`);
    console.log(`  ✓ Modules Identified: ${moduleCount}`);
    for (const [modId, mod] of Object.entries(scanResult.modules).slice(0, 6)) {
      console.log(`    - ${modId}: ${mod.fileCount} files, ${mod.totalLinesOfCode} LOC, primary: ${mod.primaryLanguage}`);
    }
    passedTests++;

    // -------------------------------------------------------------------------
    // TEST 3: Live Git Intelligence Engine
    // -------------------------------------------------------------------------
    console.log("\n[TEST 3] Testing Live Git Intelligence Engine...");
    const gitInfo = gitIntelligenceEngine.getGitStatus();

    if (!gitInfo.isGitRepo) {
      throw new Error("Git repository not detected!");
    }
    if (!gitInfo.branch || gitInfo.branch === "unknown") {
      throw new Error("Git branch could not be resolved!");
    }
    if (gitInfo.commits.length === 0) {
      throw new Error("No git commits found in history!");
    }

    console.log(`  ✓ Git Repository: verified`);
    console.log(`  ✓ Active Branch: ${gitInfo.branch}`);
    console.log(`  ✓ Head Commit: ${gitInfo.currentCommit.substring(0, 7)}`);
    console.log(`  ✓ Commit Count: ${gitInfo.totalCommits}`);
    console.log(`  ✓ Recent Commit: "${gitInfo.commits[0].subject}" by ${gitInfo.commits[0].author}`);
    console.log(`  ✓ Working Tree Status: ${gitInfo.changedFiles.length} files changed`);
    passedTests++;

    // -------------------------------------------------------------------------
    // TEST 4: Knowledge Graph & Dependency Mapping
    // -------------------------------------------------------------------------
    console.log("\n[TEST 4] Testing Knowledge Graph & Topological Dependencies...");
    const graphData = await repoIntelligenceService.getKnowledgeGraph();

    if (graphData.nodes.length < 20 || graphData.edges.length < 10) {
      throw new Error(`Knowledge graph deficient: ${graphData.nodes.length} nodes, ${graphData.edges.length} edges`);
    }

    const serviceNodes = graphData.nodes.filter((n) => n.type === "service");
    const moduleNodes = graphData.nodes.filter((n) => n.type === "module");

    if (serviceNodes.length < 5) {
      throw new Error(`Expected at least 5 service nodes, found ${serviceNodes.length}`);
    }

    console.log(`  ✓ Graph Nodes: ${graphData.nodes.length} (Modules: ${moduleNodes.length}, Services: ${serviceNodes.length})`);
    console.log(`  ✓ Graph Edges: ${graphData.edges.length} connections (density: ${graphData.metrics.density})`);
    console.log(`  ✓ Circular Dependencies Detected: ${graphData.metrics.circularDependencies.length}`);
    console.log(`  ✓ Top Hub Nodes:`);
    for (const hub of graphData.metrics.topHubs.slice(0, 4)) {
      console.log(`    - ${hub.id} (in-degree: ${hub.inDegree}, out-degree: ${hub.outDegree})`);
    }
    passedTests++;

    // -------------------------------------------------------------------------
    // TEST 5: AI Query Interface - Self-Review Proof
    // -------------------------------------------------------------------------
    console.log("\n[TEST 5] Testing AI Query Interface: 'Review the repository'...");
    const reviewReport = await repoIntelligenceService.selfReview(true);

    if (!reviewReport.services || reviewReport.services.length === 0) {
      throw new Error("Self-review missing 'services' payload!");
    }
    if (!reviewReport.modules || reviewReport.modules.length === 0) {
      throw new Error("Self-review missing 'modules' payload!");
    }
    if (!reviewReport.dependencies || !reviewReport.dependencies.internalModuleMatrix) {
      throw new Error("Self-review missing 'dependencies' payload!");
    }
    if (!reviewReport.activeProblems || !reviewReport.activeProblems.bugs || !reviewReport.activeProblems.bottlenecks) {
      throw new Error("Self-review missing 'activeProblems' payload!");
    }
    if (!reviewReport.improvementOpportunities || reviewReport.improvementOpportunities.length === 0) {
      throw new Error("Self-review missing 'improvementOpportunities' payload!");
    }

    console.log(`  ✓ Codebase Health Score: ${reviewReport.summary.healthScore}/100`);
    console.log(`  ✓ Discovered Services: ${reviewReport.services.length}`);
    console.log(`  ✓ Identified Modules: ${reviewReport.modules.length}`);
    console.log(`  ✓ Tracked Dependencies: ${reviewReport.dependencies.internalModuleMatrix.length} internal links, ${reviewReport.dependencies.externalPackages.length} external packages`);
    console.log(`  ✓ Active Problems Identified:`);
    console.log(`    - Bugs / Hazards: ${reviewReport.activeProblems.bugs.length}`);
    console.log(`    - Bottlenecks: ${reviewReport.activeProblems.bottlenecks.length}`);
    console.log(`    - Tech Debt: ${reviewReport.activeProblems.techDebt.length}`);
    console.log(`  ✓ Improvement Opportunities: ${reviewReport.improvementOpportunities.length}`);

    passedTests++;

    console.log("\n================================================================================");
    console.log(`   REPOSITORY INTELLIGENCE VERIFIED: ${passedTests}/${totalTests} TESTS PASSED`);
    console.log("================================================================================");
    return true;
  } catch (err: any) {
    console.error(`\n❌ TEST SUITE FAILURE: ${err.message}`);
    if (err.stack) console.error(err.stack);
    return false;
  }
}

// Allow direct CLI execution: tsx tests/repo_intelligence_suite.ts
const isDirectCli =
  typeof process !== "undefined" &&
  Array.isArray(process.argv) &&
  Boolean(process.argv[1] && process.argv[1].endsWith("repo_intelligence_suite.ts"));

if (isDirectCli) {
  runRepoIntelligenceTestSuite().then((success) => {
    process.exit(success ? 0 : 1);
  });
}
