import { readFileSync } from "node:fs";
import { candles } from "./data.js";
import { decide, targetForDecision, type Candle } from "./racer.js";

const asset = process.argv[2] ?? "BTC";
const raw = process.argv[3];
const all: Candle[] = raw && raw.endsWith(".json")
  ? JSON.parse(readFileSync(raw, "utf8")).map((b: Candle) =>
      ({t:+b.t,o:+b.o,h:+b.h,l:+b.l,c:+b.c,v:+b.v}))
  : await candles(asset, "4h", 120);
const offset = raw?.endsWith(".json") ? 1 : 0;
const from = process.argv[3 + offset] ? Date.parse(process.argv[3 + offset]) : all[Math.floor(all.length * .7)]?.t;
const to = process.argv[4 + offset] ? Date.parse(process.argv[4 + offset]) : all.at(-1)!.t + 14_400_000;
const fee = 0.0005;
if (all.length < 60 || !Number.isFinite(from) || !Number.isFinite(to) || from >= to ||
    all.some((b,i)=>![b.t,b.o,b.h,b.l,b.c,b.v].every(Number.isFinite) || b.l<=0 ||
      b.h<Math.max(b.o,b.c) || b.l>Math.min(b.o,b.c) || b.v<0 ||
      (i>0 && b.t-all[i-1].t!==14_400_000))) throw new Error("Invalid history or dates.");

let equity=1, peak=1, drawdown=0, held=0, changes=0, entries=0, active=0, bars=0;
for (let i=60; i<all.length; i++) {
  const b=all[i];
  if (b.t<from || b.t+14_400_000>to) continue;
  const d=await decide({asset,interval:"4h",candles:all.slice(i-60,i)});
  const target=targetForDecision(d) ?? held;
  if (target!==held) {
    changes++;
    if(target!==0 && (held===0 || Math.sign(target)!==Math.sign(held))) entries++;
    equity*=1-fee*Math.abs(target-held);
  }
  held=target;
  const end=all[i+1]?.t===b.t+14_400_000 && all[i+1].t<to ? all[i+1].o:b.c;
  equity*=Math.max(0,1+held*(end/b.o-1));
  peak=Math.max(peak,equity);
  drawdown=Math.max(drawdown,1-equity/peak);
  bars++;
  if(held!==0) active++;
}
if(!bars) throw new Error("No evaluation candles");
equity*=1-fee*Math.abs(held);
drawdown=Math.max(drawdown,1-equity/peak);
console.log(JSON.stringify({asset,bars,entries,changes,active,returnPct:(equity-1)*100,maxDrawdownPct:drawdown*100,finalEquity:equity*10000},null,2));
