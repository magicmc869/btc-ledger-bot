# BTC Ledger breakout ensemble

[![make.fun · u-elha-btc-ledger-trade-14-assets-keep-the-most-2f05f6c4](https://make.fun/badge/u-elha-btc-ledger-trade-14-assets-keep-the-most-2f05f6c4.svg)](https://make.fun/bounty/u-elha-btc-ledger-trade-14-assets-keep-the-most-2f05f6c4?utm_source=github&utm_medium=readme&utm_campaign=u-elha-btc-ledger-trade-14-assets-keep-the-most-2f05f6c4)
[![rank](https://make.fun/badge/u-elha-btc-ledger-trade-14-assets-keep-the-most-2f05f6c4/magicmc869/btc-ledger-bot/rank.svg)](https://make.fun/bounty/u-elha-btc-ledger-trade-14-assets-keep-the-most-2f05f6c4/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-elha-btc-ledger-trade-14-assets-keep-the-most-2f05f6c4)
[![reward](https://make.fun/badge/u-elha-btc-ledger-trade-14-assets-keep-the-most-2f05f6c4/magicmc869/btc-ledger-bot/reward.svg)](https://make.fun/bounty/u-elha-btc-ledger-trade-14-assets-keep-the-most-2f05f6c4?utm_source=github&utm_medium=readme&utm_campaign=u-elha-btc-ledger-trade-14-assets-keep-the-most-2f05f6c4)

A deterministic BTC-relative breakout bot for make.fun's ETH, SOL and RAY replay. Run it with Node.js 22.18 or newer. It uses no packages, writes one decision per candle and exits when stdin closes.

```sh
node main.ts < ../infra/data/practice-btc.ndjson
```

[STRATEGY.md](STRATEGY.md) explains the votes, allocation and exits. [SUMMARY.md](SUMMARY.md) compares the replay results with the round-2 staged bot. The research script uses the sibling archive, t5 bot and house ledger supplied with this workspace.

```sh
node research.mjs exact ensemble
node research.mjs exact t5
node research.mjs exact ensemble 707
node research.mjs exact t5 707
node research.mjs practice
node research.mjs verify-fast
node research.mjs verify-gaps
node research.mjs verify-ladder
```
