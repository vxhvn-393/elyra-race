import { readFileSync } from "node:fs";
import { candles } from "./data.js";

import {
  decide,
  targetForDecision,
  type Candle
} from "./racer.js";

const asset = process.argv[2] ?? "BTC";

const all: Candle[] = process.argv[3]
  ? JSON.parse(
      readFileSync(process.argv[3], "utf8")
    ).map((x: Candle) => ({
      t: +x.t,
      o: +x.o,
      h: +x.h,
      l: +x.l,
      c: +x.c,
      v: +x.v
    }))
  : await candles(asset, "4h", 90);

const step = 14400000;

if (
  all.length < 61 ||
  all.some((b, i) =>
    ![b.t, b.o, b.h, b.l, b.c, b.v]
      .every(Number.isFinite) ||
    b.l <= 0 ||
    b.h < Math.max(b.o, b.c) ||
    b.l > Math.min(b.o, b.c) ||
    b.v < 0 ||
    (i > 0 && b.t - all[i - 1].t !== step)
  )
) {
  throw new Error("Invalid 4h candles");
}

const start = process.argv[4]
  ? Date.parse(process.argv[4])
  : all[
      Math.max(60, Math.floor(all.length * 0.7))
    ].t;

const end = process.argv[5]
  ? Date.parse(process.argv[5])
  : all.at(-1)!.t + step;

const fee = Number(
  process.env.BACKTEST_FEE_RATE ?? 0.0005
);

if (
  ![start, end, fee].every(Number.isFinite) ||
  start >= end ||
  fee < 0 ||
  fee > 0.01
) {
  throw new Error("Invalid replay arguments");
}

let pos = 0;
let eq = 1;
let peak = 1;
let dd = 0;
let orders = 0;
let active = 0;
let periods = 0;

for (let i = 60; i < all.length; i++) {

  const b = all[i];

  if (b.t < start || b.t + step > end) {
    continue;
  }

  const d = await decide({
    asset,
    interval: "4h",
    candles: all.slice(i - 60, i)
  });

  const target = targetForDecision(d) ?? pos;

  if (target !== pos) orders++;

  const exit =
    all[i + 1]?.t === b.t + step &&
    all[i + 1].t < end
      ? all[i + 1].o
      : b.c;

  eq *= Math.max(
    0,
    1 +
    target * (exit / b.o - 1) -
    fee * Math.abs(target - pos)
  );

  pos = target;

  peak = Math.max(peak, eq);
  dd = Math.max(dd, 1 - eq / peak);

  periods++;

  if (pos !== 0) active++;
}

if (!periods) {
  throw new Error("No replay periods");
}

eq *= 1 - fee * Math.abs(pos);

dd = Math.max(dd, 1 - eq / peak);

console.log(JSON.stringify({
  asset,
  interval: "4h",
  periods,
  orders,
  active,
  fee,
  returnPct: +((eq - 1) * 100).toFixed(4),
  maxDrawdownPct: +(dd * 100).toFixed(4)
}, null, 2));

// Offline signal and sizing replay.
// Does not simulate live SL/TP or daily equity protection.
