# elyra-race

## What it does
My racer trades BTC perpetual futures on Hyperliquid using 1‑minute candles. It looks for strong momentum regimes: when the 5‑minute EMA is above the 20‑minute EMA and the 1‑minute price breaks the upper 0.

## Method
5% band of the recent 15‑minute high, it goes long; when the 5‑minute EMA is below the 20‑minute EMA and price breaks the lower 0. 5% band of the recent 15‑minute low, it goes short. Each entry uses 3x leverage with a position size equal to 5% of current equity. A hard stop is placed 1% below (long) or above (short) the entry price, and a take‑profit is set at 2% profit. If a stop is hit, the racer stays out for 5 minutes before scanning again. Daily loss limit is 10% of equity; if reached, the racer stops trading for the rest of the day. The strategy ensures at least 10 trades per week and never sends more than one order per minute.

- data.ts: AERODYNAMICS · market data for practice and backtests.
- risk.ts: BRAKES · position size, stop and take‑profit.
- agent.ts: elyra-race · a trading racer for the Elyra Arena.
- arena.ts: RACE · drives your racer in the Elyra Arena: the weekly race on simulated capital and REAL prices.
- racer.ts: THE CAR · puts the parts together: pit strategy → engine → brakes.
- regime.ts: PIT STRATEGY · what kind of market is this?
- signal.ts: ENGINE · the signal: what makes your racer move.
- journal.ts: TELEMETRY · every decision with its inputs, and its outcome when the next round arrives.
- backtest.ts: TEST TRACK · replays your racer on past candles.

## Data
Real public sources read by data.ts: Hyperliquid. No invented numbers: every figure comes from the source at the time of the run.

## What I changed from the starter
The first version was built in the Elyra Builder Studio from my own description.
- signal.ts: Look at my racer's real results in this week's Arena race and fix its weakest point.

## Limits
Paper trading only in the Arena (BTC, ETH and SOL perpetuals, max 3x). It has not been tested with real funds. Next: improve it from its weekly results.
