# Round 3 BTC Ledger

The selected bot uses 12h and 24h breakouts of smoothed BTC-relative closes, a 20% probe, stop-based adds and a wider trail once the trend advances. Parameters were frozen before the 99-day holdout replay. See [STRATEGY.md](STRATEGY.md).

| Split and bot | P(>1.05) | P(>1.10) | P(>1.15) | P(>1.20) | Max | P99 | Mean | P10 | Episodes |
|---|---:|---:|---:|---:|---:|---:|---:|---:|:---|
| All · u6 | 1.396% | 1.097% | 1.086% | 1.031% | 1.269164 | 1.250269 | 0.992488 | 0.976433 | 8/3/2/2 |
| All · t5 staged | 1.141% | 1.112% | 1.078% | 0.575% | 1.231355 | 1.191676 | 0.993247 | 0.962606 | 4/3/2/2 |
| 99-day holdout · u6 | 2.593% | 2.452% | 2.441% | 2.257% | 1.269164 | 1.256183 | 0.990277 | 0.945615 | 4/1/1/1 |
| 99-day holdout · t5 staged | 2.343% | 2.289% | 2.224% | 0.141% | 1.231355 | 1.191676 | 0.987877 | 0.945577 | 2/1/1/1 |

The exact house ledger scored 38,113 rolling starts and 9,217 holdout starts. Episodes merge qualifying starts separated by up to 72h, independently at each strict cutoff. All clean and stressed u6 windows traded with zero rejected orders.

Distinct >1.05 episodes doubled from 4 to 8 overall and 2 to 4 in holdout. The >1.10 episode counts stayed at 3 and 1. April and September still supplied every >1.15 result. All-history mean fell by 0.000759 and P10 rose by 0.013828. Holdout mean cleared 0.99 and P10 missed the 0.96 target.

## Noisy Binance replays

Independent uniform ±0.3% close noise plus 2% high/low spikes, with fixed opens. Seed A is `0x17ae62b3` and seed B is `0xa063bd21`. Wick-only spikes left the exact u6 reports identical.

| Split, bot and seed | P(>1.05) | P(>1.10) | P(>1.15) | P(>1.20) | Max | P99 | Mean | P10 | Episodes |
|---|---:|---:|---:|---:|---:|---:|---:|---:|:---|
| All · u6 · A | 1.149% | 1.094% | 1.086% | 1.071% | 1.269291 | 1.221718 | 0.992129 | 0.977117 | 8/2/2/2 |
| 99-day holdout · u6 · A | 2.560% | 2.452% | 2.441% | 2.419% | 1.269291 | 1.221718 | 0.990317 | 0.949671 | 4/1/1/1 |
| All · u6 · B | 1.162% | 1.099% | 1.091% | 1.036% | 1.271379 | 1.242500 | 0.992158 | 0.974237 | 7/3/2/2 |
| 99-day holdout · u6 · B | 2.582% | 2.463% | 2.463% | 2.278% | 1.271379 | 1.258487 | 0.989725 | 0.945430 | 3/1/1/1 |
| All · t5 staged · A | 1.131% | 1.128% | 1.102% | 0.590% | 1.231566 | 1.191956 | 0.993353 | 0.969653 | 3/3/2/2 |
| 99-day holdout · t5 staged · A | 2.300% | 2.289% | 2.224% | 0.141% | 1.231566 | 1.191956 | 0.987855 | 0.949288 | 1/1/1/1 |

Across the two seeds, u6 all-history P(>1.05) fell by 0.234–0.247 percentage points and mean fell by 0.000330–0.000359. Holdout P(>1.05) fell by 0.011–0.033 points and mean changed by −0.000552 to +0.000040.

On the 300-day training block, single-parameter neighbors kept P10 at 0.9766–0.9802, mean at 0.9927–0.9934 and 3–4 episodes above 1.05. The second >1.10 episode depended on one qualifying start. [Neighbor table](STRATEGY.md#parameter-neighborhood)

## Official DEX practice grade

Node 22.24.0 `grade-local --driver process` reproduced byte for byte with **988,081,224,091 pBTC** score, 0.994199327819 final BTC, 0.6153% drawdown, two RAY fills and zero rejections. T5 scored 969,132,483,915 pBTC. The trade bar passed. Local prize eligibility lacked transcripts and priced cost.

Binance is a proxy for Solana pool quotes, and overlapping starts can amplify one rally. The 2,048 legal gap replays filled both legs of the ETH fallback.
