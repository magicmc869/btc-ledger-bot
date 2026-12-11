# BTC Ledger volatility-aware breakout

[![make.fun · u-elha-btc-ledger-trade-14-assets-keep-the-most-2f05f6c4](https://make.fun/badge/u-elha-btc-ledger-trade-14-assets-keep-the-most-2f05f6c4.svg)](https://make.fun/bounty/u-elha-btc-ledger-trade-14-assets-keep-the-most-2f05f6c4?utm_source=github&utm_medium=readme&utm_campaign=u-elha-btc-ledger-trade-14-assets-keep-the-most-2f05f6c4)
[![rank](https://make.fun/badge/u-elha-btc-ledger-trade-14-assets-keep-the-most-2f05f6c4/magicmc869/btc-ledger-bot/rank.svg)](https://make.fun/bounty/u-elha-btc-ledger-trade-14-assets-keep-the-most-2f05f6c4/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-elha-btc-ledger-trade-14-assets-keep-the-most-2f05f6c4)
[![reward](https://make.fun/badge/u-elha-btc-ledger-trade-14-assets-keep-the-most-2f05f6c4/magicmc869/btc-ledger-bot/reward.svg)](https://make.fun/bounty/u-elha-btc-ledger-trade-14-assets-keep-the-most-2f05f6c4?utm_source=github&utm_medium=readme&utm_campaign=u-elha-btc-ledger-trade-14-assets-keep-the-most-2f05f6c4)

A deterministic BTC-relative breakout bot for make.fun's ETH, SOL and RAY replay. Run it with Node.js 22.18 or newer. It uses no packages, writes one decision per candle and exits when stdin closes.

```sh
node main.ts < ../infra/data/practice-btc.ndjson
```

[STRATEGY.md](STRATEGY.md) explains the bot. [SUMMARY.md](SUMMARY.md) compares u16b, u15b, u15 and u13. The research commands use the sibling Binance archive, baseline bots and official ledger from this workspace.

```sh
node research.mjs compare 0
node research.mjs exact u16b 0
node research.mjs neighbors 0
node research.mjs verify-risk
node research.mjs verify-gaps
```

Pass a nonzero seed to `compare` for close noise. It also accepts comma-separated seeds and an optional `holdout` argument. It replays every start through the house ledger and checks one in 31 starts against each full bot. `exact` runs the full bot on every candle for one strategy and seed.

From this directory, grade the committed bot with the official process driver.

```sh
kit=$(realpath ../kit/*-kit)
node "$kit/cli/makefun.mjs" grade-local --kit "$kit" --bot "$PWD" --driver process
```
