/*
 * PIT STRATEGY · what kind of market is this?
 * Classify the recent market as trending, ranging or volatile.
 * Simple heuristics:
 *   - Trending: 5‑minute EMA is consistently above (or below) the 20‑minute EMA
 *     for the last few candles.
 *   - Ranging: price stays within a narrow band (max‑min < 0.5% of the median)
 *     for the recent period.
 *   - Volatile: standard deviation of close prices is high (> 1% of the median).
 * If none match, return "unknown".
 */
import type { Snapshot } from "./racer.js";

export type Regime = "trending" | "ranging" | "volatile" | "unknown";

/**
 * Compute a simple exponential moving average.
 */
function ema(values: number[], period: number): number[] {
  const k = 2 / (period + 1);
  const result: number[] = [];
  let prev = values[0];
  result.push(prev);
  for (let i = 1; i < values.length; i++) {
    const cur = values[i] * k + prev * (1 - k);
    result.push(cur);
    prev = cur;
  }
  return result;
}

/**
 * Classify market regime based on recent candle closes.
 */
export function regimeOf(snap: Snapshot): Regime {
  const closes = snap.candles.map(c => c.c);
  if (closes.length < 20) return "unknown"; // not enough data

  // --- Trend detection ---
  const ema5 = ema(closes, 5);
  const ema20 = ema(closes, 20);
  const recent = Math.min(10, closes.length);
  const trendUp = ema5.slice(-recent).every((v, i) => v > ema20.slice(-recent)[i]);
  const trendDown = ema5.slice(-recent).every((v, i) => v < ema20.slice(-recent)[i]);
  if (trendUp || trendDown) return "trending";

  // --- Range detection ---
  const recentCloses = closes.slice(-recent);
  const max = Math.max(...recentCloses);
  const min = Math.min(...recentCloses);
  const median = recentCloses.reduce((a, b) => a + b, 0) / recentCloses.length;
  if ((max - min) / median < 0.005) return "ranging"; // <0.5% band

  // --- Volatility detection ---
  const mean = median;
  const variance = recentCloses.reduce((sum, v) => sum + (v - mean) ** 2, 0) / recentCloses.length;
  const stdDev = Math.sqrt(variance);
  if (stdDev / mean > 0.01) return "volatile"; // >1% std dev

  return "unknown";
}
