# Staged BTC-relative breakout

The bot holds BTC until ETH, SOL or RAY qualifies. It holds one alt at a time and uses data received during the replay. It uses the competition's BTC-quoted closes for signals and mirrors next-open fills for accounting.

## Entries

- Average the latest three log closes. Compare that smoothed price with the highest smoothed close over the previous 12 or 24 hours. A gap resets that asset's signal history.
- Require a positive one-hour return. For a 12-hour setup, require a 3.3% log gain over 12 hours and 1.32% over four hours. For a 24-hour setup, require a 6.27% gain over 24 hours, 1.452% over 12 hours and 0.891% over four hours. The smoothed close must be within 0.35 log percentage points of the applicable high or above it.
- Estimate activity by summing the absolute overlapping one-hour log changes over the last 12 hours, sampled every 15 minutes and divided by four. Require activity of at least 3.5%, a net 12-hour gain of at least 24% of that activity, and mean activity over the last two hours at least 1.4 times mean activity over the preceding ten hours.
- Rank qualifiers by the sum of their 12-hour and four-hour gains at the completed timestamp. The leader can enter on its next line with 20% of equity if its current one-hour return exceeds −0.4%. Its order fills at the following open.

## Sizing and exits

- Add when the smoothed close is up at least 0.3% from the first fill and within 0.3% of the peak, with a positive one-hour return. Estimate liquidation at the current trail, after fees, and limit the add to the largest affordable whole percentage that keeps the projected loss within 1.3% of pre-entry equity. An add must be at least 20% and can use up to 75% of equity.
- The trail follows the peak smoothed close, seeded by the first fill. Its log distance is 1.911% initially and 3.9% after a peak gain of 2.574%. The wider trail gives an established move room to pull back. A marked loss of 0.5% from campaign start forces an exit before that gain, and a 1.48% loss forces an exit after it.
- Once the asset's peak gain reaches 9.5%, also exit when marked equity gives back at least 17% of the best campaign profit and at least 1.1% of starting campaign equity. Bank a surge at a 21% log gain from entry with a 3.5% one-hour gain and then stop entering.
- Take at most two directional positions. Wait three hours after a full exit. A campaign that realizes a loss of more than 0.4% disables further entries. Directional buys end after 263 observed timestamps. Next-open execution can overshoot any exit threshold.

## Eligibility and execution

The bot tracks pending orders, fills, quantities, cash and fee floors with integer pBTC accounting. Buy and sell orders expire if the next scheduled candle for the asset is missing. The bot retries a pending exit on the asset's next line. It ignores quoted high and low, which combine wide pool sample ratios. A three-close average reduces the influence of single noisy closes.

If nothing has filled by observed timestamp 266, the bot starts a 20% ETH round trip. It sends the sale on the buy-fill candle and retries either order after a missing fill. If (g) timestamps went entirely unseen before fallback starts, the remaining segment has (23-g) slots and at most (10-g) missing ETH candles, counting BTC gaps. There are at least (2+g) adjacent ETH pairs. One pair suffices for the buy and another for the sell, including when the pairs share a candle. A buy of 20% of the starting BTC produces positive quantity throughout the legal positive price range.

## Replays

The oldest 300 days of Binance 15-minute spot data were used for selection, with a one-day buffer before the final 99 days. Each of the 38,113 rolling 72-hour windows starts in cash and has fresh signal state. The exact replays use the house integer ledger. The neighborhood replay skips flat steps with constant equity and checks against the house ledger using `verify-fast`.

```sh
node research.mjs neighbors
node research.mjs neighbors noise
node research.mjs exact selected t5 selected:wicks selected:both t5:both
node research.mjs verify-fast
node research.mjs verify-gaps
node research.mjs verify-ladder
```

The noisy archive leaves opens fixed, perturbs each asset close independently by a uniform integer ±3,000 ppm, and widens the high by 2% on 1% of candles and the low by 2% on another 1%. The default xorshift32 seed is `0x17ae62b3`. Closes feed both the bot and the ledger marks. See [SUMMARY.md](SUMMARY.md) for the split results, episode counts and the official DEX practice grade.

## Parameter neighborhood

All 28,513 starts in the first 300 days. The reference is the frozen bot. Each neighbor changes one value.

| Variant | Starts >1.05 / >1.10 / >1.15 / >1.20 | Episodes | P99 | Mean | P10 |
|---|---:|---:|---:|---:|---:|
| selected | 293/192/189/185 | 4/2/1/1 | 1.053976 | 0.993211 | 0.980190 |
| move 3.1% | 279/192/189/185 | 4/2/1/1 | 1.046777 | 0.992731 | 0.976587 |
| move 3.5% | 200/192/189/185 | 3/2/1/1 | 1.008916 | 0.993040 | 0.978054 |
| expansion 1.25x | 293/192/189/185 | 4/2/1/1 | 1.053976 | 0.993129 | 0.980190 |
| expansion 1.55x | 292/192/189/185 | 4/2/1/1 | 1.053653 | 0.993296 | 0.980190 |
| trail 3.6% | 298/191/189/185 | 4/1/1/1 | 1.055049 | 0.993409 | 0.977452 |
| trail 4.2% | 287/191/189/185 | 4/1/1/1 | 1.050492 | 0.993049 | 0.978508 |
| risk 1.2% | 287/191/189/185 | 4/1/1/1 | 1.050383 | 0.993076 | 0.976631 |
| risk 1.4% | 301/191/189/185 | 4/1/1/1 | 1.056034 | 0.993248 | 0.978334 |
| 12h only | 293/192/189/185 | 4/2/1/1 | 1.053976 | 0.993228 | 0.980190 |

Changing the 12-hour threshold moved the number of training starts above 1.05 from 200 to 293. Trail and risk changes usually removed one isolated start above 1.10 while preserving the count above 1.15. A post-selection 12h-only ablation preserved the exceedance and episode counts on all clean splits. The 24h path remains available for a confirmed day-long setup in the final feed.
