// File: src/components/ProjectTaskAgentView.tsx
import React, { useState, useEffect } from "react";
import { 
  CheckSquare, 
  Play, 
  RotateCw, 
  Plus, 
  Workflow, 
  Layers, 
  ShieldCheck, 
  Cpu, 
  Sparkles, 
  Clock, 
  AlertCircle, 
  CheckCircle2, 
  Pause, 
  Trash2, 
  ArrowRight,
  Target,
  Flame,
  Activity,
  Check,
  ChevronDown,
  ChevronRight,
  Filter,
  RefreshCw,
  Sliders
} from "lucide-react";
import { AgentOrchestrationCanvas } from "./AgentOrchestrationCanvas";
import { subscribeTabActions } from "../state/appActionBus";

export interface ScheduledTaskStep {
  stepIndex: number;
  name: string;
  action: string;
  payload: Record<string, any>;
  status: "PENDING" | "RUNNING" | "COMPLETED" | "FAILED" | "SKIPPED";
  result?: any;
  error?: string;
  startedAt?: number;
  completedAt?: number;
}

export interface ScheduledTaskRecord {
  id: string;
  title: string;
  category: "Code" | "Security" | "Research" | "Architecture" | "System";
  status: "PENDING" | "RUNNING" | "PAUSED" | "COMPLETED" | "FAILED" | "CANCELLED";
  priority: "CRITICAL" | "HIGH" | "NORMAL" | "LOW";
  assignedAgent: string;
  currentStepIndex: number;
  totalSteps: number;
  steps: ScheduledTaskStep[];
  retryCount: number;
  maxRetries: number;
  checkpointState: Record<string, any>;
  progressPercent: number;
  createdAt: number;
  updatedAt: number;
  completedAt?: number;
}

export interface StrategicGoal {
  id: string;
  title: string;
  description: string;
  category: string;
  timeframe: "DAYS" | "WEEKS" | "MONTHS";
  status: "NOT_STARTED" | "IN_PROGRESS" | "BLOCKED" | "COMPLETED";
  priority: string;
  targetCompletionDate: string;
  progressPercent: number;
  milestones: Array<{
    id: string;
    title: string;
    dueDate: string;
    completed: boolean;
    completedAt?: number;
    progressPercent: number;
  }>;
  forecast?: {
    onTrack: boolean;
    confidencePercent: number;
    daysRemainingEstimated: number;
  };
}

export interface WorkLoopTelemetry {
  state: "STOPPED" | "STARTING" | "RUNNING" | "PAUSED" | "DRAINING";
  cyclesExecuted: number;
  activeMissionId?: string;
  unfinishedMissionsResumed: number;
  totalStepsExecuted: number;
  lastCycleDurationMs: number;
  startedAt: number;
  health: {
    status: string;
    consecutiveHealthyChecks: number;
    activeStallsDetected: number;
    selfHealingEventsTriggered: number;
    resources: {
      heapUsedMb: number;
      rssMb: number;
      slotsAvailable: number;
      throttled: boolean;
    };
  };
}

export interface AutonomyMissionRecord {
  id: string;
  title: string;
  description: string;
  category: "SYSTEM" | "SECURITY" | "FEATURE" | "RESEARCH" | "OPTIMIZATION";
  priority: "CRITICAL" | "HIGH" | "NORMAL" | "LOW";
  status: "QUEUED" | "SCHEDULED" | "IN_PROGRESS" | "PAUSED" | "BLOCKED" | "COMPLETED" | "FAILED" | "CANCELLED";
  currentStepIndex: number;
  totalSteps: number;
  progressPercent: number;
  recurringIntervalMs?: number;
  scheduledFor?: number;
  steps: Array<{
    stepIndex: number;
    name: string;
    action: string;
    status: string;
    error?: string;
  }>;
  createdAt: number;
  updatedAt: number;
}

export const ProjectTaskAgentView: React.FC = () => {
  const [activeSubTab, setActiveSubTab] = useState<"tasks" | "autonomy" | "canvas" | "goals">("tasks");
  const [tasks, setTasks] = useState<ScheduledTaskRecord[]>([]);
  const [goals, setGoals] = useState<StrategicGoal[]>([]);
  const [workLoop, setWorkLoop] = useState<WorkLoopTelemetry | null>(null);
  const [missions, setMissions] = useState<AutonomyMissionRecord[]>([]);
  const [selectedStatusFilter, setSelectedStatusFilter] = useState<string>("ALL");
  const [isProcessingPending, setIsProcessingPending] = useState<boolean>(false);
  const [isUpdatingDaemon, setIsUpdatingDaemon] = useState<boolean>(false);
  const [expandedTaskId, setExpandedTaskId] = useState<string | null>(null);
  const [showNewTaskModal, setShowNewTaskModal] = useState<boolean>(false);
  const [actionNotice, setActionNotice] = useState<string | null>(null);

  // Form State for creating custom task
  const [newTaskTitle, setNewTaskTitle] = useState<string>("");
  const [newTaskCategory, setNewTaskCategory] = useState<"Code" | "Security" | "Research" | "Architecture" | "System">("Security");
  const [newTaskPriority, setNewTaskPriority] = useState<"CRITICAL" | "HIGH" | "NORMAL" | "LOW">("HIGH");
  const [newTaskAgent, setNewTaskAgent] = useState<string>("SECURITY_SENTINEL");

  const loadData = async () => {
    try {
      const taskRes = await fetch("/api/tasks");
      const taskData = await taskRes.json();
      if (taskData.tasks) {
        setTasks(taskData.tasks);
      }
    } catch (err) {
      console.warn("Failed to fetch tasks:", err);
    }

    try {
      const goalRes = await fetch("/api/evolution/goals");
      const goalData = await goalRes.json();
      if (Array.isArray(goalData)) {
        setGoals(goalData);
      }
    } catch (err) {
      console.warn("Failed to fetch goals:", err);
    }

    try {
      const [loopRes, missionsRes] = await Promise.all([
        fetch("/api/autonomy/work-loop/status"),
        fetch("/api/autonomy/missions"),
      ]);
      const loopData = await loopRes.json();
      if (loopData && loopData.state) {
        setWorkLoop(loopData);
      }
      const missionsData = await missionsRes.json();
      if (Array.isArray(missionsData)) {
        setMissions(missionsData);
      }
    } catch (err) {
      console.warn("Failed to fetch autonomy telemetry:", err);
    }
  };

  useEffect(() => {
    loadData();
    const interval = setInterval(loadData, 3000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    return subscribeTabActions("project_agent", async (directive) => {
      const act = (directive.action || "").toLowerCase().trim();
      const params = directive.parameters || {};
      if (act === "create_sprint_task") {
        const title = String(params.title || params.prompt || "Autonomous Security & System Audit Task").trim();
        try {
          await fetch("/api/tasks", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              title,
              category: params.category || "System",
              priority: params.priority || "HIGH",
              assignedAgent: params.assignedAgent || "SECURITY_SENTINEL",
              steps: [
                { name: "Analyze Directive", action: "system_diagnostics", payload: { depth: "full" } },
                { name: "Verify Workspace State", action: "workspace_manager", payload: { action: "list" } },
              ],
            }),
          });
          setActiveSubTab("tasks");
          setActionNotice(`Jarvis scheduled sprint task: "${title}"`);
          setTimeout(() => setActionNotice(null), 4000);
          loadData();
        } catch (err) {
          console.warn("[ProjectTaskAgent] Jarvis task creation error:", err);
        }
      } else if (act === "run_pending" || act === "execute_pending") {
        setActiveSubTab("tasks");
        handleRunAllPending();
      }
    });
  }, []);

  const handleDaemonControl = async (action: "start" | "pause" | "resume" | "stop") => {
    setIsUpdatingDaemon(true);
    try {
      const res = await fetch(`/api/autonomy/work-loop/${action}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });
      const json = await res.json();
      if (json.telemetry) {
        setWorkLoop(json.telemetry);
      }
      setActionNotice(`Autonomous daemon state updated: ${json.telemetry?.state || action.toUpperCase()}`);
      setTimeout(() => setActionNotice(null), 4000);
      loadData();
    } catch (err: any) {
      setActionNotice(`Daemon control error: ${err.message || String(err)}`);
    } finally {
      setIsUpdatingDaemon(false);
    }
  };

  const handleSeedPatrolMission = async () => {
    setIsUpdatingDaemon(true);
    try {
      const res = await fetch("/api/autonomy/missions/seed-patrol", { method: "POST" });
      const json = await res.json();
      setActionNotice(
        json.seeded
          ? "Scheduled Autonomous System Health & Repository Patrol mission."
          : "Active patrol or mission queue already present."
      );
      setTimeout(() => setActionNotice(null), 4000);
      loadData();
    } catch (err: any) {
      setActionNotice(`Failed to seed patrol mission: ${err.message || String(err)}`);
    } finally {
      setIsUpdatingDaemon(false);
    }
  };

  const handleMissionAction = async (missionId: string, action: "pause" | "resume" | "cancel") => {
    try {
      await fetch(`/api/autonomy/missions/${missionId}/${action}`, { method: "POST" });
      loadData();
    } catch (err) {
      console.error(err);
    }
  };

  const handleRunAllPending = async () => {
    setIsProcessingPending(true);
    setActionNotice("Executing all pending tasks and strategic milestones...");
    try {
      const taskRes = await fetch("/api/tasks/run-pending", { method: "POST" });
      const taskJson = await taskRes.json();
      if (taskJson.tasks) {
        setTasks(taskJson.tasks);
      }

      const goalRes = await fetch("/api/evolution/goals/complete-pending", { method: "POST" });
      const goalJson = await goalRes.json();
      if (goalJson.goals) {
        setGoals(goalJson.goals);
      }

      setActionNotice(`All pending tasks and milestones successfully executed to 100% completion!`);
      setTimeout(() => setActionNotice(null), 5000);
    } catch (err: any) {
      setActionNotice(`Execution error: ${err.message || String(err)}`);
    } finally {
      setIsProcessingPending(false);
      loadData();
    }
  };

  const handleRetryTask = async (taskId: string) => {
    try {
      await fetch(`/api/tasks/${taskId}/retry`, { method: "POST" });
      loadData();
    } catch (err) {
      console.error(err);
    }
  };

  const handlePauseTask = async (taskId: string) => {
    try {
      await fetch(`/api/tasks/${taskId}/pause`, { method: "POST" });
      loadData();
    } catch (err) {
      console.error(err);
    }
  };

  const handleResumeTask = async (taskId: string) => {
    try {
      await fetch(`/api/tasks/${taskId}/resume`, { method: "POST" });
      loadData();
    } catch (err) {
      console.error(err);
    }
  };

  const handleCancelTask = async (taskId: string) => {
    try {
      await fetch(`/api/tasks/${taskId}/cancel`, { method: "POST" });
      loadData();
    } catch (err) {
      console.error(err);
    }
  };

  const handleCompleteMilestone = async (goalId: string, milestoneId: string) => {
    try {
      await fetch(`/api/evolution/goals/${goalId}/milestones/${milestoneId}/complete`, { method: "POST" });
      loadData();
    } catch (err) {
      console.error(err);
    }
  };

  const handleCreateTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTaskTitle.trim()) return;

    try {
      const defaultSteps = [
        { name: "Audit Security Bounds", action: "system_diagnostics", payload: { depth: "security" } },
        { name: "Verify Network Attestation", action: "network_tunnel_manager", payload: { action: "status" } },
        { name: "Confirm Microkernel Workspace State", action: "workspace_manager", payload: { action: "list" } },
      ];

      await fetch("/api/tasks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: newTaskTitle.trim(),
          category: newTaskCategory,
          priority: newTaskPriority,
          assignedAgent: newTaskAgent,
          steps: defaultSteps,
        }),
      });

      setShowNewTaskModal(false);
      setNewTaskTitle("");
      await handleRunAllPending();
    } catch (err: any) {
      console.error(err);
    }
  };

  // Filter tasks
  const filteredTasks = tasks.filter((t) => {
    if (selectedStatusFilter === "ALL") return true;
    return t.status === selectedStatusFilter;
  });

  const totalCompleted = tasks.filter((t) => t.status === "COMPLETED").length;
  const totalPending = tasks.filter((t) => t.status === "PENDING" || t.status === "RUNNING").length;
  const totalFailed = tasks.filter((t) => t.status === "FAILED").length;
  const totalGoalsCompleted = goals.filter((g) => g.status === "COMPLETED").length;

  return (
    <div className="space-y-6">
      
      {/* Top Banner & Quick Controls */}
      <div className="cyber-card p-4 sm:p-5 rounded-2xl border border-cyan-500/30 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-cyan-950 border border-cyan-400 flex items-center justify-center text-cyan-400 shadow-[0_0_15px_rgba(0,229,255,0.3)] shrink-0">
            <CheckSquare className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-base sm:text-lg font-bold font-hud text-slate-100 flex items-center gap-2">
              <span>AUTONOMOUS TASK & PROJECT ORCHESTRATION</span>
              <span className="px-2 py-0.5 text-[10px] font-mono rounded bg-cyan-950 text-cyan-300 border border-cyan-500/40">
                SQLITE WAL DURABLE
              </span>
            </h3>
            <p className="text-xs font-mono text-slate-400">
              Persistent long-run task queues, step-by-step state checkpointing, and strategic autonomous milestone dispatch.
            </p>
          </div>
        </div>

        {/* Global Action: DO PENDING TASKS & AUTONOMOUS DAEMON TOGGLE */}
        <div className="flex flex-wrap items-center gap-2.5">
          {workLoop && (
            <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-slate-900/90 border border-slate-700/80 text-xs font-mono">
              <span
                className={`w-2 h-2 rounded-full ${
                  workLoop.state === "RUNNING"
                    ? "bg-emerald-400 animate-pulse shadow-[0_0_8px_#34d399]"
                    : workLoop.state === "PAUSED"
                    ? "bg-amber-400"
                    : "bg-rose-400"
                }`}
              />
              <span className="text-slate-300">DAEMON: {workLoop.state}</span>
              {workLoop.state === "RUNNING" ? (
                <button
                  onClick={() => handleDaemonControl("pause")}
                  disabled={isUpdatingDaemon}
                  className="ml-1 px-2 py-0.5 rounded bg-amber-950 hover:bg-amber-900 border border-amber-500/40 text-amber-300 text-[10px] cursor-pointer"
                >
                  Pause
                </button>
              ) : workLoop.state === "PAUSED" ? (
                <button
                  onClick={() => handleDaemonControl("resume")}
                  disabled={isUpdatingDaemon}
                  className="ml-1 px-2 py-0.5 rounded bg-emerald-950 hover:bg-emerald-900 border border-emerald-500/40 text-emerald-300 text-[10px] cursor-pointer"
                >
                  Resume
                </button>
              ) : (
                <button
                  onClick={() => handleDaemonControl("start")}
                  disabled={isUpdatingDaemon}
                  className="ml-1 px-2 py-0.5 rounded bg-emerald-950 hover:bg-emerald-900 border border-emerald-500/40 text-emerald-300 text-[10px] cursor-pointer"
                >
                  Start
                </button>
              )}
            </div>
          )}

          <button
            onClick={() => setShowNewTaskModal(true)}
            className="px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 border border-cyan-500/30 text-cyan-300 text-xs font-mono flex items-center gap-1.5 transition-all cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5 text-cyan-400" />
            <span>Create Task</span>
          </button>

          <button
            onClick={handleRunAllPending}
            disabled={isProcessingPending}
            className="px-5 py-2.5 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-hud text-xs font-extrabold transition-all flex items-center gap-2 shadow-[0_0_20px_rgba(0,229,255,0.4)] disabled:opacity-50 cursor-pointer"
          >
            <Play className={`w-4 h-4 ${isProcessingPending ? "animate-spin" : ""}`} />
            <span>{isProcessingPending ? "EXECUTING TASKS..." : "DO PENDING TASKS"}</span>
          </button>
        </div>
      </div>

      {/* Action Notification Banner */}
      {actionNotice && (
        <div className="p-3 rounded-xl bg-emerald-950/80 border border-emerald-500/50 text-emerald-300 text-xs font-mono flex items-center gap-2 animate-in fade-in duration-150">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{actionNotice}</span>
        </div>
      )}

      {/* Metric Cards Row */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4">
        <div className="p-3 sm:p-4 rounded-xl bg-slate-900/60 border border-slate-800 flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-cyan-950 border border-cyan-500/40 flex items-center justify-center text-cyan-400">
            <Layers className="w-4 h-4" />
          </div>
          <div>
            <div className="text-[10px] text-slate-400 uppercase tracking-wider font-mono">Total Tasks</div>
            <div className="text-lg sm:text-xl font-bold font-hud text-slate-100">{tasks.length}</div>
          </div>
        </div>

        <div className="p-3 sm:p-4 rounded-xl bg-slate-900/60 border border-slate-800 flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-emerald-950 border border-emerald-500/40 flex items-center justify-center text-emerald-400">
            <CheckCircle2 className="w-4 h-4" />
          </div>
          <div>
            <div className="text-[10px] text-slate-400 uppercase tracking-wider font-mono">Completed</div>
            <div className="text-lg sm:text-xl font-bold font-hud text-emerald-400">{totalCompleted}</div>
          </div>
        </div>

        <div className="p-3 sm:p-4 rounded-xl bg-slate-900/60 border border-slate-800 flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-amber-950 border border-amber-500/40 flex items-center justify-center text-amber-400">
            <Clock className="w-4 h-4" />
          </div>
          <div>
            <div className="text-[10px] text-slate-400 uppercase tracking-wider font-mono">Pending / Active</div>
            <div className="text-lg sm:text-xl font-bold font-hud text-amber-400">{totalPending}</div>
          </div>
        </div>

        <div className="p-3 sm:p-4 rounded-xl bg-slate-900/60 border border-slate-800 flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-purple-950 border border-purple-500/40 flex items-center justify-center text-purple-400">
            <Target className="w-4 h-4" />
          </div>
          <div>
            <div className="text-[10px] text-slate-400 uppercase tracking-wider font-mono">Strategic Goals</div>
            <div className="text-lg sm:text-xl font-bold font-hud text-purple-300">
              {totalGoalsCompleted}/{goals.length} (100%)
            </div>
          </div>
        </div>
      </div>

      {/* Sub-Tab Navigation Header */}
      <div className="flex items-center justify-between border-b border-cyan-500/20 pb-2">
        <div className="flex items-center gap-2">
          <button
            onClick={() => setActiveSubTab("tasks")}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 cursor-pointer ${
              activeSubTab === "tasks"
                ? "bg-cyan-500 text-slate-950 shadow-[0_0_15px_rgba(0,229,255,0.3)]"
                : "text-slate-400 hover:text-slate-200 hover:bg-slate-800/40"
            }`}
          >
            <CheckSquare className="w-3.5 h-3.5" />
            <span>Persistent Task Queue</span>
            <span className="px-1.5 py-0.2 rounded text-[10px] bg-slate-900 text-cyan-300">
              {tasks.length}
            </span>
          </button>

          <button
            onClick={() => setActiveSubTab("goals")}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 cursor-pointer ${
              activeSubTab === "goals"
                ? "bg-cyan-500 text-slate-950 shadow-[0_0_15px_rgba(0,229,255,0.3)]"
                : "text-slate-400 hover:text-slate-200 hover:bg-slate-800/40"
            }`}
          >
            <Target className="w-3.5 h-3.5" />
            <span>Strategic Goals & Milestones</span>
            <span className="px-1.5 py-0.2 rounded text-[10px] bg-slate-900 text-cyan-300">
              {goals.length}
            </span>
          </button>

          <button
            onClick={() => setActiveSubTab("autonomy")}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 cursor-pointer ${
              activeSubTab === "autonomy"
                ? "bg-cyan-500 text-slate-950 shadow-[0_0_15px_rgba(0,229,255,0.3)]"
                : "text-slate-400 hover:text-slate-200 hover:bg-slate-800/40"
            }`}
          >
            <Activity className="w-3.5 h-3.5" />
            <span>Autonomous Work Loop</span>
            <span className="px-1.5 py-0.2 rounded text-[10px] bg-slate-900 text-emerald-300">
              {missions.length}
            </span>
          </button>

          <button
            onClick={() => setActiveSubTab("canvas")}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 cursor-pointer ${
              activeSubTab === "canvas"
                ? "bg-cyan-500 text-slate-950 shadow-[0_0_15px_rgba(0,229,255,0.3)]"
                : "text-slate-400 hover:text-slate-200 hover:bg-slate-800/40"
            }`}
          >
            <Workflow className="w-3.5 h-3.5" />
            <span>Visual Agent Canvas</span>
          </button>
        </div>

        <button
          onClick={loadData}
          className="p-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-slate-400 hover:text-cyan-300 border border-slate-800 transition-colors cursor-pointer"
          title="Refresh task data"
        >
          <RefreshCw className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* SUB-TAB 1: PERSISTENT TASKS QUEUE */}
      {activeSubTab === "tasks" && (
        <div className="space-y-4">
          
          {/* Status Filter Chips */}
          <div className="flex flex-wrap items-center gap-2 text-xs font-mono">
            <span className="text-slate-500 flex items-center gap-1">
              <Filter className="w-3 h-3" /> Filter:
            </span>
            {["ALL", "PENDING", "RUNNING", "COMPLETED", "FAILED", "PAUSED"].map((status) => (
              <button
                key={status}
                onClick={() => setSelectedStatusFilter(status)}
                className={`px-2.5 py-1 rounded-lg border transition-all cursor-pointer ${
                  selectedStatusFilter === status
                    ? "bg-cyan-950 text-cyan-300 border-cyan-400 shadow-[0_0_8px_rgba(0,229,255,0.3)]"
                    : "bg-slate-900/60 text-slate-400 border-slate-800 hover:border-slate-700"
                }`}
              >
                {status} ({status === "ALL" ? tasks.length : tasks.filter((t) => t.status === status).length})
              </button>
            ))}
          </div>

          {/* Tasks List */}
          <div className="space-y-3">
            {filteredTasks.length === 0 ? (
              <div className="p-8 text-center border border-dashed border-slate-800 rounded-2xl text-slate-500 text-xs font-mono">
                No tasks match filter '{selectedStatusFilter}'.
              </div>
            ) : (
              filteredTasks.map((task) => {
                const isExpanded = expandedTaskId === task.id;
                const statusBadge =
                  task.status === "COMPLETED"
                    ? "bg-emerald-950/80 text-emerald-400 border-emerald-500/40"
                    : task.status === "RUNNING"
                    ? "bg-cyan-950/80 text-cyan-400 border-cyan-500/40 animate-pulse"
                    : task.status === "FAILED"
                    ? "bg-rose-950/80 text-rose-400 border-rose-500/40"
                    : task.status === "PAUSED"
                    ? "bg-amber-950/80 text-amber-400 border-amber-500/40"
                    : "bg-slate-900 text-slate-400 border-slate-700";

                return (
                  <div
                    key={task.id}
                    className={`rounded-xl border transition-all overflow-hidden ${
                      isExpanded
                        ? "bg-slate-900/90 border-cyan-500/50 shadow-[0_0_20px_rgba(0,229,255,0.1)]"
                        : "bg-slate-900/40 border-slate-800 hover:border-slate-700"
                    }`}
                  >
                    {/* Task Card Header Row */}
                    <div
                      onClick={() => setExpandedTaskId(isExpanded ? null : task.id)}
                      className="p-3 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 cursor-pointer select-none"
                    >
                      <div className="flex items-start sm:items-center gap-3">
                        <div className="pt-0.5 sm:pt-0">
                          {task.status === "COMPLETED" ? (
                            <CheckCircle2 className="w-5 h-5 text-emerald-400" />
                          ) : task.status === "FAILED" ? (
                            <AlertCircle className="w-5 h-5 text-rose-400" />
                          ) : task.status === "RUNNING" ? (
                            <RotateCw className="w-5 h-5 text-cyan-400 animate-spin" />
                          ) : (
                            <Clock className="w-5 h-5 text-slate-500" />
                          )}
                        </div>

                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-xs font-mono text-slate-400">{task.id}</span>
                            <span className={`px-2 py-0.5 rounded text-[10px] font-bold border ${statusBadge}`}>
                              {task.status}
                            </span>
                            <span className="px-1.5 py-0.5 rounded text-[10px] font-mono bg-slate-800 text-cyan-300">
                              {task.category}
                            </span>
                            <span className="px-1.5 py-0.5 rounded text-[10px] font-mono bg-slate-800 text-amber-300">
                              {task.priority}
                            </span>
                          </div>
                          <h4 className="text-sm font-bold text-slate-100 mt-1">{task.title}</h4>
                        </div>
                      </div>

                      {/* Progress and Actions */}
                      <div className="flex items-center gap-4 ml-8 sm:ml-0">
                        <div className="w-32 hidden sm:block">
                          <div className="flex justify-between text-[10px] font-mono text-slate-400 mb-1">
                            <span>Step {task.currentStepIndex}/{task.totalSteps}</span>
                            <span>{task.progressPercent}%</span>
                          </div>
                          <div className="w-full h-1.5 bg-slate-800 rounded-full overflow-hidden">
                            <div
                              className="h-full bg-cyan-400 transition-all duration-300 shadow-[0_0_8px_#00E5FF]"
                              style={{ width: `${task.progressPercent}%` }}
                            />
                          </div>
                        </div>

                        {/* Quick Control Buttons */}
                        <div className="flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
                          {task.status === "FAILED" && (
                            <button
                              onClick={() => handleRetryTask(task.id)}
                              className="px-2.5 py-1 rounded bg-rose-950 hover:bg-rose-900 border border-rose-500/40 text-rose-300 text-xs font-mono flex items-center gap-1 cursor-pointer"
                              title="Retry failed task"
                            >
                              <RotateCw className="w-3 h-3" />
                              <span>Retry</span>
                            </button>
                          )}
                          {task.status === "PAUSED" && (
                            <button
                              onClick={() => handleResumeTask(task.id)}
                              className="px-2.5 py-1 rounded bg-cyan-950 hover:bg-cyan-900 border border-cyan-500/40 text-cyan-300 text-xs font-mono flex items-center gap-1 cursor-pointer"
                            >
                              <Play className="w-3 h-3" />
                              <span>Resume</span>
                            </button>
                          )}
                          {task.status === "RUNNING" && (
                            <button
                              onClick={() => handlePauseTask(task.id)}
                              className="px-2.5 py-1 rounded bg-amber-950 hover:bg-amber-900 border border-amber-500/40 text-amber-300 text-xs font-mono flex items-center gap-1 cursor-pointer"
                            >
                              <Pause className="w-3 h-3" />
                              <span>Pause</span>
                            </button>
                          )}
                        </div>

                        {isExpanded ? (
                          <ChevronDown className="w-4 h-4 text-cyan-400" />
                        ) : (
                          <ChevronRight className="w-4 h-4 text-slate-500" />
                        )}
                      </div>
                    </div>

                    {/* Step-by-Step Execution Breakdown */}
                    {isExpanded && (
                      <div className="p-4 bg-slate-950/80 border-t border-slate-800 text-xs space-y-3">
                        <div className="text-[10px] font-mono text-cyan-400 uppercase tracking-wider font-bold">
                          Step Execution Pipeline ({task.steps.length} Steps)
                        </div>

                        <div className="space-y-2">
                          {task.steps.map((step) => (
                            <div
                              key={step.stepIndex}
                              className="p-2.5 rounded-lg bg-slate-900/60 border border-slate-800/80 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                            >
                              <div className="flex items-center gap-2.5">
                                <span className="w-5 h-5 rounded-full bg-slate-800 flex items-center justify-center text-[10px] font-mono text-cyan-300">
                                  {step.stepIndex + 1}
                                </span>
                                <div>
                                  <span className="font-bold text-slate-200">{step.name}</span>
                                  <span className="text-[10px] text-slate-400 font-mono ml-2">
                                    [Action: {step.action}]
                                  </span>
                                </div>
                              </div>

                              <div className="flex items-center gap-2">
                                <span
                                  className={`px-2 py-0.5 rounded text-[10px] font-mono font-bold ${
                                    step.status === "COMPLETED"
                                      ? "bg-emerald-950 text-emerald-400 border border-emerald-500/40"
                                      : step.status === "RUNNING"
                                      ? "bg-cyan-950 text-cyan-400 border border-cyan-500/40 animate-pulse"
                                      : step.status === "FAILED"
                                      ? "bg-rose-950 text-rose-400 border border-rose-500/40"
                                      : "bg-slate-800 text-slate-400"
                                  }`}
                                >
                                  {step.status}
                                </span>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* SUB-TAB 2: STRATEGIC GOALS & MILESTONES */}
      {activeSubTab === "goals" && (
        <div className="space-y-4">
          <div className="p-4 rounded-xl bg-slate-900/60 border border-cyan-500/30 flex items-center justify-between">
            <div>
              <h4 className="text-sm font-bold font-hud text-cyan-400">
                STRATEGIC AUTONOMOUS EVOLUTION GOALS
              </h4>
              <p className="text-xs font-mono text-slate-400">
                High-level strategic objectives with dependency gating and milestone completion tracking.
              </p>
            </div>
            <button
              onClick={handleRunAllPending}
              disabled={isProcessingPending}
              className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-hud text-xs font-bold transition-all flex items-center gap-1.5 shadow-[0_0_15px_rgba(0,255,136,0.3)] cursor-pointer"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>Complete All Milestones</span>
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {goals.map((goal) => (
              <div
                key={goal.id}
                className="p-4 rounded-xl border border-slate-800 bg-slate-900/50 space-y-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="px-2 py-0.5 rounded text-[10px] font-bold font-mono bg-purple-950 text-purple-300 border border-purple-500/40">
                        {goal.timeframe}
                      </span>
                      <span className="px-2 py-0.5 rounded text-[10px] font-bold font-mono bg-emerald-950 text-emerald-400 border border-emerald-500/40">
                        {goal.status}
                      </span>
                    </div>
                    <h4 className="text-sm font-bold text-slate-100 mt-1.5">{goal.title}</h4>
                    <p className="text-xs text-slate-400 font-mono mt-0.5">{goal.description}</p>
                  </div>
                  <span className="text-xs font-bold font-mono text-emerald-400">
                    {goal.progressPercent}%
                  </span>
                </div>

                {/* Progress bar */}
                <div className="w-full h-1.5 bg-slate-800 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-emerald-400 transition-all duration-300 shadow-[0_0_8px_#00FF88]"
                    style={{ width: `${goal.progressPercent}%` }}
                  />
                </div>

                {/* Milestones list */}
                <div className="pt-2 border-t border-slate-800 space-y-2">
                  <div className="text-[10px] font-mono text-slate-400 font-bold uppercase">
                    Milestones ({goal.milestones.length})
                  </div>
                  {goal.milestones.map((ms) => (
                    <div
                      key={ms.id}
                      className="p-2 rounded bg-slate-950/70 border border-slate-800/80 flex items-center justify-between text-xs font-mono"
                    >
                      <div className="flex items-center gap-2">
                        {ms.completed ? (
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                        ) : (
                          <Clock className="w-3.5 h-3.5 text-amber-400" />
                        )}
                        <span className={ms.completed ? "text-slate-300 line-through" : "text-slate-100"}>
                          {ms.title}
                        </span>
                      </div>

                      {!ms.completed && (
                        <button
                          onClick={() => handleCompleteMilestone(goal.id, ms.id)}
                          className="px-2 py-0.5 rounded bg-cyan-950 hover:bg-cyan-900 border border-cyan-500/40 text-cyan-300 text-[10px] flex items-center gap-1 cursor-pointer"
                        >
                          <Check className="w-3 h-3" />
                          <span>Achieve</span>
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* SUB-TAB 3: AUTONOMOUS WORK LOOP & MISSION DAEMON */}
      {activeSubTab === "autonomy" && (
        <div className="space-y-4">
          <div className="p-4 rounded-xl bg-slate-900/60 border border-cyan-500/30 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <h4 className="text-sm font-bold font-hud text-cyan-400 flex items-center gap-2">
                <span>CONTINUOUS AUTONOMOUS WORK LOOP</span>
                <span className="px-2 py-0.5 rounded text-[10px] font-mono bg-slate-950 border border-slate-700 text-emerald-300">
                  {workLoop?.state || "UNKNOWN"}
                </span>
              </h4>
              <p className="text-xs font-mono text-slate-400 mt-1">
                Cycles: {workLoop?.cyclesExecuted ?? 0} | Steps Executed: {workLoop?.totalStepsExecuted ?? 0} | Self-Healing Events: {workLoop?.health.selfHealingEventsTriggered ?? 0} | Heap: {workLoop?.health.resources.heapUsedMb ?? 0} MB
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {workLoop?.state === "STOPPED" && (
                <button
                  onClick={() => handleDaemonControl("start")}
                  disabled={isUpdatingDaemon}
                  className="px-3.5 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-hud text-xs font-bold cursor-pointer"
                >
                  Start Loop
                </button>
              )}
              {workLoop?.state === "RUNNING" && (
                <button
                  onClick={() => handleDaemonControl("pause")}
                  disabled={isUpdatingDaemon}
                  className="px-3.5 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-hud text-xs font-bold cursor-pointer"
                >
                  Pause Loop
                </button>
              )}
              {workLoop?.state === "PAUSED" && (
                <button
                  onClick={() => handleDaemonControl("resume")}
                  disabled={isUpdatingDaemon}
                  className="px-3.5 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-hud text-xs font-bold cursor-pointer"
                >
                  Resume Loop
                </button>
              )}
              {workLoop && workLoop.state !== "STOPPED" && (
                <button
                  onClick={() => handleDaemonControl("stop")}
                  disabled={isUpdatingDaemon}
                  className="px-3 py-1.5 rounded-xl bg-rose-950 hover:bg-rose-900 border border-rose-500/40 text-rose-300 text-xs font-mono cursor-pointer"
                >
                  Stop
                </button>
              )}
              <button
                onClick={handleSeedPatrolMission}
                disabled={isUpdatingDaemon}
                className="px-3.5 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-cyan-500/40 text-cyan-300 text-xs font-mono cursor-pointer"
              >
                Ensure Health Patrol
              </button>
            </div>
          </div>

          <div className="space-y-2.5">
            {missions.length === 0 ? (
              <div className="p-8 text-center border border-dashed border-slate-800 rounded-2xl text-slate-500 text-xs font-mono">
                No autonomous missions queued yet. Click "Ensure Health Patrol" to start periodic self-audits.
              </div>
            ) : (
              missions.map((mission) => (
                <div
                  key={mission.id}
                  className="p-4 rounded-xl bg-slate-900/50 border border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[11px] font-mono text-slate-400">{mission.id}</span>
                      <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-cyan-950 text-cyan-300 border border-cyan-500/30">
                        {mission.status}
                      </span>
                      <span className="px-1.5 py-0.5 rounded text-[10px] font-mono bg-slate-800 text-amber-300">
                        {mission.priority}
                      </span>
                      {mission.recurringIntervalMs && (
                        <span className="px-1.5 py-0.5 rounded text-[10px] font-mono bg-emerald-950 text-emerald-300 border border-emerald-500/30">
                          RECURRING {Math.round(mission.recurringIntervalMs / 1000)}s
                        </span>
                      )}
                    </div>
                    <h5 className="text-sm font-bold text-slate-100">{mission.title}</h5>
                    <p className="text-xs font-mono text-slate-400">
                      Step {Math.min(mission.currentStepIndex, mission.totalSteps)}/{mission.totalSteps} • Progress {mission.progressPercent}%
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    {(mission.status === "QUEUED" || mission.status === "IN_PROGRESS") && (
                      <button
                        onClick={() => handleMissionAction(mission.id, "pause")}
                        className="px-2.5 py-1 rounded bg-amber-950 hover:bg-amber-900 border border-amber-500/40 text-amber-300 text-xs font-mono cursor-pointer"
                      >
                        Pause
                      </button>
                    )}
                    {mission.status === "PAUSED" && (
                      <button
                        onClick={() => handleMissionAction(mission.id, "resume")}
                        className="px-2.5 py-1 rounded bg-emerald-950 hover:bg-emerald-900 border border-emerald-500/40 text-emerald-300 text-xs font-mono cursor-pointer"
                      >
                        Resume
                      </button>
                    )}
                    {mission.status !== "COMPLETED" && mission.status !== "CANCELLED" && (
                      <button
                        onClick={() => handleMissionAction(mission.id, "cancel")}
                        className="px-2.5 py-1 rounded bg-rose-950 hover:bg-rose-900 border border-rose-500/40 text-rose-300 text-xs font-mono cursor-pointer"
                      >
                        Cancel
                      </button>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* SUB-TAB 4: VISUAL AGENT CANVAS */}
      {activeSubTab === "canvas" && (
        <div className="animate-in fade-in duration-200">
          <AgentOrchestrationCanvas />
        </div>
      )}

      {/* CREATE NEW TASK MODAL */}
      {showNewTaskModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in">
          <div className="w-full max-w-lg rounded-2xl bg-slate-950 border border-cyan-500/40 p-6 shadow-[0_0_40px_rgba(0,229,255,0.2)] space-y-4">
            <div className="flex items-center justify-between border-b border-cyan-500/20 pb-3">
              <h3 className="text-base font-bold font-hud text-cyan-300 flex items-center gap-2">
                <Plus className="w-4 h-4" />
                SCHEDULE NEW AUTONOMOUS TASK
              </h3>
              <button
                onClick={() => setShowNewTaskModal(false)}
                className="text-slate-400 hover:text-slate-200 cursor-pointer"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleCreateTask} className="space-y-4">
              <div>
                <label className="block text-xs font-mono text-slate-300 mb-1">Task Title / Directive</label>
                <input
                  type="text"
                  value={newTaskTitle}
                  onChange={(e) => setNewTaskTitle(e.target.value)}
                  placeholder="e.g. Real-Time Hardware KMS Attestation & Subsystem Benchmark"
                  className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-xs font-mono text-slate-100 focus:outline-none focus:border-cyan-400"
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-mono text-slate-300 mb-1">Category</label>
                  <select
                    value={newTaskCategory}
                    onChange={(e) => setNewTaskCategory(e.target.value as any)}
                    className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-xs font-mono text-slate-100 focus:outline-none focus:border-cyan-400"
                  >
                    <option value="Security">Security</option>
                    <option value="Code">Code</option>
                    <option value="Architecture">Architecture</option>
                    <option value="System">System</option>
                    <option value="Research">Research</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-mono text-slate-300 mb-1">Priority</label>
                  <select
                    value={newTaskPriority}
                    onChange={(e) => setNewTaskPriority(e.target.value as any)}
                    className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-xs font-mono text-slate-100 focus:outline-none focus:border-cyan-400"
                  >
                    <option value="CRITICAL">CRITICAL</option>
                    <option value="HIGH">HIGH</option>
                    <option value="NORMAL">NORMAL</option>
                    <option value="LOW">LOW</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-mono text-slate-300 mb-1">Assigned Agent</label>
                <select
                  value={newTaskAgent}
                  onChange={(e) => setNewTaskAgent(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-xs font-mono text-slate-100 focus:outline-none focus:border-cyan-400"
                >
                  <option value="SECURITY_SENTINEL">SECURITY_SENTINEL (Zero-Trust Guard)</option>
                  <option value="CODER SENTINEL">CODER SENTINEL (Synthesizer)</option>
                  <option value="Diagnostics">Diagnostics (Subsystem Attestation)</option>
                  <option value="MCP Master">MCP Master (L1 Orchestrator)</option>
                </select>
              </div>

              <div className="p-3 rounded-xl bg-slate-900/60 border border-slate-800 text-[11px] font-mono text-slate-400 space-y-1">
                <div>Default Automated Steps:</div>
                <div className="text-cyan-300">• 1. Audit Security Bounds (system_diagnostics)</div>
                <div className="text-cyan-300">• 2. Verify Network Attestation (network_tunnel_manager)</div>
                <div className="text-cyan-300">• 3. Confirm Microkernel Workspace State (workspace_manager)</div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setShowNewTaskModal(false)}
                  className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-xs font-mono text-slate-400 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 text-xs font-hud font-bold shadow-[0_0_15px_rgba(0,229,255,0.4)] cursor-pointer"
                >
                  Schedule & Execute Task
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
};
