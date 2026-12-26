import React, { useMemo, useRef, useState } from "react";
import type { MarketBar } from "./TradingStudioShared";
import { formatCompactMoney, formatDate, formatPrice, formatVolume } from "./TradingStudioShared";

interface PriceChartProps {
  bars: MarketBar[];
  currencySymbol: string;
  chartType: "candles" | "line";
  support?: number | null;
  resistance?: number | null;
  loading?: boolean;
}

const WIDTH = 960;
const HEIGHT = 440;
const LEFT = 18;
const RIGHT = 884;
const TOP = 18;
const BOTTOM = 342;
const VOL_TOP = 356;
const VOL_BOTTOM = 404;

function movingAverage(bars: MarketBar[], period: number): (number | null)[] {
  const result: (number | null)[] = [];
  let sum = 0;
  for (let i = 0; i < bars.length; i++) {
    sum += bars[i].close;
    if (i >= period) sum -= bars[i - period].close;
    result.push(i >= period - 1 ? sum / period : null);
  }
  return result;
}

export const PriceChart: React.FC<PriceChartProps> = ({
  bars,
  currencySymbol,
  chartType,
  support,
  resistance,
  loading,
}) => {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [hoverIndex, setHoverIndex] = useState<number | null>(null);

  const model = useMemo(() => {
    if (bars.length === 0) return null;
    let min = Infinity;
    let max = -Infinity;
    for (const b of bars) {
      if (b.low < min) min = b.low;
      if (b.high > max) max = b.high;
    }
    if (support !== null && support !== undefined && Number.isFinite(support)) {
      if (support >= min * 0.85 && support <= max * 1.15) {
        min = Math.min(min, support);
        max = Math.max(max, support);
      }
    }
    if (resistance !== null && resistance !== undefined && Number.isFinite(resistance)) {
      if (resistance >= min * 0.85 && resistance <= max * 1.15) {
        min = Math.min(min, resistance);
        max = Math.max(max, resistance);
      }
    }
    if (!Number.isFinite(min) || !Number.isFinite(max) || min === max) {
      min = (min || 1) * 0.98;
      max = (max || 1) * 1.02;
    }
    const pad = (max - min) * 0.06;
    min -= pad;
    max += pad;
    const maxVolume = Math.max(1, ...bars.map((b) => b.volume || 0));
    const step = bars.length > 1 ? (RIGHT - LEFT) / (bars.length - 1) : 0;
    const bodyWidth = Math.min(13, Math.max(2, step * 0.62));
    const xFor = (i: number) => (bars.length > 1 ? LEFT + i * step : (LEFT + RIGHT) / 2);
    const yFor = (price: number) => BOTTOM - ((price - min) / (max - min)) * (BOTTOM - TOP);
    const volY = (volume: number) => VOL_BOTTOM - (volume / maxVolume) * (VOL_BOTTOM - VOL_TOP);
    const sma50 = movingAverage(bars, 50);
    const sma200 = movingAverage(bars, 200);
    const gridPrices = Array.from({ length: 5 }, (_, i) => min + ((max - min) * i) / 4);
    const dateTickCount = Math.min(5, bars.length);
    const dateTicks: number[] = [];
    for (let i = 0; i < dateTickCount; i++) {
      dateTicks.push(Math.round((i * (bars.length - 1)) / Math.max(1, dateTickCount - 1)));
    }
    return { min, max, step, bodyWidth, xFor, yFor, volY, sma50, sma200, gridPrices, dateTicks };
  }, [bars, support, resistance]);

  const hoverBar = hoverIndex !== null && hoverIndex >= 0 && hoverIndex < bars.length ? bars[hoverIndex] : null;
  const firstBar = bars[0];
  const lastBar = bars[bars.length - 1];
  const prevBar = bars.length > 1 ? bars[bars.length - 2] : null;
  const hoverChangePct =
    hoverBar && hoverIndex !== null && hoverIndex > 0
      ? ((hoverBar.close - bars[hoverIndex - 1].close) / bars[hoverIndex - 1].close) * 100
      : hoverBar
      ? ((hoverBar.close - hoverBar.open) / hoverBar.open) * 100
      : 0;

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!model || bars.length === 0 || !svgRef.current) return;
    const rect = svgRef.current.getBoundingClientRect();
    if (rect.width <= 0) return;
    const svgX = ((e.clientX - rect.left) / rect.width) * WIDTH;
    let idx = 0;
    if (bars.length > 1) {
      idx = Math.round((svgX - LEFT) / model.step);
    }
    idx = Math.max(0, Math.min(bars.length - 1, idx));
    setHoverIndex(idx);
  };

  const linePoints = useMemo(() => {
    if (!model) return "";
    return bars.map((b, i) => `${model.xFor(i).toFixed(2)},${model.yFor(b.close).toFixed(2)}`).join(" ");
  }, [bars, model]);

  const smaPath = (series: (number | null)[]) => {
    if (!model) return "";
    let path = "";
    let started = false;
    series.forEach((value, i) => {
      if (value === null) {
        started = false;
        return;
      }
      const x = model.xFor(i);
      const y = model.yFor(value);
      path += `${started ? "L" : "M"}${x.toFixed(2)} ${y.toFixed(2)} `;
      started = true;
    });
    return path.trim();
  };

  return (
    <div className="relative rounded-xl border border-slate-800 bg-slate-950/80 overflow-hidden">
      {loading && (
        <div className="absolute inset-0 z-20 flex items-center justify-center bg-slate-950/55">
          <span className="text-xs text-sky-300 font-mono">Loading price history…</span>
        </div>
      )}
      {!model ? (
        <div className="h-72 flex items-center justify-center text-sm text-slate-500">
          No chart data loaded yet.
        </div>
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-3 px-4 pt-3 text-[11px] text-slate-400 font-mono">
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-amber-400 inline-block" /> 50-DMA
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-violet-400 inline-block" /> 200-DMA
            </span>
            {support !== null && support !== undefined && (
              <span className="flex items-center gap-1.5">
                <span className="w-2.5 h-0.5 bg-emerald-400 inline-block" /> Support {formatPrice(support, currencySymbol)}
              </span>
            )}
            {resistance !== null && resistance !== undefined && (
              <span className="flex items-center gap-1.5">
                <span className="w-2.5 h-0.5 bg-rose-400 inline-block" /> Resistance{" "}
                {formatPrice(resistance, currencySymbol)}
              </span>
            )}
            {firstBar && lastBar && (
              <span className="ml-auto text-slate-500">
                {formatDate(firstBar.date)} → {formatDate(lastBar.date)}
              </span>
            )}
          </div>

          <svg
            ref={svgRef}
            viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
            className="w-full h-auto select-none touch-none cursor-crosshair"
            onPointerMove={handlePointerMove}
            onPointerLeave={() => setHoverIndex(null)}
            role="img"
            aria-label="Interactive price chart"
          >
            <rect x="0" y="0" width={WIDTH} height={HEIGHT} fill="transparent" />
            {model.gridPrices.map((price) => {
              const y = model.yFor(price);
              return (
                <g key={price}>
                  <line x1={LEFT} x2={RIGHT} y1={y} y2={y} stroke="#1e293b" strokeWidth="1" strokeDasharray="3 5" />
                  <text x={RIGHT + 8} y={y + 4} fill="#94a3b8" fontSize="11" fontFamily="ui-monospace, monospace">
                    {formatCompactMoney(price, currencySymbol)}
                  </text>
                </g>
              );
            })}

            {support !== null && support !== undefined && support >= model.min && support <= model.max && (
              <line
                x1={LEFT}
                x2={RIGHT}
                y1={model.yFor(support)}
                y2={model.yFor(support)}
                stroke="#34d399"
                strokeOpacity="0.55"
                strokeWidth="1"
                strokeDasharray="6 4"
              />
            )}
            {resistance !== null && resistance !== undefined && resistance >= model.min && resistance <= model.max && (
              <line
                x1={LEFT}
                x2={RIGHT}
                y1={model.yFor(resistance)}
                y2={model.yFor(resistance)}
                stroke="#fb7185"
                strokeOpacity="0.55"
                strokeWidth="1"
                strokeDasharray="6 4"
              />
            )}

            {model.dateTicks.map((idx) => {
              const x = model.xFor(idx);
              return (
                <g key={idx}>
                  <line x1={x} x2={x} y1={TOP} y2={VOL_BOTTOM} stroke="#1e293b" strokeWidth="1" strokeDasharray="2 6" />
                  <text
                    x={x}
                    y={HEIGHT - 14}
                    fill="#94a3b8"
                    fontSize="11"
                    textAnchor={idx === 0 ? "start" : idx === bars.length - 1 ? "end" : "middle"}
                    fontFamily="ui-monospace, monospace"
                  >
                    {formatDate(bars[idx]?.date)}
                  </text>
                </g>
              );
            })}

            {/* Volume bars */}
            {bars.map((b, i) => {
              const x = model.xFor(i);
              const y = model.volY(b.volume || 0);
              const up = b.close >= b.open;
              return (
                <rect
                  key={`vol-${b.time}-${i}`}
                  x={x - model.bodyWidth / 2}
                  y={y}
                  width={model.bodyWidth}
                  height={Math.max(1, VOL_BOTTOM - y)}
                  fill={up ? "#22c55e" : "#f43f5e"}
                  opacity="0.25"
                />
              );
            })}

            {chartType === "line" ? (
              <>
                <polyline points={linePoints} fill="none" stroke="#38bdf8" strokeWidth="2.2" strokeLinejoin="round" />
                <polygon
                  points={`${model.xFor(0)},${BOTTOM} ${linePoints} ${model.xFor(bars.length - 1)},${BOTTOM}`}
                  fill="#38bdf8"
                  opacity="0.07"
                />
              </>
            ) : (
              bars.map((b, i) => {
                const x = model.xFor(i);
                const up = b.close >= b.open;
                const color = up ? "#22c55e" : "#f43f5e";
                const bodyTop = model.yFor(Math.max(b.open, b.close));
                const bodyBottom = model.yFor(Math.min(b.open, b.close));
                const bodyHeight = Math.max(1.4, bodyBottom - bodyTop);
                return (
                  <g key={`candle-${b.time}-${i}`}>
                    <line x1={x} x2={x} y1={model.yFor(b.high)} y2={model.yFor(b.low)} stroke={color} strokeWidth="1.2" />
                    <rect
                      x={x - model.bodyWidth / 2}
                      y={bodyTop}
                      width={model.bodyWidth}
                      height={bodyHeight}
                      fill={up ? "#22c55e" : "#f43f5e"}
                      opacity={up ? 0.85 : 0.85}
                    />
                  </g>
                );
              })
            )}

            {smaPath(model.sma200) && (
              <path d={smaPath(model.sma200)} fill="none" stroke="#a78bfa" strokeWidth="1.6" strokeLinejoin="round" />
            )}
            {smaPath(model.sma50) && (
              <path d={smaPath(model.sma50)} fill="none" stroke="#f59e0b" strokeWidth="1.6" strokeLinejoin="round" />
            )}

            {hoverBar && hoverIndex !== null && (
              <g pointerEvents="none">
                <line
                  x1={model.xFor(hoverIndex)}
                  x2={model.xFor(hoverIndex)}
                  y1={TOP}
                  y2={VOL_BOTTOM}
                  stroke="#94a3b8"
                  strokeWidth="1"
                  strokeDasharray="4 4"
                />
                <line
                  x1={LEFT}
                  x2={RIGHT}
                  y1={model.yFor(hoverBar.close)}
                  y2={model.yFor(hoverBar.close)}
                  stroke="#94a3b8"
                  strokeWidth="1"
                  strokeDasharray="4 4"
                />
                <circle cx={model.xFor(hoverIndex)} cy={model.yFor(hoverBar.close)} r="4" fill="#38bdf8" stroke="#0f172a" strokeWidth="2" />
              </g>
            )}
          </svg>

          {hoverBar && hoverIndex !== null && model && (
            <div
              className="pointer-events-none absolute top-11 z-10 w-52 rounded-lg border border-slate-700 bg-slate-900/95 p-3 text-[11px] shadow-xl backdrop-blur"
              style={{
                left: `${Math.min(72, Math.max(2, (model.xFor(hoverIndex) / WIDTH) * 100))}%`,
              }}
            >
              <div className="text-slate-300 font-semibold mb-1.5">{formatDate(hoverBar.date)}</div>
              <dl className="grid grid-cols-2 gap-x-2 gap-y-1 font-mono">
                <div className="flex justify-between col-span-2">
                  <dt className="text-slate-500">Open</dt>
                  <dd className="text-slate-200">{formatPrice(hoverBar.open, currencySymbol)}</dd>
                </div>
                <div className="flex justify-between col-span-2">
                  <dt className="text-slate-500">High</dt>
                  <dd className="text-emerald-300">{formatPrice(hoverBar.high, currencySymbol)}</dd>
                </div>
                <div className="flex justify-between col-span-2">
                  <dt className="text-slate-500">Low</dt>
                  <dd className="text-rose-300">{formatPrice(hoverBar.low, currencySymbol)}</dd>
                </div>
                <div className="flex justify-between col-span-2">
                  <dt className="text-slate-500">Close</dt>
                  <dd className="text-sky-300">{formatPrice(hoverBar.close, currencySymbol)}</dd>
                </div>
                <div className="flex justify-between col-span-2">
                  <dt className="text-slate-500">Change</dt>
                  <dd className={hoverChangePct >= 0 ? "text-emerald-400" : "text-rose-400"}>
                    {hoverChangePct >= 0 ? "+" : ""}
                    {hoverChangePct.toFixed(2)}%
                  </dd>
                </div>
                <div className="flex justify-between col-span-2">
                  <dt className="text-slate-500">Volume</dt>
                  <dd className="text-slate-300">{formatVolume(hoverBar.volume)}</dd>
                </div>
              </dl>
            </div>
          )}

          <div className="px-4 pb-3 text-[10px] text-slate-500 font-mono flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-slate-800/70 pt-2">
            <span>Hover or drag on the chart to inspect OHLCV</span>
            {prevBar && lastBar && (
              <span className="ml-auto">
                Latest close {formatPrice(lastBar.close, currencySymbol)}
              </span>
            )}
          </div>
        </>
      )}
    </div>
  );
};
