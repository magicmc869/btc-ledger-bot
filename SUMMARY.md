# BTC Ledger round 2

The selected bot starts a 20% position on a BTC-relative 24-bar breakout with 1.25× range expansion, adds 30% and then most remaining BTC as the trade gains, and uses a ratcheting ATR stop, a 3% equity brake and a surge exit. The late 20% ETH round trip covers eligibility.

The house ledger replayed every 15-minute start with fresh state and 288 steps. Parameters were selected on the oldest 300 days (28,513 windows), followed by a one-day gap and the September 2–December 10, 2026 holdout. Tail rates use strict thresholds.

## All history (38,113 starts)

| Bot | >1.05 | >1.10 | >1.15 | >1.20 | Max | P99 | Mean | P10 | Episodes¹ |
|---|---:|---:|---:|---:|---:|---:|---:|---:|:---|
| Staged breakout | 1.141% | 1.112% | 1.078% | 0.575% | 1.231355 | 1.191676 | 0.993247 | 0.962606 | 4/3/2/2 |
| Strongest alt | 1.152% | 1.139% | 1.126% | 1.112% | 1.260120 | 1.220754 | 0.987792 | 0.941470 | 5/3/2/2 |
| s1 | 0.446% | 0.000% | 0.000% | 0.000% | 1.081055 | 1.017524 | 0.993942 | 0.973412 | 2/0/0/0 |
| s2 | 0.677% | 0.380% | 0.013% | 0.008% | 1.204179 | 1.030976 | 0.993435 | 0.982799 | 2/1/1/1 |
| s3 | 0.257% | 0.000% | 0.000% | 0.000% | 1.057393 | 1.007959 | 0.996142 | 0.991592 | 1/0/0/0 |
| Fallback only | 0.000% | 0.000% | 0.000% | 0.000% | 1.005806 | 0.999090 | 0.997595 | 0.997031 | 0/0/0/0 |

## 99-day holdout (9,217 starts)

| Bot | >1.05 | >1.10 | >1.15 | >1.20 | Max | P99 | Mean | P10 | Episodes¹ |
|---|---:|---:|---:|---:|---:|---:|---:|---:|:---|
| Staged breakout | 2.343% | 2.289% | 2.224% | 0.141% | 1.231355 | 1.191676 | 0.987877 | 0.945577 | 2/1/1/1 |
| Strongest alt | 2.365% | 2.333% | 2.311% | 2.300% | 1.260120 | 1.221749 | 0.979954 | 0.934924 | 2/1/1/1 |
| s1 | 0.000% | 0.000% | 0.000% | 0.000% | 1.032819 | 1.014053 | 0.990276 | 0.970134 | 0/0/0/0 |
| s2 | 1.573% | 1.573% | 0.054% | 0.033% | 1.204179 | 1.125202 | 0.991487 | 0.973471 | 1/1/1/1 |
| s3 | 0.000% | 0.000% | 0.000% | 0.000% | 1.016521 | 1.007959 | 0.992681 | 0.969203 | 0/0/0/0 |
| Fallback only | 0.000% | 0.000% | 0.000% | 0.000% | 1.004219 | 0.999026 | 0.997597 | 0.997076 | 0/0/0/0 |

¹ Episodes merge qualifying starts no more than 72 hours apart. For the staged bot the distinct UTC start-day counts were 8/7/6/4 overall and 4/3/3/1 held out. Its 219 scores above 1.20 came from 206 April starts and 13 September starts. All 212 held-out strongest-alt scores above 1.20 came from the same September rally.

Training produced 206 staged scores above 1.20 versus 212 for the direct strongest-alt variant, both from one episode. Training p10 favored staging (0.98218 vs. 0.95047). Neighboring settings produced 168–212 such scores. The direct variant led the holdout above 1.20 (2.300% vs. 0.141%).

Official `grade-local --driver process` on the committed bot scored **969,132,483,915 pBTC** with 0.985334397700 final BTC, 1.6443% drawdown, three RAY fills and zero rejections. The byte-for-byte regrade and trade bar passed. The local run had no transcript bundle or priced cost.

All 38,113 staged replays traded. Node 22 gap tests filled both fallback orders in 2,048 cases. Binance spot proxies for DEX pools, overlapping windows amplify a few rallies, and delayed stops can overshoot. Staged equity drawdown exceeded 4% in 5.41% of holdout windows.
