# Volatility-regime breakout

The bot starts in BTC. It reads integer pBTC open, high, low and close prices and tracks each alt's log prices separately. An asset needs 64 contiguous intervals of history. A missing candle restarts its signal warmup. The rolling true range is the maximum of log high minus log low and the two distances from the previous close.

## Entries and scaling

- A signal needs an eight-bar average true range at least 1.25 times the preceding 56-bar average. The close must be within 25 log basis points of, or above, the high of the previous 24 candles. The BTC-relative log returns must be at least 4.5% over 12 hours and 1.8% over four hours, with a positive one-hour return.
- Rank the assets on their completed timestamp by the sum of their four- and 12-hour returns. On the leader's next line, send a 20% buy if its one-hour return still exceeds −0.4%. The order fills at the following open, as required by the ledger.
- Add 30% of current equity after a 0.5% log gain from the first fill. Spend the largest affordable whole percentage of equity after a 1.0% gain. Each add requires a positive one-hour return and a close within 0.3% of the trade's peak. The minimum add is 20% of equity. The portfolio holds one alt at a time and can start at most two positions, with at least three hours between an exit fill and a new entry decision.

## Exits and fill accounting

- The chandelier follows the highest close, seeded with the first fill. Its distance is 3.3 times the recent average true range, bounded initially by 1.4% and 2.3% in log terms. Peak gains of 5% and 9% shrink the cap by factors of 0.76 and 0.58. The stop can only rise. A 3% drawdown at a close from the portfolio's marked equity peak also triggers an exit and disables directional entries.
- A four-bar surge of at least 4% when the asset is already up at least 21% in log terms from the first fill triggers a profit exit and disables directional entries. A sell targets the next interval's open. An open gap or a sharp close-to-close decline can exceed the stop distance.
- The bot mirrors its own orders using integer pBTC and quantity arithmetic, including fee floors, pending order expiry and sell rounding. Signal calculations use floating-point log prices after exact integer parsing. If a sell loses its next candle, the bot reissues it on the next line for that asset.
- After 265 observed timestamps, if no trade has filled, the bot sends a 20% ETH buy and sells the ETH as soon as the buy fills. It retries each order if the next ETH candle is absent. At most ten ETH candles can be absent in a graded 288-step replay, counting five missing BTC candles and five missing ETH candles. If there were (g) entirely unobserved timestamps before the fallback, the remaining segment has (23-g) timestamps and at most (10-g) ETH gaps. Even if each gap breaks two adjacent pairs, at least (2+g) adjacent ETH pairs remain. The first buys and the next sells, including when the pairs share a candle. A buy of 20% of the untouched 1 BTC produces positive quantity at any legal positive wire price.

## Training and validation

Selection used the oldest 300 days in the Binance archive, from November 5, 2025 at 22:15 UTC to September 1, 2026 at 22:15 UTC. The next day was left between training and the latest 99-day holdout. Every rolling 288-step window started with fresh state and 1 BTC. Selection emphasized 1.10, 1.15 and 1.20 exceedances and the number of separate clusters. Position sizing and typical losses broke near ties in the tail. The locked policy was replayed independently through the house ledger.

| Training check, 28,513 starts | >1.10 | >1.15 | >1.20 | P10 |
|---|---:|---:|---:|---:|
| Selected staged breakout | 213 | 206 | 206 | 0.98218 |
| Initial 50% breakout | 219 | 216 | 212 | 0.96683 |
| Initial 100% breakout | 219 | 216 | 212 | 0.95280 |
| Strongest-alt ride | 219 | 216 | 212 | 0.95047 |
| Staged breakout with peer confirmation | 213 | 206 | 206 | 0.98751 |
| Staged breakout with profit exit disabled | 171 | 0 | 0 | 0.98218 |

The direct strongest-alt variant buys the leader at 100% after a 5% 12-hour log gain. It uses the same positive short-horizon filter, allows a close within 1.2% of the high, and requires no range expansion. It retains the chandelier, drawdown brake and surge exit. The staged policy takes less initial exposure and preserves most of the training tail. A peer filter kept the same training tail while improving p10. The chosen entry uses each asset's own regime so an isolated breakout can qualify.

Moving the 12-hour gate from 4.5% to 4% or 5%, the profit trigger from 21% to 20% or 22%, the trail cap from 2.3% to 2.0% or 2.7%, or the brake from 3% to 2.5% or 3.5% individually preserved all 206 training starts above 1.20. An expansion gate of 1.15 preserved all 206 and 1.35 preserved 168. Changing the first add from 0.5% to 0.3%, 0.6% or 0.8% produced 212, 206 or 199 starts above 1.20. Those starts share one market episode.
