# Strategy

The bot starts in BTC and holds at most one altcoin at a time. It uses only
candles already received and measures signals in BTC. A missing candle
interrupts that asset's signal history. Each entry can fill once per replay.

## RAY pullback

Buy RAY with 60% of equity after a large drop in a previously rising market.
Compare the close 16 bars back with the lowest close of the three bars before
the current one. The drop must be at least 3.5 log-percent and 1.25 times the
volatility expected over the duration of the drop. The bot estimates that
volatility from 48 earlier 15-minute returns, using their root mean square and
scaling by the square root of the drop's duration. Over the 48 bars preceding
the reference close, RAY must have gained at least half as much as the drop
and at least 0.6 log-percent.

The current close must recover 16–70% of the drop and rise at least 0.5
log-percent from the previous close. The bot sells after a 2% loss from the
fill, or after six hours. A close 4% above the fill activates a trailing exit
2.3% of the entry price below the highest close since entry.

## Smaller rebound

From observed step 121, while the larger RAY trade has yet to fill, buy SOL or
RAY with 20% of equity if it rebounds while its peer is rising. ETH is the
peer for SOL, and SOL is the peer for RAY. The peer must have risen at least
0.9 log-percent over 72 bars. Measure the drop from the close three bars ago
to the previous candle's low. It must be at least 0.9 log-percent and at least 1.75 times the root mean
square of the 48 returns through the previous close.

The close must recover at least 35% of the previous candle's log-price range
from its low. It must finish in the upper half of its own quoted range, at or
above its open and at or below the close three bars ago. Sell at the first
close at least 2.8% above or 1.2% below the fill, or after 11 hours.

## Eligibility and execution

Discretionary entries stop after step 264. With no fill yet, the bot starts a
20% ETH round trip on the first eligible ETH line at or after step 266. It
asks to sell at the close of the fill candle and retries orders after a
missing next candle. The bot counts distinct timestamps and checks the
expected next timestamp before treating an order as filled.

The kit allows at most five missing BTC and five missing ETH candles in a
graded 288-step window. If (k) wholly absent steps preceded observed step
266, its remaining segment has (23-k) slots and at most (10-k) without
ETH. That guarantees at least two consecutive ETH-to-ETH transitions,
enough for both legs. Cash, fees, quantities and input prices use exact
integer arithmetic. Signal percentages, log returns and volatility use
floating-point calculations. All exits execute at the next scheduled
open when that candle exists, so their price thresholds can be
overshot.
