# BTC Ledger round 12b

**Yes, u16b clearly beats u13 under the round criteria.** It wins all three metrics on clean and 8/8 fresh seeds, with zero tail-rate losses and no practice-score loss. One reused seed has a P10 regression.

Holdout cells give mean / P10 / P(>1.20). Seed averages weight each seed equally.

| Input | u16b | u15b | u15 | u13 |
|---|---|---|---|---|
| Clean | 0.999759 / 0.985077 / 2.506% | 0.999411 / 0.984419 / 2.485% | 0.999415 / 0.984381 / 2.506% | 0.998609 / 0.982592 / 2.441% |
| Reused average (49) | 0.998996 / 0.986177 / 2.303% | 0.998305 / 0.983340 / 2.164% | 0.998109 / 0.985528 / 2.212% | 0.997241 / 0.980156 / 2.136% |
| Fresh 2307099998 | 0.998566 / 0.981762 / 2.419% | 0.998024 / 0.979538 / 2.409% | 0.995858 / 0.976183 / 2.409% | 0.995440 / 0.974629 / 2.354% |
| Fresh 1181941360 | 0.999111 / 0.988600 / 2.409% | 0.998787 / 0.987229 / 2.398% | 0.993279 / 0.985840 / 0.315% | 0.997383 / 0.978711 / 2.343% |
| Fresh 3405204347 | 0.994599 / 0.990003 / 0.315% | 0.994565 / 0.986122 / 0.282% | 0.993909 / 0.986150 / 0.304% | 0.993816 / 0.984381 / 0.260% |
| Fresh 3755688291 | 0.999861 / 0.987516 / 2.506% | 0.999442 / 0.984072 / 2.463% | 0.999925 / 0.988299 / 2.506% | 0.998920 / 0.982890 / 2.441% |
| Fresh 2102230988 | 0.999300 / 0.987254 / 2.474% | 0.998802 / 0.985702 / 2.354% | 0.996700 / 0.980526 / 2.463% | 0.996385 / 0.977312 / 2.354% |
| Fresh 3785302390 | 0.993629 / 0.983567 / 0.315% | 0.993467 / 0.985736 / 0.336% | 0.992699 / 0.983567 / 0.315% | 0.992684 / 0.981780 / 0.304% |
| Fresh 1202459630 | 0.999500 / 0.986126 / 2.495% | 0.999495 / 0.984878 / 2.474% | 0.998016 / 0.983524 / 2.495% | 0.997723 / 0.982797 / 2.474% |
| Fresh 2356231391 | 0.999941 / 0.987498 / 2.506% | 0.994035 / 0.984773 / 0.347% | 0.999856 / 0.988230 / 2.506% | 0.993481 / 0.983508 / 0.336% |
| Fresh average (8) | 0.998063 / 0.986541 / 1.930% | 0.997077 / 0.984756 / 1.633% | 0.996280 / 0.984040 / 1.664% | 0.995729 / 0.980751 / 1.608% |

- Against u13, u16b improves all three metrics jointly on 46/49 reused seeds. Its reused mean / P10 / tail win counts are 49 / 47 / 48. P10 falls by 0.000659 on 20261211 and ties on 2230327409. The tail rate ties on 267592913.
- Fresh joint wins against u13 are 8/8 for u16b, 6/8 for u15b and 7/8 for u15. u16b's fresh average gains against u13 are +0.002334 mean, +0.005790 P10 and +0.322 percentage points in the tail rate.
- On reused seeds 2899239176 and 2639108949, u16b scores above 1.20 on 224 and 223 starts, versus 220 and 216 for u13 and 32 and 30 for u15. The 65 bps first-add brake preserves those rallies alongside the 0.50% entry volatility screen and 45% add follow-through gate.
- The clean archive maximum is 1.331859 for all four. u16b's fresh archive maxima range from 1.234788 to 1.333872. Holdout scores above 1.20 come from one September RAY rally. Noise seeds perturb the same price history.
- The house ledger scored 38,113 overlapping starts per clean and fresh input and bot, including 9,217 holdout starts. Every verified run had fills and zero rejections. Each full bot reproduced a sample of these runs, and the full u16b bot independently replayed every clean and fresh start.
- The eight seeds were fixed at `2db2b96` and first replayed after `7cd816a`. An early-window activity error in the fast evaluator was corrected and the clean and reused comparisons were rerun before opening the fresh seeds.
- Official `grade-local --driver process` gave all four **995,964,892,688 pBTC**, identical action logs, two fills, zero rejections and 2,019 ppm drawdown.
