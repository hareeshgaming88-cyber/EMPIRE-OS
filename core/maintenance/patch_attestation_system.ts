// File: core/maintenance/patch_attestation_system.ts
/**
 * Empire OS // Autonomous Software Maintenance Engine: Patch Attestation System
 *
 * Produces cryptographically signed attestations binding issue, root cause,
 * SHA-256 content hashes, test results, git commit SHAs, deployment health,
 * and rollback verification into SQLite and filesystem audit artifacts.
 */

import fs from "fs";
import path from "path";
import crypto from "crypto";
import { databaseManager } from "../persistence/database_manager";
import { kmsDefenseService } from "../kms_defense_service";
import { PatchAttestation } from "./types";

export class PatchAttestationSystem {
  private static instance: PatchAttestationSystem;
  private attestDir: string;

  private constructor() {
    this.attestDir = path.resolve(process.cwd(), "data", "attestations");
    this.ensureTable();
  }

  public static getInstance(): PatchAttestationSystem {
    if (!PatchAttestationSystem.instance) {
      PatchAttestationSystem.instance = new PatchAttestationSystem();
    }
    return PatchAttestationSystem.instance;
  }

  private ensureTable(): void {
    try {
      databaseManager.exec(`
        CREATE TABLE IF NOT EXISTS patch_attestations (
          id TEXT PRIMARY KEY,
          patch_id TEXT NOT NULL,
          issue_id TEXT NOT NULL,
          file_path TEXT NOT NULL,
          status TEXT NOT NULL,
          git_commit_hash TEXT,
          data_json TEXT NOT NULL,
          created_at INTEGER NOT NULL,
          updated_at INTEGER NOT NULL
        );
      `);
    } catch {}
  }

  /**
   * Sign & persist an attestation record
   */
  public createOrUpdateAttestation(
    input: Omit<PatchAttestation, "attestationId" | "signature" | "attestedAt" | "updatedAt"> & {
      attestationId?: string;
      attestedAt?: number;
    }
  ): PatchAttestation {
    const now = Date.now();
    const attestationId = input.attestationId || `att-${input.patchId}`;
    const attestedAt = input.attestedAt || now;

    // Canonical payload digest signed with KMS root fingerprint + HMAC-SHA256
    const kmsStatus = kmsDefenseService.getKMSVaultStatus();
    const canonicalPayload = JSON.stringify({
      attestationId,
      patchId: input.patchId,
      issueId: input.issueId,
      filePath: input.filePath,
      beforeSha256: input.beforeSha256,
      afterSha256: input.afterSha256,
      patchDiffSha256: input.patchDiffSha256,
      gitCommitHash: input.gitCommitHash || null,
      testsPassed: input.testsPassed,
      deploymentVerified: input.deploymentVerified,
      rollbackVerified: input.rollbackVerified,
      revertCommitHash: input.revertCommitHash || null,
      status: input.status,
      kmsEpoch: kmsStatus.keyRotationEpoch,
    });

    const signature = crypto
      .createHmac("sha256", kmsStatus.masterKeyFingerprint)
      .update(canonicalPayload)
      .digest("hex");

    const merkleRecord = kmsDefenseService.appendAuditEntry({
      type: "execution",
      source: "PATCH_ATTESTATION_SYSTEM",
      details: {
        action: `MAINTENANCE_PATCH_${input.status}`,
        attestationId,
        patchId: input.patchId,
        filePath: input.filePath,
        gitCommitHash: input.gitCommitHash,
        signature,
      },
    });

    const attestation: PatchAttestation = {
      ...input,
      attestationId,
      signature,
      merkleEntryId: merkleRecord.id,
      attestedAt,
      updatedAt: now,
    };

    try {
      const stmt = databaseManager.prepare(`
        INSERT OR REPLACE INTO patch_attestations
        (id, patch_id, issue_id, file_path, status, git_commit_hash, data_json, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);
      stmt.run(
        attestation.attestationId,
        attestation.patchId,
        attestation.issueId,
        attestation.filePath,
        attestation.status,
        attestation.gitCommitHash || null,
        JSON.stringify(attestation),
        attestation.attestedAt,
        attestation.updatedAt
      );
    } catch {}

    try {
      if (!fs.existsSync(this.attestDir)) {
        fs.mkdirSync(this.attestDir, { recursive: true });
      }
      fs.writeFileSync(
        path.join(this.attestDir, `${attestation.patchId}.json`),
        JSON.stringify(attestation, null, 2),
        "utf8"
      );
    } catch {}

    return attestation;
  }

  public getAttestationByPatchId(patchId: string): PatchAttestation | null {
    try {
      const row = databaseManager
        .prepare("SELECT data_json FROM patch_attestations WHERE patch_id = ?")
        .get(patchId) as any;
      if (row?.data_json) return JSON.parse(row.data_json);
    } catch {}
    return null;
  }

  public getAllAttestations(): PatchAttestation[] {
    try {
      const rows = databaseManager
        .prepare("SELECT data_json FROM patch_attestations ORDER BY updated_at DESC LIMIT 50")
        .all() as any[];
      return rows.map((r) => JSON.parse(r.data_json));
    } catch {
      return [];
    }
  }
}

export const patchAttestationSystem = PatchAttestationSystem.getInstance();
