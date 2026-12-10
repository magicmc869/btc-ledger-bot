# BTC Ledger bot

Run with Node.js 22.18 or newer. There are no packages to install.

```sh
node main.ts < candles.ndjson
```

The bot reads the kit's BTC-quoted candle stream and writes one JSON decision
per candle. It exits when stdin closes. See [STRATEGY.md](STRATEGY.md) for the
trading rules and [SUMMARY.md](SUMMARY.md) for replay results.
