import type { Express, Request, Response } from "express";
import { GoogleGenAI } from "@google/genai";

// Free-tier Gemini Flash models prioritized by verified latency in this environment
// (never use deprecated gemini-1.5-flash / gemini-2.0-flash)
const FREE_FLASH_MODELS = ["gemini-3.5-flash-lite", "gemini-helium", "gemini-4-hydrogen"] as const;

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
    const timer = setTimeout(() => reject(new Error(`${label} timed out after ${Math.round(ms / 1000)}s`)), ms);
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

function classifyGeminiError(err: any): { status: number; message: string } {
  const raw = String(err?.message || err || "Unknown Gemini error");
  if (/API_KEY_INVALID|PERMISSION_DENIED|401|403/i.test(raw)) {
    return {
      status: 403,
      message:
        "Your Gemini API key could not be verified. Please check your key in Settings > Secrets.",
    };
  }
  if (/RESOURCE_EXHAUSTED|429|quota/i.test(raw)) {
    return {
      status: 429,
      message:
        "Free-tier rate limit reached. Please wait a moment and try again, or switch to a billing-enabled key in Settings > Secrets.",
    };
  }
  return {
    status: 500,
    message: raw.length > 260 ? raw.slice(0, 260) + "..." : raw,
  };
}

function stripCodeFences(raw: string): string {
  const trimmed = raw.trim();
  const match = trimmed.match(/^```(?:html|htm|xml|svg|json|srt)?\s*\n([\s\S]*?)\n```$/i);
  if (match) return match[1].trim();
  return trimmed;
}

function sanitizeSvg(svg: string): string {
  let clean = stripCodeFences(svg);
  const svgMatch = clean.match(/<svg[\s\S]*?<\/svg>/i);
  if (svgMatch) clean = svgMatch[0];
  clean = clean.replace(/<script[\s\S]*?<\/script>/gi, "");
  clean = clean.replace(/<foreignObject[\s\S]*?<\/foreignObject>/gi, "");
  clean = clean.replace(/\son[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, "");
  clean = clean.replace(/(?:href|xlink:href)\s*=\s*(?:"\s*javascript:[^"]*"|'\s*javascript:[^']*')/gi, "");
  return clean.trim();
}

function isSafeHttpUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

async function runInteractionWithFallback(params: {
  input: any;
  system_instruction?: string;
  response_format?: any;
  tools?: any[];
  timeoutMs?: number;
}): Promise<{ text: string; model: string; steps: any[] }> {
  const ai = getGeminiClient();
  if (!ai) {
    throw Object.assign(
      new Error("GEMINI_API_KEY is not configured. Please add it in Settings > Secrets."),
      { httpStatus: 503 }
    );
  }

  const perModelTimeout = params.timeoutMs ?? 25000;
  let lastErr: any = null;
  for (const model of FREE_FLASH_MODELS) {
    const maxAttempts = model === "gemini-3.5-flash-lite" ? 2 : 1;
    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      try {
        const requestBody: Record<string, any> = {
          model,
          input: params.input,
          generation_config: {
            thinking_level: model === "gemini-4-hydrogen" ? "low" : "minimal",
          },
          store: false,
        };
        if (params.system_instruction) {
          requestBody.system_instruction = params.system_instruction;
        }
        if (params.response_format) {
          requestBody.response_format = params.response_format;
        }
        if (params.tools && params.tools.length > 0) {
          requestBody.tools = params.tools;
        }

        const interaction: any = await withTimeout(
          ai.interactions.create(requestBody as any),
          perModelTimeout,
          `Model ${model}`
        );
        const text = typeof interaction?.output_text === "string" ? interaction.output_text : "";
        if (!text.trim()) {
          throw new Error(`Model ${model} returned an empty response.`);
        }
        return {
          text,
          model,
          steps: Array.isArray(interaction?.steps) ? interaction.steps : [],
        };
      } catch (err: any) {
        lastErr = err;
        const errMsg = String(err?.message || err);
        if (/API_KEY_INVALID|PERMISSION_DENIED|401|403/i.test(errMsg)) {
          throw err;
        }
        const isTransient =
          errMsg.includes("503") || errMsg.includes("high demand") || errMsg.includes("UNAVAILABLE") || errMsg.includes("429");
        if (isTransient && attempt < maxAttempts) {
          await new Promise((r) => setTimeout(r, 450));
          continue;
        }
        break;
      }
    }
  }
  throw lastErr || new Error("Gemini Flash request failed.");
}

function formatSrtTime(totalSeconds: number): string {
  const clamped = Math.max(0, totalSeconds);
  const hours = Math.floor(clamped / 3600);
  const minutes = Math.floor((clamped % 3600) / 60);
  const seconds = Math.floor(clamped % 60);
  const ms = Math.round((clamped - Math.floor(clamped)) * 1000);
  const pad = (n: number, len = 2) => String(n).padStart(len, "0");
  return `${pad(hours)}:${pad(minutes)}:${pad(seconds)},${pad(Math.min(999, ms), 3)}`;
}

function buildTimedSrtFromText(text: string, durationSeconds: number): { srt: string; cueCount: number } {
  const cleaned = text.replace(/\s+/g, " ").trim();
  if (!cleaned) return { srt: "", cueCount: 0 };
  const sentences = cleaned
    .split(/(?<=[.!?])\s+|\n+/)
    .map((s) => s.trim())
    .filter(Boolean);

  const chunks: string[] = [];
  for (const s of sentences) {
    if (s.length <= 72) {
      chunks.push(s);
    } else {
      const words = s.split(/\s+/);
      let cur = "";
      for (const w of words) {
        if ((cur + " " + w).trim().length > 62 && cur) {
          chunks.push(cur.trim());
          cur = w;
        } else {
          cur = (cur + " " + w).trim();
        }
      }
      if (cur) chunks.push(cur.trim());
    }
  }

  const totalDur = Math.max(chunks.length * 2, Number(durationSeconds) || chunks.length * 3);
  const perCue = totalDur / chunks.length;
  const blocks = chunks.map((line, i) => {
    const start = i * perCue;
    const end = Math.min(totalDur, (i + 1) * perCue - (i < chunks.length - 1 ? 0.08 : 0));
    return `${i + 1}\n${formatSrtTime(start)} --> ${formatSrtTime(Math.max(start + 0.4, end))}\n${line}`;
  });
  return { srt: blocks.join("\n\n"), cueCount: chunks.length };
}

export function registerStudioRoutes(app: Express): void {
  // 1. App Builder: Generate complete single-file HTML/CSS/JS app
  app.post("/api/studio/app-builder", async (req: Request, res: Response) => {
    const prompt = typeof req.body?.prompt === "string" ? req.body.prompt.trim() : "";
    const currentCode = typeof req.body?.currentCode === "string" ? req.body.currentCode.trim() : "";

    if (!prompt || prompt.length < 3) {
      res.status(400).json({ success: false, error: "Please describe the app you want to build." });
      return;
    }
    if (prompt.length > 4000) {
      res.status(400).json({ success: false, error: "Prompt is too long (max 4000 characters)." });
      return;
    }

    const systemInstruction = [
      "You are an expert frontend engineer creating complete, single-file HTML applications.",
      "Output ONLY raw, valid HTML starting with <!DOCTYPE html> and ending with </html>.",
      "Do NOT wrap your output in markdown code fences or add explanations before or after.",
      "Include all CSS inside <style> and all JavaScript inside <script> within the single file.",
      "Make the app visually polished, dark-themed, responsive, accessible, and genuinely interactive with zero dead buttons.",
      "Do not load external paid APIs or require API keys inside the generated app.",
      "Keep all data/state working locally in the browser.",
    ].join(" ");

    const userInput = currentCode
      ? `Update the following single-file HTML app based on this request: "${prompt}"\n\nPreserve existing working features unless asked to change them. Return the complete updated HTML file.\n\nCurrent HTML:\n${currentCode.slice(0, 60000)}`
      : `Build a complete, polished, single-file interactive HTML/CSS/JavaScript web application for this idea: "${prompt}"`;

    try {
      const result = await runInteractionWithFallback({
        input: userInput,
        system_instruction: systemInstruction,
        timeoutMs: 35000,
      });

      const code = stripCodeFences(result.text);
      res.json({ success: true, code, model: result.model });
    } catch (err: any) {
      if (err?.httpStatus === 503) {
        res.status(503).json({ success: false, error: err.message });
        return;
      }
      const mapped = classifyGeminiError(err);
      res.status(mapped.status).json({ success: false, error: mapped.message });
    }
  });

  // 2. Design Helper: SVG logos, responsive social banner HTML/CSS, and hex palette
  app.post("/api/studio/design-helper", async (req: Request, res: Response) => {
    const prompt = typeof req.body?.prompt === "string" ? req.body.prompt.trim() : "";
    const style = typeof req.body?.style === "string" ? req.body.style.trim() : "Minimal Geometric";
    const format = typeof req.body?.format === "string" ? req.body.format.trim().toLowerCase() : "youtube";

    if (!prompt || prompt.length < 3) {
      res.status(400).json({ success: false, error: "Please describe your brand or design idea." });
      return;
    }

    const bannerDimensions: Record<string, string> = {
      youtube: "16:9 widescreen YouTube channel banner (preview responsive width 100%, aspect-ratio 16/9)",
      twitter: "3:1 wide X/Twitter header banner (aspect-ratio 3/1)",
      linkedin: "4:1 wide LinkedIn cover banner (aspect-ratio 4/1)",
      instagram: "9:16 vertical Instagram story template (max-width 360px centered, aspect-ratio 9/16)",
    };
    const bannerSpec = bannerDimensions[format] || bannerDimensions.youtube;

    const schema = {
      type: "object",
      properties: {
        brandName: { type: "string", description: "Short brand or project name." },
        tagline: { type: "string", description: "Concise 4-8 word tagline." },
        svgLogo: {
          type: "string",
          description: "Complete clean standalone SVG horizontal wordmark logo with viewBox='0 0 320 96', xmlns='http://www.w3.org/2000/svg', crisp geometric mark + brand text, no scripts or external refs.",
        },
        svgIcon: {
          type: "string",
          description: "Complete clean standalone square icon-only SVG mark with viewBox='0 0 96 96', xmlns='http://www.w3.org/2000/svg', no text, no scripts.",
        },
        palette: {
          type: "array",
          items: {
            type: "object",
            properties: {
              name: { type: "string" },
              hex: { type: "string" },
              role: { type: "string" },
            },
            required: ["name", "hex", "role"],
          },
          description: "Exactly 5 cohesive hex color swatches matching the logo and banner.",
        },
        fontPairing: {
          type: "object",
          properties: {
            heading: { type: "string" },
            body: { type: "string" },
          },
          required: ["heading", "body"],
        },
        bannerHtml: {
          type: "string",
          description: "Complete single-file responsive HTML/CSS social media banner document (<!DOCTYPE html>...) using the exact hex palette, clean typography, subtle geometric background, brandName, and tagline.",
        },
      },
      required: ["brandName", "tagline", "svgLogo", "svgIcon", "palette", "fontPairing", "bannerHtml"],
    };

    const userInput = [
      `Create a complete brand design kit for: "${prompt}".`,
      `Visual style: ${style}.`,
      `Social banner target: ${bannerSpec}.`,
      "Make the SVG logo and icon visually distinctive, crisp, well-proportioned, with balanced contrast.",
      "Ensure every hex code starts with # and is a valid 6-digit hex color.",
      "In bannerHtml, make the layout responsive and visually striking with zero external image URLs (use CSS gradients and inline SVG shapes only).",
    ].join("\n");

    try {
      const result = await runInteractionWithFallback({
        input: userInput,
        system_instruction:
          "You are a senior brand identity designer. Return valid JSON matching the requested schema. Do not include script tags in SVG outputs.",
        response_format: {
          type: "text",
          mime_type: "application/json",
          schema,
        },
        timeoutMs: 30000,
      });

      const parsed = JSON.parse(stripCodeFences(result.text));
      const palette = Array.isArray(parsed.palette)
        ? parsed.palette.slice(0, 6).map((c: any) => ({
            name: String(c?.name || "Color"),
            hex: /^#[0-9a-fA-F]{6}$/.test(String(c?.hex || "").trim())
              ? String(c.hex).trim().toUpperCase()
              : "#38BDF8",
            role: String(c?.role || "Accent"),
          }))
        : [];

      res.json({
        success: true,
        model: result.model,
        design: {
          brandName: String(parsed.brandName || "Brand"),
          tagline: String(parsed.tagline || ""),
          svgLogo: sanitizeSvg(String(parsed.svgLogo || "")),
          svgIcon: sanitizeSvg(String(parsed.svgIcon || "")),
          palette,
          fontPairing: {
            heading: String(parsed.fontPairing?.heading || "Plus Jakarta Sans"),
            body: String(parsed.fontPairing?.body || "DM Sans"),
          },
          bannerHtml: stripCodeFences(String(parsed.bannerHtml || "")),
        },
      });
    } catch (err: any) {
      if (err?.httpStatus === 503) {
        res.status(503).json({ success: false, error: err.message });
        return;
      }
      const mapped = classifyGeminiError(err);
      res.status(mapped.status).json({ success: false, error: mapped.message });
    }
  });

  // 3a. Trading Assistant: Chart screenshot technical pattern analysis
  app.post("/api/studio/trading-chart", async (req: Request, res: Response) => {
    const rawBase64 = typeof req.body?.imageBase64 === "string" ? req.body.imageBase64.trim() : "";
    const mimeType = typeof req.body?.mimeType === "string" ? req.body.mimeType.trim().toLowerCase() : "image/png";
    const notes = typeof req.body?.notes === "string" ? req.body.notes.trim().slice(0, 1000) : "";
    const timeframe = typeof req.body?.timeframe === "string" ? req.body.timeframe.trim().slice(0, 40) : "";

    const allowedMimes = new Set(["image/png", "image/jpeg", "image/webp"]);
    if (!allowedMimes.has(mimeType)) {
      res.status(400).json({ success: false, error: "Please upload a PNG, JPG, or WEBP chart screenshot." });
      return;
    }

    const base64Data = rawBase64.includes(",") ? rawBase64.split(",").pop() || "" : rawBase64;
    if (!base64Data || base64Data.length < 100) {
      res.status(400).json({ success: false, error: "Chart image data is missing or invalid." });
      return;
    }
    if (base64Data.length > 10 * 1024 * 1024) {
      res.status(413).json({ success: false, error: "Chart image is too large (max ~7 MB)." });
      return;
    }

    const promptText = [
      "Analyze this trading chart screenshot for educational technical pattern study.",
      timeframe ? `Stated timeframe: ${timeframe}.` : "",
      notes ? `User focus notes: ${notes}` : "",
      "Structure your response cleanly in Markdown with these sections:",
      "1. **Market Structure & Trend** (uptrend, downtrend, or range-bound; visible swing highs/lows)",
      "2. **Observed Chart & Candlestick Patterns** (only mention patterns visibly supported by the image; if unclear, say so)",
      "3. **Visible Key Price Zones** (approximate support/resistance areas if the price axis is readable)",
      "4. **Confirmation & Risk Notes** (what invalidates the pattern, what confirmation signals traders typically study)",
      "Do NOT give financial advice or tell the user to buy/sell. End with a one-line educational disclaimer.",
    ]
      .filter(Boolean)
      .join("\n");

    try {
      const result = await runInteractionWithFallback({
        input: [
          { type: "image", mime_type: mimeType, data: base64Data },
          { type: "text", text: promptText },
        ],
        system_instruction:
          "You are an objective technical analysis educator. Be honest if parts of the screenshot are blurry or illegible. Never invent price numbers you cannot read. Never give buy/sell advice.",
        timeoutMs: 25000,
      });

      res.json({
        success: true,
        analysis: result.text,
        model: result.model,
      });
    } catch (err: any) {
      if (err?.httpStatus === 503) {
        res.status(503).json({ success: false, error: err.message });
        return;
      }
      const mapped = classifyGeminiError(err);
      res.status(mapped.status).json({ success: false, error: mapped.message });
    }
  });

  // 3b. Trading Assistant: Live Market News via Google Search grounding (graceful free-tier fallback)
  app.post("/api/studio/trading-news", async (req: Request, res: Response) => {
    const query = typeof req.body?.query === "string" ? req.body.query.trim() : "";
    if (!query || query.length < 2) {
      res.status(400).json({ success: false, error: "Please enter a ticker, asset, or market topic." });
      return;
    }
    if (query.length > 200) {
      res.status(400).json({ success: false, error: "Query is too long (max 200 characters)." });
      return;
    }

    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        success: false,
        error: "GEMINI_API_KEY is not configured. Please add it in Settings > Secrets.",
      });
      return;
    }

    // Attempt live Google Search grounding first with a tight 10s timeout
    try {
      const interaction: any = await withTimeout(
        ai.interactions.create({
          model: "gemini-3.5-flash-lite",
          input: `Summarize the latest market news, recent price drivers, and upcoming catalysts for: ${query}. Keep it concise, factual, and organized with bullet points. Clearly state this is educational market context, not financial advice.`,
          system_instruction:
            "You are a concise market news summarizer using Google Search grounding. Stick strictly to retrieved recent facts and never fabricate numbers or dates.",
          tools: [{ type: "google_search" }],
          store: false,
        } as any),
        10000,
        "Google Search grounding"
      );

      const text = typeof interaction?.output_text === "string" ? interaction.output_text : "";
      const steps = Array.isArray(interaction?.steps) ? interaction.steps : [];
      const seen = new Set<string>();
      const sources: { url: string; title: string }[] = [];
      for (const step of steps) {
        if (step?.type === "model_output") {
          for (const block of step.content ?? []) {
            if (block?.type === "text") {
              for (const ann of block.annotations ?? []) {
                if (ann?.type === "url_citation" && typeof ann.url === "string" && isSafeHttpUrl(ann.url)) {
                  if (!seen.has(ann.url)) {
                    seen.add(ann.url);
                    sources.push({
                      url: ann.url,
                      title: String(ann.title || new URL(ann.url).hostname),
                    });
                  }
                }
              }
            }
          }
        }
      }

      if (text.trim()) {
        res.json({
          success: true,
          summary: text,
          sources,
          grounded: true,
          model: "gemini-3.5-flash-lite",
        });
        return;
      }
    } catch (groundErr: any) {
      const msg = String(groundErr?.message || groundErr);
      if (/API_KEY_INVALID|PERMISSION_DENIED|401|403/i.test(msg)) {
        const mapped = classifyGeminiError(groundErr);
        res.status(mapped.status).json({ success: false, error: mapped.message });
        return;
      }
      // Fall through cleanly to non-grounded educational overview so free-tier users don't get stuck with 429/timeout
    }

    try {
      const fallbackResult = await runInteractionWithFallback({
        input: `Provide a concise educational market research checklist and key fundamental/macro drivers that traders typically monitor for: ${query}. Do NOT invent live prices, dates, or fake breaking headlines. Organize in clear bullet points and end with an educational disclaimer.`,
        system_instruction:
          "You are an objective financial educator. Since live web search is temporarily unavailable, never fabricate current prices, dates, or breaking news headlines—focus strictly on durable drivers, catalysts, and risk factors to verify on live market feeds.",
        timeoutMs: 15000,
      });

      res.json({
        success: true,
        summary: fallbackResult.text,
        sources: [],
        grounded: false,
        groundingNote:
          "Live Google Search grounding quota is unavailable on the current free-tier key. Showing durable research drivers instead (no fabricated prices or headlines).",
        model: fallbackResult.model,
      });
    } catch (err: any) {
      const mapped = classifyGeminiError(err);
      res.status(mapped.status).json({ success: false, error: mapped.message });
    }
  });

  // 4a. Video Tools: AI Script & Hooks Generator
  app.post("/api/studio/video-script", async (req: Request, res: Response) => {
    const topic = typeof req.body?.topic === "string" ? req.body.topic.trim() : "";
    const format = typeof req.body?.format === "string" ? req.body.format.trim() : "YouTube Short / Reel";
    const duration = typeof req.body?.duration === "string" ? req.body.duration.trim() : "60 seconds";
    const tone = typeof req.body?.tone === "string" ? req.body.tone.trim() : "Engaging & Clear";

    if (!topic || topic.length < 3) {
      res.status(400).json({ success: false, error: "Please enter a video topic or idea." });
      return;
    }

    const schema = {
      type: "object",
      properties: {
        title: { type: "string" },
        hooks: {
          type: "array",
          items: { type: "string" },
          description: "3 distinct high-retention opening hooks (first 3 seconds).",
        },
        sections: {
          type: "array",
          items: {
            type: "object",
            properties: {
              timestamp: { type: "string" },
              label: { type: "string" },
              spokenText: { type: "string" },
              visualCue: { type: "string" },
            },
            required: ["timestamp", "label", "spokenText", "visualCue"],
          },
        },
        cta: { type: "string" },
        hashtags: {
          type: "array",
          items: { type: "string" },
        },
      },
      required: ["title", "hooks", "sections", "cta", "hashtags"],
    };

    try {
      const result = await runInteractionWithFallback({
        input: `Write a production-ready video script.\nTopic: ${topic}\nFormat: ${format}\nTarget Duration: ${duration}\nTone: ${tone}\nInclude 3 compelling hooks, timestamped spoken dialogue with matching visual cues, a strong call to action, and 5 relevant hashtags.`,
        system_instruction:
          "You are an experienced video producer and scriptwriter. Output crisp, natural spoken language with practical visual cues.",
        response_format: {
          type: "text",
          mime_type: "application/json",
          schema,
        },
        timeoutMs: 25000,
      });

      const parsed = JSON.parse(stripCodeFences(result.text));
      res.json({
        success: true,
        model: result.model,
        script: {
          title: String(parsed.title || topic),
          hooks: Array.isArray(parsed.hooks) ? parsed.hooks.map(String) : [],
          sections: Array.isArray(parsed.sections)
            ? parsed.sections.map((s: any) => ({
                timestamp: String(s?.timestamp || "00:00"),
                label: String(s?.label || "Section"),
                spokenText: String(s?.spokenText || ""),
                visualCue: String(s?.visualCue || ""),
              }))
            : [],
          cta: String(parsed.cta || ""),
          hashtags: Array.isArray(parsed.hashtags) ? parsed.hashtags.map(String) : [],
        },
      });
    } catch (err: any) {
      if (err?.httpStatus === 503) {
        res.status(503).json({ success: false, error: err.message });
        return;
      }
      const mapped = classifyGeminiError(err);
      res.status(mapped.status).json({ success: false, error: mapped.message });
    }
  });

  // 4b. Video Tools: Auto-Generate SRT Subtitles (from audio clip OR transcript text)
  app.post("/api/studio/video-subtitles", async (req: Request, res: Response) => {
    const transcriptText = typeof req.body?.transcriptText === "string" ? req.body.transcriptText.trim() : "";
    const audioBase64Raw = typeof req.body?.audioBase64 === "string" ? req.body.audioBase64.trim() : "";
    const audioMimeType =
      typeof req.body?.audioMimeType === "string" ? req.body.audioMimeType.trim().toLowerCase() : "audio/webm";
    const durationSeconds = Number(req.body?.durationSeconds) || 30;
    const language = typeof req.body?.language === "string" ? req.body.language.trim() : "English";

    if (audioBase64Raw) {
      const base64Data = audioBase64Raw.includes(",") ? audioBase64Raw.split(",").pop() || "" : audioBase64Raw;
      if (base64Data.length > 10 * 1024 * 1024) {
        res.status(413).json({
          success: false,
          error: "Audio/video clip is too large for direct subtitle generation (max ~7 MB). Trim a shorter segment or paste transcript text.",
        });
        return;
      }
      const mediaType = audioMimeType.startsWith("video/") ? "video" : "audio";
      const safeMime = audioMimeType.split(";")[0].trim() || (mediaType === "video" ? "video/webm" : "audio/webm");

      try {
        const result = await runInteractionWithFallback({
          input: [
            { type: mediaType, mime_type: safeMime, data: base64Data },
            {
              type: "text",
              text: `Transcribe all spoken dialogue accurately in ${language} and output ONLY valid SRT subtitle format (numbered blocks, HH:MM:SS,mmm --> HH:MM:SS,mmm timestamps, concise readable lines max 2 lines per cue). Approximate total length is ${Math.max(1, Math.round(durationSeconds))} seconds. Do not add markdown code fences or extra commentary.`,
            },
          ],
          system_instruction:
            "You are a precision subtitle editor. Return strictly valid SRT cues with accurate timing and natural line breaks. If there is no speech, return a single cue noting [No speech detected].",
          timeoutMs: 30000,
        });

        const srt = stripCodeFences(result.text);
        const cueCount = srt.split(/\n\s*\n/).filter((b) => b.includes("-->")).length;
        res.json({ success: true, srt, cueCount, model: result.model });
        return;
      } catch (err: any) {
        if (err?.httpStatus === 503) {
          res.status(503).json({ success: false, error: err.message });
          return;
        }
        const mapped = classifyGeminiError(err);
        res.status(mapped.status).json({ success: false, error: mapped.message });
        return;
      }
    }

    if (!transcriptText) {
      res.status(400).json({
        success: false,
        error: "Upload a short clip for auto-transcription or paste transcript text to generate SRT subtitles.",
      });
      return;
    }

    const ai = getGeminiClient();
    if (!ai) {
      const built = buildTimedSrtFromText(transcriptText, durationSeconds);
      res.json({ success: true, srt: built.srt, cueCount: built.cueCount, model: "local-timer" });
      return;
    }

    try {
      const result = await runInteractionWithFallback({
        input: `Convert the following spoken script into properly paced, valid SRT subtitles spanning roughly ${Math.max(
          2,
          Math.round(durationSeconds)
        )} seconds total. Language: ${language}. Output ONLY valid SRT blocks (numbered cues with HH:MM:SS,mmm --> HH:MM:SS,mmm). Keep each cue under 2 short lines.\n\nText:\n${transcriptText.slice(
          0,
          12000
        )}`,
        system_instruction: "Return strictly valid SRT subtitle syntax with no markdown fences or commentary.",
        timeoutMs: 20000,
      });
      const srt = stripCodeFences(result.text);
      const cueCount = srt.split(/\n\s*\n/).filter((b) => b.includes("-->")).length;
      if (cueCount === 0) {
        const built = buildTimedSrtFromText(transcriptText, durationSeconds);
        res.json({ success: true, srt: built.srt, cueCount: built.cueCount, model: result.model });
        return;
      }
      res.json({ success: true, srt, cueCount, model: result.model });
    } catch (err: any) {
      if (err?.httpStatus === 503) {
        const built = buildTimedSrtFromText(transcriptText, durationSeconds);
        res.json({ success: true, srt: built.srt, cueCount: built.cueCount, model: "local-timer" });
        return;
      }
      const mapped = classifyGeminiError(err);
      res.status(mapped.status).json({ success: false, error: mapped.message });
    }
  });
}
