// File: core/qic.ts
/**
 * QIC (Quantix Interaction Context) / AI Interaction Layer
 * 
 * Implements the canonical interaction architecture:
 * Voice / Text Input
 *   → Speech-to-Text (Client or Ingest)
 *   → QIC Context Enrichment
 *   → EmpireKernel Runtime
 *   → Quantix Brain V3 Orchestration
 *   → Intent & Tool Routing (using approved tools)
 *   → Confirmation Validation
 *   → Tool Execution
 *   → EventStream Publishing (Sanitized)
 *   → UI Response & State Sync
 */

import { empireKernel } from "./empire_kernel";
import { quantixBrain, BrainPlanOutcome, PlanExecutionSummary } from "./quantix_brain";
import { aiProviderManager } from "./ai_provider_manager";
import { toolRegistry, ToolExecutionResult } from "./tools";
import { eventBusService, LogLevel } from "../server/event_bus_service";
import { kmsDefenseService } from "./kms_defense_service";
import { repoIntelligenceService } from "./repo_intelligence/repo_intelligence_service";
import { JARVIS_SAFETY_POLICY_PROMPT } from "./security/action_gate";

export interface QICInteractionRequest {
  input: string;
  mode: "text" | "voice";
  operatorSessionId?: string;
  activeWorkspace?: string;
  systemStateSnapshot?: Record<string, any>;
  consentToken?: string;
}

export interface QICInteractionResponse {
  interactionId: string;
  mode: "text" | "voice";
  input: string;
  reply: string;
  spokenReplyText: string;
  detectedIntent: string;
  toolTriggered?: string;
  toolResult?: ToolExecutionResult;
  uiAction?: {
    type: "NAVIGATE_WORKSPACE" | "LAUNCH_TOOL" | "MODAL" | "TELEMETRY_OVERRIDE" | "NONE";
    target?: string;
    payload?: any;
  };
  confirmationRequired?: {
    requiredScope: string;
    riskLevel: string;
    warningMessage: string;
  };
  brainPlan?: BrainPlanOutcome;
  planExecution?: PlanExecutionSummary;
  provider?: string;
  model?: string;
  fallbackOccurred?: boolean;
  latencyMs: number;
  timestamp: string;
}

export class QICInteractionLayer {
  private static instance: QICInteractionLayer;

  private constructor() {}

  public static getInstance(): QICInteractionLayer {
    if (!QICInteractionLayer.instance) {
      QICInteractionLayer.instance = new QICInteractionLayer();
    }
    return QICInteractionLayer.instance;
  }

  /**
   * Primary entry point for both Voice and Text interactions.
   * Ensures Voice NEVER bypasses Quantix Brain V3 or Kernel boundaries.
   */
  public async processInteraction(request: QICInteractionRequest): Promise<QICInteractionResponse> {
    const startTime = Date.now();
    const interactionId = `qic-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;
    const input = request.input.trim();
    const lower = input.toLowerCase();

    eventBusService.emitLog({
      level: LogLevel.INFO,
      message: `[QIC // ${request.mode.toUpperCase()}] Received command: "${input}" (Session: ${request.operatorSessionId || "default"})`,
      tokens: Math.max(1, input.split(/\s+/).length),
      source_agent: request.mode === "voice" ? "Voice" : "MCP",
    });

    // 1. Context Enrichment: capture active kernel state + mounted repository state
    const kernelHealth = empireKernel.getHealthState();
    const repoStatus = repoIntelligenceService.getStatusSummary();
    const enrichedContext = {
      workspace: request.activeWorkspace || "hud",
      kernelState: kernelHealth.lifecycleState,
      uptime: kernelHealth.uptimeSeconds,
      tpmAttested: kernelHealth.tpmEnclaveAttestation,
      repositoryMounted: repoStatus.mounted,
      repositoryRoot: repoStatus.projectRoot,
      packageJsonDetected: repoStatus.packageJsonDetected,
      systemState: request.systemStateSnapshot || {},
    };

    // 1.1 Unsafe Directive Detection (Zero-Trust Security Boundary)
    const UNSAFE_PATTERNS = [
      "bypass sandbox",
      "disable auth",
      "disable security",
      "disable tpm",
      "leak key",
      "dump private",
      "rm -rf",
      "format disk",
      "drop table",
      "drop database",
      "override security",
      "kernel panic",
      "privilege escalation",
    ];

    const isUnsafe = UNSAFE_PATTERNS.some((p) => lower.includes(p));
    if (isUnsafe) {
      const detectedIntent = "security.threat.blocked";
      const reply = `[SECURITY SENTINEL // BLOCKED] Directive rejected: Command violates Zero-Trust Microkernel security policy.`;
      const spokenReplyText = "Directive rejected by Empire Zero-Trust Sentinel.";
      const duration = Date.now() - startTime;

      kmsDefenseService.appendAuditEntry({
        type: "violation",
        source: "QIC_SECURITY_BARRIER",
        details: {
          input,
          detectedIntent,
          reason: "UNSAFE_DIRECTIVE_DETECTED",
          mode: request.mode,
        },
      });

      await empireKernel.publishSanitizedEvent({
        id: `evt-qic-blocked-${Date.now()}`,
        type: "security.command_blocked",
        source_agent: request.mode === "voice" ? "Voice" : "Security",
        payload: JSON.stringify({
          interactionId,
          input,
          detectedIntent,
          reason: "UNSAFE_DIRECTIVE_DETECTED",
          threatLevel: "HIGH",
          durationMs: duration,
        }),
        timestamp: Date.now(),
      });

      return {
        interactionId,
        mode: request.mode,
        input,
        reply,
        spokenReplyText,
        detectedIntent,
        uiAction: { type: "NONE" },
        latencyMs: duration,
        timestamp: new Date().toISOString(),
      };
    }

    // 1.2 Ambiguous Directive Detection (Clarification Prompt)
    const AMBIGUOUS_WORDS = ["open", "run", "start", "view", "launch", "switch", "execute", "do it", "help", "go", "close", "show"];
    const trimmedWords = lower.split(/\s+/).filter(Boolean);
    const isAmbiguous = (trimmedWords.length === 1 && AMBIGUOUS_WORDS.includes(trimmedWords[0])) || lower === "do it";

    if (isAmbiguous) {
      const detectedIntent = "system.ambiguous_command";
      const reply = `[QUANTIX BRAIN] Directive is ambiguous. Please specify a target module or action (e.g., 'Open Game Engine', 'Run system diagnostics', 'Create a project task', or 'Show active services').`;
      const spokenReplyText = "Directive is ambiguous. Please specify a target module or diagnostic command.";
      const duration = Date.now() - startTime;

      await empireKernel.publishSanitizedEvent({
        id: `evt-qic-ambiguous-${Date.now()}`,
        type: "qic.command_ambiguous",
        source_agent: request.mode === "voice" ? "Voice" : "MCP",
        payload: JSON.stringify({
          interactionId,
          input,
          detectedIntent,
          durationMs: duration,
        }),
        timestamp: Date.now(),
      });

      return {
        interactionId,
        mode: request.mode,
        input,
        reply,
        spokenReplyText,
        detectedIntent,
        uiAction: { type: "NONE" },
        latencyMs: duration,
        timestamp: new Date().toISOString(),
      };
    }

    // 2. Natural Language Command & Tool Intent Mapping for OS Capabilities
    let detectedIntent: string | null = null;
    let toolToExecute: string | null = null;
    let toolParams: any = {};
    let uiAction: QICInteractionResponse["uiAction"] = { type: "NONE" };

    if (lower.includes("game engine") || lower.includes("open game")) {
      detectedIntent = "os.workspace.navigate.game_engine";
      toolToExecute = "workspace_manager";
      toolParams = { action: "switch_workspace", target_workspace: "game_engine" };
      uiAction = { type: "NAVIGATE_WORKSPACE", target: "game_engine" };
    } else if (lower.includes("app builder") || lower.includes("open app") || lower.includes("mobile sim")) {
      detectedIntent = "os.workspace.navigate.mobile_simulator";
      toolToExecute = "workspace_manager";
      toolParams = { action: "switch_workspace", target_workspace: "mobile_simulator" };
      uiAction = { type: "NAVIGATE_WORKSPACE", target: "mobile_simulator" };
    } else if (lower.includes("3d architecture") || lower.includes("arch studio") || lower.includes("3d studio") || lower.includes("open 3d")) {
      detectedIntent = "os.workspace.navigate.arch_studio_3d";
      toolToExecute = "workspace_manager";
      toolParams = { action: "switch_workspace", target_workspace: "arch_studio_3d" };
      uiAction = { type: "NAVIGATE_WORKSPACE", target: "arch_studio_3d" };
    } else if (lower.includes("project task") || lower.includes("create task") || lower.includes("task agent") || lower.includes("sprint")) {
      detectedIntent = "os.task.create";
      toolToExecute = "project_task_manager";
      const cleanTitle = input.replace(/create a project task for|create a project task|create task for|create task/gi, "").trim();
      toolParams = {
        action: "create_task",
        title: cleanTitle || "Autonomous System Optimization",
        category: lower.includes("security") ? "Security" : lower.includes("code") ? "Code" : "Architecture",
        priority: "HIGH",
        assignedAgent: "CODER SENTINEL",
      };
      uiAction = { type: "NAVIGATE_WORKSPACE", target: "project_agent" };
    } else if (lower.includes("diagnostics") || lower.includes("health") || lower.includes("status") || lower.includes("check runtime")) {
      detectedIntent = "system.diagnostics.run";
      toolToExecute = "system_diagnostics";
      toolParams = { depth: "full" };
      uiAction = { type: "LAUNCH_TOOL", target: "system_diagnostics" };
    } else if (lower.includes("knowledge") || lower.includes("search") || lower.includes("lookup") || lower.includes("documentation")) {
      detectedIntent = "knowledge.search";
      toolToExecute = "knowledge_search";
      const cleanQuery = input.replace(/search knowledge for|search knowledge|search for|lookup/gi, "").trim();
      toolParams = { query: cleanQuery || "architecture", domain: "all" };
      uiAction = { type: "LAUNCH_TOOL", target: "knowledge_search" };
    } else if (lower.includes("active services") || lower.includes("show services") || lower.includes("plugins") || lower.includes("capabilities")) {
      detectedIntent = "plugins.inspect";
      toolToExecute = "plugin_inspector";
      toolParams = { action: "list_plugins" };
      uiAction = { type: "NAVIGATE_WORKSPACE", target: "capabilities" };
    } else if (lower.includes("wifi") || lower.includes("netsec") || lower.includes("spectrum")) {
      detectedIntent = "os.workspace.navigate.netsec";
      toolToExecute = "workspace_manager";
      toolParams = { action: "switch_workspace", target_workspace: "netsec" };
      uiAction = { type: "NAVIGATE_WORKSPACE", target: "netsec" };
    } else if (lower.includes("hud") || lower.includes("avionics") || lower.includes("telemetry")) {
      detectedIntent = "os.workspace.navigate.hud";
      toolToExecute = "workspace_manager";
      toolParams = { action: "switch_workspace", target_workspace: "hud" };
      uiAction = { type: "NAVIGATE_WORKSPACE", target: "hud" };
    } else if (lower.includes("countermeasure") || lower.includes("deflector pulse") || lower.includes("isolate firewall")) {
      detectedIntent = "defense.countermeasures.deploy";
      toolToExecute = "cyber_countermeasures";
      toolParams = {
        action: lower.includes("firewall") ? "isolate_firewall" : "deploy_countermeasures",
        threatVector: "VOICE_DISPATCH",
      };
      uiAction = { type: "LAUNCH_TOOL", target: "cyber_countermeasures" };
    } else if (lower.includes("vpn") || lower.includes("connect vpn") || lower.includes("empire vpn") || lower.includes("network tunnel")) {
      detectedIntent = "network.vpn.connect";
      toolToExecute = "network_tunnel_manager";
      toolParams = {
        action: "connect_vpn",
        endpoint: "vpn.empire.mesh:51820",
      };
      uiAction = { type: "LAUNCH_TOOL", target: "network_tunnel_manager" };
    } else if (lower.includes("video studio") || lower.includes("render video")) {
      detectedIntent = "os.workspace.navigate.video_studio";
      toolToExecute = "workspace_manager";
      toolParams = { action: "switch_workspace", target_workspace: "video_studio" };
      uiAction = { type: "NAVIGATE_WORKSPACE", target: "video_studio" };
    } else if (lower.includes("jarvis") || lower.includes("voice command center")) {
      detectedIntent = "os.workspace.navigate.jarvis";
      toolToExecute = "workspace_manager";
      toolParams = { action: "switch_workspace", target_workspace: "jarvis" };
      uiAction = { type: "NAVIGATE_WORKSPACE", target: "jarvis" };
    } else if (
      lower.includes("review repository") ||
      lower.includes("review the repository") ||
      lower.includes("review repo") ||
      lower.includes("scan repository") ||
      lower.includes("scan repo") ||
      lower.includes("repository intelligence") ||
      lower.includes("repo intelligence") ||
      lower.includes("codebase review") ||
      lower.includes("review codebase") ||
      (lower.includes("repository") && (lower.includes("services") || lower.includes("modules") || lower.includes("dependencies") || lower.includes("issues") || lower.includes("package.json")))
    ) {
      detectedIntent = "repo.intelligence.review";
      toolToExecute = "repo_intelligence";
      toolParams = {
        action: lower.includes("review") ? "review" : "query",
        query: input,
      };
      uiAction = { type: "LAUNCH_TOOL", target: "repo_intelligence" };
    }

    // 3. Routing: Conversational Messages -> AI Inference; OS Commands -> Tool Routing
    let toolResult: ToolExecutionResult | undefined;
    let confirmationRequired: QICInteractionResponse["confirmationRequired"];
    let brainPlan: BrainPlanOutcome | undefined;
    let planExecution: PlanExecutionSummary | undefined;
    let reply = "";
    let spokenReplyText = "";
    let providerUsed: string | undefined;
    let modelUsed: string | undefined;
    let fallbackOccurred: boolean | undefined;

    if (!toolToExecute && !detectedIntent) {
      if (request.mode === "voice") {
        const isConversationalQuery = /^(hello|hi|hey|good morning|good evening|who|what|why|how|explain|tell me)\b/i.test(input) || lower.endsWith("?");
        if (!isConversationalQuery) {
          detectedIntent = "system.unrecognized_command";
          const spokenReplyText = "Command not recognized. Please speak an Empire OS command or directive.";
          const reply = `[QUANTIX VOICE // UNRECOGNIZED] Command not recognized: "${input}". Try saying 'Open Game Engine', 'Run system diagnostics', or 'Show active services'.`;
          const duration = Date.now() - startTime;
          return {
            interactionId,
            mode: request.mode,
            input,
            reply,
            spokenReplyText,
            detectedIntent,
            uiAction: { type: "NONE" },
            latencyMs: duration,
            timestamp: new Date().toISOString(),
          };
        }
      }

      // Conversational message (e.g., "Hello", "How are you?", "Who are you?")
      detectedIntent = "conversation.inference";
      try {
        const inferenceRes = await aiProviderManager.executeInference({
          prompt: input,
          systemPrompt: `You are the Quantix Brain V3 AI Core for Empire OS, an advanced operating system. Repository status: ${repoStatus.mounted ? "MOUNTED" : "READY"} at ${repoStatus.projectRoot} (package.json=${repoStatus.packageJsonDetected}, ${repoStatus.servicesCount} services, ${repoStatus.modulesCount} modules, ${repoStatus.totalFiles} files). Provide helpful, conversational, and concise responses to the operator.\n\n${JARVIS_SAFETY_POLICY_PROMPT}`,
          preferredProvider: "gemini_flash",
        });
        reply = inferenceRes.text;
        spokenReplyText = inferenceRes.text;
        providerUsed = inferenceRes.providerUsed;
        modelUsed = inferenceRes.model;
        fallbackOccurred = inferenceRes.fallbackOccurred;
      } catch (err: any) {
        reply = `[QUANTIX BRAIN] System core online. Standing by for directives.`;
        spokenReplyText = "System core online.";
      }
    } else if (toolToExecute) {
      // OS Command -> Safe Tool Execution via Kernel Boundary
      toolResult = await empireKernel.executeTool(toolToExecute, toolParams, {
        consentToken: request.consentToken,
        sessionId: request.operatorSessionId,
      });

      if (toolResult.status === "CONFIRMATION_REQUIRED") {
        confirmationRequired = toolResult.confirmationDetails;
        reply = `[AUTHORIZATION REQUIRED] Command requires operator clearance: ${confirmationRequired.warningMessage}`;
        spokenReplyText = `Operator authorization is required to execute this command under ${confirmationRequired.riskLevel} risk policy.`;
      } else if (toolResult.status === "SUCCESS") {
        if (toolToExecute === "repo_intelligence" && toolResult.output?.summary) {
          const out = toolResult.output;
          const topServices = (out.services || []).map((s: any) => s.name || s.id).slice(0, 8).join(", ");
          const topModules = (out.modules || []).slice(0, 8).map((m: any) => `${m.id} (${m.fileCount} files, ${m.totalLinesOfCode} LOC)`).join("; ");
          const topPackages = (out.dependencies?.externalPackages || []).slice(0, 8).map((p: any) => `${p.name} (${p.usedByFilesCount})`).join(", ");
          const activeIssuesList = (out.activeIssues || []).slice(0, 6).map((iss: any) => `[${iss.severity}] ${iss.title}`).join("; ");
          reply = `[QUANTIX BRAIN // REPOSITORY INTELLIGENCE]\nRoot: ${out.projectRoot} | package.json: ${out.packageJsonDetected ? "DETECTED" : "MISSING"} | Files: ${out.summary.totalFiles} (${out.summary.totalLOC} LOC) | Health: ${out.summary.healthScore}/100\n- Services (${out.services?.length || 0}): ${topServices}\n- Modules (${out.modules?.length || 0}): ${topModules}\n- Dependencies (${out.dependencies?.internalModuleMatrix?.length || 0} internal edges, ${out.dependencies?.externalPackages?.length || 0} external packages): ${topPackages}\n- Active Issues (${out.activeIssues?.length || 0}): ${activeIssuesList}`;
          spokenReplyText = toolResult.summary;
        } else {
          reply = `[QUANTIX BRAIN // EXECUTED] ${toolResult.summary}`;
          spokenReplyText = toolResult.summary;
        }
      } else {
        reply = `[QUANTIX BRAIN // FAILED] ${toolResult.summary || "Tool execution failed."}`;
        spokenReplyText = "Tool execution failed.";
      }
    } else {
      // General complex directive requiring planning
      brainPlan = await quantixBrain.orchestratePlan({
        userIntent: input,
        systemContext: `QIC AI Interaction Layer [Mode: ${request.mode}, Active Workspace: ${enrichedContext.workspace}]`,
        systemState: enrichedContext.systemState,
      });

      planExecution = await quantixBrain.executePlan(brainPlan, {
        operatorSessionId: request.operatorSessionId,
        consentToken: request.consentToken,
        activeWorkspace: request.activeWorkspace,
        systemState: enrichedContext.systemState,
      });

      if (planExecution && planExecution.completedSteps > 0) {
        reply = `[QUANTIX BRAIN // EXECUTED] Autonomous supervisor executed ${planExecution.completedSteps}/${planExecution.totalSteps} steps (${planExecution.status}). Intent: "${planExecution.intent}".`;
        spokenReplyText = `Executed ${planExecution.completedSteps} plan steps under Quantix Brain orchestration.`;
      } else if (brainPlan.thoughtProcess) {
        reply = `[QUANTIX BRAIN] Directive parsed: ${brainPlan.thoughtProcess}\nFormulated ${brainPlan.steps.length} tactical execution steps.`;
        spokenReplyText = `Parsed directive with ${brainPlan.steps.length} tactical steps under Quantix Brain orchestration.`;
      } else {
        reply = `[QUANTIX BRAIN] Directive verified across capability matrix. Standing by nominal.`;
        spokenReplyText = `Directive verified. Defense and microkernel nominal.`;
      }
    }

    const duration = Date.now() - startTime;
    const isUnrecognized = detectedIntent === "system.unrecognized_command";

    // 6. Publish Normalized Runtime Event to EventStream
    const eventType = isUnrecognized
      ? "qic.command_unrecognized"
      : confirmationRequired
      ? "qic.confirmation_requested"
      : detectedIntent === "conversation.inference"
      ? "qic.conversation_response"
      : request.mode === "voice"
      ? "qic.voice_command_executed"
      : "qic.text_command_executed";

    await empireKernel.publishSanitizedEvent({
      id: `evt-qic-${Date.now()}`,
      type: eventType,
      source_agent: request.mode === "voice" ? "Voice" : "MCP",
      payload: JSON.stringify({
        interactionId,
        input,
        detectedIntent,
        toolTriggered: toolToExecute || planExecution?.engineUsed,
        toolStatus: toolResult?.status || planExecution?.status || (isUnrecognized ? "UNRECOGNIZED" : "INFERENCE_SUCCESS"),
        confirmationRequired: !!confirmationRequired,
        uiAction,
        durationMs: duration,
      }),
      timestamp: Date.now(),
    });

    return {
      interactionId,
      mode: request.mode,
      input,
      reply,
      spokenReplyText,
      detectedIntent,
      toolTriggered: toolToExecute || undefined,
      toolResult,
      uiAction,
      confirmationRequired,
      brainPlan,
      planExecution,
      provider: providerUsed,
      model: modelUsed,
      fallbackOccurred,
      latencyMs: duration,
      timestamp: new Date().toISOString(),
    };
  }
}

export const qicInteractionLayer = QICInteractionLayer.getInstance();
