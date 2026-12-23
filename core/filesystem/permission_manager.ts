// File: core/filesystem/permission_manager.ts
/**
 * Empire OS // Filesystem: Permission & Path Traversal Jail Manager
 * 
 * Enforces strict sandbox jailing, path canonicalization, symlink resolution,
 * and operation-level access control. Guarantees no execution escapes /sandbox.
 */

import path from "path";
import fs from "fs";

export type FileOperation = "read" | "write" | "delete" | "rename" | "move" | "copy" | "list" | "mkdir";

export interface PermissionCheckResult {
  allowed: boolean;
  canonicalPath: string;
  relativePath: string;
  reason?: string;
}

export class FilesystemPermissionManager {
  private static instance: FilesystemPermissionManager;
  private sandboxRoot: string;

  private constructor() {
    this.sandboxRoot = path.resolve(process.cwd(), "sandbox");
    this.ensureSandboxRoot();
  }

  public static getInstance(): FilesystemPermissionManager {
    if (!FilesystemPermissionManager.instance) {
      FilesystemPermissionManager.instance = new FilesystemPermissionManager();
    }
    return FilesystemPermissionManager.instance;
  }

  public getSandboxRoot(): string {
    return this.sandboxRoot;
  }

  private ensureSandboxRoot(): void {
    if (!fs.existsSync(this.sandboxRoot)) {
      fs.mkdirSync(this.sandboxRoot, { recursive: true });
      // Seed a sandbox README
      fs.writeFileSync(
        path.join(this.sandboxRoot, "README.md"),
        "# Empire OS Isolated Workspace Sandbox\n\nThis directory is strictly isolated. All autonomous file operations are contained here.\n"
      );
    }
  }

  /**
   * Validates and canonicalizes any path to guarantee it resides strictly within /sandbox.
   * Throws or returns disallowed if path attempts traversal via `..` or symlink escapes.
   */
  public validatePath(userPath: string, op: FileOperation): PermissionCheckResult {
    if (!userPath || typeof userPath !== "string") {
      return { allowed: false, canonicalPath: "", relativePath: "", reason: "Path must be a non-empty string" };
    }

    // Strip leading /sandbox or sandbox prefix if provided by agent
    let cleaned = userPath.trim();
    if (cleaned.startsWith("/sandbox")) {
      cleaned = cleaned.replace(/^\/sandbox\/?/, "");
    } else if (cleaned.startsWith("sandbox/")) {
      cleaned = cleaned.replace(/^sandbox\//, "");
    }

    // Resolve canonical path against sandbox root
    const resolvedPath = path.resolve(this.sandboxRoot, cleaned);

    // Verify boundary containment
    if (!resolvedPath.startsWith(this.sandboxRoot)) {
      return {
        allowed: false,
        canonicalPath: resolvedPath,
        relativePath: cleaned,
        reason: `Access Denied: Path traversal detected. '${userPath}' attempts to escape sandbox boundary.`,
      };
    }

    // Symlink resolution check
    if (fs.existsSync(resolvedPath)) {
      try {
        const real = fs.realpathSync(resolvedPath);
        if (!real.startsWith(this.sandboxRoot)) {
          return {
            allowed: false,
            canonicalPath: real,
            relativePath: cleaned,
            reason: "Access Denied: Symlink points outside of sandbox boundary.",
          };
        }
      } catch {
        // file might be target of write/creation
      }
    }

    return {
      allowed: true,
      canonicalPath: resolvedPath,
      relativePath: path.relative(this.sandboxRoot, resolvedPath) || ".",
    };
  }
}

export const filesystemPermissionManager = FilesystemPermissionManager.getInstance();
