# BTC Ledger round 11b

**u15b falls short of a clear win over u13.** It wins all three clean metrics and does so on 3/8 fresh seeds against a 6/8 target.

| Input | Seed | u15b mean / P10 / P(>1.20) | u13 mean / P10 / P(>1.20) | u11 mean / P10 / P(>1.20) |
|---|---:|---|---|---|
| Clean | 0 | 0.999411 / 0.984419 / 2.485% | 0.998609 / 0.982592 / 2.441% | 0.996807 / 0.972655 / 2.387% |
| Reused | 707 | 0.998605 / 0.982202 / 2.474% | 0.998460 / 0.981895 / 2.452% | 0.997383 / 0.978519 / 2.387% |
| Reused | 20261211 | 0.999359 / 0.985947 / 2.365% | 0.999132 / 0.986542 / 2.354% | 0.996779 / 0.977223 / 2.289% |
| Reused | 372104 | 0.999607 / 0.988401 / 2.463% | 0.997390 / 0.975098 / 2.452% | 0.996615 / 0.972805 / 2.387% |
| Reused | 17 | 0.998653 / 0.984297 / 2.441% | 0.998421 / 0.984269 / 2.387% | 0.997708 / 0.978509 / 2.343% |
| Reused | 8101 | 0.998830 / 0.985395 / 2.441% | 0.997796 / 0.980555 / 2.430% | 0.991615 / 0.975888 / 0.260% |
| Reused | 256016 | 0.999083 / 0.983829 / 2.474% | 0.997546 / 0.979321 / 2.463% | 0.990357 / 0.977882 / 0.217% |
| Reused | 104729 | 0.999459 / 0.986355 / 2.430% | 0.998850 / 0.982120 / 2.452% | 0.991836 / 0.979911 / 0.195% |
| Reused | 130363 | 0.998404 / 0.979407 / 2.365% | 0.997424 / 0.975611 / 2.333% | 0.997325 / 0.977950 / 2.289% |
| Reused | 667013 | 0.998361 / 0.981342 / 2.365% | 0.996662 / 0.980495 / 2.289% | 0.990144 / 0.976705 / 0.163% |
| Reused seed average | — | 0.998929 / 0.984131 / 2.424% | 0.997964 / 0.980656 / 2.401% | 0.994418 / 0.977266 / 1.392% |
| Fresh | 2216428620 | 0.998873 / 0.986355 / 2.463% | 0.997215 / 0.977724 / 2.463% | 0.995940 / 0.977399 / 2.289% |
| Fresh | 4011433869 | 0.993085 / 0.979238 / 0.282% | 0.992617 / 0.976833 / 0.282% | 0.990031 / 0.974867 / 0.184% |
| Fresh | 3092054876 | 0.998908 / 0.987497 / 2.354% | 0.997979 / 0.982868 / 2.343% | 0.996294 / 0.978703 / 2.300% |
| Fresh | 3577578316 | 0.993489 / 0.984484 / 0.325% | 0.993213 / 0.982267 / 0.304% | 0.991376 / 0.974653 / 0.271% |
| Fresh | 4153793991 | 0.998363 / 0.979300 / 2.398% | 0.998220 / 0.979300 / 2.398% | 0.993020 / 0.979300 / 0.282% |
| Fresh | 2606426631 | 0.999259 / 0.984316 / 2.441% | 0.999284 / 0.984269 / 2.419% | 0.991779 / 0.978752 / 0.206% |
| Fresh | 2230327409 | 0.998427 / 0.979016 / 2.463% | 0.997049 / 0.979016 / 2.463% | 0.997614 / 0.974567 / 2.419% |
| Fresh | 3047177542 | 0.993191 / 0.984200 / 0.347% | 0.992336 / 0.981072 / 0.271% | 0.989455 / 0.972372 / 0.239% |
| Fresh seed average | — | 0.996699 / 0.983051 / 1.634% | 0.995989 / 0.980419 / 1.618% | 0.993189 / 0.976327 / 1.024% |

- u15b beats u13 jointly on 7/9 reused seeds. On fresh seeds, mean improves on 7/8, P10 on 6/8 and the >1.20 rate on 4/8, with 4 ties and 0 losses in the tail rate. Average fresh differences are +0.000710 mean, +0.002632 P10 and +0.016 percentage points in the tail rate.
- Against u11, u15b wins all three clean metrics and posts 9/9 reused and 7/8 fresh joint wins.
- Clean archive maxima are 1.331859, 1.331859 and 1.328763 for u15b, u13 and u11. u15b reaches at least 1.30 on 5/8 fresh seeds. Fresh maxima range from 1.228441 to 1.336602 for u15b and from 1.228441 to 1.336602 for u13.
- The house integer ledger scored 38,113 overlapping 72-hour starts per bot and input, including 9,217 holdout starts. All runs traded with zero rejected orders. The full bots independently reproduced all fresh holdout statistics.
- The clean archive and reused noise informed selection. The fresh seeds were fixed at `2c79537` and first replayed after strategy commit `62a3f5a`. Holdout starts above 1.20 cluster in a single September RAY episode.
- Official `grade-local --driver process` reproduced **995,964,892,688 pBTC** and identical action logs for all three bots. Each had 2 fills, 0 rejections, 0.997980406966 final BTC and 2,019 ppm drawdown.
