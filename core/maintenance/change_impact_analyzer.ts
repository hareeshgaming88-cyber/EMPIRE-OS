// File: core/maintenance/change_impact_analyzer.ts
/**
 * Empire OS // Autonomous Software Maintenance Engine: Change Impact Analyzer
 *
 * Uses the live Repository Scanner and Knowledge Graph to trace direct callers,
 * transitive module dependencies, affected services, and targeted test suites
 * before any code patch is permitted to mutate disk.
 */

import fs from "fs";
import path from "path";
import { repoIntelligenceService } from "../repo_intelligence/repo_intelligence_service";
import { repositoryScanner } from "../repo_intelligence/repo_scanner";
import { knowledgeGraphEngine } from "../repo_intelligence/knowledge_graph";
import { ChangeImpactReport } from "./types";

const PROTECTED_PATHS = [
  ".git/",
  "node_modules/",
  "dist/",
  "data/empire_os.sqlite",
];

export class ChangeImpactAnalyzer {
  private static instance: ChangeImpactAnalyzer;

  private constructor() {}

  public static getInstance(): ChangeImpactAnalyzer {
    if (!ChangeImpactAnalyzer.instance) {
      ChangeImpactAnalyzer.instance = new ChangeImpactAnalyzer();
    }
    return ChangeImpactAnalyzer.instance;
  }

  /**
   * Compute full dependency blast radius and test coverage map for a target file
   */
  public async analyzeImpact(targetFile: string): Promise<ChangeImpactReport> {
    const normalizedTarget = targetFile.replace(/\\/g, "/");
    const scan = await repoIntelligenceService.scan(undefined, false);
    const targetModule = repositoryScanner.categorizeModule(normalizedTarget);
    const services = knowledgeGraphEngine.extractServices(scan);

    const directDependents: string[] = [];
    const affectedModulesSet = new Set<string>([targetModule]);
    const impactedTestSuitesSet = new Set<string>();

    const targetNoExt = normalizedTarget.replace(/\.(ts|tsx|js|jsx|dart)$/, "");

    for (const [relPath, parsed] of Object.entries(scan.files)) {
      if (relPath === normalizedTarget) continue;
      const dir = path.dirname(relPath);

      for (const imp of parsed.imports) {
        if (!imp.isRelative) continue;
        const resolved = path.normalize(path.join(dir, imp.source)).replace(/\\/g, "/");
        const resolvedNoExt = resolved.replace(/\.(ts|tsx|js|jsx|dart)$/, "");

        if (resolved === normalizedTarget || resolvedNoExt === targetNoExt) {
          directDependents.push(relPath);
          const depMod = repositoryScanner.categorizeModule(relPath);
          affectedModulesSet.add(depMod);

          if (relPath.startsWith("tests/") && relPath.endsWith(".ts")) {
            impactedTestSuitesSet.add(relPath);
          }
        }
      }
    }

    // Map module-specific test suites if direct test file import wasn't caught transitively
    const projectRoot = process.cwd();
    const moduleShort = targetModule.split(":").pop() || "";
    const candidateTestFile = `tests/${moduleShort}_suite.ts`;
    if (fs.existsSync(path.join(projectRoot, candidateTestFile))) {
      impactedTestSuitesSet.add(candidateTestFile);
    }

    // Always include repo_intelligence_suite when core or server is modified
    if (normalizedTarget.startsWith("core/repo_intelligence/") || normalizedTarget.startsWith("core/maintenance/")) {
      if (fs.existsSync(path.join(projectRoot, "tests/repo_intelligence_suite.ts"))) {
        impactedTestSuitesSet.add("tests/repo_intelligence_suite.ts");
      }
    }

    // Identify affected services
    const affectedServices = services
      .filter((srv) => {
        if (srv.file === normalizedTarget) return true;
        return directDependents.includes(srv.file);
      })
      .map((s) => s.name);

    // Compute blast radius score (0 - 100)
    const depWeight = Math.min(60, directDependents.length * 10);
    const modWeight = Math.min(25, (affectedModulesSet.size - 1) * 8);
    const srvWeight = Math.min(15, affectedServices.length * 5);
    const blastRadiusScore = Math.min(100, depWeight + modWeight + srvWeight);

    let riskLevel: ChangeImpactReport["riskLevel"] = "LOW";
    if (blastRadiusScore >= 70 || normalizedTarget === "server.ts") riskLevel = "CRITICAL";
    else if (blastRadiusScore >= 40) riskLevel = "HIGH";
    else if (blastRadiusScore >= 15) riskLevel = "MEDIUM";

    // Safety Gate Validation
    const safetyReasons: string[] = [];
    let safetyGatePassed = true;

    for (const prot of PROTECTED_PATHS) {
      if (normalizedTarget.includes(prot)) {
        safetyGatePassed = false;
        safetyReasons.push(`Target file '${normalizedTarget}' lies inside protected path '${prot}'.`);
      }
    }

    if (!fs.existsSync(path.join(projectRoot, normalizedTarget))) {
      safetyGatePassed = false;
      safetyReasons.push(`Target file '${normalizedTarget}' does not physically exist on disk.`);
    }

    if (safetyGatePassed) {
      safetyReasons.push(
        `Safety gate cleared: ${directDependents.length} direct dependents, ${impactedTestSuitesSet.size} mapped test suites, risk=${riskLevel}.`
      );
    }

    return {
      targetFile: normalizedTarget,
      targetModule,
      directDependents,
      transitiveModules: Array.from(affectedModulesSet),
      affectedServices,
      impactedTestSuites: Array.from(impactedTestSuitesSet),
      blastRadiusScore,
      riskLevel,
      safetyGatePassed,
      safetyReasons,
    };
  }
}

export const changeImpactAnalyzer = ChangeImpactAnalyzer.getInstance();
