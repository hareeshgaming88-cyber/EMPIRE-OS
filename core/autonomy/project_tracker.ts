// File: core/autonomy/project_tracker.ts
/**
 * Empire OS // Long Run Autonomy Engine: Long-Term Project Tracker
 * 
 * Coordinates multi-week, multi-milestone engineering projects.
 * Tracks deliverables, velocity, milestone completion, and persists
 * long-horizon states into SQLite WAL database across server restarts.
 */

import { persistentDatabase, DatabaseRecord } from "../persistence/database";
import { missionQueueManager, MissionRecord } from "./mission_queue_manager";
import { eventBusService, LogLevel } from "../../server/event_bus_service";
import crypto from "crypto";

export type ProjectStatus = "PLANNING" | "ACTIVE" | "PAUSED" | "COMPLETED" | "ARCHIVED";

export interface ProjectMilestone {
  id: string;
  title: string;
  targetWeek: number; // e.g. Week 1, Week 2, Week 3, Week 4
  deliverables: string[];
  linkedMissionIds: string[];
  completed: boolean;
  completedAt?: number;
  progressPercent: number;
}

export interface ProjectRecord extends DatabaseRecord {
  id: string;
  name: string;
  description: string;
  targetDurationWeeks: number;
  status: ProjectStatus;
  milestones: ProjectMilestone[];
  progressPercent: number;
  velocityPoints: number;
  startDate: number;
  targetCompletionDate: number;
  actualCompletionDate?: number;
  createdAt: number;
  updatedAt: number;
}

export interface CreateProjectInput {
  name: string;
  description: string;
  targetDurationWeeks?: number;
  milestones: Array<{
    title: string;
    targetWeek: number;
    deliverables: string[];
  }>;
}

export class LongTermProjectTracker {
  private static instance: LongTermProjectTracker;
  private projects: Map<string, ProjectRecord> = new Map();

  private constructor() {
    this.hydrateFromStorage();
  }

  public static getInstance(): LongTermProjectTracker {
    if (!LongTermProjectTracker.instance) {
      LongTermProjectTracker.instance = new LongTermProjectTracker();
    }
    return LongTermProjectTracker.instance;
  }

  public hydrateFromStorage(): void {
    try {
      const records = persistentDatabase.getAll<ProjectRecord>("projects");
      this.projects.clear();
      for (const p of records) {
        this.projects.set(p.id, p);
      }
    } catch {
      // Initialize on first write
    }
  }

  /**
   * Create and persist a new long-term multi-week project
   */
  public createProject(input: CreateProjectInput): ProjectRecord {
    const now = Date.now();
    const id = `prj-${now}-${crypto.randomBytes(3).toString("hex")}`;
    const weeks = input.targetDurationWeeks || 4;
    const targetCompletionDate = now + weeks * 7 * 86400000;

    const milestones: ProjectMilestone[] = input.milestones.map((m, idx) => ({
      id: `ms-${id}-${idx + 1}`,
      title: m.title,
      targetWeek: m.targetWeek,
      deliverables: m.deliverables,
      linkedMissionIds: [],
      completed: false,
      progressPercent: 0,
    }));

    const project: ProjectRecord = {
      id,
      name: input.name,
      description: input.description,
      targetDurationWeeks: weeks,
      status: "ACTIVE",
      milestones,
      progressPercent: 0,
      velocityPoints: 10,
      startDate: now,
      targetCompletionDate,
      createdAt: now,
      updatedAt: now,
    };

    this.projects.set(id, project);
    this.persistProject(project);

    eventBusService.emitLog(
      "PROJECT_TRACKER",
      `Initiated long-term project [${project.id}] "${project.name}" (${weeks} weeks horizon, ${milestones.length} milestones)`,
      LogLevel.INFO
    );

    return project;
  }

  /**
   * Link an autonomous mission to a project milestone
   */
  public linkMissionToMilestone(projectId: string, milestoneId: string, missionId: string): boolean {
    const project = this.projects.get(projectId);
    if (!project) return false;

    const ms = project.milestones.find((m) => m.id === milestoneId);
    if (!ms) return false;

    if (!ms.linkedMissionIds.includes(missionId)) {
      ms.linkedMissionIds.push(missionId);
      this.recalculateProjectProgress(project);
      this.persistProject(project);
    }
    return true;
  }

  /**
   * Complete a project milestone
   */
  public completeMilestone(projectId: string, milestoneId: string, timestamp?: number): boolean {
    const project = this.projects.get(projectId);
    if (!project) return false;

    const ms = project.milestones.find((m) => m.id === milestoneId);
    if (!ms) return false;

    const ts = timestamp || Date.now();
    ms.completed = true;
    ms.completedAt = ts;
    ms.progressPercent = 100;

    this.recalculateProjectProgress(project, ts);
    this.persistProject(project);

    eventBusService.emitLog(
      "PROJECT_TRACKER",
      `Milestone achieved: "${ms.title}" in project [${project.name}]. Progress: ${project.progressPercent}%`,
      LogLevel.INFO
    );

    return true;
  }

  /**
   * Recalculate progress based on milestones and linked mission states
   */
  public recalculateProjectProgress(project: ProjectRecord, timestamp?: number): void {
    if (project.milestones.length === 0) return;
    const ts = timestamp || Date.now();

    let totalProgress = 0;
    for (const ms of project.milestones) {
      if (ms.completed) {
        ms.progressPercent = 100;
        if (!ms.completedAt) ms.completedAt = ts;
      } else if (ms.linkedMissionIds.length > 0) {
        let completedMissions = 0;
        for (const mid of ms.linkedMissionIds) {
          const m = missionQueueManager.getMission(mid);
          if (m && m.status === "COMPLETED") completedMissions++;
        }
        ms.progressPercent = Math.round((completedMissions / ms.linkedMissionIds.length) * 100);
        if (ms.progressPercent === 100) {
          ms.completed = true;
          ms.completedAt = ts;
        }
      }
      totalProgress += ms.progressPercent;
    }

    project.progressPercent = Math.round(totalProgress / project.milestones.length);
    project.updatedAt = ts;

    if (project.progressPercent === 100) {
      project.status = "COMPLETED";
      project.actualCompletionDate = ts;
    }
  }

  public getProject(id: string): ProjectRecord | null {
    return this.projects.get(id) || null;
  }

  public listProjects(status?: ProjectStatus): ProjectRecord[] {
    let list = Array.from(this.projects.values());
    if (status) list = list.filter((p) => p.status === status);
    return list.sort((a, b) => b.createdAt - a.createdAt);
  }

  private persistProject(project: ProjectRecord): void {
    try {
      persistentDatabase.insert("projects", project as any);
    } catch {
      try {
        persistentDatabase.update("projects", project.id, project as any);
      } catch {}
    }
  }

  public clear(): void {
    this.projects.clear();
    try {
      persistentDatabase.clear("projects");
    } catch {}
  }
}

export const projectTracker = LongTermProjectTracker.getInstance();
