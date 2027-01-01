import type { Candle, Snapshot } from "./racer.js";

export async function candles(
  asset: string,
  interval = "4h",
  days = 120
): Promise<Candle[]> {

  const endTime = Date.now();
  const startTime = endTime - days * 864e5;

  const r = await fetch("https://api.hyperliquid.xyz/info", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      type: "candleSnapshot",
      req: { coin: asset, interval, startTime, endTime }
    })
  });

  if (!r.ok) {
    throw new Error(`market data answered ${r.status}`);
  }

  const rows = await r.json() as {
    t: number;
    o: string;
    h: string;
    l: string;
    c: string;
    v: string;
  }[];

  const duration: Record<string, number> = {
    "1m": 60000,
    "3m": 180000,
    "5m": 300000,
    "15m": 900000,
    "1h": 3600000,
    "4h": 14400000,
    "1d": 86400000
  };

  const ms = duration[interval];

  if (!ms) {
    throw new Error("Unsupported candle interval " + interval);
  }

  return rows
    .filter(x => Number.isFinite(x.t) && x.t + ms <= endTime)
    .sort((a, b) => a.t - b.t)
    .map(x => ({
      t: x.t,
      o: +x.o,
      h: +x.h,
      l: +x.l,
      c: +x.c,
      v: +x.v
    }));
}

export async function fundingAndOi(
  asset: string
): Promise<{ funding: number; openInterest: number }> {

  const r = await fetch("https://api.hyperliquid.xyz/info", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      type: "metaAndAssetCtxs"
    })
  });

  if (!r.ok) {
    throw new Error(`meta data answered ${r.status}`);
  }

  const data = await r.json() as [
    { universe: { name: string }[] },
    { funding: string; openInterest: string }[]
  ];

  const universe = data[0].universe;
  const ctxs = data[1];

  const idx = universe.findIndex(u => u.name === asset);

  if (idx === -1) {
    throw new Error(`asset ${asset} not found in meta data`);
  }

  return {
    funding: +ctxs[idx].funding,
    openInterest: +ctxs[idx].openInterest
  };
}

export async function snapshot(
  asset: string,
  interval = "4h"
): Promise<Snapshot> {

  const candlesArr =
    (await candles(asset, interval, 20)).slice(-60);

  const { funding, openInterest } =
    await fundingAndOi(asset);

  return {
    asset,
    interval,
    candles: candlesArr,
    funding,
    openInterest
  };
}

export async function marketMids():
  Promise<Record<string, number>> {

  const r = await fetch("https://api.hyperliquid.xyz/info", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      type: "allMids"
    })
  });

  if (!r.ok) {
    throw new Error("mid data answered " + r.status);
  }

  const m = await r.json() as Record<string, string>;

  return Object.fromEntries(
    Object.entries(m)
      .map(([k, v]) => [k, Number(v)])
      .filter(([, v]) =>
        Number.isFinite(v) && Number(v) > 0
      )
  ) as Record<string, number>;
}
