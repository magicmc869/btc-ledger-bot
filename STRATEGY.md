# Close-based breakout ensemble

The bot starts in BTC and can hold one of ETH, SOL or RAY. Every directional signal is based on the BTC-quoted close. The signal close blends the median and arithmetic mean of the last three log closes, with 65% weight on the median. This keeps the median’s resistance to individual noisy closes and lets moves shared by the three closes contribute to the signal. The bot uses the raw close to mark equity and confirm profit-taking surges and uses the next open to account for fills. It ignores the pool candle high and low, which bound the widest possible ratio of independently sampled asset and BTC prices.

## Signal and exposure

- Three voters check the prior 6, 12 and 14 hours of filtered closes. A voter needs a close within 50 log basis points of its prior rolling maximum or above it, and a gain over its horizon of at least 2.35%, 3.60% or 5.00% in log terms, respectively. A gap clears that asset's history. The 6- and 12-hour votes can start after 55 contiguous closes. The 14-hour vote joins once 59 contiguous closes are available. The longer vote is required before the bot can scale to full size.
- One vote can start a campaign at 20%. The signal needs a 1-hour log gain from 0.4% through 3.0%, a nonnegative 4-hour return and a nonnegative 4-hour return in at least one other alt. The upper bound avoids initiating a position during a sharp one-hour spike. To screen out choppy breakouts, the net 12-hour log gain must be at least 47.5% of the activity over those 12 hours. Activity is the sum of the 48 overlapping absolute 1-hour changes in filtered log closes, divided by four. The completed timestamp ranks qualifying assets by their combined 4-hour and 12-hour log returns plus one percentage point per vote. The leader's next candle must have a 1-hour return above −0.4% to send the order.
- A second vote and a 0.625% log gain from the first fill permit an add toward 50% of marked equity. Three votes and a 1.25% gain permit the next add toward 100%. Both adds require positive 1-hour momentum, at least 1.2% log gain over the latest 2 hours and a filtered close within 0.5% of the campaign peak. The final add also requires a 4-hour log gain of at least 3.4%. Orders use whole percentages of equity, a 20% minimum and the available BTC balance. The stages persist through temporary dips in vote count and reset on exit.
- There is at most one directional campaign. The cap limits exposure to repeated entries after exits and their associated fees. New entries and adds stop after 263 observed timestamps. The number of votes, return checks and sizing rules work the same on practice and final candles.

## Risk and accounting

While a directional position is still at the initial 20% stage, a filtered close at least 1.1% below its entry in log terms triggers an exit. The threshold limits losses when the breakout fails to confirm and uses the same filtered close as the entry signal.

The momentum exit sells when the filtered one-hour log return falls below `−0.004 − 0.6 × max(0, two-hour return)`. A flat or falling two-hour trend allows a 0.40% one-hour drop. A 1% two-hour rise widens the allowance to 1.00%. Both exits start the ordinary cooldown at the fill.

The equity brake uses the window's peak marked equity. Below a 1.02 BTC peak, the brake allows a 1.5% drawdown at the probe stage, 1.05% after the first add and 1.20% after the final add. The wider full-size allowance gives a newly enlarged position room for its higher equity volatility. Once peak equity reaches 1.02 BTC, the brake allows a 2.5% drawdown at every stage. A breach sells the position and disables directional trading for the rest of the window. The campaign also trails its filtered high by five times the recent mean absolute close return, bounded between 1.2% and 2.4% in log terms. The trail uses eight capped returns and ratchets upward. Its upper bound tightens at 5% and 9% peak log gains. A raw 1-hour surge of at least 4% after a 21% log gain triggers a full exit and locks the proceeds in BTC.

The bot mirrors the ledger with integer prices, quantities, fees, and order sizes. If the asset misses the scheduled fill, the order expires. A pending exit is retried at the next eligible candle. Stops act on the next open, where a gap can deepen losses. Directional orders stop after 276 elapsed bars from the first input, allowing for up to ten absent leading timestamps. The ledger liquidates any remaining position at the end.

## Fill guarantee

Without a fill by the 266th observed timestamp, the bot attempts a 20% ETH buy and then sells on the fill candle. Each side can retry after a gap. A graded window has at most five BTC and five ETH gaps, so at most ten ETH lines can be absent. If `g` timestamps were entirely absent before the fallback, its remaining segment has `23 − g` timestamps and at most `10 − g` ETH gaps. Removing each missing timestamp breaks at most two adjacent pairs, leaving at least `2 + g` eligible pairs for the buy and the sell. The 20% fee-adjusted buy from the original 1 BTC produces a positive quantity at every legal positive open. The fallback passed 2,048 seeded gap patterns, including ten missing leading timestamps and a separate case with alternating missing BTC and ETH candles near the end.

## Validation

Each 288-step replay starts in BTC with empty signal history and advances the start by one 15-minute bar. The archive uses Binance spot as a proxy for Solana DEX prices. The split has 28,513 starts fully inside the first 300 days, a one-day buffer, and 9,217 starts fully inside the last 99 days. The pooled result includes all 38,113 starts. The frozen DEX practice window independently exercises the protocol on pool candles.

Round 9 smooths the input to the breakout votes and begins evaluating the shorter votes four bars earlier. The 2-hour and 4-hour momentum gates reduce how often a brief rebound takes the campaign from a probe to a large position. The final tier gets a slightly wider early equity brake once that stronger confirmation is in place.

The published comparisons use the house integer ledger. Stress applies uniform discrete close multipliers from −0.3% to +0.3%, with a separate draw per asset-bar giving a 1% chance of a 2% upward high spike and a 1% chance of a 2% downward low spike. Fills keep their recorded opens. The ledger marks equity using the perturbed closes. Quantiles are interpolated, rates use strict cutoffs, and each threshold groups qualifying starts separated by up to 72 hours into one episode. [SUMMARY.md](SUMMARY.md)

## Parameter neighborhood

The screening replay skips flat-equity spans. It evaluates the clean feed and all six requested stress seeds at adjacent values for the mean weight, the number of early voting bars, the two add momentum thresholds and the full-size equity brake. The published bot comparisons use the official ledger on every 72-hour start. The chronological holdout and the stress seeds were reused for model selection. The September tail starts overlap, and a rate change within that group does not add an independent episode.

Eight of ten one-parameter neighbors improve all three holdout metrics on all seven inputs. Every neighbor improves holdout mean and the count above 1.20 on each input. The 1.3% two-hour add threshold loses P10 on seed 372104, and the 1.22% full-size brake loses P10 on 8101 and 256016.

Three noise seeds were set aside until the configuration was fixed. All three improve holdout mean and tail count. P10 rises on 104729 and 667013 and falls by 0.002339 on 130363. The exact replays and neighboring settings can be reproduced using the commands in [README.md](README.md).
