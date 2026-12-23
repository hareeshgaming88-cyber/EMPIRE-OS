// File: core/repo_intelligence/types.ts
/**
 * Empire OS // Repository Intelligence Layer - Type Definitions
 * 
 * Formal definitions for AST symbols, parsed files, module indexes,
 * git telemetry, knowledge graph topologies, and AI review findings.
 */

export type SupportedLanguage = "typescript" | "javascript" | "dart" | "json" | "unknown";

export interface CodeImport {
  source: string;
  isRelative: boolean;
  isExternal: boolean;
  specifiers: string[];
  defaultImport?: string;
  namespaceImport?: string;
  line: number;
}

export interface CodeExport {
  name: string;
  kind: "function" | "class" | "interface" | "type" | "variable" | "constant" | "default" | "re-export";
  line: number;
  isDefault: boolean;
}

export interface CodeSymbol {
  name: string;
  kind: "class" | "function" | "interface" | "method" | "property" | "enum" | "type" | "widget";
  line: number;
  isExported: boolean;
  async?: boolean;
  parameters?: string[];
  returnType?: string;
  parentSymbol?: string;
}

export interface CodeMetrics {
  totalLines: number;
  codeLines: number;
  commentLines: number;
  blankLines: number;
  cyclomaticComplexity: number;
  symbolCount: number;
}

export interface ParsedFile {
  filePath: string;
  relativePath: string;
  fileName: string;
  language: SupportedLanguage;
  sizeBytes: number;
  hash: string;
  metrics: CodeMetrics;
  imports: CodeImport[];
  exports: CodeExport[];
  symbols: CodeSymbol[];
  errors: string[];
  warnings: string[];
  parsedAt: number;
}

export interface ModuleMetadata {
  id: string;
  name: string;
  path: string;
  fileCount: number;
  totalLinesOfCode: number;
  languages: Record<SupportedLanguage, number>;
  primaryLanguage: SupportedLanguage;
  files: string[];
  exportedSymbols: string[];
  internalDependencies: string[]; // Other module IDs this module imports
  externalDependencies: string[]; // npm or system packages
}

export interface RepoScanResult {
  scanTimestamp: number;
  projectRoot: string;
  totalFiles: number;
  totalLinesOfCode: number;
  totalSizeBytes: number;
  languages: Record<SupportedLanguage, { fileCount: number; loc: number; bytes: number }>;
  modules: Record<string, ModuleMetadata>;
  files: Record<string, ParsedFile>;
  externalPackages: string[];
  durationMs: number;
}

export interface GitCommit {
  hash: string;
  shortHash: string;
  author: string;
  email: string;
  date: string;
  subject: string;
}

export interface GitFileStatus {
  path: string;
  status: "modified" | "added" | "deleted" | "untracked" | "renamed" | "copied" | "clean";
  staged: boolean;
}

export interface GitStatusInfo {
  isGitRepo: boolean;
  branch: string;
  currentCommit: string;
  commits: GitCommit[];
  changedFiles: GitFileStatus[];
  clean: boolean;
  totalCommits: number;
  ahead: number;
  behind: number;
  repositoryUrl?: string;
}

export interface KnowledgeGraphNode {
  id: string;
  label: string;
  type: "file" | "module" | "service" | "class" | "package";
  category?: string;
  metadata?: Record<string, any>;
}

export interface KnowledgeGraphEdge {
  id: string;
  source: string;
  target: string;
  type: "imports" | "contains" | "defines" | "calls" | "depends_on";
  weight: number;
}

export interface CircularDependency {
  cycle: string[];
  length: number;
}

export interface KnowledgeGraphData {
  nodes: KnowledgeGraphNode[];
  edges: KnowledgeGraphEdge[];
  metrics: {
    totalNodes: number;
    totalEdges: number;
    density: number;
    circularDependencies: CircularDependency[];
    topHubs: { id: string; inDegree: number; outDegree: number }[];
    isolatedNodes: string[];
  };
}

export interface ServiceDefinition {
  id: string;
  name: string;
  file: string;
  module: string;
  type: "core_kernel" | "subsystem" | "engine" | "server_route" | "test_suite";
  exportedClassOrInstance: string;
  methods: string[];
  dependencies: string[];
  status: "ACTIVE" | "INITIALIZING" | "STANDBY";
}

export type FindingSeverity = "CRITICAL" | "HIGH" | "MEDIUM" | "LOW" | "INFO";
export type FindingCategory = "BUG" | "BOTTLENECK" | "TECH_DEBT" | "MISSING_FEATURE" | "SECURITY";

export interface IntelligenceFinding {
  id: string;
  title: string;
  category: FindingCategory;
  severity: FindingSeverity;
  description: string;
  affectedFiles: string[];
  affectedModules: string[];
  rootCause: string;
  impact: string;
  recommendedFix: string;
  remediationSnippet?: string;
}

export interface RepoReviewReport {
  summary: {
    projectName: string;
    analyzedAt: string;
    totalFiles: number;
    totalLOC: number;
    healthScore: number; // 0 - 100
    gitBranch: string;
    gitCommit: string;
  };
  services: ServiceDefinition[];
  modules: ModuleMetadata[];
  dependencies: {
    internalModuleMatrix: { source: string; target: string; weight: number }[];
    externalPackages: { name: string; version?: string; isDev: boolean; usedByFilesCount: number }[];
    circularDependencies: CircularDependency[];
  };
  activeProblems: {
    bugs: IntelligenceFinding[];
    bottlenecks: IntelligenceFinding[];
    techDebt: IntelligenceFinding[];
  };
  improvementOpportunities: IntelligenceFinding[];
}
