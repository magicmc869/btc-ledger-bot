# BTC Ledger round 7

**Yes. u11 clearly beats u10 on the measured clean holdout metrics.** Mean rises by 0.002167, P10 by 0.000519, and P(>1.20) by 0.022 percentage points (220 vs 218 starts). Official practice improves by 5,415,848,664 pBTC.

| Clean split | Bot | Mean | P10 | P(>1.20) and starts | Max | Episodes >1.10 / >1.20 |
|---|---|---:|---:|---:|---:|:---:|
| All history | u11 | 0.996716 | 0.983034 | 1.102% (420) | 1.328763 | 3 / 2 |
| All history | u10 | 0.994416 | 0.976909 | 1.091% (416) | 1.328763 | 2 / 2 |
| All history | u8 | 0.992651 | 0.974014 | 1.015% (387) | 1.328763 | 3 / 2 |
| Holdout | u11 | 0.996807 | 0.972655 | 2.387% (220) | 1.328763 | 1 / 1 |
| Holdout | u10 | 0.994640 | 0.972136 | 2.365% (218) | 1.328763 | 1 / 1 |
| Holdout | u8 | 0.991436 | 0.969730 | 2.224% (205) | 1.328763 | 1 / 1 |

u11 recovers the single March 29 start above 1.10 and keeps April and September above 1.20. Clean April counts are 200 / 198 / 182 for u11 / u10 / u8. u11’s pooled mean of 0.996716 also exceeds u9’s 0.994463.

| Noise seed | Bot | All mean | Holdout mean | Holdout P10 | Holdout P(>1.20) and starts | Max |
|---|---|---:|---:|---:|---:|---:|
| 707 | u11 | 0.996279 | 0.997383 | 0.978519 | 2.387% (220) | 1.326778 |
| 707 | u10 | 0.994190 | 0.995147 | 0.977056 | 2.354% (217) | 1.326778 |
| 707 | u8 | 0.992428 | 0.992062 | 0.968496 | 2.213% (204) | 1.326778 |
| 20261211 | u11 | 0.996114 | 0.996779 | 0.977223 | 2.289% (211) | 1.322752 |
| 20261211 | u10 | 0.993853 | 0.993865 | 0.972953 | 2.257% (208) | 1.328853 |
| 20261211 | u8 | 0.992124 | 0.990209 | 0.970043 | 2.116% (195) | 1.322752 |
| 372104 | u11 | 0.996458 | 0.996615 | 0.972805 | 2.387% (220) | 1.330828 |
| 372104 | u10 | 0.994100 | 0.994218 | 0.967600 | 2.354% (217) | 1.330828 |
| 372104 | u8 | 0.993065 | 0.993159 | 0.971378 | 2.224% (205) | 1.330828 |

April and September survive all three noise seeds. On 372104, u11 P10 reaches 0.972805, ahead of u10’s 0.967600 and u8’s 0.971378. All six one-parameter neighbors beat u10 on the three clean holdout metrics. The 55-bar neighbor loses the ~1.33 max on 372104, and the 57-bar neighbor loses clean March. [Strategy and neighbor results](STRATEGY.md)

| Official DEX practice | Score (pBTC) | Final BTC | Drawdown | Fills |
|---|---:|---:|---:|---:|
| u11 | 995,964,892,688 | 0.997980406966 | 0.2019% | 2 |
| u10 | 990,549,044,024 | 0.995351179711 | 0.4824% | 4 |
| u8 | 988,183,804,102 | 0.994694895308 | 0.6545% | 4 |

Official `grade-local --driver process` reproduced the action logs and passed the trade constraint on Node 24.22.3. Local grading omitted submission transcripts. The exact ledger gave every historical replay a fill with zero rejections.

The Binance proxy provides 38,113 overlapping starts, with 9,217 in the reused chronological holdout. September supplies the holdout tail, so the two extra starts represent one shared breakout episode. The final 72h window remains unseen.
