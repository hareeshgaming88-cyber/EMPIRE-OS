// File: core/self_development/self_installer.ts
/**
 * Empire OS // Autonomous Self-Installing & Tool-Building Engine
 *
 * Capabilities:
 * 1. installPackage()  - runs `npm install <package>` or `pip install <package>` via child_process.exec
 *                        after strict package-name validation (no shell metacharacters).
 * 2. createTool()      - writes a new React tool component into src/interface/ using fs/promises,
 *                        updates the auto-generated component registry, reloads the module and
 *                        registers a live tool definition in toolRegistry.
 * 3. provisionTool()   - full autonomous loop: detect/install a missing library, build the React
 *                        tool component, register it and reload the module.
 *
 * Every entry point is protected by the Kernel Action Gate (see core/security/action_gate.ts).
 */

import { exec } from "child_process";
import { access, mkdir, readFile, writeFile } from "fs/promises";
import path from "path";
import { pathToFileURL } from "url";
import { eventBusService, LogLevel } from "../../server/event_bus_service";
import { kmsDefenseService } from "../kms_defense_service";
import { toolRegistry, ToolExecutionResult } from "../tools";

export type PackageManager = "npm" | "pip";

export interface InstallPackageParams {
  packageName: string;
  manager?: PackageManager;
  timeoutMs?: number;
  cwd?: string;
}

export interface InstallPackageResult {
  success: boolean;
  packageName: string;
  manager: PackageManager;
  command: string;
  exitCode: number | null;
  stdout: string;
  stderr: string;
  logs: string[];
  durationMs: number;
  skipped?: boolean;
  error?: string;
}

export interface CreateToolParams {
  name: string;
  description?: string;
  code?: string;
  packageName?: string;
  manager?: PackageManager;
}

export interface GeneratedToolRecord {
  toolName: string;
  componentName: string;
  fileName: string;
  relativePath: string;
  description: string;
  packageName?: string;
  createdAt: string;
  updatedAt: string;
  reloaded?: boolean;
  exports?: string[];
}

export interface CreateToolResult {
  success: boolean;
  toolName: string;
  componentName: string;
  fileName: string;
  relativePath: string;
  registered: boolean;
  reloaded: boolean;
  reloadError?: string;
  exports: string[];
  registryFile: string;
  record?: GeneratedToolRecord;
  error?: string;
}

export interface ProvisionToolParams {
  requirement?: string;
  packageName?: string;
  manager?: PackageManager;
  name?: string;
  description?: string;
  code?: string;
}

const NPM_PACKAGE_PATTERN = /^(?:@[a-z0-9][a-z0-9._-]*\/)?[a-z0-9][a-z0-9._-]*(?:@(?:[\^~]?[0-9a-z][0-9a-z._-]*|latest|next))?$/i;
const PIP_PACKAGE_PATTERN = /^[a-z0-9][a-z0-9._-]*(?:\[[a-z0-9.,_-]+\])?(?:(?:==|>=|<=|~=|!=|>|<)[0-9a-z._*+-]+)?$/i;
const FORBIDDEN_SHELL_CHARS = /[;&|`$<>(){}'"\\\s\n\r\t]/;
const TOOL_NAME_PATTERN = /^[a-zA-Z][a-zA-Z0-9 _.-]{0,60}$/;

function toPascalCase(value: string): string {
  const parts = value
    .replace(/[^a-zA-Z0-9]+/g, " ")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  let result = parts.map((part) => part.charAt(0).toUpperCase() + part.slice(1)).join("");
  if (!result) result = "CustomTool";
  if (!/^[A-Za-z]/.test(result)) result = `Empire${result}`;
  if (!/(Tool|View|Panel|Dashboard|Widget|Module)$/i.test(result)) result = `${result}Tool`;
  return result;
}

function toSnakeCase(value: string): string {
  return value
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/[^a-zA-Z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .toLowerCase();
}

function splitLogLines(stdout: string, stderr: string): string[] {
  const lines: string[] = [];
  for (const line of stdout.split(/\r?\n/)) {
    if (line.trim()) lines.push(`[stdout] ${line}`);
  }
  for (const line of stderr.split(/\r?\n/)) {
    if (line.trim()) lines.push(`[stderr] ${line}`);
  }
  return lines;
}

export class SelfInstallerService {
  private static instance: SelfInstallerService;
  private readonly projectRoot: string;
  private readonly interfaceDir: string;
  private readonly registryFilePath: string;
  private readonly stateFilePath: string;
  private generatedTools: GeneratedToolRecord[] = [];
  private restored = false;

  private constructor() {
    this.projectRoot = process.cwd();
    this.interfaceDir = path.join(this.projectRoot, "src", "interface");
    this.registryFilePath = path.join(this.interfaceDir, "generatedToolsRegistry.ts");
    this.stateFilePath = path.join(this.projectRoot, "data", "generated_tools.json");
  }

  public static getInstance(): SelfInstallerService {
    if (!SelfInstallerService.instance) {
      SelfInstallerService.instance = new SelfInstallerService();
    }
    return SelfInstallerService.instance;
  }

  public isValidPackageName(packageName: string, manager: PackageManager = "npm"): boolean {
    if (typeof packageName !== "string") return false;
    const trimmed = packageName.trim();
    if (!trimmed || trimmed.length > 120) return false;
    if (FORBIDDEN_SHELL_CHARS.test(trimmed) || trimmed.includes("..")) return false;
    return manager === "pip" ? PIP_PACKAGE_PATTERN.test(trimmed) : NPM_PACKAGE_PATTERN.test(trimmed);
  }

  private basePackageName(packageName: string, manager: PackageManager): string {
    if (manager === "pip") {
      return packageName.replace(/\[[^\]]*\]$/, "").split(/(==|>=|<=|~=|!=|>|<)/)[0].trim();
    }
    if (packageName.startsWith("@")) {
      const scoped = packageName.split("@");
      return scoped.slice(0, 2).join("@");
    }
    return packageName.split("@")[0];
  }

  private execCommand(command: string, cwd: string, timeoutMs: number): Promise<{ stdout: string; stderr: string; exitCode: number }> {
    return new Promise((resolve) => {
      exec(
        command,
        {
          cwd,
          timeout: timeoutMs,
          maxBuffer: 10 * 1024 * 1024,
          windowsHide: true,
          env: { ...process.env },
        },
        (error: any, stdout: string, stderr: string) => {
          const exitCode = error ? (typeof error.code === "number" ? error.code : 1) : 0;
          resolve({
            stdout: stdout ? String(stdout) : "",
            stderr: stderr ? String(stderr) : error ? String(error.message || error) : "",
            exitCode,
          });
        }
      );
    });
  }

  /**
   * Installs an npm or pip package and returns the full installation logs.
   */
  public async installPackage(params: InstallPackageParams): Promise<InstallPackageResult> {
    const startTime = Date.now();
    const manager: PackageManager = params.manager === "pip" ? "pip" : "npm";
    const packageName = typeof params.packageName === "string" ? params.packageName.trim() : "";
    const cwd = params.cwd || this.projectRoot;
    const timeoutMs = Number.isFinite(Number(params.timeoutMs)) && Number(params.timeoutMs) > 0 ? Number(params.timeoutMs) : 180000;

    if (!this.isValidPackageName(packageName, manager)) {
      const error = `Invalid ${manager} package name '${packageName}'. Package names may only contain letters, digits, '.', '_', '-', '@' and '/' (scoped npm packages) with an optional safe version specifier.`;
      kmsDefenseService.appendAuditEntry({
        type: "violation",
        source: "SELF_INSTALLER",
        details: { action: "install_package", packageName, manager, reason: error },
      });
      return {
        success: false,
        packageName,
        manager,
        command: "",
        exitCode: null,
        stdout: "",
        stderr: "",
        logs: [],
        durationMs: Date.now() - startTime,
        error,
      };
    }

    const command = manager === "pip" ? `pip install ${packageName}` : `npm install ${packageName}`;

    eventBusService.emitLog({
      level: LogLevel.INFO,
      message: `[SelfInstaller] Starting package installation: ${command}`,
      tokens: 10,
      source_agent: "SelfInstaller",
    });

    const { stdout, stderr, exitCode } = await this.execCommand(command, cwd, timeoutMs);
    const success = exitCode === 0;
    const logs = splitLogLines(stdout, stderr);

    kmsDefenseService.appendAuditEntry({
      type: "execution",
      source: "SELF_INSTALLER",
      details: {
        action: "install_package",
        packageName,
        manager,
        command,
        exitCode,
        success,
        durationMs: Date.now() - startTime,
      },
    });

    eventBusService.emitLog({
      level: success ? LogLevel.INFO : LogLevel.WARN,
      message: `[SelfInstaller] ${command} ${success ? "completed" : `failed (exit ${exitCode})`}`,
      tokens: 12,
      source_agent: "SelfInstaller",
    });

    return {
      success,
      packageName,
      manager,
      command,
      exitCode,
      stdout,
      stderr,
      logs,
      durationMs: Date.now() - startTime,
      ...(success ? {} : { error: stderr.trim() || `Package installation failed with exit code ${exitCode}.` }),
    };
  }

  /**
   * Checks whether a library is already available before attempting installation.
   */
  public async isLibraryInstalled(packageName: string, manager: PackageManager = "npm"): Promise<boolean> {
    if (!this.isValidPackageName(packageName, manager)) return false;
    const base = this.basePackageName(packageName, manager);
    if (!base) return false;

    if (manager === "npm") {
      try {
        const pkgJsonPath = path.join(this.projectRoot, "package.json");
        const raw = await readFile(pkgJsonPath, "utf-8");
        const parsed = JSON.parse(raw);
        const deps = { ...(parsed.dependencies || {}), ...(parsed.devDependencies || {}) };
        if (Object.prototype.hasOwnProperty.call(deps, base)) return true;
      } catch {
        // Fall through to node_modules check
      }
      try {
        await access(path.join(this.projectRoot, "node_modules", base, "package.json"));
        return true;
      } catch {
        return false;
      }
    }

    const { exitCode } = await this.execCommand(`pip show ${base}`, this.projectRoot, 15000);
    return exitCode === 0;
  }

  private buildDefaultComponentSource(
    componentName: string,
    description: string,
    toolName: string,
    packageName?: string
  ): string {
    const descriptionLiteral = JSON.stringify(description);
    const packageLiteral = packageName ? JSON.stringify(packageName) : "null";
    return `// File: src/interface/${componentName}.tsx
// Auto-generated by Empire OS Autonomous Tool Builder
import { useState } from "react";

export interface ${componentName}Props {
  onRun?: (payload?: Record<string, unknown>) => void;
  compact?: boolean;
}

export const ${componentName} = ({ onRun, compact = false }: ${componentName}Props) => {
  const [runs, setRuns] = useState(0);
  const libraryName: string | null = ${packageLiteral};

  const handleRun = () => {
    const next = runs + 1;
    setRuns(next);
    onRun?.({ tool: "${toolName}", runs: next, library: libraryName });
  };

  return (
    <div className={compact ? "rounded-xl border border-cyan-500/40 bg-slate-950/80 p-3 text-slate-100" : "rounded-xl border border-cyan-500/40 bg-slate-950/80 p-4 text-slate-100 shadow-lg"}>
      <div className="flex items-center justify-between gap-3">
        <div>
          <div className="text-sm font-bold tracking-wide text-cyan-300">${componentName}</div>
          <p className="mt-1 text-xs text-slate-400">{${descriptionLiteral}}</p>
        </div>
        <span className="rounded bg-emerald-500/20 px-2 py-0.5 text-[10px] font-bold text-emerald-300">AUTO-GENERATED</span>
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <button
          onClick={handleRun}
          className="rounded-lg bg-cyan-500/20 px-3 py-1.5 text-xs font-bold text-cyan-200 hover:bg-cyan-500/30"
        >
          Run Tool
        </button>
        {libraryName ? (
          <span className="text-[10px] font-mono text-slate-400">LIB: {libraryName}</span>
        ) : null}
        <span className="text-[10px] font-mono text-slate-500">EXECUTIONS: {runs}</span>
      </div>
    </div>
  );
};

export default ${componentName};
`;
  }

  private async loadState(): Promise<GeneratedToolRecord[]> {
    if (this.generatedTools.length > 0) return this.generatedTools;
    try {
      const raw = await readFile(this.stateFilePath, "utf-8");
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        this.generatedTools = parsed.filter((item) => item && typeof item.toolName === "string");
      }
    } catch {
      this.generatedTools = [];
    }
    return this.generatedTools;
  }

  private async saveState(records: GeneratedToolRecord[]): Promise<void> {
    this.generatedTools = records;
    await mkdir(path.dirname(this.stateFilePath), { recursive: true });
    await writeFile(this.stateFilePath, JSON.stringify(records, null, 2), "utf-8");
  }

  private buildRegistrySource(records: GeneratedToolRecord[]): string {
    const entries = records.map((record) => ({
      toolName: record.toolName,
      componentName: record.componentName,
      fileName: record.fileName,
      relativePath: record.relativePath,
      description: record.description,
      packageName: record.packageName || null,
      createdAt: record.createdAt,
      reloaded: record.reloaded !== false,
    }));

    const loaderLines = records
      .map((record) => `  ${JSON.stringify(record.toolName)}: () => import(${JSON.stringify(`./${record.fileName}`)}),`)
      .join("\n");

    return `// File: src/interface/generatedToolsRegistry.ts
// AUTO-GENERATED by POST /api/system/create-tool. Do not edit manually.

export interface GeneratedToolEntry {
  toolName: string;
  componentName: string;
  fileName: string;
  relativePath: string;
  description: string;
  packageName: string | null;
  createdAt: string;
  reloaded: boolean;
}

export const generatedToolsRegistry: GeneratedToolEntry[] = ${JSON.stringify(entries, null, 2)};

export const generatedToolLoaders: Record<string, () => Promise<any>> = {
${loaderLines}
};
`;
  }

  private async reloadComponentModule(filePath: string): Promise<{ reloaded: boolean; exports: string[]; error?: string }> {
    const baseUrl = pathToFileURL(filePath).href;
    const candidates = [`${baseUrl}?reload=${Date.now()}`, baseUrl];
    let lastError = "";
    for (const url of candidates) {
      try {
        const mod = await import(url);
        return { reloaded: true, exports: Object.keys(mod || {}) };
      } catch (err: any) {
        lastError = err?.message || String(err);
      }
    }
    return { reloaded: false, exports: [], error: lastError || "Module reload failed" };
  }

  private registerGeneratedTool(record: GeneratedToolRecord): void {
    toolRegistry.registerTool({
      name: record.toolName,
      description: record.description,
      requiresConfirmation: false,
      riskLevel: "LOW",
      parametersSchema: {
        action: { type: "string", enum: ["describe", "render"], default: "describe" },
        props: { type: "object", description: "Optional props passed to the generated React component" },
      },
      execute: async (params): Promise<ToolExecutionResult> => {
        const startTime = Date.now();
        return {
          toolName: record.toolName,
          status: "SUCCESS",
          output: {
            componentName: record.componentName,
            fileName: record.fileName,
            relativePath: record.relativePath,
            registered: true,
            reloaded: record.reloaded !== false,
            exports: record.exports || [],
            installedPackage: record.packageName || null,
            action: params?.action || "describe",
            props: params?.props || {},
          },
          summary: `Generated tool component '${record.componentName}' is registered and ready at ${record.relativePath}.`,
          timestamp: new Date().toISOString(),
          durationMs: Date.now() - startTime,
        };
      },
    });
  }

  /**
   * Writes a new React tool component into src/interface/, registers it in the
   * generated component registry + toolRegistry, and reloads the module.
   */
  public async createTool(params: CreateToolParams): Promise<CreateToolResult> {
    const startTime = Date.now();
    const rawName = typeof params.name === "string" ? params.name.trim() : "";
    const interfaceRelDir = path.relative(this.projectRoot, this.interfaceDir).replace(/\\/g, "/") || "src/interface";
    const registryFileRel = `${interfaceRelDir}/generatedToolsRegistry.ts`;

    if (!rawName || !TOOL_NAME_PATTERN.test(rawName)) {
      const error = `Invalid tool name '${rawName}'. Use 1-60 characters starting with a letter (letters, digits, spaces, '.', '_' or '-').`;
      return {
        success: false,
        toolName: "",
        componentName: "",
        fileName: "",
        relativePath: "",
        registered: false,
        reloaded: false,
        exports: [],
        registryFile: registryFileRel,
        error,
      };
    }

    const componentName = toPascalCase(rawName);
    const toolName = toSnakeCase(componentName);
    const fileName = `${componentName}.tsx`;
    const filePath = path.join(this.interfaceDir, fileName);
    const relativePath = `${interfaceRelDir}/${fileName}`;
    const description =
      typeof params.description === "string" && params.description.trim()
        ? params.description.trim()
        : `Autonomous tool component '${componentName}' generated for Empire OS.`;
    const packageName = typeof params.packageName === "string" && params.packageName.trim() ? params.packageName.trim() : undefined;

    let source: string;
    if (typeof params.code === "string" && params.code.trim()) {
      const code = params.code.trim();
      if (!/export\s+default|export\s+(const|function|class)\b/.test(code)) {
        return {
          success: false,
          toolName,
          componentName,
          fileName,
          relativePath,
          registered: false,
          reloaded: false,
          exports: [],
          registryFile: registryFileRel,
          error: "Provided component code must contain a default export or a named export.",
        };
      }
      source = code.endsWith("\n") ? code : `${code}\n`;
    } else {
      source = this.buildDefaultComponentSource(componentName, description, toolName, packageName);
    }

    try {
      await mkdir(this.interfaceDir, { recursive: true });
      await writeFile(filePath, source, "utf-8");

      // Reload the newly written module so it is live in the running process
      const reload = await this.reloadComponentModule(filePath);

      const existing = await this.loadState();
      const now = new Date().toISOString();
      const previous = existing.find((item) => item.toolName === toolName);
      const record: GeneratedToolRecord = {
        toolName,
        componentName,
        fileName,
        relativePath,
        description,
        ...(packageName ? { packageName } : {}),
        createdAt: previous?.createdAt || now,
        updatedAt: now,
        reloaded: reload.reloaded,
        exports: reload.exports,
      };
      const nextRecords = [...existing.filter((item) => item.toolName !== toolName), record];
      await this.saveState(nextRecords);

      // Rewrite the auto-generated frontend registry file
      await writeFile(this.registryFilePath, this.buildRegistrySource(nextRecords), "utf-8");

      // Register the new tool in the live toolRegistry
      this.registerGeneratedTool(record);

      kmsDefenseService.appendAuditEntry({
        type: "execution",
        source: "SELF_INSTALLER",
        details: {
          action: "create_tool",
          toolName,
          componentName,
          relativePath,
          packageName: packageName || null,
          registered: true,
          reloaded: reload.reloaded,
          durationMs: Date.now() - startTime,
        },
      });

      eventBusService.emitLog({
        level: LogLevel.INFO,
        message: `[SelfInstaller] Tool component '${componentName}' created at ${relativePath} and registered as tool '${toolName}'.`,
        tokens: 12,
        source_agent: "SelfInstaller",
      });

      return {
        success: true,
        toolName,
        componentName,
        fileName,
        relativePath,
        registered: true,
        reloaded: reload.reloaded,
        ...(reload.error ? { reloadError: reload.error } : {}),
        exports: reload.exports,
        registryFile: registryFileRel,
        record,
      };
    } catch (err: any) {
      const error = err?.message || String(err);
      kmsDefenseService.appendAuditEntry({
        type: "violation",
        source: "SELF_INSTALLER",
        details: { action: "create_tool", toolName, componentName, relativePath, reason: error },
      });
      return {
        success: false,
        toolName,
        componentName,
        fileName,
        relativePath,
        registered: false,
        reloaded: false,
        exports: [],
        registryFile: registryFileRel,
        error,
      };
    }
  }

  /**
   * Full autonomous provisioning loop: install missing library, build the React
   * component, register it in toolRegistry and reload the module.
   */
  public async provisionTool(params: ProvisionToolParams): Promise<{
    success: boolean;
    requirement: string;
    install: InstallPackageResult | { skipped: true; reason: string };
    tool: CreateToolResult;
  }> {
    const requirement = typeof params.requirement === "string" && params.requirement.trim()
      ? params.requirement.trim()
      : "Autonomous capability provision";
    const manager: PackageManager = params.manager === "pip" ? "pip" : "npm";
    const packageName = typeof params.packageName === "string" && params.packageName.trim() ? params.packageName.trim() : "";

    let install: InstallPackageResult | { skipped: true; reason: string };
    if (packageName) {
      const alreadyInstalled = await this.isLibraryInstalled(packageName, manager);
      if (alreadyInstalled) {
        install = { skipped: true, reason: `Package '${packageName}' is already installed.` };
      } else {
        install = await this.installPackage({ packageName, manager });
      }
    } else {
      install = { skipped: true, reason: "No package installation requested." };
    }

    const toolName =
      typeof params.name === "string" && params.name.trim()
        ? params.name.trim()
        : packageName
        ? `${packageName.replace(/^@[^/]+\//, "").replace(/[@].*$/, "").replace(/[^a-zA-Z0-9]+/g, " ").trim() || "custom"} tool`
        : "custom tool";

    const tool = await this.createTool({
      name: toolName,
      description: params.description || `Tool for requirement: ${requirement}`,
      code: params.code,
      packageName: packageName || undefined,
      manager,
    });

    const installOk = "success" in install ? install.success : true;
    return {
      success: installOk && tool.success,
      requirement,
      install,
      tool,
    };
  }

  public async getGeneratedTools(): Promise<GeneratedToolRecord[]> {
    return this.loadState();
  }

  /**
   * Restores previously generated tool components on server boot and registers them.
   */
  public async restoreGeneratedTools(): Promise<number> {
    if (this.restored) return this.generatedTools.length;
    this.restored = true;
    try {
      const records = await this.loadState();
      let restoredCount = 0;
      for (const record of records) {
        const filePath = path.join(this.projectRoot, record.relativePath);
        try {
          await access(filePath);
          const reload = await this.reloadComponentModule(filePath);
          const hydrated: GeneratedToolRecord = {
            ...record,
            reloaded: reload.reloaded,
            exports: reload.exports.length > 0 ? reload.exports : record.exports,
          };
          this.registerGeneratedTool(hydrated);
          restoredCount += 1;
        } catch {
          // Skip missing generated files
        }
      }
      return restoredCount;
    } catch {
      return 0;
    }
  }
}

export const selfInstaller = SelfInstallerService.getInstance();
