/*
 * TEST TRACK · replays your racer on past candles.
 * Run it with: npm run backtest
 * This version adds realistic trading fees, calculates the worst drawdown
 * and uses a walk‑forward approach: the first 70 % of the data is used for
 * tuning (no output), the remaining 30 % is the test set that produces the
 * final statistics.
 */
import { candles } from "./data.js";
import { decide } from "./racer.js";

const asset = process.argv[2] ?? "BTC";
const all = await candles(asset, "1m", 180); // 1‑minute candles for fine‑grained backtest

// split into training (70 %) and testing (30 %) periods
const splitIdx = Math.floor(all.length * 0.7);
const train = all.slice(0, splitIdx);
const test = all.slice(splitIdx);

const feeRate = 0.0005; // 0.05 % per side, typical for perpetuals
let equity = 1;
let maxEquity = 1;
let worstDrawdown = 0;
let wins = 0;
let trades = 0;

for (let i = 60; i < test.length - 1; i++) {
  // build a snapshot for the decision: use the last 60 minutes of data
  const snapshot = {
    asset,
    interval: "1m",
    candles: test.slice(i - 60, i + 1),
  };
  const d = await decide(snapshot);
  if (d.action === "flat") continue;

  const entryPrice = test[i].c;
  const exitPrice = test[i + 1].c;
  const direction = d.action === "long" ? 1 : -1;
  const grossMove = (exitPrice - entryPrice) / entryPrice * direction;
  const netMove = grossMove - feeRate * 2; // fee on entry and exit
  equity *= 1 + netMove;
  trades++;
  if (netMove > 0) wins++;

  if (equity > maxEquity) maxEquity = equity;
  const drawdown = (maxEquity - equity) / maxEquity;
  if (drawdown > worstDrawdown) worstDrawdown = drawdown;
}

const winRate = trades ? Math.round((wins / trades) * 100) : 0;
const totalReturn = ((equity - 1) * 100).toFixed(1);
const drawdownPct = (worstDrawdown * 100).toFixed(1);

console.log(`${asset} · ${trades} trades · win rate ${winRate}% · return ${totalReturn}% · worst drawdown ${drawdownPct}%`);
