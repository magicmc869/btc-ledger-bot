# BTC Ledger trend bot

A deterministic BTC-relative breakout bot for make.fun's line protocol. Run it with Node.js 22.18 or newer. It has no dependencies and accepts candles on stdin, writes one decision per candle to stdout, and exits on EOF.

```sh
node main.ts < ../infra/data/practice-btc.ndjson
```

See [STRATEGY.md](STRATEGY.md) for the rules and training comparisons and [SUMMARY.md](SUMMARY.md) for the held-out results. The evaluation script uses the sibling archive and house ledger supplied with this workspace.

```sh
node research.mjs neighbors
node research.mjs exact selected strongest fallback s1 s2 s3
node research.mjs verify-fast
node research.mjs verify-gaps
node research.mjs verify-ladder
```
