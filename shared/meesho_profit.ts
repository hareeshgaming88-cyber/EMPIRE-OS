// Shared pure Profit Margin & RTO calculator used by the Meesho Growth Studio UI,
// the API route and the engine tests.

export interface MeeshoProfitInput {
  supplierPrice: number;
  sellingPrice: number;
  adCost: number;
  returnRatePct: number;
}

export interface MeeshoProfitResult {
  supplierPrice: number;
  sellingPrice: number;
  adCost: number;
  returnRatePct: number;
  profitPerDeliveredOrder: number;
  netProfitPerOrder: number;
  netMarginPct: number;
  expectedRevenuePerOrder: number;
  deliveredSharePct: number;
  rtoLossPerReturnedOrder: number;
  breakEvenReturnRatePct: number;
  isProfitable: boolean;
  formula: string;
  statusLabel: string;
}

function toFiniteNumber(value: unknown, fallback = 0): number {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  const parsed = parseFloat(String(value ?? "").replace(/[^0-9.\-]/g, ""));
  return Number.isFinite(parsed) ? parsed : fallback;
}

function round2(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/**
 * Exact Profit Margin & RTO model:
 * - Supplier price and ad cost are paid on every shipped order.
 * - Returned/RTO orders earn no selling price and supplier cost is treated as lost.
 * - Net Profit per order = Selling Price × (1 − Return%) − Supplier Price − Ad Cost.
 */
export function calculateMeeshoProfit(input: MeeshoProfitInput): MeeshoProfitResult {
  const supplierPrice = Math.max(0, toFiniteNumber(input.supplierPrice, 0));
  const sellingPrice = Math.max(0, toFiniteNumber(input.sellingPrice, 0));
  const adCost = Math.max(0, toFiniteNumber(input.adCost, 0));
  const returnRatePct = clamp(toFiniteNumber(input.returnRatePct, 0), 0, 100);
  const r = returnRatePct / 100;

  const profitPerDeliveredOrder = sellingPrice - supplierPrice - adCost;
  const expectedRevenuePerOrder = sellingPrice * (1 - r);
  const netProfitPerOrder = expectedRevenuePerOrder - supplierPrice - adCost;
  const netMarginPct = sellingPrice > 0 ? (netProfitPerOrder / sellingPrice) * 100 : 0;
  const rtoLossPerReturnedOrder = supplierPrice + adCost;
  const breakEvenReturnRatePct =
    sellingPrice > 0 ? clamp((1 - (supplierPrice + adCost) / sellingPrice) * 100, 0, 100) : 0;
  const isProfitable = netProfitPerOrder > 0;

  return {
    supplierPrice: round2(supplierPrice),
    sellingPrice: round2(sellingPrice),
    adCost: round2(adCost),
    returnRatePct: round2(returnRatePct),
    profitPerDeliveredOrder: round2(profitPerDeliveredOrder),
    netProfitPerOrder: round2(netProfitPerOrder),
    netMarginPct: round2(netMarginPct),
    expectedRevenuePerOrder: round2(expectedRevenuePerOrder),
    deliveredSharePct: round2(100 - returnRatePct),
    rtoLossPerReturnedOrder: round2(rtoLossPerReturnedOrder),
    breakEvenReturnRatePct: round2(breakEvenReturnRatePct),
    isProfitable,
    formula: `₹${round2(sellingPrice)} × (1 − ${round2(returnRatePct)}%) − ₹${round2(supplierPrice)} − ₹${round2(adCost)} = ₹${round2(netProfitPerOrder)}`,
    statusLabel: isProfitable ? "Profitable after RTO" : "Loss after RTO — raise price or cut ad cost",
  };
}
