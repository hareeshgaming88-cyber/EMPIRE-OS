// File: core/self_development/evolution_planner.ts
/**
 * Empire OS // L7 Autonomous Evolution Engine: Evolution Planner
 * 
 * Synthesizes identified capability gaps into actionable architecture plans,
 * multi-phase roadmaps, developmental milestones, and trackable engineering tasks.
 */

import { CapabilityGap } from "./capability_auditor";
import { persistentDatabase } from "../persistence/database";
import { eventBusService, LogLevel } from "../../server/event_bus_service";
import crypto from "crypto";

export interface DevelopmentTask {
  taskId: string;
  title: string;
  description: string;
  estimatedComplexity: "EASY" | "MEDIUM" | "HARD";
  status: "TODO" | "IN_PROGRESS" | "COMPLETED";
  codeArtifacts: string[];
}

export interface RoadmapMilestone {
  milestoneId: string;
  name: string;
  targetVersion: string;
  tasks: DevelopmentTask[];
  completed: boolean;
}

export interface ArchitecturePlan {
  componentName: string;
  interfaces: string[];
  dependencies: string[];
  securityClassification: "NORMAL" | "ZERO_TRUST_GATED";
  dataFlow: string;
}

export interface ImprovementProposal {
  id: string;
  title: string;
  description: string;
  gapId: string;
  category: string;
  architecturePlan: ArchitecturePlan;
  roadmap: {
    version: string;
    milestones: RoadmapMilestone[];
  };
  status: "PROPOSED" | "APPROVED" | "DEVELOPING" | "COMPLETED";
  createdAt: number;
  updatedAt: number;
}

export class EvolutionPlanner {
  private static instance: EvolutionPlanner;
  private proposals: Map<string, ImprovementProposal> = new Map();

  private constructor() {
    this.hydrateFromStorage();
  }

  public static getInstance(): EvolutionPlanner {
    if (!EvolutionPlanner.instance) {
      EvolutionPlanner.instance = new EvolutionPlanner();
    }
    return EvolutionPlanner.instance;
  }

  private hydrateFromStorage(): void {
    try {
      const stored = persistentDatabase.getAll<ImprovementProposal>("capability_proposals");
      for (const p of stored) {
        this.proposals.set(p.id, p);
      }
    } catch {
      // Storage will initialize on first write
    }
  }

  /**
   * Synthesize an Improvement Proposal with Architecture Plan and Development Roadmap
   */
  public createProposal(gap: CapabilityGap): ImprovementProposal {
    const proposalId = `prop-${Date.now()}-${crypto.randomBytes(3).toString("hex")}`;
    const cleanName = gap.featureName.toLowerCase().replace(/[^a-z0-9]+/g, "_");
    const moduleName = `core/autonomous_extensions/${cleanName}.ts`;

    const architecturePlan: ArchitecturePlan = {
      componentName: `Empire${gap.featureName.replace(/(^|\s)\S/g, (t) => t.toUpperCase()).replace(/\s+/g, "")}Service`,
      interfaces: gap.recommendedInterface.expectedMethods,
      dependencies: ["event_bus_service", "kms_defense_service", "persistent_database"],
      securityClassification: gap.recommendedInterface.securityGating,
      dataFlow: `Client / Agent Directives -> Zero-Trust Gating -> ${cleanName} Engine -> Event Bus Ledger -> Merkle Attestation`,
    };

    const milestoneId1 = `ms-1-${crypto.randomBytes(2).toString("hex")}`;
    const milestoneId2 = `ms-2-${crypto.randomBytes(2).toString("hex")}`;

    const milestones: RoadmapMilestone[] = [
      {
        milestoneId: milestoneId1,
        name: `Phase 1: Core Engine & Interface Scaffold`,
        targetVersion: "v1.0-alpha",
        completed: false,
        tasks: [
          {
            taskId: `task-${crypto.randomBytes(3).toString("hex")}`,
            title: `Implement ${gap.featureName} interface definition`,
            description: `Define strict TypeScript types, RPC contracts, and error handlers.`,
            estimatedComplexity: "EASY",
            status: "TODO",
            codeArtifacts: [moduleName],
          },
          {
            taskId: `task-${crypto.randomBytes(3).toString("hex")}`,
            title: `Integrate ${gap.featureName} into Kernel Tool Registry`,
            description: `Register tool descriptor with schema validation and Zero-Trust gating.`,
            estimatedComplexity: "MEDIUM",
            status: "TODO",
            codeArtifacts: ["core/tools.ts"],
          },
        ],
      },
      {
        milestoneId: milestoneId2,
        name: `Phase 2: Automated Verification & Hardening`,
        targetVersion: "v1.0-ga",
        completed: false,
        tasks: [
          {
            taskId: `task-${crypto.randomBytes(3).toString("hex")}`,
            title: `Build test suite for ${gap.featureName}`,
            description: `Verify positive execution, boundary errors, and recovery paths.`,
            estimatedComplexity: "MEDIUM",
            status: "TODO",
            codeArtifacts: [`tests/${cleanName}_suite.ts`],
          },
        ],
      },
    ];

    const proposal: ImprovementProposal = {
      id: proposalId,
      title: `Autonomous Evolution Proposal: ${gap.featureName}`,
      description: gap.description,
      gapId: gap.gapId,
      category: gap.category,
      architecturePlan,
      roadmap: {
        version: "L7-Autonomous-v1.0",
        milestones,
      },
      status: "PROPOSED",
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };

    this.proposals.set(proposalId, proposal);

    try {
      persistentDatabase.insert("capability_proposals", proposal as any);
    } catch (e) {
      console.warn("[EvolutionPlanner] Failed to persist proposal:", e);
    }

    eventBusService.emitLog(
      "EVOLUTION_PLANNER",
      `Synthesized Improvement Proposal [${proposalId}] for '${gap.featureName}' with ${milestones.length} milestones.`,
      LogLevel.INFO
    );

    return proposal;
  }

  /**
   * Update the status of a specific development task
   */
  public updateTaskStatus(
    proposalId: string,
    taskId: string,
    status: "TODO" | "IN_PROGRESS" | "COMPLETED"
  ): boolean {
    const proposal = this.proposals.get(proposalId);
    if (!proposal) return false;

    let found = false;
    for (const ms of proposal.roadmap.milestones) {
      for (const t of ms.tasks) {
        if (t.taskId === taskId) {
          t.status = status;
          found = true;
          break;
        }
      }
      ms.completed = ms.tasks.every((t) => t.status === "COMPLETED");
    }

    if (found) {
      proposal.updatedAt = Date.now();
      const allDone = proposal.roadmap.milestones.every((m) => m.completed);
      if (allDone) {
        proposal.status = "COMPLETED";
      } else if (proposal.status === "PROPOSED") {
        proposal.status = "DEVELOPING";
      }

      this.proposals.set(proposalId, proposal);
      try {
        persistentDatabase.update("capability_proposals", proposalId, proposal as any);
      } catch {}

      eventBusService.emitLog(
        "EVOLUTION_PLANNER",
        `Task ${taskId} in proposal [${proposalId}] marked as ${status}.`,
        LogLevel.INFO
      );
    }

    return found;
  }

  /**
   * Track completion metrics for a proposal
   */
  public trackProgress(proposalId: string): {
    totalTasks: number;
    completedTasks: number;
    progressPercent: number;
    allMilestonesCompleted: boolean;
  } {
    const proposal = this.proposals.get(proposalId);
    if (!proposal) {
      return { totalTasks: 0, completedTasks: 0, progressPercent: 0, allMilestonesCompleted: false };
    }

    let total = 0;
    let completed = 0;
    for (const ms of proposal.roadmap.milestones) {
      for (const t of ms.tasks) {
        total++;
        if (t.status === "COMPLETED") completed++;
      }
    }

    const percent = total > 0 ? Number(((completed / total) * 100).toFixed(1)) : 0;
    return {
      totalTasks: total,
      completedTasks: completed,
      progressPercent: percent,
      allMilestonesCompleted: completed === total && total > 0,
    };
  }

  public getProposal(proposalId: string): ImprovementProposal | null {
    return this.proposals.get(proposalId) || null;
  }

  public listProposals(): ImprovementProposal[] {
    return Array.from(this.proposals.values()).sort((a, b) => b.createdAt - a.createdAt);
  }

  public clear(): void {
    this.proposals.clear();
    try {
      persistentDatabase.clear("capability_proposals");
    } catch {}
  }
}

export const evolutionPlanner = EvolutionPlanner.getInstance();
