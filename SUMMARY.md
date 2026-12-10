# BTC Ledger round 6

**u10 clearly beats u8** on clean holdout mean (+0.003204), P10 (+0.002406), P(>1.20) (218 vs 205 starts, +0.141 percentage points), and official practice (+2,365,239,922 pBTC). u10 also beats u9 on all three clean holdout metrics and ties its practice grade. u10 exceeds both baselines on holdout tail and mean under all three seeds. Its P10 trails u9 under 707 and u8 under 372104.

## Exact clean rolling replays

| Split / bot | P(>1.05) | P(>1.10) | P(>1.15) | P(>1.20) | Max | P99 | Mean | P10 | Episodes |
|---|---:|---:|---:|---:|---:|---:|---:|---:|:---:|
| All / u10 | 1.120% | 1.110% | 1.105% | 1.091% | 1.328763 | 1.216807 | 0.994416 | 0.976909 | 2/2/2/2 |
| All / u9 | 1.055% | 1.042% | 1.034% | 1.021% | 1.328763 | 1.216173 | 0.994463 | 0.977818 | 3/3/2/2 |
| All / u8 | 1.055% | 1.042% | 1.034% | 1.015% | 1.328763 | 1.211486 | 0.992651 | 0.974014 | 3/3/2/2 |
| Holdout / u10 | 2.430% | 2.387% | 2.376% | 2.365% | 1.328763 | 1.250170 | 0.994640 | 0.972136 | 1/1/1/1 |
| Holdout / u9 | 2.289% | 2.246% | 2.235% | 2.224% | 1.328763 | 1.250170 | 0.992803 | 0.970338 | 1/1/1/1 |
| Holdout / u8 | 2.289% | 2.246% | 2.235% | 2.224% | 1.328763 | 1.250170 | 0.991436 | 0.969730 | 1/1/1/1 |

April and September remain the two >1.20 episodes on every input. Clean April contributes 198 starts for u10, 184 for u9 and 182 for u8. September supplies the holdout tail. u10 drops the single clean March start above 1.10 and trails u9 on pooled mean and P10. The reused Binance proxy has 38,113 overlapping starts and 9,217 holdout starts. Every replay filled with zero rejections. Episode counts merge qualifying starts separated by up to 72h. [Strategy and neighbors](STRATEGY.md)

## Exact close and wick stress

| Bot / seed | All mean | Holdout mean | Holdout P10 | P(>1.20) all / holdout | Max |
|---|---:|---:|---:|:---:|---:|
| u10 / 707 | 0.994190 | 0.995147 | 0.977056 | 1.078% / 2.354% | 1.326778 |
| u9 / 707 | 0.994272 | 0.994869 | 0.977099 | 0.994% / 2.181% | 1.326778 |
| u8 / 707 | 0.992428 | 0.992062 | 0.968496 | 1.002% / 2.213% | 1.326778 |
| u10 / 20261211 | 0.993853 | 0.993865 | 0.972953 | 1.063% / 2.257% | 1.328853 |
| u9 / 20261211 | 0.993892 | 0.993035 | 0.970286 | 0.989% / 2.116% | 1.322752 |
| u8 / 20261211 | 0.992124 | 0.990209 | 0.970043 | 0.987% / 2.116% | 1.322752 |
| u10 / 372104 | 0.994100 | 0.994218 | 0.967600 | 1.086% / 2.354% | 1.330828 |
| u9 / 372104 | 0.994419 | 0.994186 | 0.967600 | 1.018% / 2.224% | 1.330828 |
| u8 / 372104 | 0.993065 | 0.993159 | 0.971378 | 1.015% / 2.224% | 1.330828 |

## Official DEX practice grade

| Bot | Score (pBTC) | Final BTC | Drawdown | Fills |
|---|---:|---:|---:|---:|
| u10 | 990,549,044,024 | 0.995351179711 | 0.4824% | 4 |
| u9 | 990,549,044,024 | 0.995351179711 | 0.4824% | 4 |
| u8 | 988,183,804,102 | 0.994694895308 | 0.6545% | 4 |

Official `grade-local --driver process` on Node 22.24.0 reproduced the grade byte for byte and met the trade bar with zero rejections. The local run omitted transcripts and priced cost.
