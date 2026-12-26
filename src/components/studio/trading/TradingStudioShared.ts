import { useEffect, useState } from "react";
import type { Dispatch, SetStateAction } from "react";

export interface MarketFundamentals {
  marketCap: number | null;
  peRatio: number | null;
  forwardPE: number | null;
  eps: number | null;
  forwardEps: number | null;
  fiftyTwoWeekHigh: number | null;
  fiftyTwoWeekLow: number | null;
  debtToEquity: number | null;
  revenueGrowth: number | null;
  earningsGrowth: number | null;
  profitMargins: number | null;
  returnOnEquity: number | null;
  dividendYield: number | null;
  beta: number | null;
  bookValue: number | null;
  priceToBook: number | null;
  pegRatio: number | null;
  totalRevenue: number | null;
  ebitda: number | null;
  totalDebt: number | null;
  totalCash: number | null;
  freeCashflow: number | null;
  targetMeanPrice: number | null;
  targetHighPrice: number | null;
  targetLowPrice: number | null;
  recommendationKey: string | null;
  numberOfAnalystOpinions: number | null;
  sector: string | null;
  industry: string | null;
}

export interface MarketTechnicals {
  rsi14: number | null;
  rsiSignal: string;
  sma50: number | null;
  sma200: number | null;
  fiftyDayAverage: number | null;
  twoHundredDayAverage: number | null;
  distanceFrom50DmaPct: number | null;
  distanceFrom200DmaPct: number | null;
  trend: string;
  support: number | null;
  resistance: number | null;
  volatilityPercent: number | null;
  priceVs50Dma: string;
  priceVs200Dma: string;
}

export interface MarketQuote {
  symbol: string;
  name: string;
  exchange: string;
  currency: string;
  currencySymbol: string;
  quoteType: string;
  marketState: string;
  price: number;
  change: number;
  changePercent: number;
  previousClose: number | null;
  open: number | null;
  dayHigh: number | null;
  dayLow: number | null;
  volume: number | null;
  avgVolume: number | null;
  marketCap: number | null;
  fiftyTwoWeekHigh: number | null;
  fiftyTwoWeekLow: number | null;
  fiftyDayAverage: number | null;
  twoHundredDayAverage: number | null;
  trailingPE: number | null;
  eps: number | null;
  debtToEquity: number | null;
  revenueGrowth: number | null;
  earningsGrowth: number | null;
  dividendYield: number | null;
  beta: number | null;
  fundamentals: MarketFundamentals;
  technicals: MarketTechnicals;
  fundamentalsAvailable: boolean;
  asOf: string;
  source: string;
  delayed: boolean;
  isIndian: boolean;
  note: string | null;
}

export interface MarketBar {
  time: number;
  date: string;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

export interface MarketHistory {
  symbol: string;
  range: string;
  interval: string;
  bars: MarketBar[];
  meta?: {
    currency?: string | null;
    exchangeName?: string | null;
    longName?: string | null;
    regularMarketPrice?: number | null;
    fiftyTwoWeekHigh?: number | null;
    fiftyTwoWeekLow?: number | null;
    regularMarketTime?: number | null;
  };
}

export interface MarketSearchResult {
  symbol: string;
  name: string;
  exchange: string;
  quoteType: string;
}

export interface WatchlistItem {
  symbol: string;
  name: string;
  addedAt: string;
  note: string;
  targetPrice: number | null;
}

export interface EarningsLogItem {
  id: string;
  symbol: string;
  name: string;
  date: string;
  quarter: string;
  epsEstimate: string;
  actualEps: string;
  notes: string;
  createdAt: string;
}

export interface PaperPosition {
  id: string;
  symbol: string;
  name: string;
  qty: number;
  avgPrice: number;
  openedAt: string;
}

export interface PaperTrade {
  id: string;
  symbol: string;
  name: string;
  side: "BUY" | "SELL";
  qty: number;
  price: number;
  total: number;
  timestamp: string;
  notes: string;
  realizedPnl: number | null;
  currencySymbol: string;
}

export interface PaperAccount {
  startingBalance: number;
  cash: number;
  positions: PaperPosition[];
  trades: PaperTrade[];
}

export const STARTING_VIRTUAL_BALANCE = 100000;

export function createInitialPaperAccount(): PaperAccount {
  return {
    startingBalance: STARTING_VIRTUAL_BALANCE,
    cash: STARTING_VIRTUAL_BALANCE,
    positions: [],
    trades: [],
  };
}

export const QUICK_SYMBOLS: { symbol: string; label: string }[] = [
  { symbol: "RELIANCE.NS", label: "Reliance" },
  { symbol: "TCS.NS", label: "TCS" },
  { symbol: "INFY.NS", label: "Infosys" },
  { symbol: "HDFCBANK.NS", label: "HDFC Bank" },
  { symbol: "^NSEI", label: "NIFTY 50" },
  { symbol: "^BSESN", label: "SENSEX" },
  { symbol: "^GSPC", label: "S&P 500" },
  { symbol: "^IXIC", label: "NASDAQ" },
  { symbol: "AAPL", label: "Apple" },
  { symbol: "NVDA", label: "NVIDIA" },
];

export function useStoredState<T>(key: string, initial: T | (() => T)): [T, Dispatch<SetStateAction<T>>] {
  const [value, setValue] = useState<T>(() => {
    const fallback = typeof initial === "function" ? (initial as () => T)() : initial;
    if (typeof window === "undefined") return fallback;
    try {
      const raw = window.localStorage.getItem(key);
      if (!raw) return fallback;
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === "object" && fallback && typeof fallback === "object" && !Array.isArray(fallback)) {
        return { ...(fallback as object), ...(parsed as object) } as T;
      }
      return parsed as T;
    } catch {
      return fallback;
    }
  });

  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      window.localStorage.setItem(key, JSON.stringify(value));
    } catch {
      // Storage can be full or blocked; the UI still works for this session.
    }
  }, [key, value]);

  return [value, setValue];
}

export function makeId(prefix = "id"): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

export function num(value: number | null | undefined, digits = 2): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return "N/A";
  return value.toLocaleString("en-IN", { maximumFractionDigits: digits, minimumFractionDigits: digits });
}

export function formatPrice(value: number | null | undefined, symbol = "₹", digits = 2): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return "N/A";
  return `${symbol}${value.toLocaleString("en-IN", { maximumFractionDigits: digits, minimumFractionDigits: digits })}`;
}

export function formatCompactMoney(value: number | null | undefined, symbol = "₹"): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return "N/A";
  const abs = Math.abs(value);
  try {
    if (symbol.includes("₹")) {
      const fmt = (n: number) => n.toLocaleString("en-IN", { maximumFractionDigits: 2 });
      if (abs >= 1e12) return `${symbol}${fmt(value / 1e12)} L Cr`;
      if (abs >= 1e7) return `${symbol}${fmt(value / 1e7)} Cr`;
      if (abs >= 1e5) return `${symbol}${fmt(value / 1e5)} L`;
      if (abs >= 1e3) return `${symbol}${fmt(value / 1e3)} K`;
      return `${symbol}${fmt(value)}`;
    }
    return `${symbol}${new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 2 }).format(value)}`;
  } catch {
    return `${symbol}${Math.round(value).toLocaleString("en-IN")}`;
  }
}

export function formatVolume(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return "N/A";
  try {
    return new Intl.NumberFormat("en-IN", { notation: "compact", maximumFractionDigits: 2 }).format(value);
  } catch {
    return String(Math.round(value));
  }
}

export function formatPercent(value: number | null | undefined, digits = 2): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return "N/A";
  return `${value >= 0 ? "+" : ""}${value.toFixed(digits)}%`;
}

export function formatDate(value: string | number | null | undefined): string {
  if (!value) return "N/A";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "N/A";
  return d.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
}

export function formatDateTime(value: string | number | null | undefined): string {
  if (!value) return "N/A";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "N/A";
  return d.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export async function fetchQuoteClient(symbol: string): Promise<MarketQuote> {
  const res = await fetch(`/api/market/quote?symbol=${encodeURIComponent(symbol)}`);
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data?.success) {
    throw new Error(data?.error || `Could not fetch quote (${res.status}).`);
  }
  return (data.quote || data) as MarketQuote;
}

export async function resolveSymbolClient(query: string): Promise<string> {
  const res = await fetch(`/api/market/resolve?q=${encodeURIComponent(query)}`);
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data?.success || !data?.symbol) {
    throw new Error(data?.error || `Could not resolve "${query}".`);
  }
  return String(data.symbol);
}

export async function fetchHistoryClient(symbol: string, range: string): Promise<MarketHistory> {
  const res = await fetch(
    `/api/market/history?symbol=${encodeURIComponent(symbol)}&range=${encodeURIComponent(range)}&interval=1d`
  );
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data?.success) {
    throw new Error(data?.error || `Could not fetch price history (${res.status}).`);
  }
  return data as MarketHistory;
}

export async function searchSymbolsClient(query: string): Promise<MarketSearchResult[]> {
  const res = await fetch(`/api/market/search?q=${encodeURIComponent(query)}`);
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data?.success) return [];
  return Array.isArray(data.results) ? (data.results as MarketSearchResult[]) : [];
}

export function pnlColor(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value) || Math.abs(value) < 0.0001) {
    return "text-slate-300";
  }
  return value > 0 ? "text-emerald-400" : "text-rose-400";
}
