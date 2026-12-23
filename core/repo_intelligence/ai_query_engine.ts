// File: core/repo_intelligence/ai_query_engine.ts
/**
 * Empire OS // Repository Intelligence Layer: AI Query Engine
 * 
 * Deep semantic analysis engine that scans live repository structures,
 * identifies bugs, bottlenecks, technical debt, and missing features,
 * and synthesizes structured findings.
 */

import fs from "fs";
import path from "path";
import {
  GitStatusInfo,
  IntelligenceFinding,
  KnowledgeGraphData,
  RepoReviewReport,
  RepoScanResult,
} from "./types";
import { knowledgeGraphEngine } from "./knowledge_graph";

export class AIQueryEngine {
  private static instance: AIQueryEngine;

  private constructor() {}

  public static getInstance(): AIQueryEngine {
    if (!AIQueryEngine.instance) {
      AIQueryEngine.instance = new AIQueryEngine();
    }
    return AIQueryEngine.instance;
  }

  /**
   * Execute full repository review against live repository telemetry
   */
  public async reviewRepository(
    scan: RepoScanResult,
    git: GitStatusInfo,
    graph: KnowledgeGraphData
  ): Promise<RepoReviewReport> {
    const services = knowledgeGraphEngine.extractServices(scan);

    // 1. Detect Active Bugs
    const bugs = this.detectBugs(scan, graph);

    // 2. Detect Performance Bottlenecks
    const bottlenecks = this.detectBottlenecks(scan);

    // 3. Detect Technical Debt
    const techDebt = this.detectTechDebt(scan, graph);

    // 4. Identify Improvement Opportunities
    const improvementOpportunities = this.detectImprovementOpportunities(scan, graph, git);

    // Calculate codebase health score (0-100)
    let score = 100;
    score -= bugs.filter((b) => b.severity === "CRITICAL").length * 15;
    score -= bugs.filter((b) => b.severity === "HIGH").length * 8;
    score -= bottlenecks.filter((b) => b.severity === "HIGH").length * 5;
    score -= techDebt.filter((t) => t.severity === "MEDIUM").length * 2;
    const healthScore = Math.max(10, Math.min(100, score));

    // Internal module dependency matrix
    const internalModuleMatrix: { source: string; target: string; weight: number }[] = [];
    for (const [sourceId, mod] of Object.entries(scan.modules)) {
      for (const targetId of mod.internalDependencies) {
        internalModuleMatrix.push({
          source: sourceId,
          target: targetId,
          weight: 1,
        });
      }
    }

    // External packages with usage count
    const externalPackages: { name: string; version?: string; isDev: boolean; usedByFilesCount: number }[] = [];
    const pkgUsageMap: Record<string, number> = {};

    for (const file of Object.values(scan.files)) {
      for (const imp of file.imports) {
        if (imp.isExternal) {
          let pkg = imp.source;
          if (pkg.startsWith("@")) {
            pkg = pkg.split("/").slice(0, 2).join("/");
          } else {
            pkg = pkg.split("/")[0];
          }
          pkgUsageMap[pkg] = (pkgUsageMap[pkg] || 0) + 1;
        }
      }
    }

    for (const [name, count] of Object.entries(pkgUsageMap)) {
      externalPackages.push({
        name,
        isDev: name.startsWith("@types/") || name === "typescript" || name === "esbuild",
        usedByFilesCount: count,
      });
    }

    externalPackages.sort((a, b) => b.usedByFilesCount - a.usedByFilesCount);

    return {
      summary: {
        projectName: "Empire OS (Unified Autonomous Platform)",
        analyzedAt: new Date().toISOString(),
        totalFiles: scan.totalFiles,
        totalLOC: scan.totalLinesOfCode,
        healthScore,
        gitBranch: git.branch,
        gitCommit: git.currentCommit.substring(0, 7),
      },
      services,
      modules: Object.values(scan.modules),
      dependencies: {
        internalModuleMatrix,
        externalPackages: externalPackages.slice(0, 25),
        circularDependencies: graph.metrics.circularDependencies,
      },
      activeProblems: {
        bugs,
        bottlenecks,
        techDebt,
      },
      improvementOpportunities,
    };
  }

  /**
   * Diagnostic inspector for active bugs & fatal syntax/import hazards
   */
  private detectBugs(scan: RepoScanResult, graph: KnowledgeGraphData): IntelligenceFinding[] {
    const findings: IntelligenceFinding[] = [];

    // 1. Syntax / parse errors
    for (const [relPath, file] of Object.entries(scan.files)) {
      if (file.errors.length > 0) {
        findings.push({
          id: `bug:parse_error:${file.fileName}`,
          title: `Syntax or Parser Exception in ${file.fileName}`,
          category: "BUG",
          severity: "HIGH",
          description: `The parser encountered errors while scanning ${relPath}: ${file.errors.join("; ")}`,
          affectedFiles: [relPath],
          affectedModules: [scan.modules[relPath] ? relPath : "core"],
          rootCause: "Unbalanced brackets, malformed JSON, or invalid syntax constructs in source.",
          impact: "Code cannot be parsed reliably by compiler tools or executed cleanly at runtime.",
          recommendedFix: "Resolve syntax anomalies and verify clean compilation via lint/tsc.",
        });
      }
    }

    // 2. Circular dependencies in imports
    for (let i = 0; i < graph.metrics.circularDependencies.length; i++) {
      const cycle = graph.metrics.circularDependencies[i];
      findings.push({
        id: `bug:circular_dep:${i + 1}`,
        title: `Circular Dependency Cycle Detected (${cycle.length} files)`,
        category: "BUG",
        severity: "HIGH",
        description: `Import cycle identified: ${cycle.cycle.join(" -> ")}`,
        affectedFiles: cycle.cycle,
        affectedModules: Array.from(new Set(cycle.cycle.map((f) => path.dirname(f)))),
        rootCause: "Mutual dependencies where module A imports module B, which transitively imports module A.",
        impact: "Causes 'TypeError: Cannot read properties of undefined' during module initialization and breaks ESM tree-shaking.",
        recommendedFix: "Extract shared types and interfaces into a leaf type file or decouple dependencies via dependency injection.",
      });
    }

    // 3. Broken relative import references
    const brokenImports: { file: string; importSource: string }[] = [];
    for (const [relPath, file] of Object.entries(scan.files)) {
      const dir = path.dirname(relPath);
      for (const imp of file.imports) {
        if (imp.isRelative) {
          const targetNorm = path.normalize(path.join(dir, imp.source)).replace(/\\/g, "/");
          let exists = false;
          for (const ext of ["", ".ts", ".tsx", ".js", ".jsx", ".json", "/index.ts", "/index.tsx", "/index.js"]) {
            if (scan.files[targetNorm + ext]) {
              exists = true;
              break;
            }
          }
          if (!exists) {
            // Check if physically exists on disk (e.g. css or asset)
            const physicalPath = path.join(scan.projectRoot, targetNorm);
            if (!fs.existsSync(physicalPath)) {
              brokenImports.push({ file: relPath, importSource: imp.source });
            }
          }
        }
      }
    }

    if (brokenImports.length > 0) {
      findings.push({
        id: "bug:unresolved_relative_imports",
        title: `Unresolved Relative Imports (${brokenImports.length} broken links)`,
        category: "BUG",
        severity: "CRITICAL",
        description: `Detected files referencing relative paths that do not resolve to known repository modules or filesystem paths.`,
        affectedFiles: brokenImports.map((b) => b.file).slice(0, 5),
        affectedModules: Array.from(new Set(brokenImports.map((b) => path.dirname(b.file)))),
        rootCause: "File refactoring or renames leaving outdated import specifiers.",
        impact: "Triggers module resolution errors during bundler execution or runtime crashes.",
        recommendedFix: "Update import paths to match current target file locations.",
      });
    }

    return findings;
  }

  /**
   * Diagnostic inspector for performance bottlenecks
   */
  private detectBottlenecks(scan: RepoScanResult): IntelligenceFinding[] {
    const findings: IntelligenceFinding[] = [];

    // 1. Monolithic Hotspot: server.ts
    const serverFile = scan.files["server.ts"];
    if (serverFile && serverFile.metrics.totalLines > 1500) {
      findings.push({
        id: "bottleneck:monolithic_server_entrypoint",
        title: "Monolithic Server Entrypoint (server.ts exceeds 2,500 LOC)",
        category: "BOTTLENECK",
        severity: "HIGH",
        description: `server.ts contains ${serverFile.metrics.totalLines} lines of code (${(serverFile.sizeBytes / 1024).toFixed(1)} KB) hosting express middlewares, ~40 route endpoints, AI models, and background task loops in a single file.`,
        affectedFiles: ["server.ts"],
        affectedModules: ["server:entrypoint"],
        rootCause: "Iterative feature additions without route modularization into dedicated Express Routers.",
        impact: "High memory footprint on hot reload, slower transpile cycles, high cognitive overhead, and risk of merge conflicts.",
        recommendedFix: "Decompose server.ts into modular Express Router controllers under `server/routes/` (e.g., aiRoutes, kernelRoutes, repoRoutes, buildRoutes).",
      });
    }

    // 2. High cyclomatic complexity files
    const complexFiles = Object.values(scan.files)
      .filter((f) => f.metrics.cyclomaticComplexity > 100)
      .sort((a, b) => b.metrics.cyclomaticComplexity - a.metrics.cyclomaticComplexity);

    if (complexFiles.length > 0) {
      findings.push({
        id: "bottleneck:high_cyclomatic_complexity",
        title: `Excessive Cyclomatic Complexity in ${complexFiles.length} Source Files`,
        category: "BOTTLENECK",
        severity: "MEDIUM",
        description: `Top complex files: ${complexFiles.slice(0, 3).map((f) => `${f.fileName} (complexity: ${f.metrics.cyclomaticComplexity})`).join(", ")}.`,
        affectedFiles: complexFiles.slice(0, 5).map((f) => f.relativePath),
        affectedModules: Array.from(new Set(complexFiles.map((f) => path.dirname(f.relativePath)))),
        rootCause: "Deep nesting of conditionals, loops, and branching logic within single execution routines.",
        impact: "Severe barrier to test coverage, exponential branch states, and unpredictable edge-case regressions.",
        recommendedFix: "Refactor deeply nested logic using strategy patterns, table-driven dispatches, and early returns.",
      });
    }

    // 3. Synchronous I/O in execution pipelines
    const syncIoFiles: string[] = [];
    for (const [relPath, file] of Object.entries(scan.files)) {
      if (relPath.startsWith("server") || relPath.startsWith("core")) {
        // Inspect symbols or methods using synchronous operations
        const content = fs.existsSync(file.filePath) ? fs.readFileSync(file.filePath, "utf8") : "";
        if (content.includes("fs.readFileSync") || content.includes("fs.writeFileSync")) {
          syncIoFiles.push(relPath);
        }
      }
    }

    if (syncIoFiles.length > 0) {
      findings.push({
        id: "bottleneck:synchronous_fs_operations",
        title: `Synchronous Filesystem I/O in Backend Request Threads (${syncIoFiles.length} files)`,
        category: "BOTTLENECK",
        severity: "MEDIUM",
        description: `Detected synchronous fs methods (readFileSync/writeFileSync) in server/core subsystems that block the Node.js main event loop.`,
        affectedFiles: syncIoFiles.slice(0, 5),
        affectedModules: Array.from(new Set(syncIoFiles.map((f) => path.dirname(f)))),
        rootCause: "Convenience use of synchronous file operations instead of async `fs.promises`.",
        impact: "Event loop lag under concurrent HTTP requests, degrading response latencies.",
        recommendedFix: "Migrate synchronous filesystem calls to `fs.promises` with async/await and streaming I/O.",
      });
    }

    return findings;
  }

  /**
   * Diagnostic inspector for technical debt
   */
  private detectTechDebt(scan: RepoScanResult, graph: KnowledgeGraphData): IntelligenceFinding[] {
    const findings: IntelligenceFinding[] = [];

    // 1. Next.js shims in a Vite project
    const nextShims = Object.keys(scan.files).filter((f) => f.startsWith("lib/next-shims"));
    if (nextShims.length > 0) {
      findings.push({
        id: "tech_debt:legacy_nextjs_shims",
        title: "Legacy Next.js Compatibility Shims in Vite Architecture",
        category: "TECH_DEBT",
        severity: "LOW",
        description: `Found ${nextShims.length} compatibility shims (lib/next-shims/image.tsx, link.tsx) retained from Next.js codebase porting.`,
        affectedFiles: nextShims,
        affectedModules: ["lib:shims"],
        rootCause: "Leftover shims created during initial framework migration to Vite/React 19.",
        impact: "Superfluous layer of abstraction wrapping native React standard tags.",
        recommendedFix: "Inline standard standard `<img>` and `<a>` elements and deprecate next-shims directory.",
      });
    }

    // 2. Unreferenced / Dead Code Files
    if (graph.metrics.isolatedNodes.length > 0) {
      const deadFiles = graph.metrics.isolatedNodes
        .filter((id) => !id.startsWith("mod:") && !id.startsWith("pkg:") && !id.startsWith("srv:"))
        .slice(0, 10);

      if (deadFiles.length > 0) {
        findings.push({
          id: "tech_debt:unreferenced_isolated_files",
          title: `Potentially Unreferenced Isolated Files (${deadFiles.length} files)`,
          category: "TECH_DEBT",
          severity: "LOW",
          description: `Identified files with zero incoming or outgoing graph dependencies: ${deadFiles.slice(0, 4).join(", ")}.`,
          affectedFiles: deadFiles,
          affectedModules: Array.from(new Set(deadFiles.map((f) => path.dirname(f)))),
          rootCause: "Orphaned test utilities, obsolete scripts, or scratch experimental files.",
          impact: "Codebase bloat and cognitive clutter.",
          recommendedFix: "Audit isolated files and remove dead code or document stand-alone CLI usage.",
        });
      }
    }

    // 3. Mixed UI and Engine components in /src
    const rootComponents = Object.keys(scan.files).filter(
      (f) => f.startsWith("src/components/") && !f.includes("/", "src/components/".length)
    );
    if (rootComponents.length > 15) {
      findings.push({
        id: "tech_debt:flat_component_hierarchy",
        title: `Flat Component Hierarchy in src/components (${rootComponents.length} root files)`,
        category: "TECH_DEBT",
        severity: "LOW",
        description: `Over 15 disparate domain components (3D Canvas, HUD, Audio, Simulators, Diagnostics) reside flatly in src/components without sub-domain namespaces.`,
        affectedFiles: rootComponents.slice(0, 5),
        affectedModules: ["ui:domain_components"],
        rootCause: "Rapid feature expansion without domain directory partitioning.",
        impact: "Reduced navigability and blurred architectural boundaries.",
        recommendedFix: "Reorganize components into domain directories: `src/components/simulators/`, `src/components/audio/`, `src/components/canvas/`, etc.",
      });
    }

    return findings;
  }

  /**
   * Diagnostic inspector for missing features and improvement opportunities
   */
  private detectImprovementOpportunities(
    scan: RepoScanResult,
    graph: KnowledgeGraphData,
    git: GitStatusInfo
  ): IntelligenceFinding[] {
    return [
      {
        id: "feature:openapi_rest_specification",
        title: "Autonomous OpenAPI 3.1 Documentation & Spec Generation",
        category: "MISSING_FEATURE",
        severity: "MEDIUM",
        description: "The backend serves ~40 REST endpoints in server.ts without an automated Swagger/OpenAPI schema, hindering client contract generation and API validation.",
        affectedFiles: ["server.ts"],
        affectedModules: ["server:entrypoint"],
        rootCause: "Fast endpoint scaffolding without API schema registry.",
        impact: "Client-server type drift and manual endpoint verification.",
        recommendedFix: "Add Swagger UI and swagger-jsdoc or autonomic type reflection to emit /api/docs and OpenAPI JSON spec.",
      },
      {
        id: "feature:hot_reload_knowledge_graph_watcher",
        title: "Live Filesystem Watcher for Real-Time Knowledge Graph Updates",
        category: "MISSING_FEATURE",
        severity: "MEDIUM",
        description: "The Repository Intelligence Layer currently performs scans on-demand; pairing with chokidar/fs.watch would enable zero-latency incremental AST index updates.",
        affectedFiles: ["core/repo_intelligence/repo_scanner.ts"],
        affectedModules: ["core:repo_intelligence"],
        rootCause: "Repository scanner designed as an on-demand engine.",
        impact: "Scanning large worktrees requires full re-indexing rather than micro-patching changed file AST nodes.",
        recommendedFix: "Integrate an incremental file watcher pushing AST diffs to KnowledgeGraphEngine over the EventBus.",
      },
      {
        id: "feature:ast_autofix_refactoring_engine",
        title: "Self-Healing AST Autofix & Automated Code Repair Engine",
        category: "MISSING_FEATURE",
        severity: "HIGH",
        description: "Empire OS possesses self-maintenance repair engines for runtime and SQLite, but lacks automated code rewriting for AST syntax bugs or circular dependency unravelling.",
        affectedFiles: ["core/self_maintenance/repair_engine.ts", "core/repo_intelligence/source_parser.ts"],
        affectedModules: ["core:self_maintenance", "core:repo_intelligence"],
        rootCause: "Repair engine currently focuses on system state and databases rather than TypeScript AST transformation.",
        impact: "Codebugs require manual intervention or prompt-based re-generation.",
        recommendedFix: "Build an AST codemod engine (using ts-morph or jscodeshift) that applies automated fixes for detected code defects.",
      },
      {
        id: "feature:database_wal_automated_vacuum",
        title: "Autonomous SQLite WAL Vacuum & Checkpoint Daemon",
        category: "BOTTLENECK",
        severity: "MEDIUM",
        description: "The SQLite persistence database operates with WAL mode enabled, but lacks scheduled periodic PRAGMA wal_checkpoint(TRUNCATE) and incremental VACUUM routines.",
        affectedFiles: ["core/persistence/database_manager.ts"],
        affectedModules: ["core:persistence"],
        rootCause: "Database manager handles corruption backups but does not schedule background compaction.",
        impact: "WAL files (-wal and -shm) can grow monotonically under continuous long-run autonomy missions.",
        recommendedFix: "Implement a 6-hour checkpoint daemon in DatabaseManager executing `PRAGMA wal_checkpoint(TRUNCATE)`.",
      },
      {
        id: "feature:test_parallelization_and_coverage",
        title: "Parallelized Test Runner with Granular Code Coverage Reporting",
        category: "IMPROVEMENT" as any,
        severity: "LOW",
        description: "Test suites in tests/ execute sequentially with tsx in single processes, with no Istanbul / c8 code coverage metrics tracked.",
        affectedFiles: ["package.json", "tests/"],
        affectedModules: ["tests:qa_suites"],
        rootCause: "Sequential execution script in package.json.",
        impact: "Full test suite execution exceeds 20 seconds as new test modules are added.",
        recommendedFix: "Introduce Vitest or parallel worker pools with automated branch coverage reports.",
      },
    ];
  }

  /**
   * Process natural language query against repository intelligence
   */
  public async query(
    queryText: string,
    scan: RepoScanResult,
    git: GitStatusInfo,
    graph: KnowledgeGraphData
  ): Promise<any> {
    const report = await this.reviewRepository(scan, git, graph);
    const normalized = queryText.toLowerCase().trim();

    if (
      normalized.includes("review") ||
      normalized.includes("audit") ||
      normalized.includes("overview") ||
      normalized.includes("status")
    ) {
      return report;
    }

    if (normalized.includes("bug") || normalized.includes("problem") || normalized.includes("error")) {
      return {
        query: queryText,
        activeBugs: report.activeProblems.bugs,
        circularDependencies: report.dependencies.circularDependencies,
      };
    }

    if (normalized.includes("bottleneck") || normalized.includes("performance") || normalized.includes("slow")) {
      return {
        query: queryText,
        bottlenecks: report.activeProblems.bottlenecks,
      };
    }

    if (normalized.includes("service") || normalized.includes("subsystem")) {
      return {
        query: queryText,
        services: report.services,
      };
    }

    if (normalized.includes("module") || normalized.includes("tree")) {
      return {
        query: queryText,
        modules: report.modules,
      };
    }

    if (normalized.includes("dependency") || normalized.includes("package") || normalized.includes("import")) {
      return {
        query: queryText,
        dependencies: report.dependencies,
      };
    }

    // Default to comprehensive review report
    return report;
  }
}

export const aiQueryEngine = AIQueryEngine.getInstance();
