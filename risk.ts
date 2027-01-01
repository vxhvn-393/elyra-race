import type { Snapshot } from "./racer.js";
import type { Signal } from "./signal.js";
import { regimeOf } from "./regime.js";

function atr14(candles: Snapshot["candles"]): number {

  const len = candles.length;

  if (len < 15) return 0;

  let sum = 0;

  for (let i = len - 14; i < len; i++) {

    const c = candles[i];
    const prev = candles[i - 1];

    const tr = Math.max(
      c.h - c.l,
      Math.abs(c.h - prev.c),
      Math.abs(c.l - prev.c)
    );

    sum += tr;
  }

  return sum / 14;
}

export function sizeAndStops(
  snap: Snapshot,
  sig: Signal
): {
  size: number;
  stop: number;
  take: number;
} {

  const lastClose =
    snap.candles[snap.candles.length - 1].c;

  const dir = sig.bias === "long" ? 1 : -1;
  const atr = atr14(snap.candles);

  const BASE_TARGET = 0.20;
  const MIN_TARGET_SIZE = 0.10;
  const MAX_TARGET_SIZE = 1.00;

  const pct = atr / lastClose;

  if (
    sig.bias === "flat" ||
    !Number.isFinite(pct) ||
    pct <= 0 ||
    pct >= 0.035
  ) {
    return {
      size: 0,
      stop: 0,
      take: 0
    };
  }

  const regime = regimeOf(snap);

  const conviction =
    regime === "trending" ? 1.25 : 0.80;

  const volatility =
    pct >= 0.025 ? 0.50 :
    pct >= 0.018 ? 0.75 :
    1;

  const size = Math.round(
    Math.max(
      MIN_TARGET_SIZE,
      Math.min(
        MAX_TARGET_SIZE,
        BASE_TARGET * conviction * volatility
      )
    ) * 100
  ) / 100;

  const stop = lastClose - dir * 1.5 * atr;
  const take = lastClose + dir * 1.5 * atr;

  return {
    size,
    stop,
    take
  };
}
