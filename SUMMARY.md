# BTC Ledger round 4

The u8 ensemble adds a 45% close-efficiency filter and a 1.15% early drawdown brake after the first add. Clean holdout mean rose from 0.987948 to 0.991436 and P10 rose from 0.960849 to 0.969730. The >1.20 tail kept both episodes, with 387 versus 390 qualifying starts overall and 205 versus 208 in holdout.

## Clean rolling replays

| Split / bot | P(>1.05) | P(>1.10) | P(>1.15) | P(>1.20) | Max | P99 | Mean | P10 | Episodes |
|---|---:|---:|---:|---:|---:|---:|---:|---:|:---:|
| All / u8 | 1.055% | 1.042% | 1.034% | 1.015% | 1.328763 | 1.211486 | 0.992651 | 0.974014 | 3/3/2/2 |
| All / u7 | 1.063% | 1.050% | 1.042% | 1.023% | 1.328763 | 1.211486 | 0.990991 | 0.968499 | 3/3/2/2 |
| All / u6 | 1.396% | 1.097% | 1.086% | 1.031% | 1.269164 | 1.250269 | 0.992488 | 0.976433 | 8/3/2/2 |
| Holdout / u8 | 2.289% | 2.246% | 2.235% | 2.224% | 1.328763 | 1.250170 | 0.991436 | 0.969730 | 1/1/1/1 |
| Holdout / u7 | 2.322% | 2.278% | 2.268% | 2.257% | 1.328763 | 1.250170 | 0.987948 | 0.960849 | 1/1/1/1 |
| Holdout / u6 | 2.593% | 2.452% | 2.441% | 2.257% | 1.269164 | 1.256183 | 0.990277 | 0.945615 | 4/1/1/1 |

## Close and wick stress, seed 707

| Split / bot | P(>1.05) | P(>1.10) | P(>1.15) | P(>1.20) | Max | P99 | Mean | P10 | Episodes |
|---|---:|---:|---:|---:|---:|---:|---:|---:|:---:|
| All / u8 | 1.044% | 1.031% | 1.026% | 1.002% | 1.326778 | 1.200899 | 0.992428 | 0.974346 | 3/3/2/2 |
| All / u7 | 1.055% | 1.042% | 1.036% | 1.013% | 1.326778 | 1.202391 | 0.990700 | 0.971145 | 3/3/2/2 |
| All / u6 | 1.422% | 1.060% | 1.050% | 1.034% | 1.264567 | 1.220908 | 0.992532 | 0.975428 | 8/3/2/2 |
| Holdout / u8 | 2.257% | 2.224% | 2.213% | 2.213% | 1.326778 | 1.251116 | 0.992062 | 0.968496 | 1/1/1/1 |
| Holdout / u7 | 2.300% | 2.268% | 2.257% | 2.257% | 1.326778 | 1.251116 | 0.988359 | 0.962199 | 1/1/1/1 |
| Holdout / u6 | 2.604% | 2.300% | 2.289% | 2.268% | 1.264567 | 1.220908 | 0.990122 | 0.953190 | 4/1/1/1 |

The exact ledger scored 38,113 rolling 72h starts and 9,217 starts in the reused 99-day holdout. Every replay filled with zero rejected orders. Episode counts follow the threshold columns and merge qualifying starts up to 72h apart. April 23–25 and September 3–5 supplied u8's >1.20 starts. Only September fell in holdout. These overlapping Binance windows measure proxy performance. Four one-parameter neighbors kept clean holdout mean at 0.991026–0.991582 and the same >1.20 rate. [Method and neighborhood](STRATEGY.md#parameter-neighborhood)

## Official DEX practice grade

| Bot | Score (pBTC) | Final BTC | Max drawdown | Fills |
|---|---:|---:|---:|---:|
| u8 | 988,183,804,102 | 0.994694895308 | 0.6545% | 4 |
| u7 | 990,127,128,568 | 0.996205855656 | 0.6101% | 4 |
| u6 | 988,081,224,091 | 0.994199327819 | 0.6153% | 2 |

Official `grade-local --driver process` on Node 22.24.0 reproduced all three grades byte for byte and passed the trade bar with zero rejections. Local grading lacked transcripts and priced cost. The u8 fallback filled both legs in 2,048 legal-gap fixtures. Synthetic trends exercised all three buy tiers and both equity-brake regimes.
