
import type { Snapshot } from "./racer.js";
import type { Signal } from "./signal.js";

function atr(
  candles: Snapshot["candles"],
  period = 14
): number {
  if (candles.length < period + 1) return 0;

  let sum = 0;

  for (let i = candles.length - period; i < candles.length; i++) {
    const cur = candles[i];
    const prev = candles[i - 1];

    const tr = Math.max(
      cur.h - cur.l,
      Math.abs(cur.h - prev.c),
      Math.abs(cur.l - prev.c)
    );

    if (!Number.isFinite(tr) || tr < 0) return 0;
    sum += tr;
  }

  return sum / period;
}

export function sizeAndStops(
  snap: Snapshot,
  sig: Signal
): { size: number; stop: number | null; take: number | null } {
  const candles = snap.candles;

  if (candles.length < 20 || sig.bias === "flat") {
    return { size: 0, stop: null, take: null };
  }

  const price = candles[candles.length - 1].c;
  const equity = Number(process.env.EQUITY ?? "1000");

  if (
    !Number.isFinite(price) ||
    price <= 0 ||
    !Number.isFinite(equity) ||
    equity <= 0
  ) {
    return { size: 0, stop: null, take: null };
  }

  // Risk budget: 0.5% of simulated equity per trade.
  const riskFraction = 0.005;
  const riskBudget = equity * riskFraction;

  // Maximum exposure: 25% of equity, without adding leverage.
  const maxExposure = 0.25;

  const volatility = atr(candles);

  if (!Number.isFinite(volatility) || volatility <= 0) {
    return { size: 0, stop: null, take: null };
  }

  const stopDistance = volatility * 1.8;

  if (
    !Number.isFinite(stopDistance) ||
    stopDistance <= 0 ||
    stopDistance >= price * 0.10
  ) {
    return { size: 0, stop: null, take: null };
  }

  const direction = sig.bias === "long" ? 1 : -1;

  const stop = price - direction * stopDistance;
  const take = price + direction * stopDistance * 2;

  // Position notional is capped by both risk and maximum exposure.
  const riskBasedNotional =
    riskBudget * price / stopDistance;

  const strengthFactor = Math.max(
    0.5,
    Math.min(1, sig.strength)
  );

  const notional = Math.min(
    riskBasedNotional * strengthFactor,
    equity * maxExposure
  );

  const size = Math.max(
    0,
    Math.min(maxExposure, notional / equity)
  );

  if (!Number.isFinite(size) || size <= 0) {
    return { size: 0, stop: null, take: null };
  }

  return {
    size: Math.round(size * 10000) / 10000,
    stop,
    take
  };
}
