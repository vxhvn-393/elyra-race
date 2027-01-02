# VXHVN-393 — Strategy results

Date: 2027-01-02 (Vietnam time).
Baseline: b41fad1b480c7e10c06804d6f56faadc7803de60.

## Live observations
Completed runs #10, #12 and #14 logged 4, 3 and 0 fills respectively. All seven were long target changes. No order rejection was logged. The old runner did not log neutral decisions or successful heartbeats, so the exact individual reasons for the zero-fill run are unknown.

## Changes
- Retain EMA5/20 regime, EMA9/21 trend, Bollinger 20/2 and RSI14 range rules.
- Valid flat decisions target zero; unknown regime, insufficient history and invalid risk hold. Invalid snapshots throw without orders.
- Centralize signed target mapping and cap 1.00x. Preserve base 0.20x, BTC/ETH/SOL weights 1.5/1/0.5, ATR14 scaling and no forced minimum.
- Retain closed 4h candles, 15-minute polling, 61-second order spacing, SDK, key mapping and workflow.
- Recognize exact already-held responses; log all decisions and successful heartbeats. Stop/take metadata is not enforced by Arena.

## Local checks
Node v24.24.0: TypeScript compilation of arena, backtest, strategy and test imports passed.
Strategy: 10/10 tests passed.
Mocked order responses: 6/6 passed (success, unchanged with/without period, 429, 401, 500).
No wallet or live orders were used.

## Historical replay
Existing Hyperliquid public 4h candle archives collected 2027-01-01. November and December 2026 UTC, independent flat starts, prior 60 closed candles, next-open execution, 0.05% one-way turnover fee and final flatten fee. Baseline follows old range-only exit mapping; candidate uses centralized targets. Drawdown sampled at 4h boundaries. Entries count opens or reversals; changes also count resizing and exits, excluding final accounting flatten. No historical funding, slippage, liquidation, intrabar stops or real Arena fills.

| Month | Asset | Entries old/new | Changes old/new | Return % old/new | Max DD % old/new |
|---|---|---:|---:|---:|---:|
| 2026-11 | BTC | 5 / 6 | 76 / 79 | 12.2718 / 11.8825 | 2.8107 / 3.1477 |
| 2026-11 | ETH | 2 / 5 | 79 / 82 | 6.2762 / 7.1226 | 3.0603 / 1.8907 |
| 2026-11 | SOL | 5 / 8 | 58 / 63 | 1.8810 / 1.8744 | 1.9298 / 1.0220 |
| 2026-12 | BTC | 10 / 12 | 88 / 93 | -4.4798 / -4.7569 | 7.9232 / 7.4943 |
| 2026-12 | ETH | 8 / 14 | 73 / 81 | -5.1084 / -3.6975 | 6.0724 / 5.6221 |
| 2026-12 | SOL | 8 / 12 | 57 / 62 | 0.2154 / 0.6751 | 1.3998 / 0.8430 |

Total entries 38 -> 57; target changes 431 -> 460. Drawdown decreased in 5/6 samples; returns improved in 3/6. Two alternatives that relaxed entry criteria produced more trades but weaker return results in 4/6 samples. They were not selected. These data influenced the choice, so this is not independent out-of-sample validation or proof of better profitability.

Archive SHA-256:
- BTC: df6560960853ddc29e52de09287b00e2abfe9a343d6976c5f1a5a8f51b8ac6de
- ETH: 6138e8dcc38792ec76f532032e1aa5b89f4346372019255845124c15aecd2efc
- SOL: aa4a1cf2c2ea865a0d652b24704c3fea9abd454a8a8b7f338ca0ade16e11b1bd

## Reproduction
- npm test
- npm run backtest -- BTC path/to/BTC.json 2026-11-01 2026-12-01
- Repeat for ETH, SOL and the December window. Baseline comparison used a separate next-open replay with old target mapping.

## Practice and deployment
No local practice or official Garage laps executed for this revision. New live behavior and Quality Check score remain unverified. Position cache resets with process restarts; exact unchanged responses reconcile targets when encountered.
