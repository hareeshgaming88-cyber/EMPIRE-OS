// File: core/repo_intelligence/repo_intelligence_service.ts
/**
 * Empire OS // Repository Intelligence Layer: Central Coordinator Service
 * 
 * Master facade uniting the Source Parser, Repository Scanner, Git Intelligence Engine,
 * Knowledge Graph, and AI Query Interface. Provides live, unsimulated self-reflection
 * of the entire Empire OS codebase.
 */

import fs from "fs";
import path from "path";
import { sourceCodeParser, SourceCodeParser } from "./source_parser";
import { repositoryScanner, RepositoryScanner } from "./repo_scanner";
import { gitIntelligenceEngine, GitIntelligenceEngine } from "./git_intelligence";
import { knowledgeGraphEngine, KnowledgeGraphEngine } from "./knowledge_graph";
import { aiQueryEngine, AIQueryEngine } from "./ai_query_engine";
import {
  GitStatusInfo,
  KnowledgeGraphData,
  RepoReviewReport,
  RepoScanResult,
} from "./types";
import { eventBusService, LogLevel } from "../../server/event_bus_service";

export interface RepoRuntimeStatusSummary {
  mounted: boolean;
  initialized: boolean;
  projectRoot: string;
  packageJsonDetected: boolean;
  totalFiles: number;
  totalLinesOfCode: number;
  modulesCount: number;
  servicesCount: number;
  lastScanTimestamp: number | null;
}

export class RepoIntelligenceService {
  private static instance: RepoIntelligenceService;

  private parser: SourceCodeParser;
  private scanner: RepositoryScanner;
  private gitEngine: GitIntelligenceEngine;
  private graphEngine: KnowledgeGraphEngine;
  private queryEngine: AIQueryEngine;

  private projectRoot: string;
  private initialized: boolean = false;
  private cachedScan: RepoScanResult | null = null;
  private cachedGraph: KnowledgeGraphData | null = null;
  private cachedGit: GitStatusInfo | null = null;
  private lastReview: RepoReviewReport | null = null;

  private constructor() {
    this.parser = sourceCodeParser;
    this.scanner = repositoryScanner;
    this.gitEngine = gitIntelligenceEngine;
    this.graphEngine = knowledgeGraphEngine;
    this.queryEngine = aiQueryEngine;
    this.projectRoot = this.resolveProjectRoot();
  }

  public static getInstance(): RepoIntelligenceService {
    if (!RepoIntelligenceService.instance) {
      RepoIntelligenceService.instance = new RepoIntelligenceService();
    }
    return RepoIntelligenceService.instance;
  }

  /**
   * Resolve canonical repository root (verifying package.json presence)
   */
  private resolveProjectRoot(explicitRoot?: string): string {
    const candidates = [
      explicitRoot,
      process.env.EMPIRE_REPO_ROOT,
      process.cwd(),
      path.resolve(process.cwd(), ".."),
      "/app/applet",
    ].filter((c): c is string => Boolean(c));

    for (const candidate of candidates) {
      const resolved = path.resolve(candidate);
      if (fs.existsSync(path.join(resolved, "package.json"))) {
        return resolved;
      }
    }

    return path.resolve(explicitRoot || process.cwd());
  }

  public getProjectRoot(): string {
    return this.projectRoot;
  }

  public hasPackageJson(): boolean {
    return fs.existsSync(path.join(this.projectRoot, "package.json"));
  }

  public isMounted(): boolean {
    return this.initialized && this.cachedScan !== null && this.cachedScan.totalFiles > 0;
  }

  public getStatusSummary(): RepoRuntimeStatusSummary {
    const services = this.cachedScan ? this.graphEngine.extractServices(this.cachedScan) : [];
    return {
      mounted: this.isMounted(),
      initialized: this.initialized,
      projectRoot: this.projectRoot,
      packageJsonDetected: this.hasPackageJson(),
      totalFiles: this.cachedScan?.totalFiles || 0,
      totalLinesOfCode: this.cachedScan?.totalLinesOfCode || 0,
      modulesCount: this.cachedScan ? Object.keys(this.cachedScan.modules).length : 0,
      servicesCount: services.length,
      lastScanTimestamp: this.cachedScan?.scanTimestamp || null,
    };
  }

  /**
   * Kernel-called boot initialization: mounts repository root and runs initial live scan
   */
  public async initialize(projectRoot?: string): Promise<RepoScanResult> {
    this.projectRoot = this.resolveProjectRoot(projectRoot);
    const scan = await this.scan(this.projectRoot, true);
    this.initialized = true;
    return scan;
  }

  /**
   * Run live repository scan
   */
  public async scan(projectRoot?: string, forceFresh = false): Promise<RepoScanResult> {
    const targetRoot = projectRoot ? this.resolveProjectRoot(projectRoot) : this.projectRoot;
    this.projectRoot = targetRoot;

    if (this.cachedScan && !forceFresh && this.cachedScan.projectRoot === targetRoot) {
      return this.cachedScan;
    }

    eventBusService.emitLog({
      level: LogLevel.INFO,
      message: `[REPO_INTELLIGENCE] Starting live repository filesystem scan at '${targetRoot}'...`,
      source_agent: "repo_intelligence",
    });

    this.cachedScan = await this.scanner.scan({ projectRoot: targetRoot });
    this.cachedGraph = this.graphEngine.buildKnowledgeGraph(this.cachedScan);
    this.cachedGit = this.gitEngine.getGitStatus(targetRoot);
    this.initialized = true;

    eventBusService.emitLog({
      level: LogLevel.INFO,
      message: `[REPO_INTELLIGENCE] Scan complete: ${this.cachedScan.totalFiles} files indexed (${this.cachedScan.totalLinesOfCode} LOC) across ${Object.keys(this.cachedScan.modules).length} modules in ${this.cachedScan.durationMs}ms.`,
      source_agent: "repo_intelligence",
    });

    return this.cachedScan;
  }

  /**
   * Retrieve live knowledge graph topology
   */
  public async getKnowledgeGraph(forceFresh = false): Promise<KnowledgeGraphData> {
    if (!this.cachedGraph || forceFresh) {
      await this.scan(this.projectRoot, forceFresh);
    }
    return this.cachedGraph!;
  }

  /**
   * Retrieve live git telemetry
   */
  public getGitStatus(forceFresh = false): GitStatusInfo {
    if (!this.cachedGit || forceFresh) {
      this.cachedGit = this.gitEngine.getGitStatus(this.projectRoot);
    }
    return this.cachedGit;
  }

  /**
   * Execute self-review of the active repository
   */
  public async selfReview(forceFresh = false): Promise<RepoReviewReport> {
    const scan = await this.scan(this.projectRoot, forceFresh);
    const git = this.getGitStatus(forceFresh);
    const graph = await this.getKnowledgeGraph(forceFresh);

    eventBusService.emitLog({
      level: LogLevel.INFO,
      message: "[REPO_INTELLIGENCE] Synthesizing comprehensive AI codebase self-review...",
      source_agent: "repo_intelligence",
    });

    this.lastReview = await this.queryEngine.reviewRepository(scan, git, graph);

    eventBusService.emitLog({
      level: LogLevel.INFO,
      message: `[REPO_INTELLIGENCE] Self-review complete. Health score: ${this.lastReview.summary.healthScore}/100. Discovered ${this.lastReview.services.length} services, ${this.lastReview.activeProblems.bugs.length} bug hazards, ${this.lastReview.activeProblems.bottlenecks.length} bottlenecks, ${this.lastReview.activeProblems.techDebt.length} tech debt items, and ${this.lastReview.improvementOpportunities.length} opportunities.`,
      source_agent: "repo_intelligence",
    });

    return this.lastReview;
  }

  /**
   * Natural language AI Query Interface
   */
  public async query(queryText: string): Promise<any> {
    const scan = await this.scan();
    const git = this.getGitStatus();
    const graph = await this.getKnowledgeGraph();

    eventBusService.emitLog({
      level: LogLevel.INFO,
      message: `[REPO_INTELLIGENCE] Processing AI query: "${queryText}"`,
      source_agent: "repo_intelligence",
    });

    return this.queryEngine.query(queryText, scan, git, graph);
  }

  /**
   * Expose sub-components
   */
  public getParser(): SourceCodeParser {
    return this.parser;
  }

  public getScanner(): RepositoryScanner {
    return this.scanner;
  }

  public getGitEngine(): GitIntelligenceEngine {
    return this.gitEngine;
  }

  public getGraphEngine(): KnowledgeGraphEngine {
    return this.graphEngine;
  }

  public getQueryEngine(): AIQueryEngine {
    return this.queryEngine;
  }
}

export const repoIntelligenceService = RepoIntelligenceService.getInstance();
