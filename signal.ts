
import type { Snapshot } from "./racer.js";
import type { Regime } from "./regime.js";

export type Signal = {
  bias: "long" | "short" | "flat";
  strength: number;
  reason: string;
};

function ema(values: number[], period: number): number {
  if (values.length < period) return 0;

  const k = 2 / (period + 1);
  let result = values[0];

  for (let i = 1; i < values.length; i++) {
    result = values[i] * k + result * (1 - k);
  }

  return result;
}

function calculateRsi(values: number[], period = 14): number {
  if (values.length <= period) return 50;

  let gains = 0;
  let losses = 0;

  for (let i = values.length - period; i < values.length; i++) {
    const change = values[i] - values[i - 1];

    if (change > 0) gains += change;
    else losses -= change;
  }

  if (losses === 0 && gains === 0) return 50;
  if (losses === 0) return 100;
  if (gains === 0) return 0;

  const rs = gains / losses;
  return 100 - 100 / (1 + rs);
}

export function signal(
  snap: Snapshot,
  regime: Regime
): Signal {
  const candles = snap.candles;

  if (candles.length < 30) {
    return {
      bias: "flat",
      strength: 0,
      reason: "Not enough candles."
    };
  }

  const closes = candles.map(c => c.c);
  const price = closes[closes.length - 1];

  if (
    !Number.isFinite(price) ||
    price <= 0 ||
    closes.some(v => !Number.isFinite(v) || v <= 0)
  ) {
    return {
      bias: "flat",
      strength: 0,
      reason: "Invalid market data."
    };
  }

  const recent = closes.slice(-40);

  const ema8 = ema(recent, 8);
  const ema21 = ema(recent, 21);

  const rsi = calculateRsi(closes, 14);

  const previousPrice = closes[closes.length - 4];
  const momentumPct = (price - previousPrice) / price;

  if (
    !Number.isFinite(ema8) ||
    !Number.isFinite(ema21) ||
    !Number.isFinite(rsi) ||
    !Number.isFinite(momentumPct)
  ) {
    return {
      bias: "flat",
      strength: 0,
      reason: "Invalid indicator values."
    };
  }

  // Avoid entering when the market is not suitable for trend trading.
  if (regime !== "trending") {
    return {
      bias: "flat",
      strength: 0,
      reason: "Market filter: " + regime + ". Waiting for a confirmed trend."
    };
  }

  const bullish = ema8 > ema21 && price > ema21;
  const bearish = ema8 < ema21 && price < ema21;

  // LONG: bullish trend with RSI confirmation.
  // Small negative momentum is allowed during a mild pullback.
  if (
    bullish &&
    rsi >= 50 &&
    rsi <= 75 &&
    momentumPct >= -0.0015
  ) {
    const separation = Math.abs(ema8 - ema21) / price;

    const strength = Math.min(
      0.90,
      0.60 + separation * 20 + Math.max(0, momentumPct) * 10
    );

    return {
      bias: "long",
      strength,
      reason:
        "Bullish trend confirmed: EMA8 above EMA21, price above EMA21, RSI " +
        rsi.toFixed(1) +
        ", momentum " +
        (momentumPct * 100).toFixed(3) +
        "%."
    };
  }

  // SHORT: bearish trend with RSI confirmation.
  // Small positive momentum is allowed during a mild pullback.
  if (
    bearish &&
    rsi >= 25 &&
    rsi <= 50 &&
    momentumPct <= 0.0015
  ) {
    const separation = Math.abs(ema21 - ema8) / price;

    const strength = Math.min(
      0.90,
      0.60 + separation * 20 + Math.max(0, -momentumPct) * 10
    );

    return {
      bias: "short",
      strength,
      reason:
        "Bearish trend confirmed: EMA8 below EMA21, price below EMA21, RSI " +
        rsi.toFixed(1) +
        ", momentum " +
        (momentumPct * 100).toFixed(3) +
        "%."
    };
  }

  return {
    bias: "flat",
    strength: 0,
    reason:
      "Trend not fully aligned. RSI " +
      rsi.toFixed(1) +
      ", regime " +
      regime +
      ". Waiting for a better entry."
  };
}
