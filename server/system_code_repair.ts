import fs from "fs";
import path from "path";
import crypto from "crypto";

const SOURCE_EXTENSIONS = new Set([".ts", ".tsx"]);
const MAX_SOURCE_SIZE_BYTES = 500_000;
const SOURCE_ROOTS = ["src", "server"].map((directory) =>
  path.resolve(process.cwd(), directory)
);

export interface ExactCodePatch {
  find: string;
  replace: string;
}

export interface CodeRepairProposal {
  path: string;
  patches: ExactCodePatch[];
  moduleKey: string;
  summary: string;
}

const pendingProposals = new Map<string, { proposal: CodeRepairProposal; expiresAt: number }>();

export function registerCodeRepairProposal(proposal: CodeRepairProposal): string {
  const now = Date.now();
  for (const [id, entry] of pendingProposals) {
    if (entry.expiresAt <= now) pendingProposals.delete(id);
  }
  if (pendingProposals.size >= 100) {
    throw new Error("Too many pending code repair proposals. Wait for older proposals to expire.");
  }
  const proposalId = crypto.randomBytes(24).toString("hex");
  pendingProposals.set(proposalId, {
    proposal: {
      ...proposal,
      patches: proposal.patches.map((patch) => ({ ...patch })),
    },
    expiresAt: now + 10 * 60 * 1000,
  });
  return proposalId;
}

export function consumeCodeRepairProposal(proposalId: unknown): CodeRepairProposal | null {
  const proposal = getCodeRepairProposal(proposalId);
  if (!proposal || typeof proposalId !== "string") return null;
  pendingProposals.delete(proposalId);
  return proposal;
}

export function getCodeRepairProposal(proposalId: unknown): CodeRepairProposal | null {
  if (typeof proposalId !== "string") return null;
  const entry = pendingProposals.get(proposalId);
  if (!entry || entry.expiresAt <= Date.now()) return null;
  return entry.proposal;
}

export function resolveSystemSourceFile(relativePath: unknown): string {
  if (typeof relativePath !== "string" || !relativePath.trim()) {
    throw new Error("A source file path is required.");
  }

  const normalizedPath = relativePath.trim().replace(/[\\/]+/g, path.sep);
  if (path.isAbsolute(normalizedPath)) {
    throw new Error("Absolute source paths are not allowed.");
  }

  const resolvedPath = path.resolve(process.cwd(), normalizedPath);
  const sourceRoot = SOURCE_ROOTS.find((root) => {
    const relative = path.relative(root, resolvedPath);
    return relative !== "" && !relative.startsWith(`..${path.sep}`) && relative !== ".." && !path.isAbsolute(relative);
  });
  if (!sourceRoot || !SOURCE_EXTENSIONS.has(path.extname(resolvedPath).toLowerCase())) {
    throw new Error("Only TypeScript source files inside src/ or server/ are allowed.");
  }

  const realPath = fs.realpathSync(resolvedPath);
  const realRoot = fs.realpathSync(sourceRoot);
  const relativeRealPath = path.relative(realRoot, realPath);
  if (
    relativeRealPath === "" ||
    relativeRealPath === ".." ||
    relativeRealPath.startsWith(`..${path.sep}`) ||
    path.isAbsolute(relativeRealPath)
  ) {
    throw new Error("The requested source file resolves outside the permitted directories.");
  }

  const stat = fs.statSync(realPath);
  if (!stat.isFile()) {
    throw new Error("The requested source path is not a file.");
  }
  if (stat.size > MAX_SOURCE_SIZE_BYTES) {
    throw new Error("The requested source file exceeds the 500 KB safety limit.");
  }
  return realPath;
}

export function readSystemSourceFile(relativePath: unknown): { path: string; code: string } {
  const resolvedPath = resolveSystemSourceFile(relativePath);
  return {
    path: path.relative(process.cwd(), resolvedPath).split(path.sep).join("/"),
    code: fs.readFileSync(resolvedPath, "utf8"),
  };
}

export function applyExactCodePatches(source: string, patches: ExactCodePatch[]): string {
  if (!Array.isArray(patches) || patches.length < 1 || patches.length > 5) {
    throw new Error("Provide between one and five exact code changes.");
  }

  let updatedSource = source;
  for (const patch of patches) {
    if (
      !patch ||
      typeof patch.find !== "string" ||
      !patch.find.trim() ||
      typeof patch.replace !== "string" ||
      patch.find.length > 20000 ||
      patch.replace.length > 20000
    ) {
      throw new Error("Each code change must include non-empty exact source text and a replacement under 20 KB.");
    }

    const firstIndex = updatedSource.indexOf(patch.find);
    if (firstIndex < 0 || updatedSource.indexOf(patch.find, firstIndex + patch.find.length) >= 0) {
      throw new Error("Each exact source match must occur once in the current file.");
    }
    updatedSource =
      updatedSource.slice(0, firstIndex) +
      patch.replace +
      updatedSource.slice(firstIndex + patch.find.length);
  }

  return updatedSource;
}
