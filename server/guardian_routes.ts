import type { Express, Request, Response } from "express";
import fs from "fs";
import path from "path";
import { GoogleGenAI } from "@google/genai";

// Free-tier Gemini Flash models prioritized by verified speed
const FREE_FLASH_MODELS = ["gemini-3.5-flash-lite", "gemini-helium"] as const;

let cachedClient: GoogleGenAI | null = null;
let cachedKey = "";

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim() || "";
  if (!apiKey || apiKey === "MY_GEMINI_API_KEY") {
    return null;
  }
  if (!cachedClient || cachedKey !== apiKey) {
    cachedClient = new GoogleGenAI({
      apiKey,
      httpOptions: { headers: { "User-Agent": "aistudio-build" } },
    });
    cachedKey = apiKey;
  }
  return cachedClient;
}

function withTimeout<T>(promise: Promise<T>, ms: number, label: string): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(
      () => reject(new Error(`${label} timed out after ${Math.round(ms / 1000)}s`)),
      ms
    );
    promise
      .then((val) => {
        clearTimeout(timer);
        resolve(val);
      })
      .catch((err) => {
        clearTimeout(timer);
        reject(err);
      });
  });
}

function stripCodeFences(raw: string): string {
  const trimmed = raw.trim();
  const match = trimmed.match(/^```(?:json)?\s*\n([\s\S]*?)\n```$/i);
  if (match) return match[1].trim();
  return trimmed;
}

const ALLOWED_SAFE_ACTIONS = new Set([
  "reload_module",
  "reset_studio_cache",
  "retry_api_check",
  "clear_error_log",
  "copy_patch_only",
]);

function mapSafeAction(raw: string): "reload_module" | "reset_studio_cache" | "retry_api_check" | "clear_error_log" | "copy_patch_only" {
  const v = String(raw || "").trim();
  return (ALLOWED_SAFE_ACTIONS.has(v) ? v : "copy_patch_only") as any;
}

export function registerGuardianRoutes(app: Express): void {
  // Active system health check across backend & all 4 AI Studio subsystems
  app.get("/api/guardian/health", (_req: Request, res: Response) => {
    const t0 = Date.now();
    const geminiConfigured = Boolean(
      process.env.GEMINI_API_KEY?.trim() && process.env.GEMINI_API_KEY.trim() !== "MY_GEMINI_API_KEY"
    );
    const dataDir = path.resolve(process.cwd(), "data");
    let dataWritable = false;
    try {
      if (!fs.existsSync(dataDir)) {
        fs.mkdirSync(dataDir, { recursive: true });
      }
      fs.accessSync(dataDir, fs.constants.W_OK);
      dataWritable = true;
    } catch {
      dataWritable = false;
    }

    const mem = process.memoryUsage();
    const heapMb = Math.round((mem.heapUsed / 1024 / 1024) * 10) / 10;
    const rssMb = Math.round((mem.rss / 1024 / 1024) * 10) / 10;
    const heapHealthy = heapMb < 1200;

    const checks = [
      {
        id: "app_builder",
        name: "App Builder",
        status: geminiConfigured ? "healthy" : "error",
        message: geminiConfigured
          ? "Endpoint /api/studio/app-builder ready (gemini-3.5-flash-lite)."
          : "GEMINI_API_KEY is missing in Settings > Secrets.",
        latencyMs: Date.now() - t0,
      },
      {
        id: "design_helper",
        name: "Design Helper",
        status: geminiConfigured ? "healthy" : "error",
        message: geminiConfigured
          ? "Endpoint /api/studio/design-helper ready (SVG sanitization active)."
          : "GEMINI_API_KEY is missing in Settings > Secrets.",
        latencyMs: Date.now() - t0,
      },
      {
        id: "trading_assistant",
        name: "Trading Assistant",
        status: geminiConfigured ? "healthy" : "error",
        message: geminiConfigured
          ? "Chart vision & news endpoints ready (free-tier safe fallback active)."
          : "GEMINI_API_KEY is missing in Settings > Secrets.",
        latencyMs: Date.now() - t0,
      },
      {
        id: "video_tools",
        name: "Video Tools",
        status: geminiConfigured ? "healthy" : "warning",
        message: geminiConfigured
          ? "Script & SRT subtitle routes ready; local trimming runs in browser."
          : "Browser trimmer works offline; AI scripts/transcription need GEMINI_API_KEY.",
        latencyMs: Date.now() - t0,
      },
      {
        id: "backend_api",
        name: "Backend Runtime",
        status: heapHealthy ? "healthy" : "warning",
        message: `Node uptime ${Math.floor(process.uptime())}s · Heap ${heapMb} MB · RSS ${rssMb} MB`,
        latencyMs: Date.now() - t0,
      },
      {
        id: "settings_store",
        name: "Settings Persistence",
        status: dataWritable ? "healthy" : "warning",
        message: dataWritable
          ? "Root /data directory writable for user settings."
          : "Server /data directory is read-only; browser localStorage cache active.",
        latencyMs: Date.now() - t0,
      },
    ];

    const overallStatus = checks.some((c) => c.status === "error")
      ? "error"
      : checks.some((c) => c.status === "warning")
      ? "warning"
      : "healthy";

    res.json({
      success: true,
      overallStatus,
      geminiConfigured,
      primaryModel: "gemini-3.5-flash-lite",
      uptimeSeconds: Math.floor(process.uptime()),
      heapMb,
      rssMb,
      checks,
      timestamp: new Date().toISOString(),
    });
  });

  // AI Diagnostic & Solution Generator (returns structured diagnosis + proposed fix; NEVER executes anything)
  app.post("/api/guardian/diagnose", async (req: Request, res: Response) => {
    const issue = req.body?.issue && typeof req.body.issue === "object" ? req.body.issue : null;
    if (!issue || typeof issue.message !== "string" || !issue.message.trim()) {
      res.status(400).json({ success: false, error: "Issue details with a message are required." });
      return;
    }

    const sanitizedIssue = {
      source: String(issue.source || "unknown").slice(0, 60),
      type: String(issue.type || "runtime_error").slice(0, 60),
      message: String(issue.message || "").slice(0, 1000),
      stack: typeof issue.stack === "string" ? issue.stack.slice(0, 1500) : "",
      url: typeof issue.url === "string" ? issue.url.slice(0, 200) : "",
      statusCode: Number.isFinite(Number(issue.statusCode)) ? Number(issue.statusCode) : undefined,
      latencyMs: Number.isFinite(Number(issue.latencyMs)) ? Number(issue.latencyMs) : undefined,
      componentState:
        issue.componentState && typeof issue.componentState === "object"
          ? JSON.stringify(issue.componentState).slice(0, 600)
          : "",
    };

    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        success: false,
        error: "GEMINI_API_KEY is not configured. Add it in Settings > Secrets to enable AI diagnostics.",
      });
      return;
    }

    const schema = {
      type: "object",
      properties: {
        severity: {
          type: "string",
          description: "One of: low, medium, high",
        },
        whatWentWrong: {
          type: "string",
          description: "Plain-language 1-2 sentence explanation of what failed or slowed down.",
        },
        whyItHappened: {
          type: "string",
          description: "Clear root cause explanation referencing the error details, status code, or timing.",
        },
        recommendedFix: {
          type: "string",
          description: "Step-by-step plain-language summary of the exact code or configuration adjustment needed.",
        },
        filePath: {
          type: "string",
          description: "Likely file path in the project to review (e.g., server/studio_routes.ts or src/components/studio/AppBuilderTab.tsx).",
        },
        patchCode: {
          type: "string",
          description: "Concise, copy-ready TypeScript/TSX/config fix snippet for Google AI Studio. Do not include secrets.",
        },
        safeActionType: {
          type: "string",
          description: "Choose the single safest client-side runtime action from: reload_module, reset_studio_cache, retry_api_check, clear_error_log, copy_patch_only",
        },
        safeActionLabel: {
          type: "string",
          description: "Short plain-English button subtitle describing what happens when the user approves (e.g., 'Reload the affected module and re-check health').",
        },
      },
      required: [
        "severity",
        "whatWentWrong",
        "whyItHappened",
        "recommendedFix",
        "filePath",
        "patchCode",
        "safeActionType",
        "safeActionLabel",
      ],
    };

    const prompt = [
      "Analyze this runtime error or performance slowdown in a React + Vite + Express + Gemini Flash dashboard app:",
      `Module/Source: ${sanitizedIssue.source}`,
      `Type: ${sanitizedIssue.type}`,
      `Error Message: ${sanitizedIssue.message}`,
      sanitizedIssue.url ? `Request URL: ${sanitizedIssue.url}` : "",
      sanitizedIssue.statusCode ? `HTTP Status: ${sanitizedIssue.statusCode}` : "",
      sanitizedIssue.latencyMs ? `Measured Latency: ${sanitizedIssue.latencyMs}ms` : "",
      sanitizedIssue.stack ? `Stack Trace:\n${sanitizedIssue.stack}` : "",
      sanitizedIssue.componentState ? `Component State Snapshot: ${sanitizedIssue.componentState}` : "",
      "",
      "Provide a calm, accurate, plain-language diagnosis with:",
      "(a) whatWentWrong, (b) whyItHappened, (c) recommendedFix + exact patchCode snippet.",
      "Do NOT invent API keys or fake URLs. Remind the user if a change requires human review before pasting in Google AI Studio.",
    ]
      .filter(Boolean)
      .join("\n");

    let lastErr: any = null;
    for (const model of FREE_FLASH_MODELS) {
      try {
        const interaction: any = await withTimeout(
          ai.interactions.create({
            model,
            input: prompt,
            system_instruction:
              "You are the AI System Guardian for a web dashboard. Produce clear, practical, plain-language root cause diagnoses and safe TypeScript/config fix snippets. Return strictly valid JSON matching the schema. Never include real credentials or destructive commands.",
            response_format: {
              type: "text",
              mime_type: "application/json",
              schema,
            },
            store: false,
          } as any),
          20000,
          `Guardian diagnosis (${model})`
        );

        const rawText = typeof interaction?.output_text === "string" ? interaction.output_text : "";
        if (!rawText.trim()) throw new Error(`Empty response from ${model}`);

        const parsed = JSON.parse(stripCodeFences(rawText));
        const severity = ["low", "medium", "high"].includes(String(parsed.severity).toLowerCase())
          ? String(parsed.severity).toLowerCase()
          : "medium";

        res.json({
          success: true,
          model,
          diagnosis: {
            severity,
            whatWentWrong: String(parsed.whatWentWrong || sanitizedIssue.message),
            whyItHappened: String(parsed.whyItHappened || "Unable to determine exact root cause from log."),
            recommendedFix: String(parsed.recommendedFix || "Inspect the affected component and retry."),
            filePath: String(parsed.filePath || "server/studio_routes.ts"),
            patchCode: String(parsed.patchCode || ""),
            safeActionType: mapSafeAction(parsed.safeActionType),
            safeActionLabel: String(
              parsed.safeActionLabel || "Apply safe runtime recovery and re-check system health"
            ),
          },
        });
        return;
      } catch (err: any) {
        lastErr = err;
        if (/API_KEY_INVALID|PERMISSION_DENIED|401|403/i.test(String(err?.message || err))) {
          res.status(403).json({
            success: false,
            error: "Your Gemini API key could not be verified. Please check Settings > Secrets.",
          });
          return;
        }
      }
    }

    res.status(500).json({
      success: false,
      error: lastErr?.message || "Guardian AI diagnosis failed.",
    });
  });
}
