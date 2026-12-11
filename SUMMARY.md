# BTC Ledger round 8

**u12 beats u11 on all three measured clean holdout metrics and ties official practice.** Mean rises by 0.000421, P10 by 0.004282, and P(>1.20) by 0.011 percentage points. The tail gain is one overlapping September start, so this is a narrow measured win and does not establish a clear overall edge for the unseen window.

| Seed | Bot | All mean | Holdout mean | Holdout P10 | Holdout P(>1.20) | Max |
|---|---|---:|---:|---:|---:|---:|
| 0 | u12 | 0.996790 | 0.997229 | 0.976937 | 2.398% (221) | 1.328763 |
| 0 | u11 | 0.996716 | 0.996807 | 0.972655 | 2.387% (220) | 1.328763 |
| 0 | u10 | 0.994416 | 0.994640 | 0.972136 | 2.365% (218) | 1.328763 |
| 707 | u12 | 0.996494 | 0.997600 | 0.978664 | 2.409% (222) | 1.326778 |
| 707 | u11 | 0.996279 | 0.997383 | 0.978519 | 2.387% (220) | 1.326778 |
| 707 | u10 | 0.994190 | 0.995147 | 0.977056 | 2.354% (217) | 1.326778 |
| 20261211 | u12 | 0.996412 | 0.997173 | 0.982077 | 2.300% (212) | 1.322752 |
| 20261211 | u11 | 0.996114 | 0.996779 | 0.977223 | 2.289% (211) | 1.322752 |
| 20261211 | u10 | 0.993853 | 0.993865 | 0.972953 | 2.257% (208) | 1.328853 |
| 372104 | u12 | 0.996521 | 0.996654 | 0.976705 | 2.409% (222) | 1.330828 |
| 372104 | u11 | 0.996458 | 0.996615 | 0.972805 | 2.387% (220) | 1.330828 |
| 372104 | u10 | 0.994100 | 0.994218 | 0.967600 | 2.354% (217) | 1.330828 |

Seed 0 uses clean closes. The exact ledger gave every replay a fill with zero rejections. The archive has 38,113 overlapping starts, including 9,217 in the reused chronological holdout.

u12 retains April and September above 1.20 on all four inputs, at the same maxima as u11. Clean April has 200 qualifying starts for u12, 200 for u11 and 198 for u10. The March 29 02:00 UTC start still scores 1.113794.

All three specified noise seeds favor u12 over u11 on the three holdout metrics. Three further screening seeds (17, 8101 and 256016) give mixed results. Tail counts change by +1, 0 and 0, and u12 has lower mean and P10 on 256016.

Round 8 gives the 20% probe a 1.1% stop and scales at log gains of 0.625% and 1.25%. Nearby settings preserve the episodes and maxima. The 0.60% neighbor loses the mean gain on 707, and the 0.65% neighbor loses the tail gain on 372104. [Strategy and neighborhood](STRATEGY.md)

| Official DEX practice | Score (pBTC) | Final BTC | Drawdown | Fills |
|---|---:|---:|---:|---:|
| u12 | 995,964,892,688 | 0.997980406966 | 0.2019% | 2 |
| u11 | 995,964,892,688 | 0.997980406966 | 0.2019% | 2 |
| u10 | 990,549,044,024 | 0.995351179711 | 0.4824% | 4 |

Official `grade-local --driver process` reproduced u12’s two runs byte for byte and matched u11’s action-log hash. It met the trade bar with zero rejected decisions. Local grading used Node 24.22.3 without submission transcripts.
