// File: core/persistence/migration_manager.ts
/**
 * Empire OS // Infrastructure: Database Migration Manager
 * 
 * Manages versioned, atomic schema migrations and seed ingestion
 * from legacy flat-file structures into SQLite WAL storage.
 */

import fs from "fs";
import path from "path";
import { DatabaseManager, databaseManager } from "./database_manager";

export interface Migration {
  version: number;
  name: string;
  up: (db: DatabaseManager) => void;
  down?: (db: DatabaseManager) => void;
}

export class MigrationManager {
  private static instance: MigrationManager;
  private dbManager: DatabaseManager;

  private constructor(dbManager: DatabaseManager = databaseManager) {
    this.dbManager = dbManager;
    this.ensureMigrationTable();
  }

  public static getInstance(dbManager?: DatabaseManager): MigrationManager {
    if (!MigrationManager.instance) {
      MigrationManager.instance = new MigrationManager(dbManager);
    }
    return MigrationManager.instance;
  }

  private ensureMigrationTable(): void {
    this.dbManager.exec(`
      CREATE TABLE IF NOT EXISTS schema_migrations (
        version INTEGER PRIMARY KEY,
        name TEXT NOT NULL,
        applied_at INTEGER NOT NULL
      );
    `);
  }

  public getAppliedVersions(): number[] {
    const rows = this.dbManager.prepare("SELECT version FROM schema_migrations ORDER BY version ASC").all() as { version: number }[];
    return rows.map(r => r.version);
  }

  public runMigrations(): void {
    const applied = new Set(this.getAppliedVersions());
    const migrations = this.getMigrations();

    for (const migration of migrations) {
      if (!applied.has(migration.version)) {
        console.log(`[MigrationManager] Applying migration #${migration.version}: "${migration.name}"...`);
        this.dbManager.transaction(() => {
          migration.up(this.dbManager);
          this.dbManager.prepare(
            "INSERT INTO schema_migrations (version, name, applied_at) VALUES (?, ?, ?)"
          ).run(migration.version, migration.name, Date.now());
        });
        console.log(`[MigrationManager] Migration #${migration.version} applied successfully.`);
      }
    }
  }

  private getMigrations(): Migration[] {
    return [
      {
        version: 1,
        name: "001_core_relational_schema",
        up: (db: DatabaseManager) => {
          // 1. Memories
          db.exec(`
            CREATE TABLE IF NOT EXISTS memories (
              id TEXT PRIMARY KEY,
              text TEXT NOT NULL,
              category TEXT NOT NULL DEFAULT 'episodic',
              metadata TEXT NOT NULL DEFAULT '{}',
              created_at INTEGER NOT NULL,
              updated_at INTEGER NOT NULL
            );
            CREATE INDEX IF NOT EXISTS idx_memories_cat ON memories(category);
            CREATE INDEX IF NOT EXISTS idx_memories_created ON memories(created_at);
          `);

          // 2. Vector Embeddings (Semantic hyperspace store)
          db.exec(`
            CREATE TABLE IF NOT EXISTS vector_embeddings (
              id TEXT PRIMARY KEY,
              text TEXT NOT NULL,
              vector TEXT NOT NULL,
              category TEXT NOT NULL DEFAULT 'episodic',
              metadata TEXT NOT NULL DEFAULT '{}',
              access_count INTEGER NOT NULL DEFAULT 0,
              last_accessed_at INTEGER NOT NULL,
              importance_score REAL NOT NULL DEFAULT 1.0,
              decay_factor REAL NOT NULL DEFAULT 0.05,
              created_at INTEGER NOT NULL,
              updated_at INTEGER NOT NULL
            );
            CREATE INDEX IF NOT EXISTS idx_vectors_cat ON vector_embeddings(category);
            CREATE INDEX IF NOT EXISTS idx_vectors_importance ON vector_embeddings(importance_score);
            CREATE INDEX IF NOT EXISTS idx_vectors_accessed ON vector_embeddings(last_accessed_at);
          `);

          // 3. Scheduled Tasks
          db.exec(`
            CREATE TABLE IF NOT EXISTS tasks (
              id TEXT PRIMARY KEY,
              title TEXT NOT NULL,
              category TEXT NOT NULL DEFAULT 'System',
              status TEXT NOT NULL DEFAULT 'PENDING',
              priority TEXT NOT NULL DEFAULT 'HIGH',
              assigned_agent TEXT NOT NULL DEFAULT 'CODER SENTINEL',
              current_step_index INTEGER NOT NULL DEFAULT 0,
              total_steps INTEGER NOT NULL DEFAULT 0,
              steps_json TEXT NOT NULL DEFAULT '[]',
              retry_count INTEGER NOT NULL DEFAULT 0,
              max_retries INTEGER NOT NULL DEFAULT 3,
              checkpoint_state_json TEXT NOT NULL DEFAULT '{}',
              progress_percent INTEGER NOT NULL DEFAULT 0,
              created_at INTEGER NOT NULL,
              updated_at INTEGER NOT NULL,
              completed_at INTEGER
            );
            CREATE INDEX IF NOT EXISTS idx_tasks_status ON tasks(status);
            CREATE INDEX IF NOT EXISTS idx_tasks_priority ON tasks(priority);
          `);

          // 4. Merkle Audit Ledger
          db.exec(`
            CREATE TABLE IF NOT EXISTS audit_ledger (
              id TEXT PRIMARY KEY,
              entry_index INTEGER NOT NULL,
              timestamp TEXT NOT NULL,
              prev_hash TEXT NOT NULL,
              type TEXT NOT NULL,
              source TEXT NOT NULL,
              payload_hash TEXT NOT NULL,
              details_json TEXT NOT NULL DEFAULT '{}',
              hash TEXT NOT NULL UNIQUE
            );
            CREATE INDEX IF NOT EXISTS idx_audit_idx ON audit_ledger(entry_index);
            CREATE INDEX IF NOT EXISTS idx_audit_type ON audit_ledger(type);
          `);

          // 5. Conversations
          db.exec(`
            CREATE TABLE IF NOT EXISTS conversations (
              id TEXT PRIMARY KEY,
              role TEXT NOT NULL,
              content TEXT NOT NULL,
              metadata_json TEXT NOT NULL DEFAULT '{}',
              created_at INTEGER NOT NULL
            );
            CREATE INDEX IF NOT EXISTS idx_conv_created ON conversations(created_at);
          `);

          // 6. Preferences
          db.exec(`
            CREATE TABLE IF NOT EXISTS preferences (
              id TEXT PRIMARY KEY,
              key TEXT NOT NULL UNIQUE,
              value_json TEXT NOT NULL,
              updated_at INTEGER NOT NULL
            );
          `);

          // 7. Generated Apps
          db.exec(`
            CREATE TABLE IF NOT EXISTS generated_apps (
              id TEXT PRIMARY KEY,
              app_name TEXT NOT NULL,
              package_id TEXT NOT NULL,
              status TEXT NOT NULL,
              manifest_json TEXT NOT NULL,
              created_at INTEGER NOT NULL,
              updated_at INTEGER NOT NULL
            );
            CREATE INDEX IF NOT EXISTS idx_apps_status ON generated_apps(status);
          `);

          // 8. Reusable Skills & Experience Hive
          db.exec(`
            CREATE TABLE IF NOT EXISTS skills (
              id TEXT PRIMARY KEY,
              name TEXT NOT NULL,
              description TEXT NOT NULL,
              trigger_patterns_json TEXT NOT NULL DEFAULT '[]',
              steps_json TEXT NOT NULL DEFAULT '[]',
              confidence REAL NOT NULL DEFAULT 0.5,
              usage_count INTEGER NOT NULL DEFAULT 0,
              success_streak INTEGER NOT NULL DEFAULT 0,
              created_at INTEGER NOT NULL,
              updated_at INTEGER NOT NULL
            );
            CREATE INDEX IF NOT EXISTS idx_skills_conf ON skills(confidence);

            CREATE TABLE IF NOT EXISTS experiences (
              id TEXT PRIMARY KEY,
              task_goal TEXT NOT NULL,
              actions_json TEXT NOT NULL DEFAULT '[]',
              status TEXT NOT NULL,
              reflections_json TEXT NOT NULL DEFAULT '[]',
              created_at INTEGER NOT NULL
            );

            CREATE TABLE IF NOT EXISTS reflections (
              id TEXT PRIMARY KEY,
              prompt TEXT NOT NULL,
              insight TEXT NOT NULL,
              category TEXT NOT NULL,
              created_at INTEGER NOT NULL
            );

            CREATE TABLE IF NOT EXISTS failure_intelligence (
              id TEXT PRIMARY KEY,
              error_signature TEXT NOT NULL UNIQUE,
              root_cause TEXT NOT NULL,
              mitigation_steps_json TEXT NOT NULL DEFAULT '[]',
              frequency INTEGER NOT NULL DEFAULT 1,
              created_at INTEGER NOT NULL,
              updated_at INTEGER NOT NULL
            );

            CREATE TABLE IF NOT EXISTS learning_benchmarks (
              id TEXT PRIMARY KEY,
              task_goal TEXT NOT NULL,
              run1_json TEXT NOT NULL,
              run2_json TEXT NOT NULL,
              deltas_json TEXT NOT NULL,
              created_at INTEGER NOT NULL
            );
          `);

          // 9. Persistent Event Queue (Eliminates in-memory-only lost event vulnerability)
          db.exec(`
            CREATE TABLE IF NOT EXISTS event_queue (
              id TEXT PRIMARY KEY,
              event_type TEXT NOT NULL,
              source_agent TEXT NOT NULL,
              payload_json TEXT NOT NULL DEFAULT '{}',
              status TEXT NOT NULL DEFAULT 'PENDING',
              retry_count INTEGER NOT NULL DEFAULT 0,
              created_at INTEGER NOT NULL,
              processed_at INTEGER
            );
            CREATE INDEX IF NOT EXISTS idx_event_status ON event_queue(status);
            CREATE INDEX IF NOT EXISTS idx_event_type ON event_queue(event_type);
          `);

          // 10. Sandboxed Files & Virtual File Descriptors
          db.exec(`
            CREATE TABLE IF NOT EXISTS sandboxed_files (
              path TEXT PRIMARY KEY,
              size_bytes INTEGER NOT NULL,
              mime_type TEXT NOT NULL,
              sha256 TEXT NOT NULL,
              permissions TEXT NOT NULL DEFAULT '0644',
              created_at INTEGER NOT NULL,
              updated_at INTEGER NOT NULL
            );
          `);
        },
      },
      {
        version: 2,
        name: "002_migrate_legacy_flat_json_store",
        up: (db: DatabaseManager) => {
          // Ingest legacy data/empire_storage.json if it exists
          const legacyPath = path.resolve(process.cwd(), "data", "empire_storage.json");
          if (!fs.existsSync(legacyPath)) return;

          try {
            const raw = fs.readFileSync(legacyPath, "utf-8");
            const legacyData = JSON.parse(raw);

            // Ingest memories
            if (legacyData.memories) {
              const insertMem = db.prepare("INSERT OR REPLACE INTO memories (id, text, category, metadata, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)");
              for (const [id, rec] of Object.entries<any>(legacyData.memories)) {
                insertMem.run(id, rec.text || rec.content || "", rec.category || "episodic", JSON.stringify(rec.metadata || {}), rec.createdAt || Date.now(), rec.updatedAt || Date.now());
              }
            }

            // Ingest vector embeddings
            if (legacyData.vector_embeddings) {
              const insertVec = db.prepare("INSERT OR REPLACE INTO vector_embeddings (id, text, vector, category, metadata, access_count, last_accessed_at, importance_score, decay_factor, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)");
              for (const [id, rec] of Object.entries<any>(legacyData.vector_embeddings)) {
                insertVec.run(
                  id,
                  rec.text || "",
                  JSON.stringify(rec.vector || []),
                  rec.category || "episodic",
                  JSON.stringify(rec.metadata || {}),
                  rec.accessCount || 0,
                  rec.lastAccessedAt || Date.now(),
                  rec.importanceScore || 1.0,
                  rec.decayFactor || 0.05,
                  rec.createdAt || Date.now(),
                  rec.updatedAt || Date.now()
                );
              }
            }

            // Ingest tasks
            if (legacyData.tasks) {
              const insertTask = db.prepare("INSERT OR REPLACE INTO tasks (id, title, category, status, priority, assigned_agent, current_step_index, total_steps, steps_json, retry_count, max_retries, checkpoint_state_json, progress_percent, created_at, updated_at, completed_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)");
              for (const [id, rec] of Object.entries<any>(legacyData.tasks)) {
                insertTask.run(
                  id,
                  rec.title || "Untitled Task",
                  rec.category || "System",
                  rec.status || "PENDING",
                  rec.priority || "HIGH",
                  rec.assignedAgent || "CODER SENTINEL",
                  rec.currentStepIndex || 0,
                  rec.totalSteps || (rec.steps?.length || 0),
                  JSON.stringify(rec.steps || []),
                  rec.retryCount || 0,
                  rec.maxRetries || 3,
                  JSON.stringify(rec.checkpointState || {}),
                  rec.progressPercent || 0,
                  rec.createdAt || Date.now(),
                  rec.updatedAt || Date.now(),
                  rec.completedAt || null
                );
              }
            }

            // Ingest audit ledger
            if (legacyData.audit_ledger) {
              const insertAudit = db.prepare("INSERT OR REPLACE INTO audit_ledger (id, entry_index, timestamp, prev_hash, type, source, payload_hash, details_json, hash) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)");
              for (const [id, rec] of Object.entries<any>(legacyData.audit_ledger)) {
                insertAudit.run(
                  id,
                  rec.index ?? rec.entry_index ?? 0,
                  rec.timestamp || new Date().toISOString(),
                  rec.prevHash || rec.prev_hash || "",
                  rec.type || "system",
                  rec.source || "KERNEL",
                  rec.payloadHash || rec.payload_hash || "",
                  JSON.stringify(rec.details || {}),
                  rec.hash || id
                );
              }
            }

            // Ingest skills
            if (legacyData.skills) {
              const insertSkill = db.prepare("INSERT OR REPLACE INTO skills (id, name, description, trigger_patterns_json, steps_json, confidence, usage_count, success_streak, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)");
              for (const [id, rec] of Object.entries<any>(legacyData.skills)) {
                insertSkill.run(
                  id,
                  rec.name || "Skill",
                  rec.description || "",
                  JSON.stringify(rec.triggerPatterns || []),
                  JSON.stringify(rec.steps || []),
                  rec.confidence ?? 0.5,
                  rec.usageCount || 0,
                  rec.consecutiveSuccessStreak || 0,
                  rec.createdAt || Date.now(),
                  rec.updatedAt || Date.now()
                );
              }
            }

            // Ingest failure intelligence
            if (legacyData.failure_intelligence) {
              const insertFail = db.prepare("INSERT OR REPLACE INTO failure_intelligence (id, error_signature, root_cause, mitigation_steps_json, frequency, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)");
              for (const [id, rec] of Object.entries<any>(legacyData.failure_intelligence)) {
                insertFail.run(
                  id,
                  rec.errorSignature || rec.signature || id,
                  rec.rootCause || "",
                  JSON.stringify(rec.mitigationSteps || []),
                  rec.frequency || 1,
                  rec.createdAt || Date.now(),
                  rec.updatedAt || Date.now()
                );
              }
            }

            console.log("[MigrationManager] Successfully ingested and normalized legacy flat JSON data into SQLite tables.");
          } catch (err) {
            console.warn("[MigrationManager] Notice during legacy JSON ingestion:", err);
          }
        },
      },
      {
        version: 3,
        name: "003_data_json_columns",
        up: (db: DatabaseManager) => {
          try { db.exec("ALTER TABLE skills ADD COLUMN data_json TEXT;"); } catch {}
          try { db.exec("ALTER TABLE experiences ADD COLUMN data_json TEXT;"); } catch {}
          try { db.exec("ALTER TABLE reflections ADD COLUMN data_json TEXT;"); } catch {}
          try { db.exec("ALTER TABLE learning_benchmarks ADD COLUMN data_json TEXT;"); } catch {}
          try { db.exec("ALTER TABLE generated_apps ADD COLUMN data_json TEXT;"); } catch {}
        },
      },
      {
        version: 4,
        name: "004_ai_video_studio_phase1",
        up: (db: DatabaseManager) => {
          db.exec(`
            CREATE TABLE IF NOT EXISTS media_assets (
              id TEXT PRIMARY KEY,
              project_id TEXT,
              asset_type TEXT NOT NULL CHECK (asset_type IN ('reference_image','bgm_audio','scene_clip','subtitle_ass','thumbnail','final_mp4')),
              file_name TEXT NOT NULL,
              storage_path TEXT NOT NULL,
              mime_type TEXT NOT NULL,
              size_bytes INTEGER NOT NULL DEFAULT 0,
              url TEXT NOT NULL,
              metadata_json TEXT NOT NULL DEFAULT '{}',
              created_at INTEGER NOT NULL
            );
            CREATE INDEX IF NOT EXISTS idx_media_assets_project ON media_assets(project_id);
            CREATE INDEX IF NOT EXISTS idx_media_assets_type ON media_assets(asset_type);

            CREATE TABLE IF NOT EXISTS video_projects (
              id TEXT PRIMARY KEY,
              title TEXT NOT NULL,
              prompt TEXT NOT NULL,
              language TEXT NOT NULL DEFAULT 'bilingual',
              target_duration_sec INTEGER NOT NULL DEFAULT 20,
              aspect_ratio TEXT NOT NULL DEFAULT '16:9',
              fps INTEGER NOT NULL DEFAULT 30,
              bgm_asset_id TEXT,
              bgm_volume REAL NOT NULL DEFAULT 0.35,
              subtitles_enabled INTEGER NOT NULL DEFAULT 1,
              status TEXT NOT NULL DEFAULT 'DRAFT',
              created_at INTEGER NOT NULL,
              updated_at INTEGER NOT NULL,
              FOREIGN KEY (bgm_asset_id) REFERENCES media_assets(id) ON DELETE SET NULL
            );
            CREATE INDEX IF NOT EXISTS idx_video_projects_status ON video_projects(status);
            CREATE INDEX IF NOT EXISTS idx_video_projects_updated ON video_projects(updated_at);

            CREATE TABLE IF NOT EXISTS video_characters (
              id TEXT PRIMARY KEY,
              project_id TEXT,
              name TEXT NOT NULL,
              title TEXT NOT NULL DEFAULT '',
              role TEXT NOT NULL DEFAULT 'Lead',
              voice_style TEXT NOT NULL DEFAULT 'Natural Malayalam / English',
              bio TEXT NOT NULL DEFAULT '',
              color_hex TEXT NOT NULL DEFAULT '#06B6D4',
              reference_image_asset_id TEXT,
              default_prompt TEXT NOT NULL DEFAULT '',
              created_at INTEGER NOT NULL,
              updated_at INTEGER NOT NULL,
              FOREIGN KEY (project_id) REFERENCES video_projects(id) ON DELETE SET NULL,
              FOREIGN KEY (reference_image_asset_id) REFERENCES media_assets(id) ON DELETE SET NULL
            );
            CREATE INDEX IF NOT EXISTS idx_video_characters_project ON video_characters(project_id);

            CREATE TABLE IF NOT EXISTS video_scenes (
              id TEXT PRIMARY KEY,
              project_id TEXT NOT NULL,
              scene_index INTEGER NOT NULL,
              title TEXT NOT NULL,
              duration_sec REAL NOT NULL DEFAULT 5.0,
              narration_ml TEXT NOT NULL DEFAULT '',
              narration_en TEXT NOT NULL DEFAULT '',
              dialogue_json TEXT NOT NULL DEFAULT '[]',
              visual_prompt TEXT NOT NULL DEFAULT '',
              camera_motion TEXT NOT NULL DEFAULT 'CINEMATIC_PAN',
              character_ids_json TEXT NOT NULL DEFAULT '[]',
              mood_color_hex TEXT NOT NULL DEFAULT '#0EA5E9',
              status TEXT NOT NULL DEFAULT 'PLANNED',
              created_at INTEGER NOT NULL,
              updated_at INTEGER NOT NULL,
              FOREIGN KEY (project_id) REFERENCES video_projects(id) ON DELETE CASCADE
            );
            CREATE INDEX IF NOT EXISTS idx_video_scenes_project_idx ON video_scenes(project_id, scene_index);

            CREATE TABLE IF NOT EXISTS video_pipeline_jobs (
              id TEXT PRIMARY KEY,
              project_id TEXT,
              job_type TEXT NOT NULL CHECK (job_type IN ('story_plan','scene_render','project_export','legacy_render')),
              status TEXT NOT NULL DEFAULT 'QUEUED',
              progress_percent INTEGER NOT NULL DEFAULT 0,
              current_step TEXT NOT NULL DEFAULT 'Queued',
              output_asset_id TEXT,
              output_url TEXT,
              error TEXT,
              params_json TEXT NOT NULL DEFAULT '{}',
              created_at INTEGER NOT NULL,
              updated_at INTEGER NOT NULL,
              completed_at INTEGER,
              FOREIGN KEY (project_id) REFERENCES video_projects(id) ON DELETE SET NULL,
              FOREIGN KEY (output_asset_id) REFERENCES media_assets(id) ON DELETE SET NULL
            );
            CREATE INDEX IF NOT EXISTS idx_video_pipeline_jobs_project ON video_pipeline_jobs(project_id);
            CREATE INDEX IF NOT EXISTS idx_video_pipeline_jobs_status ON video_pipeline_jobs(status);

            CREATE TABLE IF NOT EXISTS video_exports (
              id TEXT PRIMARY KEY,
              project_id TEXT NOT NULL,
              job_id TEXT,
              file_name TEXT NOT NULL,
              url TEXT NOT NULL,
              thumbnail_url TEXT,
              duration_sec REAL NOT NULL,
              resolution TEXT NOT NULL,
              fps INTEGER NOT NULL,
              file_size_bytes INTEGER NOT NULL DEFAULT 0,
              subtitle_format TEXT NOT NULL DEFAULT 'ass_libass_malayalam',
              bgm_mixed INTEGER NOT NULL DEFAULT 1,
              created_at INTEGER NOT NULL,
              FOREIGN KEY (project_id) REFERENCES video_projects(id) ON DELETE CASCADE,
              FOREIGN KEY (job_id) REFERENCES video_pipeline_jobs(id) ON DELETE SET NULL
            );
            CREATE INDEX IF NOT EXISTS idx_video_exports_project ON video_exports(project_id);
            CREATE INDEX IF NOT EXISTS idx_video_exports_created ON video_exports(created_at);
          `);
        },
      },
    ];
  }
}

export const migrationManager = MigrationManager.getInstance();
