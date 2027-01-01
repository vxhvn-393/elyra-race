# Strategy research and validation

## Strategy identity
This racer combines persistent EMA5/EMA20 regime classification with EMA9/EMA21 trend direction and a separate mean-reversion engine. The latter replays Bollinger Bands (20 periods, two standard deviations) with RSI14 thresholds of 40 and 60, retaining range trades until the middle band. The original signal and regime modules are unchanged.

## Configuration
| Parameter | Value |
|---|---|
| Markets | BTC, ETH, SOL |
| Candle interval | 4h, closed candles |
| Poll delay | 15 minutes after each cycle |
| Base exposure | 0.20x |
| Market weights | BTC 1.5, ETH 1, SOL 0.5 |
| Absolute cap | 1.00x per market |
| Formula cap | BTC 0.60x, ETH 0.40x, SOL 0.20x |
| Mandatory minimum | None |
| Stop / take metadata | 1.5 ATR each |

Sizing = min(1, 0.20 × market weight × min(2, 0.02 / relative ATR)). Zero ATR produces zero exposure. The order interface rounds to two decimal places. Stop and take values are decision metadata, not independently executed protective orders by arena.ts.

## Baseline and changes
The original live data default was already 4h, but the backtest requested 1m candles and ignored position size. The revised replay uses 4h candles, signed target exposure and fees proportional to changes in exposure. The original fixed BTC/ETH/SOL targets of 0.30/0.20/0.10 are replaced by volatility-adjusted sizing. Neutral signals preserve exposure except a range exit when a range position is tracked. No claim of improved returns is made.

## Deterministic tests
Seven tests executed successfully on Node 22.16.0 after TypeScript emission: reject 1m, reject 5m, short history, invalid data, trend long, risk cap, no sizing floor. TypeScript reported missing local Node type declarations; full-project type checking is not verified.

## Historical replay
Source: Hyperliquid public candle API. The replay requests 120 days of closed 4h candles, uses a 60-candle rolling window and defaults to the final 30% of observations. No parameter fitting is performed. Each decision is evaluated against the next close, with a 0.05% fee per unit of changed exposure. Drawdown is measured at candle closes. Funding, slippage and final liquidation fees are excluded. Execution at the decision close is an approximation. Monthly windows start flat.

| Market | November 2026 return / drawdown / changes | December 2026 return / drawdown / changes |
|---|---|---|
| BTC | Not measured | Not measured |
| ETH | Not measured | Not measured |
| SOL | Not measured | Not measured |

No historical market replay or baseline comparison has been verified in this environment.

## Reproduction
```sh
npm install
npm test
for asset in BTC ETH SOL; do
  npm run backtest -- "$asset" 2026-11-01 2026-12-01
  npm run backtest -- "$asset" 2026-12-01 2027-01-01
  npm run practice -- "$asset"
done
```
Historical windows require sufficient API history at execution time. Practice commands are local snapshots, not official Garage laps.

## Limitations and operational validation
Live fills, official Garage laps, Quality Check and full type checking are unverified. Position and range state are process-local and reset on restart. The poll delay excludes order processing and one-minute throttling. Range exits depend on tracked range state; a regime transition may change that state. Exposure caps do not guarantee a drawdown limit. Historical results are not guarantees of future performance.
