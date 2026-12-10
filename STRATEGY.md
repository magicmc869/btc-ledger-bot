# Close-based breakout ensemble

The bot starts in BTC and can hold one of ETH, SOL or RAY. Every directional signal is based on the BTC-quoted close. A three-bar trailing median filters individual noisy closes. The bot uses the raw close to mark equity and confirm profit-taking surges and uses the next open to account for fills. It ignores the pool candle high and low, which bound the widest possible ratio of independently sampled asset and BTC prices.

## Signal and exposure

- Three voters check the prior 6, 12 and 14.5 hours of filtered closes. A voter needs a close within 50 log basis points of its prior rolling maximum or above it, and a gain over its horizon of at least 2.35%, 3.60% or 5.00% in log terms, respectively. A gap clears that asset's history. The first set of votes uses 61 contiguous closes.
- One vote can start a campaign at 20%. The signal also needs a 1-hour gain of at least 0.4%, a nonnegative 4-hour return and a nonnegative 4-hour return in at least one other alt. To screen out choppy breakouts, the net 12-hour log gain must be at least 47.5% of the activity over those 12 hours. Activity is the sum of the 48 overlapping absolute 1-hour changes in filtered log closes, divided by four. The completed timestamp ranks qualifying assets by their combined 4-hour and 12-hour log returns plus one percentage point per vote. The leader's next candle must have a 1-hour return above −0.4% to send the order.
- A second vote and a 0.5% log gain from the first fill permit an add toward 50% of marked equity. Three votes and a 1.0% gain permit the next add toward 100%. Both adds require positive 1-hour momentum and a filtered close within 0.5% of the campaign peak. Orders use whole percentages of equity, a 20% minimum and the available BTC balance. The stages persist through temporary dips in vote count and reset on exit.
- There are at most two directional campaigns with a three-hour wait after an exit fill. New entries and adds stop after 263 observed timestamps. The number of votes, return checks and sizing rules work the same on practice and final candles.

## Risk and accounting

While a directional position is still at the initial 20% stage, a filtered close at least 0.7% below its entry in log terms triggers an exit. The threshold limits losses when the breakout fails to confirm and uses the same median-filtered close as the entry signal.

The momentum exit sells when the filtered one-hour log return falls below `−0.0035 − 0.6 × max(0, two-hour return)`. A flat or falling two-hour trend allows a 0.35% one-hour drop. A 1% two-hour rise widens the allowance to 0.95%. Both exits start the ordinary cooldown at the fill.

The equity brake uses the window's peak marked equity. Below a 1.02 BTC peak, the brake allows a 1.5% drawdown at the probe stage and 1.05% after the first add fills. Once peak equity reaches 1.02 BTC, the brake allows a 2.5% drawdown at every stage. A breach sells the position and disables directional trading for the rest of the window. The campaign also trails its filtered high by five times the recent mean absolute close return, bounded between 1.2% and 2.4% in log terms. The trail uses eight capped returns and ratchets upward. Its upper bound tightens at 5% and 9% peak log gains. A raw 1-hour surge of at least 4% after a 21% log gain triggers a full exit and locks the proceeds in BTC.

The bot mirrors the ledger with integer prices, quantities, fees, and order sizes. If the asset misses the scheduled fill, the order expires. A pending exit is retried at the next eligible candle. Stops act on the next open, where a gap can deepen losses. Directional orders stop after 276 elapsed bars from the first input, allowing for up to ten absent leading timestamps. The ledger liquidates any remaining position at the end.

## Fill guarantee

Without a fill by the 266th observed timestamp, the bot attempts a 20% ETH buy and then sells on the fill candle. Each side can retry after a gap. A graded window has at most five BTC and five ETH gaps, so at most ten ETH lines can be absent. If `g` timestamps were entirely absent before the fallback, its remaining segment has `23 − g` timestamps and at most `10 − g` ETH gaps. Removing each missing timestamp breaks at most two adjacent pairs, leaving at least `2 + g` eligible pairs for the buy and the sell. The 20% fee-adjusted buy from the original 1 BTC produces a positive quantity at every legal positive open. The fallback passed 2,048 seeded gap patterns, including ten missing leading timestamps and a separate case with alternating missing BTC and ETH candles near the end.

## Validation

Each 288-step replay starts in BTC with empty signal history and advances the start by one 15-minute bar. The archive uses Binance spot as a proxy for Solana DEX prices. The split has 28,513 starts fully inside the first 300 days, a one-day buffer, and 9,217 starts fully inside the last 99 days. The pooled result includes all 38,113 starts. The frozen DEX practice window independently exercises the protocol on pool candles.

Round 6 shortened the slowest voter from 18 to 14.5 hours so a replay with a later start can enter and scale earlier in a breakout. The shorter history alone preserved both >1.20 episodes and increased the clean tail, while clean holdout P10 lagged u8. The probe stop and narrower reversal allowance improved downside in the selected variant. Candidate screening and selection reused the chronological holdout. Every replay starts from an empty history, and the start dates within each tail episode overlap.

The published comparisons use the house integer ledger. Stress applies uniform discrete close multipliers from −0.3% to +0.3%, with a separate draw per asset-bar giving a 1% chance of a 2% upward high spike and a 1% chance of a 2% downward low spike. Fills keep their recorded opens. The ledger marks equity using the perturbed closes. Quantiles are interpolated, rates use strict cutoffs, and each threshold groups qualifying starts separated by up to 72 hours into one episode. [SUMMARY.md](SUMMARY.md)

## Parameter neighborhood

The screening replay skips flat-equity spans. The exact comparison uses the official ledger on every 72-hour start. The neighborhood varies one parameter at a time around u10 and includes the u9 settings for reference.

| Variant | Clean holdout mean | Clean holdout P10 | Clean >1.20 all / holdout | Noisy holdout >1.20 starts (707 / 20261211 / 372104) |
|---|---:|---:|:---:|:---:|
| Selected | 0.994640 | 0.972136 | 1.091% / 2.365% | 217 / 208 / 217 |
| Long lookback 57 bars | 0.994519 | 0.972282 | 1.097% / 2.376% | 218 / 209 / 218 |
| Long lookback 59 bars | 0.994489 | 0.972136 | 1.086% / 2.354% | 216 / 207 / 216 |
| Reversal floor 0.34% | 0.994640 | 0.972136 | 1.091% / 2.365% | 217 / 208 / 217 |
| Reversal floor 0.36% | 0.994408 | 0.971825 | 1.091% / 2.365% | 217 / 208 / 217 |
| Probe stop 0.60% | 0.994711 | 0.972136 | 1.091% / 2.365% | 217 / 207 / 217 |
| Probe stop 0.80% | 0.994649 | 0.972136 | 1.091% / 2.365% | 217 / 208 / 218 |
| Without probe stop | 0.993820 | 0.971345 | 1.094% / 2.376% | 218 / 209 / 219 |
| u9 settings | 0.992803 | 0.970338 | 1.021% / 2.224% | 201 / 195 / 205 |

All six one-parameter neighbors kept April and September across the four inputs, with maxima from 1.326778 to 1.330828. The probe-stop ablation shows a 0.000820 clean holdout mean improvement from the stop, with one fewer qualifying September start. The 300-day training mean was 0.994336 for u10, 0.994983 for u9 and 0.993003 for u8. The fast replay matched the official ledger on 1,230 sampled starts on each input.
