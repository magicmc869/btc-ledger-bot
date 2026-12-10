# BTC Ledger round 3

The ensemble uses median-filtered 6/12/18-hour close breakouts, 0/20/50/~100% exposure, and an equity-peak brake. It exceeded 1.20 in 390 of 38,113 starts versus 219 for t5. The 208 holdout successes came from September 3–5 starts. April and September still supply the entire >1.20 tail. The new March episode cleared 1.10.

The house ledger replayed 288 steps per start, rolling by 15 minutes. All history has 38,113 starts and the 99-day holdout has 9,217. Rates are strict. Episode counts are in threshold order and merge consecutive qualifying starts at most 72 hours apart. Binance spot is the historical proxy for the Solana DEX pools.

| Clean split / bot | P(>1.05) | P(>1.10) | P(>1.15) | P(>1.20) | Max | P99 | Mean | P10 | Episodes |
|---|---:|---:|---:|---:|---:|---:|---:|---:|:---|
| All / ensemble | 1.063% | 1.050% | 1.042% | 1.023% | 1.328763 | 1.211486 | 0.990991 | 0.968499 | 3/3/2/2 |
| All / t5 staged | 1.141% | 1.112% | 1.078% | 0.575% | 1.231355 | 1.191676 | 0.993247 | 0.962606 | 4/3/2/2 |
| Holdout / ensemble | 2.322% | 2.278% | 2.268% | 2.257% | 1.328763 | 1.250170 | 0.987948 | 0.960849 | 1/1/1/1 |
| Holdout / t5 staged | 2.343% | 2.289% | 2.224% | 0.141% | 1.231355 | 1.191676 | 0.987877 | 0.945577 | 2/1/1/1 |

The ensemble met both pooled downside targets and the holdout P10 target. Holdout mean fell 0.002052 below 0.99. The first holdout replay motivated a tighter early brake, whose parameters were screened on training only. Treat the holdout as a reused chronological check.

## Noise stress

Seeded ±0.3% close noise and 2% wick spikes (1% of asset-bars per side). Opens stayed fixed and the ledger marked at the perturbed closes.

| Split / bot / seed | P(>1.05) | P(>1.10) | P(>1.15) | P(>1.20) | Max | P99 | Mean | P10 | Episodes |
|---|---:|---:|---:|---:|---:|---:|---:|---:|:---|
| All / ensemble / 707 | 1.055% | 1.042% | 1.036% | 1.013% | 1.326778 | 1.202391 | 0.990700 | 0.971145 | 3/3/2/2 |
| All / t5 staged / 707 | 1.123% | 1.112% | 1.105% | 1.073% | 1.234779 | 1.210183 | 0.993698 | 0.967218 | 3/2/2/2 |
| Holdout / ensemble / 707 | 2.300% | 2.268% | 2.257% | 2.257% | 1.326778 | 1.251116 | 0.988359 | 0.962199 | 1/1/1/1 |
| Holdout / t5 staged / 707 | 2.365% | 2.322% | 2.300% | 2.170% | 1.234779 | 1.225305 | 0.987507 | 0.945739 | 2/1/1/1 |
| All / ensemble / 20261211 | 1.063% | 1.044% | 1.039% | 1.008% | 1.322752 | 1.200481 | 0.990310 | 0.968713 | 3/3/2/2 |
| All / t5 staged / 20261211 | 1.078% | 1.068% | 1.047% | 0.031% | 1.223887 | 1.188512 | 0.992336 | 0.962590 | 3/2/2/1 |
| Holdout / ensemble / 20261211 | 2.322% | 2.278% | 2.268% | 2.224% | 1.322752 | 1.246509 | 0.987078 | 0.960324 | 1/1/1/1 |
| Holdout / t5 staged / 20261211 | 2.333% | 2.289% | 2.224% | 0.130% | 1.223887 | 1.188512 | 0.987880 | 0.952401 | 2/1/1/1 |

Wicks alone left every ensemble result metric unchanged. Combined noise cut its full-history >1.20 count from 390 to 384–386 and mean by at most 0.000681. t5 ranged from 12 to 409 scores above 1.20. Holdout ensemble mean fell by at most 0.000870 and P10 by 0.000525.

## DEX practice and protocol

Official `grade-local --driver process` scored the ensemble **990,127,128,568 pBTC**, with 0.996205855656 final BTC, 0.6101% drawdown, four RAY fills and zero rejections. The byte-for-byte regrade and trade bar passed. t5 scored **969,132,483,915 pBTC** with three fills and 1.6443% drawdown. The local grade did not include transcripts or priced cost.

All historical ensemble replays filled and had zero rejected decisions. Both fallback orders filled in 2,048 legal-gap tests. The synthetic trend test exercised all three buy tiers and the equity brake. See [STRATEGY.md](STRATEGY.md) and the commands in [README.md](README.md).
