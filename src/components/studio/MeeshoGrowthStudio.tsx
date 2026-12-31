// File: src/components/studio/MeeshoGrowthStudio.tsx
// Meesho Affiliate & Dropshipping Growth Studio — connected to Jarvis (action bus),
// the 9:16 Viral Reels Studio and the Instagram Graph API publishing bridge.

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  BadgeCheck,
  Calculator,
  CalendarClock,
  Check,
  CheckCircle2,
  Clock,
  Code2,
  Copy,
  Download,
  ExternalLink,
  Film,
  ImagePlus,
  IndianRupee,
  Instagram,
  Link2,
  Loader2,
  Package,
  RefreshCw,
  Rocket,
  Send,
  ShoppingBag,
  Sparkles,
  Tag,
  TrendingUp,
  Upload,
  Wand2,
  X,
} from "lucide-react";
import { subscribeTabActions } from "../../state/appActionBus";
import { dispatchTabAction } from "../../state/appActionBus";
import { calculateMeeshoProfit } from "../../../shared/meesho_profit";

interface MeeshoGrowthStudioProps {
  onOpenVideoStudio?: () => void;
}

interface ProductIdea {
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
  targetBuyer: {
    segment: string;
    ageGroup: string;
    region: string;
    painPoints: string[];
    buyingTrigger: string;
  };
  whyWinning: string;
  winningAngle: string;
  sourcingTip: string;
  reelHookIdea: string;
  keywords: string[];
}

interface ResearchMeta {
  provider: string;
  model: string;
  usedFallback: boolean;
  fallbackReason?: string;
}

interface ReelScene {
  sceneIndex: number;
  beat: "hook" | "problem_solution" | "price_offer" | "link_in_bio";
  beatLabel: string;
  title: string;
  durationSec: number;
  isHook: boolean;
  narrationMl: string;
  narrationEn: string;
  subtitleMl: string;
  subtitleEn: string;
  visualPrompt: string;
  cameraMotion: string;
  sfx: string;
  moodColorHex: string;
}

interface ReelScriptPlan {
  success: true;
  title: string;
  productName: string;
  description: string;
  category: string;
  price: number | null;
  mrp: number | null;
  offer: string;
  linkInBio: string;
  language: "malayalam" | "english" | "bilingual";
  aspectRatio: "9:16";
  accentHex: string;
  hook: { text: string; textMl: string; textEn: string; durationSec: number; reason: string };
  loopEnding: { textMl: string; textEn: string; note: string };
  scenes: ReelScene[];
  caption: string;
  captionMl: string;
  captionEn: string;
  hashtags: string[];
  captionWithHashtags: string;
  cta: string;
  provider: string;
  model: string;
  usedFallback: boolean;
  fallbackReason?: string;
  productImages?: string[];
  createdAt: string;
}

interface LatestReel {
  fileName: string;
  url: string;
  width?: number;
  height?: number;
  durationSec?: number;
  aspectRatio?: string;
  title?: string;
  renderedAt?: number;
}

interface SocialStatus {
  configured: boolean;
  missingEnv: string[];
  apiVersion?: string;
  jobs?: Array<{
    id: string;
    fileName?: string;
    scheduledAt: string;
    status: string;
    mediaId?: string;
    permalink?: string;
    error?: string;
  }>;
}

type TabKey = "research" | "profit" | "script" | "publish";

const TABS: Array<{ key: TabKey; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { key: "research", label: "Winning Products", icon: TrendingUp },
  { key: "profit", label: "Profit & RTO Calculator", icon: Calculator },
  { key: "script", label: "Product Reel Script", icon: Film },
  { key: "publish", label: "Instagram Publish", icon: Instagram },
];

const CATEGORY_OPTIONS = [
  "Kitchen & Home Essentials",
  "Home Organization",
  "Mobile Accessories",
  "Baby & Mom Care",
  "Festive & Home Decor",
  "Student & Desk Gadgets",
  "Pet Care",
  "Fashion Accessories",
  "Everyday Essentials",
];

const BEAT_STYLES: Record<ReelScene["beat"], { label: string; color: string; chip: string }> = {
  hook: { label: "3s Hook", color: "text-amber-300", chip: "bg-amber-500/15 border-amber-400/40 text-amber-200" },
  problem_solution: {
    label: "Problem → Solution",
    color: "text-sky-300",
    chip: "bg-sky-500/15 border-sky-400/40 text-sky-200",
  },
  price_offer: {
    label: "Price / Offer",
    color: "text-emerald-300",
    chip: "bg-emerald-500/15 border-emerald-400/40 text-emerald-200",
  },
  link_in_bio: {
    label: "Link-in-Bio CTA",
    color: "text-fuchsia-300",
    chip: "bg-fuchsia-500/15 border-fuchsia-400/40 text-fuchsia-200",
  },
};

const inputClass =
  "w-full rounded-lg bg-slate-950/80 border border-slate-700/80 focus:border-orange-400/70 focus:outline-none px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500";
const labelClass = "block text-[11px] font-semibold uppercase tracking-wide text-slate-400 mb-1.5";
const panelClass = "rounded-xl border border-slate-700/70 bg-slate-900/70 p-4";
const primaryBtn =
  "inline-flex items-center justify-center gap-2 rounded-lg bg-gradient-to-r from-orange-500 to-rose-500 hover:from-orange-400 hover:to-rose-400 disabled:opacity-50 disabled:cursor-not-allowed px-4 py-2 text-sm font-semibold text-white transition-all cursor-pointer";
const secondaryBtn =
  "inline-flex items-center justify-center gap-2 rounded-lg bg-slate-800/80 hover:bg-slate-700 border border-slate-600/70 disabled:opacity-45 disabled:cursor-not-allowed px-3.5 py-2 text-xs font-semibold text-slate-200 transition-all cursor-pointer";

function formatMoney(value: number): string {
  return `₹${Number.isFinite(value) ? value.toFixed(2) : "0.00"}`;
}

function safeFileNameFromSource(source: string): string | null {
  const trimmed = source.trim();
  if (!/^[A-Za-z0-9_.-]+\.(mp4|mov|m4v|webm)$/i.test(trimmed)) return null;
  return trimmed;
}

async function compressProductImage(file: File): Promise<string> {
  if (!file.type.startsWith("image/")) throw new Error("Only image files are allowed.");
  if (file.size > 12 * 1024 * 1024) throw new Error("Image is larger than 12 MB.");
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ""));
    reader.onerror = () => reject(new Error("Could not read image."));
    reader.readAsDataURL(file);
  });
  if (file.type === "image/svg+xml" || file.type === "image/gif") return dataUrl;
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error("Invalid image."));
      image.src = dataUrl;
    });
    const maxDim = 1280;
    const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(img.width * scale));
    canvas.height = Math.max(1, Math.round(img.height * scale));
    const ctx = canvas.getContext("2d");
    if (!ctx) return dataUrl;
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL("image/jpeg", 0.86);
  } catch {
    return dataUrl;
  }
}

async function copyText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {}
  try {
    const area = document.createElement("textarea");
    area.value = text;
    area.style.position = "fixed";
    area.style.opacity = "0";
    document.body.appendChild(area);
    area.select();
    const ok = document.execCommand("copy");
    document.body.removeChild(area);
    return ok;
  } catch {
    return false;
  }
}

export const MeeshoGrowthStudio: React.FC<MeeshoGrowthStudioProps> = ({ onOpenVideoStudio }) => {
  const [activeTab, setActiveTab] = useState<TabKey>("research");
  const [notice, setNotice] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // ----- Winning Product Research -----
  const [researchNiche, setResearchNiche] = useState("");
  const [researchBudget, setResearchBudget] = useState("");
  const [products, setProducts] = useState<ProductIdea[]>([]);
  const [researchMeta, setResearchMeta] = useState<ResearchMeta | null>(null);
  const [researchLoading, setResearchLoading] = useState(false);
  const [researchError, setResearchError] = useState<string | null>(null);

  // ----- Profit Margin & RTO Calculator -----
  const [showResearchJson, setShowResearchJson] = useState(false);
  const [profitInputs, setProfitInputs] = useState({
    supplierPrice: "185",
    sellingPrice: "499",
    adCost: "65",
    returnRatePct: "7",
  });
  const profitResult = useMemo(
    () =>
      calculateMeeshoProfit({
        supplierPrice: Number(profitInputs.supplierPrice),
        sellingPrice: Number(profitInputs.sellingPrice),
        adCost: Number(profitInputs.adCost),
        returnRatePct: Number(profitInputs.returnRatePct),
      }),
    [profitInputs]
  );

  // ----- Product -> Reel Script -----
  const [productImages, setProductImages] = useState<string[]>([]);
  const [scriptFields, setScriptFields] = useState({
    productName: "",
    description: "",
    price: "499",
    mrp: "999",
    offer: "Limited-time Meesho price",
    linkInBio: "Link in bio",
    category: "Everyday Essentials",
    language: "malayalam" as "malayalam" | "english" | "bilingual",
  });
  const [scriptPlan, setScriptPlan] = useState<ReelScriptPlan | null>(null);
  const [scriptLoading, setScriptLoading] = useState(false);
  const [scriptError, setScriptError] = useState<string | null>(null);
  const [sendingToStudio, setSendingToStudio] = useState(false);
  const imageInputRef = useRef<HTMLInputElement | null>(null);

  // ----- Instagram Publishing Bridge -----
  const [latestReel, setLatestReel] = useState<LatestReel | null>(null);
  const lastLatestFileNameRef = useRef<string>("");
  const [publishSource, setPublishSource] = useState("");
  const [publishCaption, setPublishCaption] = useState("");
  const [scheduleAtLocal, setScheduleAtLocal] = useState("");
  const [shareToFeed, setShareToFeed] = useState(true);
  const [socialStatus, setSocialStatus] = useState<SocialStatus | null>(null);
  const [publishing, setPublishing] = useState<"now" | "schedule" | null>(null);
  const [publishError, setPublishError] = useState<string | null>(null);
  const [publishResult, setPublishResult] = useState<any | null>(null);

  const showNotice = useCallback((message: string) => {
    setNotice(message);
    window.setTimeout(() => {
      setNotice((cur) => (cur === message ? null : cur));
    }, 6500);
  }, []);

  const handleCopy = useCallback(async (key: string, text: string) => {
    const ok = await copyText(text);
    if (ok) {
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey((cur) => (cur === key ? null : cur)), 1800);
    }
  }, []);

  // Hydrate latest rendered MP4 from Video Studio + listen for new renders
  useEffect(() => {
    const applyLatest = (reel: LatestReel | null) => {
      if (!reel?.fileName) return;
      setLatestReel(reel);
      setPublishSource((prev) => {
        const prevWasLatest =
          !prev ||
          prev === lastLatestFileNameRef.current ||
          prev === `/api/video/files/${encodeURIComponent(lastLatestFileNameRef.current)}` ||
          prev.endsWith(lastLatestFileNameRef.current);
        lastLatestFileNameRef.current = reel.fileName;
        return prevWasLatest ? reel.fileName : prev;
      });
    };
    try {
      const raw = localStorage.getItem("empire_latest_reel_mp4");
      if (raw) applyLatest(JSON.parse(raw));
    } catch {}
    const onRendered = (evt: Event) => {
      const detail = (evt as CustomEvent).detail as LatestReel | undefined;
      if (detail?.fileName) applyLatest(detail);
    };
    const onStorage = (evt: StorageEvent) => {
      if (evt.key !== "empire_latest_reel_mp4" || !evt.newValue) return;
      try {
        applyLatest(JSON.parse(evt.newValue));
      } catch {}
    };
    const onFocus = () => {
      try {
        const raw = localStorage.getItem("empire_latest_reel_mp4");
        if (raw) {
          const parsed = JSON.parse(raw);
          if (parsed?.fileName && parsed.fileName !== lastLatestFileNameRef.current && !lastLatestFileNameRef.current) {
            applyLatest(parsed);
          }
        }
      } catch {}
    };
    window.addEventListener("empire:reel-rendered", onRendered as EventListener);
    window.addEventListener("storage", onStorage);
    window.addEventListener("focus", onFocus);
    return () => {
      window.removeEventListener("empire:reel-rendered", onRendered as EventListener);
      window.removeEventListener("storage", onStorage);
      window.removeEventListener("focus", onFocus);
    };
  }, []);

  const refreshSocialStatus = useCallback(async () => {
    try {
      const res = await fetch("/api/social/instagram-publish");
      const data = await res.json();
      if (data?.success) setSocialStatus(data);
    } catch {}
  }, []);

  useEffect(() => {
    void refreshSocialStatus();
  }, [refreshSocialStatus]);

  useEffect(() => {
    if (activeTab === "publish") void refreshSocialStatus();
  }, [activeTab, refreshSocialStatus]);

  const runResearch = useCallback(
    async (overrideNiche?: string, overrideBudget?: string) => {
      const niche = (overrideNiche !== undefined ? overrideNiche : researchNiche).trim();
      const budget = (overrideBudget !== undefined ? overrideBudget : researchBudget).trim();
      setResearchLoading(true);
      setResearchError(null);
      try {
        const res = await fetch("/api/meesho/product-research", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            niche: niche || "high-demand low-return daily-use products for Indian resellers",
            budget: budget ? Number(budget) : undefined,
          }),
        });
        const data = await res.json();
        if (!res.ok || !data?.success || !Array.isArray(data.products)) {
          throw new Error(data?.error || "Product research failed.");
        }
        setProducts(data.products);
        setResearchMeta({
          provider: data.provider || "aiProviderManager",
          model: data.model || "meesho-product-researcher",
          usedFallback: Boolean(data.usedFallback),
          fallbackReason: data.fallbackReason,
        });
        showNotice(`Found ${data.products.length} winning product niches.`);
      } catch (err: any) {
        setResearchError(String(err?.message || err));
      } finally {
        setResearchLoading(false);
      }
    },
    [researchNiche, researchBudget, showNotice]
  );

  const runScript = useCallback(
    async (
      overrides: Partial<{
        productName: string;
        description: string;
        price: string;
        mrp: string;
        offer: string;
        linkInBio: string;
        category: string;
        language: "malayalam" | "english" | "bilingual";
      }> = {}
    ) => {
      const fields = { ...scriptFields, ...overrides };
      if (!fields.productName.trim() && !fields.description.trim()) {
        setScriptError("Add a product name or paste a product description first.");
        return;
      }
      setScriptLoading(true);
      setScriptError(null);
      try {
        const res = await fetch("/api/meesho/reel-script", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            productName: fields.productName.trim() || "Featured Product",
            description: fields.description.trim(),
            price: fields.price ? Number(fields.price) : undefined,
            mrp: fields.mrp ? Number(fields.mrp) : undefined,
            offer: fields.offer.trim(),
            linkInBio: fields.linkInBio.trim() || "Link in bio",
            category: fields.category,
            language: fields.language,
            imageUrls: productImages,
            imageCount: productImages.length,
          }),
        });
        const data = await res.json();
        if (!res.ok || !data?.success || !Array.isArray(data.scenes)) {
          throw new Error(data?.error || "Reel script generation failed.");
        }
        setScriptPlan(data);
        if (data.captionWithHashtags) setPublishCaption(data.captionWithHashtags);
        if (data.price) {
          setProfitInputs((prev) => ({ ...prev, sellingPrice: String(data.price) }));
        }
        showNotice(
          `4-beat Malayalam product Reel script ready (${data.usedFallback ? "built-in product copy engine" : `${data.provider} · ${data.model}`}).`
        );
      } catch (err: any) {
        setScriptError(String(err?.message || err));
      } finally {
        setScriptLoading(false);
      }
    },
    [scriptFields, productImages, showNotice]
  );

  const runResearchRef = useRef(runResearch);
  runResearchRef.current = runResearch;
  const runScriptRef = useRef(runScript);
  runScriptRef.current = runScript;

  // Jarvis action bus: research, script, calculator and publish-tab actions
  useEffect(() => {
    return subscribeTabActions("meesho_studio", async (directive) => {
      const act = (directive.action || "").toLowerCase().trim();
      const params = directive.parameters || {};
      if (act === "research_products" || act === "research" || act === "find_products") {
        setActiveTab("research");
        const niche = String(params.niche || params.query || params.category || params.prompt || "");
        const budget = params.budget !== undefined ? String(params.budget) : undefined;
        if (niche) setResearchNiche(niche);
        if (budget !== undefined) setResearchBudget(budget);
        await runResearchRef.current(niche, budget);
        return;
      }
      if (act === "calculate_profit" || act === "profit_calculator" || act === "rto_calculator") {
        setActiveTab("profit");
        setProfitInputs((prev) => ({
          supplierPrice: params.supplierPrice !== undefined ? String(params.supplierPrice) : prev.supplierPrice,
          sellingPrice: params.sellingPrice !== undefined ? String(params.sellingPrice) : prev.sellingPrice,
          adCost: params.adCost !== undefined ? String(params.adCost) : prev.adCost,
          returnRatePct:
            params.returnRatePct !== undefined
              ? String(params.returnRatePct)
              : params.returnRate !== undefined
              ? String(params.returnRate)
              : prev.returnRatePct,
        }));
        return;
      }
      if (act === "generate_reel_script" || act === "generate_script" || act === "create_reel" || act === "product_reel") {
        setActiveTab("script");
        const overrides: any = {};
        if (params.productName || params.title || params.product) overrides.productName = String(params.productName || params.title || params.product);
        if (params.description || params.prompt) overrides.description = String(params.description || params.prompt);
        if (params.price !== undefined) overrides.price = String(params.price);
        if (params.mrp !== undefined) overrides.mrp = String(params.mrp);
        if (params.offer) overrides.offer = String(params.offer);
        if (params.linkInBio) overrides.linkInBio = String(params.linkInBio);
        if (params.category) overrides.category = String(params.category);
        if (params.language) overrides.language = params.language;
        setScriptFields((prev) => ({ ...prev, ...overrides }));
        if (overrides.productName || overrides.description) {
          await runScriptRef.current(overrides);
        }
        return;
      }
      if (act === "publish_reel" || act === "open_publish" || act === "instagram_publish" || act === "publish") {
        setActiveTab("publish");
        return;
      }
      if (act === "open") {
        setActiveTab("research");
      }
    });
  }, []);

  const handleUseInCalculator = (product: ProductIdea) => {
    setProfitInputs({
      supplierPrice: String(product.supplierPrice),
      sellingPrice: String(product.suggestedSellingPrice),
      adCost: String(product.adCostPerOrder),
      returnRatePct: String(product.expectedReturnRatePct),
    });
    setActiveTab("profit");
    showNotice(`Loaded ${product.name} into the Profit & RTO Calculator.`);
  };

  const handleResearchToScript = async (product: ProductIdea) => {
    setScriptFields((prev) => ({
      ...prev,
      productName: product.name,
      description: `${product.name}. ${product.whyWinning}`,
      price: String(product.suggestedSellingPrice),
      mrp: String(Math.round(product.suggestedSellingPrice * 1.9)),
      offer: "Meesho special price — limited stock",
      linkInBio: "Link in bio",
      category: product.category,
    }));
    setActiveTab("script");
    await runScriptRef.current({
      productName: product.name,
      description: `${product.name}. ${product.whyWinning}`,
      price: String(product.suggestedSellingPrice),
      mrp: String(Math.round(product.suggestedSellingPrice * 1.9)),
      offer: "Meesho special price — limited stock",
      linkInBio: "Link in bio",
      category: product.category,
    });
  };

  const handleImageUpload = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setScriptError(null);
    const remaining = Math.max(0, 4 - productImages.length);
    const selected = Array.from(files).slice(0, remaining);
    try {
      const compressed = await Promise.all(selected.map((f) => compressProductImage(f)));
      setProductImages((prev) => [...prev, ...compressed].slice(0, 4));
    } catch (err: any) {
      setScriptError(String(err?.message || err));
    }
  };

  const handleSendToVideoStudio = () => {
    if (!scriptPlan) return;
    setSendingToStudio(true);
    const meeshoScript = {
      ...scriptPlan,
      genreLabel: "Meesho Product Promo",
      genreLabelMl: "മീഷോ പ്രൊഡക്ട് പ്രൊമോ",
      productImages: productImages.length ? productImages : undefined,
    };
    dispatchTabAction({
      target: "video_studio",
      action: "generate_story",
      parameters: {
        prompt: `${scriptPlan.productName}: ${scriptPlan.description}`.slice(0, 600),
        title: scriptPlan.title,
        genre: "tech",
        language: scriptPlan.language,
        aspectRatio: "9:16",
        autoPlay: true,
        clearPrevious: true,
        meeshoScript,
        productImages,
      },
    });
    showNotice("Sent to Video Studio — generating your 9:16 promo reel now.");
    try {
      onOpenVideoStudio?.();
    } catch {}
    window.setTimeout(() => setSendingToStudio(false), 1200);
  };

  const handlePublish = async (mode: "now" | "schedule") => {
    setPublishError(null);
    setPublishResult(null);
    const source = publishSource.trim();
    if (!source) {
      setPublishError("Render the reel in Video Studio first, or paste a rendered MP4 filename / HTTPS URL.");
      return;
    }
    if (mode === "schedule") {
      if (!scheduleAtLocal) {
        setPublishError("Choose a date and time to schedule the reel.");
        return;
      }
      const when = new Date(scheduleAtLocal);
      if (Number.isNaN(when.getTime()) || when.getTime() <= Date.now() + 5000) {
        setPublishError("Schedule time must be in the future.");
        return;
      }
    }
    setPublishing(mode);
    try {
      const isRemoteUrl = /^https?:\/\//i.test(source);
      const body: Record<string, any> = {
        caption: publishCaption,
        shareToFeed,
      };
      if (isRemoteUrl) body.videoUrl = source;
      else body.fileName = source;
      if (mode === "schedule") body.scheduledAt = new Date(scheduleAtLocal).toISOString();

      const res = await fetch("/api/social/instagram-publish", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (!res.ok || !data?.success) {
        setPublishError(data?.error || `Instagram publish failed (HTTP ${res.status}).`);
        setPublishResult(data);
        await refreshSocialStatus();
        return;
      }
      setPublishResult(data);
      showNotice(
        data.status === "scheduled"
          ? `Reel scheduled for ${new Date(data.scheduledAt).toLocaleString()}.`
          : `Published to Instagram${data.mediaId ? ` (media ${data.mediaId})` : ""}.`
      );
      await refreshSocialStatus();
    } catch (err: any) {
      setPublishError(String(err?.message || err));
    } finally {
      setPublishing(null);
    }
  };

  const manualDownloadUrl = useMemo(() => {
    const source = publishSource.trim();
    if (!source) return "";
    if (/^https?:\/\//i.test(source)) return source;
    const file = safeFileNameFromSource(source);
    if (!file) return "";
    if (latestReel?.fileName === file && latestReel.url) return latestReel.url;
    return `/api/video/files/${encodeURIComponent(file)}`;
  }, [publishSource, latestReel]);

  const minScheduleValue = useMemo(() => {
    const d = new Date(Date.now() + 60000);
    const pad = (n: number) => String(n).padStart(2, "0");
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
  }, []);

  return (
    <div className="space-y-5 text-slate-100 max-w-6xl mx-auto">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-orange-500/25 pb-4">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-lg bg-orange-500/15 border border-orange-400/40 flex items-center justify-center text-orange-300 shrink-0">
            <ShoppingBag className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-white tracking-tight flex flex-wrap items-center gap-2">
              <span>Meesho Affiliate &amp; Dropshipping Growth Studio</span>
              <span className="px-2 py-0.5 text-[10px] font-mono rounded bg-orange-500/15 text-orange-200 border border-orange-400/40">
                Jarvis Connected
              </span>
              <span className="px-2 py-0.5 text-[10px] font-mono rounded bg-fuchsia-500/15 text-fuchsia-200 border border-fuchsia-400/40">
                9:16 Reel Pipeline
              </span>
            </h2>
            <p className="text-xs text-slate-400 mt-1">
              Winning product research · exact Profit &amp; RTO math · 4-beat Malayalam product Reels · Instagram Graph API publishing.
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button type="button" onClick={() => void runResearch()} className={secondaryBtn} disabled={researchLoading}>
            {researchLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />}
            <span>Refresh Research</span>
          </button>
          {onOpenVideoStudio && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onOpenVideoStudio?.();
              }}
              className={secondaryBtn}
            >
              <Film className="w-3.5 h-3.5 text-cyan-300" />
              <span>Open Video Studio</span>
            </button>
          )}
        </div>
      </div>

      {notice && (
        <div className="rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-200 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      {/* Tabs */}
      <div className="flex flex-nowrap overflow-x-auto no-scrollbar sm:flex-wrap gap-2 pb-1 [-webkit-overflow-scrolling:touch]">
        {TABS.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => setActiveTab(tab.key)}
              className={`min-h-[40px] inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold border transition-all cursor-pointer whitespace-nowrap shrink-0 touch-manipulation ${
                active
                  ? "bg-orange-500/20 border-orange-400/60 text-white"
                  : "bg-slate-900/60 border-slate-700/70 text-slate-400 hover:text-slate-100 hover:border-slate-500"
              }`}
            >
              <Icon className={`w-4 h-4 shrink-0 ${active ? "text-orange-300" : ""}`} />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* ---------------- Winning Products ---------------- */}
      {activeTab === "research" && (
        <div className="space-y-4">
          <div className={panelClass}>
            <div className="grid grid-cols-1 md:grid-cols-[1fr_200px_auto] gap-3 items-end">
              <div>
                <label className={labelClass} htmlFor="meesho-niche">
                  Product niche / target buyer
                </label>
                <input
                  id="meesho-niche"
                  className={inputClass}
                  value={researchNiche}
                  onChange={(e) => setResearchNiche(e.target.value)}
                  placeholder="e.g. kitchen gadgets for working moms, hostel room essentials, pet care..."
                  onKeyDown={(e) => {
                    if (e.key === "Enter") void runResearch();
                  }}
                />
              </div>
              <div>
                <label className={labelClass} htmlFor="meesho-budget">
                  Max supplier price (₹)
                </label>
                <input
                  id="meesho-budget"
                  type="number"
                  min={0}
                  className={inputClass}
                  value={researchBudget}
                  onChange={(e) => setResearchBudget(e.target.value)}
                  placeholder="Optional"
                />
              </div>
              <button type="button" className={primaryBtn} onClick={() => void runResearch()} disabled={researchLoading}>
                {researchLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
                <span>{researchLoading ? "Researching..." : "Find Winning Products"}</span>
              </button>
            </div>
            <p className="mt-2 text-[11px] text-slate-500">
              aiProviderManager ranks high-demand, low-return niches for Meesho, Amazon &amp; Flipkart resellers with target buyer psychology.
            </p>
          </div>

          {researchError && (
            <div className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-200 flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{researchError}</span>
            </div>
          )}

          {researchMeta && (
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400">
              <div className="flex flex-wrap items-center gap-2">
                <span className="px-2 py-1 rounded bg-slate-800/80 border border-slate-700 font-mono">
                  {researchMeta.usedFallback ? "Built-in research catalogue" : `${researchMeta.provider} · ${researchMeta.model}`}
                </span>
                {researchMeta.usedFallback && researchMeta.fallbackReason && (
                  <span className="text-slate-500">{researchMeta.fallbackReason}</span>
                )}
              </div>
              {products.length > 0 && (
                <button
                  type="button"
                  onClick={() => setShowResearchJson((v) => !v)}
                  className="min-h-[32px] inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-slate-900 border border-slate-700 text-slate-200 hover:border-orange-400/50 font-mono text-[10px] cursor-pointer touch-manipulation"
                >
                  <Code2 className="w-3.5 h-3.5 text-orange-300" />
                  <span>{showResearchJson ? "Hide JSON" : "View JSON"}</span>
                </button>
              )}
            </div>
          )}

          {showResearchJson && products.length > 0 && (
            <pre className="max-h-56 overflow-auto rounded-xl border border-orange-400/30 bg-[#050a14] p-3 font-mono text-[10px] text-orange-100">
              {JSON.stringify(
                { query: researchNiche, count: products.length, products },
                null,
                2
              )}
            </pre>
          )}

          {products.length > 0 && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {products.map((product) => (
                <div key={product.id} className={panelClass}>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="text-[10px] font-mono uppercase tracking-wide text-orange-300">{product.category}</div>
                      <h3 className="text-base font-bold text-white leading-snug mt-0.5">{product.name}</h3>
                    </div>
                    <span
                      className={`px-2 py-0.5 text-[10px] font-semibold rounded border shrink-0 ${
                        product.returnRisk === "Low"
                          ? "bg-emerald-500/15 border-emerald-400/40 text-emerald-200"
                          : product.returnRisk === "Medium"
                          ? "bg-amber-500/15 border-amber-400/40 text-amber-200"
                          : "bg-rose-500/15 border-rose-400/40 text-rose-200"
                      }`}
                    >
                      {product.returnRisk} return risk
                    </span>
                  </div>

                  <div className="flex flex-wrap gap-1.5 mt-2">
                    {product.platforms.map((p) => (
                      <span key={p} className="px-2 py-0.5 rounded bg-slate-800 text-[10px] text-slate-300 border border-slate-700">
                        {p}
                      </span>
                    ))}
                    <span className="px-2 py-0.5 rounded bg-sky-500/10 text-[10px] text-sky-200 border border-sky-400/30">
                      Demand {product.demandScore}/100
                    </span>
                    <span className="px-2 py-0.5 rounded bg-slate-800 text-[10px] text-slate-300 border border-slate-700">
                      Competition: {product.competition}
                    </span>
                  </div>

                  <div className="grid grid-cols-3 gap-2 mt-3 text-center">
                    <div className="rounded-lg bg-slate-950/70 border border-slate-800 p-2">
                      <div className="text-[10px] text-slate-500">Supplier</div>
                      <div className="text-sm font-bold text-slate-100">₹{product.supplierPrice}</div>
                    </div>
                    <div className="rounded-lg bg-slate-950/70 border border-slate-800 p-2">
                      <div className="text-[10px] text-slate-500">Sell at</div>
                      <div className="text-sm font-bold text-emerald-300">₹{product.suggestedSellingPrice}</div>
                    </div>
                    <div className="rounded-lg bg-slate-950/70 border border-slate-800 p-2">
                      <div className="text-[10px] text-slate-500">Ad / order</div>
                      <div className="text-sm font-bold text-slate-100">₹{product.adCostPerOrder}</div>
                    </div>
                  </div>

                  <div className="mt-3 space-y-1.5 text-xs text-slate-300">
                    <p>
                      <span className="text-slate-500">Buyer: </span>
                      {product.targetBuyer.segment} · {product.targetBuyer.ageGroup} · {product.targetBuyer.region}
                    </p>
                    <p>
                      <span className="text-slate-500">Why they buy: </span>
                      {product.targetBuyer.buyingTrigger}
                    </p>
                    <p>
                      <span className="text-slate-500">Why it wins: </span>
                      {product.whyWinning}
                    </p>
                    <p>
                      <span className="text-slate-500">Winning angle: </span>
                      {product.winningAngle}
                    </p>
                  </div>

                  <div className="mt-3 rounded-lg bg-orange-500/10 border border-orange-400/25 px-3 py-2 text-xs text-orange-100">
                    <span className="font-semibold">Reel hook idea: </span>
                    {product.reelHookIdea}
                  </div>

                  <div className="mt-3 flex flex-wrap gap-2">
                    <button type="button" className={secondaryBtn} onClick={() => handleUseInCalculator(product)}>
                      <Calculator className="w-3.5 h-3.5" />
                      <span>Use in Calculator</span>
                    </button>
                    <button type="button" className={primaryBtn} onClick={() => void handleResearchToScript(product)}>
                      <Film className="w-3.5 h-3.5" />
                      <span>Create Reel Script</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {!researchLoading && products.length === 0 && !researchError && (
            <div className={`${panelClass} text-center py-10 text-sm text-slate-400`}>
              <TrendingUp className="w-8 h-8 mx-auto mb-2 text-orange-300/70" />
              Enter a niche or click <span className="text-slate-200">Find Winning Products</span> to load high-demand, low-return ideas.
            </div>
          )}
        </div>
      )}

      {/* ---------------- Profit & RTO Calculator ---------------- */}
      {activeTab === "profit" && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className={panelClass}>
            <h3 className="text-sm font-bold text-white flex items-center gap-2 mb-4">
              <Calculator className="w-4 h-4 text-emerald-300" />
              Profit Margin &amp; RTO Calculator
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className={labelClass} htmlFor="supplier-price">
                  Supplier Price (₹)
                </label>
                <input
                  id="supplier-price"
                  type="number"
                  min={0}
                  step={1}
                  className={inputClass}
                  value={profitInputs.supplierPrice}
                  onChange={(e) => setProfitInputs((p) => ({ ...p, supplierPrice: e.target.value }))}
                />
              </div>
              <div>
                <label className={labelClass} htmlFor="selling-price">
                  Selling Price (₹)
                </label>
                <input
                  id="selling-price"
                  type="number"
                  min={0}
                  step={1}
                  className={inputClass}
                  value={profitInputs.sellingPrice}
                  onChange={(e) => setProfitInputs((p) => ({ ...p, sellingPrice: e.target.value }))}
                />
              </div>
              <div>
                <label className={labelClass} htmlFor="ad-cost">
                  Ad Cost per Order (₹)
                </label>
                <input
                  id="ad-cost"
                  type="number"
                  min={0}
                  step={1}
                  className={inputClass}
                  value={profitInputs.adCost}
                  onChange={(e) => setProfitInputs((p) => ({ ...p, adCost: e.target.value }))}
                />
              </div>
              <div>
                <label className={labelClass} htmlFor="return-rate">
                  Return / RTO %
                </label>
                <input
                  id="return-rate"
                  type="number"
                  min={0}
                  max={100}
                  step={0.5}
                  className={inputClass}
                  value={profitInputs.returnRatePct}
                  onChange={(e) => setProfitInputs((p) => ({ ...p, returnRatePct: e.target.value }))}
                />
              </div>
            </div>
            <div className="mt-4 rounded-lg border border-slate-700/70 bg-slate-950/70 p-3 text-[11px] leading-relaxed text-slate-400">
              <p className="font-semibold text-slate-300 mb-1">Conservative RTO model</p>
              Supplier cost and ad cost are paid on every shipped order. A returned order earns no selling price and the supplier cost is treated as lost.
            </div>
            <button
              type="button"
              className={`${secondaryBtn} mt-3`}
              onClick={() =>
                setProfitInputs({ supplierPrice: "185", sellingPrice: "499", adCost: "65", returnRatePct: "7" })
              }
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Reset to sample product</span>
            </button>
          </div>

          <div className={panelClass}>
            <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">Net Profit per Order</div>
            <div
              className={`mt-1 text-4xl font-black tracking-tight tabular-nums ${
                profitResult.isProfitable ? "text-emerald-300" : "text-rose-300"
              }`}
            >
              {formatMoney(profitResult.netProfitPerOrder)}
            </div>
            <div
              className={`mt-2 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-semibold border ${
                profitResult.isProfitable
                  ? "bg-emerald-500/15 border-emerald-400/40 text-emerald-200"
                  : "bg-rose-500/15 border-rose-400/40 text-rose-200"
              }`}
            >
              {profitResult.isProfitable ? <BadgeCheck className="w-3.5 h-3.5" /> : <AlertTriangle className="w-3.5 h-3.5" />}
              <span>{profitResult.statusLabel}</span>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-2 text-xs">
              <div className="rounded-lg bg-slate-950/70 border border-slate-800 p-3">
                <div className="text-slate-500">Profit per delivered order</div>
                <div className="text-base font-bold text-slate-100 tabular-nums mt-0.5">
                  {formatMoney(profitResult.profitPerDeliveredOrder)}
                </div>
              </div>
              <div className="rounded-lg bg-slate-950/70 border border-slate-800 p-3">
                <div className="text-slate-500">Net margin</div>
                <div className="text-base font-bold text-slate-100 tabular-nums mt-0.5">{profitResult.netMarginPct.toFixed(2)}%</div>
              </div>
              <div className="rounded-lg bg-slate-950/70 border border-slate-800 p-3">
                <div className="text-slate-500">Expected revenue / order</div>
                <div className="text-base font-bold text-slate-100 tabular-nums mt-0.5">
                  {formatMoney(profitResult.expectedRevenuePerOrder)}
                </div>
              </div>
              <div className="rounded-lg bg-slate-950/70 border border-slate-800 p-3">
                <div className="text-slate-500">RTO loss per return</div>
                <div className="text-base font-bold text-amber-300 tabular-nums mt-0.5">
                  {formatMoney(profitResult.rtoLossPerReturnedOrder)}
                </div>
              </div>
              <div className="rounded-lg bg-slate-950/70 border border-slate-800 p-3">
                <div className="text-slate-500">Delivered orders</div>
                <div className="text-base font-bold text-slate-100 tabular-nums mt-0.5">{profitResult.deliveredSharePct.toFixed(2)}%</div>
              </div>
              <div className="rounded-lg bg-slate-950/70 border border-slate-800 p-3">
                <div className="text-slate-500">Break-even RTO</div>
                <div className="text-base font-bold text-slate-100 tabular-nums mt-0.5">
                  {profitResult.breakEvenReturnRatePct.toFixed(2)}%
                </div>
              </div>
            </div>

            <div className="mt-4 rounded-lg bg-slate-950/80 border border-slate-800 p-3">
              <div className="text-[10px] uppercase tracking-wide text-slate-500 mb-1">Exact calculation</div>
              <code className="text-xs text-emerald-200 break-words">{profitResult.formula}</code>
            </div>
          </div>
        </div>
      )}

      {/* ---------------- Product Reel Script ---------------- */}
      {activeTab === "script" && (
        <div className="space-y-4">
          <div className={panelClass}>
            <h3 className="text-sm font-bold text-white flex items-center gap-2 mb-4">
              <Wand2 className="w-4 h-4 text-fuchsia-300" />
              Product-to-Instagram Reel Pipeline
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div>
                <label className={labelClass} htmlFor="reel-product-name">
                  Product name
                </label>
                <input
                  id="reel-product-name"
                  className={inputClass}
                  value={scriptFields.productName}
                  onChange={(e) => setScriptFields((p) => ({ ...p, productName: e.target.value }))}
                  placeholder="e.g. Airtight Kitchen Storage Container Set"
                />
              </div>
              <div>
                <label className={labelClass} htmlFor="reel-category">
                  Category
                </label>
                <select
                  id="reel-category"
                  className={inputClass}
                  value={scriptFields.category}
                  onChange={(e) => setScriptFields((p) => ({ ...p, category: e.target.value }))}
                >
                  {CATEGORY_OPTIONS.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
              <div className="md:col-span-2">
                <label className={labelClass} htmlFor="reel-description">
                  Paste product description (or use uploaded images)
                </label>
                <textarea
                  id="reel-description"
                  rows={3}
                  className={inputClass}
                  value={scriptFields.description}
                  onChange={(e) => setScriptFields((p) => ({ ...p, description: e.target.value }))}
                  placeholder="Paste the Meesho / Amazon product description, key benefits and who it is for..."
                />
              </div>
              <div>
                <label className={labelClass} htmlFor="reel-price">
                  Selling price (₹)
                </label>
                <input
                  id="reel-price"
                  type="number"
                  min={0}
                  className={inputClass}
                  value={scriptFields.price}
                  onChange={(e) => setScriptFields((p) => ({ ...p, price: e.target.value }))}
                />
              </div>
              <div>
                <label className={labelClass} htmlFor="reel-mrp">
                  MRP (₹)
                </label>
                <input
                  id="reel-mrp"
                  type="number"
                  min={0}
                  className={inputClass}
                  value={scriptFields.mrp}
                  onChange={(e) => setScriptFields((p) => ({ ...p, mrp: e.target.value }))}
                />
              </div>
              <div>
                <label className={labelClass} htmlFor="reel-offer">
                  Offer / urgency line
                </label>
                <input
                  id="reel-offer"
                  className={inputClass}
                  value={scriptFields.offer}
                  onChange={(e) => setScriptFields((p) => ({ ...p, offer: e.target.value }))}
                  placeholder="e.g. Extra 10% off today only"
                />
              </div>
              <div>
                <label className={labelClass} htmlFor="reel-link">
                  Link-in-bio CTA text
                </label>
                <input
                  id="reel-link"
                  className={inputClass}
                  value={scriptFields.linkInBio}
                  onChange={(e) => setScriptFields((p) => ({ ...p, linkInBio: e.target.value }))}
                  placeholder="Link in bio"
                />
              </div>
              <div>
                <label className={labelClass} htmlFor="reel-language">
                  Reel language
                </label>
                <select
                  id="reel-language"
                  className={inputClass}
                  value={scriptFields.language}
                  onChange={(e) =>
                    setScriptFields((p) => ({ ...p, language: e.target.value as "malayalam" | "english" | "bilingual" }))
                  }
                >
                  <option value="malayalam">Malayalam (മലയാളം)</option>
                  <option value="english">English</option>
                  <option value="bilingual">Bilingual (Malayalam + English)</option>
                </select>
              </div>
              <div>
                <label className={labelClass}>Product images (optional, up to 4)</label>
                <input
                  ref={imageInputRef}
                  type="file"
                  accept="image/*"
                  multiple
                  className="hidden"
                  onChange={(e) => {
                    void handleImageUpload(e.target.files);
                    e.target.value = "";
                  }}
                />
                <button
                  type="button"
                  className={`${secondaryBtn} w-full`}
                  onClick={() => imageInputRef.current?.click()}
                  disabled={productImages.length >= 4}
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>{productImages.length >= 4 ? "4 images added" : "Upload product images"}</span>
                </button>
              </div>
            </div>

            {productImages.length > 0 && (
              <div className="mt-3 flex flex-wrap gap-2">
                {productImages.map((img, idx) => (
                  <div key={idx} className="relative w-20 h-20 rounded-lg overflow-hidden border border-slate-700 bg-slate-950">
                    <img src={img} alt={`Product upload ${idx + 1}`} className="w-full h-full object-cover" />
                    <button
                      type="button"
                      onClick={() => setProductImages((prev) => prev.filter((_, i) => i !== idx))}
                      className="absolute top-1 right-1 w-5 h-5 rounded-full bg-black/75 hover:bg-rose-600 text-white flex items-center justify-center cursor-pointer"
                      title="Remove image"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                ))}
              </div>
            )}

            {scriptError && (
              <div className="mt-3 rounded-lg border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-200 flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{scriptError}</span>
              </div>
            )}

            <div className="mt-4 flex flex-wrap gap-2">
              <button type="button" className={primaryBtn} onClick={() => void runScript()} disabled={scriptLoading}>
                {scriptLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Wand2 className="w-4 h-4" />}
                <span>{scriptLoading ? "Writing Malayalam Reel Script..." : "Generate Reel Script"}</span>
              </button>
              {scriptPlan && (
                <button
                  type="button"
                  className="min-h-[40px] inline-flex items-center justify-center gap-2 rounded-lg bg-gradient-to-r from-cyan-500 to-blue-500 hover:from-cyan-400 hover:to-blue-400 px-4 py-2 text-xs sm:text-sm font-semibold text-white cursor-pointer touch-manipulation"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleSendToVideoStudio();
                  }}
                  disabled={sendingToStudio}
                >
                  {sendingToStudio ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                  <span>Send Script to Malayalam Video Studio</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>

          {scriptPlan && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-base font-bold text-white">{scriptPlan.title}</h3>
                  <div className="text-[11px] text-slate-400 mt-0.5">
                    {scriptPlan.usedFallback
                      ? "Built-in product Reel copy engine"
                      : `${scriptPlan.provider} · ${scriptPlan.model}`}{" "}
                    · 9:16 · 3s Hook → Problem-Solution → Price/Offer → Link-in-Bio CTA
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    className={secondaryBtn}
                    onClick={() => void handleCopy("caption", scriptPlan.captionWithHashtags)}
                  >
                    {copiedKey === "caption" ? <Check className="w-3.5 h-3.5 text-emerald-300" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedKey === "caption" ? "Copied" : "Copy Caption + Hashtags"}</span>
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {scriptPlan.scenes.map((scene) => {
                  const beatStyle = BEAT_STYLES[scene.beat];
                  return (
                    <div key={scene.sceneIndex} className={panelClass} style={{ borderColor: `${scene.moodColorHex}55` }}>
                      <div className="flex items-center justify-between gap-2">
                        <span className={`px-2 py-0.5 rounded border text-[10px] font-bold ${beatStyle.chip}`}>
                          {scene.sceneIndex}. {scene.beatLabel}
                        </span>
                        <span className="text-[10px] font-mono text-slate-400 inline-flex items-center gap-1">
                          <Clock className="w-3 h-3" />
                          {scene.durationSec.toFixed(1)}s
                        </span>
                      </div>
                      <h4 className={`text-sm font-bold mt-2 ${beatStyle.color}`}>{scene.title}</h4>
                      {scene.narrationMl && (
                        <p className="text-sm text-slate-100 mt-2 leading-relaxed">{scene.narrationMl}</p>
                      )}
                      {scene.narrationEn && (
                        <p className={`text-xs text-slate-400 mt-1.5 leading-relaxed ${scene.narrationMl ? "italic" : "text-slate-100 text-sm not-italic"}`}>
                          {scene.narrationEn}
                        </p>
                      )}
                      <p className="text-[10px] text-slate-500 mt-2 line-clamp-2">Visual: {scene.visualPrompt}</p>
                    </div>
                  );
                })}
              </div>

              <div className={`${panelClass} space-y-3`}>
                <div>
                  <div className="flex items-center justify-between gap-2 mb-1.5">
                    <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">Viral Caption</span>
                    <button
                      type="button"
                      className="text-[11px] text-cyan-300 hover:text-cyan-200 inline-flex items-center gap-1 cursor-pointer"
                      onClick={() => void handleCopy("captionBody", scriptPlan.caption)}
                    >
                      {copiedKey === "captionBody" ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                      <span>{copiedKey === "captionBody" ? "Copied" : "Copy caption"}</span>
                    </button>
                  </div>
                  <pre className="whitespace-pre-wrap text-xs text-slate-200 bg-slate-950/70 border border-slate-800 rounded-lg p-3 font-sans">
                    {scriptPlan.caption}
                  </pre>
                </div>
                <div>
                  <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-400 mb-1.5">Viral Hashtags</div>
                  <div className="flex flex-wrap gap-1.5">
                    {scriptPlan.hashtags.map((tag) => (
                      <span key={tag} className="px-2 py-0.5 rounded bg-fuchsia-500/10 border border-fuchsia-400/25 text-[11px] text-fuchsia-200">
                        {tag}
                      </span>
                    ))}
                  </div>
                </div>
                <div className="rounded-lg bg-slate-950/70 border border-slate-800 p-3 text-xs text-slate-300">
                  <span className="font-semibold text-slate-200">Loop ending: </span>
                  {scriptPlan.loopEnding.textMl || scriptPlan.loopEnding.textEn}
                </div>
                <button
                  type="button"
                  className={primaryBtn}
                  onClick={(e) => {
                    e.stopPropagation();
                    handleSendToVideoStudio();
                  }}
                  disabled={sendingToStudio}
                >
                  {sendingToStudio ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                  <span>Send to Video Studio — Generate 9:16 Promo</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ---------------- Instagram Publish ---------------- */}
      {activeTab === "publish" && (
        <div className="grid grid-cols-1 lg:grid-cols-[1.2fr_0.8fr] gap-4">
          <div className={`${panelClass} space-y-4`}>
            <h3 className="text-sm font-bold text-white flex items-center gap-2">
              <Instagram className="w-4 h-4 text-fuchsia-300" />
              Instagram Graph API Publishing Bridge
            </h3>

            {socialStatus && !socialStatus.configured && (
              <div className="rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-2.5 text-xs text-amber-100 flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                <div>
                  <p className="font-semibold">Meta publishing keys are not configured.</p>
                  <p className="mt-0.5 text-amber-200/85">
                    Add <code className="font-mono">INSTAGRAM_ACCESS_TOKEN</code> and{" "}
                    <code className="font-mono">INSTAGRAM_ACCOUNT_ID</code> to <code className="font-mono">.env</code>, plus a public HTTPS{" "}
                    <code className="font-mono">PUBLIC_BASE_URL</code> so Meta can download the MP4. You can still use the manual download below.
                  </p>
                </div>
              </div>
            )}
            {socialStatus?.configured && (
              <div className="rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-200 flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>Instagram Graph API is configured (API {socialStatus.apiVersion || "v27.0"}). Requires an Instagram Business/Creator account.</span>
              </div>
            )}

            <div>
              <label className={labelClass} htmlFor="publish-source">
                Rendered 9:16 MP4 filename or public HTTPS URL
              </label>
              <input
                id="publish-source"
                className={inputClass}
                value={publishSource}
                onChange={(e) => setPublishSource(e.target.value)}
                placeholder="studio_1080p_xxxx.mp4 or https://..."
              />
              {latestReel ? (
                <div className="mt-2 rounded-lg bg-slate-950/70 border border-slate-800 p-3 text-xs text-slate-300 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <BadgeCheck className="w-4 h-4 text-emerald-300" />
                    <span className="font-semibold text-slate-100">Latest Video Studio render</span>
                    <span className="text-slate-500 font-mono">
                      {latestReel.width && latestReel.height ? `${latestReel.width}×${latestReel.height}` : ""}
                      {latestReel.durationSec ? ` · ${latestReel.durationSec}s` : ""}
                    </span>
                  </div>
                  <div className="text-slate-400 break-all">
                    {latestReel.url} {latestReel.title ? `· ${latestReel.title}` : ""}
                  </div>
                  <button
                    type="button"
                    className="text-[11px] text-cyan-300 hover:text-cyan-200 inline-flex items-center gap-1 cursor-pointer"
                    onClick={() => setPublishSource(latestReel.fileName)}
                  >
                    <RefreshCw className="w-3 h-3" /> Use latest rendered reel
                  </button>
                </div>
              ) : (
                <p className="mt-2 text-[11px] text-slate-500">
                  Render a reel in the 9:16 Video Studio first — it will appear here automatically with a manual download link.
                </p>
              )}
            </div>

            <div>
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <label className={`${labelClass} mb-0`} htmlFor="publish-caption">
                  Reel caption
                </label>
                {scriptPlan && (
                  <button
                    type="button"
                    className="text-[11px] text-cyan-300 hover:text-cyan-200 cursor-pointer"
                    onClick={() => setPublishCaption(scriptPlan.captionWithHashtags)}
                  >
                    Use generated caption + hashtags
                  </button>
                )}
              </div>
              <textarea
                id="publish-caption"
                rows={6}
                className={inputClass}
                value={publishCaption}
                onChange={(e) => setPublishCaption(e.target.value)}
                placeholder="Caption with hashtags and Link-in-Bio CTA..."
              />
              <div className="text-right text-[10px] text-slate-500 mt-1">{publishCaption.length} / 2200</div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className={labelClass} htmlFor="publish-schedule">
                  Schedule date &amp; time (optional)
                </label>
                <input
                  id="publish-schedule"
                  type="datetime-local"
                  className={inputClass}
                  value={scheduleAtLocal}
                  min={minScheduleValue}
                  onChange={(e) => setScheduleAtLocal(e.target.value)}
                />
              </div>
              <div className="flex items-end">
                <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer pb-2">
                  <input
                    type="checkbox"
                    checked={shareToFeed}
                    onChange={(e) => setShareToFeed(e.target.checked)}
                    className="w-4 h-4 accent-orange-500"
                  />
                  Also share Reel to Feed
                </label>
              </div>
            </div>

            {publishError && (
              <div className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-200 flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{publishError}</span>
              </div>
            )}
            {publishResult?.success && (
              <div className="rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3 py-2.5 text-xs text-emerald-200 space-y-1">
                <div className="flex items-center gap-2 font-semibold">
                  <CheckCircle2 className="w-4 h-4" />
                  {publishResult.status === "scheduled" ? "Reel scheduled" : "Reel published to Instagram"}
                </div>
                {publishResult.status === "scheduled" && (
                  <div>
                    Job {publishResult.jobId} · {new Date(publishResult.scheduledAt).toLocaleString()}
                  </div>
                )}
                {publishResult.mediaId && <div>Media ID: {publishResult.mediaId}</div>}
                {publishResult.permalink && (
                  <a
                    href={publishResult.permalink}
                    target="_blank"
                    rel="noreferrer"
                    className="text-emerald-100 underline inline-flex items-center gap-1"
                  >
                    Open Instagram post <ExternalLink className="w-3 h-3" />
                  </a>
                )}
              </div>
            )}

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                className={primaryBtn}
                onClick={() => void handlePublish("now")}
                disabled={publishing !== null}
              >
                {publishing === "now" ? <Loader2 className="w-4 h-4 animate-spin" /> : <Rocket className="w-4 h-4" />}
                <span>{publishing === "now" ? "Publishing..." : "Publish Reel Now"}</span>
              </button>
              <button
                type="button"
                className={secondaryBtn}
                onClick={() => void handlePublish("schedule")}
                disabled={publishing !== null}
              >
                {publishing === "schedule" ? <Loader2 className="w-4 h-4 animate-spin" /> : <CalendarClock className="w-3.5 h-3.5" />}
                <span>{publishing === "schedule" ? "Scheduling..." : "Schedule Reel"}</span>
              </button>
              {manualDownloadUrl ? (
                <a
                  href={manualDownloadUrl}
                  download
                  target={/^https?:\/\//i.test(manualDownloadUrl) && !manualDownloadUrl.includes("/api/video/files/") ? "_blank" : undefined}
                  rel="noreferrer"
                  className={secondaryBtn}
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Manual Download MP4</span>
                </a>
              ) : (
                <span className={`${secondaryBtn} opacity-45 cursor-not-allowed`}>
                  <Download className="w-3.5 h-3.5" />
                  <span>Manual Download MP4</span>
                </span>
              )}
            </div>
            <p className="text-[11px] text-slate-500">
              Scheduling uses Empire OS&apos;s persistent local queue: the Graph API container is created and published at the scheduled time, because Instagram containers expire after 24 hours.
            </p>
          </div>

          <div className="space-y-4">
            <div className={panelClass}>
              <h4 className="text-sm font-bold text-white flex items-center gap-2 mb-3">
                <Package className="w-4 h-4 text-cyan-300" />
                How this pipeline connects
              </h4>
              <ol className="space-y-2.5 text-xs text-slate-300">
                {[
                  "Research a low-return product niche and check exact profit after RTO.",
                  "Generate the 4-beat Malayalam product Reel script, caption and hashtags.",
                  "Click Send to Video Studio — the 9:16 promo renders with upload photos, pop-up subtitles, voiceover and music.",
                  "Return here: the rendered MP4 appears automatically. Publish, schedule, or download it manually.",
                ].map((step, i) => (
                  <li key={i} className="flex items-start gap-2">
                    <span className="w-5 h-5 rounded-full bg-orange-500/15 border border-orange-400/40 text-orange-200 text-[10px] font-bold flex items-center justify-center shrink-0">
                      {i + 1}
                    </span>
                    <span>{step}</span>
                  </li>
                ))}
              </ol>
            </div>

            <div className={panelClass}>
              <div className="flex items-center justify-between gap-2 mb-2">
                <h4 className="text-sm font-bold text-white flex items-center gap-2">
                  <CalendarClock className="w-4 h-4 text-fuchsia-300" />
                  Schedule queue
                </h4>
                <button
                  type="button"
                  className="text-[11px] text-cyan-300 hover:text-cyan-200 inline-flex items-center gap-1 cursor-pointer"
                  onClick={() => void refreshSocialStatus()}
                >
                  <RefreshCw className="w-3 h-3" /> Refresh
                </button>
              </div>
              {socialStatus?.jobs && socialStatus.jobs.length > 0 ? (
                <div className="space-y-2">
                  {socialStatus.jobs.slice(0, 6).map((job) => (
                    <div key={job.id} className="rounded-lg bg-slate-950/70 border border-slate-800 p-2.5 text-[11px]">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-slate-200 font-mono truncate">{job.fileName || job.id}</span>
                        <span
                          className={`px-1.5 py-0.5 rounded border text-[10px] font-semibold ${
                            job.status === "published"
                              ? "bg-emerald-500/15 border-emerald-400/40 text-emerald-200"
                              : job.status === "failed"
                              ? "bg-rose-500/15 border-rose-400/40 text-rose-200"
                              : "bg-amber-500/15 border-amber-400/40 text-amber-200"
                          }`}
                        >
                          {job.status}
                        </span>
                      </div>
                      <div className="text-slate-400 mt-1">Scheduled: {new Date(job.scheduledAt).toLocaleString()}</div>
                      {job.permalink && (
                        <a href={job.permalink} target="_blank" rel="noreferrer" className="text-emerald-300 underline inline-flex items-center gap-1 mt-1">
                          View post <ExternalLink className="w-3 h-3" />
                        </a>
                      )}
                      {job.error && <div className="text-rose-300 mt-1">{job.error}</div>}
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-slate-500">No scheduled Reels yet.</p>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default MeeshoGrowthStudio;
