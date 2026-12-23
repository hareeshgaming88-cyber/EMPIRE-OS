// File: core/repo_intelligence/knowledge_graph.ts
/**
 * Empire OS // Repository Intelligence Layer: Knowledge Graph
 * 
 * Maps module relationships, service topologies, cross-system dependency graphs,
 * detects circular dependencies, and computes coupling metrics.
 */

import path from "path";
import {
  CircularDependency,
  KnowledgeGraphData,
  KnowledgeGraphEdge,
  KnowledgeGraphNode,
  RepoScanResult,
  ServiceDefinition,
} from "./types";

export class KnowledgeGraphEngine {
  private static instance: KnowledgeGraphEngine;

  private constructor() {}

  public static getInstance(): KnowledgeGraphEngine {
    if (!KnowledgeGraphEngine.instance) {
      KnowledgeGraphEngine.instance = new KnowledgeGraphEngine();
    }
    return KnowledgeGraphEngine.instance;
  }

  /**
   * Identify core services across codebase from scan results
   */
  public extractServices(scan: RepoScanResult): ServiceDefinition[] {
    const services: ServiceDefinition[] = [];

    // Catalog of known architectural services in Empire OS
    const servicePatterns = [
      { id: "srv:empire_kernel", name: "EmpireKernel", file: "core/empire_kernel.ts", mod: "core:kernel", type: "core_kernel" as const },
      { id: "srv:quantix_brain", name: "QuantixBrain", file: "core/quantix_brain.ts", mod: "core:kernel", type: "core_kernel" as const },
      { id: "srv:dual_engine_dispatcher", name: "DualEngineDispatcher", file: "core/dual_engine_dispatcher.ts", mod: "core:kernel", type: "core_kernel" as const },
      { id: "srv:qic_layer", name: "QICInteractionLayer", file: "core/qic.ts", mod: "core:kernel", type: "core_kernel" as const },
      { id: "srv:tool_registry", name: "ToolRegistry", file: "core/tools.ts", mod: "core:kernel", type: "core_kernel" as const },
      { id: "srv:ai_provider_manager", name: "AIProviderManager", file: "core/ai_provider_manager.ts", mod: "core:kernel", type: "core_kernel" as const },
      { id: "srv:kms_defense", name: "KMSDefenseService", file: "core/kms_defense_service.ts", mod: "core:security", type: "subsystem" as const },
      { id: "srv:database_manager", name: "DatabaseManager", file: "core/persistence/database_manager.ts", mod: "core:persistence", type: "subsystem" as const },
      { id: "srv:task_scheduler", name: "TaskScheduler", file: "core/scheduler/task_scheduler.ts", mod: "core:scheduler", type: "subsystem" as const },
      { id: "srv:agent_runtime", name: "AgentRuntimeLayer", file: "core/runtime/agent_runtime_layer.ts", mod: "core:runtime", type: "subsystem" as const },
      { id: "srv:browser_agent", name: "BrowserAgent", file: "core/browser/browser_agent.ts", mod: "core:browser", type: "subsystem" as const },
      { id: "srv:react_engine", name: "ReActEngine", file: "core/reasoning/react_loop.ts", mod: "core:reasoning", type: "subsystem" as const },
      { id: "srv:runtime_monitor", name: "RuntimeMonitor", file: "core/self_maintenance/runtime_monitor.ts", mod: "core:self_maintenance", type: "subsystem" as const },
      { id: "srv:repair_engine", name: "RepairEngine", file: "core/self_maintenance/repair_engine.ts", mod: "core:self_maintenance", type: "subsystem" as const },
      { id: "srv:capability_auditor", name: "CapabilityAuditor", file: "core/self_development/capability_auditor.ts", mod: "core:self_development", type: "subsystem" as const },
      { id: "srv:mission_queue", name: "MissionQueueManager", file: "core/autonomy/mission_queue_manager.ts", mod: "core:autonomy", type: "subsystem" as const },
      { id: "srv:autonomous_loop", name: "AutonomousWorkLoop", file: "core/autonomy/autonomous_work_loop.ts", mod: "core:autonomy", type: "subsystem" as const },
      { id: "srv:app_factory", name: "AppFactory", file: "core/app_builder/app_factory.ts", mod: "core:app_builder", type: "subsystem" as const },
      { id: "srv:android_device_bridge", name: "AndroidDeviceBridge", file: "core/app_builder/android_device_bridge.ts", mod: "core:app_builder", type: "subsystem" as const },
      { id: "srv:smoke_verifier", name: "SmokeVerifier", file: "core/app_builder/smoke_verifier.ts", mod: "core:app_builder", type: "subsystem" as const },
      { id: "srv:repo_intelligence", name: "RepoIntelligenceService", file: "core/repo_intelligence/repo_intelligence_service.ts", mod: "core:repo_intelligence", type: "subsystem" as const },
      { id: "srv:event_bus", name: "EventBusService", file: "server/event_bus_service.ts", mod: "server:services", type: "subsystem" as const },
      { id: "srv:jarvis_core", name: "JarvisCore", file: "server/jarvis/jarvis_core.ts", mod: "server:jarvis", type: "subsystem" as const },
    ];

    for (const pat of servicePatterns) {
      const parsedFile = scan.files[pat.file];
      const methods: string[] = [];
      const dependencies: string[] = [];

      if (parsedFile) {
        // Collect class methods
        parsedFile.symbols
          .filter((s) => s.kind === "method")
          .forEach((m) => methods.push(m.name.split(".").pop() || m.name));

        // Collect external/internal dependencies
        parsedFile.imports.forEach((imp) => {
          dependencies.push(imp.source);
        });

        services.push({
          id: pat.id,
          name: pat.name,
          file: pat.file,
          module: pat.mod,
          type: pat.type,
          exportedClassOrInstance: pat.name,
          methods: Array.from(new Set(methods)),
          dependencies: Array.from(new Set(dependencies)),
          status: "ACTIVE",
        });
      }
    }

    return services;
  }

  /**
   * Build complete Knowledge Graph from scan results
   */
  public buildKnowledgeGraph(scan: RepoScanResult): KnowledgeGraphData {
    const nodes: KnowledgeGraphNode[] = [];
    const edges: KnowledgeGraphEdge[] = [];
    const nodeIds = new Set<string>();

    const addNode = (node: KnowledgeGraphNode) => {
      if (!nodeIds.has(node.id)) {
        nodeIds.add(node.id);
        nodes.push(node);
      }
    };

    const addEdge = (edge: KnowledgeGraphEdge) => {
      edges.push(edge);
    };

    // 1. Module Nodes
    for (const [modId, mod] of Object.entries(scan.modules)) {
      addNode({
        id: `mod:${modId}`,
        label: mod.name,
        type: "module",
        category: mod.primaryLanguage,
        metadata: {
          fileCount: mod.fileCount,
          loc: mod.totalLinesOfCode,
          languages: mod.languages,
        },
      });

      // Module to module dependency edges
      for (const depId of mod.internalDependencies) {
        addEdge({
          id: `edge:mod:${modId}->${depId}`,
          source: `mod:${modId}`,
          target: `mod:${depId}`,
          type: "depends_on",
          weight: 1,
        });
      }

      // Module to external packages
      for (const pkg of mod.externalDependencies.slice(0, 10)) {
        const pkgNodeId = `pkg:${pkg}`;
        addNode({
          id: pkgNodeId,
          label: pkg,
          type: "package",
          category: "external",
        });

        addEdge({
          id: `edge:mod:${modId}->pkg:${pkg}`,
          source: `mod:${modId}`,
          target: pkgNodeId,
          type: "depends_on",
          weight: 1,
        });
      }
    }

    // 2. Service Nodes
    const services = this.extractServices(scan);
    for (const srv of services) {
      addNode({
        id: srv.id,
        label: srv.name,
        type: "service",
        category: srv.type,
        metadata: {
          file: srv.file,
          methodCount: srv.methods.length,
          status: srv.status,
        },
      });

      // Connect service to module
      addEdge({
        id: `edge:mod:${srv.module}->${srv.id}`,
        source: `mod:${srv.module}`,
        target: srv.id,
        type: "contains",
        weight: 2,
      });
    }

    // 3. Key File Nodes and Dependency Graph for Cycle Detection
    const fileAdjacency: Map<string, Set<string>> = new Map();

    for (const [relPath, file] of Object.entries(scan.files)) {
      if (!fileAdjacency.has(relPath)) {
        fileAdjacency.set(relPath, new Set());
      }

      const fileDir = path.dirname(relPath);

      for (const imp of file.imports) {
        if (imp.isRelative) {
          const targetNorm = path.normalize(path.join(fileDir, imp.source)).replace(/\\/g, "/");
          // Match to actual file
          for (const ext of ["", ".ts", ".tsx", ".js", ".jsx", "/index.ts", "/index.tsx"]) {
            const candidate = targetNorm + ext;
            if (scan.files[candidate]) {
              fileAdjacency.get(relPath)?.add(candidate);
              break;
            }
          }
        }
      }
    }

    // 4. Circular Dependency Detection via DFS
    const circularDependencies = this.detectCycles(fileAdjacency);

    // 5. Degree calculation & top hubs
    const inDegreeMap: Map<string, number> = new Map();
    const outDegreeMap: Map<string, number> = new Map();

    for (const node of nodes) {
      inDegreeMap.set(node.id, 0);
      outDegreeMap.set(node.id, 0);
    }

    for (const edge of edges) {
      outDegreeMap.set(edge.source, (outDegreeMap.get(edge.source) || 0) + 1);
      inDegreeMap.set(edge.target, (inDegreeMap.get(edge.target) || 0) + 1);
    }

    const topHubs = Array.from(nodeIds)
      .map((id) => ({
        id,
        inDegree: inDegreeMap.get(id) || 0,
        outDegree: outDegreeMap.get(id) || 0,
      }))
      .sort((a, b) => b.inDegree + b.outDegree - (a.inDegree + a.outDegree))
      .slice(0, 10);

    const isolatedNodes = Array.from(nodeIds).filter(
      (id) => (inDegreeMap.get(id) || 0) === 0 && (outDegreeMap.get(id) || 0) === 0
    );

    const density = nodes.length > 1 ? edges.length / (nodes.length * (nodes.length - 1)) : 0;

    return {
      nodes,
      edges,
      metrics: {
        totalNodes: nodes.length,
        totalEdges: edges.length,
        density: parseFloat(density.toFixed(4)),
        circularDependencies,
        topHubs,
        isolatedNodes,
      },
    };
  }

  /**
   * Cycle detection on file adjacency map
   */
  private detectCycles(adj: Map<string, Set<string>>): CircularDependency[] {
    const cycles: CircularDependency[] = [];
    const visited = new Set<string>();
    const recStack: string[] = [];
    const inStack = new Set<string>();

    const dfs = (u: string) => {
      visited.add(u);
      recStack.push(u);
      inStack.add(u);

      const neighbors = adj.get(u) || new Set();
      for (const v of neighbors) {
        if (!visited.has(v)) {
          dfs(v);
        } else if (inStack.has(v)) {
          // Cycle found!
          const cycleStartIndex = recStack.indexOf(v);
          if (cycleStartIndex !== -1) {
            const cyclePath = recStack.slice(cycleStartIndex);
            cyclePath.push(v); // close the cycle
            cycles.push({
              cycle: cyclePath,
              length: cyclePath.length - 1,
            });
          }
        }
      }

      recStack.pop();
      inStack.delete(u);
    };

    for (const node of adj.keys()) {
      if (!visited.has(node)) {
        dfs(node);
      }
    }

    // Deduplicate cycles that have the same cyclic set
    const uniqueCycles: CircularDependency[] = [];
    const seenSigs = new Set<string>();

    for (const c of cycles) {
      const sig = [...c.cycle.slice(0, -1)].sort().join("|");
      if (!seenSigs.has(sig)) {
        seenSigs.add(sig);
        uniqueCycles.push(c);
      }
    }

    return uniqueCycles;
  }
}

export const knowledgeGraphEngine = KnowledgeGraphEngine.getInstance();
