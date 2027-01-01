/*
 * AERODYNAMICS · market data for practice and backtests.
 * Candles, funding rates and open interest come from Hyperliquid's public API (no key needed).
 */
import type { Candle, Snapshot } from "./racer.js";

/**
 * Fetch candle data for an asset.
 * @param asset   Coin name, e.g. "BTC"
 * @param interval Candle interval, e.g. "1m", "4h" …
 * @param days    How many days back to request (default 120)
 * @returns Array of Candle objects ordered oldest → newest
 */
export async function candles(asset: string, interval = "4h", days = 120): Promise<Candle[]> {
  if (interval !== "4h") throw new Error("Only 4h candles supported");
  const endTime = Date.now();
  const startTime = endTime - days * 864e5;
  const r = await fetch("https://api.hyperliquid.xyz/info", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      type: "candleSnapshot",
      req: { coin: asset, interval, startTime, endTime },
    }),
  });
  if (!r.ok) throw new Error(`market data answered ${r.status}`);
  const rows = (await r.json()) as { t: number; o: string; h: string; l: string; c: string; v: string }[];
  return rows.filter(x => x.t + 14400000 <= endTime).sort((a,b) => a.t-b.t).map(x => ({ t: x.t, o: +x.o, h: +x.h, l: +x.l, c: +x.c, v: +x.v }));
}

/**
 * Fetch the latest funding rate and open interest for an asset.
 * The Hyperliquid endpoint returns an array where the second element
 * contains objects in the same order as the "universe" list from the
 * metaAndAssetCtxs call. We locate the index of the requested asset and
 * read its funding and openInterest fields.
 */
export async function fundingAndOi(asset: string): Promise<{ funding: number; openInterest: number }> {
  const r = await fetch("https://api.hyperliquid.xyz/info", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ type: "metaAndAssetCtxs" }),
  });
  if (!r.ok) throw new Error(`meta data answered ${r.status}`);
  const data = (await r.json()) as [
    { universe: { name: string }[] },
    { funding: string; openInterest: string }[]
  ];
  const universe = data[0].universe;
  const ctxs = data[1];
  const idx = universe.findIndex(u => u.name === asset);
  if (idx === -1) throw new Error(`asset ${asset} not found in meta data`);
  const fundingStr = ctxs[idx].funding;
  const oiStr = ctxs[idx].openInterest;
  return { funding: +fundingStr, openInterest: +oiStr };
}

/**
 * Build a full snapshot used by the racer: candles plus funding and open interest.
 * @param asset   Coin name
 * @param interval Candle interval (default "4h")
 * @returns Snapshot object ready for the decision engine
 */
export async function snapshot(asset: string, interval = "4h"): Promise<Snapshot> {
  const candlesArr = (await candles(asset, interval, 20)).slice(-60);
  const { funding, openInterest } = await fundingAndOi(asset);
  return { asset, interval, candles: candlesArr, funding, openInterest };
}
