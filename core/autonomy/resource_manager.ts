// File: core/autonomy/resource_manager.ts
/**
 * Empire OS // Long Run Autonomy Engine: Resource Manager
 * 
 * Provides dynamic resource balancing, concurrency slot management,
 * memory pressure throttling, and priority-driven task preemption.
 */

import { persistentDatabase, DatabaseRecord } from "../persistence/database";
import { eventBusService, LogLevel } from "../../server/event_bus_service";
import crypto from "crypto";

export interface ResourceLimits {
  maxConcurrencySlots: number;
  currentConcurrencyLimit: number; // Dynamically adjusted based on memory pressure
  maxHeapMemoryMb: number;
  apiTokensPerMinute: number;
}

export interface ResourceAllocationRecord extends DatabaseRecord {
  id: string;
  missionId: string;
  priorityTier: string;
  slotsAllocated: number;
  allocatedAt: number;
  releasedAt?: number;
  status: "ACTIVE" | "RELEASED" | "PREEMPTED";
  createdAt: number;
  updatedAt: number;
}

export interface ResourceStatus {
  totalSlots: number;
  availableSlots: number;
  activeAllocations: number;
  memoryUsageMb: {
    heapUsed: number;
    heapTotal: number;
    rss: number;
  };
  throttleState: "NOMINAL" | "THROTTLED" | "CRITICAL_PRESSURE";
  apiTokensRemainingInWindow: number;
}

export class AutonomousResourceManager {
  private static instance: AutonomousResourceManager;
  private limits: ResourceLimits = {
    maxConcurrencySlots: 4,
    currentConcurrencyLimit: 4,
    maxHeapMemoryMb: 500,
    apiTokensPerMinute: 120,
  };

  private activeAllocations: Map<string, ResourceAllocationRecord> = new Map();
  private tokenBucket: number = 120;
  private lastTokenRefill: number = Date.now();

  private constructor() {
    this.hydrateFromStorage();
  }

  public static getInstance(): AutonomousResourceManager {
    if (!AutonomousResourceManager.instance) {
      AutonomousResourceManager.instance = new AutonomousResourceManager();
    }
    return AutonomousResourceManager.instance;
  }

  private hydrateFromStorage(): void {
    try {
      const records = persistentDatabase.getAll<ResourceAllocationRecord>("resource_allocations");
      for (const rec of records) {
        if (rec.status === "ACTIVE") {
          this.activeAllocations.set(rec.id, rec);
        }
      }
    } catch {
      // Non-blocking on initial creation
    }
  }

  /**
   * Refill token bucket and inspect dynamic memory pressure
   */
  public updateResourceBalancing(): void {
    const now = Date.now();
    const elapsedMinutes = (now - this.lastTokenRefill) / 60000;
    if (elapsedMinutes >= 1) {
      this.tokenBucket = this.limits.apiTokensPerMinute;
      this.lastTokenRefill = now;
    }

    const mem = process.memoryUsage();
    const heapUsedMb = Math.round(mem.heapUsed / (1024 * 1024));

    // Dynamic Concurrency Throttling based on memory pressure
    if (heapUsedMb > 750) {
      // Severe pressure: throttle to 1 slot to allow GC/settling
      this.limits.currentConcurrencyLimit = 1;
      eventBusService.emitLog(
        "RESOURCE_MGR",
        `Memory pressure detected (${heapUsedMb}MB). Concurrency throttled to 1 slot.`,
        LogLevel.WARN
      );
    } else if (heapUsedMb > 550) {
      // Moderate pressure: throttle to 2 slots
      this.limits.currentConcurrencyLimit = 2;
    } else {
      // Nominal: full capacity
      this.limits.currentConcurrencyLimit = this.limits.maxConcurrencySlots;
    }
  }

  public simulateMemoryPressure(simulatedHeapMb: number): void {
    if (simulatedHeapMb > 750) {
      this.limits.currentConcurrencyLimit = 1;
    } else if (simulatedHeapMb > 550) {
      this.limits.currentConcurrencyLimit = 2;
    } else {
      this.limits.currentConcurrencyLimit = this.limits.maxConcurrencySlots;
    }
  }

  /**
   * Check if resources are available for an incoming request
   */
  public canAcquire(priorityTier: string = "NORMAL"): { allowed: boolean; reason?: string; canPreempt?: boolean } {
    this.updateResourceBalancing();
    const activeCount = Array.from(this.activeAllocations.values()).filter((a) => a.status === "ACTIVE").length;

    if (activeCount < this.limits.currentConcurrencyLimit) {
      return { allowed: true };
    }

    // If slots are full, check if CRITICAL task can preempt a LOW/NORMAL task
    if (priorityTier === "CRITICAL" || priorityTier === "HIGH") {
      const preemptionCandidate = Array.from(this.activeAllocations.values()).find(
        (a) => a.status === "ACTIVE" && (a.priorityTier === "LOW" || a.priorityTier === "NORMAL")
      );
      if (preemptionCandidate) {
        return { allowed: true, canPreempt: true, reason: `Can preempt active ${preemptionCandidate.priorityTier} task` };
      }
    }

    return {
      allowed: false,
      reason: `Slots saturated (${activeCount}/${this.limits.currentConcurrencyLimit} active)`,
    };
  }

  /**
   * Acquire a resource slot
   */
  public acquireSlot(missionId: string, priorityTier: string = "NORMAL"): ResourceAllocationRecord | null {
    const check = this.canAcquire(priorityTier);
    if (!check.allowed) return null;

    // Handle preemption if needed
    if (check.canPreempt) {
      const candidate = Array.from(this.activeAllocations.values()).find(
        (a) => a.status === "ACTIVE" && (a.priorityTier === "LOW" || a.priorityTier === "NORMAL")
      );
      if (candidate) {
        candidate.status = "PREEMPTED";
        candidate.releasedAt = Date.now();
        candidate.updatedAt = Date.now();
        this.activeAllocations.set(candidate.id, candidate);
        try {
          persistentDatabase.update("resource_allocations", candidate.id, candidate as any);
        } catch {}
        eventBusService.emitLog(
          "RESOURCE_MGR",
          `Preempted allocation [${candidate.id}] (Mission ${candidate.missionId}) for ${priorityTier} mission ${missionId}`,
          LogLevel.WARN
        );
      }
    }

    const now = Date.now();
    const id = `alloc-${now}-${crypto.randomBytes(3).toString("hex")}`;
    const record: ResourceAllocationRecord = {
      id,
      missionId,
      priorityTier,
      slotsAllocated: 1,
      allocatedAt: now,
      status: "ACTIVE",
      createdAt: now,
      updatedAt: now,
    };

    this.activeAllocations.set(id, record);

    try {
      persistentDatabase.insert("resource_allocations", record as any);
    } catch {}

    return record;
  }

  /**
   * Release an acquired resource slot
   */
  public releaseSlot(allocationId: string): boolean {
    const allocation = this.activeAllocations.get(allocationId);
    if (!allocation) return false;

    allocation.status = "RELEASED";
    allocation.releasedAt = Date.now();
    allocation.updatedAt = Date.now();

    this.activeAllocations.delete(allocationId);

    try {
      persistentDatabase.update("resource_allocations", allocation.id, allocation as any);
    } catch {}

    return true;
  }

  public getStatus(): ResourceStatus {
    this.updateResourceBalancing();
    const mem = process.memoryUsage();
    const heapUsed = Math.round(mem.heapUsed / (1024 * 1024));
    const activeCount = Array.from(this.activeAllocations.values()).filter((a) => a.status === "ACTIVE").length;
    const available = Math.max(0, this.limits.currentConcurrencyLimit - activeCount);

    let throttleState: ResourceStatus["throttleState"] = "NOMINAL";
    if (this.limits.currentConcurrencyLimit <= 1) throttleState = "CRITICAL_PRESSURE";
    else if (this.limits.currentConcurrencyLimit < this.limits.maxConcurrencySlots) throttleState = "THROTTLED";

    return {
      totalSlots: this.limits.currentConcurrencyLimit,
      availableSlots: available,
      activeAllocations: activeCount,
      memoryUsageMb: {
        heapUsed,
        heapTotal: Math.round(mem.heapTotal / (1024 * 1024)),
        rss: Math.round(mem.rss / (1024 * 1024)),
      },
      throttleState,
      apiTokensRemainingInWindow: this.tokenBucket,
    };
  }

  public clear(): void {
    this.activeAllocations.clear();
    this.limits.currentConcurrencyLimit = this.limits.maxConcurrencySlots;
    try {
      persistentDatabase.clear("resource_allocations");
    } catch {}
  }
}

export const resourceManager = AutonomousResourceManager.getInstance();
