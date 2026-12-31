// File: server/google_flow_routes.ts
// Isolated Express backend routes for Empire OS Google Flow Studio.
// Supports Hybrid Routing: Local Python google-flow bridge (http://127.0.0.1:8787)
// with automatic fallback to Empire OS cloud APIs (free-tier Gemini Helium prompt enhancer
// + Pollinations Flux visual proxy). Paid-only Veo/Nano Banana models are gated cleanly.

import type { Express, Request, Response } from "express";
import crypto from "node:crypto";
import { GoogleGenAI } from "@google/genai";
import {
  enhanceVisualPromptForFaceSafety,
  fetchPollinationsImageBuffer,
  generateGeminiImageBackup,
} from "../core/vision/gemini_video_media";
import type {
  FlowAspectRatio,
  FlowCameraMotion,
  FlowMood,
  FlowRoutingMode,
} from "../src/types/googleFlowBridge";

const DEFAULT_BRIDGE_URL = (
  process.env.GOOGLE_FLOW_BRIDGE_URL || "http://127.0.0.1:8787"
).replace(/\/+$/, "");

const LOCAL_PING_TIMEOUT_MS = 2000;
const LOCAL_GEN_TIMEOUT_MS = 120_000;

const ALLOWED_ASPECTS = new Set<FlowAspectRatio>(["16:9", "9:16", "1:1"]);
const ALLOWED_MOODS = new Set<FlowMood>([
  "Mass Action",
  "Sci-Fi",
  "Emotional",
  "Cinematic",
]);
const ALLOWED_CAMERAS = new Set<FlowCameraMotion>([
  "Tracking Shot",
  "Drone Aerial",
  "Slow Push-In",
  "Whip Pan",
  "Static Cinematic",
]);

function hasValidGeminiKey(): boolean {
  const key = process.env.GEMINI_API_KEY;
  return Boolean(key && key !== "MY_GEMINI_API_KEY" && key.trim().length > 10);
}

function getGeminiClient(): GoogleGenAI | null {
  if (!hasValidGeminiKey()) return null;
  return new GoogleGenAI({
    apiKey: process.env.GEMINI_API_KEY,
    httpOptions: {
      headers: {
        "User-Agent": "aistudio-build",
      },
    },
  });
}

function applyLocalBridgeCors(req: Request, res: Response): void {
  const origin = req.get("origin");
  if (
    origin &&
    /^https?:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/i.test(origin)
  ) {
    res.setHeader("Access-Control-Allow-Origin", origin);
    res.setHeader("Access-Control-Allow-Methods", "GET,POST,OPTIONS");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type,Authorization");
  }
}

function getImageDimensions(aspect: FlowAspectRatio): {
  width: number;
  height: number;
  openaiSize: string;
} {
  if (aspect === "9:16") return { width: 720, height: 1280, openaiSize: "1024x1792" };
  if (aspect === "1:1") return { width: 1024, height: 1024, openaiSize: "1024x1024" };
  return { width: 1280, height: 720, openaiSize: "1792x1024" };
}

function normalizeAspect(raw: unknown): FlowAspectRatio {
  return typeof raw === "string" && ALLOWED_ASPECTS.has(raw as FlowAspectRatio)
    ? (raw as FlowAspectRatio)
    : "9:16";
}

function normalizeCamera(raw: unknown): FlowCameraMotion {
  return typeof raw === "string" && ALLOWED_CAMERAS.has(raw as FlowCameraMotion)
    ? (raw as FlowCameraMotion)
    : "Tracking Shot";
}

function normalizeMood(raw: unknown): FlowMood {
  return typeof raw === "string" && ALLOWED_MOODS.has(raw as FlowMood)
    ? (raw as FlowMood)
    : "Cinematic";
}

function normalizeRouting(raw: unknown): FlowRoutingMode {
  if (raw === "local_bridge" || raw === "cloud_api") return raw;
  return "auto_hybrid";
}

async function pingLocalFlowBridge(bridgeUrl = DEFAULT_BRIDGE_URL): Promise<{
  active: boolean;
  latencyMs: number | null;
  error?: string;
}> {
  const start = Date.now();
  const candidates = [`${bridgeUrl}/v1/models`, `${bridgeUrl}/health`, `${bridgeUrl}/`];

  for (const url of candidates) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), LOCAL_PING_TIMEOUT_MS);
    try {
      const resp = await fetch(url, {
        method: "GET",
        signal: controller.signal,
        headers: { Accept: "application/json,text/plain,*/*" },
      });
      clearTimeout(timer);
      if (resp.status >= 200 && resp.status < 500) {
        return { active: true, latencyMs: Date.now() - start };
      }
    } catch {
      clearTimeout(timer);
    }
  }

  return {
    active: false,
    latencyMs: null,
    error: `Local Flow Bridge unreachable at ${bridgeUrl} (2s timeout).`,
  };
}

function extractMediaUrlFromText(text: string): string | null {
  if (!text) return null;
  const dataMatch = text.match(/data:(video|image)\/[a-zA-Z0-9.+-]+;base64,[A-Za-z0-9+/=]+/);
  if (dataMatch) return dataMatch[0];

  const mdMatch = text.match(/\((https?:\/\/[^\s)]+)\)/);
  if (mdMatch) return mdMatch[1];

  const urlMatch = text.match(/https?:\/\/[^\s"'<>]+\.(mp4|webm|mov|png|jpg|jpeg|webp)(\?[^\s"'<>]*)?/i);
  if (urlMatch) return urlMatch[0];

  const anyUrl = text.match(/https?:\/\/[^\s"'<>]+/);
  if (anyUrl) return anyUrl[0];

  return null;
}

function buildQuickMalayalamSubtitle(prompt: string, mood: FlowMood): string {
  const hasMalayalam = /[\u0D00-\u0D7F]/.test(prompt);
  if (hasMalayalam) {
    return prompt.trim().slice(0, 120);
  }
  switch (mood) {
    case "Mass Action":
      return "കാറ്റ് മാറി വീശുന്നു... ഈ നിമിഷം ചരിത്രമാണ്!";
    case "Sci-Fi":
      return "ഭാവിയിലേക്കുള്ള പുതിയ വാതിൽ തുറക്കുന്നു.";
    case "Emotional":
      return "ചില നിമിഷങ്ങൾ മനസ്സിൽ എന്നെന്നും ജീവിക്കും.";
    default:
      return "ഓരോ ഫ്രെയിമും ഒരു പുതിയ കഥ പറയുന്നു.";
  }
}

function buildDeterministicEnhance(
  prompt: string,
  cameraMotion: FlowCameraMotion,
  aspectRatio: FlowAspectRatio
): {
  enhancedVisualPrompt: string;
  suggestedMalayalamSubtitle: string;
  suggestedMood: FlowMood;
} {
  const lower = prompt.toLowerCase();
  const suggestedMood: FlowMood = /fight|action|hero|fire|sword|thunder|mass|rain|chase/.test(lower)
    ? "Mass Action"
    : /cyber|neon|robot|drone|future|sci-?fi|space|laser|holo/.test(lower)
    ? "Sci-Fi"
    : /love|tear|mother|home|memory|sad|sunset|heart|emotion/.test(lower)
    ? "Emotional"
    : "Cinematic";

  const aspectNote =
    aspectRatio === "9:16"
      ? "vertical 9:16 cinema composition"
      : aspectRatio === "1:1"
      ? "balanced square editorial framing"
      : "wide anamorphic 2.39:1 cinema frame";

  const enhanced = enhanceVisualPromptForFaceSafety(
    `${prompt.trim()}, ${cameraMotion} camera choreography, ${aspectNote}, volumetric golden and cyan rim lighting, crisp depth of field, photorealistic film grain, ultra detailed textures, 4k cinematography`
  );

  return {
    enhancedVisualPrompt: enhanced,
    suggestedMalayalamSubtitle: buildQuickMalayalamSubtitle(prompt, suggestedMood),
    suggestedMood,
  };
}

function extractJsonObject(raw: string): Record<string, any> | null {
  const cleaned = raw.replace(/```json\s*/gi, "").replace(/```\s*/g, "").trim();
  const s = cleaned.indexOf("{");
  const e = cleaned.lastIndexOf("}");
  if (s === -1 || e <= s) return null;
  try {
    const obj = JSON.parse(cleaned.slice(s, e + 1));
    return obj && typeof obj === "object" ? obj : null;
  } catch {
    return null;
  }
}

function buildSvgFallbackDataUrl(
  prompt: string,
  aspect: FlowAspectRatio,
  camera: FlowCameraMotion
): string {
  const { width, height } = getImageDimensions(aspect);
  const safeText = prompt.replace(/[<>&"']/g, "").slice(0, 62);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
    <defs>
      <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#020617"/>
        <stop offset="50%" stop-color="#082f49"/>
        <stop offset="100%" stop-color="#0f172a"/>
      </linearGradient>
      <radialGradient id="glow" cx="50%" cy="42%" r="45%">
        <stop offset="0%" stop-color="#00f0ff" stop-opacity="0.32"/>
        <stop offset="100%" stop-color="#00f0ff" stop-opacity="0"/>
      </radialGradient>
    </defs>
    <rect width="100%" height="100%" fill="url(#bg)"/>
    <rect width="100%" height="100%" fill="url(#glow)"/>
    <rect x="44" y="44" width="${width - 88}" height="${height - 88}" rx="20" fill="none" stroke="#00f0ff" stroke-opacity="0.28" stroke-width="2"/>
    <text x="${width / 2}" y="${height / 2 - 20}" fill="#67e8f9" font-family="monospace" font-size="22" text-anchor="middle" letter-spacing="4">GOOGLE FLOW FRAME</text>
    <text x="${width / 2}" y="${height / 2 + 22}" fill="#e2e8f0" font-family="sans-serif" font-size="18" text-anchor="middle">${safeText}</text>
    <text x="${width / 2}" y="${height / 2 + 56}" fill="#94a3b8" font-family="monospace" font-size="14" text-anchor="middle">${camera.toUpperCase()} • ${aspect}</text>
  </svg>`;
  return `data:image/svg+xml;base64,${Buffer.from(svg, "utf-8").toString("base64")}`;
}

export function registerGoogleFlowRoutes(app: Express): void {
  // Handle preflight cleanly for local bridge tools
  app.options("/api/flow/*", (req, res) => {
    applyLocalBridgeCors(req, res);
    res.sendStatus(204);
  });

  // 1. Live Hybrid Engine & Bridge Health Status
  app.get("/api/flow/status", async (req: Request, res: Response) => {
    applyLocalBridgeCors(req, res);
    const bridgePing = await pingLocalFlowBridge(DEFAULT_BRIDGE_URL);
    const cloudApiConfigured = hasValidGeminiKey();
    const activeEngine = bridgePing.active ? "LOCAL_BRIDGE" : "CLOUD_API";

    res.json({
      ok: true,
      healthToken: "FLOW_ENGINE: ONLINE",
      localBridgeUrl: DEFAULT_BRIDGE_URL,
      localBridgeActive: bridgePing.active,
      localBridgeLatencyMs: bridgePing.latencyMs,
      localBridgeError: bridgePing.active ? undefined : bridgePing.error,
      cloudApiConfigured,
      paidMediaKeyEnabled: false,
      activeEngine,
      badgeLabel: bridgePing.active
        ? "LOCAL BRIDGE: ACTIVE (Free Credits)"
        : "CLOUD API: ACTIVE",
      supportedModels: {
        promptEnhancer: "gemini-helium",
        videoCloud: "gemini-omni-1.2-flash (Paid Key Required)",
        imageCloud: "gemini-3.1-flash-lite-image / gemini-nano-banana-3 (Paid Key Required)",
        imageFreeFallback: "Pollinations Flux (Free)",
      },
    });
  });

  // 2. AI Prompt Enhancer (uses free-tier official @google/genai gemini-helium via Interactions API)
  app.post("/api/flow/enhance-prompt", async (req: Request, res: Response) => {
    applyLocalBridgeCors(req, res);
    const rawPrompt =
      typeof req.body?.prompt === "string" ? req.body.prompt.trim().slice(0, 600) : "";
    const cameraMotion = normalizeCamera(req.body?.cameraMotion);
    const aspectRatio = normalizeAspect(req.body?.aspectRatio);

    if (!rawPrompt) {
      res.status(400).json({ success: false, error: "Please provide a prompt to enhance." });
      return;
    }

    const fallback = buildDeterministicEnhance(rawPrompt, cameraMotion, aspectRatio);
    const ai = getGeminiClient();
    if (!ai) {
      res.json({
        success: true,
        originalPrompt: rawPrompt,
        enhancedVisualPrompt: fallback.enhancedVisualPrompt,
        suggestedMalayalamSubtitle: fallback.suggestedMalayalamSubtitle,
        suggestedMood: fallback.suggestedMood,
        cameraMotion,
        provider: "empire_local_enhancer",
        model: "deterministic",
      });
      return;
    }

    try {
      const interaction = await ai.interactions.create({
        model: "gemini-helium",
        system_instruction:
          "You are a cinematic director for Google Flow (Veo & Imagen). Convert the user's idea (English, Malayalam, or Manglish) into ONE raw JSON object with NO markdown fences. Never use crowd/group/multiple-people words; keep either a single solo subject in sharp focus or pure dramatic scenery. Include camera motion, lighting, lens, mood, and atmosphere.",
        input: `Idea: "${rawPrompt}"\nCamera Motion: "${cameraMotion}"\nAspect Ratio: "${aspectRatio}"\nReturn JSON:\n{"enhancedVisualPrompt":"rich cinematic English prompt","suggestedMalayalamSubtitle":"short punchy Malayalam subtitle line","suggestedMood":"Mass Action"|"Sci-Fi"|"Emotional"|"Cinematic"}`,
        generation_config: { thinking_level: "minimal" },
        response_format: {
          type: "text",
          mime_type: "application/json",
          schema: {
            type: "object",
            properties: {
              enhancedVisualPrompt: { type: "string" },
              suggestedMalayalamSubtitle: { type: "string" },
              suggestedMood: {
                type: "string",
                enum: ["Mass Action", "Sci-Fi", "Emotional", "Cinematic"],
              },
            },
            required: [
              "enhancedVisualPrompt",
              "suggestedMalayalamSubtitle",
              "suggestedMood",
            ],
          },
        },
        store: false,
      });

      const parsed = extractJsonObject(interaction.output_text || "");
      const mood = normalizeMood(parsed?.suggestedMood ?? fallback.suggestedMood);
      const enhancedRaw =
        typeof parsed?.enhancedVisualPrompt === "string" &&
        parsed.enhancedVisualPrompt.trim().length > 10
          ? parsed.enhancedVisualPrompt.trim()
          : fallback.enhancedVisualPrompt;

      res.json({
        success: true,
        originalPrompt: rawPrompt,
        enhancedVisualPrompt: enhanceVisualPromptForFaceSafety(enhancedRaw),
        suggestedMalayalamSubtitle:
          typeof parsed?.suggestedMalayalamSubtitle === "string" &&
          parsed.suggestedMalayalamSubtitle.trim()
            ? parsed.suggestedMalayalamSubtitle.trim()
            : fallback.suggestedMalayalamSubtitle,
        suggestedMood: mood,
        cameraMotion,
        provider: "gemini_api",
        model: "gemini-helium",
      });
    } catch (err: any) {
      res.json({
        success: true,
        originalPrompt: rawPrompt,
        enhancedVisualPrompt: fallback.enhancedVisualPrompt,
        suggestedMalayalamSubtitle: fallback.suggestedMalayalamSubtitle,
        suggestedMood: fallback.suggestedMood,
        cameraMotion,
        provider: "empire_local_enhancer",
        model: "deterministic",
        note: err?.message ? `Enhancer fallback: ${err.message}` : undefined,
      });
    }
  });

  // 3. Flow Frames (Image Generation — Hybrid Local Bridge -> Free Cloud Pollinations Proxy)
  app.post("/api/flow/generate-frame", async (req: Request, res: Response) => {
    applyLocalBridgeCors(req, res);
    const originalPrompt =
      typeof req.body?.prompt === "string" ? req.body.prompt.trim().slice(0, 700) : "";
    const enhancedInput =
      typeof req.body?.enhancedPrompt === "string" && req.body.enhancedPrompt.trim()
        ? req.body.enhancedPrompt.trim().slice(0, 1200)
        : "";
    const aspectRatio = normalizeAspect(req.body?.aspectRatio);
    const cameraMotion = normalizeCamera(req.body?.cameraMotion);
    const routingMode = normalizeRouting(req.body?.routingMode);
    const suggestedMood = normalizeMood(req.body?.suggestedMood);
    const suggestedMalayalamSubtitle =
      typeof req.body?.suggestedMalayalamSubtitle === "string" &&
      req.body.suggestedMalayalamSubtitle.trim()
        ? req.body.suggestedMalayalamSubtitle.trim()
        : buildQuickMalayalamSubtitle(originalPrompt, suggestedMood);

    if (!originalPrompt && !enhancedInput) {
      res.status(400).json({ success: false, error: "Please enter a visual prompt." });
      return;
    }

    const safePrompt = enhanceVisualPromptForFaceSafety(
      enhancedInput || `${originalPrompt}, ${cameraMotion} composition, cinematic lighting, 4k photorealistic`
    );
    const dims = getImageDimensions(aspectRatio);

    // Attempt Local Python google-flow Bridge first in auto_hybrid or local_bridge mode
    if (routingMode !== "cloud_api") {
      const ping = await pingLocalFlowBridge(DEFAULT_BRIDGE_URL);
      if (ping.active) {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), LOCAL_GEN_TIMEOUT_MS);
        try {
          const bridgeResp = await fetch(`${DEFAULT_BRIDGE_URL}/v1/images/generations`, {
            method: "POST",
            signal: controller.signal,
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              model: "imagen-flow",
              prompt: safePrompt,
              n: 1,
              size: dims.openaiSize,
              response_format: "b64_json",
            }),
          });
          clearTimeout(timer);

          if (bridgeResp.ok) {
            const data = (await bridgeResp.json()) as any;
            const item = Array.isArray(data?.data) ? data.data[0] : null;
            const mediaUrl = item?.b64_json
              ? `data:image/png;base64,${item.b64_json}`
              : typeof item?.url === "string"
              ? item.url
              : null;

            if (mediaUrl) {
              res.json({
                success: true,
                asset: {
                  id: crypto.randomUUID(),
                  type: "image",
                  mediaUrl,
                  aspectRatio,
                  durationSeconds: 5,
                  originalPrompt: originalPrompt || safePrompt,
                  enhancedVisualPrompt: safePrompt,
                  cameraMotion,
                  suggestedMalayalamSubtitle,
                  suggestedMood,
                  engineUsed: "LOCAL_BRIDGE",
                  badgeLabel: "LOCAL BRIDGE: ACTIVE (Free Credits)",
                  providerLabel: "Local Python google-flow Bridge",
                  modelUsed: "imagen-flow (local)",
                  createdAt: new Date().toISOString(),
                },
              });
              return;
            }
          }

          if (routingMode === "local_bridge") {
            res.status(502).json({
              success: false,
              engineUsed: "LOCAL_BRIDGE",
              error: `Local Flow Bridge returned HTTP ${bridgeResp.status} for image generation.`,
            });
            return;
          }
        } catch (err: any) {
          clearTimeout(timer);
          if (routingMode === "local_bridge") {
            res.status(503).json({
              success: false,
              engineUsed: "LOCAL_BRIDGE",
              error: `Local Flow Bridge failed: ${err?.message || "Connection error"}`,
            });
            return;
          }
        }
      } else if (routingMode === "local_bridge") {
        res.status(503).json({
          success: false,
          engineUsed: "LOCAL_BRIDGE",
          error: ping.error || `Local Flow Bridge offline at ${DEFAULT_BRIDGE_URL}.`,
        });
        return;
      }
    }

    const backupOnly = Boolean(req.body?.backupOnly);
    const seed = Math.floor(Math.random() * 90_000_000) + (Date.now() % 100_000);
    const pollinationsUrl = `https://image.pollinations.ai/prompt/${encodeURIComponent(
      safePrompt
    )}?width=${dims.width}&height=${dims.height}&seed=${seed}&nologo=true&model=flux`;

    const fallbackSvgDataUrl = buildSvgFallbackDataUrl(
      originalPrompt || safePrompt,
      aspectRatio,
      cameraMotion
    );

    const fetched = backupOnly ? null : await fetchPollinationsImageBuffer(pollinationsUrl);
    if (fetched) {
      const mediaUrl = `data:${fetched.mimeType};base64,${fetched.buffer.toString("base64")}`;
      res.json({
        success: true,
        asset: {
          id: crypto.randomUUID(),
          type: "image",
          mediaUrl,
          fallbackSvgDataUrl,
          aspectRatio,
          durationSeconds: 5,
          originalPrompt: originalPrompt || safePrompt,
          enhancedVisualPrompt: safePrompt,
          cameraMotion,
          suggestedMalayalamSubtitle,
          suggestedMood,
          engineUsed: "CLOUD_API",
          badgeLabel: "CLOUD API: ACTIVE",
          providerLabel: "Pollinations Flux (Verified HD)",
          modelUsed: "flux",
          createdAt: new Date().toISOString(),
        },
      });
      return;
    }

    // First Backup: Server-side Gemini image generator (gemini-3.1-flash-lite-image)
    const geminiBackup = await generateGeminiImageBackup(safePrompt, aspectRatio);
    if (geminiBackup) {
      res.json({
        success: true,
        asset: {
          id: crypto.randomUUID(),
          type: "image",
          mediaUrl: geminiBackup.dataUrl,
          fallbackSvgDataUrl,
          aspectRatio,
          durationSeconds: 5,
          originalPrompt: originalPrompt || safePrompt,
          enhancedVisualPrompt: safePrompt,
          cameraMotion,
          suggestedMalayalamSubtitle,
          suggestedMood,
          engineUsed: "CLOUD_API",
          badgeLabel: "CLOUD API: ACTIVE (Gemini Image Backup)",
          providerLabel: `Gemini Image Backup (${geminiBackup.model})`,
          modelUsed: geminiBackup.model,
          createdAt: new Date().toISOString(),
        },
      });
      return;
    }

    // Never pass back an unverified Pollinations URL (prevents 429/bee placeholder).
    // Signal client to invoke the 3D-shaded cinematic scene canvas backup generator.
    res.json({
      success: true,
      asset: {
        id: crypto.randomUUID(),
        type: "image",
        mediaUrl: "",
        requiresBackupCanvas: true,
        fallbackSvgDataUrl,
        aspectRatio,
        durationSeconds: 5,
        originalPrompt: originalPrompt || safePrompt,
        enhancedVisualPrompt: safePrompt,
        cameraMotion,
        suggestedMalayalamSubtitle,
        suggestedMood,
        engineUsed: "CLOUD_API",
        badgeLabel: "CINEMATIC SCENE ENGINE (BACKUP)",
        providerLabel: "Smart 3D Cinematic Scene Engine",
        modelUsed: "cinematic-canvas-3d",
        createdAt: new Date().toISOString(),
      },
    });
  });

  // 4. Flow Video (Veo / Omni Flash — Hybrid Local Bridge -> Honest Paid Key Gate)
  app.post("/api/flow/generate-video", async (req: Request, res: Response) => {
    applyLocalBridgeCors(req, res);
    const originalPrompt =
      typeof req.body?.prompt === "string" ? req.body.prompt.trim().slice(0, 700) : "";
    const enhancedInput =
      typeof req.body?.enhancedPrompt === "string" && req.body.enhancedPrompt.trim()
        ? req.body.enhancedPrompt.trim().slice(0, 1200)
        : "";
    const aspectRatio = normalizeAspect(req.body?.aspectRatio);
    const cameraMotion = normalizeCamera(req.body?.cameraMotion);
    const routingMode = normalizeRouting(req.body?.routingMode);
    const suggestedMood = normalizeMood(req.body?.suggestedMood);
    const durationSeconds = Math.max(3, Math.min(15, Number(req.body?.durationSeconds) || 6));
    const referenceImageDataUrl =
      typeof req.body?.referenceImageDataUrl === "string"
        ? req.body.referenceImageDataUrl
        : undefined;
    const suggestedMalayalamSubtitle =
      typeof req.body?.suggestedMalayalamSubtitle === "string" &&
      req.body.suggestedMalayalamSubtitle.trim()
        ? req.body.suggestedMalayalamSubtitle.trim()
        : buildQuickMalayalamSubtitle(originalPrompt, suggestedMood);

    if (!originalPrompt && !enhancedInput) {
      res.status(400).json({ success: false, error: "Please enter a video prompt." });
      return;
    }

    const safePrompt = enhanceVisualPromptForFaceSafety(
      enhancedInput || `${originalPrompt}, ${cameraMotion}, cinematic lighting, smooth camera movement`
    );

    // Try Local Python google-flow Bridge first in auto_hybrid or local_bridge mode
    if (routingMode !== "cloud_api") {
      const ping = await pingLocalFlowBridge(DEFAULT_BRIDGE_URL);
      if (ping.active) {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), LOCAL_GEN_TIMEOUT_MS);
        try {
          const userContent = referenceImageDataUrl
            ? [
                { type: "text", text: `${safePrompt} | aspect_ratio=${aspectRatio} | camera=${cameraMotion} | duration=${durationSeconds}s` },
                { type: "image_url", image_url: { url: referenceImageDataUrl } },
              ]
            : `${safePrompt} | aspect_ratio=${aspectRatio} | camera=${cameraMotion} | duration=${durationSeconds}s`;

          const bridgeResp = await fetch(`${DEFAULT_BRIDGE_URL}/v1/chat/completions`, {
            method: "POST",
            signal: controller.signal,
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              model: "veo-flow",
              messages: [
                {
                  role: "system",
                  content:
                    "Generate a Veo video using the local Google Flow session and return the direct video URL or base64 data URI.",
                },
                { role: "user", content: userContent },
              ],
              aspect_ratio: aspectRatio,
              duration_seconds: durationSeconds,
            }),
          });
          clearTimeout(timer);

          if (bridgeResp.ok) {
            const data = (await bridgeResp.json()) as any;
            const contentText =
              data?.choices?.[0]?.message?.content ||
              data?.video_url ||
              data?.url ||
              "";
            const mediaUrl =
              (typeof data?.video_url === "string" && data.video_url) ||
              (typeof data?.url === "string" && data.url) ||
              extractMediaUrlFromText(String(contentText));

            if (mediaUrl) {
              res.json({
                success: true,
                asset: {
                  id: crypto.randomUUID(),
                  type: "video",
                  mediaUrl,
                  aspectRatio,
                  durationSeconds,
                  originalPrompt: originalPrompt || safePrompt,
                  enhancedVisualPrompt: safePrompt,
                  cameraMotion,
                  suggestedMalayalamSubtitle,
                  suggestedMood,
                  engineUsed: "LOCAL_BRIDGE",
                  badgeLabel: "LOCAL BRIDGE: ACTIVE (Free Credits)",
                  providerLabel: "Local Python google-flow Bridge",
                  modelUsed: "veo-flow (local)",
                  createdAt: new Date().toISOString(),
                },
              });
              return;
            }
          }

          if (routingMode === "local_bridge") {
            res.status(502).json({
              success: false,
              engineUsed: "LOCAL_BRIDGE",
              error: `Local Flow Bridge returned HTTP ${bridgeResp.status} or no video URL in response.`,
            });
            return;
          }
        } catch (err: any) {
          clearTimeout(timer);
          if (routingMode === "local_bridge") {
            res.status(503).json({
              success: false,
              engineUsed: "LOCAL_BRIDGE",
              error: `Local Flow Bridge request failed: ${err?.message || "Connection error"}`,
            });
            return;
          }
        }
      } else if (routingMode === "local_bridge") {
        res.status(503).json({
          success: false,
          engineUsed: "LOCAL_BRIDGE",
          error: ping.error || `Local Flow Bridge offline at ${DEFAULT_BRIDGE_URL}.`,
        });
        return;
      }
    }

    // Paid Gemini API key was declined; never invoke paid-only gemini-omni-1.2-flash or fake a Veo render.
    res.status(402).json({
      success: false,
      requiresPaidKey: true,
      engineUsed: "CLOUD_API",
      badgeLabel: "CLOUD API: ACTIVE",
      error:
        "Cloud Veo / Omni Flash video (gemini-omni-1.2-flash) requires a paid Gemini API key in Settings > Secrets, or start the local Python google-flow bridge at http://127.0.0.1:8787. You can also generate a free Motion Video Clip right here using a Flow Frame + Camera Motion Preview.",
    });
  });
}
