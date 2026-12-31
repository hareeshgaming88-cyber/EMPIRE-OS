// File: server/jarvis_agent_routes.ts
// Dynamic Agentic Brain Planner endpoint for Jarvis Core (`POST /api/jarvis/plan-and-execute`).
// Uses free-tier @google/genai (`gemini-helium` via Interactions API) with live OS context,
// conversation memory, and the 8-tool Empire OS registry to emit a validated 1-to-5 step
// JSON execution plan for any arbitrary English, Malayalam, or Manglish request.

import type { Express, Request, Response } from "express";
import { GoogleGenAI } from "@google/genai";

export interface PlannedAgentStep {
  id: string;
  tool: string;
  label: string;
  reason: string;
  args: Record<string, any>;
  targetTab: string;
}

const VALID_TOOLS: Record<string, { label: string; targetTab: string }> = {
  tool_generate_3d_assembly: {
    label: "3D CGI Assembly Studio",
    targetTab: "cgi_assembly_studio",
  },
  tool_render_google_flow: {
    label: "Google Flow Studio",
    targetTab: "google_flow",
  },
  tool_create_malayalam_video: {
    label: "Malayalam Video Studio",
    targetTab: "video_studio",
  },
  tool_research_meesho_product: {
    label: "Meesho Affiliate Studio",
    targetTab: "meesho_studio",
  },
  tool_design_3d_home: {
    label: "2D-to-3D Home Studio",
    targetTab: "arch_studio_3d",
  },
  tool_analyze_market: {
    label: "Share Market Co-pilot",
    targetTab: "trading_assistant",
  },
  tool_build_app_or_game: {
    label: "App Builder / Game Engine",
    targetTab: "app_builder",
  },
  tool_check_system_health: {
    label: "System Health Guardian",
    targetTab: "diagnostics",
  },
};

function getGeminiClient(): GoogleGenAI | null {
  const key = process.env.GEMINI_API_KEY;
  if (!key || key === "MY_GEMINI_API_KEY" || key.trim().length < 10) {
    return null;
  }
  return new GoogleGenAI({
    apiKey: key,
    httpOptions: {
      headers: {
        "User-Agent": "aistudio-build",
      },
    },
  });
}

function extractJsonObject(raw: string): Record<string, any> | null {
  const cleaned = (raw || "")
    .replace(/```json\s*/gi, "")
    .replace(/```\s*/g, "")
    .trim();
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

function detectLanguage(text: string): "malayalam" | "manglish" | "english" {
  if (/[\u0D00-\u0D7F]/.test(text)) return "malayalam";
  if (/\b(cheyy|undakku|koode|enthanu|athe|aa|ee|oru|videoyum|reel|nalla|van|machane|adipoli)\b/i.test(text)) {
    return "manglish";
  }
  return "english";
}

function sanitizeSteps(rawSteps: any): PlannedAgentStep[] {
  if (!Array.isArray(rawSteps)) return [];
  const valid: PlannedAgentStep[] = [];
  for (let i = 0; i < rawSteps.length && valid.length < 5; i += 1) {
    const item = rawSteps[i];
    const toolName = String(item?.tool || "").trim();
    const meta = VALID_TOOLS[toolName];
    if (!meta) continue;
    const args = item?.args && typeof item.args === "object" ? item.args : {};
    const targetTab =
      toolName === "tool_build_app_or_game" &&
      String(args.type || "").toLowerCase() === "game"
        ? "game_engine"
        : meta.targetTab;
    valid.push({
      id: `step-${valid.length + 1}-${toolName.replace("tool_", "")}`,
      tool: toolName,
      label: typeof item?.label === "string" && item.label.trim() ? item.label.trim().slice(0, 60) : meta.label,
      reason: typeof item?.reason === "string" && item.reason.trim() ? item.reason.trim().slice(0, 180) : `Execute ${meta.label}`,
      args,
      targetTab,
    });
  }
  return valid;
}

/**
 * Intelligent deterministic fallback planner so Jarvis Dynamic Brain NEVER stalls
 * even if Gemini API is offline, rate-limited, or missing a key.
 */
function buildSemanticFallbackPlan(
  prompt: string,
  osContext: Record<string, any>
): { planTitle: string; reasoning: string; steps: PlannedAgentStep[] } {
  const lower = prompt.toLowerCase();
  const wantsPortrait = !/\b(16:9|landscape|wide|youtube)\b/i.test(prompt);
  const aspectRatio = wantsPortrait ? "9:16" : "16:9";
  const recent = osContext?.recentAssets || {};
  const steps: PlannedAgentStep[] = [];

  const mentionsThat = /\b(that|same|this|previous|above|aa|ee|athe)\b/i.test(prompt);
  const wantsMeesho = /meesho|affiliate|dropship|product|gadget|മീഷോ|പ്രൊഡക്ട്/i.test(lower);
  const wants3dCgi = /3d\s*cgi|assembly|futuristic\s*bus|cyber\s*bus|ksrtc|sports\s*car|cargo\s*truck|3d\s*bus|3ഡി|ബസ്/i.test(lower);
  const wantsFlow = /google\s*flow|flow\s*studio|keyframe|flux|poster|image|render/i.test(lower);
  const wantsVideo = /video|reel|shorts?|cinema|action|story|malayalam\s*narration|voiceover|വീഡിയോ|റീൽ/i.test(lower);
  const wantsHome = /home|house|villa|floor\s*plan|interior|exterior|elevation|architecture|വീട്|വില്ല/i.test(lower);
  const wantsMarket = /stock|share|market|nifty|sensex|crypto|btc|tatamotors|reliance|infosys|tcs|ticker|price|chart|ഓഹരി/i.test(lower);
  const wantsGame = /\b(game|arcade|shooter|runner|platformer|puzzle)\b/i.test(lower);
  const wantsApp = /\b(app|website|landing\s*page|calculator|dashboard|tracker|tool|html)\b/i.test(lower);
  const wantsHealth = /health|diagnostic|audit|repair|sweep|status|check\s*system|fix\s*error/i.test(lower);

  if (wantsMeesho && !(mentionsThat && recent.meeshoProduct && wantsVideo)) {
    steps.push({
      id: `step-${steps.length + 1}-meesho`,
      tool: "tool_research_meesho_product",
      label: "Research Winning Meesho Product",
      reason: "Find a high-demand product matching the user's goal before any downstream content steps.",
      args: { category: prompt, goal: wantsVideo ? "viral_reel" : "high_margin" },
      targetTab: "meesho_studio",
    });
  }

  if (wants3dCgi) {
    steps.push({
      id: `step-${steps.length + 1}-cgi`,
      tool: "tool_generate_3d_assembly",
      label: "Generate 3D CGI Assembly Blueprint",
      reason: "Build physically grounded 3D assembly camera, lighting, and material specs.",
      args: { subject: prompt, aspectRatio, style: "photorealistic_industrial" },
      targetTab: "cgi_assembly_studio",
    });
  }

  if (wantsHome) {
    steps.push({
      id: `step-${steps.length + 1}-home`,
      tool: "tool_design_3d_home",
      label: "Design 3D Kerala Home Exterior",
      reason: "Generate architectural tropical/modern elevation visual matching the prompt.",
      args: {
        style: /modern|minimal/i.test(lower) ? "Modern Tropical" : "Kerala Contemporary",
        prompt,
      },
      targetTab: "arch_studio_3d",
    });
  }

  if (wantsMarket) {
    const symMatch = prompt.toUpperCase().match(/\b([A-Z]{2,10}(?:\.NS)?)\b/);
    const stopWords = new Set(["THE", "AND", "FOR", "CHECK", "SHOW", "MAKE", "APP", "BUILD", "WITH", "STOCK", "SHARE", "PRICE", "MARKET", "ABOUT", "WHAT", "HOW"]);
    const symbol =
      symMatch && !stopWords.has(symMatch[1])
        ? symMatch[1]
        : /tata/i.test(lower)
        ? "TATAMOTORS.NS"
        : /reliance/i.test(lower)
        ? "RELIANCE.NS"
        : /nifty/i.test(lower)
        ? "^NSEI"
        : /btc|bitcoin/i.test(lower)
        ? "BTC-USD"
        : "RELIANCE.NS";
    steps.push({
      id: `step-${steps.length + 1}-market`,
      tool: "tool_analyze_market",
      label: `Analyze Market (${symbol})`,
      reason: "Fetch live market quote, trend signals, and AI trading notes.",
      args: { symbol, query: prompt },
      targetTab: "trading_assistant",
    });
  }

  if (wantsFlow && !wantsVideo && !wants3dCgi) {
    steps.push({
      id: `step-${steps.length + 1}-flow`,
      tool: "tool_render_google_flow",
      label: "Render Google Flow Keyframe",
      reason: "Generate a cinematic photorealistic frame via Google Flow hybrid engine.",
      args: {
        prompt,
        mode: "frame",
        aspectRatio,
        cameraMotion: "Tracking Shot",
      },
      targetTab: "google_flow",
    });
  }

  if (wantsVideo) {
    const inheritedProduct = mentionsThat && recent.meeshoProduct?.name ? recent.meeshoProduct.name : "";
    const topic = inheritedProduct ? `${inheritedProduct} — ${prompt}` : prompt;
    const preset = wants3dCgi
      ? "scifi_kerala"
      : /action|mass|rain|fire|hero/i.test(lower)
      ? "mass_pan_indian"
      : wantsMeesho
      ? "mollywood_realism"
      : "monsoon_drama";
    if (wants3dCgi && steps.length < 4) {
      steps.push({
        id: `step-${steps.length + 1}-flow`,
        tool: "tool_render_google_flow",
        label: "Pre-Render Google Flow Keyframe",
        reason: "Synthesize a high-resolution photorealistic anchor frame from the 3D blueprint.",
        args: {
          prompt,
          mode: "frame",
          aspectRatio,
          cameraMotion: "Tracking Shot",
        },
        targetTab: "google_flow",
      });
    }
    steps.push({
      id: `step-${steps.length + 1}-video`,
      tool: "tool_create_malayalam_video",
      label: "Render 4-Frame HD Malayalam Video",
      reason: inheritedProduct
        ? `Chain previous Meesho product (${inheritedProduct}) into a 4-frame HD video with 4-layer audio.`
        : "Generate 4 sequential photorealistic HD frames, Malayalam subtitles, and 4-layer synced WebM audio.",
      args: {
        topic,
        preset,
        scenesCount: 4,
        aspectRatio,
        voiceoverText: "",
      },
      targetTab: "video_studio",
    });
  }

  if (wantsGame || wantsApp) {
    const type = wantsGame ? "game" : "app";
    steps.push({
      id: `step-${steps.length + 1}-build`,
      tool: "tool_build_app_or_game",
      label: type === "game" ? "Launch Game Engine Blueprint" : "Generate Web App Blueprint",
      reason: `Create a working ${type} directly tailored to the user's request.`,
      args: { prompt, type },
      targetTab: type === "game" ? "game_engine" : "app_builder",
    });
  }

  if (wantsHealth || steps.length === 0) {
    steps.push({
      id: `step-${steps.length + 1}-health`,
      tool: "tool_check_system_health",
      label: "Audit Empire OS Health & APIs",
      reason: wantsHealth
        ? "Verify live APIs, active modules, and auto-report any degraded services."
        : "No specialized tool matched explicitly — inspect system readiness and respond with status.",
      args: {},
      targetTab: "diagnostics",
    });
  }

  const trimmedSteps = steps.slice(0, 5);
  const titleParts = trimmedSteps.map((s) => s.label.split(" ").slice(0, 3).join(" "));
  return {
    planTitle: titleParts.join(" → "),
    reasoning: `Dynamically analyzed your ${detectLanguage(prompt)} request against the live Empire OS state (active tab: ${
      osContext?.activeTab || "jarvis"
    }) and chained ${trimmedSteps.length} studio tool(s) sequentially so each output feeds the next.`,
    steps: trimmedSteps,
  };
}

export function registerJarvisAgentRoutes(app: Express): void {
  app.post("/api/jarvis/plan-and-execute", async (req: Request, res: Response) => {
    const prompt =
      typeof req.body?.prompt === "string" ? req.body.prompt.trim().slice(0, 1000) : "";
    if (!prompt) {
      res.status(400).json({ success: false, error: "Prompt is required." });
      return;
    }

    const osContext =
      req.body?.osContext && typeof req.body.osContext === "object"
        ? req.body.osContext
        : {};
    const history = Array.isArray(req.body?.history) ? req.body.history.slice(-6) : [];
    const tools = Array.isArray(req.body?.tools) ? req.body.tools : [];
    const languageDetected = detectLanguage(prompt);
    const fallback = buildSemanticFallbackPlan(prompt, osContext);
    const ai = getGeminiClient();

    if (!ai) {
      res.json({
        success: true,
        planTitle: fallback.planTitle,
        reasoning: fallback.reasoning,
        languageDetected,
        steps: fallback.steps,
        provider: "local_semantic_planner",
        model: "deterministic-agent-v1",
      });
      return;
    }

    try {
      const systemPrompt = [
        "You are JARVIS, the Dynamic Agentic Brain inside Empire OS.",
        "The user speaks English, Malayalam, or Manglish. Understand ANY arbitrary request and dynamically chain 1 to 5 tools in the BEST logical order.",
        "AVAILABLE TOOLS (ONLY use these exact tool names):",
        "1. tool_generate_3d_assembly(subject, aspectRatio, style) -> 3D CGI Assembly Studio blueprint & physics metadata",
        "2. tool_render_google_flow(prompt, mode, aspectRatio, cameraMotion) -> Google Flow photorealistic keyframe render",
        "3. tool_create_malayalam_video(topic, preset, scenesCount, aspectRatio, voiceoverText) -> 4-frame HD photorealistic video with 4-layer audio & Malayalam subtitles",
        "4. tool_research_meesho_product(category, goal) -> Meesho Affiliate winning product research & hook script",
        "5. tool_design_3d_home(style, prompt) -> 2D-to-3D Home & Kerala Exterior Elevation Generator",
        "6. tool_analyze_market(symbol, query) -> Share Market Co-pilot live quote & analysis (e.g. RELIANCE.NS, TATAMOTORS.NS, ^NSEI, BTC-USD)",
        "7. tool_build_app_or_game(prompt, type) -> type is 'app' or 'game'",
        "8. tool_check_system_health() -> Audits all active Empire OS tabs/APIs",
        "",
        "RULES:",
        "- Inspect osContext.activeTab and osContext.recentAssets. If user says 'that product', 'that bus', 'that house', 'it', reuse the relevant recentAsset in the step args!",
        "- If user wants a Meesho product AND a reel/video, chain tool_research_meesho_product FIRST, then tool_create_malayalam_video.",
        "- If user wants a 3D CGI video, chain tool_generate_3d_assembly -> tool_render_google_flow -> tool_create_malayalam_video.",
        "- Keep reasoning concise (1-2 sharp sentences) and always return 1 to 5 steps.",
        "- Return ONLY valid JSON matching the schema.",
      ].join("\n");

      const interaction = await ai.interactions.create({
        model: "gemini-helium",
        system_instruction: systemPrompt,
        input: JSON.stringify({
          userRequest: prompt,
          languageDetected,
          osContext,
          recentConversation: history,
          toolRegistrySummary: tools.slice(0, 12),
        }),
        generation_config: { thinking_level: "minimal" },
        response_format: {
          type: "text",
          mime_type: "application/json",
          schema: {
            type: "object",
            properties: {
              planTitle: { type: "string" },
              reasoning: { type: "string" },
              steps: {
                type: "array",
                items: {
                  type: "object",
                  properties: {
                    tool: { type: "string" },
                    label: { type: "string" },
                    reason: { type: "string" },
                    args: { type: "object" },
                  },
                  required: ["tool", "label", "reason"],
                },
              },
            },
            required: ["planTitle", "reasoning", "steps"],
          },
        },
        store: false,
      });

      const parsed = extractJsonObject(interaction.output_text || "");
      const validSteps = sanitizeSteps(parsed?.steps);
      if (!validSteps.length) {
        res.json({
          success: true,
          planTitle: fallback.planTitle,
          reasoning: fallback.reasoning,
          languageDetected,
          steps: fallback.steps,
          provider: "local_semantic_planner",
          model: "deterministic-agent-v1",
        });
        return;
      }

      res.json({
        success: true,
        planTitle:
          typeof parsed?.planTitle === "string" && parsed.planTitle.trim()
            ? parsed.planTitle.trim().slice(0, 80)
            : fallback.planTitle,
        reasoning:
          typeof parsed?.reasoning === "string" && parsed.reasoning.trim()
            ? parsed.reasoning.trim().slice(0, 260)
            : fallback.reasoning,
        languageDetected,
        steps: validSteps,
        provider: "gemini_api",
        model: "gemini-helium",
      });
    } catch (err: any) {
      res.json({
        success: true,
        planTitle: fallback.planTitle,
        reasoning: `${fallback.reasoning} (Fallback planner active due to temporary cloud timeout.)`,
        languageDetected,
        steps: fallback.steps,
        provider: "local_semantic_planner",
        model: "deterministic-agent-v1",
        note: err?.message,
      });
    }
  });
}
