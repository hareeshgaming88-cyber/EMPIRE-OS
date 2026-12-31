import React, { useCallback, useState } from "react";
import {
  BarChart3,
  BookOpen,
  Info,
  ShieldCheck,
  Star,
  TrendingUp,
  Wallet,
} from "lucide-react";
import { MarketResearchTab } from "./trading/MarketResearchTab";
import { WatchlistTab } from "./trading/WatchlistTab";
import { PaperTradingTab } from "./trading/PaperTradingTab";
import { ChartLabTab } from "./trading/ChartLabTab";
import { useStoredState, type MarketQuote, type WatchlistItem } from "./trading/TradingStudioShared";

type StudioTab = "research" | "watchlist" | "paper" | "lab";

const TABS: { id: StudioTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: "research", label: "Market Research & AI Tutor", icon: TrendingUp },
  { id: "watchlist", label: "Watchlist & Earnings", icon: Star },
  { id: "paper", label: "Paper Trading", icon: Wallet },
  { id: "lab", label: "Chart Lab & News", icon: BookOpen },
];

export const TradingAssistantTab: React.FC = () => {
  const [activeTab, setActiveTab] = useState<StudioTab>("research");
  const [researchSymbol, setResearchSymbol] = useState("RELIANCE.NS");
  const [researchNonce, setResearchNonce] = useState(0);
  const [paperTarget, setPaperTarget] = useState<{ symbol: string; nonce: number }>({
    symbol: "RELIANCE.NS",
    nonce: 0,
  });
  const [watchlist, setWatchlist] = useStoredState<WatchlistItem[]>("empire_market_watchlist_v1", []);

  const openResearch = useCallback((symbol: string) => {
    setResearchSymbol(symbol);
    setResearchNonce((n) => n + 1);
    setActiveTab("research");
  }, []);

  const openPaperTrade = useCallback((symbol: string) => {
    setPaperTarget({ symbol, nonce: Date.now() });
    setActiveTab("paper");
  }, []);

  const addToWatchlist = useCallback(
    (quote: MarketQuote) => {
      setWatchlist((prev) => {
        if (prev.some((w) => w.symbol === quote.symbol)) return prev;
        return [
          ...prev,
          {
            symbol: quote.symbol,
            name: quote.name,
            addedAt: new Date().toISOString(),
            note: "",
            targetPrice: null,
          },
        ];
      });
    },
    [setWatchlist]
  );

  const removeFromWatchlist = useCallback(
    (symbol: string) => {
      setWatchlist((prev) => prev.filter((w) => w.symbol !== symbol));
    },
    [setWatchlist]
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold text-slate-100 tracking-tight flex items-center gap-2">
            <BarChart3 className="w-5 h-5 text-sky-400" />
            AI Market Research, Learning & Paper-Trading Studio
          </h2>
          <p className="text-sm text-slate-400 mt-1">
            Research Indian and global markets, learn with an AI tutor, and practice with a virtual wallet. Read-only market
            data, no real-money trading.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono">
          <span className="px-2.5 py-1 rounded-lg bg-emerald-500/10 text-emerald-300 border border-emerald-500/30 flex items-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5" /> READ-ONLY DATA
          </span>
          <span className="px-2.5 py-1 rounded-lg bg-amber-500/10 text-amber-300 border border-amber-500/30">
            VIRTUAL MONEY ONLY
          </span>
        </div>
      </div>

      <div className="flex items-start gap-3 p-3.5 rounded-xl bg-amber-950/25 border border-amber-500/30 text-xs text-amber-200 leading-relaxed">
        <Info className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
        <p>
          <strong className="font-semibold text-amber-100">Educational sandbox:</strong> Market data comes from Yahoo
          Finance public endpoints and can be delayed. This studio has no real broker connection, deposits, or automated
          order execution. AI lessons and virtual trades are for learning only and are not financial advice.
        </p>
      </div>

      <div className="border-b border-slate-800">
        <div className="flex flex-nowrap overflow-x-auto no-scrollbar sm:flex-wrap gap-1.5 -mb-px [-webkit-overflow-scrolling:touch]">
          {TABS.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`min-h-[40px] flex items-center gap-2 px-3.5 py-2.5 text-xs sm:text-sm font-medium rounded-t-lg border-b-2 transition-colors cursor-pointer whitespace-nowrap shrink-0 touch-manipulation ${
                  active
                    ? "border-sky-400 text-sky-300 bg-slate-900/70"
                    : "border-transparent text-slate-400 hover:text-slate-200 hover:bg-slate-900/40"
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {activeTab === "research" && (
        <MarketResearchTab
          symbol={researchSymbol}
          requestNonce={researchNonce}
          onSymbolChange={openResearch}
          watchlist={watchlist}
          onAddToWatchlist={addToWatchlist}
          onRemoveFromWatchlist={removeFromWatchlist}
        />
      )}
      {activeTab === "watchlist" && (
        <WatchlistTab
          watchlist={watchlist}
          setWatchlist={setWatchlist}
          onOpenResearch={openResearch}
          onOpenPaperTrade={openPaperTrade}
        />
      )}
      {activeTab === "paper" && (
        <PaperTradingTab
          initialSymbol={paperTarget.symbol}
          requestNonce={paperTarget.nonce}
          onOpenResearch={openResearch}
        />
      )}
      {activeTab === "lab" && <ChartLabTab />}
    </div>
  );
};
