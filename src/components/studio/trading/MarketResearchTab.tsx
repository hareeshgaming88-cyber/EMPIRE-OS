import React, { useEffect, useMemo, useRef, useState } from "react";
import ReactMarkdown from "react-markdown";
import {
  AlertCircle,
  ArrowDownRight,
  ArrowUpRight,
  Info,
  Loader2,
  RefreshCw,
  Search,
  Send,
  Sparkles,
  Star,
  TrendingUp,
} from "lucide-react";
import { PriceChart } from "./PriceChart";
import {
  fetchHistoryClient,
  fetchQuoteClient,
  formatCompactMoney,
  formatDate,
  formatPercent,
  formatPrice,
  formatVolume,
  num,
  QUICK_SYMBOLS,
  resolveSymbolClient,
  searchSymbolsClient,
  type MarketBar,
  type MarketQuote,
  type MarketSearchResult,
  type WatchlistItem,
} from "./TradingStudioShared";

interface MarketResearchTabProps {
  symbol: string;
  requestNonce: number;
  onSymbolChange: (symbol: string) => void;
  watchlist: WatchlistItem[];
  onAddToWatchlist: (quote: MarketQuote) => void;
  onRemoveFromWatchlist: (symbol: string) => void;
}

const RANGES = [
  { id: "1mo", label: "1M" },
  { id: "3mo", label: "3M" },
  { id: "6mo", label: "6M" },
  { id: "1y", label: "1Y" },
  { id: "2y", label: "2Y" },
  { id: "5y", label: "5Y" },
];

const QUICK_QUESTIONS = [
  "What does P/E ratio mean for a beginner?",
  "How do I read RSI, 50-DMA and 200-DMA?",
  "What are the main risks in this stock?",
  "ഈ ഓഹരിയുടെ അടിസ്ഥാനകാര്യങ്ങൾ ലളിതമായി വിശദീകരിക്കൂ",
];

function MetricCard({ label, value, sub, tone }: { label: string; value: string; sub?: string; tone?: string }) {
  return (
    <div className="rounded-lg border border-slate-800 bg-slate-950/70 px-3 py-2.5">
      <div className="text-[10px] uppercase tracking-wide text-slate-500">{label}</div>
      <div className={`text-sm font-mono tabular-nums font-semibold mt-0.5 ${tone || "text-slate-100"}`}>{value}</div>
      {sub && <div className="text-[10px] text-slate-500 mt-0.5">{sub}</div>}
    </div>
  );
}

function TechCard({ label, value, sub, tone }: { label: string; value: string; sub?: string; tone?: string }) {
  return (
    <div className="rounded-lg border border-slate-800 bg-slate-950/70 px-3 py-2.5">
      <div className="text-[10px] uppercase tracking-wide text-slate-500">{label}</div>
      <div className={`text-sm font-mono tabular-nums font-semibold mt-0.5 ${tone || "text-slate-100"}`}>{value}</div>
      {sub && <div className="text-[10px] text-slate-400 mt-0.5 leading-snug">{sub}</div>}
    </div>
  );
}

export const MarketResearchTab: React.FC<MarketResearchTabProps> = ({
  symbol,
  requestNonce,
  onSymbolChange,
  watchlist,
  onAddToWatchlist,
  onRemoveFromWatchlist,
}) => {
  const [query, setQuery] = useState(symbol);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [resolving, setResolving] = useState(false);
  const [suggestions, setSuggestions] = useState<MarketSearchResult[]>([]);
  const [suggestOpen, setSuggestOpen] = useState(false);
  const suggestBoxRef = useRef<HTMLDivElement | null>(null);

  const [quote, setQuote] = useState<MarketQuote | null>(null);
  const [bars, setBars] = useState<MarketBar[]>([]);
  const [loadingQuote, setLoadingQuote] = useState(true);
  const [loadingHistory, setLoadingHistory] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [historyError, setHistoryError] = useState<string | null>(null);
  const [range, setRange] = useState("1y");
  const [chartType, setChartType] = useState<"candles" | "line">("candles");

  const [language, setLanguage] = useState<"en" | "ml">("en");
  const [analysis, setAnalysis] = useState<string | null>(null);
  const [analysisMeta, setAnalysisMeta] = useState<{
    provider: string;
    model: string;
    usedLocalFallback: boolean;
    note: string | null;
    fallbackOccurred?: boolean;
  } | null>(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [analysisError, setAnalysisError] = useState<string | null>(null);

  const [question, setQuestion] = useState("");
  const [askAnswer, setAskAnswer] = useState<string | null>(null);
  const [askMeta, setAskMeta] = useState<{
    provider: string;
    model: string;
    usedLocalFallback: boolean;
    note: string | null;
  } | null>(null);
  const [asking, setAsking] = useState(false);
  const [askError, setAskError] = useState<string | null>(null);

  const [activeModel, setActiveModel] = useState<{ provider: string; model: string } | null>(null);

  const requestSeq = useRef(0);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/ai/models")
      .then((r) => r.json())
      .then((data) => {
        if (!cancelled && data?.active) {
          setActiveModel({ provider: String(data.active.provider || ""), model: String(data.active.model || "") });
        }
      })
      .catch(() => {
        // Model badge is optional.
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    const onOutside = (e: MouseEvent) => {
      if (suggestBoxRef.current && !suggestBoxRef.current.contains(e.target as Node)) {
        setSuggestOpen(false);
      }
    };
    document.addEventListener("mousedown", onOutside);
    return () => document.removeEventListener("mousedown", onOutside);
  }, []);

  useEffect(() => {
    if (!suggestOpen) return;
    const q = query.trim();
    if (q.length < 2 || q === quote?.symbol) {
      setSuggestions([]);
      return;
    }
    const timer = setTimeout(() => {
      searchSymbolsClient(q)
        .then((results) => setSuggestions(results.filter((r) => r.symbol !== quote?.symbol).slice(0, 7)))
        .catch(() => setSuggestions([]));
    }, 260);
    return () => clearTimeout(timer);
  }, [query, suggestOpen, quote?.symbol]);

  const loadHistory = async (forSymbol: string, nextRange: string) => {
    setLoadingHistory(true);
    setHistoryError(null);
    try {
      const history = await fetchHistoryClient(forSymbol, nextRange);
      setBars(Array.isArray(history.bars) ? history.bars : []);
    } catch (err: any) {
      setHistoryError(err?.message || "Could not load price history.");
      setBars([]);
    } finally {
      setLoadingHistory(false);
    }
  };

  useEffect(() => {
    const seq = ++requestSeq.current;
    let cancelled = false;
    setQuery(symbol);
    setQuote(null);
    setBars([]);
    setError(null);
    setHistoryError(null);
    setAnalysis(null);
    setAnalysisMeta(null);
    setAnalysisError(null);
    setAskAnswer(null);
    setAskMeta(null);
    setAskError(null);
    setSearchError(null);
    setLoadingQuote(true);
    setLoadingHistory(true);

    (async () => {
      try {
        const q = await fetchQuoteClient(symbol);
        if (cancelled || seq !== requestSeq.current) return;
        setQuote(q);
        setQuery(q.symbol);
        setLoadingQuote(false);
        try {
          const history = await fetchHistoryClient(q.symbol, range);
          if (cancelled || seq !== requestSeq.current) return;
          setBars(Array.isArray(history.bars) ? history.bars : []);
        } catch (histErr: any) {
          if (cancelled || seq !== requestSeq.current) return;
          setHistoryError(histErr?.message || "Could not load price history.");
        } finally {
          if (!cancelled && seq === requestSeq.current) setLoadingHistory(false);
        }
      } catch (err: any) {
        if (cancelled || seq !== requestSeq.current) return;
        setError(err?.message || "Could not load market data for this symbol.");
        setLoadingQuote(false);
        setLoadingHistory(false);
      }
    })();

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [symbol, requestNonce]);

  const handleRangeChange = (nextRange: string) => {
    setRange(nextRange);
    if (quote?.symbol) {
      void loadHistory(quote.symbol, nextRange);
    }
  };

  const handleSearchSubmit = async (e?: React.FormEvent, override?: string) => {
    e?.preventDefault();
    const raw = (override ?? query).trim();
    if (!raw || resolving) return;
    setResolving(true);
    setSearchError(null);
    setSuggestOpen(false);
    setSuggestions([]);
    try {
      const resolved = await resolveSymbolClient(raw);
      onSymbolChange(resolved);
    } catch (err: any) {
      setSearchError(err?.message || `Could not find "${raw}". Try RELIANCE.NS, TCS.NS, or ^NSEI.`);
    } finally {
      setResolving(false);
    }
  };

  const handlePickSuggestion = (r: MarketSearchResult) => {
    setQuery(r.symbol);
    setSuggestions([]);
    setSuggestOpen(false);
    setSearchError(null);
    onSymbolChange(r.symbol);
  };

  const handleAnalyze = async () => {
    if (!quote || analyzing) return;
    setAnalyzing(true);
    setAnalysisError(null);
    try {
      const res = await fetch("/api/market/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ symbol: quote.symbol, language }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.success) {
        throw new Error(data?.error || `Analysis failed (${res.status})`);
      }
      setAnalysis(String(data.analysis || ""));
      setAnalysisMeta({
        provider: String(data.provider || "local-tutor"),
        model: String(data.model || "local-rule-engine"),
        usedLocalFallback: Boolean(data.usedLocalFallback),
        note: data.note ? String(data.note) : null,
        fallbackOccurred: Boolean(data.fallbackOccurred),
      });
    } catch (err: any) {
      setAnalysisError(err?.message || "Could not generate the tutor analysis.");
    } finally {
      setAnalyzing(false);
    }
  };

  const handleAsk = async (override?: string) => {
    const q = (override ?? question).trim();
    if (!q || asking) return;
    if (override) setQuestion(override);
    setAsking(true);
    setAskError(null);
    try {
      const res = await fetch("/api/market/ask", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question: q, symbol: quote?.symbol || symbol, language }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.success) {
        throw new Error(data?.error || `Question failed (${res.status})`);
      }
      setAskAnswer(String(data.answer || ""));
      setAskMeta({
        provider: String(data.provider || "local-tutor"),
        model: String(data.model || "local-rule-engine"),
        usedLocalFallback: Boolean(data.usedLocalFallback),
        note: data.note ? String(data.note) : null,
      });
    } catch (err: any) {
      setAskError(err?.message || "Could not get an answer right now.");
    } finally {
      setAsking(false);
    }
  };

  const isWatchlisted = useMemo(
    () => Boolean(quote && watchlist.some((w) => w.symbol === quote.symbol)),
    [quote, watchlist]
  );

  const f = quote?.fundamentals;
  const t = quote?.technicals;
  const cs = quote?.currencySymbol || "₹";
  const changePositive = (quote?.changePercent ?? 0) >= 0;

  return (
    <div className="space-y-6">
      {/* Search + quick symbols */}
      <div className="rounded-xl bg-slate-900 border border-slate-800 p-4 sm:p-5 space-y-3">
        <form onSubmit={(e) => void handleSearchSubmit(e)} className="flex flex-col sm:flex-row gap-2.5">
          <div className="relative flex-1" ref={suggestBoxRef}>
            <Search className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setSuggestOpen(true);
                setSearchError(null);
              }}
              onFocus={() => setSuggestOpen(true)}
              placeholder="Search any stock or index — e.g., RELIANCE.NS, TCS, Infosys, NIFTY 50, AAPL"
              className="w-full rounded-xl bg-slate-950 border border-slate-800 pl-10 pr-3 py-2.5 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-sky-400"
              aria-label="Search stock or index"
            />
            {suggestOpen && suggestions.length > 0 && (
              <div className="absolute z-30 mt-1 w-full rounded-xl border border-slate-700 bg-slate-900 shadow-2xl overflow-hidden max-h-72 overflow-y-auto">
                {suggestions.map((s) => (
                  <button
                    key={`${s.symbol}-${s.exchange}`}
                    type="button"
                    onClick={() => handlePickSuggestion(s)}
                    className="w-full px-4 py-2.5 text-left hover:bg-slate-800 flex items-center justify-between gap-3 border-b border-slate-800/70 last:border-0 cursor-pointer"
                  >
                    <span className="min-w-0">
                      <span className="block text-sm font-mono text-sky-300">{s.symbol}</span>
                      <span className="block text-xs text-slate-400 truncate">{s.name}</span>
                    </span>
                    <span className="text-[10px] shrink-0 px-2 py-0.5 rounded bg-slate-800 text-slate-400">
                      {s.exchange || s.quoteType}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>
          <button
            type="submit"
            disabled={resolving || !query.trim()}
            className="px-5 py-2.5 rounded-xl bg-sky-500 hover:bg-sky-400 disabled:opacity-50 text-slate-950 text-sm font-semibold transition-colors flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer"
          >
            {resolving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />}
            Search & Load
          </button>
        </form>

        {searchError && (
          <div className="flex items-start gap-2 text-xs text-rose-300 bg-rose-950/30 border border-rose-500/30 rounded-lg p-2.5">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{searchError}</span>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs text-slate-500">Quick load:</span>
          {QUICK_SYMBOLS.map((s) => (
            <button
              key={s.symbol}
              type="button"
              onClick={() => onSymbolChange(s.symbol)}
              className={`px-2.5 py-1 rounded-lg border text-xs transition-colors cursor-pointer ${
                quote?.symbol === s.symbol || symbol === s.symbol
                  ? "bg-sky-500/15 border-sky-500/50 text-sky-300"
                  : "bg-slate-950 border-slate-800 text-slate-300 hover:text-white hover:border-slate-600"
              }`}
            >
              {s.label}
            </button>
          ))}
        </div>
      </div>

      {loadingQuote && !quote ? (
        <div className="rounded-xl border border-slate-800 bg-slate-900 p-10 flex flex-col items-center justify-center gap-3 text-slate-400">
          <Loader2 className="w-6 h-6 animate-spin text-sky-400" />
          <span className="text-sm">Loading live quote, fundamentals and history…</span>
        </div>
      ) : error && !quote ? (
        <div className="rounded-xl border border-rose-500/30 bg-rose-950/20 p-6 space-y-3">
          <div className="flex items-start gap-2 text-sm text-rose-200">
            <AlertCircle className="w-5 h-5 shrink-0 mt-0.5 text-rose-400" />
            <span>{error}</span>
          </div>
          <button
            type="button"
            onClick={() => onSymbolChange(symbol)}
            className="px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs text-slate-200 flex items-center gap-2 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" /> Retry
          </button>
        </div>
      ) : quote ? (
        <>
          {/* Quote header */}
          <div className="rounded-xl bg-slate-900 border border-slate-800 p-5 space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-lg sm:text-xl font-semibold text-slate-100">{quote.name}</h3>
                  <span className="text-xs font-mono px-2 py-0.5 rounded bg-slate-800 text-sky-300">{quote.symbol}</span>
                  {quote.exchange && (
                    <span className="text-[11px] px-2 py-0.5 rounded bg-slate-800 text-slate-400">{quote.exchange}</span>
                  )}
                  <span className="text-[11px] px-2 py-0.5 rounded bg-slate-800 text-slate-400">{quote.quoteType}</span>
                </div>
                <div className="mt-2 flex flex-wrap items-baseline gap-3">
                  <span className="text-3xl font-mono tabular-nums font-bold text-white">
                    {formatPrice(quote.price, cs)}
                  </span>
                  <span
                    className={`flex items-center gap-1 text-sm font-mono tabular-nums font-semibold ${
                      changePositive ? "text-emerald-400" : "text-rose-400"
                    }`}
                  >
                    {changePositive ? <ArrowUpRight className="w-4 h-4" /> : <ArrowDownRight className="w-4 h-4" />}
                    {quote.change >= 0 ? "+" : ""}
                    {num(quote.change)} ({formatPercent(quote.changePercent)})
                  </span>
                  <span className="text-[11px] text-slate-500 font-mono">
                    {quote.marketState !== "UNKNOWN" ? quote.marketState : "MARKET"} · as of {formatDate(quote.asOf)}
                  </span>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => (isWatchlisted ? onRemoveFromWatchlist(quote.symbol) : onAddToWatchlist(quote))}
                  className={`px-3.5 py-2 rounded-lg border text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer ${
                    isWatchlisted
                      ? "bg-amber-500/15 border-amber-500/40 text-amber-300 hover:bg-amber-500/25"
                      : "bg-slate-950 border-slate-700 text-slate-300 hover:text-white hover:border-slate-500"
                  }`}
                >
                  <Star className={`w-3.5 h-3.5 ${isWatchlisted ? "fill-amber-300" : ""}`} />
                  {isWatchlisted ? "In Watchlist" : "Add to Watchlist"}
                </button>
                <button
                  type="button"
                  onClick={() => onSymbolChange(quote.symbol)}
                  className="px-3.5 py-2 rounded-lg border border-slate-700 bg-slate-950 hover:bg-slate-800 text-xs text-slate-300 flex items-center gap-1.5 cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" /> Refresh
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 pt-3 border-t border-slate-800 text-xs">
              <div>
                <span className="text-slate-500">Open</span>
                <span className="block font-mono text-slate-200 mt-0.5">{formatPrice(quote.open, cs)}</span>
              </div>
              <div>
                <span className="text-slate-500">Prev Close</span>
                <span className="block font-mono text-slate-200 mt-0.5">{formatPrice(quote.previousClose, cs)}</span>
              </div>
              <div>
                <span className="text-slate-500">Day Range</span>
                <span className="block font-mono text-slate-200 mt-0.5">
                  {formatPrice(quote.dayLow, cs)} – {formatPrice(quote.dayHigh, cs)}
                </span>
              </div>
              <div>
                <span className="text-slate-500">Volume</span>
                <span className="block font-mono text-slate-200 mt-0.5">{formatVolume(quote.volume)}</span>
              </div>
              <div>
                <span className="text-slate-500">52W Range</span>
                <span className="block font-mono text-slate-200 mt-0.5">
                  {formatPrice(quote.fiftyTwoWeekLow, cs)} – {formatPrice(quote.fiftyTwoWeekHigh, cs)}
                </span>
              </div>
              <div>
                <span className="text-slate-500">Avg Volume</span>
                <span className="block font-mono text-slate-200 mt-0.5">{formatVolume(quote.avgVolume)}</span>
              </div>
            </div>

            {quote.note && (
              <div className="flex items-start gap-2 rounded-lg bg-slate-950 border border-slate-800 px-3 py-2 text-[11px] text-slate-400">
                <Info className="w-3.5 h-3.5 text-amber-400 shrink-0 mt-0.5" />
                <span>{quote.note}</span>
              </div>
            )}
          </div>

          {/* Chart */}
          <div className="rounded-xl bg-slate-900 border border-slate-800 p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h3 className="text-sm font-semibold text-slate-100 flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-sky-400" />
                Interactive Price Chart
                <span className="text-[10px] font-normal text-slate-500 font-mono">daily OHLCV · Yahoo Finance</span>
              </h3>
              <div className="flex flex-wrap items-center gap-2">
                <div className="flex rounded-lg border border-slate-800 overflow-hidden">
                  {RANGES.map((r) => (
                    <button
                      key={r.id}
                      type="button"
                      onClick={() => handleRangeChange(r.id)}
                      className={`px-2.5 py-1.5 text-xs cursor-pointer transition-colors ${
                        range === r.id ? "bg-sky-500 text-slate-950 font-semibold" : "bg-slate-950 text-slate-300 hover:bg-slate-800"
                      }`}
                    >
                      {r.label}
                    </button>
                  ))}
                </div>
                <div className="flex rounded-lg border border-slate-800 overflow-hidden">
                  {(["candles", "line"] as const).map((type) => (
                    <button
                      key={type}
                      type="button"
                      onClick={() => setChartType(type)}
                      className={`px-3 py-1.5 text-xs cursor-pointer capitalize transition-colors ${
                        chartType === type ? "bg-slate-700 text-white font-semibold" : "bg-slate-950 text-slate-400 hover:bg-slate-800"
                      }`}
                    >
                      {type === "candles" ? "Candles" : "Line"}
                    </button>
                  ))}
                </div>
              </div>
            </div>
            {historyError && (
              <div className="flex items-center gap-2 text-xs text-amber-300 bg-amber-950/20 border border-amber-500/30 rounded-lg p-2.5">
                <AlertCircle className="w-4 h-4 shrink-0" /> {historyError}
              </div>
            )}
            <PriceChart
              bars={bars}
              currencySymbol={cs}
              chartType={chartType}
              support={t?.support}
              resistance={t?.resistance}
              loading={loadingHistory}
            />
          </div>

          {/* Fundamentals & Technicals */}
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
            <div className="rounded-xl bg-slate-900 border border-slate-800 p-5 space-y-4">
              <h3 className="text-sm font-semibold text-slate-100">Fundamental Metrics</h3>
              {f && (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                  <MetricCard label="Market Cap" value={formatCompactMoney(f.marketCap, cs)} />
                  <MetricCard label="P/E Ratio" value={num(f.peRatio)} sub={f.forwardPE ? `Forward P/E ${num(f.forwardPE)}` : undefined} />
                  <MetricCard label="EPS" value={formatPrice(f.eps, cs)} />
                  <MetricCard label="52W High" value={formatPrice(f.fiftyTwoWeekHigh, cs)} />
                  <MetricCard label="52W Low" value={formatPrice(f.fiftyTwoWeekLow, cs)} />
                  <MetricCard
                    label="Debt-to-Equity"
                    value={f.debtToEquity === null ? "N/A" : `${num(f.debtToEquity)}x`}
                    tone={
                      f.debtToEquity === null ? undefined : f.debtToEquity > 1.5 ? "text-rose-300" : f.debtToEquity < 0.6 ? "text-emerald-300" : "text-amber-300"
                    }
                  />
                  <MetricCard
                    label="Revenue Growth"
                    value={formatPercent(f.revenueGrowth)}
                    tone={(f.revenueGrowth ?? 0) >= 0 ? "text-emerald-300" : "text-rose-300"}
                  />
                  <MetricCard
                    label="Profit Growth"
                    value={formatPercent(f.earningsGrowth)}
                    sub="Net income growth"
                    tone={(f.earningsGrowth ?? 0) >= 0 ? "text-emerald-300" : "text-rose-300"}
                  />
                  <MetricCard label="ROE" value={formatPercent(f.returnOnEquity)} />
                  <MetricCard label="Dividend Yield" value={f.dividendYield === null ? "N/A" : `${num(f.dividendYield)}%`} />
                  <MetricCard label="Beta" value={num(f.beta)} sub="Price sensitivity vs market" />
                  <MetricCard label="P/B Ratio" value={num(f.priceToBook)} />
                </div>
              )}
              {f && (
                <div className="text-[11px] text-slate-500 space-y-1 border-t border-slate-800 pt-3">
                  {f.sector && (
                    <div>
                      Sector: <span className="text-slate-300">{f.sector}</span>
                      {f.industry ? (
                        <>
                          {" "}
                          · Industry: <span className="text-slate-300">{f.industry}</span>
                        </>
                      ) : null}
                    </div>
                  )}
                  {f.recommendationKey && (
                    <div>
                      Analyst consensus:{" "}
                      <span className="text-slate-300 capitalize">{f.recommendationKey.replace(/_/g, " ")}</span>
                      {f.targetMeanPrice !== null ? (
                        <>
                          {" "}
                          · Mean target <span className="text-slate-300">{formatPrice(f.targetMeanPrice, cs)}</span>
                        </>
                      ) : null}
                      {f.numberOfAnalystOpinions ? ` (${f.numberOfAnalystOpinions} opinions)` : ""}
                    </div>
                  )}
                  <div>Source: {quote.source}. Prices can be delayed. Fundamentals may be missing for indices.</div>
                </div>
              )}
            </div>

            <div className="rounded-xl bg-slate-900 border border-slate-800 p-5 space-y-4">
              <h3 className="text-sm font-semibold text-slate-100">Technical Trend Indicators</h3>
              {t && (
                <>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                    <TechCard
                      label="RSI (14)"
                      value={num(t.rsi14)}
                      sub={t.rsiSignal}
                      tone={
                        t.rsi14 === null
                          ? undefined
                          : t.rsi14 >= 70
                          ? "text-rose-300"
                          : t.rsi14 <= 30
                          ? "text-emerald-300"
                          : "text-sky-300"
                      }
                    />
                    <TechCard
                      label="Trend"
                      value={t.trend}
                      tone={
                        t.trend === "Bullish"
                          ? "text-emerald-300"
                          : t.trend === "Bearish"
                          ? "text-rose-300"
                          : "text-amber-300"
                      }
                    />
                    <TechCard
                      label="Volatility"
                      value={t.volatilityPercent === null ? "N/A" : `${num(t.volatilityPercent)}%`}
                      sub="Annualized"
                      tone={(t.volatilityPercent ?? 0) > 40 ? "text-rose-300" : undefined}
                    />
                    <TechCard
                      label="50-DMA"
                      value={formatPrice(t.sma50, cs)}
                      sub={t.priceVs50Dma}
                      tone={(t.distanceFrom50DmaPct ?? 0) >= 0 ? "text-emerald-300" : "text-rose-300"}
                    />
                    <TechCard
                      label="200-DMA"
                      value={formatPrice(t.sma200, cs)}
                      sub={t.priceVs200Dma}
                      tone={(t.distanceFrom200DmaPct ?? 0) >= 0 ? "text-emerald-300" : "text-rose-300"}
                    />
                    <TechCard label="Support (20D)" value={formatPrice(t.support, cs)} />
                    <TechCard label="Resistance (20D)" value={formatPrice(t.resistance, cs)} />
                    <TechCard label="50-DMA Support/Resistance" value={t.priceVs50Dma} />
                    <TechCard label="200-DMA Support/Resistance" value={t.priceVs200Dma} />
                  </div>
                  <div className="text-[11px] text-slate-500 border-t border-slate-800 pt-3 leading-relaxed">
                    RSI above 70 is often called overbought and below 30 oversold. The 50-DMA and 200-DMA are watched as
                    dynamic support or resistance. These are educational clues, not buy or sell signals.
                  </div>
                </>
              )}
            </div>
          </div>

          {/* AI Tutor */}
          <div className="rounded-xl bg-slate-900 border border-slate-800 p-5 space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h3 className="text-sm font-semibold text-slate-100 flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-sky-400" />
                  AI Fundamental & Technical Tutor
                </h3>
                <p className="text-xs text-slate-400 mt-1">
                  Beginner-friendly lessons and answers in English or Malayalam. Uses your selected AI model.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[11px] font-mono text-slate-400 border border-slate-800 rounded-lg px-2.5 py-1 bg-slate-950">
                  {activeModel ? `${activeModel.provider} · ${activeModel.model}` : "Provider via model switcher"}
                </span>
                <div className="flex rounded-lg border border-slate-800 overflow-hidden">
                  {(
                    [
                      { id: "en", label: "English" },
                      { id: "ml", label: "മലയാളം" },
                    ] as const
                  ).map((lang) => (
                    <button
                      key={lang.id}
                      type="button"
                      onClick={() => setLanguage(lang.id)}
                      className={`px-3 py-1.5 text-xs cursor-pointer transition-colors ${
                        language === lang.id ? "bg-sky-500 text-slate-950 font-semibold" : "bg-slate-950 text-slate-300 hover:bg-slate-800"
                      }`}
                    >
                      {lang.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => void handleAnalyze()}
                disabled={analyzing}
                className="px-5 py-2.5 rounded-xl bg-sky-500 hover:bg-sky-400 disabled:opacity-50 text-slate-950 text-sm font-semibold transition-colors flex items-center gap-2 cursor-pointer"
              >
                {analyzing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
                {analyzing
                  ? language === "ml"
                    ? "വിശകലനം തയ്യാറാക്കുന്നു..."
                    : "Generating tutor analysis..."
                  : analysis
                  ? language === "ml"
                    ? "വീണ്ടും വിശകലനം ചെയ്യുക"
                    : "Regenerate Tutor Analysis"
                  : language === "ml"
                  ? "AI ട്യൂട്ടർ വിശകലനം നേടുക"
                  : "Generate Tutor Analysis"}
              </button>
              <span className="text-[11px] text-slate-500">
                4 structured sections: fundamentals, technicals, growth catalysts, and risks.
              </span>
            </div>

            {analysisError && (
              <div className="flex items-start gap-2 p-3 rounded-lg bg-rose-950/40 border border-rose-500/40 text-xs text-rose-200">
                <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                <span>{analysisError}</span>
              </div>
            )}

            {analysis && (
              <div className="pt-4 border-t border-slate-800 space-y-3">
                {analysisMeta && (
                  <div className="flex flex-wrap items-center gap-2 text-[11px]">
                    <span className="px-2 py-0.5 rounded bg-slate-800 text-sky-300 font-mono">
                      {analysisMeta.provider} · {analysisMeta.model}
                    </span>
                    {analysisMeta.usedLocalFallback && (
                      <span className="px-2 py-0.5 rounded bg-amber-500/15 text-amber-300 border border-amber-500/30">
                        Local rule-based fallback
                      </span>
                    )}
                    {analysisMeta.fallbackOccurred && !analysisMeta.usedLocalFallback && (
                      <span className="px-2 py-0.5 rounded bg-violet-500/15 text-violet-300 border border-violet-500/30">
                        Auto failover used
                      </span>
                    )}
                  </div>
                )}
                {analysisMeta?.note && (
                  <div className="flex items-start gap-2 p-2.5 rounded-lg bg-slate-950 border border-slate-800 text-[11px] text-slate-400">
                    <Info className="w-3.5 h-3.5 text-amber-400 shrink-0 mt-0.5" />
                    <span>{analysisMeta.note}</span>
                  </div>
                )}
                <div className="prose prose-invert prose-sm max-w-none prose-headings:text-slate-100 prose-headings:mt-4 prose-headings:mb-2 prose-p:text-slate-300 prose-li:text-slate-300 prose-strong:text-white prose-blockquote:border-sky-500/50 prose-blockquote:text-slate-400">
                  <ReactMarkdown>{analysis}</ReactMarkdown>
                </div>
              </div>
            )}

            {/* Ask a market question */}
            <div className="pt-4 border-t border-slate-800 space-y-3">
              <h4 className="text-xs font-semibold text-slate-300 uppercase tracking-wide">Ask a Market Question</h4>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void handleAsk();
                }}
                className="flex flex-col sm:flex-row gap-2.5"
              >
                <input
                  type="text"
                  value={question}
                  onChange={(e) => setQuestion(e.target.value)}
                  placeholder={
                    language === "ml"
                      ? "മലയാളത്തിലോ ഇംഗ്ലീഷിലോ ചോദിക്കൂ — ഉദാ: P/E എന്നാൽ എന്താണ്?"
                      : "Ask in English or Malayalam — e.g., What does RSI tell a beginner?"
                  }
                  className="flex-1 rounded-xl bg-slate-950 border border-slate-800 px-4 py-2.5 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-sky-400"
                />
                <button
                  type="submit"
                  disabled={asking || !question.trim()}
                  className="px-5 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 disabled:opacity-50 text-slate-100 text-sm font-semibold transition-colors flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer"
                >
                  {asking ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                  {asking ? "Thinking…" : "Ask Tutor"}
                </button>
              </form>
              <div className="flex flex-wrap gap-2">
                {QUICK_QUESTIONS.map((q) => (
                  <button
                    key={q}
                    type="button"
                    onClick={() => {
                      setQuestion(q);
                      void handleAsk(q);
                    }}
                    disabled={asking}
                    className="px-2.5 py-1 rounded-lg bg-slate-950 hover:bg-slate-800 border border-slate-800 text-[11px] text-slate-300 disabled:opacity-50 cursor-pointer"
                  >
                    {q}
                  </button>
                ))}
              </div>
              {askError && (
                <div className="flex items-start gap-2 p-3 rounded-lg bg-rose-950/40 border border-rose-500/40 text-xs text-rose-200">
                  <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                  <span>{askError}</span>
                </div>
              )}
              {askAnswer && (
                <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-4 space-y-2">
                  {askMeta && (
                    <div className="flex flex-wrap items-center gap-2 text-[11px]">
                      <span className="px-2 py-0.5 rounded bg-slate-800 text-sky-300 font-mono">
                        {askMeta.provider} · {askMeta.model}
                      </span>
                      {askMeta.usedLocalFallback && (
                        <span className="px-2 py-0.5 rounded bg-amber-500/15 text-amber-300 border border-amber-500/30">
                          Local fallback
                        </span>
                      )}
                    </div>
                  )}
                  {askMeta?.note && <p className="text-[11px] text-slate-400">{askMeta.note}</p>}
                  <div className="prose prose-invert prose-sm max-w-none prose-headings:text-slate-100 prose-p:text-slate-300 prose-li:text-slate-300 prose-strong:text-white">
                    <ReactMarkdown>{askAnswer}</ReactMarkdown>
                  </div>
                </div>
              )}
            </div>
          </div>
        </>
      ) : null}
    </div>
  );
};
