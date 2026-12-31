export type ActionStyleId =
  | "mass_rain_fire"
  | "neon_gangster"
  | "dark_mythology"
  | "scifi_cyber";

export type ActionColorGrade =
  | "teal_orange"
  | "noir_contrast"
  | "golden_fire"
  | "cyber_neon";

export type ActionSfxCue =
  | "thunder"
  | "sword_impact"
  | "punch_impact"
  | "bass_drop"
  | "fire_whoosh"
  | "riser"
  | "impact"
  | "whoosh";

export type ActionEffectKind =
  | "impact_shake"
  | "speed_ramp"
  | "rain_fire"
  | "flash_cut"
  | "slow_mo_zoom";

export interface ActionStylePreset {
  id: ActionStyleId;
  label: string;
  mlLabel: string;
  tagline: string;
  accentHex: string;
  secondaryHex: string;
  grade: ActionColorGrade;
  defaultAnchor: string;
  defaultPrompt: string;
  rain: boolean;
  embers: boolean;
  flare: boolean;
  letterbox: boolean;
  shakeIntensity: number;
  speedRamp: boolean;
}

export interface ActionReelMeta {
  styleId: ActionStyleId;
  grade: ActionColorGrade;
  characterAnchor: string;
  rain: boolean;
  embers: boolean;
  flare: boolean;
  letterbox: boolean;
  shakeIntensity: number;
  speedRamp: boolean;
}

export const ACTION_STYLE_PRESETS: Record<ActionStyleId, ActionStylePreset> = {
  mass_rain_fire: {
    id: "mass_rain_fire",
    label: "Mass Action Hero — Rain & Fire",
    mlLabel: "മാസ് ആക്ഷൻ (മഴയും തീയും)",
    tagline: "Teal & orange blockbuster entry, heavy rain & glowing fire embers",
    accentHex: "#f97316",
    secondaryHex: "#06b6d4",
    grade: "teal_orange",
    defaultAnchor:
      "rugged South Indian male action hero in his 30s, thick trimmed beard, wet windswept dark hair, wearing a soaked matte-black tactical jacket over a dark charcoal henley, intense fierce eyes, cinematic rim lighting from amber fire and cool rain",
    defaultPrompt:
      "രാത്രി മഴയത്ത് വില്ലന്മാരെ നേരിടാൻ വരുന്ന നായകന്റെ മാസ് എൻട്രി",
    rain: true,
    embers: true,
    flare: true,
    letterbox: true,
    shakeIntensity: 1.0,
    speedRamp: true,
  },
  neon_gangster: {
    id: "neon_gangster",
    label: "Neon Gangster Thriller",
    mlLabel: "നിയോൺ ഗ്യാങ്സ്റ്റർ",
    tagline: "High-contrast noir shadows, cyan/crimson neon streaks & slow-mo swagger",
    accentHex: "#00f0ff",
    secondaryHex: "#f43f5e",
    grade: "noir_contrast",
    defaultAnchor:
      "charismatic South Indian underworld boss in his late 30s, sharp stubble, slicked-back hair, wearing a dark tailored charcoal overcoat with upturned collar and silver ring, moody cyan and crimson neon street reflections",
    defaultPrompt:
      "നിയോൺ വെളിച്ചം നിറഞ്ഞ രാത്രി നഗരത്തിൽ ഒറ്റയ്ക്ക് നടക്കുന്ന ഗ്യാങ്സ്റ്ററിന്റെ മാസ് എൻട്രി",
    rain: true,
    embers: false,
    flare: true,
    letterbox: true,
    shakeIntensity: 0.72,
    speedRamp: true,
  },
  dark_mythology: {
    id: "dark_mythology",
    label: "Dark Mythological Fantasy",
    mlLabel: "ഡാർക്ക് മിത്തോളജി",
    tagline: "Ancient temple storm, floating ash & golden lightning embers",
    accentHex: "#fbbf24",
    secondaryHex: "#b91c1c",
    grade: "golden_fire",
    defaultAnchor:
      "fierce ancient Indian warrior with long tied dark hair, glowing crimson sacred ash tilak on forehead, wearing weathered bronze and dark obsidian armor with flowing tattered cloak, torchlight embers glowing on face",
    defaultPrompt:
      "ഇടിമിന്നലുള്ള രാത്രിയിൽ പുരാതന ക്ഷേത്രത്തിന് മുന്നിൽ വാളെടുത്ത് നിൽക്കുന്ന യോദ്ധാവ്",
    rain: true,
    embers: true,
    flare: true,
    letterbox: true,
    shakeIntensity: 1.1,
    speedRamp: true,
  },
  scifi_cyber: {
    id: "scifi_cyber",
    label: "Sci-Fi Cyber Warrior",
    mlLabel: "സൈബർ വാറിയർ",
    tagline: "Futuristic electric rain, plasma sparks & anamorphic cyan lens flares",
    accentHex: "#22d3ee",
    secondaryHex: "#a855f7",
    grade: "cyber_neon",
    defaultAnchor:
      "futuristic South Indian cyber warrior, sleek matte-black carbon exosuit with glowing cyan circuit lines along collar and shoulder plates, intense calm expression, holographic rain reflections across cheekbone",
    defaultPrompt:
      "ഭാവിയിലെ മഴനനഞ്ഞ സൈബർ നഗരത്തിൽ പ്ലാസ്മാ വാളുമായി എത്തുന്ന പോരാളി",
    rain: true,
    embers: true,
    flare: true,
    letterbox: true,
    shakeIntensity: 0.9,
    speedRamp: true,
  },
};

export interface ActionCameraTransform {
  zoomBoost: number;
  shakeX: number;
  shakeY: number;
  rotationRad: number;
  impactFlash: number;
}

/**
 * Computes Dynamic Impact Camera Shake + Speed Ramping (Slow-Mo -> Fast Zoom) per frame.
 */
export function computeActionCameraTransform(params: {
  progress: number;
  tSec: number;
  w: number;
  h: number;
  config: ActionReelMeta;
  effect?: string;
}): ActionCameraTransform {
  const { progress, tSec, w, h, config, effect } = params;
  const p = Math.max(0, Math.min(1, progress));
  const intensity = Math.max(0, Math.min(1.5, config.shakeIntensity));
  const isImpactCue = effect === "impact_shake" || effect === "flash_cut";

  // Speed ramping: silky slow-mo build (0..0.62) -> punchy fast zoom rush (0.62..0.92) -> lock
  let zoomBoost = 0;
  if (config.speedRamp) {
    if (p < 0.62) {
      zoomBoost = (p / 0.62) * 0.025;
    } else if (p < 0.9) {
      const rp = (p - 0.62) / 0.28;
      zoomBoost = 0.025 + Math.pow(rp, 2.4) * (effect === "speed_ramp" ? 0.14 : 0.09);
    } else {
      zoomBoost = (effect === "speed_ramp" ? 0.165 : 0.115);
    }
  }

  // Impact shake impulse near scene opening (0..0.28) and climax beat (0.72..0.92)
  let shakeAmp = 0;
  let impactFlash = 0;
  if (p < 0.24) {
    const decay = Math.exp(-p * 14);
    shakeAmp += decay * (isImpactCue ? 1.0 : 0.55);
    if (isImpactCue && p < 0.12) {
      impactFlash = (1 - p / 0.12) * 0.42;
    }
  }
  if (effect === "flash_cut" && p > 0.72 && p < 0.86) {
    const local = (p - 0.72) / 0.14;
    impactFlash = Math.max(impactFlash, (1 - local) * 0.36);
    shakeAmp += (1 - local) * 0.85;
  } else if (effect === "impact_shake" && p > 0.66 && p < 0.84) {
    const local = (p - 0.66) / 0.18;
    shakeAmp += Math.sin(local * Math.PI) * 0.65;
  }

  const basePx = Math.min(w, h) * 0.016 * intensity * shakeAmp;
  const shakeX =
    basePx > 0.1 ? (Math.sin(tSec * 61.3) * 0.6 + Math.cos(tSec * 97.1) * 0.4) * basePx : 0;
  const shakeY =
    basePx > 0.1 ? (Math.cos(tSec * 73.7) * 0.6 + Math.sin(tSec * 113.3) * 0.4) * basePx : 0;
  const rotationRad =
    basePx > 0.1 ? Math.sin(tSec * 43.2) * 0.008 * intensity * shakeAmp : 0;

  return { zoomBoost, shakeX, shakeY, rotationRad, impactFlash };
}

/**
 * Renders dramatic color grading, angled rain streaks, floating fire embers/sparks,
 * anamorphic lens flares, impact flashes, and optional cinema letterbox bars.
 */
export function drawCinematicActionVfx(
  ctx: CanvasRenderingContext2D,
  params: {
    w: number;
    h: number;
    tSec: number;
    progress: number;
    config: ActionReelMeta;
    impactFlash: number;
  }
) {
  const { w, h, tSec, config, impactFlash } = params;
  ctx.save();

  // 1. Dramatic Color Grading LUT overlay
  if (config.grade === "teal_orange") {
    const grade = ctx.createLinearGradient(0, 0, w, h);
    grade.addColorStop(0, "rgba(6, 118, 148, 0.24)");
    grade.addColorStop(0.55, "rgba(15, 23, 42, 0.08)");
    grade.addColorStop(1, "rgba(234, 88, 12, 0.26)");
    ctx.globalCompositeOperation = "soft-light";
    ctx.fillStyle = grade;
    ctx.fillRect(0, 0, w, h);
  } else if (config.grade === "noir_contrast") {
    const grade = ctx.createLinearGradient(0, 0, w, h);
    grade.addColorStop(0, "rgba(0, 240, 255, 0.18)");
    grade.addColorStop(0.5, "rgba(2, 6, 23, 0.28)");
    grade.addColorStop(1, "rgba(244, 63, 94, 0.22)");
    ctx.globalCompositeOperation = "overlay";
    ctx.fillStyle = grade;
    ctx.fillRect(0, 0, w, h);
  } else if (config.grade === "golden_fire") {
    const grade = ctx.createLinearGradient(0, 0, 0, h);
    grade.addColorStop(0, "rgba(120, 20, 20, 0.22)");
    grade.addColorStop(0.5, "rgba(180, 83, 9, 0.12)");
    grade.addColorStop(1, "rgba(251, 191, 36, 0.26)");
    ctx.globalCompositeOperation = "soft-light";
    ctx.fillStyle = grade;
    ctx.fillRect(0, 0, w, h);
  } else {
    // cyber_neon
    const grade = ctx.createLinearGradient(0, 0, w, h);
    grade.addColorStop(0, "rgba(6, 182, 212, 0.24)");
    grade.addColorStop(0.5, "rgba(15, 23, 42, 0.1)");
    grade.addColorStop(1, "rgba(168, 85, 247, 0.24)");
    ctx.globalCompositeOperation = "soft-light";
    ctx.fillStyle = grade;
    ctx.fillRect(0, 0, w, h);
  }

  // 2. Angled cinematic rain streaks (deterministic pseudo-random positions so zero flicker)
  if (config.rain) {
    ctx.globalCompositeOperation = "screen";
    const dropCount = w > h ? 72 : 56;
    const scale = Math.max(0.8, Math.min(2.6, w / 640));
    ctx.lineCap = "round";
    for (let i = 0; i < dropCount; i++) {
      const seed = (i * 9301 + 49297) % 233280;
      const r1 = seed / 233280;
      const r2 = ((i * 233 + 17) % 100) / 100;
      const speed = 1.4 + r2 * 1.1;
      const xBase = (r1 * 1.25 - 0.1) * w;
      const y = ((tSec * speed + r2 * 2.0) % 1.2 - 0.1) * h;
      const len = (24 + r2 * 44) * scale;
      const x = xBase - (y / h) * w * 0.18;
      ctx.strokeStyle =
        config.grade === "cyber_neon"
          ? `rgba(125, 240, 255, ${(0.16 + r2 * 0.18).toFixed(2)})`
          : `rgba(214, 234, 255, ${(0.14 + r2 * 0.18).toFixed(2)})`;
      ctx.lineWidth = (0.7 + r2 * 0.9) * (scale * 0.75);
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x - len * 0.22, y + len);
      ctx.stroke();
    }
  }

  // 3. Floating glowing embers & fire sparks
  if (config.embers) {
    ctx.globalCompositeOperation = "screen";
    const emberCount = 34;
    for (let i = 0; i < emberCount; i++) {
      const r1 = ((i * 4219 + 173) % 1000) / 1000;
      const r2 = ((i * 7919 + 311) % 1000) / 1000;
      const riseSpeed = 0.08 + r2 * 0.14;
      const y = (1.08 - ((tSec * riseSpeed + r1) % 1.16)) * h;
      const sway = Math.sin(tSec * (1.6 + r2 * 2.1) + i * 2.3) * (w * 0.035);
      const x = r2 * w + sway;
      const rad = Math.max(1.5, (1.8 + r1 * 3.8) * (w / 720));
      const pulse = 0.55 + Math.sin(tSec * 6.5 + i) * 0.35;

      const color =
        config.grade === "cyber_neon"
          ? `rgba(56, 240, 255, ${pulse.toFixed(2)})`
          : i % 3 === 0
          ? `rgba(254, 240, 138, ${pulse.toFixed(2)})`
          : `rgba(249, 115, 22, ${(pulse * 0.92).toFixed(2)})`;

      const glow = ctx.createRadialGradient(x, y, 0, x, y, rad * 3.2);
      glow.addColorStop(0, color);
      glow.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(x, y, rad * 3.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // 4. Anamorphic horizontal lens flare streak
  if (config.flare) {
    ctx.globalCompositeOperation = "screen";
    const flareX = w * (0.32 + Math.sin(tSec * 0.55) * 0.24);
    const flareY = h * (0.28 + Math.cos(tSec * 0.37) * 0.06);
    const flareW = w * 0.72;
    const flareH = Math.max(4, h * 0.018);

    const streak = ctx.createLinearGradient(flareX - flareW / 2, flareY, flareX + flareW / 2, flareY);
    const coreColor =
      config.grade === "golden_fire"
        ? "rgba(253, 224, 71, 0.36)"
        : config.grade === "noir_contrast"
        ? "rgba(244, 63, 94, 0.32)"
        : "rgba(56, 232, 255, 0.34)";
    streak.addColorStop(0, "rgba(0,0,0,0)");
    streak.addColorStop(0.5, coreColor);
    streak.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = streak;
    ctx.fillRect(flareX - flareW / 2, flareY - flareH / 2, flareW, flareH);

    const halo = ctx.createRadialGradient(flareX, flareY, 0, flareX, flareY, w * 0.16);
    halo.addColorStop(0, "rgba(255, 250, 230, 0.28)");
    halo.addColorStop(0.45, coreColor);
    halo.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(flareX, flareY, w * 0.16, 0, Math.PI * 2);
    ctx.fill();
  }

  // 5. Impact / Lightning flash
  if (impactFlash > 0.01) {
    ctx.globalCompositeOperation = "screen";
    ctx.fillStyle =
      config.grade === "golden_fire"
        ? `rgba(255, 220, 140, ${impactFlash.toFixed(3)})`
        : `rgba(220, 245, 255, ${impactFlash.toFixed(3)})`;
    ctx.fillRect(0, 0, w, h);
  }

  // 6. Subtle Cinema Letterbox Bars (widescreen 2.39:1 feel)
  if (config.letterbox) {
    ctx.globalCompositeOperation = "source-over";
    const barH = w > h ? Math.round(h * 0.075) : Math.round(h * 0.032);
    ctx.fillStyle = "#020409";
    ctx.fillRect(0, 0, w, barH);
    ctx.fillRect(0, h - barH, w, barH);
  }

  ctx.restore();
}
