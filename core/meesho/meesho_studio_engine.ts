// File: core/meesho/meesho_studio_engine.ts
/**
 * Empire OS // Meesho Affiliate & Dropshipping Growth Engine
 *
 * - Winning product research for Indian reselling/affiliate markets (Meesho, Amazon, Flipkart)
 *   through aiProviderManager, with a curated deterministic fallback catalogue.
 * - Exact Profit Margin & RTO calculator (pure function used by the UI and tests).
 * - High-converting Malayalam / English product Reel scripts (Hook -> Problem-Solution ->
 *   Price/Offer -> Link-in-Bio CTA) with captions, hashtags and 9:16 scene plans that plug
 *   directly into the Viral Reels Studio renderer.
 */

import { aiProviderManager } from "../ai_provider_manager";
import {
  calculateMeeshoProfit,
  type MeeshoProfitInput,
  type MeeshoProfitResult,
} from "../../shared/meesho_profit";

export { calculateMeeshoProfit };
export type { MeeshoProfitInput, MeeshoProfitResult };

export type MeeshoLanguage = "malayalam" | "english" | "bilingual";

export interface MeeshoTargetBuyer {
  segment: string;
  ageGroup: string;
  region: string;
  painPoints: string[];
  buyingTrigger: string;
}

export interface MeeshoProductIdea {
  id: string;
  name: string;
  category: string;
  platforms: string[];
  supplierPrice: number;
  suggestedSellingPrice: number;
  adCostPerOrder: number;
  expectedReturnRatePct: number;
  demandScore: number;
  returnRisk: "Low" | "Medium" | "High";
  competition: "Low" | "Medium" | "High";
  targetBuyer: MeeshoTargetBuyer;
  whyWinning: string;
  winningAngle: string;
  sourcingTip: string;
  reelHookIdea: string;
  keywords: string[];
}

export interface MeeshoProductResearchInput {
  niche?: string;
  category?: string;
  budget?: number;
  language?: string;
  prompt?: string;
}

export interface MeeshoProductResearchResult {
  success: true;
  query: string;
  products: MeeshoProductIdea[];
  provider: string;
  model: string;
  usedFallback: boolean;
  aiAvailable: boolean;
  fallbackReason?: string;
  createdAt: string;
}

export type MeeshoReelBeat = "hook" | "problem_solution" | "price_offer" | "link_in_bio";

export interface MeeshoReelScene {
  sceneIndex: number;
  beat: MeeshoReelBeat;
  beatLabel: string;
  title: string;
  durationSec: number;
  isHook: boolean;
  narrationMl: string;
  narrationEn: string;
  subtitleMl: string;
  subtitleEn: string;
  visualPrompt: string;
  cameraMotion: "ORBITAL" | "WARP" | "RADAR" | "CINEMATIC_PAN" | "ZOOM_IN" | "PAN_LEFT";
  sfx: string;
  moodColorHex: string;
}

export interface MeeshoReelScriptInput {
  productName?: string;
  description?: string;
  price?: number | string;
  mrp?: number | string;
  offer?: string;
  linkInBio?: string;
  category?: string;
  language?: string;
  imageUrls?: string[];
  imageCount?: number;
}

export interface MeeshoReelScriptPlan {
  success: true;
  title: string;
  productName: string;
  description: string;
  category: string;
  price: number | null;
  mrp: number | null;
  offer: string;
  linkInBio: string;
  language: MeeshoLanguage;
  aspectRatio: "9:16";
  accentHex: string;
  hook: {
    text: string;
    textMl: string;
    textEn: string;
    durationSec: 3;
    reason: string;
  };
  loopEnding: {
    textMl: string;
    textEn: string;
    note: string;
  };
  scenes: MeeshoReelScene[];
  caption: string;
  captionMl: string;
  captionEn: string;
  hashtags: string[];
  captionWithHashtags: string;
  cta: string;
  provider: string;
  model: string;
  usedFallback: boolean;
  aiAvailable: boolean;
  fallbackReason?: string;
  productImages?: string[];
  createdAt: string;
}

const PRODUCT_CATALOG: MeeshoProductIdea[] = [
  {
    id: "kitchen-chopper-storage",
    name: "Multi-Purpose Vegetable Chopper & Airtight Storage Set",
    category: "Kitchen & Home Essentials",
    platforms: ["Meesho", "Amazon", "Flipkart"],
    supplierPrice: 185,
    suggestedSellingPrice: 499,
    adCostPerOrder: 65,
    expectedReturnRatePct: 7,
    demandScore: 92,
    returnRisk: "Low",
    competition: "Medium",
    targetBuyer: {
      segment: "Working homemakers and newly married couples",
      ageGroup: "24-45",
      region: "Kerala, Tamil Nadu, Karnataka, Maharashtra (Tier 2 & 3 towns)",
      painPoints: ["Daily cooking prep takes too much time", "Small kitchens lack storage space"],
      buyingTrigger: "Watching a 15-second demo that shows onion and vegetables chopped in seconds",
    },
    whyWinning:
      "Everyday utility item with an instant visual demo. Lightweight, unbreakable and easy to ship, so damage returns stay low.",
    winningAngle: "Show the before/after chopping demo in the first 2 seconds, then reveal the ₹499 price drop.",
    sourcingTip: "Pick Meesho suppliers with 4+ rating and 95%+ dispatch rate; order a sample to test blade quality.",
    reelHookIdea: "Still crying while chopping onions? This ₹499 kitchen tool fixes it in 3 seconds!",
    keywords: ["kitchen", "chopper", "storage", "home", "cooking", "gadget"],
  },
  {
    id: "home-organization-racks",
    name: "Under-Sink & Multipurpose Kitchen Organizer Rack",
    category: "Home Organization",
    platforms: ["Meesho", "Amazon", "Flipkart"],
    supplierPrice: 210,
    suggestedSellingPrice: 549,
    adCostPerOrder: 70,
    expectedReturnRatePct: 8,
    demandScore: 86,
    returnRisk: "Low",
    competition: "Medium",
    targetBuyer: {
      segment: "Home upgraders and apartment renters",
      ageGroup: "25-42",
      region: "Metro and suburban Kerala, Bengaluru, Hyderabad, Chennai",
      painPoints: ["Cluttered kitchen counters", "No space for utensils and cleaning bottles"],
      buyingTrigger: "Before/after transformation clips of messy kitchens becoming tidy",
    },
    whyWinning:
      "No-size, no-fit product with a strong before/after transformation hook. Storage products are rarely returned when the buyer sees the exact measurements.",
    winningAngle: "Use a messy-to-neat time-lapse and mention exact size + load capacity in the caption.",
    sourcingTip: "Confirm rust-free stainless steel or heavy ABS and include a measuring tape in your demo video.",
    reelHookIdea: "Your kitchen looks messy only because of this one hidden corner.",
    keywords: ["organizer", "rack", "storage", "kitchen", "home", "organization"],
  },
  {
    id: "mobile-accessories-combo",
    name: "Magnetic Phone Holder + Fast Charging Cable Combo",
    category: "Mobile Accessories",
    platforms: ["Meesho", "Amazon", "Flipkart"],
    supplierPrice: 140,
    suggestedSellingPrice: 399,
    adCostPerOrder: 60,
    expectedReturnRatePct: 9,
    demandScore: 88,
    returnRisk: "Low",
    competition: "High",
    targetBuyer: {
      segment: "Students, cab drivers and young commuters",
      ageGroup: "18-35",
      region: "Pan-India, especially Kerala and Tier 2 cities",
      painPoints: ["Phone battery dies during travel", "No safe place to mount the phone in the car or bike"],
      buyingTrigger: "Combo value bundle and a quick car/bike POV demo",
    },
    whyWinning:
      "A useful bundle with high perceived value. Buyers compare the ₹399 combo with ₹700+ branded alternatives, which lifts conversion.",
    winningAngle: "Sell the combo, not a single item. Demo one-handed mounting while driving.",
    sourcingTip: "Avoid generic cables without brand certification; test charging speed and magnet strength on your sample.",
    reelHookIdea: "Phone down to 1% on the road? This ₹399 combo is your travel lifesaver.",
    keywords: ["mobile", "phone", "holder", "charger", "cable", "accessories"],
  },
  {
    id: "baby-mom-care",
    name: "Silicone Feeding Bib & Baby Grooming Kit",
    category: "Baby & Mom Care",
    platforms: ["Meesho", "Amazon", "Flipkart"],
    supplierPrice: 165,
    suggestedSellingPrice: 449,
    adCostPerOrder: 55,
    expectedReturnRatePct: 6,
    demandScore: 84,
    returnRisk: "Low",
    competition: "Medium",
    targetBuyer: {
      segment: "New mothers and parents of infants (0-3 years)",
      ageGroup: "23-36",
      region: "Kerala, Tamil Nadu, Karnataka and metro cities",
      painPoints: ["Food spills during feeding", "Frequent washing of cloth bibs", "Safety worry about harsh materials"],
      buyingTrigger: "Safety reassurance + easy-clean demo and mom testimonials",
    },
    whyWinning:
      "Parents pay for convenience and safety. Food-grade silicone is lightweight and durable, so return rates stay low when sizing is clear.",
    winningAngle: "Show the wipe-clean test and mention BPA-free, food-grade material on screen.",
    sourcingTip: "Check BPA-free certification and supplier ratings; avoid sets with too many small parts.",
    reelHookIdea: "Feeding time is messy? This ₹449 silicone bib wipes clean in one second.",
    keywords: ["baby", "mom", "feeding", "bib", "grooming", "infant", "kids"],
  },
  {
    id: "festive-decor-lights",
    name: "Warm LED Fairy Lights & Festival Decor Combo",
    category: "Festive & Home Decor",
    platforms: ["Meesho", "Amazon", "Flipkart"],
    supplierPrice: 120,
    suggestedSellingPrice: 349,
    adCostPerOrder: 55,
    expectedReturnRatePct: 10,
    demandScore: 81,
    returnRisk: "Low",
    competition: "Medium",
    targetBuyer: {
      segment: "Festive decorators and hostel/PG residents",
      ageGroup: "18-38",
      region: "Kerala (Onam, Christmas), pan-India (Diwali, weddings)",
      painPoints: ["Plain walls look dull", "Expensive decor for rented rooms"],
      buyingTrigger: "Dark room to glowing room transformation in 3 seconds",
    },
    whyWinning:
      "Emotional, visual product with strong seasonal spikes. Low unit cost and easy replacement if a single LED fails.",
    winningAngle: "Record a night-time bedroom makeover and ride festival hashtags 3 weeks before the season.",
    sourcingTip: "Verify adapter plug type and LED count; test the full 10m strip for dead LEDs before dispatch.",
    reelHookIdea: "This ₹349 light combo turned a boring hostel room into a dream room.",
    keywords: ["festive", "decor", "light", "fairy", "seasonal", "gift"],
  },
  {
    id: "student-study-gadgets",
    name: "Rechargeable Mini Desk Fan & LED Study Lamp",
    category: "Student & Desk Gadgets",
    platforms: ["Meesho", "Amazon", "Flipkart"],
    supplierPrice: 190,
    suggestedSellingPrice: 499,
    adCostPerOrder: 65,
    expectedReturnRatePct: 11,
    demandScore: 79,
    returnRisk: "Medium",
    competition: "Medium",
    targetBuyer: {
      segment: "College students, exam aspirants and hostel residents",
      ageGroup: "16-28",
      region: "Kerala, Tamil Nadu, Karnataka, West Bengal",
      painPoints: ["Power cuts during study hours", "Hot, cramped study rooms"],
      buyingTrigger: "Exam-season study desk setup and backup battery demo",
    },
    whyWinning:
      "Utility product with a strong seasonal demand wave during exams and summer. Clear specs reduce returns.",
    winningAngle: "Show the rechargeable battery running during a power cut and how it clips to the desk.",
    sourcingTip: "Check battery capacity claims and warranty; avoid unbranded cells with poor backup.",
    reelHookIdea: "Power cut during your exam revision? This ₹499 desk gadget keeps you studying.",
    keywords: ["student", "study", "desk", "fan", "lamp", "gadget", "exam"],
  },
  {
    id: "pet-grooming-bowls",
    name: "Pet Grooming Brush & Anti-Skid Feeding Bowl Set",
    category: "Pet Care",
    platforms: ["Meesho", "Amazon", "Flipkart"],
    supplierPrice: 175,
    suggestedSellingPrice: 479,
    adCostPerOrder: 60,
    expectedReturnRatePct: 7,
    demandScore: 77,
    returnRisk: "Low",
    competition: "Low",
    targetBuyer: {
      segment: "Pet parents of dogs and cats",
      ageGroup: "22-40",
      region: "Kerala, Chennai, Bengaluru, Hyderabad",
      painPoints: ["Loose pet hair all over the house", "Bowl sliding and water spills while eating"],
      buyingTrigger: "Cute pet transformation clips and shed-hair reveal",
    },
    whyWinning:
      "Fast-growing pet category with lower competition. Pet parents buy on emotion and repeat-purchase other accessories.",
    winningAngle: "Film your own pet's grooming session and show the collected fur at the end.",
    sourcingTip: "Pick soft-bristle brushes and heavy bowls; check supplier ratings for sharp edges.",
    reelHookIdea: "Is pet hair taking over your house? This ₹479 brush solves it in one minute.",
    keywords: ["pet", "dog", "cat", "grooming", "bowl", "brush"],
  },
  {
    id: "daily-fashion-accessories",
    name: "Everyday Saree Shapewear & Hair Accessory Bundle",
    category: "Fashion Accessories",
    platforms: ["Meesho", "Amazon", "Flipkart"],
    supplierPrice: 230,
    suggestedSellingPrice: 599,
    adCostPerOrder: 80,
    expectedReturnRatePct: 18,
    demandScore: 80,
    returnRisk: "High",
    competition: "High",
    targetBuyer: {
      segment: "Working women who wear sarees daily",
      ageGroup: "25-48",
      region: "Kerala, Tamil Nadu, Andhra Pradesh, Karnataka",
      painPoints: ["Saree draping is uncomfortable", "Cheap accessories break quickly"],
      buyingTrigger: "Comfort and perfect-drape demo with size chart on screen",
    },
    whyWinning:
      "High demand but high size/fit return risk. Use it as a traffic product only with clear size charts and a trusted supplier.",
    winningAngle: "Show a 3-way drape demo and pin an exact size chart; avoid unrealistic shaping claims.",
    sourcingTip: "Warn buyers about size fit and confirm a 7-day supplier return policy before scaling ads.",
    reelHookIdea: "Saree draping uncomfortable all day? This ₹599 bundle fixes it in 10 seconds.",
    keywords: ["fashion", "saree", "shapewear", "hair", "accessories", "apparel"],
  },
];

const CATEGORY_ACCENTS: Record<string, string> = {
  kitchen: "#F97316",
  home: "#22C55E",
  mobile: "#3B82F6",
  baby: "#EC4899",
  festive: "#EAB308",
  student: "#8B5CF6",
  pet: "#14B8A6",
  fashion: "#F43F5E",
};

const BASE_HASHTAGS = [
  "#MeeshoFinds",
  "#MeeshoAffiliate",
  "#DropshippingIndia",
  "#MalayalamReels",
  "#ReelsIndia",
  "#OnlineShopping",
  "#BudgetFinds",
  "#ViralMalayalam",
  "#InstaReels",
  "#ExplorePage",
];

function cleanText(value: unknown, max = 500): string {
  return String(value ?? "")
    .replace(/\s+/g, " ")
    .replace(/[\u0000-\u001f]/g, "")
    .trim()
    .slice(0, max);
}

function toNumber(value: unknown, fallback = 0): number {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  const parsed = parseFloat(String(value ?? "").replace(/[^0-9.\-]/g, ""));
  return Number.isFinite(parsed) ? parsed : fallback;
}

function round2(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function resolveMeeshoLanguage(input?: unknown): MeeshoLanguage {
  const key = String(input || "").toLowerCase().trim();
  if (key === "english" || key === "en" || key === "en-in") return "english";
  if (key === "malayalam" || key === "ml" || key === "ml-in") return "malayalam";
  if (key === "bilingual" || key === "both" || key === "ml-en") return "bilingual";
  return "bilingual";
}

function parseJsonObject(text: string): any | null {
  if (!text) return null;
  let cleaned = String(text)
    .replace(/```json\s*/gi, "")
    .replace(/```/g, "")
    .trim();
  const start = cleaned.indexOf("{");
  const end = cleaned.lastIndexOf("}");
  if (start === -1 || end <= start) return null;
  cleaned = cleaned.slice(start, end + 1);
  try {
    return JSON.parse(cleaned);
  } catch {
    try {
      return JSON.parse(cleaned.replace(/,\s*([}\]])/g, "$1"));
    } catch {
      return null;
    }
  }
}

function normalizeProductIdea(raw: any, index: number): MeeshoProductIdea | null {
  if (!raw || typeof raw !== "object") return null;
  const name = cleanText(raw.name || raw.productName || raw.product, 140);
  if (!name) return null;
  const fallback = PRODUCT_CATALOG[index % PRODUCT_CATALOG.length];
  const supplierPrice = Math.max(1, toNumber(raw.supplierPrice ?? raw.supplier_price, fallback.supplierPrice));
  const suggestedSellingPrice = Math.max(
    supplierPrice + 1,
    toNumber(raw.suggestedSellingPrice ?? raw.sellingPrice ?? raw.selling_price, fallback.suggestedSellingPrice)
  );
  const riskRaw = String(raw.returnRisk || raw.return_risk || fallback.returnRisk).toLowerCase();
  const returnRisk: MeeshoProductIdea["returnRisk"] = riskRaw.startsWith("high")
    ? "High"
    : riskRaw.startsWith("med")
    ? "Medium"
    : "Low";
  const competitionRaw = String(raw.competition || fallback.competition).toLowerCase();
  const competition: MeeshoProductIdea["competition"] = competitionRaw.startsWith("high")
    ? "High"
    : competitionRaw.startsWith("low")
    ? "Low"
    : "Medium";
  const targetRaw = raw.targetBuyer && typeof raw.targetBuyer === "object" ? raw.targetBuyer : {};
  const painRaw = Array.isArray(targetRaw.painPoints) ? targetRaw.painPoints : [];
  const painPoints = painRaw.map((p: any) => cleanText(p, 120)).filter(Boolean).slice(0, 3);
  const platformsRaw = Array.isArray(raw.platforms) ? raw.platforms : fallback.platforms;
  const platforms = platformsRaw
    .map((p: any) => cleanText(p, 30))
    .filter(Boolean)
    .slice(0, 4);
  const keywordsRaw = Array.isArray(raw.keywords) ? raw.keywords : fallback.keywords;

  return {
    id: cleanText(raw.id, 60) || `ai-product-${index + 1}`,
    name,
    category: cleanText(raw.category, 80) || fallback.category,
    platforms: platforms.length ? platforms : fallback.platforms,
    supplierPrice: round2(supplierPrice),
    suggestedSellingPrice: round2(suggestedSellingPrice),
    adCostPerOrder: round2(Math.max(0, toNumber(raw.adCostPerOrder ?? raw.adCost, fallback.adCostPerOrder))),
    expectedReturnRatePct: round2(
      clamp(toNumber(raw.expectedReturnRatePct ?? raw.returnRatePct, fallback.expectedReturnRatePct), 0, 60)
    ),
    demandScore: Math.round(clamp(toNumber(raw.demandScore ?? raw.demand_score, fallback.demandScore), 0, 100)),
    returnRisk,
    competition,
    targetBuyer: {
      segment: cleanText(targetRaw.segment, 140) || fallback.targetBuyer.segment,
      ageGroup: cleanText(targetRaw.ageGroup ?? targetRaw.age_group, 40) || fallback.targetBuyer.ageGroup,
      region: cleanText(targetRaw.region, 140) || fallback.targetBuyer.region,
      painPoints: painPoints.length ? painPoints : fallback.targetBuyer.painPoints,
      buyingTrigger: cleanText(targetRaw.buyingTrigger ?? targetRaw.buying_trigger, 160) || fallback.targetBuyer.buyingTrigger,
    },
    whyWinning: cleanText(raw.whyWinning ?? raw.why_winning, 260) || fallback.whyWinning,
    winningAngle: cleanText(raw.winningAngle ?? raw.winning_angle, 220) || fallback.winningAngle,
    sourcingTip: cleanText(raw.sourcingTip ?? raw.sourcing_tip, 220) || fallback.sourcingTip,
    reelHookIdea: cleanText(raw.reelHookIdea ?? raw.reel_hook_idea, 180) || fallback.reelHookIdea,
    keywords: keywordsRaw.map((k: any) => cleanText(k, 30).toLowerCase()).filter(Boolean).slice(0, 8),
  };
}

function fallbackProducts(query: string, budget?: number): MeeshoProductIdea[] {
  const q = query.toLowerCase();
  const words = q.split(/[^a-z0-9]+/).filter((w) => w.length >= 3);
  let ranked = PRODUCT_CATALOG.map((item) => {
    const haystack = `${item.name} ${item.category} ${item.keywords.join(" ")}`.toLowerCase();
    const score = words.reduce((sum, w) => sum + (haystack.includes(w) ? 1 : 0), 0);
    return { item, score };
  });
  const maxScore = Math.max(...ranked.map((r) => r.score), 0);
  if (maxScore > 0) {
    ranked = ranked.sort((a, b) => b.score - a.score || b.item.demandScore - a.item.demandScore);
  } else {
    ranked = ranked.sort((a, b) => b.item.demandScore - a.item.demandScore);
  }
  let products = ranked.map((r) => ({ ...r.item, targetBuyer: { ...r.item.targetBuyer, painPoints: [...r.item.targetBuyer.painPoints] } }));
  if (typeof budget === "number" && Number.isFinite(budget) && budget > 0) {
    // Budget is treated as maximum supplier price per unit.
    const within = products.filter((p) => p.supplierPrice <= budget);
    products = within.length ? within : products;
  }
  return products.slice(0, 6);
}

/**
 * Winning Product Research for Indian reselling/affiliate markets.
 * Uses aiProviderManager; falls back to a curated low-return product catalogue.
 */
export async function researchWinningProducts(
  input: MeeshoProductResearchInput = {}
): Promise<MeeshoProductResearchResult> {
  const niche = cleanText(input.niche || input.category || input.prompt || "", 400) || "high-demand low-return daily-use products for Indian resellers";
  const budget = toNumber(input.budget, 0) || undefined;
  const query = niche;
  let rawText = "";
  let provider = "aiProviderManager";
  let model = "meesho-product-researcher";
  let aiAvailable = false;
  let fallbackOccurred = false;
  let fallbackReason = "AI provider unavailable; used the curated Meesho product research catalogue.";

  try {
    const inference = await aiProviderManager.executeInference({
      systemPrompt:
        "You are an expert Indian e-commerce reseller and Meesho affiliate strategist. Return ONLY valid JSON. No markdown or commentary.",
      prompt: `Suggest 6 high-demand, low-return-rate product niches that a beginner Indian reseller or affiliate can promote on Meesho, Amazon and Flipkart.
Niche / request: ${niche}
${budget ? `Maximum supplier cost per unit: ₹${budget}` : ""}
Prioritise daily-use, light-weight, easy-to-demo, low-damage products for Tier 2/3 Indian buyers. Avoid fragile glass, liquids, electronics with high warranty returns and size-heavy apparel unless clearly flagged.

Return JSON in this exact shape:
{
  "products": [
    {
      "name": "product name",
      "category": "category",
      "platforms": ["Meesho", "Amazon", "Flipkart"],
      "supplierPrice": 180,
      "suggestedSellingPrice": 499,
      "adCostPerOrder": 60,
      "expectedReturnRatePct": 7,
      "demandScore": 90,
      "returnRisk": "Low",
      "competition": "Medium",
      "targetBuyer": {"segment": "buyer segment", "ageGroup": "24-45", "region": "Kerala / Tier 2 India", "painPoints": ["pain 1", "pain 2"], "buyingTrigger": "why they buy instantly"},
      "whyWinning": "short reason",
      "winningAngle": "how to sell it in a reel",
      "sourcingTip": "supplier/quality tip",
      "reelHookIdea": "Malayalam or English hook",
      "keywords": ["keyword1", "keyword2"]
    }
  ]
}`,
      temperature: 0.72,
      maxTokens: 2600,
    });
    provider = inference.providerUsed || provider;
    model = inference.model || model;
    fallbackOccurred = Boolean(inference.fallbackOccurred);
    aiAvailable = inference.available !== false;
    rawText = typeof inference.text === "string" ? inference.text : "";
    if (inference.available === false) {
      fallbackReason = inference.error
        ? `AI provider unavailable: ${String(inference.error).slice(0, 140)}`
        : "AI provider unavailable; used the curated Meesho product research catalogue.";
    }
  } catch (err: any) {
    fallbackReason = `AI provider error: ${String(err?.message || err).slice(0, 140)}`;
  }

  if (aiAvailable && rawText.trim()) {
    const parsed = parseJsonObject(rawText);
    const rawList = Array.isArray(parsed?.products) ? parsed.products : Array.isArray(parsed) ? parsed : [];
    const products = rawList
      .map((item: any, idx: number) => normalizeProductIdea(item, idx))
      .filter((item: MeeshoProductIdea | null): item is MeeshoProductIdea => Boolean(item));
    if (products.length > 0) {
      return {
        success: true,
        query,
        products: products.slice(0, 8),
        provider,
        model,
        usedFallback: false,
        aiAvailable: true,
        fallbackReason: fallbackOccurred ? "Primary provider failed; aiProviderManager fallback response used." : undefined,
        createdAt: new Date().toISOString(),
      };
    }
    fallbackReason = "AI product research response was not valid JSON; used the curated catalogue.";
  }

  return {
    success: true,
    query,
    products: fallbackProducts(niche, budget),
    provider: "local-meesho-research",
    model: "curated-low-return-catalog-v1",
    usedFallback: true,
    aiAvailable: false,
    fallbackReason,
    createdAt: new Date().toISOString(),
  };
}

const BEAT_META: Record<
  MeeshoReelBeat,
  { label: string; title: string; durationSec: number; cameraMotion: MeeshoReelScene["cameraMotion"]; sfx: string }
> = {
  hook: { label: "3s Hook", title: "Hook", durationSec: 3, cameraMotion: "WARP", sfx: "impact" },
  problem_solution: {
    label: "Problem → Solution",
    title: "Problem & Solution",
    durationSec: 5.5,
    cameraMotion: "ZOOM_IN",
    sfx: "whoosh",
  },
  price_offer: {
    label: "Price / Offer",
    title: "Price & Offer",
    durationSec: 5,
    cameraMotion: "CINEMATIC_PAN",
    sfx: "chime",
  },
  link_in_bio: {
    label: "Link-in-Bio CTA",
    title: "Link-in-Bio CTA",
    durationSec: 4.5,
    cameraMotion: "PAN_LEFT",
    sfx: "sparkle",
  },
};

const BEAT_ORDER: MeeshoReelBeat[] = ["hook", "problem_solution", "price_offer", "link_in_bio"];

function cleanPrice(value: unknown): number | null {
  if (value === null || value === undefined || value === "") return null;
  const n = toNumber(value, NaN);
  return Number.isFinite(n) && n > 0 ? Math.round(n) : null;
}

function shortProductName(name: string, max = 42): string {
  const clean = cleanText(name, 120);
  if (clean.length <= max) return clean;
  return `${clean.slice(0, max - 1).trim()}…`;
}

function accentForCategory(category: string): string {
  const key = category.toLowerCase();
  for (const [needle, color] of Object.entries(CATEGORY_ACCENTS)) {
    if (key.includes(needle)) return color;
  }
  return "#F97316";
}

function categoryHashtags(productName: string, description: string, category: string): string[] {
  const haystack = `${category} ${productName} ${description}`.toLowerCase();
  const tags = [...BASE_HASHTAGS];
  if (/kitchen|chopper|cooking|storage/.test(haystack)) tags.push("#KitchenGadgets", "#HomeEssentials", "#CookingHacks");
  else if (/organizer|rack|home|storage/.test(haystack)) tags.push("#HomeOrganization", "#HomeDecor", "#OrganizationHacks");
  else if (/mobile|phone|charger|cable|holder/.test(haystack)) tags.push("#MobileAccessories", "#TechFinds", "#GadgetsIndia");
  else if (/baby|mom|feeding|kids|infant/.test(haystack)) tags.push("#BabyCare", "#MomLife", "#BabyProducts");
  else if (/festive|decor|light|fairy/.test(haystack)) tags.push("#FestiveDecor", "#HomeDecor", "#LEDLights");
  else if (/student|study|desk|fan|lamp/.test(haystack)) tags.push("#StudySetup", "#StudentEssentials", "#GadgetsIndia");
  else if (/pet|dog|cat|grooming/.test(haystack)) tags.push("#PetCare", "#DogLovers", "#PetProducts");
  else if (/saree|fashion|shapewear|hair|apparel/.test(haystack)) tags.push("#FashionFinds", "#SareeStyle", "#BudgetFashion");
  else tags.push("#ProductFinds", "#ShoppingHaul");
  return Array.from(new Set(tags)).slice(0, 14);
}

function buildFallbackBeatTexts(args: {
  productName: string;
  description: string;
  price: number | null;
  mrp: number | null;
  offer: string;
  linkInBio: string;
  language: MeeshoLanguage;
}) {
  const { productName, description, price, mrp, offer, linkInBio, language } = args;
  const shortName = shortProductName(productName, 40);
  const priceLabel = price ? `₹${price}` : "കുറഞ്ഞ വിലയിൽ";
  const priceLabelEn = price ? `₹${price}` : "a budget price";
  const mrpLineMl = mrp && price && mrp > price ? ` MRP ₹${mrp} — ഇപ്പോൾ ${priceLabel}!` : "";
  const mrpLineEn = mrp && price && mrp > price ? ` MRP ₹${mrp} — now just ${priceLabelEn}!` : "";
  const offerMl = offer ? ` ${offer}.` : "";
  const offerEn = offer ? ` ${offer}.` : "";
  const descClean = cleanText(description, 140);
  const benefitMl = descClean && /[\u0D00-\u0D7F]/.test(descClean)
    ? descClean
    : `${shortName} നിങ്ങളുടെ ദൈനംദിന ജോലി എളുപ്പമാക്കും.`;
  const benefitEn = descClean && !/[\u0D00-\u0D7F]/.test(descClean)
    ? descClean
    : `${shortName} makes your daily routine easier.`;

  const hookMl = `${price ? `വെറും ${priceLabel}ക്ക്` : "കുറഞ്ഞ വിലയ്ക്ക്"} ${shortName}! ഇത് നിങ്ങൾ മിസ് ചെയ്യരുത്.`;
  const hookEn = `${shortName} for just ${priceLabelEn}! Do not miss this.`;
  const problemMl = `നിങ്ങളുടെ ദിവസത്തിലെ ഈ ബുദ്ധിമുട്ട് അവസാനിപ്പിക്കാൻ ഒരു എളുപ്പ പരിഹാരം: ${benefitMl}`;
  const problemEn = `Tired of the daily hassle? Here is an easy fix: ${benefitEn}`;
  const priceMl = `${price ? `ഇന്നത്തെ വില ${priceLabel}!` : ""}${mrpLineMl}${offerMl} സ്റ്റോക്ക് തീരും മുൻപ് ഓർഡർ ചെയ്യൂ.`;
  const priceEn = `${price ? `Today's price is ${priceLabelEn}!` : ""}${mrpLineEn}${offerEn} Order before the stock runs out.`;
  const ctaMl = `${linkInBio || "ബയോ ലിങ്കിൽ"} ക്ലിക്ക് ചെയ്ത് ഇപ്പോൾ തന്നെ ഓർഡർ ചെയ്യൂ! വീണ്ടും കാണാം.`;
  const ctaEn = `Tap ${linkInBio || "the link in bio"} to order now! Watch again for the full offer.`;

  const pickMl = (ml: string, en: string) => (language === "english" ? "" : ml);
  const pickEn = (ml: string, en: string) => (language === "malayalam" ? "" : en);

  const texts: Record<MeeshoReelBeat, { ml: string; en: string; subMl: string; subEn: string }> = {
    hook: {
      ml: pickMl(hookMl, hookEn),
      en: pickEn(hookMl, hookEn),
      subMl: hookMl,
      subEn: hookEn,
    },
    problem_solution: {
      ml: pickMl(problemMl, problemEn),
      en: pickEn(problemMl, problemEn),
      subMl: problemMl,
      subEn: problemEn,
    },
    price_offer: {
      ml: pickMl(priceMl, priceEn),
      en: pickEn(priceMl, priceEn),
      subMl: priceMl,
      subEn: priceEn,
    },
    link_in_bio: {
      ml: pickMl(ctaMl, ctaEn),
      en: pickEn(ctaMl, ctaEn),
      subMl: ctaMl,
      subEn: ctaEn,
    },
  };
  return { hookMl, hookEn, texts };
}

function visualPromptForBeat(beat: MeeshoReelBeat, productName: string, description: string, accent: string): string {
  const base = `${productName}. ${cleanText(description, 120)}`.trim();
  if (beat === "hook") {
    return `Vertical 9:16 premium product hero shot of ${base}, dramatic spotlight on clean ${accent} gradient background, floating product, high detail commercial advertising photography, no text, no watermark`;
  }
  if (beat === "problem_solution") {
    return `Vertical 9:16 lifestyle demo of ${base} being used in a modern Indian home, natural window light, realistic hands using the product, clean composition, commercial UGC style, no text`;
  }
  if (beat === "price_offer") {
    return `Vertical 9:16 close-up product packshot of ${base} on a bright festive sale podium with price-tag mockup space, bold premium e-commerce lighting, clean copy space, no readable text`;
  }
  return `Vertical 9:16 flat-lay of ${base} beside a smartphone showing a shopping app, warm inviting Indian home background, call-to-action composition, high-end product photography, no readable text`;
}

interface RawBeat {
  ml: string;
  en: string;
  subMl: string;
  subEn: string;
}

function normalizeAiScript(
  raw: any,
  args: {
    productName: string;
    description: string;
    price: number | null;
    mrp: number | null;
    offer: string;
    linkInBio: string;
    category: string;
    language: MeeshoLanguage;
    provider: string;
    model: string;
    fallbackOccurred: boolean;
  }
): MeeshoReelScriptPlan | null {
  if (!raw || typeof raw !== "object") return null;
  const { productName, description, price, mrp, offer, linkInBio, category, language, provider, model, fallbackOccurred } = args;
  const fallback = buildFallbackBeatTexts({ productName, description, price, mrp, offer, linkInBio, language });
  const rawScenes: any[] = Array.isArray(raw.scenes) ? raw.scenes : [];
  const byBeat = new Map<MeeshoReelBeat, any>();
  rawScenes.forEach((s, idx) => {
    const key = String(s?.beat || s?.role || s?.type || "").toLowerCase();
    let beat: MeeshoReelBeat | null = null;
    if (/hook/.test(key) || idx === 0) beat = "hook";
    else if (/problem|solution|body/.test(key) || idx === 1) beat = "problem_solution";
    else if (/price|offer|value/.test(key) || idx === 2) beat = "price_offer";
    else if (/bio|cta|link|end/.test(key) || idx === 3) beat = "link_in_bio";
    if (beat && !byBeat.has(beat)) byBeat.set(beat, s);
  });

  const accent = accentForCategory(category);
  const scenes: MeeshoReelScene[] = BEAT_ORDER.map((beat, idx) => {
    const s = byBeat.get(beat) || {};
    const fb = fallback.texts[beat];
    const meta = BEAT_META[beat];
    const ml = cleanText(s.narrationMl ?? (language !== "english" ? s.narration || s.narrationMl : ""), 500);
    const en = cleanText(s.narrationEn ?? (language !== "english" ? s.narrationEn : s.narration || s.narrationEn), 500);
    let narrationMl = ml || "";
    let narrationEn = en || "";
    if (language === "english") {
      narrationMl = "";
      narrationEn = en || ml || fb.en;
    } else if (language === "malayalam") {
      narrationMl = ml || en || fb.ml;
      narrationEn = "";
    } else {
      narrationMl = ml || en || fb.ml;
      narrationEn = en || ml || fb.en;
    }
    const subMl = cleanText(s.subtitleMl, 500) || narrationMl || fb.subMl;
    const subEn = cleanText(s.subtitleEn, 500) || narrationEn || fb.subEn;
    const durRaw = toNumber(s.durationSec, meta.durationSec);
    const durationSec = beat === "hook" ? 3 : round2(clamp(durRaw, 3.5, 7.5));
    return {
      sceneIndex: idx + 1,
      beat,
      beatLabel: meta.label,
      title: cleanText(s.title, 90) || meta.title,
      durationSec,
      isHook: beat === "hook",
      narrationMl,
      narrationEn,
      subtitleMl: subMl,
      subtitleEn: subEn,
      visualPrompt: cleanText(s.visualPrompt, 400) || visualPromptForBeat(beat, productName, description, accent),
      cameraMotion: meta.cameraMotion,
      sfx: meta.sfx,
      moodColorHex: accent,
    };
  });

  const hookScene = scenes[0];
  const hookMl = cleanText(raw.hook?.textMl, 300) || hookScene.subtitleMl || fallback.hookMl;
  const hookEn = cleanText(raw.hook?.textEn, 300) || hookScene.subtitleEn || fallback.hookEn;
  const hookText = language === "english" ? hookEn : language === "malayalam" ? hookMl : hookMl;

  const captionMl =
    cleanText(raw.captionMl, 1600) ||
    `നിങ്ങളുടെ ദിവസം എളുപ്പമാക്കുന്ന ${productName}! ${price ? `ഇന്നത്തെ വില ${`₹${price}`}` : "ഇന്നത്തെ ഓഫർ"}${offer ? ` · ${offer}` : ""}. ഓർഡർ ചെയ്യാൻ ${linkInBio || "ബയോ ലിങ്കിൽ"} ക്ലിക്ക് ചെയ്യൂ.`;
  const captionEn =
    cleanText(raw.captionEn, 1600) ||
    `${productName} makes everyday life easier! ${price ? `Today's price: ₹${price}` : "Special offer today"}${offer ? ` · ${offer}` : ""}. Tap ${linkInBio || "the link in bio"} to order before stock ends.`;
  const caption = language === "english" ? captionEn : language === "malayalam" ? captionMl : `${captionMl}\n\n${captionEn}`;

  const rawTags = Array.isArray(raw.hashtags)
    ? raw.hashtags.map((t: any) => cleanText(t, 50)).filter(Boolean)
    : typeof raw.hashtags === "string"
    ? raw.hashtags.split(/[\s,]+/).map((t) => cleanText(t, 50)).filter(Boolean)
    : [];
  const hashtags = Array.from(
    new Set([
      ...rawTags.map((t: string) => (t.startsWith("#") ? t : `#${t}`)),
      ...categoryHashtags(productName, description, category),
    ])
  ).slice(0, 16);

  return {
    success: true,
    title: cleanText(raw.title, 110) || `${productName} — Meesho Reel`,
    productName,
    description,
    category,
    price,
    mrp,
    offer,
    linkInBio,
    language,
    aspectRatio: "9:16",
    accentHex: accent,
    hook: {
      text: hookText,
      textMl: hookMl,
      textEn: hookEn,
      durationSec: 3,
      reason:
        cleanText(raw.hook?.reason, 240) ||
        "Price-led pattern interrupt with a product name in the first 2 seconds; visual demo keeps viewers past the 3-second drop-off point.",
    },
    loopEnding: {
      textMl: cleanText(raw.loopEnding?.textMl, 260) || `വീണ്ടും കാണൂ — ${linkInBio || "ബയോ ലിങ്കിൽ"} ഓർഡർ ചെയ്യാൻ മറക്കരുത്!`,
      textEn: cleanText(raw.loopEnding?.textEn, 260) || `Watch again — remember to order from ${linkInBio || "the link in bio"}!`,
      note: "Ends by calling back to the opening hook so the reel loops and lifts watch time.",
    },
    scenes,
    caption,
    captionMl,
    captionEn,
    hashtags,
    captionWithHashtags: `${caption}\n\n${hashtags.join(" ")}`,
    cta: `${linkInBio || "Link in bio"} • Order before stock ends`,
    provider,
    model,
    usedFallback: false,
    aiAvailable: true,
    fallbackReason: fallbackOccurred ? "Primary provider failed; aiProviderManager fallback response used." : undefined,
    createdAt: new Date().toISOString(),
  };
}

function buildFallbackReelScript(
  args: {
    productName: string;
    description: string;
    price: number | null;
    mrp: number | null;
    offer: string;
    linkInBio: string;
    category: string;
    language: MeeshoLanguage;
    imageUrls?: string[];
  },
  fallbackReason: string
): MeeshoReelScriptPlan {
  const { productName, description, price, mrp, offer, linkInBio, category, language, imageUrls } = args;
  const fallback = buildFallbackBeatTexts({ productName, description, price, mrp, offer, linkInBio, language });
  const accent = accentForCategory(category);
  const scenes: MeeshoReelScene[] = BEAT_ORDER.map((beat, idx) => {
    const meta = BEAT_META[beat];
    const fb = fallback.texts[beat];
    return {
      sceneIndex: idx + 1,
      beat,
      beatLabel: meta.label,
      title: meta.title,
      durationSec: meta.durationSec,
      isHook: beat === "hook",
      narrationMl: fb.ml,
      narrationEn: fb.en,
      subtitleMl: fb.subMl,
      subtitleEn: fb.subEn,
      visualPrompt: visualPromptForBeat(beat, productName, description, accent),
      cameraMotion: meta.cameraMotion,
      sfx: meta.sfx,
      moodColorHex: accent,
    };
  });

  const captionMl = `നിങ്ങളുടെ ദിവസം എളുപ്പമാക്കുന്ന ${productName}! ${price ? `ഇന്നത്തെ വില ₹${price}` : "ഇന്നത്തെ ഓഫർ"}${offer ? ` · ${offer}` : ""}. ഓർഡർ ചെയ്യാൻ ${linkInBio || "ബയോ ലിങ്കിൽ"} ക്ലിക്ക് ചെയ്യൂ.`;
  const captionEn = `${productName} makes everyday life easier! ${price ? `Today's price: ₹${price}` : "Special offer today"}${offer ? ` · ${offer}` : ""}. Tap ${linkInBio || "the link in bio"} to order before stock ends.`;
  const caption = language === "english" ? captionEn : language === "malayalam" ? captionMl : `${captionMl}\n\n${captionEn}`;
  const hashtags = categoryHashtags(productName, description, category);
  const hookMl = fallback.hookMl;
  const hookEn = fallback.hookEn;

  return {
    success: true,
    title: `${productName} — Meesho Affiliate Reel`,
    productName,
    description,
    category,
    price,
    mrp,
    offer,
    linkInBio,
    language,
    aspectRatio: "9:16",
    accentHex: accent,
    hook: {
      text: language === "english" ? hookEn : hookMl,
      textMl: hookMl,
      textEn: hookEn,
      durationSec: 3,
      reason:
        "Price-led pattern interrupt with the product in the first 2 seconds; a clear benefit follows before viewers can scroll away.",
    },
    loopEnding: {
      textMl: `വീണ്ടും കാണൂ — ${linkInBio || "ബയോ ലിങ്കിൽ"} ഓർഡർ ചെയ്യാൻ മറക്കരുത്!`,
      textEn: `Watch again — remember to order from ${linkInBio || "the link in bio"}!`,
      note: "Ends with a loop-back CTA that repeats the offer and nudges the link-in-bio click.",
    },
    scenes,
    caption,
    captionMl,
    captionEn,
    hashtags,
    captionWithHashtags: `${caption}\n\n${hashtags.join(" ")}`,
    cta: `${linkInBio || "Link in bio"} • Order before stock ends`,
    provider: "local-meesho-engine",
    model: "product-reel-script-v1",
    usedFallback: true,
    aiAvailable: false,
    fallbackReason,
    productImages: imageUrls?.length ? imageUrls : undefined,
    createdAt: new Date().toISOString(),
  };
}

/**
 * Generates a 4-beat product Reel script (3s Hook → Problem-Solution → Price/Offer → Link-in-Bio CTA)
 * with captions, hashtags and 9:16 scene metadata for the Video Studio.
 */
export async function generateMeeshoReelScript(
  input: MeeshoReelScriptInput
): Promise<MeeshoReelScriptPlan> {
  const productName = cleanText(input.productName || input.category || "Featured Product", 120) || "Featured Product";
  const description = cleanText(input.description || "", 900) || `${productName} — a useful everyday product at a budget price.`;
  const price = cleanPrice(input.price);
  const mrp = cleanPrice(input.mrp);
  const offer = cleanText(input.offer || "", 140);
  const linkInBio = cleanText(input.linkInBio || "Link in bio", 80);
  const category = cleanText(input.category || "Everyday Essentials", 80) || "Everyday Essentials";
  const language = resolveMeeshoLanguage(input.language);
  const imageUrls = Array.isArray(input.imageUrls)
    ? input.imageUrls.filter((u): u is string => typeof u === "string" && u.length > 0).slice(0, 4)
    : [];

  let rawText = "";
  let provider = "aiProviderManager";
  let model = "meesho-reel-copywriter";
  let aiAvailable = false;
  let fallbackOccurred = false;
  let fallbackReason = "AI provider unavailable; used the built-in Meesho Reel script engine.";

  try {
    const inference = await aiProviderManager.executeInference({
      systemPrompt:
        "You are a top Indian Instagram Reels affiliate copywriter who writes high-converting Malayalam and English product reels. Return ONLY valid JSON. No markdown or commentary.",
      prompt: `Write a high-converting 9:16 Instagram product Reel script for an Indian Meesho / Amazon / Flipkart affiliate product.
Product: ${productName}
Category: ${category}
Description: ${description}
Price: ${price ? `₹${price}` : "not provided"}
MRP: ${mrp ? `₹${mrp}` : "not provided"}
Offer: ${offer || "not provided"}
CTA / Link in bio: ${linkInBio}
Requested viewer language: ${language}

The script MUST have exactly 4 scenes in this order:
1. beat "hook" — a scroll-stopping 3-second hook (under ~12 words in English / ~14 words in Malayalam), isHook true, durationSec 3.
2. beat "problem_solution" — name one real buyer problem and present the product as the simple solution.
3. beat "price_offer" — reveal the price, MRP saving and offer/urgency.
4. beat "link_in_bio" — clear Link-in-Bio CTA that loops naturally back to the hook.
Always provide Malayalam narration in "narrationMl" and English narration in "narrationEn". Keep each spoken line natural, short and speakable (maximum 16-20 words). Also provide captions and 10-14 viral Indian hashtags.

Return JSON in this exact shape:
{
  "title": "reel title",
  "hook": {"textMl": "...", "textEn": "...", "reason": "why it stops the scroll"},
  "scenes": [
    {"beat": "hook", "title": "Hook", "durationSec": 3, "narrationMl": "...", "narrationEn": "...", "subtitleMl": "...", "subtitleEn": "...", "visualPrompt": "vertical 9:16 product visual prompt, no text"},
    {"beat": "problem_solution", "title": "Problem & Solution", "durationSec": 5.5, "narrationMl": "...", "narrationEn": "...", "subtitleMl": "...", "subtitleEn": "...", "visualPrompt": "..."},
    {"beat": "price_offer", "title": "Price & Offer", "durationSec": 5, "narrationMl": "...", "narrationEn": "...", "subtitleMl": "...", "subtitleEn": "...", "visualPrompt": "..."},
    {"beat": "link_in_bio", "title": "Link-in-Bio CTA", "durationSec": 4.5, "narrationMl": "...", "narrationEn": "...", "subtitleMl": "...", "subtitleEn": "...", "visualPrompt": "..."}
  ],
  "loopEnding": {"textMl": "...", "textEn": "...", "note": "why it loops"},
  "captionMl": "Malayalam caption with CTA",
  "captionEn": "English caption with CTA",
  "hashtags": ["#MeeshoFinds", "#MalayalamReels"]
}`,
      temperature: 0.8,
      maxTokens: 2800,
    });
    provider = inference.providerUsed || provider;
    model = inference.model || model;
    fallbackOccurred = Boolean(inference.fallbackOccurred);
    aiAvailable = inference.available !== false;
    rawText = typeof inference.text === "string" ? inference.text : "";
    if (inference.available === false) {
      fallbackReason = inference.error
        ? `AI provider unavailable: ${String(inference.error).slice(0, 140)}`
        : "AI provider unavailable; used the built-in Meesho Reel script engine.";
    }
  } catch (err: any) {
    fallbackReason = `AI provider error: ${String(err?.message || err).slice(0, 140)}`;
  }

  if (aiAvailable && rawText.trim()) {
    const parsed = parseJsonObject(rawText);
    if (parsed) {
      const normalized = normalizeAiScript(parsed, {
        productName,
        description,
        price,
        mrp,
        offer,
        linkInBio,
        category,
        language,
        provider,
        model,
        fallbackOccurred,
      });
      if (normalized) {
        normalized.productImages = imageUrls.length ? imageUrls : undefined;
        return normalized;
      }
      fallbackReason = "AI Reel script response did not follow the required JSON schema; used the built-in product Reel engine.";
    } else {
      fallbackReason = "AI Reel script response was not valid JSON; used the built-in product Reel engine.";
    }
  }

  return buildFallbackReelScript(
    { productName, description, price, mrp, offer, linkInBio, category, language, imageUrls },
    fallbackReason
  );
}

export const MEESHO_CATEGORIES = Array.from(new Set(PRODUCT_CATALOG.map((p) => p.category)));
