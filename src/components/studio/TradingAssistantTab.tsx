import React, { useState, useMemo, useRef, useEffect } from "react";
import { subscribeTabActions } from "../../state/appActionBus";
import ReactMarkdown from "react-markdown";
import {
  Upload,
  TrendingUp,
  Search,
  ExternalLink,
  Loader2,
  AlertCircle,
  Info,
  Calculator,
  X,
} from "lucide-react";

interface NewsSource {
  url: string;
  title: string;
}

const TIMEFRAMES = ["Auto", "5m", "15m", "1h", "4h", "1D", "1W"];
const QUICK_MARKETS = ["Bitcoin BTC", "S&P 500 SPY", "NVIDIA NVDA", "EUR/USD", "Gold XAU"];

export const TradingAssistantTab: React.FC = () => {
  // Chart Analyzer state
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [imageDataUrl, setImageDataUrl] = useState<string | null>(null);
  const [imageMime, setImageMime] = useState<string>("image/png");
  const [imageName, setImageName] = useState<string>("");
  const [timeframe, setTimeframe] = useState<string>("Auto");
  const [notes, setNotes] = useState<string>("");
  const [chartAnalysis, setChartAnalysis] = useState<string | null>(null);
  const [chartModel, setChartModel] = useState<string | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [chartError, setChartError] = useState<string | null>(null);

  // Position Size / Risk Calculator state
  const [accountSize, setAccountSize] = useState<string>("10000");
  const [riskPercent, setRiskPercent] = useState<string>("1");
  const [entryPrice, setEntryPrice] = useState<string>("100");
  const [stopLoss, setStopLoss] = useState<string>("95");
  const [takeProfit, setTakeProfit] = useState<string>("115");

  // Live Market News state
  const [newsQuery, setNewsQuery] = useState<string>("");
  const [newsSummary, setNewsSummary] = useState<string | null>(null);
  const [newsSources, setNewsSources] = useState<NewsSource[]>([]);
  const [newsModel, setNewsModel] = useState<string | null>(null);
  const [groundingNote, setGroundingNote] = useState<string | null>(null);
  const [isSearchingNews, setIsSearchingNews] = useState(false);
  const [newsError, setNewsError] = useState<string | null>(null);

  const calc = useMemo(() => {
    const acct = Number(accountSize);
    const riskPct = Number(riskPercent);
    const entry = Number(entryPrice);
    const stop = Number(stopLoss);
    const target = Number(takeProfit);

    if (!Number.isFinite(acct) || acct <= 0 || !Number.isFinite(riskPct) || riskPct <= 0) {
      return { valid: false, reason: "Enter a positive account balance and risk percentage." };
    }
    if (!Number.isFinite(entry) || entry <= 0 || !Number.isFinite(stop) || stop <= 0) {
      return { valid: false, reason: "Enter valid positive entry and stop-loss prices." };
    }
    const riskPerUnit = Math.abs(entry - stop);
    if (riskPerUnit === 0) {
      return { valid: false, reason: "Stop-loss price must differ from entry price." };
    }

    const direction = entry > stop ? "Long" : "Short";
    const dollarRisk = acct * (riskPct / 100);
    const units = dollarRisk / riskPerUnit;
    const positionValue = units * entry;
    const leverage = positionValue / acct;

    let rewardRatio: number | null = null;
    let potentialProfit: number | null = null;
    let targetWarning: string | null = null;

    if (takeProfit.trim() !== "" && Number.isFinite(target) && target > 0) {
      const aligned =
        (direction === "Long" && target > entry) ||
        (direction === "Short" && target < entry);
      if (!aligned) {
        targetWarning =
          direction === "Long"
            ? "For a Long setup, take-profit is usually above entry."
            : "For a Short setup, take-profit is usually below entry.";
      } else {
        const rewardPerUnit = Math.abs(target - entry);
        rewardRatio = rewardPerUnit / riskPerUnit;
        potentialProfit = units * rewardPerUnit;
      }
    }

    return {
      valid: true,
      direction,
      dollarRisk,
      riskPerUnit,
      units,
      positionValue,
      leverage,
      rewardRatio,
      potentialProfit,
      targetWarning,
    };
  }, [accountSize, riskPercent, entryPrice, stopLoss, takeProfit]);

  const handleFileChange = (file: File | undefined) => {
    if (!file) return;
    if (!["image/png", "image/jpeg", "image/webp"].includes(file.type)) {
      setChartError("Please choose a PNG, JPG, or WEBP image file.");
      return;
    }
    if (file.size > 7 * 1024 * 1024) {
      setChartError("Please choose an image smaller than 7 MB.");
      return;
    }
    setChartError(null);
    setChartAnalysis(null);
    setImageName(file.name);
    setImageMime(file.type);
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setImageDataUrl(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleAnalyzeChart = async () => {
    if (!imageDataUrl || isAnalyzing) return;
    setIsAnalyzing(true);
    setChartError(null);
    try {
      const res = await fetch("/api/studio/trading-chart", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          imageBase64: imageDataUrl,
          mimeType: imageMime,
          timeframe: timeframe === "Auto" ? "" : timeframe,
          notes,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data?.success) {
        throw new Error(data?.error || `Analysis failed (${res.status})`);
      }
      setChartAnalysis(String(data.analysis || ""));
      setChartModel(data.model || "gemini-helium");
    } catch (err: any) {
      setChartError(err?.message || "Failed to analyze chart screenshot.");
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleSearchNews = async (overrideQuery?: string) => {
    const q = (overrideQuery ?? newsQuery).trim();
    if (!q || isSearchingNews) return;
    if (overrideQuery) setNewsQuery(overrideQuery);
    setIsSearchingNews(true);
    setNewsError(null);
    try {
      const res = await fetch("/api/studio/trading-news", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query: q }),
      });
      const data = await res.json();
      if (!res.ok || !data?.success) {
        throw new Error(data?.error || `News lookup failed (${res.status})`);
      }
      setNewsSummary(String(data.summary || ""));
      setNewsSources(Array.isArray(data.sources) ? data.sources : []);
      setGroundingNote(data.groundingNote ? String(data.groundingNote) : null);
      setNewsModel(data.model || "gemini-3.5-flash-lite");
    } catch (err: any) {
      setNewsError(err?.message || "Failed to fetch live market news.");
    } finally {
      setIsSearchingNews(false);
    }
  };

  useEffect(() => {
    return subscribeTabActions("trading_assistant", (payload) => {
      const q = String(payload.parameters?.query || "").trim();
      if (!q) return;
      if (payload.action === "set_news_query") {
        setNewsQuery(q);
      } else if (payload.action === "fetch_news") {
        void handleSearchNews(q);
      }
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-800 pb-4">
        <div>
          <h2 className="text-xl font-semibold text-slate-100 tracking-tight">
            Trading Assistant
          </h2>
          <p className="text-sm text-slate-400 mt-1">
            Study chart patterns from screenshots, calculate position risk, and read live grounded market news.
          </p>
        </div>
        <div className="text-xs text-slate-400 font-mono">
          <span>Google Search grounding</span>
        </div>
      </div>

      {/* Clear Educational Disclaimer */}
      <div className="flex items-start gap-3 p-3.5 rounded-xl bg-amber-950/25 border border-amber-500/30 text-xs text-amber-200 leading-relaxed">
        <Info className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
        <p>
          <strong className="font-semibold text-amber-100">Educational disclaimer:</strong> Chart explanations, risk calculations, and market news summaries are provided strictly for educational and informational purposes. They do not constitute financial, investment, or trading advice. Always verify data independently and manage risk carefully.
        </p>
      </div>

      {/* Top 2-Column Workspace: Chart Analyzer + Risk Calculator */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Chart Screenshot Analyzer */}
        <div className="xl:col-span-7 rounded-xl bg-slate-900 border border-slate-800 p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-100 flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-sky-400" />
              Chart Screenshot Pattern Analysis
            </h3>
            {chartModel && (
              <span className="text-[11px] font-mono text-slate-400">{chartModel}</span>
            )}
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            className="hidden"
            onChange={(e) => handleFileChange(e.target.files?.[0])}
          />

          {!imageDataUrl ? (
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                handleFileChange(e.dataTransfer.files?.[0]);
              }}
              className="w-full h-48 rounded-xl border border-dashed border-slate-700 hover:border-sky-400/70 bg-slate-950/70 flex flex-col items-center justify-center gap-2 p-6 text-center transition-colors cursor-pointer"
            >
              <Upload className="w-6 h-6 text-slate-400" />
              <span className="text-sm font-medium text-slate-200">
                Upload a trading chart screenshot
              </span>
              <span className="text-xs text-slate-500">
                Drag and drop or click to browse · PNG, JPG, or WEBP up to 7 MB
              </span>
            </button>
          ) : (
            <div className="relative rounded-xl overflow-hidden border border-slate-800 bg-slate-950">
              <img
                src={imageDataUrl}
                alt="Uploaded trading chart screenshot"
                className="w-full max-h-72 object-contain"
              />
              <button
                type="button"
                onClick={() => {
                  setImageDataUrl(null);
                  setImageName("");
                  setChartAnalysis(null);
                  if (fileInputRef.current) fileInputRef.current.value = "";
                }}
                className="absolute top-2.5 right-2.5 p-1.5 rounded-lg bg-slate-900/90 hover:bg-slate-800 text-slate-300 border border-slate-700 cursor-pointer"
                aria-label="Remove chart screenshot"
              >
                <X className="w-4 h-4" />
              </button>
              <div className="px-3 py-1.5 text-xs text-slate-400 border-t border-slate-800 truncate font-mono">
                {imageName}
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label htmlFor="chart-tf" className="block text-xs text-slate-400 mb-1">
                Timeframe
              </label>
              <select
                id="chart-tf"
                value={timeframe}
                onChange={(e) => setTimeframe(e.target.value)}
                className="w-full rounded-lg bg-slate-950 border border-slate-800 px-3 py-2 text-xs text-slate-100 focus:outline-none focus:border-sky-400"
              >
                {TIMEFRAMES.map((tf) => (
                  <option key={tf} value={tf}>
                    {tf}
                  </option>
                ))}
              </select>
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="chart-notes" className="block text-xs text-slate-400 mb-1">
                Optional focus note
              </label>
              <input
                id="chart-notes"
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="e.g., Check if this looks like a breakout or bull flag"
                className="w-full rounded-lg bg-slate-950 border border-slate-800 px-3 py-2 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-sky-400"
              />
            </div>
          </div>

          <button
            type="button"
            onClick={() => void handleAnalyzeChart()}
            disabled={!imageDataUrl || isAnalyzing}
            className="w-full sm:w-auto px-5 py-2.5 rounded-xl bg-sky-500 hover:bg-sky-400 disabled:opacity-50 text-slate-950 text-sm font-semibold transition-colors flex items-center justify-center gap-2 cursor-pointer"
          >
            {isAnalyzing ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Analyzing Chart...</span>
              </>
            ) : (
              <span>Explain Chart Patterns</span>
            )}
          </button>

          {chartError && (
            <div
              role="alert"
              className="flex items-start gap-2 p-3 rounded-lg bg-rose-950/40 border border-rose-500/40 text-xs text-rose-200"
            >
              <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
              <span>{chartError}</span>
            </div>
          )}

          {chartAnalysis && (
            <div className="pt-4 border-t border-slate-800 prose prose-invert prose-sm max-w-none prose-headings:text-slate-100 prose-p:text-slate-300 prose-li:text-slate-300 prose-strong:text-white">
              <ReactMarkdown>{chartAnalysis}</ReactMarkdown>
            </div>
          )}
        </div>

        {/* Position Size & Risk Calculator */}
        <div className="xl:col-span-5 rounded-xl bg-slate-900 border border-slate-800 p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-100 flex items-center gap-2">
              <Calculator className="w-4 h-4 text-sky-400" />
              Position Size & Risk Calculator
            </h3>
            {calc.valid && (
              <span
                className={`text-xs font-mono font-medium ${
                  calc.direction === "Long" ? "text-emerald-400" : "text-rose-400"
                }`}
              >
                {calc.direction} Setup
              </span>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="calc-acct" className="block text-xs text-slate-400 mb-1">
                Account Balance ($)
              </label>
              <input
                id="calc-acct"
                type="number"
                min="0"
                step="any"
                value={accountSize}
                onChange={(e) => setAccountSize(e.target.value)}
                className="w-full rounded-lg bg-slate-950 border border-slate-800 px-3 py-2 text-sm font-mono tabular-nums text-slate-100 focus:outline-none focus:border-sky-400"
              />
            </div>
            <div>
              <label htmlFor="calc-risk" className="block text-xs text-slate-400 mb-1">
                Risk per Trade (%)
              </label>
              <input
                id="calc-risk"
                type="number"
                min="0"
                max="100"
                step="0.1"
                value={riskPercent}
                onChange={(e) => setRiskPercent(e.target.value)}
                className="w-full rounded-lg bg-slate-950 border border-slate-800 px-3 py-2 text-sm font-mono tabular-nums text-slate-100 focus:outline-none focus:border-sky-400"
              />
            </div>
            <div>
              <label htmlFor="calc-entry" className="block text-xs text-slate-400 mb-1">
                Entry Price
              </label>
              <input
                id="calc-entry"
                type="number"
                min="0"
                step="any"
                value={entryPrice}
                onChange={(e) => setEntryPrice(e.target.value)}
                className="w-full rounded-lg bg-slate-950 border border-slate-800 px-3 py-2 text-sm font-mono tabular-nums text-slate-100 focus:outline-none focus:border-sky-400"
              />
            </div>
            <div>
              <label htmlFor="calc-stop" className="block text-xs text-slate-400 mb-1">
                Stop Loss
              </label>
              <input
                id="calc-stop"
                type="number"
                min="0"
                step="any"
                value={stopLoss}
                onChange={(e) => setStopLoss(e.target.value)}
                className="w-full rounded-lg bg-slate-950 border border-slate-800 px-3 py-2 text-sm font-mono tabular-nums text-slate-100 focus:outline-none focus:border-sky-400"
              />
            </div>
            <div className="col-span-2">
              <label htmlFor="calc-tp" className="block text-xs text-slate-400 mb-1">
                Take Profit (optional)
              </label>
              <input
                id="calc-tp"
                type="number"
                min="0"
                step="any"
                value={takeProfit}
                onChange={(e) => setTakeProfit(e.target.value)}
                className="w-full rounded-lg bg-slate-950 border border-slate-800 px-3 py-2 text-sm font-mono tabular-nums text-slate-100 focus:outline-none focus:border-sky-400"
              />
            </div>
          </div>

          {!calc.valid ? (
            <p className="text-xs text-amber-300 pt-2 border-t border-slate-800">{calc.reason}</p>
          ) : (
            <dl className="grid grid-cols-2 gap-x-4 gap-y-3 pt-4 border-t border-slate-800 text-xs">
              <div>
                <dt className="text-slate-400">Dollar Risk</dt>
                <dd className="text-base font-mono tabular-nums font-semibold text-rose-300 mt-0.5">
                  ${calc.dollarRisk!.toLocaleString(undefined, { maximumFractionDigits: 2 })}
                </dd>
              </div>
              <div>
                <dt className="text-slate-400">Position Size (Units)</dt>
                <dd className="text-base font-mono tabular-nums font-semibold text-white mt-0.5">
                  {calc.units!.toLocaleString(undefined, { maximumFractionDigits: 4 })}
                </dd>
              </div>
              <div>
                <dt className="text-slate-400">Position Value</dt>
                <dd className="text-sm font-mono tabular-nums text-slate-200 mt-0.5">
                  ${calc.positionValue!.toLocaleString(undefined, { maximumFractionDigits: 2 })}
                </dd>
              </div>
              <div>
                <dt className="text-slate-400">Effective Leverage</dt>
                <dd
                  className={`text-sm font-mono tabular-nums mt-0.5 ${
                    calc.leverage! > 1 ? "text-amber-300" : "text-slate-200"
                  }`}
                >
                  {calc.leverage!.toFixed(2)}x
                </dd>
              </div>
              {calc.rewardRatio !== null && calc.potentialProfit !== null && (
                <>
                  <div>
                    <dt className="text-slate-400">Reward / Risk</dt>
                    <dd className="text-sm font-mono tabular-nums font-semibold text-emerald-400 mt-0.5">
                      1 : {calc.rewardRatio.toFixed(2)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-400">Potential Profit</dt>
                    <dd className="text-sm font-mono tabular-nums font-semibold text-emerald-400 mt-0.5">
                      +${calc.potentialProfit.toLocaleString(undefined, { maximumFractionDigits: 2 })}
                    </dd>
                  </div>
                </>
              )}
              {calc.targetWarning && (
                <div className="col-span-2 text-xs text-amber-300">{calc.targetWarning}</div>
              )}
            </dl>
          )}
        </div>
      </div>

      {/* Live Market News (Google Search Grounding) */}
      <div className="rounded-xl bg-slate-900 border border-slate-800 p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-semibold text-slate-100 flex items-center gap-2">
            <Search className="w-4 h-4 text-sky-400" />
            Live Market News
          </h3>
          {newsModel && (
            <span className="text-[11px] font-mono text-slate-400">
              Grounded via Google Search · {newsModel}
            </span>
          )}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            void handleSearchNews();
          }}
          className="flex flex-col sm:flex-row gap-2.5"
        >
          <input
            type="text"
            value={newsQuery}
            onChange={(e) => setNewsQuery(e.target.value)}
            placeholder="Search a ticker, pair, or macro topic (e.g., AAPL earnings, Federal Reserve, ETH)..."
            className="flex-1 rounded-xl bg-slate-950 border border-slate-800 px-4 py-2.5 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-sky-400"
          />
          <button
            type="submit"
            disabled={isSearchingNews || !newsQuery.trim()}
            className="px-5 py-2.5 rounded-xl bg-sky-500 hover:bg-sky-400 disabled:opacity-50 text-slate-950 text-sm font-semibold transition-colors flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer"
          >
            {isSearchingNews ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Searching...</span>
              </>
            ) : (
              <span>Fetch News</span>
            )}
          </button>
        </form>

        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs text-slate-500">Quick lookup:</span>
          {QUICK_MARKETS.map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => void handleSearchNews(m)}
              className="px-2.5 py-1 rounded-lg bg-slate-950 hover:bg-slate-800 border border-slate-800 text-xs text-slate-300 hover:text-white transition-colors cursor-pointer"
            >
              {m}
            </button>
          ))}
        </div>

        {newsError && (
          <div
            role="alert"
            className="flex items-start gap-2 p-3 rounded-lg bg-rose-950/40 border border-rose-500/40 text-xs text-rose-200"
          >
            <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
            <span>{newsError}</span>
          </div>
        )}

        {newsSummary && (
          <div className="pt-4 border-t border-slate-800 space-y-4">
            {groundingNote && (
              <div className="flex items-start gap-2 p-3 rounded-lg bg-slate-950 border border-slate-800 text-xs text-slate-300">
                <Info className="w-3.5 h-3.5 text-amber-400 shrink-0 mt-0.5" />
                <span>{groundingNote}</span>
              </div>
            )}
            <div className="prose prose-invert prose-sm max-w-none prose-headings:text-slate-100 prose-p:text-slate-300 prose-li:text-slate-300 prose-strong:text-white">
              <ReactMarkdown>{newsSummary}</ReactMarkdown>
            </div>

            {newsSources.length > 0 && (
              <div className="pt-3 border-t border-slate-800/80 space-y-2">
                <p className="text-xs font-medium text-slate-400">Sources</p>
                <div className="flex flex-wrap gap-x-4 gap-y-2">
                  {newsSources.map((src) => (
                    <a
                      key={src.url}
                      href={src.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-xs text-sky-400 hover:text-sky-300 hover:underline flex items-center gap-1"
                    >
                      <span className="truncate max-w-[260px]">{src.title}</span>
                      <ExternalLink className="w-3 h-3 shrink-0" />
                    </a>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
