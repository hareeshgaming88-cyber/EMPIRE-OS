import React, { useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  ArrowDownRight,
  ArrowUpRight,
  Info,
  Loader2,
  Plus,
  RefreshCw,
  Search,
  Star,
  Trash2,
  Wallet,
} from "lucide-react";
import {
  fetchQuoteClient,
  formatDate,
  formatPercent,
  formatPrice,
  makeId,
  QUICK_SYMBOLS,
  useStoredState,
  type EarningsLogItem,
  type MarketQuote,
  type WatchlistItem,
} from "./TradingStudioShared";

interface WatchlistTabProps {
  watchlist: WatchlistItem[];
  setWatchlist: React.Dispatch<React.SetStateAction<WatchlistItem[]>>;
  onOpenResearch: (symbol: string) => void;
  onOpenPaperTrade: (symbol: string) => void;
}

export const WatchlistTab: React.FC<WatchlistTabProps> = ({
  watchlist,
  setWatchlist,
  onOpenResearch,
  onOpenPaperTrade,
}) => {
  const [quotes, setQuotes] = useState<Record<string, MarketQuote>>({});
  const [loadingMap, setLoadingMap] = useState<Record<string, boolean>>({});
  const [errorMap, setErrorMap] = useState<Record<string, string>>({});
  const [refreshNonce, setRefreshNonce] = useState(0);
  const [addInput, setAddInput] = useState("");
  const [addTarget, setAddTarget] = useState("");
  const [adding, setAdding] = useState(false);
  const [addError, setAddError] = useState<string | null>(null);

  const [earnings, setEarnings] = useStoredState<EarningsLogItem[]>("empire_earnings_log_v1", []);
  const [eSymbol, setESymbol] = useState("");
  const [eQuarter, setEQuarter] = useState("");
  const [eDate, setEDate] = useState("");
  const [eEstimate, setEEstimate] = useState("");
  const [eActual, setEActual] = useState("");
  const [eNotes, setENotes] = useState("");
  const [eError, setEError] = useState<string | null>(null);
  const [eSaving, setESaving] = useState(false);

  const symbolsKey = watchlist.map((w) => w.symbol).join(",");

  useEffect(() => {
    const symbols = watchlist.map((w) => w.symbol);
    if (symbols.length === 0) return;
    let cancelled = false;
    setLoadingMap((prev) => {
      const next = { ...prev };
      for (const s of symbols) next[s] = true;
      return next;
    });
    setErrorMap((prev) => {
      const next = { ...prev };
      for (const s of symbols) delete next[s];
      return next;
    });

    Promise.all(
      symbols.map(async (sym) => {
        try {
          const q = await fetchQuoteClient(sym);
          return { sym, q, error: null as string | null };
        } catch (err: any) {
          return { sym, q: null as MarketQuote | null, error: String(err?.message || "Quote failed") };
        }
      })
    ).then((results) => {
      if (cancelled) return;
      setQuotes((prev) => {
        const next = { ...prev };
        for (const r of results) if (r.q) next[r.sym] = r.q;
        return next;
      });
      setLoadingMap((prev) => {
        const next = { ...prev };
        for (const r of results) next[r.sym] = false;
        return next;
      });
      setErrorMap((prev) => {
        const next = { ...prev };
        for (const r of results) if (r.error) next[r.sym] = r.error;
        return next;
      });
    });

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [symbolsKey, refreshNonce]);

  const addToWatchlist = async (raw: string, targetOverride?: string) => {
    const q = raw.trim();
    if (!q || adding) return;
    setAdding(true);
    setAddError(null);
    try {
      if (watchlist.some((w) => w.symbol.toUpperCase() === q.toUpperCase())) {
        throw new Error(`${q.toUpperCase()} is already in your watchlist.`);
      }
      const quote = await fetchQuoteClient(q);
      if (watchlist.some((w) => w.symbol === quote.symbol)) {
        throw new Error(`${quote.symbol} is already in your watchlist.`);
      }
      const parsedTarget = Number(targetOverride ?? addTarget);
      const item: WatchlistItem = {
        symbol: quote.symbol,
        name: quote.name,
        addedAt: new Date().toISOString(),
        note: "",
        targetPrice: Number.isFinite(parsedTarget) && parsedTarget > 0 ? parsedTarget : null,
      };
      setWatchlist((prev) => [...prev, item]);
      setQuotes((prev) => ({ ...prev, [quote.symbol]: quote }));
      setAddInput("");
      setAddTarget("");
    } catch (err: any) {
      setAddError(err?.message || "Could not add symbol to watchlist.");
    } finally {
      setAdding(false);
    }
  };

  const updateItem = (symbol: string, patch: Partial<WatchlistItem>) => {
    setWatchlist((prev) => prev.map((w) => (w.symbol === symbol ? { ...w, ...patch } : w)));
  };

  const removeItem = (symbol: string) => {
    setWatchlist((prev) => prev.filter((w) => w.symbol !== symbol));
    setQuotes((prev) => {
      const next = { ...prev };
      delete next[symbol];
      return next;
    });
  };

  const today = new Date().toISOString().slice(0, 10);
  const sortedEarnings = useMemo(() => {
    const upcoming = earnings.filter((e) => e.date >= today).sort((a, b) => a.date.localeCompare(b.date));
    const past = earnings.filter((e) => e.date < today).sort((a, b) => b.date.localeCompare(a.date));
    return [...upcoming, ...past];
  }, [earnings, today]);

  const addEarnings = async (ev: React.FormEvent) => {
    ev.preventDefault();
    if (eSaving) return;
    if (!eSymbol.trim() || !eDate) {
      setEError("Enter a stock symbol and earnings date.");
      return;
    }
    setESaving(true);
    setEError(null);
    let symbol = eSymbol.trim().toUpperCase();
    let name = quotes[symbol]?.name || watchlist.find((w) => w.symbol === symbol)?.name || symbol;
    try {
      const q = await fetchQuoteClient(eSymbol.trim());
      symbol = q.symbol;
      name = q.name;
    } catch {
      // Keep the typed symbol if live lookup is unavailable.
    }
    const entry: EarningsLogItem = {
      id: makeId("earn"),
      symbol,
      name,
      date: eDate,
      quarter: eQuarter.trim() || "Earnings",
      epsEstimate: eEstimate.trim(),
      actualEps: eActual.trim(),
      notes: eNotes.trim(),
      createdAt: new Date().toISOString(),
    };
    setEarnings((prev) => [entry, ...prev]);
    setESymbol("");
    setEQuarter("");
    setEDate("");
    setEEstimate("");
    setEActual("");
    setENotes("");
    setESaving(false);
  };

  return (
    <div className="space-y-6">
      {/* Watchlist */}
      <div className="rounded-xl bg-slate-900 border border-slate-800 p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold text-slate-100 flex items-center gap-2">
              <Star className="w-4 h-4 text-amber-400" />
              Personal Watchlist
            </h3>
            <p className="text-xs text-slate-400 mt-1">
              Track prices, target levels and notes for stocks and indices you want to study.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setRefreshNonce((n) => n + 1)}
            disabled={watchlist.length === 0}
            className="px-3 py-1.5 rounded-lg border border-slate-700 bg-slate-950 hover:bg-slate-800 disabled:opacity-50 text-xs text-slate-300 flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" /> Refresh quotes
          </button>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            void addToWatchlist(addInput);
          }}
          className="grid grid-cols-1 sm:grid-cols-12 gap-2.5"
        >
          <div className="sm:col-span-7 relative">
            <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={addInput}
              onChange={(e) => setAddInput(e.target.value)}
              placeholder="Add symbol or company — e.g., TCS.NS, Infosys, ^NSEI, AAPL"
              className="w-full rounded-xl bg-slate-950 border border-slate-800 pl-9 pr-3 py-2.5 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-sky-400"
            />
          </div>
          <input
            type="number"
            min="0"
            step="any"
            value={addTarget}
            onChange={(e) => setAddTarget(e.target.value)}
            placeholder="Target price (optional)"
            className="sm:col-span-3 rounded-xl bg-slate-950 border border-slate-800 px-3 py-2.5 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-sky-400"
          />
          <button
            type="submit"
            disabled={adding || !addInput.trim()}
            className="sm:col-span-2 px-4 py-2.5 rounded-xl bg-sky-500 hover:bg-sky-400 disabled:opacity-50 text-slate-950 text-sm font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
          >
            {adding ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
            Add
          </button>
        </form>

        {addError && (
          <div className="flex items-start gap-2 p-3 rounded-lg bg-rose-950/40 border border-rose-500/40 text-xs text-rose-200">
            <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
            <span>{addError}</span>
          </div>
        )}

        {watchlist.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-700 p-8 text-center space-y-3">
            <p className="text-sm text-slate-300">Your watchlist is empty.</p>
            <p className="text-xs text-slate-500">Add a stock to track its price, target and notes here.</p>
            <div className="flex flex-wrap justify-center gap-2 pt-1">
              {QUICK_SYMBOLS.slice(0, 6).map((s) => (
                <button
                  key={s.symbol}
                  type="button"
                  onClick={() => void addToWatchlist(s.symbol)}
                  disabled={adding}
                  className="px-3 py-1.5 rounded-lg bg-slate-950 hover:bg-slate-800 border border-slate-800 text-xs text-slate-300 disabled:opacity-50 cursor-pointer"
                >
                  + {s.label}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs min-w-[900px]">
              <thead className="text-slate-500 border-b border-slate-800">
                <tr>
                  <th className="py-2 pr-3 font-medium">Stock / Index</th>
                  <th className="py-2 px-3 font-medium text-right">Price</th>
                  <th className="py-2 px-3 font-medium text-right">Day Change</th>
                  <th className="py-2 px-3 font-medium text-right">Target</th>
                  <th className="py-2 px-3 font-medium">Note</th>
                  <th className="py-2 pl-3 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {watchlist.map((item) => {
                  const q = quotes[item.symbol];
                  const loading = !!loadingMap[item.symbol];
                  const err = errorMap[item.symbol];
                  const cs = q?.currencySymbol || "₹";
                  const targetGap =
                    q && item.targetPrice && item.targetPrice > 0
                      ? ((item.targetPrice - q.price) / q.price) * 100
                      : null;
                  return (
                    <tr key={item.symbol} className="hover:bg-slate-950/40 align-top">
                      <td className="py-3 pr-3">
                        <button
                          type="button"
                          onClick={() => onOpenResearch(item.symbol)}
                          className="text-left group cursor-pointer"
                        >
                          <span className="block font-mono text-sky-300 group-hover:text-sky-200">{item.symbol}</span>
                          <span className="block text-slate-400 mt-0.5 max-w-[190px] truncate">{item.name}</span>
                        </button>
                        {item.addedAt && (
                          <span className="block text-[10px] text-slate-600 mt-0.5">Added {formatDate(item.addedAt)}</span>
                        )}
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums">
                        {loading ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin text-slate-500 inline" />
                        ) : q ? (
                          <span className="text-slate-100 font-semibold">{formatPrice(q.price, cs)}</span>
                        ) : (
                          <span className="text-slate-600">—</span>
                        )}
                        {err && (
                          <span className="block text-[10px] text-rose-400 max-w-[150px] ml-auto">
                            {err.slice(0, 60)}
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums">
                        {q ? (
                          <span
                            className={`inline-flex items-center gap-1 ${
                              q.changePercent >= 0 ? "text-emerald-400" : "text-rose-400"
                            }`}
                          >
                            {q.changePercent >= 0 ? (
                              <ArrowUpRight className="w-3.5 h-3.5" />
                            ) : (
                              <ArrowDownRight className="w-3.5 h-3.5" />
                            )}
                            {formatPercent(q.changePercent)}
                          </span>
                        ) : (
                          <span className="text-slate-600">—</span>
                        )}
                      </td>
                      <td className="py-3 px-3 text-right">
                        <input
                          type="number"
                          min="0"
                          step="any"
                          value={item.targetPrice ?? ""}
                          onChange={(e) => {
                            const v = Number(e.target.value);
                            updateItem(item.symbol, {
                              targetPrice: e.target.value.trim() === "" || !Number.isFinite(v) || v <= 0 ? null : v,
                            });
                          }}
                          placeholder="Set target"
                          className="w-24 rounded-lg bg-slate-950 border border-slate-800 px-2 py-1.5 text-right font-mono text-slate-200 placeholder:text-slate-600 focus:outline-none focus:border-sky-400"
                        />
                        {targetGap !== null && (
                          <span
                            className={`block text-[10px] font-mono mt-1 ${
                              targetGap >= 0 ? "text-emerald-400" : "text-rose-400"
                            }`}
                          >
                            {targetGap >= 0 ? "+" : ""}
                            {targetGap.toFixed(1)}% to target
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-3">
                        <input
                          type="text"
                          value={item.note}
                          onChange={(e) => updateItem(item.symbol, { note: e.target.value })}
                          placeholder="Why you are watching…"
                          className="w-full min-w-[160px] rounded-lg bg-slate-950 border border-slate-800 px-2 py-1.5 text-slate-200 placeholder:text-slate-600 focus:outline-none focus:border-sky-400"
                        />
                      </td>
                      <td className="py-3 pl-3 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => onOpenResearch(item.symbol)}
                            className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
                          >
                            Research
                          </button>
                          <button
                            type="button"
                            onClick={() => onOpenPaperTrade(item.symbol)}
                            className="px-2.5 py-1.5 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 text-emerald-300 flex items-center gap-1 cursor-pointer"
                          >
                            <Wallet className="w-3 h-3" /> Trade
                          </button>
                          <button
                            type="button"
                            onClick={() => removeItem(item.symbol)}
                            aria-label={`Remove ${item.symbol}`}
                            className="p-1.5 rounded-lg text-slate-500 hover:text-rose-300 hover:bg-rose-950/30 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        <div className="flex items-start gap-2 text-[11px] text-slate-500">
          <Info className="w-3.5 h-3.5 text-slate-500 shrink-0 mt-0.5" />
          <span>Watchlist data stays in this browser. Quotes come from read-only Yahoo Finance public data and may be delayed.</span>
        </div>
      </div>

      {/* Earnings Log */}
      <div className="rounded-xl bg-slate-900 border border-slate-800 p-5 space-y-4">
        <div>
          <h3 className="text-sm font-semibold text-slate-100 flex items-center gap-2">
            <Star className="w-4 h-4 text-sky-400" />
            Earnings Log
          </h3>
          <p className="text-xs text-slate-400 mt-1">
            Keep a personal diary of results dates, EPS estimates, actual numbers and notes to learn from each quarter.
          </p>
        </div>

        <form onSubmit={(e) => void addEarnings(e)} className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
          <div className="sm:col-span-4">
            <label htmlFor="earn-symbol" className="block text-[11px] text-slate-400 mb-1">
              Stock symbol
            </label>
            <input
              id="earn-symbol"
              list="earnings-symbol-list"
              type="text"
              value={eSymbol}
              onChange={(e) => setESymbol(e.target.value)}
              placeholder="e.g., TCS.NS"
              className="w-full rounded-lg bg-slate-950 border border-slate-800 px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-sky-400"
            />
            <datalist id="earnings-symbol-list">
              {watchlist.map((w) => (
                <option key={w.symbol} value={w.symbol}>
                  {w.name}
                </option>
              ))}
              {QUICK_SYMBOLS.map((s) => (
                <option key={s.symbol} value={s.symbol}>
                  {s.label}
                </option>
              ))}
            </datalist>
          </div>
          <div className="sm:col-span-3">
            <label htmlFor="earn-date" className="block text-[11px] text-slate-400 mb-1">
              Date
            </label>
            <input
              id="earn-date"
              type="date"
              value={eDate}
              onChange={(e) => setEDate(e.target.value)}
              className="w-full rounded-lg bg-slate-950 border border-slate-800 px-3 py-2 text-sm text-slate-100 focus:outline-none focus:border-sky-400"
            />
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="earn-quarter" className="block text-[11px] text-slate-400 mb-1">
              Quarter
            </label>
            <input
              id="earn-quarter"
              type="text"
              value={eQuarter}
              onChange={(e) => setEQuarter(e.target.value)}
              placeholder="Q3 FY27"
              className="w-full rounded-lg bg-slate-950 border border-slate-800 px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-sky-400"
            />
          </div>
          <div className="sm:col-span-3 grid grid-cols-2 gap-2">
            <div>
              <label htmlFor="earn-est" className="block text-[11px] text-slate-400 mb-1">
                EPS est.
              </label>
              <input
                id="earn-est"
                type="text"
                value={eEstimate}
                onChange={(e) => setEEstimate(e.target.value)}
                placeholder="₹12.5"
                className="w-full rounded-lg bg-slate-950 border border-slate-800 px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-sky-400"
              />
            </div>
            <div>
              <label htmlFor="earn-actual" className="block text-[11px] text-slate-400 mb-1">
                Actual EPS
              </label>
              <input
                id="earn-actual"
                type="text"
                value={eActual}
                onChange={(e) => setEActual(e.target.value)}
                placeholder="₹13.1"
                className="w-full rounded-lg bg-slate-950 border border-slate-800 px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-sky-400"
              />
            </div>
          </div>
          <div className="sm:col-span-9">
            <label htmlFor="earn-notes" className="block text-[11px] text-slate-400 mb-1">
              Notes
            </label>
            <input
              id="earn-notes"
              type="text"
              value={eNotes}
              onChange={(e) => setENotes(e.target.value)}
              placeholder="What to watch: margins, guidance, order book, dividend…"
              className="w-full rounded-lg bg-slate-950 border border-slate-800 px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-sky-400"
            />
          </div>
          <div className="sm:col-span-3 flex items-end">
            <button
              type="submit"
              disabled={eSaving}
              className="w-full px-4 py-2 rounded-lg bg-sky-500 hover:bg-sky-400 disabled:opacity-50 text-slate-950 text-sm font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
            >
              {eSaving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
              Add to log
            </button>
          </div>
        </form>

        {eError && (
          <div className="flex items-start gap-2 p-3 rounded-lg bg-rose-950/40 border border-rose-500/40 text-xs text-rose-200">
            <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
            <span>{eError}</span>
          </div>
        )}

        {sortedEarnings.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-700 p-6 text-center text-xs text-slate-500">
            No earnings events logged yet. Add a results date above to start your learning diary.
          </div>
        ) : (
          <div className="space-y-2.5">
            {sortedEarnings.map((item) => {
              const upcoming = item.date >= today;
              return (
                <div
                  key={item.id}
                  className="rounded-xl border border-slate-800 bg-slate-950/60 p-3.5 flex flex-col sm:flex-row sm:items-start gap-3"
                >
                  <div className="sm:w-32 shrink-0">
                    <span className="block text-sm font-mono text-sky-300">{item.symbol}</span>
                    <span className="block text-[11px] text-slate-500 truncate">{item.name}</span>
                  </div>
                  <div className="flex-1 min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-semibold text-slate-200">{item.quarter}</span>
                      <span
                        className={`text-[10px] px-2 py-0.5 rounded border ${
                          upcoming
                            ? "bg-sky-500/10 text-sky-300 border-sky-500/30"
                            : "bg-slate-800 text-slate-400 border-slate-700"
                        }`}
                      >
                        {upcoming ? "Upcoming" : item.actualEps ? "Reported" : "Date passed"}
                      </span>
                      <span className="text-[11px] font-mono text-slate-400">{formatDate(item.date)}</span>
                    </div>
                    <div className="flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-slate-400">
                      <span>
                        EPS estimate: <span className="text-slate-200">{item.epsEstimate || "—"}</span>
                      </span>
                      <span>
                        Actual EPS: <span className="text-slate-200">{item.actualEps || "—"}</span>
                      </span>
                    </div>
                    {item.notes && <p className="text-xs text-slate-300 leading-relaxed">{item.notes}</p>}
                  </div>
                  <div className="flex items-center gap-1.5 sm:flex-col sm:items-end">
                    <button
                      type="button"
                      onClick={() => onOpenResearch(item.symbol)}
                      className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-[11px] text-slate-200 cursor-pointer"
                    >
                      Research
                    </button>
                    <button
                      type="button"
                      onClick={() => setEarnings((prev) => prev.filter((e) => e.id !== item.id))}
                      aria-label={`Delete earnings log for ${item.symbol}`}
                      className="p-1.5 rounded-lg text-slate-500 hover:text-rose-300 hover:bg-rose-950/30 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
