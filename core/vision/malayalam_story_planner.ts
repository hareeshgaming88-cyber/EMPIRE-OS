// File: core/vision/malayalam_story_planner.ts
/**
 * Empire OS // AI Video Studio Phase 1 — Malayalam Story & Scene Planner
 *
 * Uses GEMINI_API_KEY via @google/genai Interactions API (`gemini-3.5-flash-lite`)
 * to generate multi-character Malayalam/English storyboards and scene dialogue plans.
 * Includes a deterministic bilingual fallback if GEMINI_API_KEY is missing or times out,
 * plus an ASS (`libass`) subtitle exporter using `Noto Sans Malayalam`.
 */

import { GoogleGenAI } from "@google/genai";
import {
  SceneDialogueLine,
  VideoAspectRatio,
  VideoCharacterRecord,
  VideoLanguageMode,
  VideoProjectRecord,
  VideoSceneRecord,
  videoStudioStore,
} from "./video_studio_store";
import { eventBusService, LogLevel } from "../../server/event_bus_service";
import { enhanceVisualPromptForFaceSafety } from "./gemini_video_media";

export interface PlanStoryRequest {
  prompt: string;
  title?: string;
  language?: VideoLanguageMode;
  targetDurationSec?: number;
  aspectRatio?: VideoAspectRatio;
  fps?: 30 | 60;
  characterIds?: string[];
  projectId?: string;
}

export interface PlannedSceneDraft {
  sceneIndex: number;
  title: string;
  durationSec: number;
  narrationMl: string;
  narrationEn: string;
  dialogue: SceneDialogueLine[];
  visualPrompt: string;
  cameraMotion: "ORBITAL" | "WARP" | "RADAR" | "CINEMATIC_PAN" | "ZOOM_IN" | "PAN_LEFT";
  characterIds: string[];
  moodColorHex: string;
}

export interface PlanStoryResult {
  project: VideoProjectRecord;
  scenes: VideoSceneRecord[];
  plannerModel: string;
  usedFallback: boolean;
  assPreview: string;
}

const STORY_RESPONSE_SCHEMA = {
  type: "object",
  properties: {
    title: { type: "string" },
    scenes: {
      type: "array",
      items: {
        type: "object",
        properties: {
          title: { type: "string" },
          durationSec: { type: "number" },
          narrationMl: { type: "string" },
          narrationEn: { type: "string" },
          visualPrompt: { type: "string" },
          cameraMotion: {
            type: "string",
            enum: ["ORBITAL", "WARP", "RADAR", "CINEMATIC_PAN", "ZOOM_IN", "PAN_LEFT"],
          },
          moodColorHex: { type: "string" },
          characterNames: {
            type: "array",
            items: { type: "string" },
          },
          dialogue: {
            type: "array",
            items: {
              type: "object",
              properties: {
                speakerName: { type: "string" },
                language: { type: "string", enum: ["ml", "en", "mixed"] },
                lineMl: { type: "string" },
                lineEn: { type: "string" },
                emotion: { type: "string" },
              },
              required: ["speakerName", "language", "lineMl", "lineEn"],
            },
          },
        },
        required: ["title", "durationSec", "narrationMl", "narrationEn", "visualPrompt", "cameraMotion", "moodColorHex", "dialogue"],
      },
    },
  },
  required: ["title", "scenes"],
};

function formatAssTime(totalSeconds: number): string {
  const safe = Math.max(0, totalSeconds);
  const hours = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = Math.floor(safe % 60);
  const centis = Math.floor((safe - Math.floor(safe)) * 100);
  const pad = (n: number, w = 2) => String(n).padStart(w, "0");
  return `${hours}:${pad(mins)}:${pad(secs)}.${pad(centis)}`;
}

function escapeAssText(text: string): string {
  return (text || "")
    .replace(/\\/g, "\\\\")
    .replace(/\{/g, "(")
    .replace(/\}/g, ")")
    .replace(/\r?\n/g, "\\N")
    .trim();
}

function sanitizeHexColor(hex: unknown, fallback: string): string {
  if (typeof hex === "string" && /^#[0-9a-fA-F]{6}$/.test(hex.trim())) {
    return hex.trim().toUpperCase();
  }
  return fallback;
}

/**
 * Ensures spoken narration contains ONLY natural audience-facing speech,
 * stripping any accidental director/camera cues like "[Zoom in]", "(Wide shot)", "Scene 1:", or "Background:".
 */
export function sanitizeSpokenNarration(raw: string): string {
  return (raw || "")
    .replace(/\[[^\]]*\]/g, "")
    .replace(/\([^)]*(shot|pan|zoom|camera|cut|scene|bg|background|lighting|angle|visual|frame)[^)]*\)/gi, "")
    .replace(/^(scene\s*\d+|shot\s*\d+|visuals?|camera|narration|voiceover|audio|bg|background)\s*[:\-–—]\s*/i, "")
    .replace(/\s{2,}/g, " ")
    .trim();
}

function hexToAssBgr(hex: string, alpha = "00"): string {
  const clean = /^#[0-9a-fA-F]{6}$/.test(hex) ? hex.slice(1) : "38BDF8";
  const r = clean.slice(0, 2);
  const g = clean.slice(2, 4);
  const b = clean.slice(4, 6);
  return `&H${alpha}${b}${g}${r}`.toUpperCase();
}

function normalizeSceneDurations(scenes: PlannedSceneDraft[], targetDurationSec: number): PlannedSceneDraft[] {
  if (scenes.length === 0) return scenes;
  const target = Math.max(4, Math.min(30, targetDurationSec));
  const rawSum = scenes.reduce((acc, s) => acc + Math.max(1.5, s.durationSec || 4), 0);
  const scaled = scenes.map((s) => ({
    ...s,
    durationSec: Math.max(2, Math.round(((Math.max(1.5, s.durationSec || 4) / rawSum) * target) * 10) / 10),
  }));
  // Correct drift on the last scene so sum stays within target (<= 30s)
  const sumExceptLast = scaled.slice(0, -1).reduce((a, b) => a + b.durationSec, 0);
  const lastDur = Math.max(2, Math.min(12, Math.round((target - sumExceptLast) * 10) / 10));
  scaled[scaled.length - 1].durationSec = lastDur;
  return scaled;
}

export function exportAssSubtitles(
  scenes: Array<{
    sceneIndex?: number;
    title: string;
    durationSec: number;
    narrationMl?: string;
    narrationEn?: string;
    dialogue?: SceneDialogueLine[];
    moodColorHex?: string;
  }>,
  options: { width: number; height: number; language?: VideoLanguageMode; fontName?: string }
): string {
  const { width, height, language = "bilingual", fontName = "Noto Sans Malayalam" } = options;
  const scaleFactor = Math.min(width, height);
  const primaryFontSize = Math.max(16, Math.round(scaleFactor * 0.052));
  const secondaryFontSize = Math.max(12, Math.round(scaleFactor * 0.036));
  const marginV = Math.max(18, Math.round(height * 0.055));
  const marginH = Math.max(18, Math.round(width * 0.05));

  const lines: string[] = [
    "[Script Info]",
    "Title: Empire OS AI Video Studio Malayalam Subtitles",
    "ScriptType: v4.00+",
    "WrapStyle: 0",
    "ScaledBorderAndShadow: yes",
    `PlayResX: ${width}`,
    `PlayResY: ${height}`,
    "",
    "[V4+ Styles]",
    "Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding",
    `Style: MalayalamMain,${fontName},${primaryFontSize},&H00FFFFFF,&H0000FFFF,&H00101827,&H90080D18,-1,0,0,0,100,100,0,0,3,2,1,2,${marginH},${marginH},${marginV},1`,
    `Style: SubtitleSub,${fontName},${secondaryFontSize},&H00D4E6FF,&H0000FFFF,&H00101827,&H90080D18,0,0,0,0,100,100,0,0,3,2,1,2,${marginH},${marginH},${Math.max(8, Math.round(marginV * 0.5))},1`,
    "",
    "[Events]",
    "Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text",
  ];

  let cursor = 0;
  scenes.forEach((scene) => {
    const startSec = cursor;
    const endSec = cursor + Math.max(1.5, scene.durationSec || 4);
    const accent = hexToAssBgr(scene.moodColorHex || "#38BDF8");

    const dialogue = Array.isArray(scene.dialogue) ? scene.dialogue.filter((d) => (d.lineMl || d.lineEn || "").trim()) : [];
    if (dialogue.length > 0) {
      const slot = (endSec - startSec) / dialogue.length;
      dialogue.forEach((line, dIdx) => {
        const dStart = startSec + dIdx * slot;
        const dEnd = dIdx === dialogue.length - 1 ? endSec : startSec + (dIdx + 1) * slot;
        const speaker = escapeAssText(line.speakerName || "Narrator");
        const ml = escapeAssText(line.lineMl || "");
        const en = escapeAssText(line.lineEn || "");

        let text = "";
        if (language === "malayalam") {
          text = `{\\c${accent}}${speaker}:{\\c&H00FFFFFF&} ${ml || en}`;
        } else if (language === "english") {
          text = `{\\c${accent}}${speaker}:{\\c&H00FFFFFF&} ${en || ml}`;
        } else {
          // bilingual: Malayalam primary line + English subtitle line
          const primary = ml || en;
          const secondary = ml && en ? `\\N{\\fs${secondaryFontSize}\\c&H00D4E6FF&}${en}` : "";
          text = `{\\c${accent}}${speaker}:{\\c&H00FFFFFF&} ${primary}${secondary}`;
        }
        lines.push(`Dialogue: 2,${formatAssTime(dStart)},${formatAssTime(dEnd)},MalayalamMain,${speaker},0,0,0,,${text}`);
      });
    } else {
      const ml = escapeAssText(scene.narrationMl || "");
      const en = escapeAssText(scene.narrationEn || "");
      if (ml || en) {
        const text =
          language === "english"
            ? en || ml
            : language === "malayalam"
            ? ml || en
            : ml && en
            ? `${ml}\\N{\\fs${secondaryFontSize}\\c&H00D4E6FF&}${en}`
            : ml || en;
        lines.push(`Dialogue: 2,${formatAssTime(startSec)},${formatAssTime(endSec)},MalayalamMain,Narrator,0,0,0,,${text}`);
      }
    }

    cursor = endSec;
  });

  return lines.join("\n") + "\n";
}

export class MalayalamStoryPlanner {
  private static instance: MalayalamStoryPlanner;
  private aiClient: GoogleGenAI | null = null;

  public static getInstance(): MalayalamStoryPlanner {
    if (!MalayalamStoryPlanner.instance) {
      MalayalamStoryPlanner.instance = new MalayalamStoryPlanner();
    }
    return MalayalamStoryPlanner.instance;
  }

  private getGeminiClient(): GoogleGenAI | null {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey || apiKey === "MY_GEMINI_API_KEY" || apiKey.trim().length < 10) {
      return null;
    }
    if (!this.aiClient) {
      this.aiClient = new GoogleGenAI({
        apiKey,
        httpOptions: { headers: { "User-Agent": "aistudio-build" } },
      });
    }
    return this.aiClient;
  }

  public async planStory(req: PlanStoryRequest): Promise<PlanStoryResult> {
    const prompt = (req.prompt || "").trim();
    if (!prompt) {
      throw new Error("Story prompt is required.");
    }

    const language: VideoLanguageMode =
      req.language === "malayalam" || req.language === "english" ? req.language : "bilingual";
    const targetDurationSec = Math.max(4, Math.min(30, Math.round(Number(req.targetDurationSec) || 20)));
    const aspectRatio: VideoAspectRatio =
      req.aspectRatio === "9:16" || req.aspectRatio === "1:1" ? req.aspectRatio : "16:9";
    const fps: 30 | 60 = req.fps === 60 ? 60 : 30;

    const allChars = videoStudioStore.listCharacters();
    const selectedChars =
      Array.isArray(req.characterIds) && req.characterIds.length > 0
        ? allChars.filter((c) => req.characterIds!.includes(c.id))
        : allChars.slice(0, 3);
    const cast = selectedChars.length > 0 ? selectedChars : allChars.slice(0, 2);

    const desiredSceneCount = targetDurationSec <= 10 ? 2 : targetDurationSec <= 16 ? 3 : targetDurationSec <= 24 ? 4 : 5;

    let plannerModel = "deterministic-malayalam-fallback";
    let usedFallback = true;
    let planTitle = (req.title || "").trim() || prompt.slice(0, 48);
    let sceneDrafts: PlannedSceneDraft[] = [];

    const ai = this.getGeminiClient();
    if (ai) {
      const modelsToTry = ["gemini-3.5-flash-lite", "gemini-helium", "gemini-4-hydrogen"];
      const castSummary = cast
        .map((c) => `- ${c.name} (${c.role}${c.title ? `, ${c.title}` : ""}): voice=${c.voiceStyle}`)
        .join("\n");

      const systemInstruction = [
        "You are an award-winning Malayalam commercial scriptwriter & visual director for Empire OS AI Video Studio.",
        "Return strict JSON matching the requested schema.",
        "CRITICAL RULE — STRICT SEPARATION OF VISUALS vs. NARRATION:",
        "1. 'narrationMl' and 'dialogue[].lineMl' MUST contain ONLY warm, engaging, natural spoken Malayalam content for the audience (e.g., school highlights, joyful student life, admission info, or heartfelt storytelling). NEVER include camera shots, lighting terms, stage directions, 'Scene 1', 'we see', or background descriptions in 'narrationMl'.",
        "2. 'visualPrompt' is strictly for the photorealistic AI image generator (in crisp descriptive English). STRICTLY FORBID group shots, crowds, or multiple people (NEVER use words like 'villagers', 'group', 'crowd', 'people', 'children', 'kids', 'students', 'singers', 'family', or 'friends'). Every visualPrompt MUST depict EITHER (a) a SINGLE solo subject in sharp studio portrait focus (e.g., 'single South Indian woman lighting a traditional lamp, sharp facial features, 85mm portrait lens') OR (b) pure scenic/object cinematography with ZERO faces (e.g., 'glowing Christmas star hanging on a traditional Kerala wooden house porch at night, warm fairy lights, cinematic bokeh, 4k photorealistic').",
        "Write authentic, idiomatic Kerala Malayalam script (മലയാളം) in narrationMl and crisp English subtitle summaries in narrationEn.",
      ].join(" ");

      const userInput = [
        `Story / Commercial Topic: ${prompt}`,
        `Language Mode: ${language} (populate natural spoken Malayalam in narrationMl/lineMl and concise English subtitle text in narrationEn/lineEn).`,
        `Target Total Duration: ${targetDurationSec} seconds across exactly ${desiredSceneCount} scenes.`,
        `Aspect Ratio: ${aspectRatio}.`,
        `Available Cast:\n${castSummary}`,
        "Remember: Keep narrationMl strictly natural spoken Malayalam (never mention camera moves or scene visuals). For EVERY visualPrompt, strictly forbid 'villagers', 'group', 'crowd', 'people', 'children', or 'singers' — depict EITHER one solo subject ('sharp facial features, 85mm portrait lens') OR pure scenic/object photography with no faces ('cinematic bokeh, 4k photorealistic').",
      ].join("\n\n");

      for (const model of modelsToTry) {
        let timer: NodeJS.Timeout | undefined;
        try {
          const generationConfig: Record<string, any> = {
            thinking_level: model === "gemini-4-hydrogen" ? "low" : "minimal",
          };
          if (model === "gemini-3.5-flash-lite") {
            generationConfig.temperature = 0.7;
          }
          const interaction = await Promise.race([
            ai.interactions.create({
              model,
              input: userInput,
              system_instruction: systemInstruction,
              store: false,
              generation_config: generationConfig,
              response_format: {
                type: "text",
                mime_type: "application/json",
                schema: STORY_RESPONSE_SCHEMA,
              },
            } as any),
            new Promise<never>((_, reject) => {
              timer = setTimeout(() => reject(new Error(`Story planner timeout (${model})`)), 18000);
            }),
          ]);
          if (timer) clearTimeout(timer);

          const rawText = (interaction as any)?.output_text || "";
          const parsed = JSON.parse(rawText.trim());
          if (Array.isArray(parsed?.scenes) && parsed.scenes.length > 0) {
            planTitle = (req.title || parsed.title || planTitle).trim().slice(0, 80);
            sceneDrafts = parsed.scenes.slice(0, 6).map((s: any, idx: number) =>
              this.sanitizeSceneDraft(s, idx, cast, targetDurationSec / Math.max(1, parsed.scenes.length))
            );
            plannerModel = model;
            usedFallback = false;
            break;
          }
        } catch (err: any) {
          if (timer) clearTimeout(timer);
          eventBusService.emitLog(
            "VIDEO_STORY_PLANNER",
            `Model ${model} failed, trying fallback: ${err?.message || err}`,
            LogLevel.WARN
          );
        }
      }
    }

    if (sceneDrafts.length === 0) {
      sceneDrafts = this.buildFallbackScenes(prompt, targetDurationSec, desiredSceneCount, cast);
      planTitle = (req.title || "").trim() || `${prompt.slice(0, 36)} (Story Plan)`;
      usedFallback = true;
    }

    sceneDrafts = normalizeSceneDurations(sceneDrafts, targetDurationSec);

    // Persist project & scenes in SQLite Migration #4 tables
    let project: VideoProjectRecord;
    if (req.projectId && videoStudioStore.getProject(req.projectId)) {
      project = videoStudioStore.updateProject(req.projectId, {
        title: planTitle,
        prompt,
        language,
        targetDurationSec,
        aspectRatio,
        fps,
        status: "PLANNED",
        scenes: sceneDrafts,
      })!;
    } else {
      project = videoStudioStore.createProject({
        title: planTitle,
        prompt,
        language,
        targetDurationSec,
        aspectRatio,
        fps,
        status: "PLANNED",
      });
      videoStudioStore.replaceScenes(project.id, sceneDrafts);
      project = videoStudioStore.getProject(project.id)!;
    }

    const savedScenes = project.scenes || [];
    const job = videoStudioStore.createPipelineJob({
      projectId: project.id,
      jobType: "story_plan",
      status: "COMPLETED",
      progressPercent: 100,
      currentStep: usedFallback
        ? "Planned with deterministic bilingual fallback"
        : `Planned ${savedScenes.length} scenes with ${plannerModel}`,
      params: { language, targetDurationSec, aspectRatio, plannerModel, usedFallback },
    });
    videoStudioStore.updatePipelineJob(job.id, { completedAt: Date.now() });

    const dims = aspectRatio === "9:16" ? { width: 384, height: 672 } : aspectRatio === "1:1" ? { width: 512, height: 512 } : { width: 640, height: 360 };
    const assPreview = exportAssSubtitles(savedScenes, { ...dims, language });

    eventBusService.emitLog(
      "VIDEO_STORY_PLANNER",
      `Planned project "${project.title}" (${savedScenes.length} scenes, ${targetDurationSec}s, model=${plannerModel})`,
      LogLevel.INFO
    );

    return { project, scenes: savedScenes, plannerModel, usedFallback, assPreview };
  }

  private sanitizeSceneDraft(
    raw: any,
    idx: number,
    cast: VideoCharacterRecord[],
    defaultDuration: number
  ): PlannedSceneDraft {
    const allowedMotions = new Set(["ORBITAL", "WARP", "RADAR", "CINEMATIC_PAN", "ZOOM_IN", "PAN_LEFT"]);
    const cameraMotion = allowedMotions.has(raw?.cameraMotion) ? raw.cameraMotion : "CINEMATIC_PAN";
    const moodPalette = ["#8B5CF6", "#06B6D4", "#F43F5E", "#10B981", "#F59E0B"];
    const moodColorHex = sanitizeHexColor(raw?.moodColorHex, moodPalette[idx % moodPalette.length]);

    const charByLower = new Map(cast.map((c) => [c.name.toLowerCase(), c]));
    const matchedIds = Array.isArray(raw?.characterNames)
      ? raw.characterNames
          .map((n: any) => charByLower.get(String(n || "").toLowerCase().trim())?.id)
          .filter(Boolean)
      : [];

    const dialogueRaw = Array.isArray(raw?.dialogue) ? raw.dialogue : [];
    const dialogue: SceneDialogueLine[] = dialogueRaw.slice(0, 4).map((d: any, dIdx: number) => {
      const speakerName = String(d?.speakerName || cast[dIdx % Math.max(1, cast.length)]?.name || "Narrator").trim();
      const matchedChar =
        charByLower.get(speakerName.toLowerCase()) ||
        cast.find((c) => speakerName.toLowerCase().includes(c.name.toLowerCase())) ||
        cast[dIdx % Math.max(1, cast.length)];
      const lang = d?.language === "en" || d?.language === "mixed" ? d.language : "ml";
      return {
        speakerId: matchedChar?.id || `spk_${dIdx + 1}`,
        speakerName: matchedChar?.name || speakerName,
        language: lang,
        lineMl: String(d?.lineMl || "").trim(),
        lineEn: String(d?.lineEn || "").trim(),
        emotion: String(d?.emotion || "calm").trim(),
      };
    });

    const charIds = Array.from(
      new Set([
        ...matchedIds,
        ...dialogue.map((d) => d.speakerId).filter((id) => cast.some((c) => c.id === id)),
      ])
    );
    if (charIds.length === 0 && cast[idx % Math.max(1, cast.length)]) {
      charIds.push(cast[idx % cast.length].id);
    }

    return {
      sceneIndex: idx + 1,
      title: String(raw?.title || `Scene ${idx + 1}`).trim().slice(0, 64),
      durationSec: Number.isFinite(Number(raw?.durationSec)) ? Number(raw.durationSec) : defaultDuration,
      narrationMl: sanitizeSpokenNarration(String(raw?.narrationMl || "")),
      narrationEn: sanitizeSpokenNarration(String(raw?.narrationEn || "")),
      dialogue: dialogue.map((d) => ({
        ...d,
        lineMl: sanitizeSpokenNarration(d.lineMl),
        lineEn: sanitizeSpokenNarration(d.lineEn),
      })),
      visualPrompt: enhanceVisualPromptForFaceSafety(String(raw?.visualPrompt || "").trim()),
      cameraMotion,
      characterIds: charIds,
      moodColorHex,
    };
  }

  private buildFallbackScenes(
    prompt: string,
    targetDurationSec: number,
    count: number,
    cast: VideoCharacterRecord[]
  ): PlannedSceneDraft[] {
    const c1 = cast[0] || { id: "char_kage", name: "Kage", colorHex: "#8B5CF6" };
    const c2 = cast[1] || c1;
    const topic = prompt.trim().slice(0, 70);
    const perScene = Math.max(2.5, Math.round((targetDurationSec / count) * 10) / 10);

    const templates: Array<Omit<PlannedSceneDraft, "sceneIndex" | "durationSec">> = [
      {
        title: "മികച്ച വിദ്യാഭ്യാസം",
        narrationMl: "കുട്ടികളുടെ ഭാവി ശോഭനമാക്കാൻ, മികവുറ്റ പഠനവും കരുതലുമാണ് ഞങ്ങൾ ഒരുക്കുന്നത്.",
        narrationEn: "Building a bright future through joyful learning and care.",
        dialogue: [
          {
            speakerId: c1.id,
            speakerName: c1.name,
            language: "ml",
            lineMl: "കുട്ടികളുടെ ഭാവി ശോഭനമാക്കാൻ മികവുറ്റ പഠനമാണ് ഞങ്ങൾ ഒരുക്കുന്നത്.",
            lineEn: "Building a bright future through joyful learning and care.",
            emotion: "warm",
          },
        ],
        visualPrompt: enhanceVisualPromptForFaceSafety(
          `Traditional Kerala courtyard architecture at golden hour, sunlit palm fronds, warm stone pathway, ${topic}, cinematic bokeh, 4k photorealistic`
        ),
        cameraMotion: "ZOOM_IN",
        characterIds: [c1.id],
        moodColorHex: "#38BDF8",
      },
      {
        title: "കായികവും സർഗ്ഗശേഷിയും",
        narrationMl: "പഠനത്തോടൊപ്പം ബാസ്കറ്റ്ബോളും കരാട്ടെയും സ്കേറ്റിംഗും, കുട്ടികളിൽ ആത്മവിശ്വാസം വളർത്തുന്നു.",
        narrationEn: "Sports, martial arts, and teamwork build lasting confidence.",
        dialogue: [
          {
            speakerId: c2.id,
            speakerName: c2.name,
            language: "ml",
            lineMl: "കായികവും കലയും കുട്ടികളിൽ ആത്മവിശ്വാസം വളർത്തുന്നു.",
            lineEn: "Sports and arts build lasting confidence in every child.",
            emotion: "joyful",
          },
        ],
        visualPrompt: enhanceVisualPromptForFaceSafety(
          `single South Indian athlete holding a basketball on a sunlit outdoor court, sharp facial features, 85mm portrait lens, shallow depth of field, 4k photorealistic`
        ),
        cameraMotion: "CINEMATIC_PAN",
        characterIds: [c2.id],
        moodColorHex: "#F59E0B",
      },
      {
        title: "ആധുനിക ക്ലാസ്സ്മുറികൾ",
        narrationMl: "ശ്രദ്ധയേറിയ അധ്യാപകരും പ്രകാശപൂർണ്ണമായ ക്ലാസ്സ്മുറികളും, ഓരോ കുട്ടിയെയും മുന്നോട്ട് നയിക്കുന്നു.",
        narrationEn: "Caring mentors and bright classrooms guide every student forward.",
        dialogue: [
          {
            speakerId: c1.id,
            speakerName: c1.name,
            language: "ml",
            lineMl: "ശ്രദ്ധയേറിയ അധ്യാപകരും പ്രകാശപൂർണ്ണമായ ക്ലാസ്സ്മുറികളും ഓരോ കുട്ടിയെയും മുന്നോട്ട് നയിക്കുന്നു.",
            lineEn: "Caring mentors and bright classrooms guide every student.",
            emotion: "inspiring",
          },
        ],
        visualPrompt: enhanceVisualPromptForFaceSafety(
          `single young South Indian student reading an open hardcover book by a sunlit classroom window, sharp facial features, 85mm portrait lens, warm natural light, 4k photorealistic`
        ),
        cameraMotion: "PAN_LEFT",
        characterIds: [c1.id],
        moodColorHex: "#10B981",
      },
      {
        title: "അഡ്മിഷൻ ആരംഭിച്ചു",
        narrationMl: "പുതിയ അധ്യയന വർഷത്തേക്കുള്ള അഡ്മിഷൻ ആരംഭിച്ചിരിക്കുന്നു. ഇന്നുതന്നെ ചേരൂ.",
        narrationEn: "Admissions open for the new academic year. Join our journey today.",
        dialogue: [
          {
            speakerId: c2.id,
            speakerName: c2.name,
            language: "ml",
            lineMl: "പുതിയ അധ്യയന വർഷത്തേക്കുള്ള അഡ്മിഷൻ ആരംഭിച്ചിരിക്കുന്നു.",
            lineEn: "Admissions open for the new academic year.",
            emotion: "hopeful",
          },
        ],
        visualPrompt: enhanceVisualPromptForFaceSafety(
          `glowing brass oil lamp and open stack of books on a polished wooden Kerala porch desk at golden sunset, warm fairy lights, cinematic bokeh, 4k photorealistic`
        ),
        cameraMotion: "ORBITAL",
        characterIds: [c2.id],
        moodColorHex: "#6366F1",
      },
    ];

    return templates.slice(0, count).map((t, i) => ({
      ...t,
      sceneIndex: i + 1,
      durationSec: perScene,
    }));
  }
}

export const malayalamStoryPlanner = MalayalamStoryPlanner.getInstance();
