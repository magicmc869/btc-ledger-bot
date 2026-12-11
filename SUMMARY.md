# BTC Ledger round 9

**Yes. u13 clearly beats u11 on the clean holdout and all six specified noise seeds, and ties official practice.**
Clean holdout gains are +0.001801 mean, +0.009936 P10 and +5 starts above 1.20. The smallest gains on any input are +0.000713 mean, +0.001439 P10 and +4 starts.

| Seed | Bot | Holdout mean | Holdout P10 | Holdout P(>1.20) | Archive max | April starts >1.20 |
|---:|:---|---:|---:|---:|---:|---:|
| 0 | u13 | 0.998609 | 0.982592 | 2.441% (225) | 1.331859 | 203 |
| 0 | u12 | 0.997229 | 0.976937 | 2.398% (221) | 1.328763 | 200 |
| 0 | u11 | 0.996807 | 0.972655 | 2.387% (220) | 1.328763 | 200 |
| 707 | u13 | 0.998460 | 0.981895 | 2.452% (226) | 1.326778 | 200 |
| 707 | u12 | 0.997600 | 0.978664 | 2.409% (222) | 1.326778 | 196 |
| 707 | u11 | 0.997383 | 0.978519 | 2.387% (220) | 1.326778 | 196 |
| 20261211 | u13 | 0.999132 | 0.986542 | 2.354% (217) | 1.328853 | 201 |
| 20261211 | u12 | 0.997173 | 0.982077 | 2.300% (212) | 1.322752 | 199 |
| 20261211 | u11 | 0.996779 | 0.977223 | 2.289% (211) | 1.322752 | 199 |
| 372104 | u13 | 0.997390 | 0.975098 | 2.452% (226) | 1.330499 | 202 |
| 372104 | u12 | 0.996654 | 0.976705 | 2.409% (222) | 1.330828 | 199 |
| 372104 | u11 | 0.996615 | 0.972805 | 2.387% (220) | 1.330828 | 199 |
| 17 | u13 | 0.998421 | 0.984269 | 2.387% (220) | 1.330851 | 0 |
| 17 | u12 | 0.997968 | 0.977875 | 2.354% (217) | 1.333441 | 0 |
| 17 | u11 | 0.997708 | 0.978509 | 2.343% (216) | 1.337260 | 0 |
| 8101 | u13 | 0.997796 | 0.980555 | 2.430% (224) | 1.338358 | 0 |
| 8101 | u12 | 0.991872 | 0.978980 | 0.260% (24) | 1.241482 | 0 |
| 8101 | u11 | 0.991615 | 0.975888 | 0.260% (24) | 1.237726 | 0 |
| 256016 | u13 | 0.997546 | 0.979321 | 2.463% (227) | 1.326214 | 0 |
| 256016 | u12 | 0.990080 | 0.974372 | 0.217% (20) | 1.228456 | 0 |
| 256016 | u11 | 0.990357 | 0.977882 | 0.217% (20) | 1.228456 | 0 |

Exact house ledger on 38,113 overlapping starts, including 9,217 in the reused holdout. Seed 0 is clean. Every replay traded with zero rejected actions.
u13 keeps April and September above 1.20 on clean data and seeds 707, 20261211 and 372104. All three bots miss April on seeds 17, 8101 and 256016. u13 maxima span 1.326214–1.338358.
The holdout tail gains come from starts within the September episode. Those starts overlap, and the holdout and specified noise seeds informed candidate selection.

8 of 10 one-parameter neighbors beat u11 on all three holdout metrics on all seven inputs. [Strategy and parameter checks](STRATEGY.md)
On three additional noise realizations kept out of selection, u13 beats u11 on all three metrics on 2 of 3 inputs.

Official `grade-local --driver process` gives u13, u12 and u11 identical action logs and **995,964,892,688 pBTC**. Each finished at 0.997980406966 BTC with 0.2019% drawdown, 2 fills and 0 rejections. All repeated runs matched. Local Node 24.22.3, without submission transcripts.
