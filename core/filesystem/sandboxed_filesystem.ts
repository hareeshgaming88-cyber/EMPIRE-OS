// File: core/filesystem/sandboxed_filesystem.ts
/**
 * Empire OS // Filesystem: Real Sandboxed File Runtime
 * 
 * Production-grade isolated file system runtime. Executes real disk I/O
 * strictly within /sandbox with SHA-256 integrity hashing, recursive searching,
 * directory traversal protection, and atomic writes.
 */

import fs from "fs";
import path from "path";
import crypto from "crypto";
import { filesystemPermissionManager } from "./permission_manager";
import { databaseManager } from "../persistence/database_manager";

export interface FileEntryInfo {
  name: string;
  path: string;
  relativePath: string;
  sizeBytes: number;
  isDirectory: boolean;
  sha256?: string;
  modifiedAt: number;
}

export class SandboxedFileRuntime {
  private static instance: SandboxedFileRuntime;
  private permissions = filesystemPermissionManager;
  private db = databaseManager;

  private constructor() {}

  public static getInstance(): SandboxedFileRuntime {
    if (!SandboxedFileRuntime.instance) {
      SandboxedFileRuntime.instance = new SandboxedFileRuntime();
    }
    return SandboxedFileRuntime.instance;
  }

  public readFile(filePath: string): { content: string; sizeBytes: number; sha256: string } {
    const check = this.permissions.validatePath(filePath, "read");
    if (!check.allowed) {
      throw new Error(check.reason);
    }
    if (!fs.existsSync(check.canonicalPath)) {
      throw new Error(`File not found: '${check.relativePath}'`);
    }
    const stat = fs.statSync(check.canonicalPath);
    if (stat.isDirectory()) {
      throw new Error(`Target is a directory, not a file: '${check.relativePath}'`);
    }

    const content = fs.readFileSync(check.canonicalPath, "utf-8");
    const sha256 = crypto.createHash("sha256").update(content).digest("hex");

    return { content, sizeBytes: stat.size, sha256 };
  }

  public writeFile(filePath: string, content: string): { path: string; sizeBytes: number; sha256: string } {
    const check = this.permissions.validatePath(filePath, "write");
    if (!check.allowed) {
      throw new Error(check.reason);
    }

    const dir = path.dirname(check.canonicalPath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }

    // Atomic write via temp file
    const tempFile = `${check.canonicalPath}.tmp-${Date.now()}`;
    fs.writeFileSync(tempFile, content, "utf-8");
    fs.renameSync(tempFile, check.canonicalPath);

    const stat = fs.statSync(check.canonicalPath);
    const sha256 = crypto.createHash("sha256").update(content).digest("hex");

    // Index in SQLite sandboxed_files table
    this.db.prepare(`
      INSERT OR REPLACE INTO sandboxed_files (path, size_bytes, mime_type, sha256, permissions, created_at, updated_at)
      VALUES (?, ?, ?, ?, '0644', ?, ?)
    `).run(check.relativePath, stat.size, "text/plain", sha256, stat.birthtimeMs || Date.now(), Date.now());

    return { path: check.relativePath, sizeBytes: stat.size, sha256 };
  }

  public deleteFile(filePath: string): { success: boolean; path: string } {
    const check = this.permissions.validatePath(filePath, "delete");
    if (!check.allowed) {
      throw new Error(check.reason);
    }
    if (!fs.existsSync(check.canonicalPath)) {
      throw new Error(`Target does not exist: '${check.relativePath}'`);
    }

    const stat = fs.statSync(check.canonicalPath);
    if (stat.isDirectory()) {
      fs.rmSync(check.canonicalPath, { recursive: true, force: true });
    } else {
      fs.unlinkSync(check.canonicalPath);
    }

    this.db.prepare("DELETE FROM sandboxed_files WHERE path = ?").run(check.relativePath);
    return { success: true, path: check.relativePath };
  }

  public renameFile(oldPath: string, newPath: string): { success: boolean; oldPath: string; newPath: string } {
    const checkOld = this.permissions.validatePath(oldPath, "rename");
    const checkNew = this.permissions.validatePath(newPath, "rename");
    if (!checkOld.allowed) throw new Error(checkOld.reason);
    if (!checkNew.allowed) throw new Error(checkNew.reason);

    if (!fs.existsSync(checkOld.canonicalPath)) {
      throw new Error(`Source not found: '${checkOld.relativePath}'`);
    }

    const targetDir = path.dirname(checkNew.canonicalPath);
    if (!fs.existsSync(targetDir)) {
      fs.mkdirSync(targetDir, { recursive: true });
    }

    fs.renameSync(checkOld.canonicalPath, checkNew.canonicalPath);
    this.db.prepare("UPDATE sandboxed_files SET path = ?, updated_at = ? WHERE path = ?")
      .run(checkNew.relativePath, Date.now(), checkOld.relativePath);

    return { success: true, oldPath: checkOld.relativePath, newPath: checkNew.relativePath };
  }

  public copyFile(srcPath: string, destPath: string): { success: boolean; srcPath: string; destPath: string } {
    const checkSrc = this.permissions.validatePath(srcPath, "copy");
    const checkDest = this.permissions.validatePath(destPath, "copy");
    if (!checkSrc.allowed) throw new Error(checkSrc.reason);
    if (!checkDest.allowed) throw new Error(checkDest.reason);

    if (!fs.existsSync(checkSrc.canonicalPath)) {
      throw new Error(`Source not found: '${checkSrc.relativePath}'`);
    }

    const targetDir = path.dirname(checkDest.canonicalPath);
    if (!fs.existsSync(targetDir)) {
      fs.mkdirSync(targetDir, { recursive: true });
    }

    fs.cpSync(checkSrc.canonicalPath, checkDest.canonicalPath, { recursive: true });
    return { success: true, srcPath: checkSrc.relativePath, destPath: checkDest.relativePath };
  }

  public makeDirectory(dirPath: string): { success: boolean; path: string } {
    const check = this.permissions.validatePath(dirPath, "mkdir");
    if (!check.allowed) throw new Error(check.reason);

    fs.mkdirSync(check.canonicalPath, { recursive: true });
    return { success: true, path: check.relativePath };
  }

  public listDirectory(dirPath: string = ""): FileEntryInfo[] {
    const check = this.permissions.validatePath(dirPath, "list");
    if (!check.allowed) throw new Error(check.reason);
    if (!fs.existsSync(check.canonicalPath)) {
      return [];
    }

    const items = fs.readdirSync(check.canonicalPath, { withFileTypes: true });
    return items.map((item) => {
      const fullPath = path.join(check.canonicalPath, item.name);
      let sizeBytes = 0;
      let mtime = Date.now();
      try {
        const stat = fs.statSync(fullPath);
        sizeBytes = stat.size;
        mtime = stat.mtimeMs;
      } catch {
        // non-blocking
      }

      return {
        name: item.name,
        path: fullPath,
        relativePath: path.relative(this.permissions.getSandboxRoot(), fullPath),
        sizeBytes,
        isDirectory: item.isDirectory(),
        modifiedAt: mtime,
      };
    });
  }

  public search(query: string, subDir: string = ""): FileEntryInfo[] {
    const all = this.listTree(subDir);
    const q = query.toLowerCase();
    return all.filter(f => f.name.toLowerCase().includes(q) || f.relativePath.toLowerCase().includes(q));
  }

  public listTree(subDir: string = "", maxDepth: number = 5): FileEntryInfo[] {
    const check = this.permissions.validatePath(subDir, "list");
    if (!check.allowed || !fs.existsSync(check.canonicalPath)) return [];

    const results: FileEntryInfo[] = [];
    const traverse = (currentDir: string, currentDepth: number) => {
      if (currentDepth > maxDepth) return;
      const entries = fs.readdirSync(currentDir, { withFileTypes: true });

      for (const entry of entries) {
        const fullPath = path.join(currentDir, entry.name);
        let sizeBytes = 0;
        let mtime = Date.now();
        try {
          const stat = fs.statSync(fullPath);
          sizeBytes = stat.size;
          mtime = stat.mtimeMs;
        } catch {
          // ignore stat errors
        }

        const info: FileEntryInfo = {
          name: entry.name,
          path: fullPath,
          relativePath: path.relative(this.permissions.getSandboxRoot(), fullPath),
          sizeBytes,
          isDirectory: entry.isDirectory(),
          modifiedAt: mtime,
        };
        results.push(info);

        if (entry.isDirectory()) {
          traverse(fullPath, currentDepth + 1);
        }
      }
    };

    traverse(check.canonicalPath, 1);
    return results;
  }
}

export const sandboxedFileRuntime = SandboxedFileRuntime.getInstance();
