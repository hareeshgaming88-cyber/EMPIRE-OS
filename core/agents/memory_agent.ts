// File: core/agents/memory_agent.ts
/**
 * Empire OS // Layer 2 Sentinel: Memory Agent (L2 // HIVE)
 * 
 * Manages episodic memory retention, preference extraction,
 * persistent knowledge indexing, and context augmentation for Quantix Brain.
 */

import { vectorMemoryStore, SemanticSearchResult } from "../memory/vector_memory";
import { persistentDatabase, DatabaseRecord } from "../persistence/database";
import { eventBusService, LogLevel } from "../../server/event_bus_service";

export interface MemoryRecord extends DatabaseRecord {
  id: string;
  source: "user_chat" | "kernel_event" | "system_directive" | "operator_override";
  category: "episodic" | "preference" | "factual" | "architecture";
  content: string;
  importance: number; // 0.0 to 1.0
  embeddingId: string;
}

export class MemoryAgent {
  private static instance: MemoryAgent;

  private constructor() {}

  public static getInstance(): MemoryAgent {
    if (!MemoryAgent.instance) {
      MemoryAgent.instance = new MemoryAgent();
    }
    return MemoryAgent.instance;
  }

  /**
   * Retrieves semantically relevant memories to augment prompt context
   */
  public async getRelevantContext(
    prompt: string,
    topK: number = 3,
    minSimilarity: number = 0.35
  ): Promise<{ contextText: string; sources: SemanticSearchResult[] }> {
    const results = vectorMemoryStore.search(prompt, topK, minSimilarity);
    if (results.length === 0) {
      return { contextText: "", sources: [] };
    }

    const lines = results.map((r, i) => `[MEMORY_RECORD_${i + 1}] (${r.node.category.toUpperCase()}, relevance: ${Math.round(r.similarity * 100)}%): ${r.node.text}`);
    const contextText = `\nRELEVANT PERSISTENT CONTEXT:\n${lines.join("\n")}\n`;

    eventBusService.emitLog({
      level: LogLevel.DEBUG,
      message: `[Memory Agent // RETRIEVAL] Extracted ${results.length} persistent memory vectors for prompt.`,
      tokens: 8,
      source_agent: "Memory",
    });

    return { contextText, sources: results };
  }

  /**
   * Records a user/assistant turn into episodic memory and semantic vector storage
   */
  public async recordInteraction(userMessage: string, aiReply: string): Promise<MemoryRecord | null> {
    const cleanUser = userMessage.trim();
    if (!cleanUser || cleanUser.length < 5) return null;

    // Detect preference or important fact
    const isPreference = /\b(i prefer|i want|always use|my name is|remember that|my project is|do not|never use)\b/i.test(cleanUser);
    const category = isPreference ? "preference" : "episodic";
    const importance = isPreference ? 0.95 : 0.65;

    const memoryText = isPreference
      ? `User Preference: "${cleanUser}"`
      : `User Query: "${cleanUser}" -> Outcome: "${aiReply.substring(0, 180)}..."`;

    // 1. Index in Vector Memory Store
    const vectorNode = vectorMemoryStore.upsert(memoryText, category, {
      userSnippet: cleanUser.substring(0, 80),
      recordedAt: new Date().toISOString(),
    });

    // 2. Persist in Database memories collection
    const memId = `mem-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;
    const record: MemoryRecord = {
      id: memId,
      source: "user_chat",
      category,
      content: memoryText,
      importance,
      embeddingId: vectorNode.id,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };

    persistentDatabase.insert<MemoryRecord>("memories", record);

    eventBusService.emitLog({
      level: LogLevel.INFO,
      message: `[Memory Agent // PERSIST] Stored ${category} memory vector [${memId}]`,
      tokens: 12,
      source_agent: "Memory",
    });

    return record;
  }

  /**
   * Stores an explicit factual or architectural insight
   */
  public storeFact(fact: string, category: MemoryRecord["category"] = "factual", metadata: Record<string, any> = {}): MemoryRecord {
    const vectorNode = vectorMemoryStore.upsert(fact, category, metadata);
    const memId = `fact-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;
    const record: MemoryRecord = {
      id: memId,
      source: "system_directive",
      category,
      content: fact,
      importance: 0.9,
      embeddingId: vectorNode.id,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };

    persistentDatabase.insert<MemoryRecord>("memories", record);
    return record;
  }

  /**
   * Performs vector memory compaction and defragmentation
   */
  public defragment(): { prunedCount: number; remainingCount: number } {
    const res = vectorMemoryStore.defragment();
    eventBusService.emitLog({
      level: LogLevel.INFO,
      message: `[Memory Agent // DEFRAG] Compacted vector database. Pruned ${res.prunedCount} duplicates; ${res.remainingCount} active clusters retained.`,
      tokens: 16,
      source_agent: "Memory",
    });
    return res;
  }

  public getStats() {
    return {
      totalMemories: persistentDatabase.getAll("memories").length,
      vectorClustersCount: vectorMemoryStore.count(),
      databaseSize: persistentDatabase.getStats(),
    };
  }
}

export const memoryAgent = MemoryAgent.getInstance();
