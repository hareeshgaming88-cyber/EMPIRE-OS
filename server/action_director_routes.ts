import type { Express, Request, Response } from "express";
import { aiProviderManager } from "../core/ai_provider_manager";
import { enhanceVisualPromptForFaceSafety } from "../core/vision/gemini_video_media";

type ActionStyleId =
  | "mass_rain_fire"
  | "neon_gangster"
  | "dark_mythology"
  | "scifi_cyber";

type ActionSfxCue =
  | "thunder"
  | "sword_impact"
  | "punch_impact"
  | "bass_drop"
  | "fire_whoosh"
  | "riser"
  | "impact"
  | "whoosh";

interface ActionSceneOutput {
  sceneIndex: number;
  title: string;
  durationSec: number;
  narrationMl: string;
  narrationEn: string;
  subtitleMl: string;
  subtitleEn: string;
  visualPrompt: string;
  cameraMotion: "ORBITAL" | "WARP" | "RADAR" | "CINEMATIC_PAN" | "ZOOM_IN" | "PAN_LEFT";
  actionEffect: "impact_shake" | "speed_ramp" | "rain_fire" | "flash_cut" | "slow_mo_zoom";
  sfx: ActionSfxCue;
  isHook: boolean;
}

const STYLE_VISUAL_TAGS: Record<ActionStyleId, string> = {
  mass_rain_fire:
    "South Indian mass action cinema, heavy monsoon rain, glowing fire embers, dramatic teal and orange color grading, anamorphic lens flare, 85mm portrait lens, 4k photorealistic",
  neon_gangster:
    "stylized Malayalam neo-noir gangster thriller, wet asphalt street, cyan and crimson neon reflections, moody high-contrast rim lighting, 85mm cinema lens, 4k photorealistic",
  dark_mythology:
    "epic dark Indian mythological fantasy film, ancient stone temple storm, torchlight embers, golden lightning in dark sky, dramatic chiaroscuro lighting, 4k photorealistic",
  scifi_cyber:
    "futuristic South Indian sci-fi action film, sleek carbon cyber city rain, glowing cyan plasma reflections, anamorphic lens flare, dramatic backlighting, 4k photorealistic",
};

const ALLOWED_SFX = new Set<ActionSfxCue>([
  "thunder",
  "sword_impact",
  "punch_impact",
  "bass_drop",
  "fire_whoosh",
  "riser",
  "impact",
  "whoosh",
]);

const ALLOWED_EFFECTS = new Set([
  "impact_shake",
  "speed_ramp",
  "rain_fire",
  "flash_cut",
  "slow_mo_zoom",
]);

const ALLOWED_MOTIONS = new Set([
  "ORBITAL",
  "WARP",
  "RADAR",
  "CINEMATIC_PAN",
  "ZOOM_IN",
  "PAN_LEFT",
]);

function extractJson(text: string): Record<string, any> | null {
  const cleaned = text
    .replace(/```json\s*/gi, "")
    .replace(/```\s*/g, "")
    .trim();
  const s = cleaned.indexOf("{");
  const e = cleaned.lastIndexOf("}");
  if (s === -1 || e === -1 || e <= s) return null;
  try {
    const parsed = JSON.parse(cleaned.slice(s, e + 1));
    return parsed && typeof parsed === "object" ? parsed : null;
  } catch {
    return null;
  }
}

function buildSafePrompt(rawVisual: string, anchor: string, styleId: ActionStyleId): string {
  const base = rawVisual.trim();
  const anchorClean = anchor.trim();
  const combined = anchorClean && !base.toLowerCase().includes(anchorClean.slice(0, 18).toLowerCase())
    ? `${anchorClean}, ${base}, ${STYLE_VISUAL_TAGS[styleId]}`
    : `${base}, ${STYLE_VISUAL_TAGS[styleId]}`;
  return enhanceVisualPromptForFaceSafety(combined);
}

function buildFallbackActionStoryboard(
  prompt: string,
  styleId: ActionStyleId,
  anchor: string
): {
  title: string;
  hook: { text: string; textMl: string; textEn: string; durationSec: number; reason: string };
  loopEnding: { textMl: string; textEn: string; note: string };
  caption: string;
  captionMl: string;
  captionEn: string;
  hashtags: string[];
  scenes: ActionSceneOutput[];
} {
  const scenes: ActionSceneOutput[] = [
    {
      sceneIndex: 1,
      title: "The Storm Entry",
      durationSec: 4.5,
      narrationMl: "മഴ പെയ്ത് തോർന്നിട്ടില്ല... ഇനി ഇവിടെ ഇടിയാണ്!",
      narrationEn: "The rain hasn't stopped yet... now the thunder arrives!",
      subtitleMl: "മഴ പെയ്ത് തോർന്നിട്ടില്ല... ഇനി ഇവിടെ ഇടിയാണ്!",
      subtitleEn: "The rain hasn't stopped yet... now the thunder arrives!",
      visualPrompt: buildSafePrompt(
        "dramatic slow-motion silhouette low-angle shot stepping forward through heavy night rain with lightning flash behind",
        anchor,
        styleId
      ),
      cameraMotion: "ZOOM_IN",
      actionEffect: "flash_cut",
      sfx: "thunder",
      isHook: true,
    },
    {
      sceneIndex: 2,
      title: "Fire In The Eyes",
      durationSec: 4.5,
      narrationMl: "പേടിച്ചോടാനല്ല, കഥ മാറ്റിയെഴുതാനാണ് ഞാൻ വന്നത്.",
      narrationEn: "I didn't come to run away, I came to rewrite the story.",
      subtitleMl: "പേടിച്ചോടാനല്ല, കഥ മാറ്റിയെഴുതാനാണ് ഞാൻ വന്നത്.",
      subtitleEn: "I came to rewrite the story.",
      visualPrompt: buildSafePrompt(
        "extreme tight close-up portrait in rain, water droplets falling from brow, glowing orange fire reflected intensely in dark eyes",
        anchor,
        styleId
      ),
      cameraMotion: "WARP",
      actionEffect: "speed_ramp",
      sfx: "riser",
      isHook: false,
    },
    {
      sceneIndex: 3,
      title: "Unstoppable Strike",
      durationSec: 4.8,
      narrationMl: "തൊട്ടാൽ തീ പിടിക്കും... കളി മാറുകയാണ്!",
      narrationEn: "Touch this and you burn... the game changes now!",
      subtitleMl: "തൊട്ടാൽ തീ പിടിക്കും... കളി മാറുകയാണ്!",
      subtitleEn: "The game changes now!",
      visualPrompt: buildSafePrompt(
        "dynamic action freeze-frame mid-turn with flying rain droplets and bright glowing spark burst across dark street background",
        anchor,
        styleId
      ),
      cameraMotion: "CINEMATIC_PAN",
      actionEffect: "impact_shake",
      sfx: styleId === "dark_mythology" || styleId === "scifi_cyber" ? "sword_impact" : "punch_impact",
      isHook: false,
    },
    {
      sceneIndex: 4,
      title: "Rising Flames",
      durationSec: 4.8,
      narrationMl: "ഇരുട്ട് എത്ര കനത്താലും, തീ കെട്ടുപോകില്ല.",
      narrationEn: "No matter how thick the darkness gets, the fire never dies.",
      subtitleMl: "ഇരുട്ട് എത്ര കനത്താലും, തീ കെട്ടുപോകില്ല.",
      subtitleEn: "The fire never dies.",
      visualPrompt: buildSafePrompt(
        "heroic low-angle wide solo shot walking calmly past roaring orange fire flames and billowing dark smoke in the rain",
        anchor,
        styleId
      ),
      cameraMotion: "PAN_LEFT",
      actionEffect: "rain_fire",
      sfx: "fire_whoosh",
      isHook: false,
    },
    {
      sceneIndex: 5,
      title: "Final Mass Elevation",
      durationSec: 5.0,
      narrationMl: "ആട്ടം ഇപ്പോഴാ തുടങ്ങിയത്... കാത്തിരുന്നോ!",
      narrationEn: "The real show starts right now... wait and watch!",
      subtitleMl: "ആട്ടം ഇപ്പോഴാ തുടങ്ങിയത്... കാത്തിരുന്നോ!",
      subtitleEn: "The real show starts right now!",
      visualPrompt: buildSafePrompt(
        "epic hero back-lit portrait standing tall under golden lightning and heavy sparks, fierce calm gaze straight into camera",
        anchor,
        styleId
      ),
      cameraMotion: "ZOOM_IN",
      actionEffect: "impact_shake",
      sfx: "bass_drop",
      isHook: false,
    },
  ];

  const titleMap: Record<ActionStyleId, string> = {
    mass_rain_fire: "Rain & Fire: Mass Entry",
    neon_gangster: "Neon Reign: Midnight Cut",
    dark_mythology: "Agni Kalpa: Warrior Rise",
    scifi_cyber: "Cyber Protocol: Zero Hour",
  };

  return {
    title: titleMap[styleId],
    hook: {
      text: scenes[0].narrationMl,
      textMl: scenes[0].narrationMl,
      textEn: scenes[0].narrationEn,
      durationSec: 3,
      reason: "Thunder flash + mass Malayalam punch dialogue hooks viewers immediately.",
    },
    loopEnding: {
      textMl: "ഇത് തുടക്കം മാത്രം...",
      textEn: "This is just the beginning...",
      note: "Seamless thunder loop back to Scene 1 rain entry.",
    },
    caption: `${prompt} | ${scenes[0].narrationMl}`,
    captionMl: `${scenes[0].narrationMl} 🔥⚡ #MalayalamAction #MassEntry`,
    captionEn: `${scenes[0].narrationEn} 🔥⚡`,
    hashtags: [
      "#MalayalamReels",
      "#MassBGM",
      "#MollywoodAction",
      "#CinematicReel",
      "#EmpireOS",
      "#KeralaCinema",
    ],
    scenes,
  };
}

export function registerActionDirectorRoutes(app: Express): void {
  app.post("/api/video/action-plan", async (req: Request, res: Response) => {
    const rawPrompt =
      typeof req.body?.prompt === "string" ? req.body.prompt.trim().slice(0, 450) : "";
    const styleId: ActionStyleId =
      req.body?.styleId === "neon_gangster" ||
      req.body?.styleId === "dark_mythology" ||
      req.body?.styleId === "scifi_cyber"
        ? req.body.styleId
        : "mass_rain_fire";
    const characterAnchor =
      typeof req.body?.characterAnchor === "string"
        ? req.body.characterAnchor.trim().slice(0, 320)
        : "";

    if (!rawPrompt) {
      res.status(400).json({ success: false, error: "Please enter a movie scene idea." });
      return;
    }

    const fallback = buildFallbackActionStoryboard(rawPrompt, styleId, characterAnchor);

    const systemPrompt = [
      "You are a blockbuster South Indian / Malayalam Movie Action Director (Lokesh/Amal Neerad/Prithviraj cinema style).",
      "Generate a punchy 5-scene cinematic action storyboard as ONE raw JSON object with NO markdown and NO prose.",
      "CRITICAL VISUAL RULE: EVERY visualPrompt MUST describe EITHER a single solo hero portrait (85mm portrait lens, sharp facial features) OR pure dramatic action scenery/object. NEVER use words like villagers, crowd, group, people, children, singers, goons, enemies, gang, army, or multiple faces.",
      `CHARACTER ANCHOR (keep exact outfit, hairstyle, lighting & facial features in every hero visualPrompt): "${characterAnchor || "rugged South Indian male hero in dark jacket, wet hair, intense eyes"}"`,
      `STYLE: ${STYLE_VISUAL_TAGS[styleId]}`,
      "JSON schema:",
      "{",
      '  "title": "Short dramatic movie reel title",',
      '  "hook": { "text": "punchy ML line", "textMl": "ML line", "textEn": "EN line", "durationSec": 3, "reason": "short why" },',
      '  "loopEnding": { "textMl": "ML", "textEn": "EN", "note": "short" },',
      '  "captionMl": "short Instagram caption in Malayalam",',
      '  "captionEn": "short English caption",',
      '  "hashtags": ["#MalayalamReels", "..."],',
      '  "scenes": [ // EXACTLY 5 scenes',
      '    {',
      '      "title": "2-4 word scene title",',
      '      "durationSec": 4.5,',
      '      "narrationMl": "punchy Malayalam mass movie dialogue or dramatic line (NO brackets/stage cues)",',
      '      "narrationEn": "English translation",',
      '      "visualPrompt": "detailed photorealistic solo-subject/scenery English prompt preserving Character Anchor",',
      '      "cameraMotion": "ZOOM_IN" | "WARP" | "CINEMATIC_PAN" | "PAN_LEFT" | "ORBITAL" | "RADAR",',
      '      "actionEffect": "impact_shake" | "speed_ramp" | "rain_fire" | "flash_cut" | "slow_mo_zoom",',
      '      "sfx": "thunder" | "sword_impact" | "punch_impact" | "bass_drop" | "fire_whoosh" | "riser"',
      '    }',
      '  ]',
      "}",
    ].join("\n");

    try {
      const inf = await aiProviderManager.executeInference({
        prompt: `Create a 5-scene Malayalam mass action movie reel storyboard for: "${rawPrompt}"`,
        systemPrompt,
        temperature: 0.55,
        maxTokens: 1900,
      });

      const parsed = extractJson(inf.text || "");
      if (!parsed || !Array.isArray(parsed.scenes) || parsed.scenes.length < 3) {
        res.json({
          success: true,
          ...fallback,
          styleId,
          characterAnchor,
          provider: inf.providerUsed,
          usedFallback: true,
        });
        return;
      }

      const scenes: ActionSceneOutput[] = parsed.scenes.slice(0, 5).map((s: any, idx: number) => {
        const ml = String(s.narrationMl || fallback.scenes[idx]?.narrationMl || "").trim();
        const en = String(s.narrationEn || fallback.scenes[idx]?.narrationEn || ml).trim();
        const rawSfx = String(s.sfx || "").toLowerCase().trim() as ActionSfxCue;
        const rawEff = String(s.actionEffect || "").trim();
        const rawMot = String(s.cameraMotion || "").trim();

        return {
          sceneIndex: idx + 1,
          title: String(s.title || fallback.scenes[idx]?.title || `Shot ${idx + 1}`).slice(0, 48),
          durationSec: Math.max(3.0, Math.min(7.0, Number(s.durationSec) || 4.6)),
          narrationMl: ml || fallback.scenes[idx].narrationMl,
          narrationEn: en || fallback.scenes[idx].narrationEn,
          subtitleMl: ml || fallback.scenes[idx].subtitleMl,
          subtitleEn: en || fallback.scenes[idx].subtitleEn,
          visualPrompt: buildSafePrompt(
            String(s.visualPrompt || fallback.scenes[idx].visualPrompt),
            characterAnchor,
            styleId
          ),
          cameraMotion: ALLOWED_MOTIONS.has(rawMot)
            ? (rawMot as ActionSceneOutput["cameraMotion"])
            : fallback.scenes[idx].cameraMotion,
          actionEffect: ALLOWED_EFFECTS.has(rawEff)
            ? (rawEff as ActionSceneOutput["actionEffect"])
            : fallback.scenes[idx].actionEffect,
          sfx: ALLOWED_SFX.has(rawSfx) ? rawSfx : fallback.scenes[idx].sfx,
          isHook: idx === 0,
        };
      });

      res.json({
        success: true,
        title: typeof parsed.title === "string" && parsed.title.trim() ? parsed.title.trim() : fallback.title,
        hook: parsed.hook?.textMl ? parsed.hook : fallback.hook,
        loopEnding: parsed.loopEnding?.textMl ? parsed.loopEnding : fallback.loopEnding,
        caption: String(parsed.captionMl || fallback.captionMl),
        captionMl: String(parsed.captionMl || fallback.captionMl),
        captionEn: String(parsed.captionEn || fallback.captionEn),
        hashtags: Array.isArray(parsed.hashtags)
          ? parsed.hashtags.filter((h: any) => typeof h === "string").slice(0, 12)
          : fallback.hashtags,
        bestPostingTimeTip: "Best release window: 7:30 PM – 9:30 PM IST (Peak mass reel engagement)",
        scenes,
        styleId,
        characterAnchor,
        provider: inf.providerUsed,
        model: inf.model,
        usedFallback: false,
      });
    } catch {
      res.json({
        success: true,
        ...fallback,
        styleId,
        characterAnchor,
        provider: "local_fallback",
        usedFallback: true,
      });
    }
  });
}
