import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  ArrowDownRight,
  ArrowUpRight,
  Info,
  Loader2,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldCheck,
  Wallet,
} from "lucide-react";
import {
  createInitialPaperAccount,
  fetchQuoteClient,
  formatDateTime,
  formatPercent,
  formatPrice,
  makeId,
  pnlColor,
  QUICK_SYMBOLS,
  resolveSymbolClient,
  STARTING_VIRTUAL_BALANCE,
  useStoredState,
  type MarketQuote,
  type PaperAccount,
  type PaperPosition,
  type PaperTrade,
} from "./TradingStudioShared";

interface PaperTradingTabProps {
  initialSymbol?: string;
  requestNonce?: number;
  onOpenResearch: (symbol: string) => void;
}

const TRADABLE_TYPES = new Set(["EQUITY", "ETF"]);

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

function round4(value: number): number {
  return Math.round(value * 10000) / 10000;
}

export const PaperTradingTab: React.FC<PaperTradingTabProps> = ({
  initialSymbol,
  requestNonce = 0,
  onOpenResearch,
}) => {
  const [account, setAccount] = useStoredState<PaperAccount>("empire_paper_trading_v1", createInitialPaperAccount);
  const [liveQuotes, setLiveQuotes] = useState<Record<string, MarketQuote>>({});

  const [symbolInput, setSymbolInput] = useState(initialSymbol || "RELIANCE.NS");
  const [selectedSymbol, setSelectedSymbol] = useState("");
  const [tradeQuote, setTradeQuote] = useState<MarketQuote | null>(null);
  const [loadingQuote, setLoadingQuote] = useState(false);
  const [quoteError, setQuoteError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const [side, setSide] = useState<"BUY" | "SELL">("BUY");
  const [qty, setQty] = useState("1");
  const [note, setNote] = useState("");
  const [orderError, setOrderError] = useState<string | null>(null);
  const [orderSuccess, setOrderSuccess] = useState<string | null>(null);

  const ticketRef = useRef<HTMLDivElement | null>(null);
  const loadSeq = useRef(0);

  const loadSymbol = async (raw: string) => {
    const text = raw.trim();
    if (!text) {
      setQuoteError("Enter a stock symbol to load.");
      return;
    }
    const seq = ++loadSeq.current;
    setLoadingQuote(true);
    setQuoteError(null);
    setOrderError(null);
    setOrderSuccess(null);
    try {
      const resolved = await resolveSymbolClient(text);
      const q = await fetchQuoteClient(resolved);
      if (seq !== loadSeq.current) return;
      setTradeQuote(q);
      setSelectedSymbol(q.symbol);
      setSymbolInput(q.symbol);
      setLiveQuotes((prev) => ({ ...prev, [q.symbol]: q }));
    } catch (err: any) {
      if (seq !== loadSeq.current) return;
      setTradeQuote(null);
      setQuoteError(err?.message || `Could not load "${text}". Try RELIANCE.NS or TCS.NS.`);
    } finally {
      if (seq === loadSeq.current) setLoadingQuote(false);
    }
  };

  // Initial / passed-in symbol selection.
  useEffect(() => {
    void loadSymbol(initialSymbol || "RELIANCE.NS");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialSymbol, requestNonce]);

  // Keep position prices fresh when positions change.
  const positionSymbolsKey = account.positions.map((p) => p.symbol).join(",");
  useEffect(() => {
    const symbols = account.positions.map((p) => p.symbol);
    if (symbols.length === 0) return;
    let cancelled = false;
    Promise.all(
      symbols.map(async (sym) => {
        try {
          return await fetchQuoteClient(sym);
        } catch {
          return null;
        }
      })
    ).then((results) => {
      if (cancelled) return;
      setLiveQuotes((prev) => {
        const next = { ...prev };
        for (const q of results) if (q) next[q.symbol] = q;
        return next;
      });
    });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [positionSymbolsKey]);

  const refreshPrices = async () => {
    if (refreshing) return;
    setRefreshing(true);
    const symbols = Array.from(new Set([...account.positions.map((p) => p.symbol), ...(selectedSymbol ? [selectedSymbol] : [])]));
    try {
      const results = await Promise.all(
        symbols.map(async (sym) => {
          try {
            return await fetchQuoteClient(sym);
          } catch {
            return null;
          }
        })
      );
      setLiveQuotes((prev) => {
        const next = { ...prev };
        for (const q of results) if (q) next[q.symbol] = q;
        return next;
      });
      const updatedSelected = results.find((q) => q && q.symbol === selectedSymbol);
      if (updatedSelected) setTradeQuote(updatedSelected);
    } finally {
      setRefreshing(false);
    }
  };

  const positions = useMemo(
    () =>
      account.positions.map((p) => {
        const q = liveQuotes[p.symbol];
        const livePrice = q?.price ?? p.avgPrice;
        const invested = p.qty * p.avgPrice;
        const marketValue = p.qty * livePrice;
        const pnl = marketValue - invested;
        const pnlPct = invested > 0 ? (pnl / invested) * 100 : 0;
        return { ...p, livePrice, invested, marketValue, pnl, pnlPct, hasLive: Boolean(q) };
      }),
    [account.positions, liveQuotes]
  );

  const holdingsValue = positions.reduce((sum, p) => sum + p.marketValue, 0);
  const totalEquity = account.cash + holdingsValue;
  const unrealizedPnl = positions.reduce((sum, p) => sum + p.pnl, 0);
  const realizedPnl = account.trades.reduce((sum, t) => sum + (t.realizedPnl ?? 0), 0);
  const totalPnl = totalEquity - account.startingBalance;
  const totalPnlPct = account.startingBalance > 0 ? (totalPnl / account.startingBalance) * 100 : 0;

  const qtyNum = Math.floor(Number(qty));
  const quantityValid = Number.isFinite(qtyNum) && qtyNum >= 1 && Number(qty) === qtyNum;
  const estimatedTotal = tradeQuote && quantityValid ? tradeQuote.price * qtyNum : 0;
  const heldPosition = tradeQuote ? account.positions.find((p) => p.symbol === tradeQuote.symbol) : undefined;

  const tradableError = useMemo(() => {
    if (!tradeQuote) return null;
    if (tradeQuote.currency !== "INR") {
      return "The paper wallet uses Indian rupees (₹). Practice trades are limited to INR instruments such as NSE/BSE stocks.";
    }
    if (!TRADABLE_TYPES.has(tradeQuote.quoteType.toUpperCase())) {
      return "This instrument is for market research only. Pick a stock or ETF (for example RELIANCE.NS or TCS.NS) for paper trading.";
    }
    return null;
  }, [tradeQuote]);

  const executeOrder = () => {
    setOrderError(null);
    setOrderSuccess(null);
    if (!tradeQuote || !selectedSymbol) {
      setOrderError("Load a stock quote first.");
      return;
    }
    if (tradableError) {
      setOrderError(tradableError);
      return;
    }
    if (!quantityValid) {
      setOrderError("Enter a whole number of shares (1 or more).");
      return;
    }
    if (!tradeQuote.price || tradeQuote.price <= 0) {
      setOrderError("The latest quote price is not valid.");
      return;
    }
    if (!note.trim()) {
      setOrderError("Add a trade journal note: why are you entering or exiting this trade?");
      return;
    }

    const price = tradeQuote.price;
    const cs = tradeQuote.currencySymbol || "₹";
    const total = round2(price * qtyNum);
    const journalNote = note.trim().slice(0, 600);

    if (side === "BUY") {
      if (total > account.cash + 0.0001) {
        setOrderError(
          `Not enough virtual cash. This order needs ${formatPrice(total, cs)} but only ${formatPrice(account.cash, cs)} is available.`
        );
        return;
      }
      const existing = account.positions.find((p) => p.symbol === tradeQuote.symbol);
      let nextPositions: PaperPosition[];
      if (existing) {
        const newQty = existing.qty + qtyNum;
        const newAvg = round4((existing.qty * existing.avgPrice + qtyNum * price) / newQty);
        nextPositions = account.positions.map((p) =>
          p.id === existing.id ? { ...p, qty: newQty, avgPrice: newAvg } : p
        );
      } else {
        nextPositions = [
          ...account.positions,
          {
            id: makeId("pos"),
            symbol: tradeQuote.symbol,
            name: tradeQuote.name,
            qty: qtyNum,
            avgPrice: round4(price),
            openedAt: new Date().toISOString(),
          },
        ];
      }
      const trade: PaperTrade = {
        id: makeId("trade"),
        symbol: tradeQuote.symbol,
        name: tradeQuote.name,
        side: "BUY",
        qty: qtyNum,
        price,
        total,
        timestamp: new Date().toISOString(),
        notes: journalNote,
        realizedPnl: null,
        currencySymbol: cs,
      };
      setAccount((prev) => ({
        ...prev,
        cash: round2(prev.cash - total),
        positions: nextPositions,
        trades: [trade, ...prev.trades],
      }));
      setOrderSuccess(
        `Virtual BUY filled: ${qtyNum} × ${tradeQuote.symbol} at ${formatPrice(price, cs)} = ${formatPrice(total, cs)}. Paper practice only.`
      );
    } else {
      if (!heldPosition) {
        setOrderError(`You do not hold any virtual shares of ${tradeQuote.symbol}. Short selling is not enabled.`);
        return;
      }
      if (qtyNum > heldPosition.qty) {
        setOrderError(`You hold only ${heldPosition.qty} virtual share(s) of ${tradeQuote.symbol}.`);
        return;
      }
      const realized = round2((price - heldPosition.avgPrice) * qtyNum);
      const remainingQty = heldPosition.qty - qtyNum;
      const nextPositions =
        remainingQty <= 0
          ? account.positions.filter((p) => p.id !== heldPosition.id)
          : account.positions.map((p) =>
              p.id === heldPosition.id ? { ...p, qty: remainingQty } : p
            );
      const trade: PaperTrade = {
        id: makeId("trade"),
        symbol: tradeQuote.symbol,
        name: tradeQuote.name,
        side: "SELL",
        qty: qtyNum,
        price,
        total,
        timestamp: new Date().toISOString(),
        notes: journalNote,
        realizedPnl: realized,
        currencySymbol: cs,
      };
      setAccount((prev) => ({
        ...prev,
        cash: round2(prev.cash + total),
        positions: nextPositions,
        trades: [trade, ...prev.trades],
      }));
      setOrderSuccess(
        `Virtual SELL filled: ${qtyNum} × ${tradeQuote.symbol} at ${formatPrice(price, cs)}. Realized paper P&L: ${
          realized >= 0 ? "+" : ""
        }${formatPrice(realized, cs)}.`
      );
    }
    setNote("");
    setQty("1");
  };

  const prepareSell = (position: PaperPosition) => {
    setSide("SELL");
    setQty(String(position.qty));
    if (tradeQuote?.symbol === position.symbol) {
      setOrderError(null);
    } else {
      void loadSymbol(position.symbol);
    }
    ticketRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const resetAccount = () => {
    if (typeof window !== "undefined") {
      const ok = window.confirm(
        "Reset the virtual paper-trading wallet to ₹1,00,000? This clears virtual positions, trades and journal notes. Real money is never involved."
      );
      if (!ok) return;
    }
    setAccount(createInitialPaperAccount());
    setOrderError(null);
    setOrderSuccess("Virtual wallet reset to ₹1,00,000. Paper practice only.");
    setNote("");
    setQty("1");
  };

  return (
    <div className="space-y-6">
      {/* Virtual-only banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-emerald-500/25 bg-emerald-950/15 px-4 py-3">
        <div className="flex items-start gap-2.5">
          <ShieldCheck className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
          <div className="text-xs text-emerald-100/90 leading-relaxed">
            <strong className="font-semibold text-emerald-200">Virtual paper-trading sandbox.</strong> The wallet starts
            with ₹1,00,000 in fake money. No real broker, deposit, order execution, or real funds are connected. Prices are
            read-only delayed quotes.
          </div>
        </div>
        <button
          type="button"
          onClick={resetAccount}
          className="shrink-0 px-3 py-1.5 rounded-lg border border-slate-700 bg-slate-950 hover:bg-slate-800 text-xs text-slate-300 flex items-center justify-center gap-1.5 cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" /> Reset to ₹1,00,000
        </button>
      </div>

      {/* Summary cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="rounded-xl bg-slate-900 border border-slate-800 p-4">
          <div className="text-[11px] text-slate-500 uppercase tracking-wide">Virtual Equity</div>
          <div className="text-xl sm:text-2xl font-mono tabular-nums font-bold text-white mt-1">
            {formatPrice(totalEquity, "₹")}
          </div>
          <div className={`text-xs font-mono mt-1 ${pnlColor(totalPnl)}`}>
            {totalPnl >= 0 ? "+" : ""}
            {formatPrice(totalPnl, "₹")} ({formatPercent(totalPnlPct)})
          </div>
        </div>
        <div className="rounded-xl bg-slate-900 border border-slate-800 p-4">
          <div className="text-[11px] text-slate-500 uppercase tracking-wide">Available Virtual Cash</div>
          <div className="text-xl sm:text-2xl font-mono tabular-nums font-bold text-sky-300 mt-1">
            {formatPrice(account.cash, "₹")}
          </div>
          <div className="text-[11px] text-slate-500 mt-1">Started with {formatPrice(STARTING_VIRTUAL_BALANCE, "₹")}</div>
        </div>
        <div className="rounded-xl bg-slate-900 border border-slate-800 p-4">
          <div className="text-[11px] text-slate-500 uppercase tracking-wide">Holdings Value</div>
          <div className="text-xl sm:text-2xl font-mono tabular-nums font-bold text-slate-100 mt-1">
            {formatPrice(holdingsValue, "₹")}
          </div>
          <div className="text-[11px] text-slate-500 mt-1">{positions.length} open position(s)</div>
        </div>
        <div className="rounded-xl bg-slate-900 border border-slate-800 p-4">
          <div className="text-[11px] text-slate-500 uppercase tracking-wide">Unrealized Paper P&L</div>
          <div className={`text-xl sm:text-2xl font-mono tabular-nums font-bold mt-1 ${pnlColor(unrealizedPnl)}`}>
            {unrealizedPnl >= 0 ? "+" : ""}
            {formatPrice(unrealizedPnl, "₹")}
          </div>
          <div className="text-[11px] text-slate-500 mt-1">Realized P&L: <span className={pnlColor(realizedPnl)}>{realizedPnl >= 0 ? "+" : ""}{formatPrice(realizedPnl, "₹")}</span></div>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Order ticket */}
        <div ref={ticketRef} className="xl:col-span-5 rounded-xl bg-slate-900 border border-slate-800 p-5 space-y-4 scroll-mt-4">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-slate-100 flex items-center gap-2">
              <Wallet className="w-4 h-4 text-emerald-400" />
              Virtual Order Ticket
            </h3>
            <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-300 border border-emerald-500/30">
              PAPER ONLY
            </span>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              void loadSymbol(symbolInput);
            }}
            className="space-y-2"
          >
            <label htmlFor="paper-symbol" className="block text-[11px] text-slate-400">
              Stock or ETF symbol (NSE/BSE)
            </label>
            <div className="flex gap-2">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  id="paper-symbol"
                  type="text"
                  value={symbolInput}
                  onChange={(e) => setSymbolInput(e.target.value)}
                  placeholder="RELIANCE.NS, TCS.NS, INFY.NS…"
                  className="w-full rounded-xl bg-slate-950 border border-slate-800 pl-9 pr-3 py-2.5 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-sky-400"
                />
              </div>
              <button
                type="submit"
                disabled={loadingQuote}
                className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 disabled:opacity-50 text-xs text-slate-100 font-semibold flex items-center gap-1.5 cursor-pointer"
              >
                {loadingQuote ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Search className="w-3.5 h-3.5" />}
                Load
              </button>
            </div>
          </form>

          <div className="flex flex-wrap gap-1.5">
            {QUICK_SYMBOLS.slice(0, 4).map((s) => (
              <button
                key={s.symbol}
                type="button"
                onClick={() => {
                  setSymbolInput(s.symbol);
                  void loadSymbol(s.symbol);
                }}
                className={`px-2.5 py-1 rounded-lg border text-[11px] cursor-pointer transition-colors ${
                  selectedSymbol === s.symbol
                    ? "bg-sky-500/15 border-sky-500/40 text-sky-300"
                    : "bg-slate-950 border-slate-800 text-slate-300 hover:border-slate-600"
                }`}
              >
                {s.label}
              </button>
            ))}
          </div>

          {quoteError && (
            <div className="flex items-start gap-2 p-3 rounded-lg bg-rose-950/40 border border-rose-500/40 text-xs text-rose-200">
              <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
              <span>{quoteError}</span>
            </div>
          )}

          {loadingQuote && !tradeQuote && (
            <div className="rounded-xl border border-slate-800 bg-slate-950 p-5 flex items-center justify-center gap-2 text-xs text-slate-400">
              <Loader2 className="w-4 h-4 animate-spin text-sky-400" /> Loading quote…
            </div>
          )}

          {tradeQuote && (
            <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3.5 space-y-2">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-slate-100 truncate">{tradeQuote.name}</div>
                  <div className="text-[11px] font-mono text-sky-300">
                    {tradeQuote.symbol} · {tradeQuote.exchange} · {tradeQuote.quoteType}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => void refreshPrices()}
                  disabled={refreshing}
                  className="p-1.5 rounded-lg border border-slate-800 text-slate-400 hover:text-slate-200 hover:bg-slate-800 disabled:opacity-50 cursor-pointer"
                  aria-label="Refresh prices"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? "animate-spin" : ""}`} />
                </button>
              </div>
              <div className="flex flex-wrap items-baseline gap-2.5">
                <span className="text-xl font-mono tabular-nums font-bold text-white">
                  {formatPrice(tradeQuote.price, tradeQuote.currencySymbol || "₹")}
                </span>
                <span
                  className={`inline-flex items-center gap-1 text-xs font-mono ${
                    tradeQuote.changePercent >= 0 ? "text-emerald-400" : "text-rose-400"
                  }`}
                >
                  {tradeQuote.changePercent >= 0 ? <ArrowUpRight className="w-3.5 h-3.5" /> : <ArrowDownRight className="w-3.5 h-3.5" />}
                  {formatPercent(tradeQuote.changePercent)}
                </span>
                <span className="text-[10px] text-slate-500 font-mono">delayed quote</span>
              </div>
              {heldPosition && (
                <div className="text-[11px] text-slate-400">
                  You hold <span className="font-mono text-slate-200">{heldPosition.qty}</span> virtual share(s) at avg{" "}
                  <span className="font-mono text-slate-200">{formatPrice(heldPosition.avgPrice, "₹")}</span>
                </div>
              )}
            </div>
          )}

          {tradableError && tradeQuote && (
            <div className="flex items-start gap-2 p-3 rounded-lg bg-amber-950/25 border border-amber-500/30 text-xs text-amber-200">
              <Info className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
              <span>{tradableError}</span>
            </div>
          )}

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => {
                setSide("BUY");
                setOrderError(null);
                setOrderSuccess(null);
              }}
              className={`py-2.5 rounded-xl text-sm font-semibold border transition-colors cursor-pointer ${
                side === "BUY"
                  ? "bg-emerald-500/20 border-emerald-400/60 text-emerald-200"
                  : "bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200"
              }`}
            >
              Virtual BUY
            </button>
            <button
              type="button"
              onClick={() => {
                setSide("SELL");
                setOrderError(null);
                setOrderSuccess(null);
              }}
              className={`py-2.5 rounded-xl text-sm font-semibold border transition-colors cursor-pointer ${
                side === "SELL"
                  ? "bg-rose-500/20 border-rose-400/60 text-rose-200"
                  : "bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200"
              }`}
            >
              Virtual SELL
            </button>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="paper-qty" className="block text-[11px] text-slate-400 mb-1">
                Quantity (whole shares)
              </label>
              <input
                id="paper-qty"
                type="number"
                min="1"
                step="1"
                value={qty}
                onChange={(e) => setQty(e.target.value)}
                className="w-full rounded-xl bg-slate-950 border border-slate-800 px-3 py-2.5 text-sm font-mono text-slate-100 focus:outline-none focus:border-sky-400"
              />
            </div>
            <div>
              <div className="block text-[11px] text-slate-400 mb-1">Estimated virtual value</div>
              <div className="rounded-xl bg-slate-950 border border-slate-800 px-3 py-2.5 text-sm font-mono tabular-nums text-slate-100 h-[42px] flex items-center">
                {formatPrice(estimatedTotal, tradeQuote?.currencySymbol || "₹")}
              </div>
            </div>
          </div>

          <div>
            <label htmlFor="paper-note" className="block text-[11px] text-slate-400 mb-1">
              Trade journal note — why are you {side === "BUY" ? "entering" : "exiting"}?
            </label>
            <textarea
              id="paper-note"
              rows={2}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder={
                side === "BUY"
                  ? "e.g., Price above 50-DMA, revenue growth improving, practicing a 3-month thesis…"
                  : "e.g., Target reached, thesis changed, or practicing a stop-loss exit…"
              }
              className="w-full rounded-xl bg-slate-950 border border-slate-800 px-3 py-2.5 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-sky-400 resize-y"
            />
          </div>

          {orderError && (
            <div role="alert" className="flex items-start gap-2 p-3 rounded-lg bg-rose-950/40 border border-rose-500/40 text-xs text-rose-200">
              <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
              <span>{orderError}</span>
            </div>
          )}
          {orderSuccess && (
            <div role="status" className="flex items-start gap-2 p-3 rounded-lg bg-emerald-950/30 border border-emerald-500/40 text-xs text-emerald-200">
              <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
              <span>{orderSuccess}</span>
            </div>
          )}

          <button
            type="button"
            onClick={executeOrder}
            disabled={!tradeQuote || loadingQuote || Boolean(tradableError)}
            className={`w-full py-3 rounded-xl text-sm font-semibold transition-colors disabled:opacity-50 flex items-center justify-center gap-2 cursor-pointer ${
              side === "BUY"
                ? "bg-emerald-500 hover:bg-emerald-400 text-slate-950"
                : "bg-rose-500 hover:bg-rose-400 text-slate-950"
            }`}
          >
            <Wallet className="w-4 h-4" />
            Simulate Virtual {side === "BUY" ? "Buy" : "Sell"}
            {quantityValid && tradeQuote ? ` · ${qtyNum} share${qtyNum > 1 ? "s" : ""}` : ""}
          </button>
          <p className="text-[10px] text-slate-500 leading-relaxed">
            Virtual fills use the latest delayed quote price. Orders stay in your browser only. No real-money order is sent
            anywhere. Short selling, margin and derivatives are not simulated.
          </p>
        </div>

        {/* Holdings */}
        <div className="xl:col-span-7 rounded-xl bg-slate-900 border border-slate-800 p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-slate-100">Virtual Holdings</h3>
            <button
              type="button"
              onClick={() => void refreshPrices()}
              disabled={refreshing || (positions.length === 0 && !selectedSymbol)}
              className="px-3 py-1.5 rounded-lg border border-slate-700 bg-slate-950 hover:bg-slate-800 disabled:opacity-50 text-xs text-slate-300 flex items-center gap-1.5 cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? "animate-spin" : ""}`} /> Refresh prices
            </button>
          </div>

          {positions.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-700 p-8 text-center space-y-2">
              <p className="text-sm text-slate-300">No virtual holdings yet.</p>
              <p className="text-xs text-slate-500">
                Load a stock, write your reason in the journal note, and simulate a virtual BUY with your ₹1,00,000 practice
                balance.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs min-w-[660px]">
                <thead className="text-slate-500 border-b border-slate-800">
                  <tr>
                    <th className="py-2 pr-3 font-medium">Stock</th>
                    <th className="py-2 px-2 font-medium text-right">Qty</th>
                    <th className="py-2 px-2 font-medium text-right">Avg Price</th>
                    <th className="py-2 px-2 font-medium text-right">Live Price</th>
                    <th className="py-2 px-2 font-medium text-right">Value</th>
                    <th className="py-2 px-2 font-medium text-right">Unrealized P&L</th>
                    <th className="py-2 pl-2 font-medium text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70">
                  {positions.map((p) => (
                    <tr key={p.id} className="align-middle">
                      <td className="py-3 pr-3">
                        <span className="block font-mono text-sky-300">{p.symbol}</span>
                        <span className="block text-[10px] text-slate-500 truncate max-w-[150px]">{p.name}</span>
                      </td>
                      <td className="py-3 px-2 text-right font-mono text-slate-200">{p.qty}</td>
                      <td className="py-3 px-2 text-right font-mono text-slate-300">{formatPrice(p.avgPrice, "₹")}</td>
                      <td className="py-3 px-2 text-right font-mono text-slate-200">
                        {formatPrice(p.livePrice, "₹")}
                        {!p.hasLive && <span className="block text-[9px] text-amber-400">avg price used</span>}
                      </td>
                      <td className="py-3 px-2 text-right font-mono text-slate-200">{formatPrice(p.marketValue, "₹")}</td>
                      <td className={`py-3 px-2 text-right font-mono font-semibold ${pnlColor(p.pnl)}`}>
                        {p.pnl >= 0 ? "+" : ""}
                        {formatPrice(p.pnl, "₹")}
                        <span className="block text-[10px] font-normal">{formatPercent(p.pnlPct)}</span>
                      </td>
                      <td className="py-3 pl-2 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => prepareSell(p)}
                            className="px-2.5 py-1.5 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/30 text-rose-300 cursor-pointer"
                          >
                            Sell
                          </button>
                          <button
                            type="button"
                            onClick={() => onOpenResearch(p.symbol)}
                            className="px-2 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer"
                          >
                            Research
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <div className="flex items-start gap-2 text-[11px] text-slate-500 border-t border-slate-800 pt-3">
            <Info className="w-3.5 h-3.5 shrink-0 mt-0.5" />
            <span>
              Unrealized P&L uses the latest quote price. Realized P&L is locked in when you simulate a SELL. Prices may be
              delayed.
            </span>
          </div>
        </div>
      </div>

      {/* Trade journal */}
      <div className="rounded-xl bg-slate-900 border border-slate-800 p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold text-slate-100">Trade Journal & Virtual History</h3>
            <p className="text-xs text-slate-400 mt-1">
              Every virtual trade keeps your reason for entering or exiting, so you can review your thinking later.
            </p>
          </div>
          <span className="text-[11px] font-mono text-slate-500">{account.trades.length} journal entr{account.trades.length === 1 ? "y" : "ies"}</span>
        </div>

        {account.trades.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-700 p-6 text-center text-xs text-slate-500">
            No virtual trades yet. Your journal will show each simulated BUY and SELL with its note and P&L.
          </div>
        ) : (
          <div className="overflow-x-auto max-h-[420px] overflow-y-auto">
            <table className="w-full text-left text-xs min-w-[820px]">
              <thead className="text-slate-500 border-b border-slate-800 sticky top-0 bg-slate-900">
                <tr>
                  <th className="py-2 pr-3 font-medium">Time</th>
                  <th className="py-2 px-2 font-medium">Stock</th>
                  <th className="py-2 px-2 font-medium">Side</th>
                  <th className="py-2 px-2 font-medium text-right">Qty</th>
                  <th className="py-2 px-2 font-medium text-right">Price</th>
                  <th className="py-2 px-2 font-medium text-right">Value</th>
                  <th className="py-2 px-2 font-medium text-right">Realized P&L</th>
                  <th className="py-2 pl-2 font-medium">Journal note</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {account.trades.map((trade) => (
                  <tr key={trade.id} className="align-top">
                    <td className="py-3 pr-3 text-slate-400 font-mono text-[10px] whitespace-nowrap">
                      {formatDateTime(trade.timestamp)}
                    </td>
                    <td className="py-3 px-2">
                      <span className="block font-mono text-sky-300">{trade.symbol}</span>
                      <span className="block text-[10px] text-slate-500 truncate max-w-[130px]">{trade.name}</span>
                    </td>
                    <td className="py-3 px-2">
                      <span
                        className={`inline-block px-2 py-0.5 rounded text-[10px] font-semibold border ${
                          trade.side === "BUY"
                            ? "bg-emerald-500/10 text-emerald-300 border-emerald-500/30"
                            : "bg-rose-500/10 text-rose-300 border-rose-500/30"
                        }`}
                      >
                        {trade.side}
                      </span>
                    </td>
                    <td className="py-3 px-2 text-right font-mono text-slate-200">{trade.qty}</td>
                    <td className="py-3 px-2 text-right font-mono text-slate-200">
                      {formatPrice(trade.price, trade.currencySymbol || "₹")}
                    </td>
                    <td className="py-3 px-2 text-right font-mono text-slate-200">
                      {formatPrice(trade.total, trade.currencySymbol || "₹")}
                    </td>
                    <td className={`py-3 px-2 text-right font-mono ${trade.realizedPnl === null ? "text-slate-600" : pnlColor(trade.realizedPnl)}`}>
                      {trade.realizedPnl === null
                        ? "—"
                        : `${trade.realizedPnl >= 0 ? "+" : ""}${formatPrice(trade.realizedPnl, trade.currencySymbol || "₹")}`}
                    </td>
                    <td className="py-3 pl-2 text-slate-300 max-w-[280px] whitespace-normal break-words leading-relaxed">
                      {trade.notes}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <div className="flex items-start gap-2 text-[11px] text-slate-500">
          <ShieldCheck className="w-3.5 h-3.5 text-emerald-500 shrink-0 mt-0.5" />
          <span>
            This journal is saved in your browser only. It is a learning record, not a real trade confirmation or tax
            document.
          </span>
        </div>
      </div>
    </div>
  );
};
