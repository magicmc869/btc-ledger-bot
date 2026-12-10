# BTC Ledger round 5

u9 adds a momentum reversal exit that allows a wider pullback when the filtered two-hour trend is positive. The entry efficiency floor rises to 47.5%, and the early brake after an add tightens to 1.05%. Clean pooled mean rose by 0.001812 and holdout P10 rose by 0.000608 against u8. u9 retained all three >1.10 episodes and both >1.20 episodes. [Strategy and neighbors](STRATEGY.md)

## Exact clean rolling replays

| Split / bot | P(>1.05) | P(>1.10) | P(>1.15) | P(>1.20) | Max | P99 | Mean | P10 | Episodes |
|---|---:|---:|---:|---:|---:|---:|---:|---:|:---:|
| All / u9 | 1.055% | 1.042% | 1.034% | 1.021% | 1.328763 | 1.216173 | 0.994463 | 0.977818 | 3/3/2/2 |
| All / u8 | 1.055% | 1.042% | 1.034% | 1.015% | 1.328763 | 1.211486 | 0.992651 | 0.974014 | 3/3/2/2 |
| All / u7 | 1.063% | 1.050% | 1.042% | 1.023% | 1.328763 | 1.211486 | 0.990991 | 0.968499 | 3/3/2/2 |
| All / u6 | 1.396% | 1.097% | 1.086% | 1.031% | 1.269164 | 1.250269 | 0.992488 | 0.976433 | 8/3/2/2 |
| Holdout / u9 | 2.289% | 2.246% | 2.235% | 2.224% | 1.328763 | 1.250170 | 0.992803 | 0.970338 | 1/1/1/1 |
| Holdout / u8 | 2.289% | 2.246% | 2.235% | 2.224% | 1.328763 | 1.250170 | 0.991436 | 0.969730 | 1/1/1/1 |
| Holdout / u7 | 2.322% | 2.278% | 2.268% | 2.257% | 1.328763 | 1.250170 | 0.987948 | 0.960849 | 1/1/1/1 |
| Holdout / u6 | 2.593% | 2.452% | 2.441% | 2.257% | 1.269164 | 1.256183 | 0.990277 | 0.945615 | 4/1/1/1 |

The Binance proxy includes 38,113 overlapping 72h starts and 9,217 starts in the reused 99-day holdout. Every u9 replay filled with zero rejections. Episodes merge qualifying starts separated by up to 72h, independently at each strict cutoff. March accounts for a single >1.10 start. April and September supply the >1.20 tail, with September in holdout.

## Exact close and wick stress

| Bot / seed | All mean | Holdout mean | Holdout P10 | P(>1.20) all / holdout | Max |
|---|---:|---:|---:|:---:|---:|
| u9 / 707 | 0.994272 | 0.994869 | 0.977099 | 0.994% / 2.181% | 1.326778 |
| u8 / 707 | 0.992428 | 0.992062 | 0.968496 | 1.002% / 2.213% | 1.326778 |
| u7 / 707 | 0.990700 | 0.988359 | 0.962199 | 1.013% / 2.257% | 1.326778 |
| u6 / 707 | 0.992532 | 0.990122 | 0.953190 | 1.034% / 2.268% | 1.264567 |
| u9 / 20261211 | 0.993892 | 0.993035 | 0.970286 | 0.989% / 2.116% | 1.322752 |
| u9 / 372104 | 0.994419 | 0.994186 | 0.967600 | 1.018% / 2.224% | 1.330828 |

## Official DEX practice grade

| Bot | Score (pBTC) | Final BTC | Drawdown | Fills |
|---|---:|---:|---:|---:|
| u9 | 990,549,044,024 | 0.995351179711 | 0.4824% | 4 |
| u8 | 988,183,804,102 | 0.994694895308 | 0.6545% | 4 |
| u7 | 990,127,128,568 | 0.996205855656 | 0.6101% | 4 |
| u6 | 988,081,224,091 | 0.994199327819 | 0.6153% | 2 |

Official `grade-local --driver process` on Node 22.24.0 reproduced the u9 grade byte for byte, with zero rejections and the trade bar met. Local grading lacked transcripts and priced cost.
