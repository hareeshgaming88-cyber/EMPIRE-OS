// File: core/repo_intelligence/repo_scanner.ts
/**
 * Empire OS // Repository Intelligence Layer: Repository Scanner
 * 
 * Recursively scans project filesystem trees, parses source code, indexes files,
 * classifies system modules, and tracks internal & external dependencies.
 */

import fs from "fs";
import path from "path";
import { sourceCodeParser } from "./source_parser";
import {
  ModuleMetadata,
  ParsedFile,
  RepoScanResult,
  SupportedLanguage,
} from "./types";

export interface ScanOptions {
  projectRoot?: string;
  maxFiles?: number;
  ignorePatterns?: string[];
  includeApps?: boolean;
}

const DEFAULT_IGNORE = [
  "node_modules",
  ".git",
  "dist",
  ".cache",
  ".vite",
  "build",
  ".gradle",
  "gradle",
  "Pods",
  ".dart_tool",
  "coverage",
  "tmp",
  "audit_screenshots",
  "audit_screenshots_v2",
];

const BINARY_EXTENSIONS = new Set([
  "png", "jpg", "jpeg", "gif", "webp", "ico",
  "pdf", "apk", "zip", "tar", "gz",
  "sqlite", "sqlite-shm", "sqlite-wal", "db",
  "lock", "ttf", "woff", "woff2", "eot"
]);

export class RepositoryScanner {
  private static instance: RepositoryScanner;
  private lastScanResult: RepoScanResult | null = null;

  private constructor() {}

  public static getInstance(): RepositoryScanner {
    if (!RepositoryScanner.instance) {
      RepositoryScanner.instance = new RepositoryScanner();
    }
    return RepositoryScanner.instance;
  }

  /**
   * Determine module identifier from relative path
   */
  public categorizeModule(relPath: string): string {
    const normalized = relPath.replace(/\\/g, "/");

    if (normalized.startsWith("core/repo_intelligence")) return "core:repo_intelligence";
    if (normalized.startsWith("core/app_builder")) return "core:app_builder";
    if (normalized.startsWith("core/runtime")) return "core:runtime";
    if (normalized.startsWith("core/scheduler")) return "core:scheduler";
    if (normalized.startsWith("core/persistence")) return "core:persistence";
    if (normalized.startsWith("core/memory")) return "core:memory";
    if (normalized.startsWith("core/learning")) return "core:learning";
    if (normalized.startsWith("core/self_maintenance")) return "core:self_maintenance";
    if (normalized.startsWith("core/self_improvement")) return "core:self_improvement";
    if (normalized.startsWith("core/self_development")) return "core:self_development";
    if (normalized.startsWith("core/autonomy")) return "core:autonomy";
    if (normalized.startsWith("core/browser")) return "core:browser";
    if (normalized.startsWith("core/filesystem")) return "core:filesystem";
    if (normalized.startsWith("core/reasoning")) return "core:reasoning";
    if (normalized.startsWith("core/goals")) return "core:goals";
    if (normalized.startsWith("core/security")) return "core:security";
    if (normalized.startsWith("core/intelligence")) return "core:intelligence";
    if (normalized.startsWith("core/agents")) return "core:agents";
    if (normalized.startsWith("core/")) return "core:kernel";

    if (normalized.startsWith("server/jarvis")) return "server:jarvis";
    if (normalized.startsWith("server/")) return "server:services";
    if (normalized === "server.ts") return "server:entrypoint";

    if (normalized.startsWith("engine/")) return "engine:adapters";
    if (normalized.startsWith("industry/")) return "industry:netsec";

    if (normalized.startsWith("src/components/ui")) return "ui:primitive_components";
    if (normalized.startsWith("src/components/")) return "ui:domain_components";
    if (normalized.startsWith("src/interface/")) return "ui:interfaces";
    if (normalized.startsWith("src/data/")) return "src:data";
    if (normalized.startsWith("src/types/")) return "src:types";
    if (normalized.startsWith("src/")) return "src:core";

    if (normalized.startsWith("tests/")) return "tests:qa_suites";
    if (normalized.startsWith("data/apps/")) return "mobile:flutter_apps";
    if (normalized.startsWith("data/")) return "data:runtime_state";

    if (
      normalized.endsWith(".json") ||
      normalized.endsWith(".config.ts") ||
      normalized.endsWith(".config.js") ||
      normalized === "index.html" ||
      normalized.startsWith(".")
    ) {
      return "project:configuration";
    }

    return "misc:general";
  }

  /**
   * Scan project directory and parse files
   */
  public async scan(options: ScanOptions = {}): Promise<RepoScanResult> {
    const startTime = Date.now();
    const projectRoot = options.projectRoot || process.cwd();
    const ignoreList = new Set([...DEFAULT_IGNORE, ...(options.ignorePatterns || [])]);

    const files: Record<string, ParsedFile> = {};
    const modules: Record<string, ModuleMetadata> = {};
    const externalPackagesSet = new Set<string>();

    const languageTotals: Record<SupportedLanguage, { fileCount: number; loc: number; bytes: number }> = {
      typescript: { fileCount: 0, loc: 0, bytes: 0 },
      javascript: { fileCount: 0, loc: 0, bytes: 0 },
      dart: { fileCount: 0, loc: 0, bytes: 0 },
      json: { fileCount: 0, loc: 0, bytes: 0 },
      unknown: { fileCount: 0, loc: 0, bytes: 0 },
    };

    let totalFiles = 0;
    let totalLinesOfCode = 0;
    let totalSizeBytes = 0;

    const walk = (dir: string) => {
      let entries: fs.Dirent[] = [];
      try {
        entries = fs.readdirSync(dir, { withFileTypes: true });
      } catch (err) {
        return;
      }

      for (const entry of entries) {
        const name = entry.name;
        if (ignoreList.has(name)) continue;

        const fullPath = path.join(dir, name);
        const relPath = path.relative(projectRoot, fullPath);

        // Check if inside apps and includeApps is false (default true up to 1 level for flutter inspection)
        if (relPath.startsWith("data/apps") && options.includeApps === false) {
          continue;
        }

        if (entry.isDirectory()) {
          walk(fullPath);
        } else if (entry.isFile()) {
          const ext = name.split(".").pop()?.toLowerCase() || "";
          if (BINARY_EXTENSIONS.has(ext)) continue;

          // Only parse supported code or json / config formats
          const isSource = ["ts", "tsx", "js", "jsx", "mjs", "cjs", "dart", "json", "html"].includes(ext);
          if (!isSource) continue;

          try {
            const stat = fs.statSync(fullPath);
            if (stat.size > 2 * 1024 * 1024) continue; // Skip files > 2MB to keep scanning sub-second

            const content = fs.readFileSync(fullPath, "utf8");
            const parsed = sourceCodeParser.parseFile(fullPath, relPath, content);

            files[relPath] = parsed;
            totalFiles++;
            totalLinesOfCode += parsed.metrics.totalLines;
            totalSizeBytes += parsed.sizeBytes;

            // Language metrics
            const lang = parsed.language;
            languageTotals[lang].fileCount++;
            languageTotals[lang].loc += parsed.metrics.totalLines;
            languageTotals[lang].bytes += parsed.sizeBytes;

            // Module aggregation
            const moduleId = this.categorizeModule(relPath);
            if (!modules[moduleId]) {
              modules[moduleId] = {
                id: moduleId,
                name: moduleId.replace(":", " // "),
                path: path.dirname(relPath),
                fileCount: 0,
                totalLinesOfCode: 0,
                languages: {
                  typescript: 0,
                  javascript: 0,
                  dart: 0,
                  json: 0,
                  unknown: 0,
                },
                primaryLanguage: lang,
                files: [],
                exportedSymbols: [],
                internalDependencies: [],
                externalDependencies: [],
              };
            }

            const mod = modules[moduleId];
            mod.fileCount++;
            mod.totalLinesOfCode += parsed.metrics.totalLines;
            mod.languages[lang] = (mod.languages[lang] || 0) + parsed.metrics.totalLines;
            mod.files.push(relPath);

            // Exported symbols
            parsed.exports.forEach((exp) => {
              if (exp.name && !mod.exportedSymbols.includes(exp.name)) {
                mod.exportedSymbols.push(exp.name);
              }
            });

            // External packages & imports
            for (const imp of parsed.imports) {
              if (imp.isExternal) {
                // Extract package root name (e.g., @google/genai or express)
                let pkgName = imp.source;
                if (pkgName.startsWith("@")) {
                  const parts = pkgName.split("/");
                  pkgName = parts.slice(0, 2).join("/");
                } else if (!pkgName.startsWith("dart:") && !pkgName.startsWith("package:")) {
                  pkgName = pkgName.split("/")[0];
                }
                externalPackagesSet.add(pkgName);
                if (!mod.externalDependencies.includes(pkgName)) {
                  mod.externalDependencies.push(pkgName);
                }
              }
            }
          } catch (e) {
            // non-fatal per-file error
          }
        }
      }
    };

    walk(projectRoot);

    // Compute primary language for each module
    for (const modId of Object.keys(modules)) {
      const mod = modules[modId];
      let maxLoc = -1;
      let primary: SupportedLanguage = "unknown";
      for (const [lang, loc] of Object.entries(mod.languages)) {
        if (loc > maxLoc) {
          maxLoc = loc;
          primary = lang as SupportedLanguage;
        }
      }
      mod.primaryLanguage = primary;
    }

    // Resolve internal cross-module dependencies
    for (const [relPath, file] of Object.entries(files)) {
      const sourceModuleId = this.categorizeModule(relPath);
      const sourceDir = path.dirname(relPath);

      for (const imp of file.imports) {
        if (imp.isRelative) {
          // Resolve relative path to repo relative path
          const rawTargetRel = path.normalize(path.join(sourceDir, imp.source)).replace(/\\/g, "/");
          // Match target file among known files (checking .ts, .tsx, .js, etc.)
          let targetModuleId: string | null = null;
          for (const ext of ["", ".ts", ".tsx", ".js", ".jsx", "/index.ts", "/index.tsx", "/index.js"]) {
            const candidate = rawTargetRel + ext;
            if (files[candidate]) {
              targetModuleId = this.categorizeModule(candidate);
              break;
            }
          }

          if (!targetModuleId) {
            // General module path heuristic
            targetModuleId = this.categorizeModule(rawTargetRel);
          }

          if (targetModuleId && targetModuleId !== sourceModuleId) {
            const mod = modules[sourceModuleId];
            if (mod && !mod.internalDependencies.includes(targetModuleId)) {
              mod.internalDependencies.push(targetModuleId);
            }
          }
        }
      }
    }

    const durationMs = Date.now() - startTime;

    this.lastScanResult = {
      scanTimestamp: Date.now(),
      projectRoot,
      totalFiles,
      totalLinesOfCode,
      totalSizeBytes,
      languages: languageTotals,
      modules,
      files,
      externalPackages: Array.from(externalPackagesSet).sort(),
      durationMs,
    };

    return this.lastScanResult;
  }

  /**
   * Get cached result or scan if empty
   */
  public async getScanResult(forceFresh = false): Promise<RepoScanResult> {
    if (!this.lastScanResult || forceFresh) {
      return this.scan();
    }
    return this.lastScanResult;
  }
}

export const repositoryScanner = RepositoryScanner.getInstance();
