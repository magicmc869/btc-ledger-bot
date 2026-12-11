# BTC Ledger breakout ensemble

[![make.fun · u-elha-btc-ledger-trade-14-assets-keep-the-most-2f05f6c4](https://make.fun/badge/u-elha-btc-ledger-trade-14-assets-keep-the-most-2f05f6c4.svg)](https://make.fun/bounty/u-elha-btc-ledger-trade-14-assets-keep-the-most-2f05f6c4?utm_source=github&utm_medium=readme&utm_campaign=u-elha-btc-ledger-trade-14-assets-keep-the-most-2f05f6c4)
[![rank](https://make.fun/badge/u-elha-btc-ledger-trade-14-assets-keep-the-most-2f05f6c4/magicmc869/btc-ledger-bot/rank.svg)](https://make.fun/bounty/u-elha-btc-ledger-trade-14-assets-keep-the-most-2f05f6c4/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-elha-btc-ledger-trade-14-assets-keep-the-most-2f05f6c4)
[![reward](https://make.fun/badge/u-elha-btc-ledger-trade-14-assets-keep-the-most-2f05f6c4/magicmc869/btc-ledger-bot/reward.svg)](https://make.fun/bounty/u-elha-btc-ledger-trade-14-assets-keep-the-most-2f05f6c4?utm_source=github&utm_medium=readme&utm_campaign=u-elha-btc-ledger-trade-14-assets-keep-the-most-2f05f6c4)

A deterministic BTC-relative breakout bot for make.fun's ETH, SOL and RAY replay. Run it with Node.js 22.18 or newer. It uses no packages, writes one decision per candle and exits when stdin closes.

```sh
node main.ts < ../infra/data/practice-btc.ndjson
```

[STRATEGY.md](STRATEGY.md) explains the close-based votes, entry impulse cap, probe stop, reversal exit and equity brake. [SUMMARY.md](SUMMARY.md) compares u12, u11 and u10. The research script uses the sibling Binance archive and the official house ledger from this workspace. Only the research script needs the sibling directories.

```sh
for bot in u12 u11 u10; do
  for seed in 0 707 20261211 372104; do
    node research.mjs exact "$bot" "$seed"
  done
done
for seed in 0 707 20261211 372104; do
  node research.mjs neighbors "$seed"
  node research.mjs verify-fast "$seed"
done
node research.mjs verify-gaps
node research.mjs verify-ladder
node research.mjs verify-impulse-cap
node research.mjs verify-reversal
node research.mjs verify-probe
```

From the practice kit directory, grade the committed bot with the official process driver.

```sh
node cli/makefun.mjs grade-local --kit . --bot /home/box/bounties/btc-ledger/u12 --driver process
```
