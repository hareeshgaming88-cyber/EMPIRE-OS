import React, { useState, useEffect } from "react";
import { subscribeTabActions } from "../../state/appActionBus";
import {
  Palette,
  Download,
  Copy,
  Check,
  Loader2,
  AlertCircle,
  ArrowRight,
  Sun,
  Moon,
} from "lucide-react";

interface PaletteSwatch {
  name: string;
  hex: string;
  role: string;
}

interface DesignResult {
  brandName: string;
  tagline: string;
  svgLogo: string;
  svgIcon: string;
  palette: PaletteSwatch[];
  fontPairing: { heading: string; body: string };
  bannerHtml: string;
}

const STYLE_OPTIONS = [
  "Minimal Geometric",
  "Bold Editorial",
  "Modern SaaS",
  "Emblem Badge",
];

const BANNER_FORMATS = [
  { id: "youtube", label: "YouTube Banner (16:9)" },
  { id: "twitter", label: "X / Twitter Header (3:1)" },
  { id: "linkedin", label: "LinkedIn Cover (4:1)" },
  { id: "instagram", label: "Instagram Story (9:16)" },
];

const SAMPLE_IDEAS = [
  "Roastery coffee brand named Northline",
  "Indie game studio called Pixel Harbor",
  "Personal finance newsletter named Clear Ledger",
];

function svgToDataUrl(svg: string): string {
  if (!svg) return "";
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

export const DesignHelperTab: React.FC = () => {
  const [prompt, setPrompt] = useState("");
  const [style, setStyle] = useState(STYLE_OPTIONS[0]);
  const [format, setFormat] = useState("youtube");
  const [design, setDesign] = useState<DesignResult | null>(null);
  const [modelUsed, setModelUsed] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lightBackdrop, setLightBackdrop] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const copyText = async (key: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 1600);
    } catch {
      // Ignore clipboard denial
    }
  };

  const downloadFile = (filename: string, content: string, mime: string) => {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!prompt.trim() || isLoading) return;
    setIsLoading(true);
    setError(null);

    try {
      const res = await fetch("/api/studio/design-helper", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt: prompt.trim(), style, format }),
      });
      const data = await res.json();
      if (!res.ok || !data?.success) {
        throw new Error(data?.error || `Request failed (${res.status})`);
      }
      setDesign(data.design as DesignResult);
      setModelUsed(data.model || "gemini-helium");
    } catch (err: any) {
      setError(err?.message || "Failed to generate design kit.");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    return subscribeTabActions("design_helper", (payload) => {
      const incomingPrompt = String(payload.parameters?.prompt || "").trim();
      if (!incomingPrompt) return;
      if (payload.action === "set_prompt" || payload.action === "generate_design") {
        setPrompt(incomingPrompt);
        if (payload.action === "generate_design") {
          void (async () => {
            setIsLoading(true);
            setError(null);
            try {
              const res = await fetch("/api/studio/design-helper", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ prompt: incomingPrompt, style, format }),
              });
              const data = await res.json();
              if (!res.ok || !data?.success) {
                throw new Error(data?.error || `Request failed (${res.status})`);
              }
              setDesign(data.design as DesignResult);
              setModelUsed(data.model || "gemini-helium");
            } catch (err: any) {
              setError(err?.message || "Failed to generate design kit.");
            } finally {
              setIsLoading(false);
            }
          })();
        }
      }
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [style, format]);

  const slug = (design?.brandName || "brand").toLowerCase().replace(/[^a-z0-9]+/g, "-");

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-800 pb-4">
        <div>
          <h2 className="text-xl font-semibold text-slate-100 tracking-tight">
            Design Helper
          </h2>
          <p className="text-sm text-slate-400 mt-1">
            Generate downloadable SVG logos, responsive social media banners, and matching hex color palettes.
          </p>
        </div>
        <div className="text-xs text-slate-400 font-mono">
          <span>Model: {modelUsed || "gemini-3.5-flash-lite"}</span>
        </div>
      </div>

      {/* Controls */}
      <form onSubmit={handleGenerate} className="space-y-4">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
          <div className="lg:col-span-6">
            <label htmlFor="design-prompt" className="block text-xs font-medium text-slate-300 mb-1.5">
              Brand or project description
            </label>
            <input
              id="design-prompt"
              type="text"
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="e.g., Minimal fintech app called Harbor Pay with calm slate and teal tones"
              className="w-full rounded-xl bg-slate-900 border border-slate-800 px-4 py-2.5 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-sky-400"
            />
          </div>

          <div className="lg:col-span-2">
            <label htmlFor="design-style" className="block text-xs font-medium text-slate-300 mb-1.5">
              Visual style
            </label>
            <select
              id="design-style"
              value={style}
              onChange={(e) => setStyle(e.target.value)}
              className="w-full rounded-xl bg-slate-900 border border-slate-800 px-3 py-2.5 text-sm text-slate-100 focus:outline-none focus:border-sky-400"
            >
              {STYLE_OPTIONS.map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
            </select>
          </div>

          <div className="lg:col-span-2">
            <label htmlFor="design-format" className="block text-xs font-medium text-slate-300 mb-1.5">
              Banner format
            </label>
            <select
              id="design-format"
              value={format}
              onChange={(e) => setFormat(e.target.value)}
              className="w-full rounded-xl bg-slate-900 border border-slate-800 px-3 py-2.5 text-sm text-slate-100 focus:outline-none focus:border-sky-400"
            >
              {BANNER_FORMATS.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.label}
                </option>
              ))}
            </select>
          </div>

          <div className="lg:col-span-2 flex items-end">
            <button
              type="submit"
              disabled={isLoading || !prompt.trim()}
              className="w-full px-4 py-2.5 rounded-xl bg-sky-500 hover:bg-sky-400 disabled:opacity-50 text-slate-950 text-sm font-semibold transition-colors flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer"
            >
              {isLoading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Designing...</span>
                </>
              ) : (
                <>
                  <span>Generate Kit</span>
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs text-slate-500">Examples:</span>
          {SAMPLE_IDEAS.map((idea) => (
            <button
              key={idea}
              type="button"
              onClick={() => setPrompt(idea)}
              className="px-3 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-800 text-xs text-slate-300 hover:text-white transition-colors cursor-pointer"
            >
              {idea}
            </button>
          ))}
        </div>
      </form>

      {error && (
        <div
          role="alert"
          className="flex items-start gap-2.5 p-3.5 rounded-xl bg-rose-950/40 border border-rose-500/40 text-sm text-rose-200"
        >
          <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {!design && !isLoading && (
        <div className="rounded-xl bg-slate-900/50 border border-slate-800 p-12 text-center space-y-2">
          <Palette className="w-6 h-6 text-slate-500 mx-auto" />
          <p className="text-sm font-medium text-slate-200">No design kit generated yet</p>
          <p className="text-xs text-slate-400 max-w-md mx-auto">
            Enter a brand description above to produce a custom SVG wordmark logo, square icon mark, 5-color hex palette, and responsive social media banner.
          </p>
        </div>
      )}

      {isLoading && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 animate-pulse">
          <div className="lg:col-span-2 h-52 rounded-xl bg-slate-900 border border-slate-800" />
          <div className="h-52 rounded-xl bg-slate-900 border border-slate-800" />
          <div className="lg:col-span-3 h-28 rounded-xl bg-slate-900 border border-slate-800" />
        </div>
      )}

      {design && !isLoading && (
        <div className="space-y-6">
          {/* Identity Summary */}
          <div className="flex flex-wrap items-baseline justify-between gap-2 pb-2 border-b border-slate-800/80">
            <div>
              <h3 className="text-lg font-semibold text-white">{design.brandName}</h3>
              {design.tagline && <p className="text-sm text-slate-400">{design.tagline}</p>}
            </div>
            <div className="text-xs text-slate-400">
              <span>Fonts: {design.fontPairing.heading} / {design.fontPairing.body}</span>
            </div>
          </div>

          {/* SVG Logos */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <div className="lg:col-span-2 rounded-xl bg-slate-900 border border-slate-800 overflow-hidden flex flex-col">
              <div className="flex items-center justify-between px-4 py-2.5 border-b border-slate-800 text-xs">
                <span className="font-medium text-slate-200">Primary Wordmark Logo (SVG)</span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setLightBackdrop((v) => !v)}
                    className="p-1.5 rounded-lg bg-slate-800 text-slate-300 hover:text-white cursor-pointer"
                    title="Toggle light/dark preview backdrop"
                    aria-label="Toggle light or dark preview backdrop"
                  >
                    {lightBackdrop ? <Moon className="w-3.5 h-3.5" /> : <Sun className="w-3.5 h-3.5" />}
                  </button>
                  <button
                    type="button"
                    onClick={() => void copyText("logo", design.svgLogo)}
                    className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 flex items-center gap-1 cursor-pointer"
                  >
                    {copiedKey === "logo" ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                    <span>{copiedKey === "logo" ? "Copied" : "Copy"}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => downloadFile(`${slug}-logo.svg`, design.svgLogo, "image/svg+xml")}
                    className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 flex items-center gap-1 cursor-pointer"
                  >
                    <Download className="w-3 h-3" />
                    <span>SVG</span>
                  </button>
                </div>
              </div>
              <div
                className={`flex-1 min-h-[180px] p-8 flex items-center justify-center transition-colors ${
                  lightBackdrop ? "bg-slate-100" : "bg-slate-950"
                }`}
              >
                <img
                  src={svgToDataUrl(design.svgLogo)}
                  alt={`${design.brandName} SVG logo`}
                  className="max-h-28 w-auto object-contain"
                />
              </div>
            </div>

            <div className="rounded-xl bg-slate-900 border border-slate-800 overflow-hidden flex flex-col">
              <div className="flex items-center justify-between px-4 py-2.5 border-b border-slate-800 text-xs">
                <span className="font-medium text-slate-200">Icon Mark</span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => void copyText("icon", design.svgIcon)}
                    className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 flex items-center gap-1 cursor-pointer"
                  >
                    {copiedKey === "icon" ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                    <span>Copy</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => downloadFile(`${slug}-icon.svg`, design.svgIcon, "image/svg+xml")}
                    className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 flex items-center gap-1 cursor-pointer"
                  >
                    <Download className="w-3 h-3" />
                    <span>SVG</span>
                  </button>
                </div>
              </div>
              <div
                className={`flex-1 min-h-[180px] p-8 flex items-center justify-center transition-colors ${
                  lightBackdrop ? "bg-slate-100" : "bg-slate-950"
                }`}
              >
                <img
                  src={svgToDataUrl(design.svgIcon)}
                  alt={`${design.brandName} SVG icon`}
                  className="w-24 h-24 object-contain"
                />
              </div>
            </div>
          </div>

          {/* Hex Color Palette */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="text-sm font-semibold text-slate-200">Color Palette</h4>
              <button
                type="button"
                onClick={() =>
                  void copyText(
                    "all-hex",
                    design.palette.map((c) => `${c.name}: ${c.hex}`).join("\n")
                  )
                }
                className="text-xs text-sky-400 hover:text-sky-300 flex items-center gap-1 cursor-pointer"
              >
                {copiedKey === "all-hex" ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedKey === "all-hex" ? "Copied palette" : "Copy all hex"}</span>
              </button>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
              {design.palette.map((swatch, idx) => (
                <button
                  key={`${swatch.hex}-${idx}`}
                  type="button"
                  onClick={() => void copyText(`hex-${idx}`, swatch.hex)}
                  className="rounded-xl overflow-hidden border border-slate-800 bg-slate-900 hover:border-slate-700 text-left transition-colors cursor-pointer"
                >
                  <div className="h-20 w-full" style={{ backgroundColor: swatch.hex }} />
                  <div className="p-3 space-y-0.5">
                    <div className="flex items-center justify-between text-xs font-mono tabular-nums text-slate-100">
                      <span>{swatch.hex}</span>
                      {copiedKey === `hex-${idx}` && <Check className="w-3 h-3 text-emerald-400" />}
                    </div>
                    <div className="text-xs text-slate-300 truncate">{swatch.name}</div>
                    <div className="text-[11px] text-slate-500 truncate">{swatch.role}</div>
                  </div>
                </button>
              ))}
            </div>
          </div>

          {/* Responsive Social Media Banner */}
          <div className="rounded-xl bg-slate-900 border border-slate-800 overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 border-b border-slate-800 text-xs">
              <span className="font-medium text-slate-200">
                Responsive Social Banner ({BANNER_FORMATS.find((b) => b.id === format)?.label})
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => void copyText("banner", design.bannerHtml)}
                  className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 flex items-center gap-1 cursor-pointer"
                >
                  {copiedKey === "banner" ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                  <span>{copiedKey === "banner" ? "Copied" : "Copy HTML/CSS"}</span>
                </button>
                <button
                  type="button"
                  onClick={() => downloadFile(`${slug}-banner.html`, design.bannerHtml, "text/html;charset=utf-8")}
                  className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 flex items-center gap-1 cursor-pointer"
                >
                  <Download className="w-3 h-3" />
                  <span>Download HTML</span>
                </button>
              </div>
            </div>
            <div className="p-4 bg-slate-950">
              <iframe
                title="Social Media Banner Preview"
                sandbox=""
                srcDoc={design.bannerHtml}
                className={`w-full rounded-lg border border-slate-800 bg-slate-900 ${
                  format === "instagram" ? "h-[520px] max-w-[360px] mx-auto block" : "h-[320px]"
                }`}
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
