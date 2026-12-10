# BTC Ledger results

The staged bot reserves 60% for an exceptional RAY pullback in a rising regime, allows a 20% peer-confirmed SOL/RAY rebound from step 121, and starts a 20% ETH round trip at step 266 if no order has filled. Every replay filled at least one trade.

Parameters were chosen on the oldest 300 days with four start offsets and two chronological halves. The selection weighted mean and p90, penalized p10 below 0.965, and rewarded scores above 1.05. The latest 100 days were held out from selection at Sep 1, 2026, 22:15 UTC. These exact ablations use the 99 standard training windows.

| Training variant | Mean | P10 | P90 | Max |
|---|---:|---:|---:|---:|
| Eligibility round trip only | 0.997588 | 0.996992 | 0.998156 | 0.999532 |
| Immediate RAY shock | 0.994918 | 0.987738 | 0.998469 | 1.017599 |
| RAY rebound without trend filter | 0.996390 | 0.994396 | 0.998238 | 1.057393 |
| Peer-confirmed rebound only | 0.996806 | 0.992054 | 1.000250 | 1.005143 |
| Trend-filtered RAY pullback only | 0.998216 | 0.996952 | 0.998295 | 1.057393 |
| Staged bot | 0.997513 | 0.992011 | 1.002316 | 1.057393 |

The staged bot gave up 0.000703 in training mean versus the RAY-only variant for 0.004021 higher p90, with the same maximum and p10 above the floor.

| Strategy / subset | N | Mean | Median | P10 | P90 | Max | >1.0 | >1.05 | <0.97 | Mean fills |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| Bot / standard history | 133 | 0.996628 | 0.997468 | 0.991843 | 1.002881 | 1.057393 | 13.53% | 0.75% | 2.26% | 2.01 |
| Bot / standard last 60 days | 20 | 0.996327 | 0.997327 | 0.991790 | 1.002981 | 1.004850 | 20.00% | 0.00% | 0.00% | 2.05 |
| Bot / standard in-sample | 99 | 0.997513 | 0.997475 | 0.992011 | 1.002316 | 1.057393 | 12.12% | 1.01% | 0.00% | 2.00 |
| Bot / standard held-out | 33 | 0.993941 | 0.997455 | 0.986488 | 1.002881 | 1.007959 | 18.18% | 0.00% | 9.09% | 2.03 |
| Bot / 11 alternate offsets | 1456 | 0.996142 | 0.997532 | 0.991645 | 1.003009 | 1.057393 | 13.67% | 0.27% | 2.40% | 2.05 |
| Bot / alternate offsets last 60 days | 209 | 0.995808 | 0.997441 | 0.991141 | 1.002569 | 1.004850 | 12.44% | 0.00% | 0.00% | 2.04 |
| Bot / every rolling start | 38113 | 0.996142 | 0.997486 | 0.991592 | 1.003009 | 1.057393 | 13.89% | 0.26% | 2.49% | 2.05 |
| Bot / rolling last 60 days | 5473 | 0.995970 | 0.997391 | 0.991141 | 1.002960 | 1.005506 | 13.92% | 0.00% | 0.00% | 2.03 |
| Bot / rolling held-out | 9313 | 0.992735 | 0.997272 | 0.969203 | 1.003174 | 1.016521 | 14.69% | 0.00% | 10.19% | 2.13 |
| Hold / history | 133 | 1.000000 | 1.000000 | 1.000000 | 1.000000 | 1.000000 | 0.00% | 0.00% | 0.00% | 0.00 |
| Hold / last 60 days | 20 | 1.000000 | 1.000000 | 1.000000 | 1.000000 | 1.000000 | 0.00% | 0.00% | 0.00% | 0.00 |
| Momentum / history | 133 | 0.589141 | 0.587721 | 0.556995 | 0.618884 | 0.699075 | 0.00% | 0.00% | 100.00% | 441.89 |
| Momentum / last 60 days | 20 | 0.588270 | 0.589115 | 0.556774 | 0.610465 | 0.621385 | 0.00% | 0.00% | 100.00% | 439.60 |
| Bot / practice | 1 | 1.003534 | 1.003534 | 1.003534 | 1.003534 | 1.003534 | 100.00% | 0.00% | 0.00% | 2.00 |

Node 22 infra subprocess runs covered the standard tiling, 11 six-hour offsets and practice. In-process replay with the shared exact ledger covered every 15-minute start and matched every subprocess history result. Rolling windows overlap.

Official `grade-local --driver process` on `565a38f` scored **1.003533626920** with 1.004573468089 final BTC, 1,035 ppm drawdown, two SOL fills and zero rejections. Practice hold scored 1.000000 and momentum scored 0.620892. The trade bar passed. The local run carried no transcript bundle.

Mean score trailed BTC hold and the eligible ETH-only fallback (0.997622 all-history mean). The held-out sample had no scores above 1.05. Binance is a proxy for Solana pool candles, and gaps at the next open can carry losses past exit thresholds.
