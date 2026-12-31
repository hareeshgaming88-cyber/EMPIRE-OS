// File: core/vision/viral_story_engine.ts
/**
 * Empire OS // Instagram Viral Storytelling & Hook Engine
 *
 * Uses aiProviderManager to craft high-retention Malayalam / English Instagram
 * Reels: mandatory 3-second scroll-stopping hook, emotionally paced story
 * scenes, a loopable ending, caption, viral hashtags and best posting times.
 * A deterministic genre-aware fallback keeps the studio fully offline-capable.
 */

import { aiProviderManager } from "../ai_provider_manager";

export type ViralGenreId = "suspense" | "motivation" | "horror" | "tech" | "history";
export type ViralLanguage = "malayalam" | "english" | "bilingual";
export type ViralCameraMotion = "ORBITAL" | "WARP" | "RADAR" | "CINEMATIC_PAN" | "ZOOM_IN" | "PAN_LEFT";
export type ViralSfx = "whoosh" | "impact" | "riser" | "heartbeat" | "glitch" | "chime" | "thunder" | "sparkle" | "none";

export interface ViralGenreDefinition {
  id: ViralGenreId;
  label: string;
  labelMl: string;
  accentHex: string;
  legacyMood: "horror" | "comedy" | "emotional";
  bgmMood: string;
  defaultPrompt: string;
  defaultTitle: string;
  defaultTitleMl: string;
  hashtags: string[];
  sfxSequence: ViralSfx[];
}

export interface ViralPostingTip {
  day: string;
  time: string;
  timezone: string;
  why: string;
}

export interface ViralHook {
  text: string;
  textMl: string;
  textEn: string;
  durationSec: 3;
  reason: string;
}

export interface ViralLoopEnding {
  textMl: string;
  textEn: string;
  note: string;
}

export interface ViralSceneDraft {
  sceneIndex: number;
  title: string;
  durationSec: number;
  isHook: boolean;
  narrationMl: string;
  narrationEn: string;
  subtitleMl: string;
  subtitleEn: string;
  visualPrompt: string;
  cameraMotion: ViralCameraMotion;
  sfx: ViralSfx;
  moodColorHex: string;
}

export interface ViralStoryPlan {
  success: true;
  title: string;
  titleMl: string;
  genre: ViralGenreId;
  genreLabel: string;
  genreLabelMl: string;
  language: ViralLanguage;
  targetDurationSec: number;
  aspectRatio: "16:9" | "9:16";
  hook: ViralHook;
  loopEnding: ViralLoopEnding;
  scenes: ViralSceneDraft[];
  caption: string;
  captionMl: string;
  captionEn: string;
  hashtags: string[];
  captionWithHashtags: string;
  bestPostingTimes: ViralPostingTip[];
  bestPostingTimeTip: string;
  retentionTips: string[];
  bgmMood: string;
  sfxPlan: ViralSfx[];
  accentHex: string;
  provider: string;
  model: string;
  plannerModel: string;
  usedFallback: boolean;
  aiAvailable: boolean;
  fallbackReason?: string;
  createdAt: string;
}

export interface PlanViralStoryInput {
  prompt?: string;
  title?: string;
  genre?: string;
  language?: string;
  targetDurationSec?: number;
  aspectRatio?: string;
  fps?: number;
}

const SCENE_MOTIONS: ViralCameraMotion[] = ["WARP", "CINEMATIC_PAN", "PAN_LEFT", "ZOOM_IN", "ORBITAL", "RADAR"];
const ALLOWED_SFX = new Set<ViralSfx>(["whoosh", "impact", "riser", "heartbeat", "glitch", "chime", "thunder", "sparkle", "none"]);

export const VIRAL_GENRES: Record<ViralGenreId, ViralGenreDefinition> = {
  suspense: {
    id: "suspense",
    label: "Suspense / Mystery",
    labelMl: "സസ്പെൻസ്",
    accentHex: "#FFD166",
    legacyMood: "horror",
    bgmMood: "tension",
    defaultPrompt: "A dramatic mystery unfolds on a rain-soaked Kochi highway at midnight",
    defaultTitle: "Midnight Highway",
    defaultTitleMl: "പാതിരാത്രിയിലെ ഹൈവേ",
    hashtags: [
      "#MalayalamReels",
      "#SuspenseStory",
      "#KeralaMystery",
      "#Storytelling",
      "#ReelsIndia",
      "#ViralMalayalam",
      "#ThrillerStory",
      "#InstaReels",
      "#MalayalamStories",
      "#ExplorePage",
    ],
    sfxSequence: ["impact", "heartbeat", "whoosh", "riser", "impact"],
  },
  motivation: {
    id: "motivation",
    label: "Life Lessons / Motivation",
    labelMl: "ജീവിതപാഠങ്ങൾ",
    accentHex: "#FFE566",
    legacyMood: "emotional",
    bgmMood: "inspiring",
    defaultPrompt: "A powerful life lesson about starting again after failure",
    defaultTitle: "Your Time Will Come",
    defaultTitleMl: "നിന്റെ സമയം വരും",
    hashtags: [
      "#MalayalamMotivation",
      "#LifeLessons",
      "#MotivationMalayalam",
      "#Mindset",
      "#ReelsIndia",
      "#Storytelling",
      "#ViralMalayalam",
      "#InstaReels",
      "#SelfGrowth",
      "#ExplorePage",
    ],
    sfxSequence: ["impact", "whoosh", "chime", "riser", "sparkle"],
  },
  horror: {
    id: "horror",
    label: "Horror / Paranormal",
    labelMl: "ഹൊറർ",
    accentHex: "#FF4D6D",
    legacyMood: "horror",
    bgmMood: "eerie",
    defaultPrompt: "A haunted ancestral bedroom where nobody is allowed to sleep after midnight",
    defaultTitle: "The Forbidden Bed",
    defaultTitleMl: "നിഷിദ്ധമായ കിടക്ക",
    hashtags: [
      "#MalayalamHorror",
      "#HorrorStory",
      "#Paranormal",
      "#KeralaHorror",
      "#ScaryStory",
      "#ReelsIndia",
      "#ViralMalayalam",
      "#InstaReels",
      "#Storytelling",
      "#ExplorePage",
    ],
    sfxSequence: ["thunder", "heartbeat", "whoosh", "riser", "impact"],
  },
  tech: {
    id: "tech",
    label: "Tech / AI Facts",
    labelMl: "ടെക് അറിവുകൾ",
    accentHex: "#22D3EE",
    legacyMood: "emotional",
    bgmMood: "futuristic",
    defaultPrompt: "How AI is changing everyday jobs faster than we expected",
    defaultTitle: "Will AI Replace You?",
    defaultTitleMl: "AI നിങ്ങളെ മാറ്റുമോ?",
    hashtags: [
      "#TechFacts",
      "#AI",
      "#MalayalamTech",
      "#ArtificialIntelligence",
      "#FutureOfWork",
      "#ReelsIndia",
      "#ViralMalayalam",
      "#InstaReels",
      "#TechMalayalam",
      "#ExplorePage",
    ],
    sfxSequence: ["impact", "glitch", "whoosh", "riser", "sparkle"],
  },
  history: {
    id: "history",
    label: "Historical / Mythology",
    labelMl: "ചരിത്രം",
    accentHex: "#F59E0B",
    legacyMood: "emotional",
    bgmMood: "epic",
    defaultPrompt: "How ancient Kerala ports traded pepper with kings across the world",
    defaultTitle: "Kerala Ruled the Seas",
    defaultTitleMl: "കടൽ ഭരിച്ച കേരളം",
    hashtags: [
      "#KeralaHistory",
      "#IndianHistory",
      "#Mythology",
      "#HistoryFacts",
      "#MalayalamHistory",
      "#ReelsIndia",
      "#ViralMalayalam",
      "#InstaReels",
      "#Storytelling",
      "#ExplorePage",
    ],
    sfxSequence: ["impact", "whoosh", "thunder", "riser", "chime"],
  },
};

export const VIRAL_GENRE_LIST: ViralGenreDefinition[] = Object.values(VIRAL_GENRES);

export function resolveViralGenre(input?: unknown): ViralGenreDefinition {
  const key = String(input || "").toLowerCase().trim();
  if (key in VIRAL_GENRES) return VIRAL_GENRES[key as ViralGenreId];
  if (key.includes("susp") || key.includes("myst")) return VIRAL_GENRES.suspense;
  if (key.includes("motiv") || key.includes("life")) return VIRAL_GENRES.motivation;
  if (key.includes("horr") || key.includes("paran")) return VIRAL_GENRES.horror;
  if (key.includes("tech") || key.includes("ai")) return VIRAL_GENRES.tech;
  if (key.includes("hist") || key.includes("myth")) return VIRAL_GENRES.history;
  return VIRAL_GENRES.suspense;
}

export function resolveViralLanguage(input?: unknown): ViralLanguage {
  const key = String(input || "").toLowerCase().trim();
  if (key === "english" || key === "en" || key === "en-in") return "english";
  if (key === "malayalam" || key === "ml" || key === "ml-in") return "malayalam";
  if (key === "bilingual" || key === "both" || key === "ml-en") return "bilingual";
  return "bilingual";
}

interface FallbackScene {
  title: string;
  titleEn: string;
  narrationMl: string;
  narrationEn: string;
  visualPrompt: string;
  cameraMotion: ViralCameraMotion;
  sfx: ViralSfx;
}

interface FallbackStory {
  title: string;
  titleMl: string;
  hookMl: string;
  hookEn: string;
  hookVisual: string;
  hookSfx: ViralSfx;
  body: FallbackScene[];
  loopMl: string;
  loopEn: string;
  loopNote: string;
  captionMl: string;
  captionEn: string;
  retentionTips: string[];
}

const FALLBACK_STORIES: Record<ViralGenreId, FallbackStory> = {
  suspense: {
    title: "Midnight Highway",
    titleMl: "പാതിരാത്രിയിലെ ഹൈവേ",
    hookMl: "ആ പാതിരാത്രിയിൽ റോഡിൽ ആരും ഉണ്ടായിരുന്നില്ല. പക്ഷേ ഹെഡ്‌ലൈറ്റിൽ അത് തെളിഞ്ഞു.",
    hookEn: "Nobody was on that highway at midnight. Then the headlights caught it.",
    hookVisual:
      "rain-soaked Kochi coastal highway at midnight, glowing amber streetlights reflecting on wet asphalt, dramatic cinematic beams cutting through monsoon mist, photorealistic 35mm cinema still",
    hookSfx: "impact",
    body: [
      {
        title: "മഴ നനഞ്ഞ റോഡ്",
        titleEn: "Wet Asphalt Silence",
        narrationMl: "മഴ കനത്ത രാത്രിയിൽ എഞ്ചിന്റെ ശബ്ദം മാത്രം ചുറ്റിലും മുഴങ്ങി.",
        narrationEn: "Through the heavy monsoon rain, only the low engine rumble broke the silence.",
        visualPrompt:
          "low-angle tracking shot along wet Kerala asphalt highway in rain, dramatic reflection of glowing headlights and swaying coconut palms, photorealistic 35mm anamorphic lens",
        cameraMotion: "CINEMATIC_PAN",
        sfx: "whoosh",
      },
      {
        title: "അപ്രതീക്ഷിത സിഗ്നൽ",
        titleEn: "The Signal Ahead",
        narrationMl: "മുന്നിലെ വളവിൽ അപരിചിതമായ ഒരു വെളിച്ചം മിന്നിമറഞ്ഞു.",
        narrationEn: "Around the next bend, an unexpected light flashed through the mist.",
        visualPrompt:
          "tight cinematic detail shot of raindrops on a vehicle windshield with glowing amber and cyan highway lights shimmering ahead, shallow depth of field, photorealistic",
        cameraMotion: "ZOOM_IN",
        sfx: "heartbeat",
      },
      {
        title: "അവസാന നിമിഷം",
        titleEn: "The Reveal",
        narrationMl: "വേഗം കുറച്ച് മുന്നിലേക്ക് നോക്കിയപ്പോൾ കണ്ട കാഴ്ച എല്ലാവരെയും ഞെട്ടിച്ചു.",
        narrationEn: "Slowing down through the storm, the scene ahead left everyone stunned.",
        visualPrompt:
          "dramatic wide cinematic hero reveal through pouring Kerala rain and volumetric fog, glowing mist headlights, crisp film contrast, photorealistic 8K still",
        cameraMotion: "WARP",
        sfx: "riser",
      },
    ],
    loopMl: "വീണ്ടും അതേ മഴ. അതേ പാതിരാത്രിയിലെ ഹൈവേ.",
    loopEn: "The same storm. The same midnight highway.",
    loopNote: "Ends on a visual callback to the opening rain-soaked highway.",
    captionMl:
      "ആ പാതിരാത്രിയിലെ കാഴ്ച നിങ്ങൾ കണ്ടോ? 🌧️\n\nഅവസാനം വരെ കാണൂ — കമന്റിൽ നിങ്ങളുടെ അഭിപ്രായം പറയൂ 👇",
    captionEn:
      "Would you have slowed down on that highway at midnight? 🌧️\n\nWatch till the end and drop your thoughts below 👇",
    retentionTips: [
      "Open immediately with the rain-soaked headlight frame — zero intro.",
      "Build visual intensity across all 4 frames with synced thunder & bass SFX.",
      "Close on a clean callback frame for seamless Instagram replay.",
    ],
  },
  motivation: {
    title: "Your Time Will Come",
    titleMl: "നിന്റെ സമയം വരും",
    hookMl: "നിങ്ങൾ ഇന്ന് തോറ്റതല്ല. നിങ്ങൾ ഇനിയും ആരംഭിച്ചിട്ടില്ല.",
    hookEn: "You did not fail. You simply have not begun yet.",
    hookVisual:
      "single determined young Indian person standing alone on a misty Kerala hilltop at sunrise, back to camera, glowing golden light breaking through clouds, cinematic photorealistic, epic wide shot",
    hookSfx: "impact",
    body: [
      {
        title: "വീഴ്ച ഒരു അവസാനമല്ല",
        titleEn: "A Fall Is Not the End",
        narrationMl: "വീഴ്ച നിങ്ങളുടെ കഴിവിനെയല്ല, നിങ്ങളുടെ വഴിയെയാണ് പരീക്ഷിക്കുന്നത്.",
        narrationEn: "A fall does not test your talent. It tests the direction you are willing to walk.",
        visualPrompt:
          "single young Indian athlete sitting on a running track after a fall, tying shoelaces with quiet determination, golden hour rim light, cinematic photorealistic, 85mm portrait lens",
        cameraMotion: "CINEMATIC_PAN",
        sfx: "whoosh",
      },
      {
        title: "ചെറിയ ചുവടുകൾ",
        titleEn: "Small Daily Steps",
        narrationMl: "വലിയ മാറ്റം ഒരു ദിവസത്തിൽ വരില്ല. എന്നാൽ എല്ലാ ദിവസവും ഒരു ചെറിയ ചുവട് മതി.",
        narrationEn: "Big change never arrives in one day. One small step every single day is enough.",
        visualPrompt:
          "single student writing goals in a notebook beside a window at dawn, warm coffee cup, soft morning light, cinematic photorealistic, shallow depth of field",
        cameraMotion: "ZOOM_IN",
        sfx: "chime",
      },
      {
        title: "നിങ്ങളുടെ വേഗത",
        titleEn: "Your Own Pace",
        narrationMl: "മറ്റുള്ളവരുടെ വേഗത നിങ്ങളുടെ ലക്ഷ്യമല്ല. നിങ്ങളുടെ ക്ഷമയാണ് നിങ്ങളുടെ ശക്തി.",
        narrationEn: "Other people's speed is not your finish line. Your patience is your real strength.",
        visualPrompt:
          "single focused young woman cycling uphill on a scenic Kerala village road at sunrise, banana leaves and golden haze, cinematic photorealistic, dynamic tracking shot",
        cameraMotion: "WARP",
        sfx: "riser",
      },
      {
        title: "ഇന്ന് തുടങ്ങൂ",
        titleEn: "Start Today",
        narrationMl: "പരാജയം നിങ്ങളെ നിർത്തിയെങ്കിൽ, അതിനെ പാഠമാക്കൂ. ഇന്ന് വീണ്ടും തുടങ്ങൂ.",
        narrationEn: "If failure stopped you, turn it into a lesson. Begin again today.",
        visualPrompt:
          "single young Indian professional opening bright wooden doors toward a glowing sunrise, confident stride, lens flare, cinematic photorealistic, epic wide composition",
        cameraMotion: "ORBITAL",
        sfx: "sparkle",
      },
    ],
    loopMl: "ഇന്ന് ആരംഭിക്കുക. നിങ്ങളുടെ സമയം ഇപ്പോൾ തന്നെ വരുന്നു.",
    loopEn: "Start today. Your time is already on its way.",
    loopNote: "Ends on a motivating call-back that replays naturally from the hook.",
    captionMl:
      "നിങ്ങളുടെ സമയം വരും — പക്ഷേ അത് നിങ്ങൾ തുടങ്ങേണ്ട ദിവസം ഇന്നാണ്. 🔥\n\nഈ റീൽ ആരെയാണ് നിങ്ങൾക്ക് ഓർമ്മിപ്പിക്കുന്നത്? ടാഗ് ചെയ്യൂ 👇",
    captionEn:
      "Your time will come — but the day you start is today. 🔥\n\nWho needs to hear this right now? Tag them below 👇",
    retentionTips: [
      "Keep the first line under 3 seconds and make eye-contact with the viewer through on-screen text.",
      "Use a 4-beat build: pain → truth → action → reward.",
      "Ask viewers to save the reel as a reminder for their next tough day.",
    ],
  },
  horror: {
    title: "The Forbidden Bed",
    titleMl: "നിഷിദ്ധമായ കിടക്ക",
    hookMl: "ആ കിടക്കയിൽ ഉറങ്ങരുതെന്ന് അമ്മ പറഞ്ഞു. കഴിഞ്ഞ രാത്രി ഞാൻ ഉറങ്ങി.",
    hookEn: "My mother said never to sleep on that bed. Last night, I did.",
    hookVisual:
      "dark ancestral Kerala bedroom at night, old carved wooden bed with faded red blanket, single terrified young man sitting up in the bed, cold blue moonlight through a barred window, cinematic photorealistic horror",
    hookSfx: "thunder",
    body: [
      {
        title: "അമ്മയുടെ മുന്നറിയിപ്പ്",
        titleEn: "The Warning",
        narrationMl: "അമ്മ പറഞ്ഞു, രാത്രി പന്ത്രണ്ട് കഴിഞ്ഞാൽ ആ മുറിയിൽ കണ്ണാടിയിൽ നോക്കരുതെന്ന്.",
        narrationEn: "My mother said that after midnight, I must never look into the mirror in that room.",
        visualPrompt:
          "old wooden bedroom in a Kerala ancestral house, dusty round mirror on the wall reflecting a dim oil lamp, empty bed with faded red blanket, eerie atmosphere, cinematic photorealistic horror",
        cameraMotion: "ZOOM_IN",
        sfx: "heartbeat",
      },
      {
        title: "നടുക്കുന്ന ശബ്ദം",
        titleEn: "The Footsteps",
        narrationMl: "പാതിരാത്രിയിൽ പുറത്ത് കാൽപ്പാടുകൾ കേട്ടു. വാതിൽ തുറക്കാതെ ആരോ അകത്തേക്ക് കയറി.",
        narrationEn: "At midnight I heard bare footsteps outside. Someone entered without opening the door.",
        visualPrompt:
          "single bare footprints crossing a dark wooden floor toward an old bed, open window with curtains moving in the wind, cold moonlight, cinematic photorealistic horror, low angle",
        cameraMotion: "PAN_LEFT",
        sfx: "whoosh",
      },
      {
        title: "കണ്ണാടിയിലെ മുഖം",
        titleEn: "The Face in the Mirror",
        narrationMl: "ഞാൻ കണ്ണാടിയിൽ നോക്കി. അതിൽ എന്റെ മുഖമല്ല, കിടക്കയിൽ കിടക്കുന്ന ഒരു പഴയ സ്ത്രീയുടെ മുഖം.",
        narrationEn: "I looked into the mirror. It was not my face — it was an old woman lying in the bed behind me.",
        visualPrompt:
          "young Indian man staring into an antique oval mirror in horror, reflection showing a pale old woman sitting on the bed behind him, single warm lamp, cinematic photorealistic horror, 85mm lens",
        cameraMotion: "WARP",
        sfx: "riser",
      },
      {
        title: "തിരിഞ്ഞു നോക്കരുത്",
        titleEn: "Do Not Turn Around",
        narrationMl: "ഞാൻ തിരിഞ്ഞു. കിടക്കയിൽ ആരുമില്ലായിരുന്നു. പിന്നെ എന്റെ പുറകിൽ ഒരു ശ്വാസം.",
        narrationEn: "I turned around. Nobody was on the bed. Then I felt a breath behind my neck.",
        visualPrompt:
          "terrified young Indian man frozen beside an old wooden bed in a dark ancestral room, shadowy hand emerging from darkness behind him, moonlight, cinematic photorealistic horror, extreme tension",
        cameraMotion: "ORBITAL",
        sfx: "impact",
      },
    ],
    loopMl: "ഇന്ന് രാത്രി... ആ കിടക്കയിൽ ഞാൻ മാത്രമല്ല ഉറങ്ങുന്നത്.",
    loopEn: "Tonight... I am not the only one sleeping in that bed.",
    loopNote: "Final whisper loops back to the opening warning and invites a second watch.",
    captionMl:
      "അമ്മ പറഞ്ഞത് കേൾക്കാത്തതിന്റെ ശിക്ഷ... 😨\n\nനിങ്ങൾ ആ മുറിയിൽ ഒറ്റയ്ക്ക് ഉറങ്ങുമോ? കമന്റിൽ പറയൂ 👇 (ധൈര്യമുള്ളവർ മാത്രം!)",
    captionEn:
      "The price of ignoring my mother's warning... 😨\n\nWould you sleep alone in that room? Comment below 👇 (only if you dare!)",
    retentionTips: [
      "Start with the bed and the warning in the first 3 seconds — instant threat.",
      "Use silence right before the final impact to spike completion rate.",
      "Reply to top comments with a creepy first-person voice to fuel the comment thread.",
    ],
  },
  tech: {
    title: "Will AI Replace You?",
    titleMl: "AI നിങ്ങളെ മാറ്റുമോ?",
    hookMl: "AI നിങ്ങളെ മാറ്റില്ല. എന്നാൽ AI ഉപയോഗിക്കുന്നവർ നിങ്ങളെ മാറ്റും.",
    hookEn: "AI will not replace you. But people using AI will.",
    hookVisual:
      "single young Indian professional standing between a glowing AI holographic interface and a dark office background, cyan rim light on their face, cinematic photorealistic, futuristic tech commercial",
    hookSfx: "impact",
    body: [
      {
        title: "AI എങ്ങനെ പഠിക്കുന്നു",
        titleEn: "How AI Learns",
        narrationMl: "AI ഒരു ജീനിയസ് അല്ല. അത് നാം നൽകിയ ഡാറ്റയിലെ പാറ്റേണുകൾ വളരെ വേഗം കണ്ടെത്തുന്നു.",
        narrationEn: "AI is not a genius. It simply finds patterns in data faster than any human can.",
        visualPrompt:
          "single young Indian data scientist watching glowing cyan neural network patterns reflect in glasses, dark modern control room, cinematic photorealistic, shallow depth of field",
        cameraMotion: "ZOOM_IN",
        sfx: "glitch",
      },
      {
        title: "ഒരിക്കലും മടുക്കാത്ത ജോലിക്കാരൻ",
        titleEn: "The Tireless Worker",
        narrationMl: "അത് ഉറങ്ങില്ല, മറക്കില്ല, ഒരിക്കലും മടുക്കില്ല. അതുകൊണ്ട് ആവർത്തിക്കുന്ന ജോലികൾ മാറുന്നു.",
        narrationEn: "It never sleeps, never forgets and never gets tired. Repetitive work is already changing hands.",
        visualPrompt:
          "single young woman in a modern Indian startup office reviewing AI dashboard screens at night, city lights through glass windows, cinematic photorealistic, teal and orange lighting",
        cameraMotion: "CINEMATIC_PAN",
        sfx: "whoosh",
      },
      {
        title: "പുതിയ അവസരങ്ങൾ",
        titleEn: "New Jobs Appear",
        narrationMl: "പക്ഷേ പുതിയ ജോലികളും ജനിക്കുന്നു: AI ഉപയോഗിച്ച് കഥ പറയുന്നവർ, ഡിസൈൻ ചെയ്യുന്നവർ, തീരുമാനമെടുക്കുന്നവർ.",
        narrationEn: "But new jobs are born too: people who direct AI to tell stories, design and make decisions.",
        visualPrompt:
          "single confident young Indian creator building a storyboard on a large holographic screen in a creative studio, warm practical lights, cinematic photorealistic, 85mm portrait lens",
        cameraMotion: "WARP",
        sfx: "riser",
      },
      {
        title: "നിങ്ങളുടെ അടുത്ത ചുവട്",
        titleEn: "Your Next Move",
        narrationMl: "ചോദ്യം AI നിങ്ങളുടെ ജോലി എടുക്കുമോ എന്നല്ല. നിങ്ങൾ AI-യെ കൂട്ടാളിയാക്കി എന്ത് സൃഷ്ടിക്കും എന്നാണ്.",
        narrationEn: "The question is not whether AI takes your job. It is what you will create with AI as your teammate.",
        visualPrompt:
          "single young Indian entrepreneur standing at a sunrise window with a tablet showing a glowing creative idea, confident expression, cinematic photorealistic, inspiring wide shot",
        cameraMotion: "ORBITAL",
        sfx: "sparkle",
      },
    ],
    loopMl: "AI നിങ്ങളെ മാറ്റില്ല. നിങ്ങൾ ഇന്ന് AI-യെ പഠിച്ചു തുടങ്ങിയാൽ, നാളെ നിങ്ങളാണ് മാറ്റുന്നവർ.",
    loopEn: "AI will not replace you. Start learning it today, and tomorrow you will be the one leading the change.",
    loopNote: "Ends by repeating the hook belief so the reel loops cleanly.",
    captionMl:
      "AI ജോലി എടുക്കുമോ? ചോദ്യം അതല്ല... 🤖\n\nനിങ്ങൾ ഇന്ന് ഏത് AI ടൂൾ ആണ് ഉപയോഗിക്കുന്നത്? കമന്റിൽ പറയൂ 👇",
    captionEn:
      "Will AI take your job? That is the wrong question... 🤖\n\nWhich AI tool are you learning right now? Comment below 👇",
    retentionTips: [
      "Lead with the contrarian one-liner so tech viewers stop to argue in the comments.",
      "Keep every scene under 6 seconds with a new visual metaphor.",
      "End with a question that makes viewers share their favourite AI tool.",
    ],
  },
  history: {
    title: "Kerala Ruled the Seas",
    titleMl: "കടൽ ഭരിച്ച കേരളം",
    hookMl: "ആയിരം വർഷം മുമ്പ് യൂറോപ്പിലെ രാജാക്കന്മാർ കേരളത്തിലെ കുരുമുളകിനായി കാത്തിരുന്നു.",
    hookEn: "A thousand years ago, kings across Europe waited for pepper from Kerala.",
    hookVisual:
      "ancient Kerala port at golden sunset, large wooden sailing ships anchored near a spice warehouse, workers carrying baskets of black pepper, cinematic photorealistic historical epic",
    hookSfx: "impact",
    body: [
      {
        title: "മുസിരിസ് തുറമുഖം",
        titleEn: "The Port of Muziris",
        narrationMl: "മുസിരിസ് തുറമുഖത്ത് റോമൻ, അറബി, ചൈനീസ് കപ്പലുകൾ ഒരേ തീരത്ത് നങ്കൂരമിട്ടു.",
        narrationEn: "At the port of Muziris, Roman, Arab and Chinese ships anchored on the very same coast.",
        visualPrompt:
          "ancient Muziris harbour in Kerala crowded with wooden sailing ships, stacks of spice sacks and clay amphorae on the dock, distant palms, cinematic photorealistic historical epic, wide shot",
        cameraMotion: "CINEMATIC_PAN",
        sfx: "whoosh",
      },
      {
        title: "കുരുമുളകിന്റെ സ്വർണ്ണം",
        titleEn: "Black Gold",
        narrationMl: "കേരളത്തിലെ കുരുമുളക് സ്വർണ്ണത്തേക്കാൾ വിലയുള്ളതായി മാറി. അതിനായി കടൽ കടന്ന് വ്യാപാരികൾ വന്നു.",
        narrationEn: "Kerala's black pepper became more precious than gold. Traders crossed oceans just to buy it.",
        visualPrompt:
          "close-up of weathered hands holding a handful of black peppercorns above a brass scale and spice baskets in an ancient Kerala warehouse, warm lantern light, cinematic photorealistic",
        cameraMotion: "ZOOM_IN",
        sfx: "thunder",
      },
      {
        title: "അറിവിന്റെ വ്യാപാരം",
        titleEn: "Trade Beyond Spices",
        narrationMl: "കുരുമുളകിനൊപ്പം ഭാഷയും ഗണിതവും നക്ഷത്രജ്ഞാനവും ഈ തീരത്തൂടെ ലോകത്തിലേക്ക് സഞ്ചരിച്ചു.",
        narrationEn: "Along with pepper, language, mathematics and astronomy travelled from this coast to the world.",
        visualPrompt:
          "ancient Kerala astronomer in traditional white attire studying stars with a brass instrument beside a moonlit wooden sailing ship, cinematic photorealistic historical epic, dramatic lighting",
        cameraMotion: "PAN_LEFT",
        sfx: "riser",
      },
      {
        title: "കടൽ നൽകിയ പാഠം",
        titleEn: "The Lesson of the Sea",
        narrationMl: "ലോകം കേരളത്തെ തേടി വന്നു, കാരണം നമ്മൾ കടലിനെ ഭയന്നില്ല. നമ്മൾ അതിനെ കൂട്ടുകാരനാക്കി.",
        narrationEn: "The world came looking for Kerala because we never feared the sea. We made it our partner.",
        visualPrompt:
          "silhouette of an ancient Kerala navigator standing at the bow of a wooden ship looking at a glowing sunrise over the Arabian Sea, cinematic photorealistic historical epic, heroic composition",
        cameraMotion: "ORBITAL",
        sfx: "chime",
      },
    ],
    loopMl: "ആയിരം വർഷം മുമ്പ് ലോകം നമ്മളെ തേടി വന്നു. ഇന്ന്... നമ്മൾ ലോകത്തെ തേടി പോകണം.",
    loopEn: "A thousand years ago the world came looking for us. Today... we must go looking for the world.",
    loopNote: "Bridges past and present, looping the hook's opening idea into a forward call.",
    captionMl:
      "കേരളത്തിന്റെ കുരുമുളക് ഒരിക്കൽ സ്വർണ്ണത്തേക്കാൾ വിലയുള്ളതായിരുന്നു! 🌶️🚢\n\nനിങ്ങൾക്ക് അറിയാമായിരുന്നോ മുസിരിസിനെക്കുറിച്ച്? കമന്റിൽ പറയൂ 👇",
    captionEn:
      "Kerala's black pepper was once worth more than gold! 🌶️🚢\n\nDid you know about the ancient port of Muziris? Comment below 👇",
    retentionTips: [
      "Open with a scale shock (Europe waiting on Kerala) to hook both Malayali pride and global viewers.",
      "Pair each narration beat with one clear historical object so viewers can follow without reading.",
      "Close with a present-day parallel to boost shares and saves.",
    ],
  },
};

const DEFAULT_POSTING_TIMES: ViralPostingTip[] = [
  {
    day: "Monday – Friday",
    time: "7:30 PM – 9:30 PM",
    timezone: "IST",
    why: "Post-dinner scroll peak for Malayalam audiences; story reels get high completion and save rates.",
  },
  {
    day: "Saturday – Sunday",
    time: "11:00 AM – 1:00 PM",
    timezone: "IST",
    why: "Weekend leisure browsing lifts shares and sends among friends and family.",
  },
  {
    day: "Daily",
    time: "9:30 PM – 11:00 PM",
    timezone: "IST",
    why: "Late-night window for suspense, horror and motivational stories — viewers watch longer.",
  },
];

const COMMON_RETENTION_TIPS = [
  "Keep the mandatory hook inside the first 3 seconds with movement and on-screen text.",
  "Change the visual every 4–6 seconds to keep the scroll-stop momentum.",
  "End on a loopable line and pin a comment question to boost engagement.",
];

function cleanText(input: unknown, maxLen = 500): string {
  if (typeof input !== "string") return "";
  return input.replace(/\s+/g, " ").trim().slice(0, maxLen);
}

function appendSentence(base: string, extra: string): string {
  const a = cleanText(base, 700);
  const b = cleanText(extra, 300);
  if (!b) return a;
  if (!a) return b;
  return a.includes(b) ? a : `${a} ${b}`;
}

function parseJsonObject(text: string): any | null {
  if (!text || typeof text !== "string") return null;
  const stripped = text.replace(/```(?:json)?/gi, "").trim();
  const start = stripped.indexOf("{");
  const end = stripped.lastIndexOf("}");
  if (start < 0 || end <= start) return null;
  const candidate = stripped.slice(start, end + 1);
  try {
    return JSON.parse(candidate);
  } catch {
    // Sometimes models add trailing commas; try a conservative cleanup.
    try {
      return JSON.parse(candidate.replace(/,\s*([}\]])/g, "$1"));
    } catch {
      return null;
    }
  }
}

function normalizeLanguage(language: ViralLanguage, raw: any, fieldBase: "narration" | "subtitle"): { ml: string; en: string } {
  const ml = cleanText(raw?.[`${fieldBase}Ml`] ?? raw?.[`${fieldBase}ML`] ?? raw?.malayalam, 380);
  const en = cleanText(raw?.[`${fieldBase}En`] ?? raw?.[`${fieldBase}EN`] ?? raw?.english, 380);
  if (ml && en) return { ml, en };
  if (ml) return { ml, en: ml };
  if (en) return { ml: en, en };
  return { ml: "", en: "" };
}

function buildPhotorealPrompt(rawPrompt: unknown, fallbackVisual: string, topic: string, aspectRatio: "16:9" | "9:16"): string {
  let promptText = cleanText(rawPrompt, 520) || fallbackVisual;
  if (!/photoreal|cinematic|4k/i.test(promptText)) {
    promptText += ", cinematic photorealistic still, solo subject, dramatic lighting, shallow depth of field, ultra-detailed 4K";
  }
  if (!/no text|no watermark/i.test(promptText)) {
    promptText += ", no text, no watermark";
  }
  promptText +=
    aspectRatio === "9:16"
      ? ", vertical 9:16 composition, clean negative space for captions"
      : ", widescreen 16:9 cinematic composition";
  // Keep non-ASCII prompts out of the image model; the scene prompt is already genre-specific.
  if (topic && /^[\x20-\x7E]+$/.test(topic) && !promptText.toLowerCase().includes(topic.toLowerCase())) {
    promptText += `, inspired by: ${topic.slice(0, 110)}`;
  }
  return promptText.slice(0, 820);
}

function normalizeHashtags(raw: unknown, genre: ViralGenreDefinition, topic: string): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  const push = (value: unknown) => {
    if (typeof value !== "string") return;
    const tokens = value.split(/[\s,]+/).map((t) => t.trim()).filter(Boolean);
    for (const token of tokens) {
      const cleaned = token.replace(/^#+/, "").replace(/[^\p{L}\p{N}_]/gu, "");
      if (!cleaned) continue;
      const tag = `#${cleaned}`;
      const key = tag.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      out.push(tag);
    }
  };

  if (Array.isArray(raw)) raw.forEach(push);
  else push(raw);

  for (const tag of genre.hashtags) {
    if (out.length >= 14) break;
    push(tag);
  }
  return out.slice(0, 15);
}

function normalizePostingTimes(raw: any): ViralPostingTip[] {
  const output: ViralPostingTip[] = [];
  const pushTip = (day: unknown, time: unknown, timezone: unknown, why: unknown) => {
    const d = cleanText(day, 50) || "Best window";
    const t = cleanText(time, 40);
    if (!t) return;
    output.push({
      day: d,
      time: t,
      timezone: cleanText(timezone, 16) || "IST",
      why: cleanText(why, 180) || "High scrolling window for Malayalam and English short-form viewers.",
    });
  };

  if (Array.isArray(raw)) {
    for (const item of raw) {
      if (typeof item === "string") {
        pushTip("Recommended slot", cleanText(item, 80), "IST", "");
      } else if (item && typeof item === "object") {
        pushTip(item.day ?? item.label, item.time ?? item.window ?? item.slot, item.timezone ?? item.tz, item.why ?? item.reason ?? item.tip);
      }
    }
  }

  if (output.length === 0) return DEFAULT_POSTING_TIMES.map((t) => ({ ...t }));
  return output.slice(0, 4);
}

function normalizeRetentionTips(raw: unknown, fallback: string[]): string[] {
  const list: string[] = [];
  if (Array.isArray(raw)) {
    for (const item of raw) {
      const t = cleanText(item, 200);
      if (t && !list.includes(t)) list.push(t);
    }
  } else if (typeof raw === "string") {
    const parts = raw.split(/\n|•|\|/).map((s) => cleanText(s, 200)).filter(Boolean);
    for (const p of parts) if (!list.includes(p)) list.push(p);
  }
  for (const tip of fallback) if (list.length < 5 && !list.includes(tip)) list.push(tip);
  return list.slice(0, 5);
}

function normalizeCameraMotion(value: unknown, fallback: ViralCameraMotion): ViralCameraMotion {
  const key = String(value || "").toUpperCase().replace(/[^A-Z_]/g, "");
  return (SCENE_MOTIONS as string[]).includes(key) ? (key as ViralCameraMotion) : fallback;
}

function normalizeSfx(value: unknown, fallback: ViralSfx): ViralSfx {
  const key = String(value || "").toLowerCase().trim();
  return ALLOWED_SFX.has(key as ViralSfx) ? (key as ViralSfx) : fallback;
}

function buildFallbackScenes(
  genre: ViralGenreDefinition,
  story: FallbackStory,
  topic: string,
  aspectRatio: "16:9" | "9:16",
  language: ViralLanguage
): { hookScene: ViralSceneDraft; bodyScenes: ViralSceneDraft[] } {
  const hookScene: ViralSceneDraft = {
    sceneIndex: 1,
    title: `HOOK · ${language === "english" ? story.title : story.titleMl}`,
    durationSec: 3,
    isHook: true,
    narrationMl: story.hookMl,
    narrationEn: story.hookEn,
    subtitleMl: story.hookMl,
    subtitleEn: story.hookEn,
    visualPrompt: buildPhotorealPrompt(story.hookVisual, story.hookVisual, topic, aspectRatio),
    cameraMotion: "WARP",
    sfx: story.hookSfx,
    moodColorHex: genre.accentHex,
  };

  const bodyScenes: ViralSceneDraft[] = story.body.map((scene, idx) => ({
    sceneIndex: idx + 2,
    title: language === "english" ? scene.titleEn || scene.title : scene.title,
    durationSec: 4.8,
    isHook: false,
    narrationMl: scene.narrationMl,
    narrationEn: scene.narrationEn,
    subtitleMl: scene.narrationMl,
    subtitleEn: scene.narrationEn,
    visualPrompt: buildPhotorealPrompt(scene.visualPrompt, scene.visualPrompt, topic, aspectRatio),
    cameraMotion: scene.cameraMotion || SCENE_MOTIONS[(idx + 1) % SCENE_MOTIONS.length],
    sfx: scene.sfx || genre.sfxSequence[(idx + 1) % genre.sfxSequence.length],
    moodColorHex: genre.accentHex,
  }));

  return { hookScene, bodyScenes };
}

function fitSceneDurations(scenes: ViralSceneDraft[], targetDurationSec: number): void {
  const target = Math.min(30, Math.max(12, Number.isFinite(targetDurationSec) ? targetDurationSec : 24));
  const body = scenes.filter((s) => !s.isHook);
  if (body.length === 0) return;
  const bodyTotal = body.reduce((sum, s) => sum + s.durationSec, 0);
  const desiredBody = Math.max(body.length * 3.2, target - 3);
  if (bodyTotal > desiredBody) {
    const factor = desiredBody / bodyTotal;
    body.forEach((s) => {
      s.durationSec = Math.max(3.2, s.durationSec * factor);
    });
  } else if (bodyTotal < desiredBody && bodyTotal < target - 4) {
    const extra = Math.min(desiredBody - bodyTotal, body.length * 2.2);
    body.forEach((s) => {
      s.durationSec = Math.min(8, s.durationSec + extra / body.length);
    });
  }
  // Absolute cap: 30 seconds total.
  const total = scenes.reduce((sum, s) => sum + s.durationSec, 0);
  if (total > 30) {
    const bodySum = body.reduce((sum, s) => sum + s.durationSec, 0);
    const allowed = Math.max(body.length * 2.6, 30 - 3);
    const factor = bodySum > 0 ? allowed / bodySum : 1;
    body.forEach((s) => {
      s.durationSec = Math.max(2.6, s.durationSec * factor);
    });
  }
  scenes.forEach((s) => {
    s.durationSec = Math.round((s.isHook ? 3 : Math.max(2.6, Math.min(15, s.durationSec))) * 10) / 10;
  });
}

function buildDynamicStoryFromTopic(
  rawTopic: string,
  genre: ViralGenreDefinition
): FallbackStory {
  const cleanTopic = cleanText(rawTopic, 140) || genre.defaultPrompt;
  const shortTitle = cleanTopic.split(/[.,!?]/)[0].slice(0, 42).trim() || genre.defaultTitle;
  const isAscii = /^[\x20-\x7E]+$/.test(cleanTopic);
  const visualCore = isAscii ? cleanTopic : `${genre.label} scene inspired by Kerala cinema`;
  return {
    title: shortTitle,
    titleMl: isAscii ? shortTitle : cleanTopic.slice(0, 32),
    hookMl: isAscii
      ? `${shortTitle} — നിങ്ങൾ ഇതുവരെ കാണാത്ത കാഴ്ച!`
      : `${cleanTopic.slice(0, 60)} — തുടക്കം തന്നെ ഗംഭീരം!`,
    hookEn: `${shortTitle} — a cinematic moment you haven't seen before.`,
    hookVisual: `${visualCore}, dramatic wide establishing shot, natural Kerala lighting, crisp photorealistic 35mm cinema still, vibrant color contrast, shallow depth of field`,
    hookSfx: "impact",
    body: [
      {
        title: "നിർമ്മിതി",
        titleEn: "Close-Up Detail",
        narrationMl: "ഓരോ ചെറിയ വിശദാംശവും ഇതിൽ ജീവൻ തുടിക്കുന്നു.",
        narrationEn: "Every physical detail comes alive with razor-sharp realism.",
        visualPrompt: `extreme close-up hero detail shot of ${visualCore}, crisp surface textures, dramatic natural rim light, volumetric atmosphere, photorealistic cinema frame`,
        cameraMotion: "ZOOM_IN",
        sfx: "whoosh",
      },
      {
        title: "ചലനം",
        titleEn: "Motion & Atmosphere",
        narrationMl: "വെളിച്ചവും നിഴലും മഴയും ചേരുമ്പോൾ ദൃശ്യം കൂടുതൽ മനോഹരമാകുന്നു.",
        narrationEn: "Light, motion, and atmosphere collide in one unforgettable frame.",
        visualPrompt: `dynamic low-angle tracking shot of ${visualCore}, rich atmospheric depth, glistening reflections, cinematic natural lighting, photorealistic 8K film still`,
        cameraMotion: "CINEMATIC_PAN",
        sfx: "thunder",
      },
      {
        title: "അവസാന രംഗം",
        titleEn: "Grand Finale",
        narrationMl: "ഇതാണ് യഥാർത്ഥ സിനിമയുടെ ആവേശം!",
        narrationEn: "Pure cinematic impact from the very first second to the last.",
        visualPrompt: `epic wide finale reveal of ${visualCore}, golden-teal dramatic cinema lighting, crisp focus, high contrast natural film look, photorealistic masterpiece`,
        cameraMotion: "ORBITAL",
        sfx: "impact",
      },
    ],
    loopMl: "വീണ്ടും കാണാൻ തോന്നുന്ന ഈ ദൃശ്യം ഇഷ്ടമായോ?",
    loopEn: "Replay it once more — notice every detail.",
    loopNote: "Loops smoothly back to the opening establishing shot of the user's prompt.",
    captionMl: `${shortTitle} 🔥\n\nഈ വീഡിയോ എങ്ങനെയുണ്ട്? കമന്റിൽ പറയൂ 👇`,
    captionEn: `${shortTitle} 🔥\n\nWhat should we create next? Drop your prompt below 👇`,
    retentionTips: [
      "Open immediately with the highest-impact wide frame.",
      "Sync crisp SFX hits to each of the 4 scene transitions.",
      "Keep subtitles centered in the lower safe zone with high contrast.",
    ],
  };
}

function buildFallbackPlan(params: {
  genre: ViralGenreDefinition;
  language: ViralLanguage;
  topic: string;
  titleOverride: string;
  targetDurationSec: number;
  aspectRatio: "16:9" | "9:16";
  fallbackReason?: string;
}): ViralStoryPlan {
  const { genre, language, topic, titleOverride, targetDurationSec, aspectRatio } = params;
  const trimmedTopic = cleanText(topic, 220);
  const hasCustomTopic =
    Boolean(trimmedTopic) &&
    trimmedTopic.toLowerCase() !== genre.defaultPrompt.toLowerCase();
  const story = hasCustomTopic
    ? buildDynamicStoryFromTopic(trimmedTopic, genre)
    : FALLBACK_STORIES[genre.id];
  const { hookScene, bodyScenes } = buildFallbackScenes(genre, story, topic, aspectRatio, language);
  const scenes = [hookScene, ...bodyScenes];
  fitSceneDurations(scenes, targetDurationSec);

  const last = scenes[scenes.length - 1];
  last.narrationMl = appendSentence(last.narrationMl, story.loopMl);
  last.narrationEn = appendSentence(last.narrationEn, story.loopEn);
  last.subtitleMl = appendSentence(last.subtitleMl, story.loopMl);
  last.subtitleEn = appendSentence(last.subtitleEn, story.loopEn);

  const hookMl = story.hookMl;
  const hookEn = story.hookEn;
  const hookText = language === "english" ? hookEn : hookMl;
  const hashtags = normalizeHashtags([], genre, topic);
  const bestPostingTimes = normalizePostingTimes(null);
  const captionMl = story.captionMl;
  const captionEn = story.captionEn;
  const caption = language === "english" ? captionEn : language === "malayalam" ? captionMl : `${captionMl}\n\n${captionEn}`;
  const title = titleOverride || story.title;
  const plannerModel = "viral-genre-fallback-v1";

  return {
    success: true,
    title,
    titleMl: story.titleMl,
    genre: genre.id,
    genreLabel: genre.label,
    genreLabelMl: genre.labelMl,
    language,
    targetDurationSec: sceneTotal(scenes),
    aspectRatio,
    hook: {
      text: hookText,
      textMl: hookMl,
      textEn: hookEn,
      durationSec: 3,
      reason:
        "Pattern interrupt: opens mid-tension with a concrete image and an unanswered question so viewers stop scrolling within 3 seconds.",
    },
    loopEnding: {
      textMl: story.loopMl,
      textEn: story.loopEn,
      note: story.loopNote,
    },
    scenes,
    caption,
    captionMl,
    captionEn,
    hashtags,
    captionWithHashtags: `${caption}\n\n${hashtags.join(" ")}`,
    bestPostingTimes,
    bestPostingTimeTip: `${bestPostingTimes[0].day} · ${bestPostingTimes[0].time} ${bestPostingTimes[0].timezone}`,
    retentionTips: normalizeRetentionTips(story.retentionTips, COMMON_RETENTION_TIPS),
    bgmMood: genre.bgmMood,
    sfxPlan: Array.from(new Set(scenes.map((s) => s.sfx).filter((s) => s !== "none"))),
    accentHex: genre.accentHex,
    provider: "local-viral-engine",
    model: plannerModel,
    plannerModel,
    usedFallback: true,
    aiAvailable: false,
    fallbackReason: params.fallbackReason || "AI provider unavailable; used the built-in viral genre engine.",
    createdAt: new Date().toISOString(),
  };
}

function sceneTotal(scenes: ViralSceneDraft[]): number {
  return Math.round(scenes.reduce((sum, s) => sum + s.durationSec, 0) * 10) / 10;
}

function buildSystemPrompt(): string {
  return [
    "You are an elite Instagram Reels viral storyteller and retention strategist for Malayalam and English audiences.",
    "You write scroll-stopping short-form stories that hold attention from second one and loop seamlessly.",
    "Every story MUST begin with a mandatory 3-second opening hook: a pattern interrupt with a concrete image, tension or a bold claim.",
    "Use emotionally engaging pacing: one idea per scene, short spoken lines, a rising open loop, and a final line that calls back to the hook so the reel loops.",
    "Return ONLY valid JSON. No markdown fences, no commentary.",
  ].join(" ");
}

function buildUserPrompt(args: {
  genre: ViralGenreDefinition;
  language: ViralLanguage;
  topic: string;
  titleOverride: string;
  targetDurationSec: number;
  aspectRatio: "16:9" | "9:16";
}): string {
  const { genre, language, topic, titleOverride, targetDurationSec, aspectRatio } = args;
  const visualStyle =
    aspectRatio === "9:16"
      ? "vertical 9:16 composition, solo subject, clean negative space for captions"
      : "widescreen 16:9 cinematic composition, solo subject";
  return `Create an Instagram Viral Story Reel plan.
Genre: ${genre.label} (${genre.labelMl})
Language mix: Malayalam + English (always provide BOTH narrationMl and narrationEn, plus subtitleMl and subtitleEn).
Requested viewer language: ${language}
Story topic / prompt: ${topic}
${titleOverride ? `Preferred working title: ${titleOverride}` : ""}
Target total duration: about ${targetDurationSec} seconds (must be <= 30 seconds, 4 to 6 scenes).
Aspect ratio: ${aspectRatio}

MANDATORY RULES:
1. The first scene is a 3-second scroll-stopping hook (isHook: true, durationSec: 3) and its narration must be speakable in about 3 seconds (under ~12 words in English / ~14 words in Malayalam). It must create immediate curiosity or tension.
2. Provide 3 to 5 more scenes (each 3.5–7 seconds) with a rising emotional arc, one beat per scene, natural spoken narration (no camera directions, no bracketed labels, no speaker names), and matching subtitles (subtitle can equal narration).
3. Each scene visualPrompt must describe ONE cinematic photorealistic still: either a solo subject or a scenic establishing shot, with lighting and mood; include "${visualStyle}", "photorealistic", "no text, no watermark".
4. Final scene must end with a loopable line that connects back to the opening hook / opening image or idea so replay feels intentional.
5. Caption: write an engaging Instagram caption in the viewer language (with a CTA question). For bilingual, give Malayalam first + English. Keep hashtags OUT of the caption field and list them separately.
6. Hashtags: 10–15 relevant viral + niche hashtags (with #), mixing Malayalam and English reach tags, NO spaces inside a hashtag.
7. Best posting times: give 3 specific day/time windows with timezone IST and a short reason each.
8. sfx per scene must be one of: "whoosh", "impact", "riser", "heartbeat", "glitch", "chime", "thunder", "sparkle", "none".

Return JSON exactly in this shape:
{
  "title": "short English title",
  "titleMl": "short Malayalam title",
  "hook": {
    "textMl": "3-second hook in Malayalam",
    "textEn": "3-second hook in English",
    "reason": "why this stops the scroll in 3 seconds",
    "visualPrompt": "photorealistic vertical hook visual"
  },
  "scenes": [
    {
      "title": "short scene title",
      "durationSec": 3,
      "isHook": true,
      "narrationMl": "Malayalam voiceover line",
      "narrationEn": "English voiceover line",
      "subtitleMl": "Malayalam subtitle line",
      "subtitleEn": "English subtitle line",
      "visualPrompt": "solo subject or scenic photorealistic shot, lighting, mood, ${visualStyle}, no text, no watermark",
      "cameraMotion": "WARP",
      "sfx": "impact"
    }
  ],
  "loopEnding": {
    "textMl": "loopable final Malayalam line",
    "textEn": "loopable final English line",
    "note": "how it loops back to the hook"
  },
  "caption": "primary caption in viewer language",
  "captionMl": "Malayalam caption with CTA question",
  "captionEn": "English caption with CTA question",
  "hashtags": ["#Tag1", "#Tag2"],
  "bestPostingTimes": [
    {"day": "Monday – Friday", "time": "7:30 PM – 9:30 PM", "timezone": "IST", "why": "short reason"}
  ],
  "retentionTips": ["tip 1", "tip 2", "tip 3"],
  "bgmMood": "tension",
  "sfxPlan": ["impact", "heartbeat", "whoosh", "riser"]
}`;
}

function normalizeAiPlan(
  raw: any,
  args: {
    genre: ViralGenreDefinition;
    language: ViralLanguage;
    topic: string;
    titleOverride: string;
    targetDurationSec: number;
    aspectRatio: "16:9" | "9:16";
    provider: string;
    model: string;
    fallbackOccurred: boolean;
  }
): ViralStoryPlan | null {
  if (!raw || typeof raw !== "object") return null;
  const { genre, language, topic, titleOverride, targetDurationSec, aspectRatio } = args;
  const story = FALLBACK_STORIES[genre.id];
  const rawScenes: any[] = Array.isArray(raw.scenes) ? raw.scenes.slice(0, 7) : [];
  if (rawScenes.length === 0) return null;

  const rawHook = raw.hook && typeof raw.hook === "object" ? raw.hook : { text: cleanText(raw.hook, 280) };
  const firstRaw = rawScenes[0] || {};
  const firstNarr = normalizeLanguage(language, firstRaw, "narration");
  const hookMlProbe = cleanText(rawHook.textMl || rawHook.text, 120).slice(0, 18);
  const hookEnProbe = cleanText(rawHook.textEn || rawHook.text, 120).slice(0, 18);
  const firstMatchesHook =
    (Boolean(hookMlProbe) && firstNarr.ml.includes(hookMlProbe)) ||
    (Boolean(hookEnProbe) && firstNarr.en.includes(hookEnProbe));
  const firstLooksHook =
    firstRaw.isHook === true ||
    (Number.isFinite(Number(firstRaw.durationSec)) && Number(firstRaw.durationSec) <= 3.3) ||
    firstMatchesHook;

  const rawHookMl =
    cleanText(rawHook.textMl, 320) ||
    cleanText(rawHook.text, 320) ||
    (firstLooksHook ? firstNarr.ml : "");
  const rawHookEn =
    cleanText(rawHook.textEn, 320) ||
    cleanText(rawHook.text, 320) ||
    (firstLooksHook ? firstNarr.en : "");
  const hookMl = rawHookMl || rawHookEn || story.hookMl;
  const hookEn = rawHookEn || rawHookMl || story.hookEn;

  let hookScene: ViralSceneDraft;
  let bodyRaw: any[];

  if (firstLooksHook) {
    const subtitle = normalizeLanguage(language, firstRaw, "subtitle");
    hookScene = {
      sceneIndex: 1,
      title:
        (language === "english" ? cleanText(firstRaw.titleEn, 90) || cleanText(firstRaw.title, 90) : cleanText(firstRaw.title, 90)) ||
        `HOOK · ${(language === "english" ? cleanText(raw.titleEn, 60) || cleanText(raw.title, 60) : cleanText(raw.titleMl, 60)) || (language === "english" ? story.title : story.titleMl)}`,
      durationSec: 3,
      isHook: true,
      narrationMl: firstNarr.ml || hookMl,
      narrationEn: firstNarr.en || hookEn,
      subtitleMl: subtitle.ml || firstNarr.ml || hookMl,
      subtitleEn: subtitle.en || firstNarr.en || hookEn,
      visualPrompt: buildPhotorealPrompt(
        rawHook.visualPrompt || firstRaw.visualPrompt,
        story.hookVisual,
        topic,
        aspectRatio
      ),
      cameraMotion: normalizeCameraMotion(firstRaw.cameraMotion, "WARP"),
      sfx: normalizeSfx(firstRaw.sfx, story.hookSfx),
      moodColorHex: genre.accentHex,
    };
    bodyRaw = rawScenes.slice(1);
  } else {
    hookScene = {
      sceneIndex: 1,
      title: `HOOK · ${(language === "english" ? cleanText(raw.titleEn, 60) || cleanText(raw.title, 60) || story.title : cleanText(raw.titleMl, 60) || story.titleMl)}`,
      durationSec: 3,
      isHook: true,
      narrationMl: hookMl,
      narrationEn: hookEn,
      subtitleMl: hookMl,
      subtitleEn: hookEn,
      visualPrompt: buildPhotorealPrompt(
        rawHook.visualPrompt || firstRaw.visualPrompt,
        story.hookVisual,
        topic,
        aspectRatio
      ),
      cameraMotion: "WARP",
      sfx: story.hookSfx,
      moodColorHex: genre.accentHex,
    };
    bodyRaw = rawScenes;
  }

  const bodyScenes: ViralSceneDraft[] = [];
  for (let i = 0; i < bodyRaw.length && bodyScenes.length < 5; i++) {
    const item = bodyRaw[i] || {};
    const narr = normalizeLanguage(language, item, "narration");
    const sub = normalizeLanguage(language, item, "subtitle");
    const fallbackScene = story.body[bodyScenes.length % story.body.length];
    const narrationMl = narr.ml || narr.en || fallbackScene.narrationMl;
    const narrationEn = narr.en || narr.ml || fallbackScene.narrationEn;
    if (!narrationMl && !narrationEn) continue;
    const rawDur = Number(item.durationSec);
    const durationSec = Number.isFinite(rawDur) && rawDur > 0 ? Math.max(3.2, Math.min(8, rawDur)) : 5;
    bodyScenes.push({
      sceneIndex: bodyScenes.length + 2,
      title:
        (language === "english" ? cleanText(item.titleEn, 90) || cleanText(item.title, 90) : cleanText(item.title, 90)) ||
        (language === "english" ? fallbackScene.titleEn || fallbackScene.title : fallbackScene.title),
      durationSec,
      isHook: false,
      narrationMl,
      narrationEn,
      subtitleMl: sub.ml || narrationMl,
      subtitleEn: sub.en || narrationEn,
      visualPrompt: buildPhotorealPrompt(
        item.visualPrompt,
        fallbackScene.visualPrompt,
        topic,
        aspectRatio
      ),
      cameraMotion: normalizeCameraMotion(
        item.cameraMotion,
        SCENE_MOTIONS[(bodyScenes.length + 1) % SCENE_MOTIONS.length]
      ),
      sfx: normalizeSfx(item.sfx, genre.sfxSequence[(bodyScenes.length + 1) % genre.sfxSequence.length]),
      moodColorHex: genre.accentHex,
    });
  }

  if (bodyScenes.length === 0) return null;
  // Keep at least 3 body beats when the model returned only 1–2, by borrowing fallback beats.
  if (bodyScenes.length < 2) {
    for (let j = bodyScenes.length; j < 2; j++) {
      const fb = story.body[j % story.body.length];
      bodyScenes.push({
        sceneIndex: j + 2,
        title: language === "english" ? fb.titleEn || fb.title : fb.title,
        durationSec: 4.8,
        isHook: false,
        narrationMl: fb.narrationMl,
        narrationEn: fb.narrationEn,
        subtitleMl: fb.narrationMl,
        subtitleEn: fb.narrationEn,
        visualPrompt: buildPhotorealPrompt(fb.visualPrompt, fb.visualPrompt, topic, aspectRatio),
        cameraMotion: fb.cameraMotion,
        sfx: fb.sfx,
        moodColorHex: genre.accentHex,
      });
    }
  }

  const scenes = [hookScene, ...bodyScenes];
  fitSceneDurations(scenes, targetDurationSec);

  const rawLoop = raw.loopEnding && typeof raw.loopEnding === "object" ? raw.loopEnding : {};
  const loopMl =
    cleanText(rawLoop.textMl, 300) || cleanText(rawLoop.text, 300) || cleanText(rawLoop.malayalam, 300) || story.loopMl;
  const loopEn =
    cleanText(rawLoop.textEn, 300) || cleanText(rawLoop.text, 300) || cleanText(rawLoop.english, 300) || story.loopEn;
  const loopNote = cleanText(rawLoop.note ?? rawLoop.reason, 200) || story.loopNote;

  const last = scenes[scenes.length - 1];
  last.narrationMl = appendSentence(last.narrationMl, loopMl);
  last.narrationEn = appendSentence(last.narrationEn, loopEn);
  last.subtitleMl = appendSentence(last.subtitleMl, loopMl);
  last.subtitleEn = appendSentence(last.subtitleEn, loopEn);

  const captionMl =
    cleanText(raw.captionMl, 700) ||
    (language !== "english" ? cleanText(raw.caption, 700) : "") ||
    story.captionMl;
  const captionEn =
    cleanText(raw.captionEn, 700) ||
    (language === "english" ? cleanText(raw.caption, 700) : "") ||
    story.captionEn;
  const caption =
    language === "english"
      ? captionEn
      : language === "malayalam"
      ? captionMl
      : cleanText(raw.caption, 700) && /[\u0D00-\u0D7F]/.test(cleanText(raw.caption, 700))
      ? cleanText(raw.caption, 700)
      : `${captionMl}\n\n${captionEn}`;

  const hashtags = normalizeHashtags(raw.hashtags ?? raw.tags, genre, topic);
  const bestPostingTimes = normalizePostingTimes(raw.bestPostingTimes ?? raw.postingTimes);
  const retentionTips = normalizeRetentionTips(raw.retentionTips ?? raw.tips, [...story.retentionTips, ...COMMON_RETENTION_TIPS]);
  const titleMl = cleanText(raw.titleMl, 90) || story.titleMl;
  const title = titleOverride || cleanText(raw.title, 110) || story.title;
  const hookText = language === "english" ? hookEn : hookMl;
  const bgmMood = cleanText(raw.bgmMood, 32) || genre.bgmMood;

  return {
    success: true,
    title,
    titleMl,
    genre: genre.id,
    genreLabel: genre.label,
    genreLabelMl: genre.labelMl,
    language,
    targetDurationSec: sceneTotal(scenes),
    aspectRatio,
    hook: {
      text: hookText,
      textMl: hookMl,
      textEn: hookEn,
      durationSec: 3,
      reason:
        cleanText(rawHook.reason, 240) ||
        "Pattern interrupt: opens mid-tension with concrete imagery so viewers stop scrolling within 3 seconds.",
    },
    loopEnding: { textMl: loopMl, textEn: loopEn, note: loopNote },
    scenes,
    caption,
    captionMl,
    captionEn,
    hashtags,
    captionWithHashtags: `${caption}\n\n${hashtags.join(" ")}`,
    bestPostingTimes,
    bestPostingTimeTip: `${bestPostingTimes[0].day} · ${bestPostingTimes[0].time} ${bestPostingTimes[0].timezone}`,
    retentionTips,
    bgmMood,
    sfxPlan: Array.from(new Set(scenes.map((s) => s.sfx).filter((s) => s !== "none"))),
    accentHex: genre.accentHex,
    provider: args.provider,
    model: args.model,
    plannerModel: args.model,
    usedFallback: false,
    aiAvailable: true,
    createdAt: new Date().toISOString(),
  };
}

/**
 * Plans a viral Instagram storytelling reel. Always resolves: if AI is not
 * configured or returns unusable output, a deterministic genre fallback is used.
 */
export async function planViralStory(input: PlanViralStoryInput): Promise<ViralStoryPlan> {
  const genre = resolveViralGenre(input.genre);
  const language = resolveViralLanguage(input.language);
  const aspectRatio = input.aspectRatio === "9:16" ? "9:16" : "16:9";
  const targetDurationSec = Math.min(30, Math.max(12, Number(input.targetDurationSec) || 24));
  const titleOverride = cleanText(input.title, 110);
  const topic = cleanText(input.prompt, 700) || genre.defaultPrompt;

  let rawText = "";
  let provider = "aiProviderManager";
  let model = "viral-story-strategist";
  let aiAvailable = false;
  let fallbackOccurred = false;
  let fallbackReason = "AI provider returned no usable story plan; used the built-in viral genre engine.";

  try {
    const inference = await aiProviderManager.executeInference({
      prompt: buildUserPrompt({ genre, language, topic, titleOverride, targetDurationSec, aspectRatio }),
      systemPrompt: buildSystemPrompt(),
      temperature: 0.78,
      maxTokens: 3200,
    });

    provider = inference.providerUsed || provider;
    model = inference.model || model;
    fallbackOccurred = Boolean(inference.fallbackOccurred);
    aiAvailable = inference.available !== false;
    rawText = typeof inference.text === "string" ? inference.text : "";
    if (inference.available === false) {
      fallbackReason = inference.error
        ? `AI provider unavailable: ${String(inference.error).slice(0, 140)}`
        : "AI provider unavailable; used the built-in viral genre engine.";
    }
  } catch (err: any) {
    fallbackReason = `AI provider error: ${String(err?.message || err).slice(0, 140)}`;
  }

  if (aiAvailable && rawText.trim()) {
    const parsed = parseJsonObject(rawText);
    if (parsed) {
      const normalized = normalizeAiPlan(parsed, {
        genre,
        language,
        topic,
        titleOverride,
        targetDurationSec,
        aspectRatio,
        provider,
        model,
        fallbackOccurred,
      });
      if (normalized) {
        // If the provider manager fell back internally to a local fallback response, mark it clearly.
        if (fallbackOccurred) {
          normalized.fallbackReason = "Primary provider failed; aiProviderManager fallback response used.";
        }
        return normalized;
      }
      fallbackReason = "AI response did not follow the viral story JSON schema; used the built-in viral genre engine.";
    } else {
      fallbackReason = "AI response was not valid JSON; used the built-in viral genre engine.";
    }
  }

  return buildFallbackPlan({
    genre,
    language,
    topic,
    titleOverride,
    targetDurationSec,
    aspectRatio,
    fallbackReason,
  });
}
