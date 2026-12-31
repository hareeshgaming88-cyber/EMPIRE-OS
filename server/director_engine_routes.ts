// File: server/director_engine_routes.ts
// Isolated Express backend endpoint for the Malayalam Video Studio Cinematic Director Engine.
// Uses free-tier @google/genai (gemini-helium via Interactions API) to enrich prompts with
// authentic Malayalam cinema aesthetics while forbidding plastic/glossy CGI keywords.

import type { Express, Request, Response } from "express";
import { GoogleGenAI } from "@google/genai";
import { enhanceVisualPromptForFaceSafety } from "../core/vision/gemini_video_media";
import {
  createDefaultVisualDna,
  DIRECTOR_PRESETS,
  type DirectorPresetId,
  injectCinematicRealismLocal,
  stripPlasticCgiKeywords,
  type VisualDNA,
} from "../src/components/video/cinematicDirectorConfig";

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

function normalizePresetId(raw: unknown): DirectorPresetId {
  if (
    raw === "mollywood_realism" ||
    raw === "mass_pan_indian" ||
    raw === "monsoon_drama" ||
    raw === "scifi_kerala"
  ) {
    return raw;
  }
  return "mollywood_realism";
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

export function registerDirectorEngineRoutes(app: Express): void {
  app.post("/api/video/director-enhance", async (req: Request, res: Response) => {
    const rawPrompt =
      typeof req.body?.prompt === "string" ? req.body.prompt.trim().slice(0, 700) : "";
    const presetId = normalizePresetId(req.body?.presetId);
    const preset = DIRECTOR_PRESETS[presetId];
    const incomingDna = (req.body?.visualDna || {}) as Partial<VisualDNA>;

    const baseDna = createDefaultVisualDna(presetId);
    const activeDna: VisualDNA = {
      enabled: typeof incomingDna.enabled === "boolean" ? incomingDna.enabled : true,
      presetId,
      characterFeatures:
        typeof incomingDna.characterFeatures === "string" && incomingDna.characterFeatures.trim()
          ? incomingDna.characterFeatures.trim()
          : baseDna.characterFeatures,
      wardrobe:
        typeof incomingDna.wardrobe === "string" && incomingDna.wardrobe.trim()
          ? incomingDna.wardrobe.trim()
          : baseDna.wardrobe,
      lightingMood:
        typeof incomingDna.lightingMood === "string" && incomingDna.lightingMood.trim()
          ? incomingDna.lightingMood.trim()
          : baseDna.lightingMood,
      colorGrading:
        typeof incomingDna.colorGrading === "string" && incomingDna.colorGrading.trim()
          ? incomingDna.colorGrading.trim()
          : baseDna.colorGrading,
      cameraSpec:
        typeof incomingDna.cameraSpec === "string" && incomingDna.cameraSpec.trim()
          ? incomingDna.cameraSpec.trim()
          : baseDna.cameraSpec,
      localTextures:
        typeof incomingDna.localTextures === "string" && incomingDna.localTextures.trim()
          ? incomingDna.localTextures.trim()
          : baseDna.localTextures,
      lockedAt: incomingDna.lockedAt,
    };

    if (!rawPrompt) {
      res.status(400).json({ success: false, error: "Please enter a scene description first." });
      return;
    }

    const fallback = injectCinematicRealismLocal(rawPrompt, activeDna);
    const ai = getGeminiClient();

    if (!ai) {
      res.json({
        success: true,
        enhancedPrompt: enhanceVisualPromptForFaceSafety(fallback.prompt),
        visualDna: activeDna,
        presetLabel: preset.label,
        removedCgiCount: fallback.removedCgiCount,
        provider: "local_realism_injector",
        model: "deterministic",
      });
      return;
    }

    try {
      const interaction = await ai.interactions.create({
        model: "gemini-helium",
        system_instruction: [
          "You are a veteran Malayalam cinema Director of Photography (Shyju Khalid / Girish Gangadharan / Lijo Jose Pellissery school).",
          "Transform the user's scene description (English, Malayalam, or Manglish) into ONE raw JSON object with NO markdown fences.",
          "AUTHENTIC REALISM RULES:",
          "- Use real Kerala lighting: monsoon overcast, golden hour tropical sunlight, warm tungsten tea-shop lamps.",
          "- Use realistic camera specs: 35mm anamorphic lens, shallow depth of field, subtle handheld camera movement, natural film grain.",
          "- Include authentic local textures: wet asphalt, lush greenery, weathered wood/laterite, traditional attire, natural human skin imperfections.",
          "- STRICTLY FORBID plastic, glossy, shiny, CGI, 3D render, Octane, Unreal Engine, airbrushed, waxy, porcelain, cartoon, anime, Pixar, or oversaturated keywords.",
          "- Keep ONLY a single solo subject in sharp focus OR pure atmospheric scenery (no crowds, groups, or multiple people).",
        ].join("\n"),
        input: JSON.stringify({
          sceneIdea: rawPrompt,
          directorPreset: preset.label,
          lockedVisualDna: activeDna,
          requiredJsonKeys: [
            "enhancedPrompt",
            "suggestedCharacterFeatures",
            "suggestedWardrobe",
            "suggestedLightingMood",
            "suggestedColorGrading",
          ],
        }),
        generation_config: { thinking_level: "minimal" },
        response_format: {
          type: "text",
          mime_type: "application/json",
          schema: {
            type: "object",
            properties: {
              enhancedPrompt: { type: "string" },
              suggestedCharacterFeatures: { type: "string" },
              suggestedWardrobe: { type: "string" },
              suggestedLightingMood: { type: "string" },
              suggestedColorGrading: { type: "string" },
            },
            required: ["enhancedPrompt"],
          },
        },
        store: false,
      });

      const parsed = extractJsonObject(interaction.output_text || "");
      const candidateRaw =
        typeof parsed?.enhancedPrompt === "string" && parsed.enhancedPrompt.trim().length > 15
          ? parsed.enhancedPrompt.trim()
          : fallback.prompt;

      const strippedInput = stripPlasticCgiKeywords(rawPrompt);
      const strippedOut = stripPlasticCgiKeywords(candidateRaw);
      const finalPrompt = enhanceVisualPromptForFaceSafety(strippedOut.cleaned);

      const updatedDna: VisualDNA = {
        ...activeDna,
        characterFeatures:
          !activeDna.lockedAt && typeof parsed?.suggestedCharacterFeatures === "string" && parsed.suggestedCharacterFeatures.trim()
            ? stripPlasticCgiKeywords(parsed.suggestedCharacterFeatures).cleaned
            : activeDna.characterFeatures,
        wardrobe:
          !activeDna.lockedAt && typeof parsed?.suggestedWardrobe === "string" && parsed.suggestedWardrobe.trim()
            ? stripPlasticCgiKeywords(parsed.suggestedWardrobe).cleaned
            : activeDna.wardrobe,
        lightingMood:
          !activeDna.lockedAt && typeof parsed?.suggestedLightingMood === "string" && parsed.suggestedLightingMood.trim()
            ? stripPlasticCgiKeywords(parsed.suggestedLightingMood).cleaned
            : activeDna.lightingMood,
        colorGrading:
          !activeDna.lockedAt && typeof parsed?.suggestedColorGrading === "string" && parsed.suggestedColorGrading.trim()
            ? stripPlasticCgiKeywords(parsed.suggestedColorGrading).cleaned
            : activeDna.colorGrading,
      };

      res.json({
        success: true,
        enhancedPrompt: finalPrompt,
        visualDna: updatedDna,
        presetLabel: preset.label,
        removedCgiCount: strippedInput.removedCount + strippedOut.removedCount,
        provider: "gemini_api",
        model: "gemini-helium",
      });
    } catch (err: any) {
      res.json({
        success: true,
        enhancedPrompt: enhanceVisualPromptForFaceSafety(fallback.prompt),
        visualDna: activeDna,
        presetLabel: preset.label,
        removedCgiCount: fallback.removedCgiCount,
        provider: "local_realism_injector",
        model: "deterministic",
        note: err?.message ? `Local realism fallback used: ${err.message}` : undefined,
      });
    }
  });
}
