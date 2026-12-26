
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

  if (gains === 0 && losses === 0) return 50;
  if (losses === 0) return 100;
  if (gains === 0) return 0;

  const rs = gains / losses;
  return 100 - 100 / (1 + rs);
}

function flat(reason: string): Signal {
  return { bias: "flat", strength: 0, reason };
}

export function signal(
  snap: Snapshot,
  regime: Regime
): Signal {
  const candles = snap.candles;

  if (candles.length < 30) {
    return flat("Not enough candles.");
  }

  const closes = candles.map(c => c.c);

  if (
    closes.some(v => !Number.isFinite(v) || v <= 0)
  ) {
    return flat("Invalid market data.");
  }

  const price = closes[closes.length - 1];
  const previousPrice = closes[closes.length - 4];

  const recent = closes.slice(-40);
  const ema8 = ema(recent, 8);
  const ema21 = ema(recent, 21);
  const rsi = calculateRsi(closes, 14);

  const momentum = (price - previousPrice) / previousPrice;
  const separation = Math.abs(ema8 - ema21) / price;

  if (
    !Number.isFinite(ema8) ||
    !Number.isFinite(ema21) ||
    !Number.isFinite(rsi) ||
    !Number.isFinite(momentum)
  ) {
    return flat("Invalid indicator values.");
  }

  if (regime !== "trending") {
    return flat("Market filter: " + regime + ". No new entry.");
  }

  const bullish = ema8 > ema21 && price > ema21;
  const bearish = ema8 < ema21 && price < ema21;

  if (
    bullish &&
    rsi >= 50 &&
    rsi <= 70 &&
    momentum > -0.002
  ) {
    const strength = Math.min(
      0.90,
      0.60 + separation * 20 + Math.max(0, momentum) * 10
    );

    return {
      bias: "long",
      strength,
      reason:
        "LONG: bullish EMA alignment, RSI " +
        rsi.toFixed(1) +
        ", momentum " +
        (momentum * 100).toFixed(3) +
        "%."
    };
  }

  if (
    bearish &&
    rsi >= 30 &&
    rsi <= 50 &&
    momentum < 0.002
  ) {
    const strength = Math.min(
      0.90,
      0.60 + separation * 20 + Math.max(0, -momentum) * 10
    );

    return {
      bias: "short",
      strength,
      reason:
        "SHORT: bearish EMA alignment, RSI " +
        rsi.toFixed(1) +
        ", momentum " +
        (momentum * 100).toFixed(3) +
        "%."
    };
  }

  return flat(
    "Trend not sufficiently confirmed. RSI " +
    rsi.toFixed(1) +
    ", regime " +
    regime +
    "."
  );
}
