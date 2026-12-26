// File: core/market/market_data.ts
/**
 * Read-only market data helpers for the Trading Studio.
 * Uses Yahoo Finance public endpoints only. No broker APIs, no accounts, no orders.
 */

const YAHOO_UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36";

const YAHOO_HEADERS: Record<string, string> = {
  "User-Agent": YAHOO_UA,
  Accept: "application/json,text/plain,*/*",
  "Accept-Language": "en-US,en;q=0.9",
};

export interface MarketBar {
  time: number;
  date: string;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

export interface MarketTechnicals {
  rsi14: number | null;
  rsiSignal: "Overbought" | "Oversold" | "Neutral" | "Unavailable";
  sma50: number | null;
  sma200: number | null;
  fiftyDayAverage: number | null;
  twoHundredDayAverage: number | null;
  distanceFrom50DmaPct: number | null;
  distanceFrom200DmaPct: number | null;
  trend: "Bullish" | "Bearish" | "Sideways" | "Unavailable";
  support: number | null;
  resistance: number | null;
  volatilityPercent: number | null;
  priceVs50Dma: string;
  priceVs200Dma: string;
}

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

export interface MarketSearchResult {
  symbol: string;
  name: string;
  exchange: string;
  quoteType: string;
  currency?: string;
}

const SYMBOL_ALIASES: Record<string, string> = {
  NIFTY: "^NSEI",
  "NIFTY 50": "^NSEI",
  NIFTY50: "^NSEI",
  SENSEX: "^BSESN",
  "BSE SENSEX": "^BSESN",
  BANKNIFTY: "^NSEBANK",
  "BANK NIFTY": "^NSEBANK",
  "S&P 500": "^GSPC",
  "S&P500": "^GSPC",
  SPX: "^GSPC",
  SP500: "^GSPC",
  "US 500": "^GSPC",
  NASDAQ: "^IXIC",
  "NASDAQ COMPOSITE": "^IXIC",
  "DOW JONES": "^DJI",
  DOW: "^DJI",
  DJI: "^DJI",
  "FTSE 100": "^FTSE",
  FTSE: "^FTSE",
  NIKKEI: "^N225",
  "NIKKEI 225": "^N225",
  "HANG SENG": "^HSI",
  GOLD: "GC=F",
  "CRUDE OIL": "CL=F",
  OIL: "CL=F",
  "USD/INR": "INR=X",
  USDINR: "INR=X",
  BITCOIN: "BTC-USD",
  BTC: "BTC-USD",
  ETHEREUM: "ETH-USD",
  ETH: "ETH-USD",
  RELIANCE: "RELIANCE.NS",
  "RELIANCE INDUSTRIES": "RELIANCE.NS",
  TCS: "TCS.NS",
  "TATA CONSULTANCY": "TCS.NS",
  "TATA CONSULTANCY SERVICES": "TCS.NS",
  INFOSYS: "INFY.NS",
  "HDFC BANK": "HDFCBANK.NS",
  HDFCBANK: "HDFCBANK.NS",
  ICICIBANK: "ICICIBANK.NS",
  "ICICI BANK": "ICICIBANK.NS",
  SBIN: "SBIN.NS",
  "STATE BANK OF INDIA": "SBIN.NS",
  "SBI": "SBIN.NS",
  ITC: "ITC.NS",
  LARSEN: "LT.NS",
  "L&T": "LT.NS",
  "LARSEN & TOUBRO": "LT.NS",
  HINDUNILVR: "HINDUNILVR.NS",
  "HINDUSTAN UNILEVER": "HINDUNILVR.NS",
  AXISBANK: "AXISBANK.NS",
  "AXIS BANK": "AXISBANK.NS",
  KOTAKBANK: "KOTAKBANK.NS",
  "KOTAK MAHINDRA BANK": "KOTAKBANK.NS",
  MARUTI: "MARUTI.NS",
  "MARUTI SUZUKI": "MARUTI.NS",
  TATAMOTORS: "TATAMOTORS.NS",
  "TATA MOTORS": "TATAMOTORS.NS",
  TATASTEEL: "TATASTEEL.NS",
  "TATA STEEL": "TATASTEEL.NS",
  SUNPHARMA: "SUNPHARMA.NS",
  WIPRO: "WIPRO.NS",
  HCLTECH: "HCLTECH.NS",
  ADANIENT: "ADANIENT.NS",
  ADANIPORTS: "ADANIPORTS.NS",
  BAJFINANCE: "BAJFINANCE.NS",
  ASIANPAINT: "ASIANPAINT.NS",
  ULTRACEMCO: "ULTRACEMCO.NS",
  TITAN: "TITAN.NS",
  ONGC: "ONGC.NS",
  NTPC: "NTPC.NS",
  POWERGRID: "POWERGRID.NS",
  COALINDIA: "COALINDIA.NS",
  CIPLA: "CIPLA.NS",
  DRREDDY: "DRREDDY.NS",
  TECHM: "TECHM.NS",
  NESTLEIND: "NESTLEIND.NS",
  GRASIM: "GRASIM.NS",
  HINDALCO: "HINDALCO.NS",
  JSWSTEEL: "JSWSTEEL.NS",
  INDUSINDBK: "INDUSINDBK.NS",
  EICHERMOT: "EICHERMOT.NS",
  HEROMOTOCO: "HEROMOTOCO.NS",
  "BAJAJ-AUTO": "BAJAJ-AUTO.NS",
  DIVISLAB: "DIVISLAB.NS",
  APOLLOHOSP: "APOLLOHOSP.NS",
  BRITANNIA: "BRITANNIA.NS",
  TATACONSUM: "TATACONSUM.NS",
  LTIM: "LTIM.NS",
  MAXHEALTH: "MAXHEALTH.NS",
  ZOMATO: "ZOMATO.NS",
  ETERNAL: "ETERNAL.NS",
  PAYTM: "PAYTM.NS",
  IRCTC: "IRCTC.NS",
  HAL: "HAL.NS",
  BEL: "BEL.NS",
  VEDL: "VEDL.NS",
  DLF: "DLF.NS",
};

const NSE_BASE_SYMBOLS = new Set(
  Object.values(SYMBOL_ALIASES)
    .filter((s) => s.endsWith(".NS"))
    .map((s) => s.replace(/\.NS$/, ""))
);

const GLOBAL_SYMBOLS = new Set([
  "AAPL", "MSFT", "GOOGL", "GOOG", "AMZN", "NVDA", "TSLA", "META", "AMD", "NFLX", "INTC", "ORCL",
  "JPM", "V", "MA", "DIS", "KO", "PEP", "WMT", "COST", "XOM", "CVX", "BABA", "TSM", "AVGO", "QCOM",
  "PLTR", "UBER", "SHOP", "NKE", "BA", "JNJ", "PFE", "UNH", "HD", "CRM", "ADBE", "CSCO", "IBM",
]);

const RANGE_ALLOWLIST = new Set(["1d", "5d", "1mo", "3mo", "6mo", "1y", "2y", "5y", "10y", "ytd", "max"]);
const INTERVAL_ALLOWLIST = new Set(["1m", "2m", "5m", "15m", "30m", "60m", "90m", "1h", "1d", "5d", "1wk", "1mo", "3mo"]);

function toNum(value: any): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (value && typeof value === "object" && typeof value.raw === "number" && Number.isFinite(value.raw)) {
    return value.raw;
  }
  return null;
}

function round(value: number | null, digits = 2): number | null {
  if (value === null || !Number.isFinite(value)) return null;
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
}

function pctFromDecimal(value: number | null, digits = 2): number | null {
  if (value === null) return null;
  return round(value * 100, digits);
}

function safeDecode(raw: string): string {
  try {
    return decodeURIComponent(raw);
  } catch {
    return raw;
  }
}

async function fetchWithTimeout(url: string, options: RequestInit = {}, timeoutMs = 12000): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

async function fetchJson(url: string, options: RequestInit = {}, timeoutMs = 12000): Promise<any> {
  const res = await fetchWithTimeout(url, options, timeoutMs);
  const text = await res.text();
  let data: any = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    throw new Error(`Yahoo Finance returned invalid JSON (HTTP ${res.status}).`);
  }
  if (!res.ok) {
    const desc =
      data?.chart?.error?.description ||
      data?.finance?.error?.description ||
      data?.quoteSummary?.error?.description ||
      `HTTP ${res.status}`;
    const err: any = new Error(String(desc));
    err.httpStatus = res.status;
    throw err;
  }
  return data;
}

let crumbCache: { cookie: string; crumb: string; expiresAt: number } | null = null;
let crumbPromise: Promise<{ cookie: string; crumb: string } | null> | null = null;

async function getYahooCrumb(): Promise<{ cookie: string; crumb: string } | null> {
  if (crumbCache && crumbCache.expiresAt > Date.now()) {
    return { cookie: crumbCache.cookie, crumb: crumbCache.crumb };
  }
  if (crumbPromise) return crumbPromise;
  crumbPromise = (async () => {
    try {
      let cookie = "";
      try {
        const cookieRes = await fetchWithTimeout("https://fc.yahoo.com", { headers: YAHOO_HEADERS }, 8000);
        const headersAny = cookieRes.headers as any;
        const setCookies: string[] =
          typeof headersAny.getSetCookie === "function"
            ? headersAny.getSetCookie()
            : [cookieRes.headers.get("set-cookie")].filter(Boolean) as string[];
        cookie = setCookies
          .map((c) => String(c).split(";")[0].trim())
          .filter(Boolean)
          .join("; ");
      } catch {
        cookie = "";
      }
      if (!cookie) {
        try {
          const homeRes = await fetchWithTimeout("https://finance.yahoo.com/", { headers: YAHOO_HEADERS }, 8000);
          const headersAny = homeRes.headers as any;
          const setCookies: string[] =
            typeof headersAny.getSetCookie === "function"
              ? headersAny.getSetCookie()
              : [homeRes.headers.get("set-cookie")].filter(Boolean) as string[];
          cookie = setCookies
            .map((c) => String(c).split(";")[0].trim())
            .filter(Boolean)
            .join("; ");
        } catch {
          cookie = "";
        }
      }
      const headers: Record<string, string> = { ...YAHOO_HEADERS };
      if (cookie) headers.Cookie = cookie;
      const crumbRes = await fetchWithTimeout(
        "https://query1.finance.yahoo.com/v1/test/getcrumb",
        { headers },
        8000
      );
      const crumb = (await crumbRes.text()).trim();
      if (crumbRes.ok && crumb && !crumb.includes("<") && crumb.length <= 64) {
        crumbCache = { cookie, crumb, expiresAt: Date.now() + 30 * 60 * 1000 };
        return { cookie, crumb };
      }
      return null;
    } catch {
      return null;
    } finally {
      crumbPromise = null;
    }
  })();
  return crumbPromise;
}

export async function searchYahooSymbols(query: string): Promise<MarketSearchResult[]> {
  const q = query.trim();
  if (!q) return [];
  const url = `https://query1.finance.yahoo.com/v1/finance/search?q=${encodeURIComponent(q)}&quotesCount=12&newsCount=0&listsCount=0`;
  const data = await fetchJson(url, { headers: YAHOO_HEADERS }, 10000);
  const quotes = Array.isArray(data?.quotes) ? data.quotes : [];
  const allowedTypes = new Set(["EQUITY", "INDEX", "ETF", "CRYPTOCURRENCY", "CURRENCY", "FUTURE"]);
  return quotes
    .filter((item: any) => item?.symbol && allowedTypes.has(String(item.quoteType || "").toUpperCase()))
    .map((item: any) => ({
      symbol: String(item.symbol),
      name: String(item.longname || item.shortname || item.symbol),
      exchange: String(item.exchDisp || item.exchange || ""),
      quoteType: String(item.quoteType || ""),
      currency: item.currency ? String(item.currency) : undefined,
    }))
    .slice(0, 8);
}

function isTickerLike(raw: string): boolean {
  return /^[A-Za-z0-9.^=/\-]+$/.test(raw) && !raw.includes(" ");
}

export async function resolveMarketSymbol(input: string): Promise<string> {
  const raw = safeDecode(String(input || "")).trim();
  if (!raw) throw Object.assign(new Error("Symbol or company name is required."), { httpStatus: 400 });
  const upper = raw.toUpperCase().replace(/\s+/g, " ");
  if (SYMBOL_ALIASES[upper]) return SYMBOL_ALIASES[upper];

  if (/[.^=]/.test(raw) || raw.includes("-USD") || raw.toUpperCase().endsWith("=X") || raw.toUpperCase().endsWith("=F")) {
    return raw.toUpperCase();
  }
  const compact = upper.replace(/\s+/g, "");
  if (NSE_BASE_SYMBOLS.has(compact)) return `${compact}.NS`;
  if (GLOBAL_SYMBOLS.has(compact)) return compact;

  // Indian tickers are often typed without an exchange suffix.
  if (/^[A-Z0-9&\-]{2,15}$/.test(compact) && compact === upper) {
    try {
      await fetchYahooChart(compact, "5d", "1d");
      return compact;
    } catch {
      try {
        await fetchYahooChart(`${compact}.NS`, "5d", "1d");
        return `${compact}.NS`;
      } catch {
        // Fall through to search below (tries BSE and global names too).
      }
    }
  }

  try {
    const results = await searchYahooSymbols(raw);
    if (results.length > 0) {
      const indianPreferred = results.find((r) => r.symbol.endsWith(".NS") || r.symbol.endsWith(".BO"));
      const usPreferred = results.find((r) => r.quoteType === "EQUITY" && !/\.[A-Z]{2}$/.test(r.symbol));
      const indexPreferred = results.find((r) => r.quoteType === "INDEX" || r.symbol.startsWith("^"));
      const chosen = indianPreferred || indexPreferred || usPreferred || results[0];
      if (chosen?.symbol) return chosen.symbol;
    }
  } catch {
    // Ignore search failures and use the normalized input below.
  }

  if (isTickerLike(raw)) {
    if (compact.length <= 12 && /^[A-Z0-9&\-]+$/.test(compact)) return `${compact}.NS`;
    return raw.toUpperCase();
  }
  throw Object.assign(new Error(`Could not find a market symbol for "${raw}". Try a ticker like RELIANCE.NS or TCS.NS.`), {
    httpStatus: 404,
  });
}

export async function fetchYahooChart(
  symbol: string,
  range = "1y",
  interval = "1d"
): Promise<{
  meta: any;
  bars: MarketBar[];
}> {
  const safeRange = RANGE_ALLOWLIST.has(range) ? range : "1y";
  const safeInterval = INTERVAL_ALLOWLIST.has(interval) ? interval : "1d";
  const encoded = encodeURIComponent(symbol);
  const urls = [
    `https://query1.finance.yahoo.com/v8/finance/chart/${encoded}?range=${safeRange}&interval=${safeInterval}&includePrePost=false&events=div%2Csplit`,
    `https://query2.finance.yahoo.com/v8/finance/chart/${encoded}?range=${safeRange}&interval=${safeInterval}&includePrePost=false&events=div%2Csplit`,
  ];
  let lastErr: any = null;
  let data: any = null;
  for (const url of urls) {
    try {
      data = await fetchJson(url, { headers: YAHOO_HEADERS }, 12000);
      if (data?.chart?.result?.[0]) break;
      lastErr = new Error(data?.chart?.error?.description || "No chart data returned.");
    } catch (err: any) {
      lastErr = err;
    }
  }
  const result = data?.chart?.result?.[0];
  if (!result) {
    const message = String(lastErr?.message || "No market data found.");
    const status = lastErr?.httpStatus === 404 || /not found|delisted/i.test(message) ? 404 : 502;
    throw Object.assign(new Error(message), { httpStatus: status });
  }

  const timestamps: number[] = Array.isArray(result.timestamp) ? result.timestamp : [];
  const quote = result.indicators?.quote?.[0] || {};
  const opens: any[] = Array.isArray(quote.open) ? quote.open : [];
  const highs: any[] = Array.isArray(quote.high) ? quote.high : [];
  const lows: any[] = Array.isArray(quote.low) ? quote.low : [];
  const closes: any[] = Array.isArray(quote.close) ? quote.close : [];
  const volumes: any[] = Array.isArray(quote.volume) ? quote.volume : [];

  const bars: MarketBar[] = [];
  for (let i = 0; i < timestamps.length; i++) {
    const close = typeof closes[i] === "number" && Number.isFinite(closes[i]) ? closes[i] : null;
    if (close === null) continue;
    const open = typeof opens[i] === "number" && Number.isFinite(opens[i]) ? opens[i] : close;
    const high = typeof highs[i] === "number" && Number.isFinite(highs[i]) ? highs[i] : Math.max(open, close);
    const low = typeof lows[i] === "number" && Number.isFinite(lows[i]) ? lows[i] : Math.min(open, close);
    const volume = typeof volumes[i] === "number" && Number.isFinite(volumes[i]) ? volumes[i] : 0;
    bars.push({
      time: timestamps[i],
      date: new Date(timestamps[i] * 1000).toISOString(),
      open: round(open, 2) ?? open,
      high: round(high, 2) ?? high,
      low: round(low, 2) ?? low,
      close: round(close, 2) ?? close,
      volume,
    });
  }

  if (bars.length === 0) {
    throw Object.assign(new Error("No price history is available for this symbol."), { httpStatus: 404 });
  }
  return { meta: result.meta || {}, bars };
}

async function fetchQuoteSummary(symbol: string): Promise<any | null> {
  const modules = "price,summaryDetail,defaultKeyStatistics,financialData,assetProfile";
  for (let attempt = 0; attempt < 2; attempt++) {
    const auth = await getYahooCrumb();
    const headers: Record<string, string> = { ...YAHOO_HEADERS };
    if (auth?.cookie) headers.Cookie = auth.cookie;
    const crumbQuery = auth?.crumb ? `&crumb=${encodeURIComponent(auth.crumb)}` : "";
    const url = `https://query1.finance.yahoo.com/v10/finance/quoteSummary/${encodeURIComponent(
      symbol
    )}?modules=${modules}${crumbQuery}`;
    try {
      const res = await fetchWithTimeout(url, { headers }, 12000);
      if (res.status === 401) {
        crumbCache = null;
        continue;
      }
      if (!res.ok) return null;
      const data = await res.json();
      const result = data?.quoteSummary?.result?.[0];
      if (result) return result;
      return null;
    } catch {
      return null;
    }
  }
  return null;
}

export function computeTechnicals(bars: MarketBar[]): MarketTechnicals {
  const closes = bars.map((b) => b.close).filter((n) => Number.isFinite(n));
  const price = closes.length > 0 ? closes[closes.length - 1] : null;
  const sma = (period: number): number | null => {
    if (closes.length < period) return null;
    const slice = closes.slice(-period);
    const sum = slice.reduce((a, b) => a + b, 0);
    return round(sum / period, 2);
  };
  const sma50 = sma(50);
  const sma200 = sma(200);

  let rsi14: number | null = null;
  if (closes.length > 14) {
    let gainSum = 0;
    let lossSum = 0;
    for (let i = 1; i <= 14; i++) {
      const diff = closes[i] - closes[i - 1];
      if (diff >= 0) gainSum += diff;
      else lossSum -= diff;
    }
    let avgGain = gainSum / 14;
    let avgLoss = lossSum / 14;
    for (let i = 15; i < closes.length; i++) {
      const diff = closes[i] - closes[i - 1];
      const gain = diff > 0 ? diff : 0;
      const loss = diff < 0 ? -diff : 0;
      avgGain = (avgGain * 13 + gain) / 14;
      avgLoss = (avgLoss * 13 + loss) / 14;
    }
    if (avgLoss === 0) rsi14 = 100;
    else {
      const rs = avgGain / avgLoss;
      rsi14 = round(100 - 100 / (1 + rs), 2);
    }
  }

  const rsiSignal: MarketTechnicals["rsiSignal"] =
    rsi14 === null ? "Unavailable" : rsi14 >= 70 ? "Overbought" : rsi14 <= 30 ? "Oversold" : "Neutral";

  const recentBars = bars.slice(-20);
  const support = recentBars.length ? round(Math.min(...recentBars.map((b) => b.low)), 2) : null;
  const resistance = recentBars.length ? round(Math.max(...recentBars.map((b) => b.high)), 2) : null;

  let trend: MarketTechnicals["trend"] = "Unavailable";
  if (price !== null && sma50 !== null) {
    if (sma200 !== null) {
      if (price > sma50 && sma50 > sma200) trend = "Bullish";
      else if (price < sma50 && sma50 < sma200) trend = "Bearish";
      else if (price > sma200 && price > sma50) trend = "Bullish";
      else if (price < sma200 && price < sma50) trend = "Bearish";
      else trend = "Sideways";
    } else {
      trend = price > sma50 ? "Bullish" : price < sma50 ? "Bearish" : "Sideways";
    }
  }

  let volatilityPercent: number | null = null;
  if (closes.length > 5) {
    const returns: number[] = [];
    for (let i = 1; i < closes.length; i++) {
      if (closes[i - 1] > 0) returns.push(closes[i] / closes[i - 1] - 1);
    }
    if (returns.length > 1) {
      const mean = returns.reduce((a, b) => a + b, 0) / returns.length;
      const variance = returns.reduce((a, r) => a + (r - mean) ** 2, 0) / (returns.length - 1);
      volatilityPercent = round(Math.sqrt(variance) * Math.sqrt(252) * 100, 2);
    }
  }

  const distanceFrom50DmaPct =
    price !== null && sma50 !== null && sma50 > 0 ? round(((price - sma50) / sma50) * 100, 2) : null;
  const distanceFrom200DmaPct =
    price !== null && sma200 !== null && sma200 > 0 ? round(((price - sma200) / sma200) * 100, 2) : null;

  const priceVs50Dma =
    distanceFrom50DmaPct === null
      ? "50-DMA unavailable"
      : distanceFrom50DmaPct >= 0
      ? `Price is ${Math.abs(distanceFrom50DmaPct).toFixed(2)}% above the 50-DMA`
      : `Price is ${Math.abs(distanceFrom50DmaPct).toFixed(2)}% below the 50-DMA`;
  const priceVs200Dma =
    distanceFrom200DmaPct === null
      ? "200-DMA unavailable"
      : distanceFrom200DmaPct >= 0
      ? `Price is ${Math.abs(distanceFrom200DmaPct).toFixed(2)}% above the 200-DMA`
      : `Price is ${Math.abs(distanceFrom200DmaPct).toFixed(2)}% below the 200-DMA`;

  return {
    rsi14,
    rsiSignal,
    sma50,
    sma200,
    fiftyDayAverage: sma50,
    twoHundredDayAverage: sma200,
    distanceFrom50DmaPct,
    distanceFrom200DmaPct,
    trend,
    support,
    resistance,
    volatilityPercent,
    priceVs50Dma,
    priceVs200Dma,
  };
}

function emptyFundamentals(): MarketFundamentals {
  return {
    marketCap: null,
    peRatio: null,
    forwardPE: null,
    eps: null,
    forwardEps: null,
    fiftyTwoWeekHigh: null,
    fiftyTwoWeekLow: null,
    debtToEquity: null,
    revenueGrowth: null,
    earningsGrowth: null,
    profitMargins: null,
    returnOnEquity: null,
    dividendYield: null,
    beta: null,
    bookValue: null,
    priceToBook: null,
    pegRatio: null,
    totalRevenue: null,
    ebitda: null,
    totalDebt: null,
    totalCash: null,
    freeCashflow: null,
    targetMeanPrice: null,
    targetHighPrice: null,
    targetLowPrice: null,
    recommendationKey: null,
    numberOfAnalystOpinions: null,
    sector: null,
    industry: null,
  };
}

export async function fetchMarketQuote(inputSymbol: string): Promise<MarketQuote> {
  const symbol = await resolveMarketSymbol(inputSymbol);
  let chartResult: { meta: any; bars: MarketBar[] } | null = null;
  let summary: any | null = null;

  const [chartSettled, summarySettled] = await Promise.allSettled([
    fetchYahooChart(symbol, "1y", "1d"),
    fetchQuoteSummary(symbol),
  ]);
  if (chartSettled.status === "fulfilled") chartResult = chartSettled.value;
  if (summarySettled.status === "fulfilled") summary = summarySettled.value;

  if (!chartResult && !summary) {
    const err: any =
      chartSettled.status === "rejected"
        ? chartSettled.reason
        : summarySettled.status === "rejected"
        ? summarySettled.reason
        : new Error("No market data returned.");
    throw err;
  }

  const meta = chartResult?.meta || {};
  const bars = chartResult?.bars || [];
  const priceModule = summary?.price || {};
  const detail = summary?.summaryDetail || {};
  const keyStats = summary?.defaultKeyStatistics || {};
  const fin = summary?.financialData || {};
  const profile = summary?.assetProfile || {};

  const lastClose = bars.length > 0 ? bars[bars.length - 1].close : null;
  const price =
    toNum(priceModule.regularMarketPrice) ??
    toNum(meta.regularMarketPrice) ??
    toNum(detail.regularMarketPrice) ??
    toNum(fin.currentPrice) ??
    lastClose;

  if (price === null) {
    throw Object.assign(new Error(`No live price is available for ${symbol}.`), { httpStatus: 404 });
  }

  const previousClose =
    toNum(priceModule.regularMarketPreviousClose) ??
    toNum(detail.previousClose) ??
    toNum(meta.chartPreviousClose) ??
    (bars.length > 1 ? bars[bars.length - 2].close : null);

  const rawChange = toNum(priceModule.regularMarketChange);
  const rawChangePct = toNum(priceModule.regularMarketChangePercent);
  const change = rawChange ?? (previousClose !== null ? price - previousClose : 0);
  const changePercent =
    rawChangePct !== null
      ? round(rawChangePct * 100, 2) ?? 0
      : previousClose && previousClose > 0
      ? round(((price - previousClose) / previousClose) * 100, 2) ?? 0
      : 0;

  const technicals = computeTechnicals(bars);
  const rawDebtToEquity = toNum(fin.debtToEquity);
  const debtToEquity =
    rawDebtToEquity !== null ? round(rawDebtToEquity > 10 ? rawDebtToEquity / 100 : rawDebtToEquity / 100, 3) : null;

  const fundamentals: MarketFundamentals = {
    marketCap: toNum(detail.marketCap) ?? toNum(priceModule.marketCap),
    peRatio: round(toNum(detail.trailingPE) ?? toNum(keyStats.trailingPE), 2),
    forwardPE: round(toNum(detail.forwardPE) ?? toNum(keyStats.forwardPE), 2),
    eps: round(toNum(keyStats.trailingEps), 2),
    forwardEps: round(toNum(keyStats.forwardEps), 2),
    fiftyTwoWeekHigh: round(toNum(detail.fiftyTwoWeekHigh) ?? toNum(meta.fiftyTwoWeekHigh), 2),
    fiftyTwoWeekLow: round(toNum(detail.fiftyTwoWeekLow) ?? toNum(meta.fiftyTwoWeekLow), 2),
    debtToEquity,
    revenueGrowth: pctFromDecimal(toNum(fin.revenueGrowth), 2),
    earningsGrowth: pctFromDecimal(toNum(fin.earningsGrowth), 2),
    profitMargins: pctFromDecimal(toNum(fin.profitMargins) ?? toNum(keyStats.profitMargins), 2),
    returnOnEquity: pctFromDecimal(toNum(fin.returnOnEquity), 2),
    dividendYield: pctFromDecimal(toNum(detail.dividendYield) ?? toNum(detail.trailingAnnualDividendYield), 2),
    beta: round(toNum(detail.beta) ?? toNum(keyStats.beta), 2),
    bookValue: round(toNum(keyStats.bookValue), 2),
    priceToBook: round(toNum(keyStats.priceToBook), 2),
    pegRatio: round(toNum(keyStats.pegRatio), 2),
    totalRevenue: toNum(fin.totalRevenue),
    ebitda: toNum(fin.ebitda),
    totalDebt: toNum(fin.totalDebt),
    totalCash: toNum(fin.totalCash),
    freeCashflow: toNum(fin.freeCashflow),
    targetMeanPrice: round(toNum(fin.targetMeanPrice), 2),
    targetHighPrice: round(toNum(fin.targetHighPrice), 2),
    targetLowPrice: round(toNum(fin.targetLowPrice), 2),
    recommendationKey: fin.recommendationKey ? String(fin.recommendationKey) : null,
    numberOfAnalystOpinions: toNum(fin.numberOfAnalystOpinions),
    sector: profile.sector ? String(profile.sector) : null,
    industry: profile.industry ? String(profile.industry) : null,
  };

  const quoteType = String(priceModule.quoteType || meta.instrumentType || "EQUITY").toUpperCase();
  const exchange = String(priceModule.exchangeName || meta.fullExchangeName || meta.exchangeName || "");
  const currency = String(priceModule.currency || meta.currency || "USD");
  const currencySymbol =
    String(priceModule.currencySymbol || "") || (currency === "INR" ? "₹" : currency === "USD" ? "$" : currency);
  const name = String(priceModule.longName || meta.longName || priceModule.shortName || meta.shortName || symbol);
  const isIndian =
    symbol.endsWith(".NS") ||
    symbol.endsWith(".BO") ||
    symbol === "^NSEI" ||
    symbol === "^BSESN" ||
    symbol === "^NSEBANK" ||
    currency === "INR";

  const fundamentalsAvailable = Boolean(
    quoteType !== "INDEX" &&
      (fundamentals.marketCap !== null || fundamentals.peRatio !== null || fundamentals.eps !== null)
  );

  const asOfSec = toNum(priceModule.regularMarketTime) ?? toNum(meta.regularMarketTime);
  const note =
    quoteType === "INDEX" || !fundamentalsAvailable
      ? "Fundamental metrics are limited or unavailable for indices and some instruments. Price and technical data still apply."
      : null;

  return {
    symbol: String(priceModule.symbol || meta.symbol || symbol),
    name,
    exchange,
    currency,
    currencySymbol,
    quoteType,
    marketState: String(priceModule.marketState || "UNKNOWN"),
    price: round(price, 2) ?? price,
    change: round(change, 2) ?? change,
    changePercent,
    previousClose: round(previousClose, 2),
    open: round(toNum(priceModule.regularMarketOpen) ?? toNum(detail.open), 2),
    dayHigh: round(toNum(priceModule.regularMarketDayHigh) ?? toNum(detail.dayHigh) ?? toNum(meta.regularMarketDayHigh), 2),
    dayLow: round(toNum(priceModule.regularMarketDayLow) ?? toNum(detail.dayLow) ?? toNum(meta.regularMarketDayLow), 2),
    volume: toNum(priceModule.regularMarketVolume) ?? toNum(detail.volume) ?? toNum(meta.regularMarketVolume),
    avgVolume: toNum(detail.averageVolume) ?? toNum(priceModule.averageDailyVolume3Month),
    marketCap: fundamentals.marketCap,
    fiftyTwoWeekHigh: fundamentals.fiftyTwoWeekHigh,
    fiftyTwoWeekLow: fundamentals.fiftyTwoWeekLow,
    fiftyDayAverage: round(toNum(detail.fiftyDayAverage) ?? technicals.sma50, 2),
    twoHundredDayAverage: round(toNum(detail.twoHundredDayAverage) ?? technicals.sma200, 2),
    trailingPE: fundamentals.peRatio,
    eps: fundamentals.eps,
    debtToEquity: fundamentals.debtToEquity,
    revenueGrowth: fundamentals.revenueGrowth,
    earningsGrowth: fundamentals.earningsGrowth,
    dividendYield: fundamentals.dividendYield,
    beta: fundamentals.beta,
    fundamentals,
    technicals,
    fundamentalsAvailable,
    asOf: asOfSec ? new Date(asOfSec * 1000).toISOString() : new Date().toISOString(),
    source: "Yahoo Finance public market data",
    delayed: true,
    isIndian,
    note,
  };
}

export async function fetchMarketHistory(inputSymbol: string, range = "1y", interval = "1d"): Promise<{
  symbol: string;
  range: string;
  interval: string;
  meta: any;
  bars: MarketBar[];
}> {
  const symbol = await resolveMarketSymbol(inputSymbol);
  const safeRange = RANGE_ALLOWLIST.has(range) ? range : "1y";
  const safeInterval = INTERVAL_ALLOWLIST.has(interval) ? interval : "1d";
  let result: { meta: any; bars: MarketBar[] };
  try {
    result = await fetchYahooChart(symbol, safeRange, safeInterval);
  } catch (err) {
    // Small-cap NSE/BSE symbols may only resolve after a search fallback.
    if (!symbol.includes(".")) {
      try {
        result = await fetchYahooChart(`${symbol}.NS`, safeRange, safeInterval);
      } catch {
        result = await fetchYahooChart(`${symbol}.BO`, safeRange, safeInterval);
      }
    } else {
      throw err;
    }
  }
  return {
    symbol: String(result.meta?.symbol || symbol),
    range: safeRange,
    interval: safeInterval,
    meta: {
      currency: result.meta?.currency || null,
      exchangeName: result.meta?.fullExchangeName || result.meta?.exchangeName || null,
      longName: result.meta?.longName || result.meta?.shortName || symbol,
      regularMarketPrice: toNum(result.meta?.regularMarketPrice),
      fiftyTwoWeekHigh: toNum(result.meta?.fiftyTwoWeekHigh),
      fiftyTwoWeekLow: toNum(result.meta?.fiftyTwoWeekLow),
      regularMarketTime: toNum(result.meta?.regularMarketTime),
    },
    bars: result.bars,
  };
}

export function isMalayalamText(text: string): boolean {
  return /[\u0D00-\u0D7F]/.test(text || "");
}

export function resolveLanguage(language: string | undefined, text = ""): "en" | "ml" {
  const lang = String(language || "").toLowerCase();
  if (lang.startsWith("ml") || lang.includes("malayalam")) return "ml";
  if (lang.startsWith("en") || lang.includes("english")) return "en";
  if (isMalayalamText(text)) return "ml";
  return "en";
}

function fmt(value: number | null | undefined, suffix = "", digits = 2): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return "N/A";
  return `${value.toLocaleString("en-IN", { maximumFractionDigits: digits, minimumFractionDigits: digits })}${suffix}`;
}

function fmtCompactMoney(value: number | null, symbol: string): string {
  if (value === null) return "N/A";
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

export function buildLocalMarketAnalysis(quote: MarketQuote, language: "en" | "ml"): string {
  const c = quote.currencySymbol || (quote.currency === "INR" ? "₹" : "$");
  const f = quote.fundamentals;
  const t = quote.technicals;
  const priceText = `${c}${fmt(quote.price)}`;
  const changeText = `${quote.changePercent >= 0 ? "+" : ""}${fmt(quote.changePercent, "%")}`;
  const valuationRead =
    f.peRatio === null
      ? "P/E is not available, so compare valuation with peers before drawing conclusions."
      : f.peRatio > 40
      ? "The P/E is high, so the market expects strong future growth. Any slowdown can hit the price."
      : f.peRatio > 20
      ? "The P/E is moderate. Check whether earnings growth supports it."
      : "The P/E is relatively low. Check whether the low price reflects a real business problem.";
  const debtRead =
    f.debtToEquity === null
      ? "Debt data is not available for this instrument."
      : f.debtToEquity > 1.5
      ? "Debt is high compared with equity. Rising interest rates can pressure profits."
      : f.debtToEquity > 0.6
      ? "Debt is moderate. Track interest coverage and cash flow."
      : "Debt is low compared with equity.";
  const growthRead =
    f.revenueGrowth === null && f.earningsGrowth === null
      ? "Revenue and profit growth data are limited for this instrument."
      : `Revenue growth is ${fmt(f.revenueGrowth, "%")} and profit growth is ${fmt(f.earningsGrowth, "%")}. Compare these with the company's own history and peers.`;
  const volatilityRead =
    t.volatilityPercent === null
      ? "Volatility could not be calculated from the available history."
      : t.volatilityPercent > 45
      ? `Annualized volatility is high at ${fmt(t.volatilityPercent, "%")}. Position sizes should be small in a practice plan.`
      : t.volatilityPercent > 25
      ? `Annualized volatility is moderate at ${fmt(t.volatilityPercent, "%")}. Expect normal price swings.`
      : `Annualized volatility is relatively low at ${fmt(t.volatilityPercent, "%")}.`;

  if (language === "ml") {
    return [
      `## 1. കമ്പനിയുടെ അടിസ്ഥാന ശക്തിയും സാമ്പത്തിക ആരോഗ്യവും`,
      `**${quote.name} (${quote.symbol})** ഇപ്പോൾ ${priceText} ആണ് (${changeText}). മാർക്കറ്റ് ക്യാപ്പ് ${fmtCompactMoney(f.marketCap, c)}, P/E ${fmt(f.peRatio)}, EPS ${fmt(f.eps)}, ഡെറ്റ്-ടു-ഇക്വിറ്റി ${fmt(f.debtToEquity)}x, ROE ${fmt(f.returnOnEquity, "%")}, ഡിവിഡന്റ് യീൽഡ് ${fmt(f.dividendYield, "%")}.`,
      `${valuationRead}`,
      `${growthRead} ${debtRead}`,
      ``,
      `## 2. ടെക്നിക്കൽ ട്രെൻഡ് സൂചനകൾ (RSI, 50-DMA & 200-DMA പിന്തുണ/പ്രതിരോധം)`,
      `RSI (14) ${fmt(t.rsi14)} — ${t.rsiSignal}. ട്രെൻഡ്: **${t.trend}**. 50-DMA ${c}${fmt(t.sma50)} (${t.priceVs50Dma}). 200-DMA ${c}${fmt(t.sma200)} (${t.priceVs200Dma}).`,
      `സമീപകാല പിന്തുണ ഏകദേശം ${c}${fmt(t.support)}, പ്രതിരോധം ഏകദേശം ${c}${fmt(t.resistance)}. വില 50-DMA-യ്ക്ക് മുകളിലാണെങ്കിൽ അത് ഹ്രസ്വകാല പിന്തുണയായി കാണാം; 200-DMA ദീർഘകാല ട്രെൻഡ് പരിശോധിക്കാൻ സഹായിക്കും.`,
      ``,
      `## 3. വളർച്ചയ്ക്കുള്ള സാധ്യമായ കാരണങ്ങൾ`,
      `വരുമാന വളർച്ച ${fmt(f.revenueGrowth, "%")}, ലാഭ വളർച്ച ${fmt(f.earningsGrowth, "%")}. മേഖല: ${f.sector || "ലഭ്യമല്ല"}; വ്യവസായം: ${f.industry || "ലഭ്യമല്ല"}. ആവശ്യകത വർധന, പുതിയ ഉൽപ്പന്നങ്ങൾ, മാർജിൻ മെച്ചപ്പെടൽ, അനുകൂല നയങ്ങൾ എന്നിവ വളർച്ചയെ സഹായിക്കാം. ആനലിസ്റ്റ് ശരാശരി ലക്ഷ്യവില ${c}${fmt(f.targetMeanPrice)} (${f.numberOfAnalystOpinions ?? 0} അഭിപ്രായങ്ങൾ) എന്നത് സൂചന മാത്രമാണ്.`,
      ``,
      `## 4. പ്രധാന അപകടസാധ്യതകളും വോളാറ്റിലിറ്റി മുന്നറിയിപ്പുകളും`,
      `${volatilityRead} ബീറ്റ ${fmt(f.beta)}. 52 ആഴ്ച പരിധി ${c}${fmt(f.fiftyTwoWeekHigh)} / ${c}${fmt(f.fiftyTwoWeekLow)}. ഉയർന്ന വാല്യുവേഷൻ, കടബാധ്യത, പലിശ നിരക്ക്, രൂപ/ഡോളർ നീക്കങ്ങൾ, മേഖലാ മാന്ദ്യം, ഓയിൽ/ചരക്ക് വില വ്യതിയാനം തുടങ്ങിയവ വിലയെ ബാധിക്കാം.`,
      ``,
      `> വിദ്യാഭ്യാസ ആവശ്യത്തിന് മാത്രമുള്ള വിവരങ്ങളാണിത്. ഇത് വ്യക്തിപരമായ നിക്ഷേപ ഉപദേശമല്ല. യഥാർത്ഥ പണം ഉപയോഗിക്കുന്നതിന് മുമ്പ് സ്വതന്ത്രമായി പരിശോധിക്കുക.`,
    ].join("\n");
  }

  return [
    `## 1. Company Fundamentals & Financial Health`,
    `**${quote.name} (${quote.symbol})** is at ${priceText} (${changeText}). Market cap is ${fmtCompactMoney(f.marketCap, c)}, P/E is ${fmt(f.peRatio)}, EPS is ${fmt(f.eps)}, debt-to-equity is ${fmt(f.debtToEquity)}x, ROE is ${fmt(f.returnOnEquity, "%")}, and dividend yield is ${fmt(f.dividendYield, "%")}.`,
    `${valuationRead}`,
    `${growthRead} ${debtRead}`,
    ``,
    `## 2. Technical Trend Indicators (RSI, 50-DMA & 200-DMA Support/Resistance)`,
    `RSI (14) is ${fmt(t.rsi14)} — ${t.rsiSignal}. Trend: **${t.trend}**. The 50-DMA is ${c}${fmt(t.sma50)} (${t.priceVs50Dma}). The 200-DMA is ${c}${fmt(t.sma200)} (${t.priceVs200Dma}).`,
    `Recent support is near ${c}${fmt(t.support)} and recent resistance is near ${c}${fmt(t.resistance)}. The 50-DMA often acts as short-term support or resistance, while the 200-DMA helps judge the long-term trend.`,
    ``,
    `## 3. Potential Growth Catalysts`,
    `Revenue growth is ${fmt(f.revenueGrowth, "%")} and profit growth is ${fmt(f.earningsGrowth, "%")}. Sector: ${f.sector || "N/A"}; industry: ${f.industry || "N/A"}. Demand recovery, new products or capacity, margin expansion, and supportive policy can help growth. Analyst mean target is ${c}${fmt(f.targetMeanPrice)} (${f.numberOfAnalystOpinions ?? 0} opinions) — treat it as a clue, not a promise.`,
    ``,
    `## 4. Key Downside Risks & Volatility Warnings`,
    `${volatilityRead} Beta is ${fmt(f.beta)}. The 52-week range is ${c}${fmt(f.fiftyTwoWeekHigh)} / ${c}${fmt(f.fiftyTwoWeekLow)}. Watch valuation risk, high debt, interest rates, currency moves, sector slowdowns, and commodity price swings.`,
    ``,
    `> Educational information only. This is not personalized investment advice. Verify data independently before making any real-money decision.`,
  ].join("\n");
}

export function buildLocalAskFallback(
  question: string,
  language: "en" | "ml",
  quote: MarketQuote | null
): string {
  const c = quote?.currencySymbol || "₹";
  const q = question.trim();
  if (language === "ml") {
    const ctx = quote
      ? `നിലവിലെ സൂചന: **${quote.name} (${quote.symbol})** വില ${c}${fmt(quote.price)} (${quote.changePercent >= 0 ? "+" : ""}${fmt(quote.changePercent, "%")}), RSI ${fmt(quote.technicals.rsi14)}, ട്രെൻഡ് ${quote.technicals.trend}, 50-DMA ${c}${fmt(quote.technicals.sma50)}, 200-DMA ${c}${fmt(quote.technicals.sma200)}.\n\n`
      : "";
    return [
      ctx + `ചോദ്യം: “${q}”`,
      ``,
      `AI മോഡൽ ഇപ്പോൾ ലഭ്യമല്ലാത്തതിനാൽ കണക്കുകൾ അടിസ്ഥാനമാക്കിയുള്ള പൊതുവായ വിദ്യാഭ്യാസ മാർഗ്ഗനിർദ്ദേശം മാത്രമാണ് നൽകുന്നത്:`,
      `- **അടിസ്ഥാനകാര്യങ്ങൾ:** വരുമാന വളർച്ച, ലാഭം, കടബാധ്യത, P/E എന്നിവ സ്ഥിരമായി പരിശോധിക്കുക.`,
      `- **ട്രെൻഡ്:** വില 50-DMA, 200-DMA എന്നിവയുമായി എങ്ങനെ പെരുമാറുന്നു എന്ന് നോക്കുക. RSI 70-ന് മുകളിൽ ഓവർബോട്ട്, 30-ന് താഴെ ഓവർസോൾഡ് സൂചനയാണ്.`,
      `- **അപകടസാധ്യത:** ഒരു ട്രേഡിൽ അപകടസാധ്യതയുടെ ചെറിയ ഭാഗം മാത്രം ഉപയോഗിക്കുക; വോളാറ്റിലിറ്റി കൂടുതലാണെങ്കിൽ സ്ഥാന വലുപ്പം കുറയ്ക്കുക.`,
      `- **പേപ്പർ ട്രേഡിംഗ്:** ഈ സ്റ്റുഡിയോയിലെ വെർച്വൽ വാലറ്റ് ഉപയോഗിച്ച് യഥാർത്ഥ പണം ഇല്ലാതെ പരിശീലിക്കുക.`,
      ``,
      `> വിദ്യാഭ്യാസ ആവശ്യത്തിന് മാത്രം. നിക്ഷേപ ഉപദേശമല്ല.`,
    ].join("\n");
  }
  const ctx = quote
    ? `Current snapshot: **${quote.name} (${quote.symbol})** at ${c}${fmt(quote.price)} (${quote.changePercent >= 0 ? "+" : ""}${fmt(quote.changePercent, "%")}), RSI ${fmt(quote.technicals.rsi14)}, trend ${quote.technicals.trend}, 50-DMA ${c}${fmt(quote.technicals.sma50)}, 200-DMA ${c}${fmt(quote.technicals.sma200)}.\n\n`
    : "";
  return [
    ctx + `Question: “${q}”`,
    ``,
    `The AI model is not available right now, so here is a general educational checklist based on market basics:`,
    `- **Fundamentals:** Check revenue growth, profit growth, debt-to-equity, ROE, and P/E against peers.`,
    `- **Technicals:** Compare price with the 50-DMA and 200-DMA. RSI above 70 suggests overbought conditions; RSI below 30 suggests oversold conditions. These are clues, not certain signals.`,
    `- **Risk:** Decide your maximum loss before entering a trade and size the position from that limit. High volatility needs a smaller position.`,
    `- **Practice:** Test the idea in the virtual paper-trading wallet before risking real money.`,
    ``,
    `> Educational only. This is not personalized investment advice.`,
  ].join("\n");
}
