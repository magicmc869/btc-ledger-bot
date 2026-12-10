# Close-based breakout ensemble

The bot starts in BTC and can hold one of ETH, SOL or RAY. Every directional signal is based on the BTC-quoted close. A three-bar trailing median filters individual noisy closes. The bot uses the raw close to mark equity and confirm profit-taking surges and uses the next open to account for fills. It ignores the pool candle high and low, which bound the widest possible ratio of independently sampled asset and BTC prices.

## Signal and exposure

- Three voters check the prior 6, 12 and 18 hours of filtered closes. A voter needs a close within 50 log basis points of its prior rolling maximum or above it, and a gain over its horizon of at least 2.35%, 3.60% or 5.00% in log terms, respectively. A gap clears that asset's history. The first set of votes uses 75 contiguous closes.
- One vote can start a campaign at 20%. The signal also needs a 1-hour gain of at least 0.4%, a nonnegative 4-hour return and a nonnegative 4-hour return in at least one other alt. The completed timestamp ranks qualifying assets by their combined 4-hour and 12-hour log returns plus one percentage point per vote. The leader's next candle must have a 1-hour return above −0.4% to send the order.
- A second vote and a 0.5% log gain from the first fill permit an add toward 50% of marked equity. Three votes and a 1.0% gain permit the next add toward 100%. Both adds require positive 1-hour momentum and a filtered close within 0.5% of the campaign peak. Orders use whole percentages of equity, a 20% minimum and the available BTC balance. The stages persist through temporary dips in vote count and reset on exit.
- There are at most two directional campaigns with a three-hour wait after an exit fill. New entries and adds stop after 263 observed timestamps. The number of votes, return checks and sizing rules work the same on practice and final candles.

## Risk and accounting

The equity brake starts at 1.5% below the window's marked equity high. It allows 2.5% once peak equity reaches 1.02 BTC. A breach sells the position and disables directional trading for the rest of the window. The campaign also trails its filtered high by five times the recent mean absolute close return, bounded between 1.2% and 2.4% in log terms. The trail uses eight capped returns and ratchets upward. Its upper bound tightens at 5% and 9% peak log gains. A raw 1-hour surge of at least 4% after a 21% log gain triggers a full exit and locks the proceeds in BTC.

The bot mirrors the ledger with integer prices, quantities, fees, and order sizes. If the asset misses the scheduled fill, the order expires. A pending exit is retried at the next eligible candle. Stops act on the next open, where a gap can deepen losses. Directional orders stop after 276 elapsed bars from the first input, allowing for up to ten absent leading timestamps. The ledger liquidates any remaining position at the end.

## Fill guarantee

Without a fill by the 266th observed timestamp, the bot attempts a 20% ETH buy and then sells on the fill candle. Each side can retry after a gap. A graded window has at most five BTC and five ETH gaps, so at most ten ETH lines can be absent. If `g` timestamps were entirely absent before the fallback, its remaining segment has `23 − g` timestamps and at most `10 − g` ETH gaps. Removing each missing timestamp breaks at most two adjacent pairs, leaving at least `2 + g` eligible pairs for the buy and the sell. The 20% fee-adjusted buy from the original 1 BTC produces a positive quantity at every legal positive open. The fallback passed 2,048 seeded gap patterns, including ten missing leading timestamps and a separate case with alternating missing BTC and ETH candles near the end.

## Validation

The oldest 300 days supplied 28,513 fresh-state rolling windows for selection, followed by a one-day gap and a 99-day chronological holdout. The training screens compared lookbacks, vote and price gates, and stops using clean and independently perturbed inputs. The selected 6/12/18-hour family retained its training tail across nearby settings. An initial replay exposed a held-out downside shortfall, which motivated a tighter early equity brake. Its thresholds were screened on the original training slice with perturbation seeds 1729 and 5731. The round-2 holdout is therefore a reused chronological check.

Published runs use the house integer ledger and all 38,113 rolling starts. The stress inputs apply seeded uniform close multipliers from −0.3% to +0.3% and use a separate draw per asset-bar with a 1% chance of a 2% upward high spike and a 1% chance of a 2% downward low spike. Fills keep their recorded opens. Test seeds 707 and 20261211 were separate from parameter selection. The stress test checks sensitivity to changed close marks and signals, and the frozen practice replay checks actual DEX pool candles. See [SUMMARY.md](SUMMARY.md) for the outcomes and episode counts.
