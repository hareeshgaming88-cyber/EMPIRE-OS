// File: server/market_routes.ts
/**
 * Express handlers for the Trading Studio market data and AI tutor.
 * Read-only market data and virtual practice only — no broker APIs, deposits, or order execution.
 */

import type { Request, Response } from "express";
import { aiProviderManager } from "../core/ai_provider_manager";
import {
  buildLocalAskFallback,
  buildLocalMarketAnalysis,
  fetchMarketHistory,
  fetchMarketQuote,
  resolveLanguage,
  resolveMarketSymbol,
  searchYahooSymbols,
  type MarketQuote,
} from "../core/market/market_data";

function mapError(res: Response, err: any, fallbackMessage: string): void {
  const message = String(err?.message || fallbackMessage);
  const status = Number(err?.httpStatus) || (err?.name === "AbortError" ? 504 : 502);
  const mappedStatus = status >= 400 && status < 600 ? status : 502;
  res.status(mappedStatus).json({
    success: false,
    error:
      mappedStatus === 404
        ? message
        : /timed out|aborted/i.test(message)
        ? "Yahoo Finance took too long to respond. Please try again."
        : `Market data request failed: ${message}`,
  });
}

function firstQueryValue(value: unknown): string {
  if (Array.isArray(value)) return String(value[0] || "");
  return typeof value === "string" ? value : "";
}

export async function handleMarketQuote(req: Request, res: Response): Promise<void> {
  const rawSymbol = firstQueryValue(req.query.symbol) || firstQueryValue(req.query.q) || firstQueryValue(req.query.query);
  if (!rawSymbol.trim()) {
    res.status(400).json({ success: false, error: "Use ?symbol=RELIANCE.NS or ?symbol=TCS.NS." });
    return;
  }
  if (rawSymbol.length > 80) {
    res.status(400).json({ success: false, error: "Symbol or company name is too long." });
    return;
  }
  try {
    const quote = await fetchMarketQuote(rawSymbol);
    // Return both a nested `quote` object and top-level fields for client compatibility.
    res.json({ success: true, ...quote, quote, readOnly: true, paperTradingOnly: true });
  } catch (err) {
    mapError(res, err, "Could not fetch quote.");
  }
}

export async function handleMarketHistory(req: Request, res: Response): Promise<void> {
  const rawSymbol = firstQueryValue(req.query.symbol) || firstQueryValue(req.query.q);
  if (!rawSymbol.trim()) {
    res.status(400).json({ success: false, error: "Use ?symbol=RELIANCE.NS&range=1y&interval=1d." });
    return;
  }
  const range = firstQueryValue(req.query.range) || "1y";
  const interval = firstQueryValue(req.query.interval) || "1d";
  try {
    const history = await fetchMarketHistory(rawSymbol, range, interval);
    res.json({
      success: true,
      ...history,
      source: "Yahoo Finance public market data",
      readOnly: true,
      paperTradingOnly: true,
    });
  } catch (err) {
    mapError(res, err, "Could not fetch price history.");
  }
}

export async function handleMarketSearch(req: Request, res: Response): Promise<void> {
  const q = firstQueryValue(req.query.q) || firstQueryValue(req.query.query);
  if (!q.trim() || q.trim().length < 1) {
    res.status(400).json({ success: false, error: "Use ?q=Reliance or ?q=TCS." });
    return;
  }
  try {
    const results = await searchYahooSymbols(q.trim().slice(0, 80));
    res.json({ success: true, query: q.trim(), results, source: "Yahoo Finance public market data" });
  } catch (err) {
    mapError(res, err, "Could not search symbols.");
  }
}

function snapshotForPrompt(quote: MarketQuote) {
  const m = quote.fundamentals;
  return {
    symbol: quote.symbol,
    name: quote.name,
    exchange: quote.exchange,
    currency: quote.currency,
    quoteType: quote.quoteType,
    marketState: quote.marketState,
    price: quote.price,
    change: quote.change,
    changePercent: quote.changePercent,
    dayHigh: quote.dayHigh,
    dayLow: quote.dayLow,
    previousClose: quote.previousClose,
    fiftyTwoWeekHigh: quote.fiftyTwoWeekHigh,
    fiftyTwoWeekLow: quote.fiftyTwoWeekLow,
    fiftyDayAverage: quote.fiftyDayAverage,
    twoHundredDayAverage: quote.twoHundredDayAverage,
    volume: quote.volume,
    asOf: quote.asOf,
    delayedData: true,
    fundamentals: {
      marketCap: m.marketCap,
      peRatio: m.peRatio,
      forwardPE: m.forwardPE,
      eps: m.eps,
      debtToEquityRatio: m.debtToEquity,
      revenueGrowthPercent: m.revenueGrowth,
      earningsGrowthPercent: m.earningsGrowth,
      profitMarginsPercent: m.profitMargins,
      returnOnEquityPercent: m.returnOnEquity,
      dividendYieldPercent: m.dividendYield,
      beta: m.beta,
      bookValue: m.bookValue,
      priceToBook: m.priceToBook,
      targetMeanPrice: m.targetMeanPrice,
      targetHighPrice: m.targetHighPrice,
      targetLowPrice: m.targetLowPrice,
      recommendationKey: m.recommendationKey,
      numberOfAnalystOpinions: m.numberOfAnalystOpinions,
      sector: m.sector,
      industry: m.industry,
      available: quote.fundamentalsAvailable,
    },
    technicals: {
      rsi14: quote.technicals.rsi14,
      rsiSignal: quote.technicals.rsiSignal,
      sma50: quote.technicals.sma50,
      sma200: quote.technicals.sma200,
      trend: quote.technicals.trend,
      supportNear20DayLow: quote.technicals.support,
      resistanceNear20DayHigh: quote.technicals.resistance,
      annualizedVolatilityPercent: quote.technicals.volatilityPercent,
      priceVs50Dma: quote.technicals.priceVs50Dma,
      priceVs200Dma: quote.technicals.priceVs200Dma,
    },
  };
}

const TUTOR_SYSTEM_PROMPT = [
  "You are a beginner-friendly AI market research tutor inside Empire OS Trading Studio.",
  "This is an educational, read-only, paper-trading product. Never give personalized buy/sell advice, target prices as promises, or guaranteed returns.",
  "Use ONLY the supplied live market snapshot for numbers. If a metric is missing or null, clearly say it is not available. Never invent numbers.",
  "Explain simple terms in plain language (for example, say what P/E, RSI, 50-DMA, and 200-DMA mean).",
  "Structure the reply in Markdown with exactly these four numbered sections:",
  "1. Company Fundamentals & Financial Health",
  "2. Technical Trend Indicators (RSI, 50-DMA & 200-DMA Support/Resistance)",
  "3. Potential Growth Catalysts",
  "4. Key Downside Risks & Volatility Warnings",
  "End with a one-line educational disclaimer that this is not financial advice.",
].join(" ");

export async function handleMarketAnalyze(req: Request, res: Response): Promise<void> {
  const rawSymbol = typeof req.body?.symbol === "string" ? req.body.symbol.trim() : "";
  const question = typeof req.body?.query === "string" ? req.body.query.trim().slice(0, 1500) : "";
  const rawLanguage = typeof req.body?.language === "string" ? req.body.language : "auto";
  if (!rawSymbol && !question) {
    res.status(400).json({ success: false, error: "Provide a stock symbol or a market question." });
    return;
  }
  const target = rawSymbol || question;
  const language = resolveLanguage(rawLanguage, question || rawSymbol);

  let quote: MarketQuote;
  try {
    quote = await fetchMarketQuote(target);
  } catch (err) {
    mapError(res, err, "Could not fetch stock data for analysis.");
    return;
  }

  const languageName = language === "ml" ? "Malayalam (മലയാളം)" : "simple English";
  const snapshot = snapshotForPrompt(quote);
  const prompt = [
    `Create a beginner-friendly market research lesson for ${quote.name} (${quote.symbol}).`,
    `Reply language: ${languageName}.`,
    question ? `User's specific question: ${question}` : "The user wants a full structured beginner analysis.",
    "Live market snapshot from Yahoo Finance public data (may be delayed):",
    JSON.stringify(snapshot, null, 2),
    "Explain each metric in simple words. Mention that market data can be delayed and that this is a virtual practice tool, not real trading.",
  ].join("\n\n");

  const inferred = await aiProviderManager.executeInference({
    prompt,
    systemPrompt: TUTOR_SYSTEM_PROMPT,
    temperature: 0.3,
    maxTokens: 1900,
  });

  const aiUsable = inferred.available !== false && typeof inferred.text === "string" && inferred.text.trim().length > 0;
  const analysis = aiUsable ? inferred.text.trim() : buildLocalMarketAnalysis(quote, language);
  const usedLocalFallback = !aiUsable;

  res.json({
    success: true,
    symbol: quote.symbol,
    name: quote.name,
    language,
    analysis,
    provider: usedLocalFallback ? "local-tutor" : inferred.providerUsed,
    model: usedLocalFallback ? "local-rule-engine" : inferred.model,
    fallbackOccurred: usedLocalFallback ? true : Boolean(inferred.fallbackOccurred),
    usedLocalFallback,
    aiAvailable: aiUsable,
    note: usedLocalFallback
      ? "The selected AI provider is not configured or unavailable. Showing a rule-based educational summary built from the live data."
      : inferred.fallbackOccurred
      ? "The primary AI provider failed over to a backup provider."
      : null,
    quote,
    readOnly: true,
    paperTradingOnly: true,
    disclaimer: "Educational only. Not financial advice.",
  });
}

export async function handleMarketAsk(req: Request, res: Response): Promise<void> {
  const question = typeof req.body?.question === "string" ? req.body.question.trim() : "";
  const rawSymbol = typeof req.body?.symbol === "string" ? req.body.symbol.trim() : "";
  const rawLanguage = typeof req.body?.language === "string" ? req.body.language : "auto";
  if (!question || question.length < 2) {
    res.status(400).json({ success: false, error: "Please enter a market question." });
    return;
  }
  if (question.length > 1500) {
    res.status(400).json({ success: false, error: "Question is too long (max 1500 characters)." });
    return;
  }
  const language = resolveLanguage(rawLanguage, question);

  let quote: MarketQuote | null = null;
  if (rawSymbol) {
    try {
      quote = await fetchMarketQuote(rawSymbol);
    } catch {
      quote = null;
    }
  }

  const languageName = language === "ml" ? "Malayalam (മലയാളം)" : "simple English";
  const prompt = [
    `User question: ${question}`,
    quote
      ? `Use this live market snapshot from Yahoo Finance public data when relevant (may be delayed):\n${JSON.stringify(snapshotForPrompt(quote), null, 2)}`
      : "No stock snapshot is attached. Answer as a general market education tutor. Never invent live prices or breaking news.",
    `Reply in ${languageName}. Keep it beginner-friendly, concise, and structured with short bullets where useful.`,
    "Do not give personalized buy/sell advice or guaranteed returns.",
  ].join("\n\n");

  const inferred = await aiProviderManager.executeInference({
    prompt,
    systemPrompt:
      "You are a market education tutor for beginners. Use plain language, explain jargon, never invent live prices, and never give personalized buy/sell advice. Always treat market data as possibly delayed.",
    temperature: 0.3,
    maxTokens: 1200,
  });

  const aiUsable = inferred.available !== false && typeof inferred.text === "string" && inferred.text.trim().length > 0;
  const answer = aiUsable ? inferred.text.trim() : buildLocalAskFallback(question, language, quote);
  const usedLocalFallback = !aiUsable;

  res.json({
    success: true,
    answer,
    language,
    provider: usedLocalFallback ? "local-tutor" : inferred.providerUsed,
    model: usedLocalFallback ? "local-rule-engine" : inferred.model,
    fallbackOccurred: usedLocalFallback ? true : Boolean(inferred.fallbackOccurred),
    usedLocalFallback,
    aiAvailable: aiUsable,
    note: usedLocalFallback
      ? "The selected AI provider is not configured or unavailable. Showing general educational guidance."
      : null,
    symbol: quote?.symbol || rawSymbol || null,
    quote,
    readOnly: true,
    paperTradingOnly: true,
    disclaimer: "Educational only. Not financial advice.",
  });
}

export async function handleMarketResolve(req: Request, res: Response): Promise<void> {
  const raw = firstQueryValue(req.query.q) || firstQueryValue(req.query.symbol);
  if (!raw.trim()) {
    res.status(400).json({ success: false, error: "Use ?q=Reliance or ?q=TCS." });
    return;
  }
  try {
    const symbol = await resolveMarketSymbol(raw);
    res.json({ success: true, symbol });
  } catch (err) {
    mapError(res, err, "Could not resolve symbol.");
  }
}
