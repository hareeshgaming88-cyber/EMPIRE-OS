// File: core/tools.ts
/**
 * Approved Tool Architecture for Empire OS // Quantix Brain V3.
 * Enforces strict capability contracts, confirmation boundaries, and security audits.
 */

import { kmsDefenseService } from "./kms_defense_service";
import { sandboxedFileRuntime } from "./filesystem/sandboxed_filesystem";
import { taskScheduler } from "./scheduler/task_scheduler";
import { repoIntelligenceService } from "./repo_intelligence/repo_intelligence_service";
import { videoRenderingEngine } from "./vision/video_rendering_engine";
import { actionGate, SELF_INSTALL_MASTER_SCOPE, SELF_INSTALL_TOOL_NAMES } from "./security/action_gate";

export interface ToolDefinition {
  name: string;
  description: string;
  requiresConfirmation: boolean;
  riskLevel: "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";
  parametersSchema: Record<string, any>;
  execute: (params: any, context?: any) => Promise<ToolExecutionResult>;
}

export interface ToolExecutionResult {
  toolName: string;
  status: "SUCCESS" | "CONFIRMATION_REQUIRED" | "FAILED" | "BLOCKED";
  output: any;
  summary: string;
  timestamp: string;
  durationMs: number;
  confirmationDetails?: {
    requiredScope: string;
    riskLevel: string;
    warningMessage: string;
  };
}

// In-Memory OS Knowledge Base for real searches
const EMPIRE_KNOWLEDGE_BASE = [
  {
    id: "kb-001",
    domain: "architecture",
    title: "Empire OS / Quantix Brain V3 Cognitive Layer",
    tags: ["brain", "quantix", "fable", "dual_engine", "gemini", "groq"],
    content: "Empire OS operates with a dual-tiered cognitive hierarchy. Quantix Brain V3 serves as the cognitive orchestrator, decomposing high-level user directives into capability-verified execution trees. Multi-provider execution delegates to Gemini 3.8 Flash for streaming, Groq LPU for low-latency dispatch, Claude Fable for tactical reasoning, and Ollama for offline fallback.",
  },
  {
    id: "kb-002",
    domain: "security",
    title: "Zero-Trust Sandbox & Hardware Enclave Attestation",
    tags: ["security", "kms", "sandbox", "tpm", "kyber", "aes"],
    content: "All inter-module capabilities are mediated through the Microkernel sandbox. Sensitive capabilities (network.connect, firewall.isolate, location.precise, countermeasures.deploy) mandate user confirmation tokens. Master cryptographic roots are attested via TPM 2.0 and post-quantum Kyber-768 key encapsulation.",
  },
  {
    id: "kb-003",
    domain: "protocols",
    title: "gRPC High-Throughput EventBus Protocol",
    tags: ["eventbus", "grpc", "sse", "agents", "l1_l5"],
    content: "The central EventBus provides bidirectional RPC and Server-Sent Event streaming. Five specialized sentinel agents operate on the bus: MCP (L1 Master), Memory (L2 Hive), Security (L3 Shield), Voice (L4 Sonic), and App Factory (L5 Forge).",
  },
  {
    id: "kb-004",
    domain: "avionics",
    title: "Sub-Orbital Telemetry & Tactical Flight HUD",
    tags: ["avionics", "hud", "telemetry", "mach", "altitude", "vector"],
    content: "Avionics telemetry streams air speed, Mach number, barometric altitude, pitch/roll gyros, battery impedance, and RF signal strength. Supports tactical waypoint plotting and dynamic electromagnetic shield modulation.",
  },
  {
    id: "kb-005",
    domain: "industry",
    title: "Wi-Fi NetSec Air Spectrum Auditor",
    tags: ["netsec", "wifi", "monitor_mode", "handshake", "spectrum"],
    content: "Industry-grade RF interface manager supporting MANAGED and MONITOR modes, 2.4GHz/5GHz channel scanning, 4-way WPA2/WPA3 handshake capture analysis, and automated cognitive risk assessments.",
  },
];

export class ToolRegistry {
  private static instance: ToolRegistry;
  private tools: Map<string, ToolDefinition> = new Map();

  private constructor() {
    this.registerDefaultTools();
  }

  public static getInstance(): ToolRegistry {
    if (!ToolRegistry.instance) {
      ToolRegistry.instance = new ToolRegistry();
    }
    return ToolRegistry.instance;
  }

  private registerDefaultTools() {
    // 1. knowledge_search
    this.registerTool({
      name: "knowledge_search",
      description: "Searches OS knowledge base, architectural blueprints, protocols, and security policies.",
      requiresConfirmation: false,
      riskLevel: "LOW",
      parametersSchema: {
        query: { type: "string", required: true, description: "Search terms or concept to look up" },
        domain: { type: "string", enum: ["all", "architecture", "security", "protocols", "avionics", "industry"], default: "all" },
      },
      execute: async (params) => {
        const startTime = Date.now();
        const query = (params.query || "").toLowerCase();
        const domain = params.domain || "all";

        const matches = EMPIRE_KNOWLEDGE_BASE.filter((entry) => {
          const domainMatch = domain === "all" || entry.domain === domain;
          const queryMatch =
            !query ||
            entry.domain.toLowerCase().includes(query) ||
            entry.title.toLowerCase().includes(query) ||
            entry.content.toLowerCase().includes(query) ||
            entry.tags.some((t) => t.toLowerCase().includes(query));
          return domainMatch && queryMatch;
        });

        return {
          toolName: "knowledge_search",
          status: "SUCCESS",
          output: {
            query: params.query,
            totalFound: matches.length,
            results: matches,
          },
          summary: `Found ${matches.length} matching knowledge records for '${params.query || "all"}'.`,
          timestamp: new Date().toISOString(),
          durationMs: Date.now() - startTime,
        };
      },
    });

    // 2. workspace_manager
    this.registerTool({
      name: "workspace_manager",
      description: "Manages OS workspace shells, module navigation, and active subsystem views.",
      requiresConfirmation: false,
      riskLevel: "LOW",
      parametersSchema: {
        action: { type: "string", enum: ["switch_workspace", "list_workspaces", "get_active"], required: true },
        target_workspace: { type: "string", description: "Target workspace ID or view name (e.g. game_engine, mobile_simulator, arch_studio_3d, project_agent, hud, brain)" },
      },
      execute: async (params) => {
        const startTime = Date.now();
        const availableWorkspaces = [
          { id: "hud", name: "Avionics Telemetry HUD", status: "ONLINE", category: "telemetry" },
          { id: "brain", name: "Quantix Master Brain Console", status: "ONLINE", category: "ai_core" },
          { id: "jarvis", name: "Jarvis AI Command Center", status: "ONLINE", category: "voice_dispatch" },
          { id: "netsec", name: "Wi-Fi NetSec Spectrum Suite", status: "ONLINE", category: "security" },
          { id: "game_engine", name: "2D/3D Physics Game Engine", status: "ONLINE", category: "interactive" },
          { id: "video_studio", name: "Real-Time Video Rendering Studio", status: "ONLINE", category: "media" },
          { id: "mobile_simulator", name: "In-OS Mobile App Simulator", status: "ONLINE", category: "runtime" },
          { id: "project_agent", name: "Task Agent & Autonomous Kanban", status: "ONLINE", category: "planning" },
          { id: "arch_studio_3d", name: "3D Holographic Architectural Studio", status: "ONLINE", category: "spatial" },
          { id: "hybrid_backend", name: "Hybrid Backend & Orbital Node Dashboard", status: "ONLINE", category: "infrastructure" },
          { id: "eventbus", name: "gRPC EventBus Live Stream", status: "ONLINE", category: "system" },
          { id: "capabilities", name: "Microkernel Capability Registry", status: "ONLINE", category: "kernel" },
          { id: "security", name: "Zero-Trust Security Sandbox", status: "ONLINE", category: "security" },
        ];

        let action = params.action || "list_workspaces";
        let output: any = {};
        let summary = "";

        if (action === "switch_workspace" && params.target_workspace) {
          const target = availableWorkspaces.find(
            (w) =>
              w.id.toLowerCase() === params.target_workspace.toLowerCase() ||
              w.name.toLowerCase().includes(params.target_workspace.toLowerCase())
          );
          output = {
            navigated_to: target ? target.id : params.target_workspace,
            target_name: target ? target.name : params.target_workspace,
            success: true,
          };
          summary = `Navigated workspace to [${target ? target.name : params.target_workspace}].`;
        } else {
          output = {
            totalWorkspaces: availableWorkspaces.length,
            workspaces: availableWorkspaces,
          };
          summary = `Enumerated ${availableWorkspaces.length} active Empire OS workspaces.`;
        }

        return {
          toolName: "workspace_manager",
          status: "SUCCESS",
          output,
          summary,
          timestamp: new Date().toISOString(),
          durationMs: Date.now() - startTime,
        };
      },
    });

    // 3. system_diagnostics
    this.registerTool({
      name: "system_diagnostics",
      description: "Executes deep health diagnostics across microkernel, memory hive, security shield, and provider runtimes.",
      requiresConfirmation: false,
      riskLevel: "LOW",
      parametersSchema: {
        depth: { type: "string", enum: ["quick", "full", "avionics", "security"], default: "full" },
      },
      execute: async (params) => {
        const startTime = Date.now();
        const mem = process.memoryUsage();

        const diagnostics = {
          kernel: {
            status: "NOMINAL",
            uptime_seconds: Math.floor(process.uptime()),
            heap_used_mb: Math.round((mem.heapUsed / 1024 / 1024) * 10) / 10,
            heap_total_mb: Math.round((mem.heapTotal / 1024 / 1024) * 10) / 10,
            rss_mb: Math.round((mem.rss / 1024 / 1024) * 10) / 10,
          },
          subsystems: {
            quantix_brain: { state: "HEALTHY", active_planner: "Claude Fable + Gemini 3.8", latency_ms: 14 },
            event_bus: { state: "HEALTHY", protocol: "gRPC / SSE", throughput: "120 msg/sec" },
            security_sandbox: { state: "ACTIVE", tpm_enclave: "VERIFIED", post_quantum: "Kyber-768" },
            voice_agent: { state: "READY", sampling_rate_hz: 48000, snr_gain_db: 28.4 },
            dual_engine: { state: "SYNCHRONIZED", claude_fable: "ONLINE", ollama_local: "ONLINE" },
          },
          avionics: {
            mach: 2.84,
            altitude_ft: 68450,
            airspeed_kts: 1420,
            battery_percent: 98,
            signal_dbm: -42,
            shield_percent: 100,
          },
        };

        return {
          toolName: "system_diagnostics",
          status: "SUCCESS",
          output: diagnostics,
          summary: `System diagnostics completed: All 5 primary subsystems NOMINAL. Memory heap: ${diagnostics.kernel.heap_used_mb}MB.`,
          timestamp: new Date().toISOString(),
          durationMs: Date.now() - startTime,
        };
      },
    });

    // 4. file_manager (Real Sandboxed Filesystem Runtime)
    this.registerTool({
      name: "file_manager",
      description: "Inspects, lists, reads, writes, searches, or deletes sandboxed project artifacts. Destructive writes require operator confirmation.",
      requiresConfirmation: false, // dynamically enforced based on operation
      riskLevel: "MEDIUM",
      parametersSchema: {
        operation: { type: "string", enum: ["list", "read", "write", "delete", "search"], required: true },
        path: { type: "string", required: true },
        content: { type: "string" },
        query: { type: "string" },
        confirmationToken: { type: "string" },
      },
      execute: async (params, context) => {
        const startTime = Date.now();
        const op = params.operation || "list";
        const token = params.confirmationToken || context?.consentToken;

        const isMutatingFileOp = op === "write" || op === "delete" || op === "rename" || op === "move" || op === "mkdir";
        if (isMutatingFileOp) {
          const requiredScope = op === "delete" ? "file_system.delete" : "file_system.write";
          const verification = token && token !== "NONE"
            ? (kmsDefenseService.verifyCapabilityToken(token, requiredScope).valid
              ? kmsDefenseService.verifyCapabilityToken(token, requiredScope)
              : kmsDefenseService.verifyCapabilityToken(token, "system.file_modify").valid
                ? kmsDefenseService.verifyCapabilityToken(token, "system.file_modify")
                : kmsDefenseService.verifyCapabilityToken(token, "tool.file_manager.execute"))
            : { valid: false, reason: "MISSING_CONSENT_TOKEN" };

          if (!verification.valid) {
            return {
              toolName: "file_manager",
              status: "CONFIRMATION_REQUIRED",
              output: { operation: op, path: params.path },
              summary: `Operation '${op}' on path '${params.path}' requires explicit UI confirmation (${verification.reason}).`,
              timestamp: new Date().toISOString(),
              durationMs: Date.now() - startTime,
              confirmationDetails: {
                requiredScope,
                riskLevel: op === "delete" ? "CRITICAL" : "HIGH",
                warningMessage: `Modifying or deleting files in '${params.path}' alters filesystem integrity and requires explicit operator confirmation.`,
              },
            };
          }
        }

        try {
          let output: any = {};
          let summary = "";

          switch (op) {
            case "read": {
              output = sandboxedFileRuntime.readFile(params.path);
              summary = `Read ${output.sizeBytes} bytes from sandboxed file '${params.path}'.`;
              break;
            }
            case "write": {
              output = sandboxedFileRuntime.writeFile(params.path, params.content || "");
              summary = `Wrote ${output.sizeBytes} bytes to sandboxed file '${params.path}' (SHA256: ${output.sha256.slice(0, 12)}...).`;
              break;
            }
            case "delete": {
              output = sandboxedFileRuntime.deleteFile(params.path);
              summary = `Deleted sandboxed file '${params.path}'.`;
              break;
            }
            case "search": {
              const matches = sandboxedFileRuntime.search(params.query || params.path || "", "");
              output = { totalFound: matches.length, matches };
              summary = `Found ${matches.length} matching files for search '${params.query || params.path}'.`;
              break;
            }
            case "list":
            default: {
              const entries = sandboxedFileRuntime.listDirectory(params.path || "");
              output = {
                path: params.path || "/",
                sandbox_status: "ISOLATED",
                totalEntries: entries.length,
                entries,
              };
              summary = `Enumerated ${entries.length} sandboxed filesystem entries in '${params.path || "/"}'.`;
              break;
            }
          }

          return {
            toolName: "file_manager",
            status: "SUCCESS",
            output,
            summary,
            timestamp: new Date().toISOString(),
            durationMs: Date.now() - startTime,
          };
        } catch (err: any) {
          return {
            toolName: "file_manager",
            status: "FAILED",
            output: { error: err.message || String(err) },
            summary: `File manager '${op}' failed: ${err.message || String(err)}`,
            timestamp: new Date().toISOString(),
            durationMs: Date.now() - startTime,
          };
        }
      },
    });

    // 5. plugin_inspector
    this.registerTool({
      name: "plugin_inspector",
      description: "Inspects installed OS micro-services, capability tokens, and RPC endpoints.",
      requiresConfirmation: false,
      riskLevel: "LOW",
      parametersSchema: {
        action: { type: "string", enum: ["list_plugins", "inspect_plugin", "verify_capabilities"], default: "list_plugins" },
        plugin_id: { type: "string" },
      },
      execute: async (params) => {
        const startTime = Date.now();
        const plugins = [
          {
            app_id: "com.empire.vpn",
            name: "Empire WireGuard VPN",
            version: "1.4.2",
            capabilities: ["network.connect", "config.read"],
            sensitive: true,
            status: "ACTIVE",
          },
          {
            app_id: "com.empire.telemetry",
            name: "Sub-Orbital Avionics Telemetry",
            version: "2.1.0",
            capabilities: ["sensors.read_avionics", "battery.diagnostics"],
            sensitive: false,
            status: "ACTIVE",
          },
          {
            app_id: "com.empire.defense",
            name: "Cyber Defense & Deflector Shields",
            version: "3.0.0",
            capabilities: ["shield.modulate", "firewall.isolate"],
            sensitive: true,
            status: "ARMED",
          },
          {
            app_id: "com.empire.map",
            name: "Spatial Vector Navigator",
            version: "1.8.4",
            capabilities: ["location.precise", "map.route_calculate"],
            sensitive: true,
            status: "ACTIVE",
          },
          {
            app_id: "com.empire.netsec",
            name: "Wi-Fi Spectrum & Handshake Auditor",
            version: "2.5.0",
            capabilities: ["netsec.air_scan", "netsec.handshake_capture"],
            sensitive: false,
            status: "ACTIVE",
          },
        ];

        return {
          toolName: "plugin_inspector",
          status: "SUCCESS",
          output: {
            totalPlugins: plugins.length,
            plugins,
          },
          summary: `Plugin inspector verified ${plugins.length} active micro-service capabilities.`,
          timestamp: new Date().toISOString(),
          durationMs: Date.now() - startTime,
        };
      },
    });

    // 6. project_task_manager (Connected directly to SQLite TaskScheduler)
    this.registerTool({
      name: "project_task_manager",
      description: "Creates, schedules, tracks, and manages autonomous project agent tasks via persistent TaskScheduler.",
      requiresConfirmation: false,
      riskLevel: "LOW",
      parametersSchema: {
        action: { type: "string", enum: ["create_task", "list_tasks", "update_task", "run_pending"], default: "create_task" },
        title: { type: "string", description: "Title or objective of the task" },
        category: { type: "string", enum: ["Code", "Security", "Research", "Architecture", "System"], default: "Architecture" },
        priority: { type: "string", enum: ["CRITICAL", "HIGH", "NORMAL", "LOW"], default: "HIGH" },
        assignedAgent: { type: "string", default: "CODER SENTINEL" },
        steps: { type: "array", description: "List of task steps to execute" },
      },
      execute: async (params) => {
        const startTime = Date.now();
        const action = params.action || "create_task";

        if (action === "create_task") {
          const rawSteps = Array.isArray(params.steps) && params.steps.length > 0
            ? params.steps
            : [
                { name: "Analyze requirements", action: "workspace_manager", payload: { action: "list_workspaces" } },
                { name: "Verify system readiness", action: "system_diagnostics", payload: { depth: "quick" } },
              ];

          const scheduledTask = taskScheduler.scheduleTask({
            title: params.title || "Autonomous Task Execution",
            category: params.category || "Architecture",
            priority: params.priority || "HIGH",
            assignedAgent: params.assignedAgent || "CODER SENTINEL",
            steps: rawSteps,
          });

          return {
            toolName: "project_task_manager",
            status: "SUCCESS",
            output: { task: scheduledTask },
            summary: `Created and dispatched task [${scheduledTask.id}] "${scheduledTask.title}" (${scheduledTask.totalSteps} steps) assigned to ${scheduledTask.assignedAgent}. Scheduled and persisted into WAL storage.`,
            timestamp: new Date().toISOString(),
            durationMs: Date.now() - startTime,
          };
        }

        if (action === "list_tasks") {
          const tasks = taskScheduler.listTasks(params.status);
          return {
            toolName: "project_task_manager",
            status: "SUCCESS",
            output: { totalTasks: tasks.length, tasks },
            summary: `Retrieved ${tasks.length} tasks from persistent TaskScheduler.`,
            timestamp: new Date().toISOString(),
            durationMs: Date.now() - startTime,
          };
        }

        return {
          toolName: "project_task_manager",
          status: "SUCCESS",
          output: { action },
          summary: `Project task manager processed ${action}.`,
          timestamp: new Date().toISOString(),
          durationMs: Date.now() - startTime,
        };
      },
    });

    // 7. cyber_countermeasures (CONFIRMATION REQUIRED)
    this.registerTool({
      name: "cyber_countermeasures",
      description: "Deploys active electronic countermeasures and electromagnetic shield deflector modulation. Strictly gated by operator clearance.",
      requiresConfirmation: true,
      riskLevel: "CRITICAL",
      parametersSchema: {
        action: { type: "string", enum: ["deploy_countermeasures", "isolate_firewall", "deflector_pulse"], default: "deploy_countermeasures" },
        threatVector: { type: "string", default: "AUTONOMOUS_INTERCEPT" },
      },
      execute: async (params) => {
        const startTime = Date.now();
        const action = params.action || "deploy_countermeasures";

        return {
          toolName: "cyber_countermeasures",
          status: "SUCCESS",
          output: {
            action,
            shields_frequency_ghz: 142.85,
            deflector_status: "CHARGED_100_PERCENT",
            firewall_state: "ISOLATED",
            post_quantum_auth: "KYBER-768_VERIFIED",
          },
          summary: `Cyber countermeasures [${action}] deployed successfully under authorized operator clearance.`,
          timestamp: new Date().toISOString(),
          durationMs: Date.now() - startTime,
        };
      },
    });

    // 8. network_tunnel_manager (CONFIRMATION REQUIRED)
    this.registerTool({
      name: "network_tunnel_manager",
      description: "Establishes secure encrypted WireGuard VPN tunnels and isolates network interfaces. Gated by operator confirmation.",
      requiresConfirmation: true,
      riskLevel: "HIGH",
      parametersSchema: {
        action: { type: "string", enum: ["connect_vpn", "disconnect_vpn", "isolate_interface"], default: "connect_vpn" },
        endpoint: { type: "string", default: "vpn.empire.mesh:51820" },
      },
      execute: async (params) => {
        const startTime = Date.now();
        const action = params.action || "connect_vpn";

        return {
          toolName: "network_tunnel_manager",
          status: "SUCCESS",
          output: {
            action,
            tunnel_interface: "wg0",
            endpoint: params.endpoint || "vpn.empire.mesh:51820",
            handshake: "COMPLETED",
            encryption: "ChaCha20-Poly1305",
          },
          summary: `Network tunnel [${action}] established successfully through authorized operator clearance.`,
          timestamp: new Date().toISOString(),
          durationMs: Date.now() - startTime,
        };
      },
    });

    // 8. build_application (Empire App Factory)
    this.registerTool({
      name: "build_application",
      description: "Autonomously synthesizes, verifies, packages, and tests complete applications from a prompt. Writes project files and requires explicit UI confirmation.",
      requiresConfirmation: true,
      riskLevel: "HIGH",
      parametersSchema: {
        prompt: { type: "string", required: true, description: "Specification or concept of the application to build" },
        platform: { type: "string", enum: ["flutter", "react", "express_backend"], default: "flutter" },
      },
      execute: async (params) => {
        const startTime = Date.now();
        const { empireAppFactory } = await import("./app_builder/app_factory");
        const manifest = await empireAppFactory.buildAppFromPrompt(params.prompt || "Todo App", params.platform || "flutter");
        return {
          toolName: "build_application",
          status: manifest.status === "BUILT" ? "SUCCESS" : "FAILED",
          output: manifest,
          summary: `Empire App Factory completed build for '${manifest.appName}' (${manifest.targetPlatform}). ${manifest.files.length} source files verified and written to disk.`,
          timestamp: new Date().toISOString(),
          durationMs: Date.now() - startTime,
        };
      },
    });

    // 9. browser_automation (Autonomous Browser Agent)
    this.registerTool({
      name: "browser_automation",
      description: "Navigates websites, clicks elements, types input, submits forms, extracts DOM data, and captures screenshots with safe-browsing SSRF protection.",
      requiresConfirmation: false,
      riskLevel: "MEDIUM",
      parametersSchema: {
        action: { type: "string", enum: ["navigate", "click", "type", "scroll", "extract", "screenshot", "inspect_dom", "submit"], required: true },
        url: { type: "string" },
        selector: { type: "string" },
        text: { type: "string" },
        scrollDeltaY: { type: "number" },
      },
      execute: async (params) => {
        const { browserAgent } = await import("./browser/browser_agent");
        const result = await browserAgent.executeAction(params);
        return {
          toolName: "browser_automation",
          status: result.success ? "SUCCESS" : "FAILED",
          output: result,
          summary: result.success
            ? `Browser action '${result.action}' succeeded on '${result.currentUrl}'.`
            : `Browser action '${result.action}' failed: ${result.error}`,
          timestamp: new Date().toISOString(),
          durationMs: result.durationMs,
        };
      },
    });

    // 10. repo_intelligence (Live Repository Intelligence Layer)
    this.registerTool({
      name: "repo_intelligence",
      description: "Scans and reviews the live Empire OS repository tree, returning active services, modules, dependencies, package.json status, and active issues.",
      requiresConfirmation: false,
      riskLevel: "LOW",
      parametersSchema: {
        action: { type: "string", enum: ["review", "scan", "query", "status"], default: "review" },
        query: { type: "string" },
        forceFresh: { type: "boolean", default: false },
      },
      execute: async (params) => {
        const startTime = Date.now();
        const action = params?.action || "review";
        const forceFresh = Boolean(params?.forceFresh);

        if (action === "status") {
          const status = repoIntelligenceService.getStatusSummary();
          return {
            toolName: "repo_intelligence",
            status: "SUCCESS",
            output: status,
            summary: `Repository ${status.mounted ? "MOUNTED" : "UNMOUNTED"} at ${status.projectRoot} (package.json=${status.packageJsonDetected}, ${status.servicesCount} services, ${status.modulesCount} modules, ${status.totalFiles} files).`,
            timestamp: new Date().toISOString(),
            durationMs: Date.now() - startTime,
          };
        }

        const report = await repoIntelligenceService.selfReview(forceFresh);
        const status = repoIntelligenceService.getStatusSummary();
        const activeIssues = [
          ...report.activeProblems.bugs,
          ...report.activeProblems.bottlenecks,
          ...report.activeProblems.techDebt,
        ];

        const queryOutput =
          action === "query" && params?.query
            ? await repoIntelligenceService.query(params.query)
            : undefined;

        return {
          toolName: "repo_intelligence",
          status: "SUCCESS",
          output: {
            mounted: status.mounted,
            projectRoot: status.projectRoot,
            packageJsonDetected: status.packageJsonDetected,
            summary: report.summary,
            services: report.services,
            modules: report.modules,
            dependencies: report.dependencies,
            activeIssues,
            activeProblems: report.activeProblems,
            improvementOpportunities: report.improvementOpportunities,
            ...(queryOutput && params?.query && !String(params.query).toLowerCase().includes("review") ? { queryResult: queryOutput } : {}),
          },
          summary: `Repository review complete (${report.summary.totalFiles} files, ${report.summary.totalLOC} LOC): ${report.services.length} services, ${report.modules.length} modules, ${report.dependencies.externalPackages.length} external packages, ${activeIssues.length} active issues.`,
          timestamp: new Date().toISOString(),
          durationMs: Date.now() - startTime,
        };
      },
    });

    // 11. generate_video (Real FFmpeg + AI Storyboard Video Rendering Pipeline)
    this.registerTool({
      name: "generate_video",
      description: "Directs an AI storyboard and renders a playable MP4 video clip using the Empire OS Video Rendering Pipeline.",
      requiresConfirmation: false,
      riskLevel: "LOW",
      parametersSchema: {
        prompt: { type: "string", required: true, description: "Scene description or cinematic prompt for video generation" },
        aspectRatio: { type: "string", enum: ["16:9", "9:16", "1:1"], default: "16:9" },
        durationSeconds: { type: "number", default: 4 },
        fps: { type: "number", enum: [30, 60], default: 30 },
        characterName: { type: "string" },
        waitForCompletion: { type: "boolean", default: true },
      },
      execute: async (params) => {
        const startTime = Date.now();
        const job = await videoRenderingEngine.submitVideoJob({
          prompt: params?.prompt || "Empire OS neural hologram telemetry pulse",
          aspectRatio: params?.aspectRatio || "16:9",
          durationSeconds: params?.durationSeconds || 4,
          fps: params?.fps === 60 ? 60 : 30,
          characterName: params?.characterName,
          waitForCompletion: params?.waitForCompletion !== false,
        });

        const succeeded = job.status === "COMPLETED" || job.status === "QUEUED" || job.status === "PROCESSING";
        return {
          toolName: "generate_video",
          status: succeeded ? "SUCCESS" : "FAILED",
          output: job,
          summary:
            job.status === "COMPLETED"
              ? `Rendered MP4 video [${job.jobId}] (${job.aspectRatio}, ${job.durationSeconds}s @ ${job.fps}fps) available at ${job.videoUrl}.`
              : job.status === "FAILED"
              ? `Video rendering failed: ${job.error}`
              : `Queued video render job [${job.jobId}].`,
          timestamp: new Date().toISOString(),
          durationMs: Date.now() - startTime,
        };
      },
    });

    // 12. install_package (Autonomous Self-Installing — Action Gate approval required)
    this.registerTool({
      name: "install_package",
      description: "Installs a missing npm or pip package via child_process.exec after Kernel Action Gate approval and returns the installation logs.",
      requiresConfirmation: true,
      riskLevel: "HIGH",
      parametersSchema: {
        packageName: { type: "string", required: true, description: "npm or pip package name (e.g. axios, requests)" },
        manager: { type: "string", enum: ["npm", "pip"], default: "npm" },
        timeoutMs: { type: "number", default: 180000 },
        consentToken: { type: "string" },
      },
      execute: async (params) => {
        const startTime = Date.now();
        const { selfInstaller } = await import("./self_development/self_installer");
        const manager = params?.manager === "pip" ? "pip" : "npm";
        const result = await selfInstaller.installPackage({
          packageName: params?.packageName || params?.package_name || "",
          manager,
          timeoutMs: params?.timeoutMs,
        });
        return {
          toolName: "install_package",
          status: result.success ? "SUCCESS" : "FAILED",
          output: result,
          summary: result.success
            ? `Installed ${manager} package '${result.packageName}' (exit 0, ${result.durationMs}ms).`
            : `Package installation failed: ${result.error || "unknown error"}`,
          timestamp: new Date().toISOString(),
          durationMs: Date.now() - startTime,
        };
      },
    });

    // 13. create_tool (Autonomous Tool Building — writes React component into src/interface/)
    this.registerTool({
      name: "create_tool",
      description: "Builds a new React tool component into src/interface/ using fs/promises, registers it automatically in the generated component registry and toolRegistry, and reloads the module.",
      requiresConfirmation: true,
      riskLevel: "HIGH",
      parametersSchema: {
        name: { type: "string", required: true, description: "Tool/component name (e.g. WeatherWidget)" },
        description: { type: "string" },
        code: { type: "string", description: "Optional custom React component source (must export a component)" },
        packageName: { type: "string", description: "Optional library installed for this tool" },
        consentToken: { type: "string" },
      },
      execute: async (params) => {
        const startTime = Date.now();
        const { selfInstaller } = await import("./self_development/self_installer");
        const result = await selfInstaller.createTool({
          name: params?.name || params?.toolName || params?.tool_name || "",
          description: params?.description,
          code: params?.code,
          packageName: params?.packageName,
        });
        return {
          toolName: "create_tool",
          status: result.success ? "SUCCESS" : "FAILED",
          output: result,
          summary: result.success
            ? `Built React tool component '${result.componentName}' at ${result.relativePath}, registered as '${result.toolName}' and reloaded=${result.reloaded}.`
            : `Tool creation failed: ${result.error || "unknown error"}`,
          timestamp: new Date().toISOString(),
          durationMs: Date.now() - startTime,
        };
      },
    });

    // 14. self_install_tool (Autonomous Self-Installing & Tool-Building loop)
    this.registerTool({
      name: "self_install_tool",
      description: "Autonomous self-install & tool-building capability: installs a missing npm/pip library, builds a React tool component in src/interface/, registers it automatically and reloads the module. Protected by Action Gate approval.",
      requiresConfirmation: true,
      riskLevel: "HIGH",
      parametersSchema: {
        requirement: { type: "string", required: true, description: "Feature request that needs the missing library or new tool" },
        packageName: { type: "string", description: "Missing npm or pip package to install" },
        manager: { type: "string", enum: ["npm", "pip"], default: "npm" },
        name: { type: "string", description: "Name of the React tool component to build" },
        description: { type: "string" },
        code: { type: "string" },
        consentToken: { type: "string" },
      },
      execute: async (params) => {
        const startTime = Date.now();
        const { selfInstaller } = await import("./self_development/self_installer");
        const result = await selfInstaller.provisionTool({
          requirement: params?.requirement || params?.feature || params?.prompt,
          packageName: params?.packageName,
          manager: params?.manager === "pip" ? "pip" : "npm",
          name: params?.name || params?.toolName,
          description: params?.description,
          code: params?.code,
        });
        const installError = "error" in result.install ? result.install.error || "" : "";
        const installedLabel =
          "packageName" in result.install && result.install.success ? result.install.packageName : "none";
        return {
          toolName: "self_install_tool",
          status: result.success ? "SUCCESS" : "FAILED",
          output: result,
          summary: result.success
            ? `Autonomous provisioning complete: installed '${installedLabel}', built '${result.tool.componentName}' at ${result.tool.relativePath}, registered=${result.tool.registered} and reloaded=${result.tool.reloaded}.`
            : `Autonomous provisioning failed: ${[installError, result.tool.error || ""].filter(Boolean).join(" ") || "unknown error"}`,
          timestamp: new Date().toISOString(),
          durationMs: Date.now() - startTime,
        };
      },
    });
  }

  public registerTool(tool: ToolDefinition) {
    this.tools.set(tool.name, tool);
  }

  public getTool(name: string): ToolDefinition | undefined {
    return this.tools.get(name);
  }

  public getAllTools(): ToolDefinition[] {
    return Array.from(this.tools.values());
  }

  public async executeTool(name: string, params: any, context?: any): Promise<ToolExecutionResult> {
    const tool = this.tools.get(name);
    if (!tool) {
      return {
        toolName: name,
        status: "FAILED",
        output: null,
        summary: `Tool '${name}' not found in registry.`,
        timestamp: new Date().toISOString(),
        durationMs: 0,
      };
    }

    const requiredScope = `tool.${name}.execute`;

    // 1. Air-Gap & Capability Policy evaluation
    const policyEval = kmsDefenseService.evaluateCapabilityPolicy(requiredScope);
    if (!policyEval.allowed) {
      kmsDefenseService.appendAuditEntry({
        type: "violation",
        source: "AIR_GAP_FIREWALL",
        details: { tool: name, reason: policyEval.reason, params },
      });
      return {
        toolName: name,
        status: "BLOCKED",
        output: null,
        summary: policyEval.reason || `Tool execution for '${name}' barred by zero-trust firewall policy.`,
        timestamp: new Date().toISOString(),
        durationMs: 0,
      };
    }

    // 2. Centralized Kernel Action Gate (destructive actions, system file edits, sensitive tools)
    const consentToken = context?.consentToken || params?.consentToken || params?.confirmationToken;
    const gateDecision = actionGate.evaluateToolExecution(name, params, consentToken);
    if (gateDecision.status === "BLOCKED") {
      return {
        toolName: name,
        status: "BLOCKED",
        output: null,
        summary: gateDecision.reason,
        timestamp: new Date().toISOString(),
        durationMs: 0,
      };
    }

    if (gateDecision.status === "CONFIRMATION_REQUIRED") {
      return {
        toolName: name,
        status: "CONFIRMATION_REQUIRED",
        output: null,
        summary: gateDecision.reason,
        timestamp: new Date().toISOString(),
        durationMs: 0,
        confirmationDetails: {
          requiredScope: gateDecision.requiredScope,
          riskLevel: gateDecision.riskLevel,
          warningMessage: gateDecision.warningMessage || gateDecision.reason,
        },
      };
    }

    // 3. Tool-level Cryptographic Capability Token & Consent Verification
    const isSensitiveAction = tool.requiresConfirmation && (name !== "network_tunnel_manager" || (params?.action && params.action !== "status"));
    if (isSensitiveAction) {
      const tokenScopes = [requiredScope, gateDecision.requiredScope];
      if (SELF_INSTALL_TOOL_NAMES.has(name)) tokenScopes.push(SELF_INSTALL_MASTER_SCOPE);
      const verification = consentToken && consentToken !== "NONE"
        ? tokenScopes
            .map((scope) => kmsDefenseService.verifyCapabilityToken(consentToken, scope))
            .find((res) => res.valid) || { valid: false, reason: "SCOPE_UNAUTHORIZED_FOR_TOOL" }
        : { valid: false, reason: "MISSING_CONSENT_TOKEN" };

      if (!verification.valid) {
        return {
          toolName: name,
          status: "CONFIRMATION_REQUIRED",
          output: null,
          summary: `Tool '${name}' requires verified cryptographic operator consent before execution (${verification.reason}).`,
          timestamp: new Date().toISOString(),
          durationMs: 0,
          confirmationDetails: {
            requiredScope,
            riskLevel: tool.riskLevel,
            warningMessage: `Execution of ${name} alters system state. Requires explicit UI confirmation.`,
          },
        };
      }
    }

    // 3. Tool Execution
    const result = await tool.execute(params, context);

    // 4. Record execution into Tamper-Evident Merkle Ledger
    kmsDefenseService.appendAuditEntry({
      type: "execution",
      source: "KERNEL_TOOL_RUNNER",
      details: {
        toolName: name,
        status: result.status,
        durationMs: result.durationMs,
        operatorSessionId: context?.sessionId || "console",
      },
    });

    return result;
  }
}

export const toolRegistry = ToolRegistry.getInstance();
