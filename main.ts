import { writeSync } from 'node:fs';
import { createInterface } from 'node:readline';

const STEP_MS = 15 * 60_000;
const UNIT = 1_000_000_000_000n;
const HOLD = '{"action":"hold"}';
const SELL_ALL = '{"action":"sell","pct":100}';
const FALLBACK_STEP = 266;
const LAST_SIGNAL_STEP = 264;
const FIRST_REBOUND_STEP = 121;

const REBOUND = {
  pct: 20, lookback: 3, peerLookback: 72, peerGain: 0.009,
  minShock: 0.009, volatilityMultiple: 1.75, recovery: 0.35,
  stop: 0.012, target: 0.028, trailing: 0, bars: 44,
} as const;
const RAY_PULLBACK = {
  pct: 60, lookback: 16, priorLookback: 48, trendRatio: 0.5,
  minShock: 0.035, volatilityMultiple: 1.25, turn: 0.005,
  stop: 0.020, target: 0.04, trailing: 0.023, bars: 24,
} as const;
const FALLBACK = { pct: 20, stop: 0, target: 0, trailing: 0, bars: 1 } as const;

const VOL_BARS = 48;
const HISTORY_CAPACITY = 128;

type Asset = 'ETH' | 'SOL' | 'RAY';
type Candle = { asset: Asset; t: number; open: string; high: string; low: string; close: string };
type Plan = typeof REBOUND | typeof RAY_PULLBACK | typeof FALLBACK;
type Order =
  | { action: 'buy'; asset: Asset; t: number; spend: bigint; plan: Plan }
  | { action: 'sell'; asset: Asset; t: number };
type Position = {
  asset: Asset;
  open: bigint;
  quantity: bigint;
  t: number;
  best: bigint;
  plan: Plan;
};

function afterFee(value: bigint): bigint {
  return value * 9_970n / 10_000n;
}

function logPrice(price: bigint): number {
  return Math.log(Number(price));
}

class History {
  t = -1;
  length = 0;
  lastLow = 0n;
  lastHigh = 0n;
  low = 0n;
  high = 0n;
  private readonly closes = new Float64Array(HISTORY_CAPACITY);
  private readonly varianceSums = new Float64Array(HISTORY_CAPACITY);

  push(t: number, high: bigint, low: bigint, close: bigint): void {
    if (t !== this.t + STEP_MS) this.length = 0;
    const slot = this.length % HISTORY_CAPACITY;
    const current = logPrice(close);
    const move = this.length > 0 ? current - this.close(0) : 0;
    const earlierVariance = this.length > 0 ? this.variance(0) : 0;
    this.closes[slot] = current;
    this.varianceSums[slot] = earlierVariance + move * move;
    this.lastLow = this.low;
    this.lastHigh = this.high;
    this.low = low;
    this.high = high;
    this.t = t;
    this.length++;
  }

  close(age: number): number {
    return this.closes[(this.length - 1 - age) % HISTORY_CAPACITY];
  }

  rms(age: number): number {
    return Math.sqrt(Math.max(0, this.variance(age) - this.variance(age + VOL_BARS)) / VOL_BARS);
  }

  private variance(age: number): number {
    return this.varianceSums[(this.length - 1 - age) % HISTORY_CAPACITY];
  }
}

function isRebound(series: History, peer: History, open: bigint): boolean {
  const rule = REBOUND;
  if (series.length <= rule.lookback + Math.max(rule.peerLookback, VOL_BARS) ||
      peer.t !== series.t || peer.length <= rule.peerLookback ||
      series.lastLow <= 0n || series.low <= 0n) return false;

  if (peer.close(0) - peer.close(rule.peerLookback) < rule.peerGain) return false;
  const current = series.close(0);
  const anchor = series.close(rule.lookback);
  const previousLow = logPrice(series.lastLow);
  const previousRange = logPrice(series.lastHigh) - previousLow;
  const currentLow = logPrice(series.low);
  const currentRange = logPrice(series.high) - currentLow;
  return anchor - previousLow >= Math.max(rule.minShock, rule.volatilityMultiple * series.rms(1)) &&
    current - previousLow >= rule.recovery * previousRange &&
    current - currentLow >= currentRange / 2 &&
    current <= anchor && current >= logPrice(open);
}

function isRayPullback(series: History): boolean {
  const rule = RAY_PULLBACK;
  if (series.length <= rule.lookback + Math.max(rule.priorLookback, VOL_BARS)) return false;
  let troughAge = 1;
  for (let age = 2; age <= 3; age++) {
    if (series.close(age) < series.close(troughAge)) troughAge = age;
  }
  const anchor = series.close(rule.lookback);
  const trough = series.close(troughAge);
  const drop = anchor - trough;
  const volatility = series.rms(rule.lookback) * Math.sqrt(rule.lookback - troughAge);
  if (drop < Math.max(rule.minShock, rule.volatilityMultiple * volatility) || drop > 0.12) return false;

  const priorGain = anchor - series.close(rule.lookback + rule.priorLookback);
  const recovery = series.close(0) - trough;
  return priorGain >= Math.max(0.006, rule.trendRatio * drop) &&
    recovery >= 0.16 * drop && recovery <= 0.70 * drop &&
    series.close(0) - series.close(1) >= rule.turn;
}

export class Trader {
  private t = -1;
  private step = 0;
  private cash = UNIT;
  private traded = false;
  private usedRebound = false;
  private usedPullback = false;
  private lastExit = -1;
  private pending: Order | null = null;
  private position: Position | null = null;
  private readonly history = { ETH: new History(), SOL: new History(), RAY: new History() };

  decide(asset: Asset, t: number, open: bigint, close: bigint, high: bigint, low: bigint): string {
    if (t !== this.t) {
      this.t = t;
      this.step++;
    }
    this.reconcile(asset, t, open);
    this.history[asset].push(t, high, low, close);

    if (this.pending) return HOLD;
    if (this.position) {
      if (asset !== this.position.asset || !this.shouldExit(this.position, t, close)) return HOLD;
      this.pending = { action: 'sell', asset, t };
      return SELL_ALL;
    }
    if (this.lastExit === t) return HOLD;
    if (this.step >= FALLBACK_STEP && !this.traded && asset === 'ETH') {
      return this.buy(asset, t, FALLBACK);
    }

    if (asset === 'ETH' || this.step > LAST_SIGNAL_STEP) return HOLD;
    const series = this.history[asset];
    if (asset === 'RAY' && !this.usedPullback && isRayPullback(series)) return this.buy(asset, t, RAY_PULLBACK);
    const peer = this.history[asset === 'SOL' ? 'ETH' : 'SOL'];
    if (this.step >= FIRST_REBOUND_STEP && !this.usedRebound && !this.usedPullback && isRebound(series, peer, open)) {
      return this.buy(asset, t, REBOUND);
    }
    return HOLD;
  }

  private buy(asset: Asset, t: number, plan: Plan): string {
    this.pending = { action: 'buy', asset, t, spend: this.cash * BigInt(plan.pct) / 100n, plan };
    return `{"action":"buy","pct":${plan.pct}}`;
  }

  private reconcile(asset: Asset, t: number, open: bigint): void {
    const order = this.pending;
    if (!order) return;
    const fillTime = order.t + STEP_MS;
    if (t > fillTime) this.pending = null;
    if (t !== fillTime || asset !== order.asset) return;

    this.pending = null;
    if (order.action === 'sell') {
      const position = this.position!;
      this.cash += afterFee(position.quantity * open / UNIT);
      this.position = null;
      this.lastExit = t;
      return;
    }
    const quantity = afterFee(order.spend) * UNIT / open;
    if (quantity === 0n) return;
    this.cash -= order.spend;
    this.position = { asset, open, quantity, t, best: open, plan: order.plan };
    this.traded = true;
    if (order.plan === REBOUND) this.usedRebound = true;
    if (order.plan === RAY_PULLBACK) this.usedPullback = true;
  }

  private shouldExit(position: Position, t: number, close: bigint): boolean {
    const { plan, open } = position;
    if (t - position.t >= (plan.bars - 1) * STEP_MS) return true;
    if (close > position.best) position.best = close;
    const move = Number(close - open) / Number(open);
    if (move <= -plan.stop) return true;
    if (plan.trailing === 0) return move >= plan.target;
    const peakMove = Number(position.best - open) / Number(open);
    return peakMove >= plan.target && Number(position.best - close) / Number(open) >= plan.trailing;
  }
}

if (import.meta.main) {
  const trader = new Trader();
  const input = createInterface({ input: process.stdin, crlfDelay: Infinity });
  input.on('line', (line) => {
    const { asset, t, open, close, high, low }: Candle = JSON.parse(line);
    const answer = trader.decide(asset, t, BigInt(open), BigInt(close), BigInt(high), BigInt(low));
    writeSync(1, answer + '\n');
  });
}
