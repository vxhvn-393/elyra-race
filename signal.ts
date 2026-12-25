/*
 * ENGINE · the signal: what makes your racer move.
 * Implements the momentum strategy described in the technical sheet:
 *   • 5‑minute EMA above 20‑minute EMA → long
 *   • 5‑minute EMA below 20‑minute EMA → short
 *   • Additionally, the 1‑minute close must break the upper 0.5% band of the
 *     recent 15‑minute high for a long, or the lower 0.5% band of the recent
 *     15‑minute low for a short.
 * If none of the conditions are met the signal is flat.
 *
 * Improvement: signal strength now reflects how far the price is beyond the
 * band, giving the racer more confidence when the breakout is larger.
 */
import type { Snapshot } from "./racer.js";
import type { Regime } from "./regime.js";

export type Signal = { bias: "long" | "short" | "flat"; strength: number; reason: string };

// simple exponential moving average over the last n closes
function ema(closes: number[], period: number): number {
  const k = 2 / (period + 1);
  let emaPrev = closes[0];
  for (let i = 1; i < closes.length; i++) {
    emaPrev = closes[i] * k + emaPrev * (1 - k);
  }
  return emaPrev;
}

export function signal(snap: Snapshot, regime: Regime): Signal {
  const closes = snap.candles.map(c => c.c);
  if (closes.length < 20) {
    return { bias: "flat", strength: 0, reason: "Not enough data for EMAs." };
  }

  const ema5 = ema(closes, 5);
  const ema20 = ema(closes, 20);
  const lastClose = closes[closes.length - 1];

  // recent 15‑minute high/low (15 candles)
  const recent15 = closes.slice(-15);
  const high15 = Math.max(...recent15);
  const low15 = Math.min(...recent15);

  const upperBand = high15 * 1.005;
  const lowerBand = low15 * 0.995;

  // calculate how far price is beyond the band as a proportion
  const breakoutLong = (lastClose - upperBand) / upperBand;
  const breakoutShort = (lowerBand - lastClose) / lowerBand;

  if (ema5 > ema20 && lastClose > upperBand) {
    const strength = Math.min(1, Math.max(0, breakoutLong * 10)); // scale to 0‑1
    return {
      bias: "long",
      strength,
      reason: `EMA5 (${ema5.toFixed(2)}) > EMA20 (${ema20.toFixed(2)}) and price (${lastClose.toFixed(2)}) > upper 0.5% band (${upperBand.toFixed(2)}). Strength ${strength.toFixed(2)}.`,
    };
  }

  if (ema5 < ema20 && lastClose < lowerBand) {
    const strength = Math.min(1, Math.max(0, breakoutShort * 10));
    return {
      bias: "short",
      strength,
      reason: `EMA5 (${ema5.toFixed(2)}) < EMA20 (${ema20.toFixed(2)}) and price (${lastClose.toFixed(2)}) < lower 0.5% band (${lowerBand.toFixed(2)}). Strength ${strength.toFixed(2)}.`,
    };
  }

  return { bias: "flat", strength: 0, reason: `No signal (EMA5=${ema5.toFixed(2)}, EMA20=${ema20.toFixed(2)}, price=${lastClose.toFixed(2)}).` };
}
