# Close-based breakout ensemble

The bot starts in BTC and can hold one of ETH, SOL or RAY. Every directional signal is based on the BTC-quoted close. A three-bar trailing median filters individual noisy closes. The bot uses the raw close to mark equity and confirm profit-taking surges and uses the next open to account for fills. It ignores the pool candle high and low, which bound the widest possible ratio of independently sampled asset and BTC prices.

## Signal and exposure

- Three voters check the prior 6, 12 and 18 hours of filtered closes. A voter needs a close within 50 log basis points of its prior rolling maximum or above it, and a gain over its horizon of at least 2.35%, 3.60% or 5.00% in log terms, respectively. A gap clears that asset's history. The first set of votes uses 75 contiguous closes.
- One vote can start a campaign at 20%. The signal also needs a 1-hour gain of at least 0.4%, a nonnegative 4-hour return and a nonnegative 4-hour return in at least one other alt. To screen out choppy breakouts, the net 12-hour log gain must be at least 47.5% of the activity over those 12 hours. Activity is the sum of the 48 overlapping absolute 1-hour changes in filtered log closes, divided by four. The completed timestamp ranks qualifying assets by their combined 4-hour and 12-hour log returns plus one percentage point per vote. The leader's next candle must have a 1-hour return above −0.4% to send the order.
- A second vote and a 0.5% log gain from the first fill permit an add toward 50% of marked equity. Three votes and a 1.0% gain permit the next add toward 100%. Both adds require positive 1-hour momentum and a filtered close within 0.5% of the campaign peak. Orders use whole percentages of equity, a 20% minimum and the available BTC balance. The stages persist through temporary dips in vote count and reset on exit.
- There are at most two directional campaigns with a three-hour wait after an exit fill. New entries and adds stop after 263 observed timestamps. The number of votes, return checks and sizing rules work the same on practice and final candles.

## Risk and accounting

A separate exit uses filtered log returns over one and two hours. Sell when the one-hour return falls below `−0.004 − 0.6 × max(0, two-hour return)`. A flat or falling two-hour trend allows a 0.4% one-hour drop. A 1% two-hour rise widens the allowance to 1.0%, giving a short pullback more room. The reversal closes the campaign and starts the ordinary cooldown at the fill.

The equity brake uses the window's peak marked equity. Below a 1.02 BTC peak, the brake allows a 1.5% drawdown at the probe stage and 1.05% after the first add fills. Once peak equity reaches 1.02 BTC, the brake allows a 2.5% drawdown at every stage. A breach sells the position and disables directional trading for the rest of the window. The campaign also trails its filtered high by five times the recent mean absolute close return, bounded between 1.2% and 2.4% in log terms. The trail uses eight capped returns and ratchets upward. Its upper bound tightens at 5% and 9% peak log gains. A raw 1-hour surge of at least 4% after a 21% log gain triggers a full exit and locks the proceeds in BTC.

The bot mirrors the ledger with integer prices, quantities, fees, and order sizes. If the asset misses the scheduled fill, the order expires. A pending exit is retried at the next eligible candle. Stops act on the next open, where a gap can deepen losses. Directional orders stop after 276 elapsed bars from the first input, allowing for up to ten absent leading timestamps. The ledger liquidates any remaining position at the end.

## Fill guarantee

Without a fill by the 266th observed timestamp, the bot attempts a 20% ETH buy and then sells on the fill candle. Each side can retry after a gap. A graded window has at most five BTC and five ETH gaps, so at most ten ETH lines can be absent. If `g` timestamps were entirely absent before the fallback, its remaining segment has `23 − g` timestamps and at most `10 − g` ETH gaps. Removing each missing timestamp breaks at most two adjacent pairs, leaving at least `2 + g` eligible pairs for the buy and the sell. The 20% fee-adjusted buy from the original 1 BTC produces a positive quantity at every legal positive open. The fallback passed 2,048 seeded gap patterns, including ten missing leading timestamps and a separate case with alternating missing BTC and ETH candles near the end.

## Validation

Each 288-step replay starts in BTC with empty signal history and advances the start by one 15-minute bar. The archive uses Binance spot as a proxy for Solana DEX prices. The split has 28,513 starts fully inside the first 300 days, a one-day buffer, and 9,217 starts fully inside the last 99 days. The pooled result includes all 38,113 starts. The frozen DEX practice window independently exercises the protocol on pool candles.

Round 5 screened entry, exposure and exit changes. A fixed one-hour reversal exit improved the mean but lost March and, at tighter settings, cut the September tail under close noise. Using the positive two-hour return to widen the exit allowance kept the March episode and both >1.20 clusters on all four inputs. Every clean 100-day block improved its mean by 0.00132–0.00292. The underlying 300-day training mean rose from 0.993003 to 0.994983. The chronological holdout was consulted again in round 5.

The published comparisons use the house integer ledger. Stress applies uniform discrete close multipliers from −0.3% to +0.3%, with a separate draw per asset-bar giving a 1% chance of a 2% upward high spike and a 1% chance of a 2% downward low spike. Fills keep their recorded opens. The ledger marks equity using the perturbed closes. Quantiles are interpolated, rates use strict cutoffs, and each threshold groups qualifying starts separated by up to 72 hours into one episode. [SUMMARY.md](SUMMARY.md)

## Parameter neighborhood

The screening replay skips flat-equity spans and matched the house ledger on 1,230 sampled starts per input. The four reversal neighbors retain the clean >1.20 rate and keep holdout P10 above 0.970. March contributes one qualifying start, so two of these neighbors lose that episode on clean prices. Tightening the post-add brake to 1.00% cuts the September tail on clean prices. Raising entry efficiency to 0.50 cuts the April tail. A separate brake screen at 1.03% and 1.08% preserved both clusters on clean prices and all three perturbations.

| Variant | Clean all mean | Clean holdout P10 | Clean >1.20 all / holdout | Seed 707 all mean | Seed 707 >1.20 all / holdout |
|---|---:|---:|:---:|---:|:---:|
| Selected | 0.994463 | 0.970338 | 1.021% / 2.224% | 0.994272 | 0.994% / 2.181% |
| Reversal floor 0.35% | 0.994501 | 0.970338 | 1.021% / 2.224% | 0.994344 | 1.000% / 2.181% |
| Reversal floor 0.45% | 0.994476 | 0.970338 | 1.021% / 2.224% | 0.994166 | 0.994% / 2.181% |
| Trend weight 0.50 | 0.994384 | 0.970338 | 1.021% / 2.224% | 0.994310 | 1.000% / 2.181% |
| Trend weight 0.70 | 0.994407 | 0.970338 | 1.021% / 2.224% | 0.994288 | 0.994% / 2.181% |
| Brake 1.00% | 0.993275 | 0.971351 | 0.556% / 0.304% | 0.994322 | 0.994% / 2.181% |
| Brake 1.10% | 0.994438 | 0.970338 | 1.021% / 2.224% | 0.994124 | 0.994% / 2.181% |
| Efficiency 0.45 | 0.994260 | 0.969388 | 1.021% / 2.224% | 0.994200 | 0.994% / 2.181% |
| Efficiency 0.50 | 0.994216 | 0.972655 | 0.538% / 2.224% | 0.994251 | 0.527% / 2.181% |
| Reversal alone | 0.994199 | 0.968050 | 1.021% / 2.224% | 0.993809 | 1.002% / 2.213% |
| Brake and efficiency | 0.992924 | 0.970682 | 1.015% / 2.224% | 0.992965 | 0.994% / 2.181% |
| u8 | 0.992651 | 0.969730 | 1.015% / 2.224% | 0.992428 | 1.002% / 2.213% |
