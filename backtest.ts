import { candles } from "./data.js";
import { decide } from "./racer.js";
const asset = process.argv[2] ?? "BTC";
const all = await candles(asset, "4h", 120);
const from = process.argv[3] ? Date.parse(process.argv[3]) : all[Math.floor(all.length * .7)]?.t;
const to = process.argv[4] ? Date.parse(process.argv[4]) : Infinity;
let equity = 1, peak = 1, drawdown = 0, held = 0, changes = 0, rangeHeld = false, bars = 0;
for (let i = 59; i < all.length - 1; i++) {
  if (all[i].t < from || all[i+1].t >= to) continue;
  const d = await decide({asset, interval:"4h", candles:all.slice(i-59,i+1)});
  let target = held;
  if (d.action !== "flat") target = Math.round((d.action === "long" ? 1 : -1)*d.size*100)/100;
  else if (d.reason === "range: no setup" && rangeHeld) target = 0;
  if (target !== held) { equity *= 1 - Math.abs(target-held)*0.0005; changes++; rangeHeld = target !== 0 && d.reason.startsWith("range:"); }
  held = target;
  equity *= 1 + held*(all[i+1].c/all[i].c-1);
  peak = Math.max(peak,equity); drawdown = Math.max(drawdown,1-equity/peak); bars++;
}
if (!bars) throw new Error("No evaluation candles");
console.log(JSON.stringify({asset,bars,changes,returnPct:(equity-1)*100,maxDrawdownPct:drawdown*100,finalEquity:equity*10000},null,2));
