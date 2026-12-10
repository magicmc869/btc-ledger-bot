import { writeSync } from 'node:fs';
import { createInterface } from 'node:readline';
import { fileURLToPath } from 'node:url';

export const ASSETS = ['ETH', 'SOL', 'RAY'] as const;
type Asset = typeof ASSETS[number];
type WireCandle = { asset: Asset; t: number; open: string; close: string };

export const STEP_MS = 900_000;
export const WARMUP = 51;
export const DAY_SIGNAL_STEP = 100;
export const FALLBACK_STEP = 266;
const LAST_ENTRY = FALLBACK_STEP - 3;
const SCALE = 1_000_000_000_000n;
const HOLD = '{"action":"hold"}';
const SELL = '{"action":"sell","pct":100}';

export type Config = {
  move: number;
  expansion: number;
  activity: number;
  allowance: number;
  trail: number;
  riskBps: number;
};

export const CONFIG: Config = {
  move: 0.033,
  expansion: 1.4,
  activity: 0.035,
  allowance: 0.0035,
  trail: 0.039,
  riskBps: 130,
};

type Feature = {
  close: number;
  r4: number;
  r16: number;
  r48: number;
  r96: number;
  activity: number;
  expansion: number;
  high48: number;
  high96: number;
};

const SMOOTH = 3;
const RING = 128;

export class History {
  private time = -Infinity;
  private count = 0;
  private raw = new Float64Array(SMOOTH);
  private prices = new Float64Array(RING);
  private path = new Float64Array(RING);
  private distance = 0;
  private channels = [48, 96].map(width => ({ width, queue: new Int32Array(RING), head: 0, tail: 0 }));

  push(t: number, close: number): Feature | undefined {
    if (t !== this.time + STEP_MS) {
      this.count = 0;
      this.distance = 0;
      for (const channel of this.channels) channel.head = channel.tail = 0;
    }
    this.time = t;
    this.raw[this.count++ % SMOOTH] = close;
    if (this.count < SMOOTH) return;
    const now = (this.raw[0] + this.raw[1] + this.raw[2]) / SMOOTH;
    const n = this.count - SMOOTH;
    const slot = n % RING;
    const back = (bars: number) => (n + RING - bars) % RING;

    // Integer increments make the rolling sums independent of where replay began.
    if (n >= 4) this.distance += Math.round(1e7 * Math.abs(now - this.prices[back(4)]));
    let feature: Feature | undefined;
    if (n >= WARMUP) {
      const short = this.distance - this.path[back(8)];
      const long = this.distance - this.path[back(48)];
      const [halfDay, day] = this.channels;
      feature = {
        close: now,
        r4: now - this.prices[back(4)],
        r16: now - this.prices[back(16)],
        r48: now - this.prices[back(48)],
        r96: n >= 96 ? now - this.prices[back(96)] : -Infinity,
        activity: long / 4e7,
        expansion: 5 * short / Math.max(1, long - short),
        high48: this.prices[halfDay.queue[halfDay.head % RING] % RING],
        high96: this.prices[day.queue[day.head % RING] % RING],
      };
    }

    // The queue front is the maximum of the previous closes in that channel.
    for (const channel of this.channels) {
      const { queue, width } = channel;
      while (channel.tail > channel.head && this.prices[queue[(channel.tail - 1) % RING] % RING] <= now) {
        channel.tail--;
      }
      queue[channel.tail++ % RING] = n;
      if (queue[channel.head % RING] <= n - width) channel.head++;
    }
    this.prices[slot] = now;
    this.path[slot] = this.distance;
    return feature;
  }
}

export function choose(features: readonly (Feature | undefined)[], cfg: Config, hasDay: boolean): Asset | undefined {
  let best: Asset | undefined;
  let bestStrength = -Infinity;
  for (let i = 0; i < ASSETS.length; i++) {
    const f = features[i];
    if (!f || f.r4 <= 0 || f.activity < cfg.activity || f.r48 < 0.24 * f.activity
      || f.expansion < cfg.expansion) continue;
    const halfDay = f.r48 >= cfg.move && f.r16 >= 0.4 * cfg.move
      && f.close >= f.high48 - cfg.allowance;
    const day = hasDay && f.r96 >= 1.9 * cfg.move && f.r48 >= 0.44 * cfg.move
      && f.r16 >= 0.27 * cfg.move && f.close >= f.high96 - cfg.allowance;
    if (!halfDay && !day) continue;
    const strength = f.r48 + f.r16;
    if (strength > bestStrength) {
      best = ASSETS[i];
      bestStrength = strength;
    }
  }
  return best;
}

type Position = {
  asset: Asset;
  amount: bigint;
  entry: number;
  peak: number;
  start: bigint;
  peakEquity: bigint;
  fallback: boolean;
  exiting: boolean;
};

type Order = { asset: Asset; time: number } & (
  { side: 'buy'; spend: bigint; fallback: boolean } | { side: 'sell'; amount: bigint }
);

function feeAdjusted(amount: bigint): bigint {
  return amount * 997n / 1000n;
}

export class Portfolio {
  cash = SCALE;
  position?: Position;
  order?: Order;
  trades = 0;
  private locked = false;
  private campaigns = 0;
  private resume = -Infinity;
  private readonly config: Config;

  constructor(config = CONFIG) {
    this.config = config;
  }

  expire(t: number) {
    if (this.order && t > this.order.time + STEP_MS) this.order = undefined;
  }

  private settle(asset: Asset, t: number, open: bigint) {
    const order = this.order;
    if (order?.asset !== asset || t !== order.time + STEP_MS) return;
    this.order = undefined;
    if (order.side === 'sell') {
      const p = this.position!;
      this.cash += feeAdjusted(order.amount * open / SCALE);
      p.amount -= order.amount;
      if (p.amount === 0n) {
        this.position = undefined;
        if (this.cash * 10_000n < p.start * 9960n) this.locked = true;
        this.resume = t + 12 * STEP_MS;
      }
    } else {
      const amount = feeAdjusted(order.spend) * SCALE / open;
      if (amount === 0n) return;
      if (this.position) {
        this.position.amount += amount;
      } else {
        const entry = Math.log(Number(open));
        this.position = { asset, amount, entry, peak: entry, start: this.cash,
          peakEquity: this.cash, fallback: order.fallback, exiting: false };
        if (!order.fallback) this.campaigns++;
      }
      this.cash -= order.spend;
    }
    this.trades++;
  }

  private buy(asset: Asset, t: number, pct: number, equity: bigint, fallback = false) {
    this.order = { asset, time: t, side: 'buy', spend: equity * BigInt(pct) / 100n, fallback };
    return '{"action":"buy","pct":' + pct + '}';
  }

  entryTime(): number {
    return this.locked || this.campaigns >= 2 ? Infinity : this.resume;
  }

  decide(asset: Asset, t: number, open: bigint, close: bigint, feature: Feature | undefined,
    leader: Asset | undefined, observed: number, last: boolean): string {
    this.expire(t);
    this.settle(asset, t, open);
    if (last || this.order) return HOLD;

    const p = this.position;
    const cfg = this.config;
    if (!p) {
      if (!this.trades && observed >= FALLBACK_STEP && asset === 'ETH') {
        return this.buy(asset, t, 20, this.cash, true);
      }
      if (observed <= LAST_ENTRY && t >= this.entryTime() && leader === asset
        && feature && feature.r4 > -0.004) {
        return this.buy(asset, t, 20, this.cash);
      }
      return HOLD;
    }

    if (p.asset !== asset) return HOLD;
    const equity = this.cash + p.amount * close / SCALE;
    if (equity > p.peakEquity) p.peakEquity = equity;
    const logClose = feature?.close ?? Math.log(Number(close));
    p.peak = Math.max(p.peak, logClose);
    const gain = p.peak - p.entry;
    const proven = gain >= cfg.trail * 0.66;
    const trail = proven ? cfg.trail : cfg.trail * 0.49;
    const stop = p.peak - trail;
    const surge = logClose - p.entry >= 0.21 && (feature?.r4 ?? 0) >= 0.035;
    const budgetBps = proven ? Math.round(cfg.riskBps * 1.14) : 50;
    const loss = equity * 10_000n <= p.start * BigInt(10_000 - budgetBps);
    const giveback = Number(p.peakEquity - equity);
    const profitExit = gain >= 0.095 &&
      giveback >= Math.max(Number(p.start) * 0.011, 0.17 * Number(p.peakEquity - p.start));

    if (surge) this.locked = true;
    if (p.fallback || p.exiting || loss || surge || profitExit || logClose <= stop) {
      p.exiting = true;
      const requested = equity * SCALE / close;
      const amount = requested < p.amount ? requested : p.amount;
      if (amount === 0n) return HOLD;
      this.order = { asset, time: t, side: 'sell', amount };
      return SELL;
    }

    if (observed <= LAST_ENTRY && feature && feature.r4 > 0
      && p.peak - logClose <= 0.003 && logClose - p.entry >= 0.003) {
      // Size the add by estimated liquidation at the trail. Fills still use the next open.
      const stopRatio = Math.min(1, Math.exp(stop) / Number(close));
      const retained = stopRatio * 0.997;
      const budget = Number(equity) - Number(p.start) * (1 - cfg.riskBps / 10_000);
      const currentRisk = Number(equity - this.cash) * (1 - retained);
      const extraRisk = (1 - 0.997 * retained) * Number(equity);
      const room = Math.floor(100 * (budget - currentRisk) / extraRisk);
      const affordable = Number(((this.cash + 1n) * 100n - 1n) / equity);
      const pct = Math.min(75, room, affordable);
      if (pct >= 20) return this.buy(asset, t, pct, equity);
    }
    return HOLD;
  }
}

export class Bot {
  private histories = ASSETS.map(() => new History());
  private features: (Feature | undefined)[] = ASSETS.map(() => undefined);
  private t = -Infinity;
  private first = 0;
  private observed = 0;
  private leader?: Asset;
  private readonly portfolio: Portfolio;
  private readonly config: Config;

  constructor(config = CONFIG) {
    this.config = config;
    this.portfolio = new Portfolio(config);
  }

  decide(asset: Asset, t: number, open: bigint, close: bigint): string {
    if (t !== this.t) {
      if (this.observed === 0) this.first = t;
      this.observed++;
      this.leader = t === this.t + STEP_MS
        ? choose(this.features, this.config, this.observed >= DAY_SIGNAL_STEP)
        : undefined;
      this.features.fill(undefined);
      this.t = t;
    }
    const i = ASSETS.indexOf(asset);
    const feature = this.histories[i].push(t, Math.log(Number(close)));
    this.features[i] = feature;
    return this.portfolio.decide(asset, t, open, close, feature, this.leader, this.observed,
      t - this.first >= 287 * STEP_MS);
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const bot = new Bot();
  const input = createInterface({ input: process.stdin, crlfDelay: Infinity });
  input.on('line', (line: string) => {
    const { asset, t, open, close } = JSON.parse(line) as WireCandle;
    writeSync(1, bot.decide(asset, t, BigInt(open), BigInt(close)) + '\n');
  });
}
