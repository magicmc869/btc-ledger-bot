import { writeSync } from 'node:fs';
import { createInterface } from 'node:readline';
import { fileURLToPath } from 'node:url';

export const ASSETS = ['ETH', 'SOL', 'RAY'] as const;
type Asset = typeof ASSETS[number];
type WireCandle = { asset: Asset; t: number; open: string; close: string; high: string; low: string };
export const STEP_MS = 900_000;
export const WARMUP = 64;
// Leaves two adjacent ETH pairs even under the full BTC and ETH gap allowances.
export const FALLBACK_STEP = 266;
const SCALE = 1_000_000_000_000n;
const HOLD = '{"action":"hold"}';
const SELL = '{"action":"sell","pct":100}';

type Config = {
  mode: 'breakout' | 'strongest' | 'fallback';
  breakout: 12 | 24 | 48;
  expansion: number;
  move: number;
  peer: number;
  startPct: 20 | 50 | 100;
  add: number;
  trail: number;
  highBuffer: number;
  brakeBps: bigint;
  harvest: number;
  campaigns: number;
};

export const CONFIG: Config = {
  mode: 'breakout',
  breakout: 24,
  expansion: 1.25,
  move: 0.045,
  peer: -Infinity,
  startPct: 20,
  add: 0.005,
  trail: 0.023,
  highBuffer: 0.0025,
  brakeBps: 300n,
  harvest: 0.21,
  campaigns: 2,
};

type Feature = {
  close: number;
  r4: number;
  r16: number;
  r48: number;
  atr: number;
  expansion: number;
  high12: number;
  high24: number;
  high48: number;
};

export class History {
  private time = -Infinity;
  private count = 0;
  private sum8 = 0;
  private sum64 = 0;
  private ranges = new Float64Array(WARMUP);
  private closes = new Float64Array(WARMUP);
  private highs = new Float64Array(WARMUP);

  push(t: number, high: number, low: number, close: number): Feature | undefined {
    if (t !== this.time + STEP_MS) {
      this.count = 0;
      this.sum8 = 0;
      this.sum64 = 0;
    }
    this.time = t;
    const { count, closes, highs, ranges } = this;
    const slot = count % WARMUP;
    const previous = (offset: number) => (count + WARMUP - offset) % WARMUP;
    const priorClose = count ? closes[previous(1)] : close;
    // Summing rounded log ranges keeps the same rolling totals after a fresh replay.
    const range = Math.round(1e7 * Math.max(high - low, high - priorClose, priorClose - low));
    const sum8 = this.sum8 += range - (count >= 8 ? ranges[previous(8)] : 0);
    const sum64 = this.sum64 += range - (count >= WARMUP ? ranges[slot] : 0);

    let feature: Feature | undefined;
    if (count >= WARMUP) {
      let top = -Infinity;
      for (let i = 1; i <= 12; i++) top = Math.max(top, highs[previous(i)]);
      const high12 = top;
      for (let i = 13; i <= 24; i++) top = Math.max(top, highs[previous(i)]);
      const high24 = top;
      for (let i = 25; i <= 48; i++) top = Math.max(top, highs[previous(i)]);
      feature = {
        close,
        r4: close - closes[previous(4)],
        r16: close - closes[previous(16)],
        r48: close - closes[previous(48)],
        atr: sum8 / 8e7,
        expansion: 7 * sum8 / Math.max(1, sum64 - sum8),
        high12,
        high24,
        high48: top,
      };
    }
    ranges[slot] = range;
    closes[slot] = close;
    highs[slot] = high;
    this.count++;
    return feature;
  }
}

export function choose(features: readonly (Feature | undefined)[], config: Config): Asset | undefined {
  let best: Asset | undefined;
  let bestStrength = -Infinity;
  for (let i = 0; i < ASSETS.length; i++) {
    const f = features[i];
    if (!f || f.r48 < config.move || f.r16 < config.move * 0.40 || f.r4 <= 0) continue;
    const high = config.breakout === 12 ? f.high12 : config.breakout === 24 ? f.high24 : f.high48;
    if (config.mode === 'breakout' && (f.expansion < config.expansion || f.close <= high - config.highBuffer)) {
      continue;
    }
    if (config.mode === 'strongest' && f.close < high - 0.012) continue;
    if (config.peer > -Infinity) {
      const peer = i === 0
        ? Math.max(features[1]?.r16 ?? -Infinity, features[2]?.r16 ?? -Infinity)
        : features[i === 1 ? 2 : 1]?.r16 ?? -Infinity;
      if (peer < config.peer) continue;
    }
    const score = f.r48 + f.r16;
    if (score > bestStrength) {
      best = ASSETS[i];
      bestStrength = score;
    }
  }
  return best;
}

type Position = {
  asset: Asset;
  amount: bigint;
  entry: number;
  peak: number;
  stop: number;
  stage: number;
  fallback: boolean;
  exiting: boolean;
};

type Order = {
  asset: Asset;
  time: number;
} & ({ side: 'buy'; spend: bigint; fallback: boolean } | { side: 'sell'; amount: bigint });

function feeAdjusted(amount: bigint): bigint {
  return amount * 997n / 1000n;
}

export class Portfolio {
  cash = SCALE;
  position?: Position;
  order?: Order;
  trades = 0;
  private peak = SCALE;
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
      const position = this.position!;
      this.cash += feeAdjusted(order.amount * open / SCALE);
      position.amount -= order.amount;
      if (position.amount === 0n) {
        this.position = undefined;
        this.resume = t + 12 * STEP_MS;
      }
    } else {
      const amount = feeAdjusted(order.spend) * SCALE / open;
      if (amount === 0n) return;
      this.cash -= order.spend;
      if (this.position) {
        this.position.amount += amount;
        this.position.stage++;
      } else {
        const entry = Math.log(Number(open));
        this.position = { asset, amount, entry, peak: entry, stop: -Infinity,
          stage: 1, fallback: order.fallback, exiting: false };
        if (!order.fallback) this.campaigns++;
      }
    }
    this.trades++;
  }

  private buy(asset: Asset, t: number, pct: number, equity: bigint, fallback = false) {
    this.order = { asset, time: t, side: 'buy', spend: equity * BigInt(pct) / 100n, fallback };
    return '{"action":"buy","pct":' + pct + '}';
  }

  private mark(equity: bigint) {
    if (equity > this.peak) this.peak = equity;
    if (equity * 10_000n <= this.peak * (10_000n - this.config.brakeBps)) this.locked = true;
  }

  entryTime() {
    if (this.config.mode === 'fallback' || this.locked || this.campaigns >= this.config.campaigns) {
      return Infinity;
    }
    return this.resume;
  }

  decide(asset: Asset, t: number, open: bigint, close: bigint, feature: Feature | undefined,
    leader: Asset | undefined, observedStep: number, last: boolean): string {
    this.expire(t);
    this.settle(asset, t, open);
    if (this.order) return HOLD;

    const p = this.position;
    const cfg = this.config;
    if (!p) {
      this.mark(this.cash);
      if (last) return HOLD;
      if (!this.trades && observedStep >= FALLBACK_STEP && asset === 'ETH') {
        return this.buy(asset, t, 20, this.cash, true);
      }
      if (observedStep <= FALLBACK_STEP - 3 && t >= this.entryTime() && leader === asset
        && feature && feature.r4 > -0.004) {
        return this.buy(asset, t, cfg.startPct, this.cash);
      }
      return HOLD;
    }

    if (p.asset !== asset) return HOLD;
    const equity = this.cash + p.amount * close / SCALE;
    this.mark(equity);
    if (last) return HOLD;

    const logClose = feature?.close ?? Math.log(Number(close));
    p.peak = Math.max(p.peak, logClose);
    const gain = p.peak - p.entry;
    const maxTrail = cfg.trail * (gain >= 0.09 ? 0.58 : gain >= 0.05 ? 0.76 : 1);
    const minTrail = Math.min(0.014, maxTrail);
    const trail = Math.min(maxTrail, Math.max(minTrail, 3.3 * (feature?.atr ?? maxTrail)));
    p.stop = Math.max(p.stop, p.peak - trail);
    // Bank a sharp windfall. The next-open fill still bears gap risk.
    const overheated = logClose - p.entry >= cfg.harvest && (feature?.r4 ?? 0) >= 0.04;
    if (overheated) this.locked = true;
    if (p.fallback || p.exiting || this.locked || logClose <= p.stop) {
      p.exiting = true;
      // A 100% sell can leave a rounding remainder when the BTC balance is zero.
      const requested = equity * SCALE / close;
      const amount = requested < p.amount ? requested : p.amount;
      if (amount === 0n) return HOLD;
      this.order = { asset, time: t, side: 'sell', amount };
      return SELL;
    }

    if (observedStep <= FALLBACK_STEP - 3 && cfg.startPct < 100 && feature && feature.r4 > 0
      && p.peak - logClose <= 0.003 && logClose - p.entry >= cfg.add * p.stage) {
      const finalStage = cfg.startPct === 20 ? 3 : 2;
      if (p.stage < finalStage) {
        // The ledger floors spend, so a whole-percent order may use the last pBTC.
        const affordable = Math.min(100, Number(((this.cash + 1n) * 100n - 1n) / equity));
        const pct = cfg.startPct === 20 && p.stage === 1 ? Math.min(30, affordable) : affordable;
        if (pct >= 20) return this.buy(asset, t, pct, equity);
      }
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
  private portfolio: Portfolio;

  private readonly config: Config;

  constructor(config = CONFIG) {
    this.config = config;
    this.portfolio = new Portfolio(config);
  }

  decide(asset: Asset, t: number, open: bigint, close: bigint, high: bigint, low: bigint): string {
    if (t !== this.t) {
      if (this.observed === 0) this.first = t;
      this.observed++;
      this.leader = t === this.t + STEP_MS && this.config.mode !== 'fallback'
        ? choose(this.features, this.config) : undefined;
      this.features.fill(undefined);
      this.t = t;
    }
    const i = ASSETS.indexOf(asset);
    const feature = this.histories[i].push(t, Math.log(Number(high || 1n)),
      Math.log(Number(low || 1n)), Math.log(Number(close)));
    this.features[i] = feature;
    return this.portfolio.decide(asset, t, open, close, feature, this.leader, this.observed,
      t - this.first >= 287 * STEP_MS);
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const bot = new Bot();
  const input = createInterface({ input: process.stdin, crlfDelay: Infinity });
  input.on('line', (line: string) => {
    const { asset, t, open, close, high, low } = JSON.parse(line) as WireCandle;
    const reply = bot.decide(asset, t, BigInt(open), BigInt(close), BigInt(high), BigInt(low));
    writeSync(1, reply + '\n');
  });
}
