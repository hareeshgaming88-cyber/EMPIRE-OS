// File: core/runtime/agent_runtime_layer.ts
/**
 * Empire OS // Runtime Layer: Isolated Multi-Agent Worker Thread Pool
 * 
 * Provides true OS-grade process and thread isolation for autonomous agents.
 * Features fault isolation, dedicated V8 memory boundaries, exponential backoff
 * crash recovery, IPC RPC dispatch, and real-time health telemetry.
 */

import { Worker } from "node:worker_threads";
import path from "path";
import fs from "fs";

export type AgentRole = "SUPERVISOR" | "ARCHITECT" | "CODER" | "RESEARCHER" | "SENTINEL" | "MEMORY_MANAGER";

export interface AgentDescriptor {
  role: AgentRole;
  name: string;
  description: string;
  maxMemoryMb: number;
}

export interface AgentThreadState {
  role: AgentRole;
  name: string;
  worker: Worker | null;
  status: "ONLINE" | "INITIALIZING" | "BUSY" | "RECOVERING" | "CRASHED";
  restartCount: number;
  lastHeartbeat: number;
  lastHeapUsedMb: number;
  tasksCompleted: number;
  pendingTasks: Map<string, { resolve: (val: any) => void; reject: (err: any) => void; timeout: NodeJS.Timeout }>;
}

export class AgentRuntimeLayer {
  private static instance: AgentRuntimeLayer;
  private agents: Map<AgentRole, AgentThreadState> = new Map();
  private workerScriptPath: string;
  private heartbeatInterval: NodeJS.Timeout | null = null;
  private booted = false;

  private readonly AGENT_SPECS: AgentDescriptor[] = [
    { role: "SUPERVISOR", name: "Supervisor Sentinel", description: "Top-level plan monitor, health auditor, and failure recovery coordinator.", maxMemoryMb: 256 },
    { role: "ARCHITECT", name: "Architect Sentinel", description: "High-level modular decomposition across engine, core, power, industry, interface.", maxMemoryMb: 256 },
    { role: "CODER", name: "Coder Sentinel", description: "Software synthesizer, Flutter Dart generator, and compiler liaison.", maxMemoryMb: 384 },
    { role: "RESEARCHER", name: "Researcher Sentinel", description: "Semantic vector interrogator, technical knowledge crawler, and synthesis agent.", maxMemoryMb: 256 },
    { role: "SENTINEL", name: "Hardware Security Sentinel", description: "TPM 2.0 enclaves, KMS cryptographic token signing, and air-gap enforcer.", maxMemoryMb: 192 },
    { role: "MEMORY_MANAGER", name: "Memory Hive Sentinel", description: "Ebbinghaus forgetting curves, vector compaction, and sleep-cycle consolidation.", maxMemoryMb: 256 },
  ];

  private constructor() {
    this.workerScriptPath = path.resolve(process.cwd(), "core", "runtime", "agent_worker.cjs");
  }

  public static getInstance(): AgentRuntimeLayer {
    if (!AgentRuntimeLayer.instance) {
      AgentRuntimeLayer.instance = new AgentRuntimeLayer();
    }
    return AgentRuntimeLayer.instance;
  }

  private ensureBooted(): void {
    if (this.booted) return;
    this.booted = true;
    this.bootAllAgents();
    this.startHeartbeatLoop();
  }

  private bootAllAgents(): void {
    for (const spec of this.AGENT_SPECS) {
      this.spawnAgentWorker(spec);
    }
  }

  private spawnAgentWorker(spec: AgentDescriptor): void {
    let state = this.agents.get(spec.role);
    if (!state) {
      state = {
        role: spec.role,
        name: spec.name,
        worker: null,
        status: "INITIALIZING",
        restartCount: 0,
        lastHeartbeat: Date.now(),
        lastHeapUsedMb: 0,
        tasksCompleted: 0,
        pendingTasks: new Map(),
      };
      this.agents.set(spec.role, state);
    }

    try {
      const worker = new Worker(this.workerScriptPath, {
        workerData: { role: spec.role, name: spec.name },
        resourceLimits: { maxOldGenerationSizeMb: spec.maxMemoryMb },
      });

      state.worker = worker;
      state.status = "ONLINE";

      worker.on("message", (msg) => {
        if (!msg) return;

        if (msg.type === "WORKER_READY") {
          state!.status = "ONLINE";
          state!.lastHeartbeat = Date.now();
        } else if (msg.type === "PONG") {
          state!.lastHeartbeat = Date.now();
          if (msg.memory?.heapUsedMb) {
            state!.lastHeapUsedMb = msg.memory.heapUsedMb;
          }
        } else if (msg.type === "TASK_RESULT") {
          const { taskId, success, result, error } = msg;
          const pending = state!.pendingTasks.get(taskId);
          if (pending) {
            clearTimeout(pending.timeout);
            state!.pendingTasks.delete(taskId);
            state!.tasksCompleted++;
            if (success) pending.resolve(result);
            else pending.reject(new Error(error || "Worker task execution failed"));
          }
        }
      });

      worker.on("error", (err) => {
        console.error(`[AgentRuntime // ERROR] Agent ${spec.role} encountered worker error:`, err);
        this.handleAgentCrash(spec, state!);
      });

      worker.on("exit", (code) => {
        if (code !== 0) {
          console.warn(`[AgentRuntime // EXIT] Agent ${spec.role} exited unexpectedly with code ${code}.`);
          this.handleAgentCrash(spec, state!);
        }
      });
    } catch (err) {
      console.error(`[AgentRuntime] Failed to spawn worker for ${spec.role}:`, err);
      state.status = "CRASHED";
    }
  }

  private handleAgentCrash(spec: AgentDescriptor, state: AgentThreadState): void {
    state.status = "RECOVERING";
    state.restartCount++;

    // Terminate old worker
    if (state.worker) {
      state.worker.terminate().catch(() => {});
      state.worker = null;
    }

    // Reject all pending tasks for this crashed agent
    for (const [taskId, pending] of state.pendingTasks.entries()) {
      clearTimeout(pending.timeout);
      pending.reject(new Error(`Agent ${spec.role} crashed during execution of task ${taskId}`));
    }
    state.pendingTasks.clear();

    // Exponential backoff restart: min 100ms, max 5000ms
    const delay = Math.min(5000, 100 * Math.pow(1.5, Math.min(10, state.restartCount)));
    console.log(`[AgentRuntime] Scheduling auto-restart for agent ${spec.role} in ${delay}ms (Restart #${state.restartCount})...`);

    setTimeout(() => {
      this.spawnAgentWorker(spec);
    }, delay);
  }

  /**
   * Dispatches a task to an isolated agent worker thread with IPC roundtrip
   */
  public async dispatchTask<T = any>(
    role: AgentRole,
    action: string,
    payload: Record<string, any> = {},
    timeoutMs: number = 30000
  ): Promise<T> {
    this.ensureBooted();
    const state = this.agents.get(role);
    if (!state || !state.worker || state.status !== "ONLINE") {
      throw new Error(`Agent ${role} is currently unavailable (Status: ${state?.status || "UNKNOWN"})`);
    }

    const taskId = `ipc-task-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;

    return new Promise<T>((resolve, reject) => {
      const timeout = setTimeout(() => {
        state.pendingTasks.delete(taskId);
        reject(new Error(`Timeout awaiting IPC response from agent ${role} for action '${action}' after ${timeoutMs}ms`));
      }, timeoutMs);

      state.pendingTasks.set(taskId, { resolve, reject, timeout });

      state.worker!.postMessage({
        type: "EXECUTE_TASK",
        taskId,
        action,
        payload,
      });
    });
  }

  private startHeartbeatLoop(): void {
    this.heartbeatInterval = setInterval(() => {
      const now = Date.now();
      for (const [role, state] of this.agents.entries()) {
        if (state.worker && state.status === "ONLINE") {
          state.worker.postMessage({ type: "PING" });
          // Check for stalled heartbeat (> 20s)
          if (now - state.lastHeartbeat > 20000) {
            console.warn(`[AgentRuntime] Agent ${role} missed heartbeats. Triggering stall recovery.`);
            const spec = this.AGENT_SPECS.find(s => s.role === role);
            if (spec) this.handleAgentCrash(spec, state);
          }
        }
      }
    }, 10000);

    if (this.heartbeatInterval.unref) {
      this.heartbeatInterval.unref();
    }
  }

  /**
   * Returns live multi-agent observability telemetry
   */
  public getTelemetry(): {
    totalAgents: number;
    onlineCount: number;
    agents: Array<{
      role: AgentRole;
      name: string;
      status: string;
      restarts: number;
      heapUsedMb: number;
      tasksCompleted: number;
      pendingTasksCount: number;
    }>;
  } {
    this.ensureBooted();
    const agentsList = Array.from(this.agents.values()).map(a => ({
      role: a.role,
      name: a.name,
      status: a.status,
      restarts: a.restartCount,
      heapUsedMb: a.lastHeapUsedMb,
      tasksCompleted: a.tasksCompleted,
      pendingTasksCount: a.pendingTasks.size,
    }));

    const onlineCount = agentsList.filter(a => a.status === "ONLINE").length;

    return {
      totalAgents: agentsList.length,
      onlineCount,
      agents: agentsList,
    };
  }

  public shutdown(): void {
    this.booted = false;
    if (this.heartbeatInterval) {
      clearInterval(this.heartbeatInterval);
      this.heartbeatInterval = null;
    }
    for (const state of this.agents.values()) {
      if (state.worker) {
        state.worker.terminate().catch(() => {});
        state.worker = null;
      }
    }
  }
}

export const agentRuntimeLayer = AgentRuntimeLayer.getInstance();
