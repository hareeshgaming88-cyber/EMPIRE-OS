// File: core/persistence/repository_layer.ts
/**
 * Empire OS // Infrastructure: Repository Abstraction Layer
 * 
 * Provides type-safe domain repositories over SQLite WAL storage,
 * insulating business logic and agent kernels from raw SQL commands.
 */

import { DatabaseManager, databaseManager } from "./database_manager";
import { migrationManager } from "./migration_manager";

export interface BaseEntity {
  id: string;
  createdAt: number;
  updatedAt: number;
  [key: string]: any;
}

export class GenericRepository<T extends BaseEntity> {
  protected tableName: string;
  protected dbManager: DatabaseManager;

  constructor(tableName: string, dbManager: DatabaseManager = databaseManager) {
    this.tableName = tableName;
    this.dbManager = dbManager;
  }

  public findById(id: string): T | null {
    const stmt = this.dbManager.prepare(`SELECT * FROM ${this.tableName} WHERE id = ?`);
    const row = stmt.get(id);
    return row ? this.deserialize(row) : null;
  }

  public findAll(): T[] {
    const stmt = this.dbManager.prepare(`SELECT * FROM ${this.tableName}`);
    const rows = stmt.all() as any[];
    return rows.map(r => this.deserialize(r));
  }

  public count(): number {
    const row = this.dbManager.prepare(`SELECT COUNT(*) as count FROM ${this.tableName}`).get() as any;
    return row ? Number(row.count) : 0;
  }

  public delete(id: string): boolean {
    const stmt = this.dbManager.prepare(`DELETE FROM ${this.tableName} WHERE id = ?`);
    const result = stmt.run(id);
    return (result as any)?.changes > 0;
  }

  public clear(): void {
    this.dbManager.exec(`DELETE FROM ${this.tableName}`);
  }

  protected deserialize(row: any): T {
    if (row.data_json) {
      try {
        const parsed = JSON.parse(row.data_json);
        return {
          ...parsed,
          id: row.id || parsed.id,
          createdAt: row.created_at || parsed.createdAt || Date.now(),
          updatedAt: row.updated_at || parsed.updatedAt || Date.now(),
        } as T;
      } catch {
        // fallback
      }
    }

    const obj: any = {};
    for (const [key, value] of Object.entries(row)) {
      // Map snake_case to camelCase
      const camelKey = key.replace(/_([a-z])/g, (_, letter) => letter.toUpperCase());
      if (typeof value === "string" && (key.endsWith("_json") || key === "metadata" || key === "vector")) {
        try {
          const cleanKey = camelKey.replace(/Json$/, "");
          obj[cleanKey] = JSON.parse(value);
          continue;
        } catch {
          // fallback string
        }
      }
      obj[camelKey] = value;
    }

    if (obj.steps && !obj.executionSteps) {
      obj.executionSteps = obj.steps;
    } else if (obj.executionSteps && !obj.steps) {
      obj.steps = obj.executionSteps;
    }
    if (!obj.triggerPatterns && (obj as any).triggerPatternsJson) {
      obj.triggerPatterns = (obj as any).triggerPatternsJson;
    }

    return obj as T;
  }
}

// ---------------------------------------------------------------------------
// Specialized Domain Repositories
// ---------------------------------------------------------------------------

export interface TaskEntity extends BaseEntity {
  title: string;
  category: string;
  status: "PENDING" | "RUNNING" | "PAUSED" | "COMPLETED" | "FAILED" | "CANCELLED";
  priority: "CRITICAL" | "HIGH" | "NORMAL" | "LOW";
  assignedAgent: string;
  currentStepIndex: number;
  totalSteps: number;
  steps: any[];
  retryCount: number;
  maxRetries: number;
  checkpointState: Record<string, any>;
  progressPercent: number;
  completedAt?: number;
}

export class TaskRepository extends GenericRepository<TaskEntity> {
  constructor(dbManager?: DatabaseManager) {
    super("tasks", dbManager);
  }

  public findActiveTasks(): TaskEntity[] {
    const stmt = this.dbManager.prepare(
      "SELECT * FROM tasks WHERE status = 'PENDING' OR status = 'RUNNING' ORDER BY priority = 'CRITICAL' DESC, priority = 'HIGH' DESC, created_at ASC"
    );
    const rows = stmt.all() as any[];
    return rows.map(r => this.deserialize(r));
  }

  public save(task: TaskEntity): TaskEntity {
    const stmt = this.dbManager.prepare(`
      INSERT OR REPLACE INTO tasks (
        id, title, category, status, priority, assigned_agent,
        current_step_index, total_steps, steps_json, retry_count,
        max_retries, checkpoint_state_json, progress_percent,
        created_at, updated_at, completed_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    stmt.run(
      task.id,
      task.title ?? (task as any).name ?? (task as any).type ?? (task as any).reason ?? "System Task",
      task.category || "System",
      task.status || "COMPLETED",
      task.priority || "NORMAL",
      task.assignedAgent || (task as any).agentName || "SUPERVISOR",
      task.currentStepIndex || 0,
      task.totalSteps || task.steps?.length || 0,
      JSON.stringify(task.steps || []),
      task.retryCount || 0,
      task.maxRetries || 3,
      JSON.stringify(task.checkpointState || {}),
      task.progressPercent || 0,
      task.createdAt || Date.now(),
      task.updatedAt || Date.now(),
      task.completedAt || null
    );

    return task;
  }
}

export interface VectorEntity extends BaseEntity {
  text: string;
  vector: number[];
  category: string;
  metadata: Record<string, any>;
  accessCount: number;
  lastAccessedAt: number;
  importanceScore: number;
  decayFactor: number;
}

export class VectorRepository extends GenericRepository<VectorEntity> {
  constructor(dbManager?: DatabaseManager) {
    super("vector_embeddings", dbManager);
  }

  public save(entity: VectorEntity): VectorEntity {
    const stmt = this.dbManager.prepare(`
      INSERT OR REPLACE INTO vector_embeddings (
        id, text, vector, category, metadata, access_count,
        last_accessed_at, importance_score, decay_factor,
        created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    stmt.run(
      entity.id,
      entity.text,
      JSON.stringify(entity.vector),
      entity.category || "episodic",
      JSON.stringify(entity.metadata || {}),
      entity.accessCount || 0,
      entity.lastAccessedAt || Date.now(),
      entity.importanceScore ?? 1.0,
      entity.decayFactor ?? 0.05,
      entity.createdAt || Date.now(),
      entity.updatedAt || Date.now()
    );

    return entity;
  }

  public findActiveVectors(minImportance: number = 0.1): VectorEntity[] {
    const stmt = this.dbManager.prepare(
      "SELECT * FROM vector_embeddings WHERE importance_score >= ? ORDER BY last_accessed_at DESC"
    );
    const rows = stmt.all(minImportance) as any[];
    return rows.map(r => this.deserialize(r));
  }

  public incrementAccess(id: string): void {
    const stmt = this.dbManager.prepare(
      "UPDATE vector_embeddings SET access_count = access_count + 1, last_accessed_at = ? WHERE id = ?"
    );
    stmt.run(Date.now(), id);
  }

  public updateImportance(id: string, score: number): void {
    const stmt = this.dbManager.prepare(
      "UPDATE vector_embeddings SET importance_score = ?, updated_at = ? WHERE id = ?"
    );
    stmt.run(score, Date.now(), id);
  }
}

export interface PersistentEventEntity {
  id: string;
  eventType: string;
  sourceAgent: string;
  payload: Record<string, any>;
  status: "PENDING" | "PROCESSING" | "COMPLETED" | "FAILED";
  retryCount: number;
  createdAt: number;
  processedAt?: number;
}

export class EventQueueRepository extends GenericRepository<PersistentEventEntity & BaseEntity> {
  constructor(dbManager?: DatabaseManager) {
    super("event_queue", dbManager);
  }

  public enqueue(event: Omit<PersistentEventEntity, "status" | "retryCount" | "createdAt">): PersistentEventEntity {
    const now = Date.now();
    const stmt = this.dbManager.prepare(`
      INSERT INTO event_queue (id, event_type, source_agent, payload_json, status, retry_count, created_at)
      VALUES (?, ?, ?, ?, 'PENDING', 0, ?)
    `);
    stmt.run(event.id, event.eventType, event.sourceAgent, JSON.stringify(event.payload || {}), now);

    return {
      ...event,
      status: "PENDING",
      retryCount: 0,
      createdAt: now,
    };
  }

  public dequeueBatch(batchSize: number = 10): PersistentEventEntity[] {
    const selectStmt = this.dbManager.prepare(
      "SELECT * FROM event_queue WHERE status = 'PENDING' ORDER BY created_at ASC LIMIT ?"
    );
    const rows = selectStmt.all(batchSize) as any[];
    if (rows.length === 0) return [];

    const ids = rows.map(r => r.id);
    const updateStmt = this.dbManager.prepare(
      `UPDATE event_queue SET status = 'PROCESSING' WHERE id IN (${ids.map(() => "?").join(",")})`
    );
    updateStmt.run(...ids);

    return rows.map(r => this.deserialize(r) as any);
  }

  public markCompleted(id: string): void {
    this.dbManager.prepare(
      "UPDATE event_queue SET status = 'COMPLETED', processed_at = ? WHERE id = ?"
    ).run(Date.now(), id);
  }

  public markFailed(id: string): void {
    this.dbManager.prepare(
      "UPDATE event_queue SET status = 'FAILED', retry_count = retry_count + 1, processed_at = ? WHERE id = ?"
    ).run(Date.now(), id);
  }
}

// ---------------------------------------------------------------------------
// Singleton Repository Layer Registry
// ---------------------------------------------------------------------------

export class RepositoryLayer {
  private static instance: RepositoryLayer;
  public tasks: TaskRepository;
  public vectors: VectorRepository;
  public eventQueue: EventQueueRepository;
  public memories: GenericRepository<BaseEntity>;
  public auditLedger: GenericRepository<BaseEntity>;
  public skills: GenericRepository<BaseEntity>;
  public failureIntelligence: GenericRepository<BaseEntity>;

  private constructor() {
    // Ensure migrations are run on initialization
    migrationManager.runMigrations();

    this.tasks = new TaskRepository();
    this.vectors = new VectorRepository();
    this.eventQueue = new EventQueueRepository();
    this.memories = new GenericRepository("memories");
    this.auditLedger = new GenericRepository("audit_ledger");
    this.skills = new GenericRepository("skills");
    this.failureIntelligence = new GenericRepository("failure_intelligence");
  }

  public static getInstance(): RepositoryLayer {
    if (!RepositoryLayer.instance) {
      RepositoryLayer.instance = new RepositoryLayer();
    }
    return RepositoryLayer.instance;
  }
}

export const repositoryLayer = RepositoryLayer.getInstance();
