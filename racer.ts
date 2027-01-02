/*
 * THE CAR · puts the parts together: pit strategy → engine → brakes.
 * You rarely need to change this file: upgrade the parts instead.
 */
import { regimeOf } from "./regime.js";
import { signal } from "./signal.js";
import { sizeAndStops } from "./risk.js";

export type Candle = { t: number; o: number; h: number; l: number; c: number; v: number };
export type Snapshot = { asset: string; interval: string; candles: Candle[]; funding?: number; openInterest?: number };
export type Decision = { action: "long" | "short" | "flat"; size: number; stop: number | null; take: number | null; reason: string; hold?: boolean };

/** the Arena sends the snapshot as JSON inside the task text */
export function parseSnapshot(text: string): Snapshot {
  const start = text.indexOf("{");
  const s = JSON.parse(start >= 0 ? text.slice(start) : text) as Partial<Snapshot> & { closes?: number[] };
  const candles = s.candles ?? (s.closes ?? []).map((c, i) => ({ t: i, o: c, h: c, l: c, c, v: 0 }));
  return { asset: String(s.asset ?? "BTC"), interval: String(s.interval ?? "4h"), candles, funding: s.funding, openInterest: s.openInterest };
}

export async function decide(snap: Snapshot): Promise<Decision> {
  if (snap.interval !== "4h" || snap.candles.some((c,i,a) => ![c.t,c.o,c.h,c.l,c.c,c.v].every(Number.isFinite) || c.l <= 0 || c.v < 0 || c.h < Math.max(c.o,c.c,c.l) || c.l > Math.min(c.o,c.c) || (i > 0 && c.t <= a[i-1].t))) throw new Error("Invalid 4h snapshot");
  if (snap.candles.length < 28) return { action: "flat", size: 0, stop: null, take: null, reason: "Not enough candles to decide.", hold: true };
  const regime = regimeOf(snap);
  if (regime === "unknown") return { action: "flat", size: 0, stop: null, take: null, reason: "not enough data", hold: true };
  const sig = signal(snap, regime);
  if (sig.bias === "flat") return { action: "flat", size: 0, stop: null, take: null, reason: sig.reason };
  const risk = sizeAndStops(snap, sig);
  if (!Number.isFinite(risk.size) || risk.size <= 0 || !Number.isFinite(risk.stop) || !Number.isFinite(risk.take)) {
    return { action: "flat", size: 0, stop: null, take: null, reason: "Invalid risk calculation", hold: true };
  }
  return { action: sig.bias, ...risk, reason: `${sig.reason} (regime: ${regime})` };
}

export function targetForDecision(d: Decision): number | null {
  if (d.hold) return null;
  if (d.action === "flat") return 0;
  if (!Number.isFinite(d.size) || d.size <= 0) return null;
  const size = Math.round(Math.min(1, d.size) * 100) / 100;
  return size === 0 ? null : size * (d.action === "long" ? 1 : -1);
}
