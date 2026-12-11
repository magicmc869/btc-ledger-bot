import { writeSync } from 'node:fs';
import { createInterface } from 'node:readline';
import { fileURLToPath } from 'node:url';

export const ASSETS = ['ETH', 'SOL', 'RAY'] as const;
type Asset = typeof ASSETS[number];
type WireCandle = { asset: Asset; t: number; open: string; close: string };
export const STEP_MS = 900_000;
export const FALLBACK_STEP = 266;
const LAST_ENTRY = FALLBACK_STEP - 3;
const LAST_ADD = LAST_ENTRY + 4;
// Up to ten leading timestamps can be absent across BTC and all three alt feeds.
export const LAST_ORDER = 276;
const SCALE = 1_000_000_000_000n;
const HOLD = '{"action":"hold"}';
const SELL = '{"action":"sell","pct":100}';

type Config = {
  lookbacks: readonly [number, number, number];
  earlyVoteBars: number;
  closeMeanWeight: number;
  move: number;
  buffer: number;
  impulse: number;
  maxImpulse: number;
  entryVolatility: number;
  peer: number;
  harvestImpulse: number;
  add: number;
  addMomentum2h: number;
  fullMomentum4h: number;
  trailMin: number;
  trailMax: number;
  addedTrailMultiple: number;
  brakeNoiseBps: number;
  brakeTrend4h: number;
  brakeBps: bigint;
  initialBrakeBps: bigint;
  addedBrakeBps: bigint;
  fullBrakeBps: bigint;
  brakeUnlockGain: bigint;
  harvest: number;
  campaigns: number;
  minEfficiency: number;
  reversalFloor: number;
  reversalTrendWeight: number;
  probeLoss: number;
};

export const CONFIG: Config = {
  lookbacks: [24, 48, 56],
  earlyVoteBars: 4,
  closeMeanWeight: 0.35,
  move: 0.05,
  buffer: 0.005,
  impulse: 0.004,
  maxImpulse: 0.03,
  entryVolatility: 0.005,
  peer: 0,
  harvestImpulse: 0.04,
  add: 0.00625,
  addMomentum2h: 0.012,
  fullMomentum4h: 0.034,
  trailMin: 0.012,
  trailMax: 0.024,
  addedTrailMultiple: 3.5,
  brakeNoiseBps: 30,
  brakeTrend4h: 0.04,
  brakeBps: 250n,
  initialBrakeBps: 150n,
  addedBrakeBps: 75n,
  fullBrakeBps: 120n,
  brakeUnlockGain: 200n,
  harvest: 0.21,
  campaigns: 1,
  minEfficiency: 0.475,
  reversalFloor: 0.004,
  reversalTrendWeight: 0.6,
  probeLoss: 0.011,
};

export function warmup(config: Config): number {
  return Math.max(48, config.lookbacks[1], config.lookbacks[2] - config.earlyVoteBars) + 2;
}

type Feature = {
  close: number;
  r4: number;
  r8: number;
  r16: number;
  r48: number;
  meanAbsReturn: number;
  rawR4: number;
  nearHighs: number[];
  gains: number[];
  activity12h: number;
};

function median(a: number, b: number, c: number): number {
  return Math.max(Math.min(a, b), Math.min(Math.max(a, b), c));
}

export class History {
  private time = -Infinity;
  private count = 0;
  private prev = 0;
  private prev2 = 0;
  private readonly rawCloses = new Float64Array(4);
  private sum8 = 0;
  private readonly ranges = new Int32Array(8);
  private readonly closes: Float64Array;
  private readonly path: Float64Array;
  private distance = 0;
  private readonly lookbacks: Config['lookbacks'];
  private readonly ready: number;
  private readonly meanWeight: number;

  constructor(config: Config) {
    this.lookbacks = config.lookbacks;
    this.ready = warmup(config);
    this.meanWeight = config.closeMeanWeight;
    this.closes = new Float64Array(Math.max(this.ready, config.lookbacks[2] + 2) + 1);
    this.path = new Float64Array(this.closes.length);
  }

  push(t: number, rawClose: number): Feature | undefined {
    if (t !== this.time + STEP_MS) {
      this.count = 0;
      this.sum8 = 0;
      this.distance = 0;
    }
    this.time = t;
    const { count, closes, ranges } = this;
    const slot = count % closes.length;
    const rangeSlot = count % 8;
    const at = (offset: number) => closes[(count + closes.length - offset) % closes.length];
    let close = rawClose;
    if (count >= 2) {
      const middle = median(this.prev2, this.prev, rawClose);
      const mean = (this.prev2 + this.prev + rawClose) / 3;
      close = middle + this.meanWeight * (mean - middle);
    }
    this.prev2 = this.prev;
    this.prev = rawClose;
    // Capped and rounded absolute returns limit spikes and make rolling sums exact.
    const range = count ? Math.round(1e7 * Math.min(0.015, Math.abs(close - at(1)))) : 0;
    const sum8 = this.sum8 += range - (count >= 8 ? ranges[rangeSlot] : 0);
    // Four overlapping one-hour moves per hour. Integer increments make the
    // activity independent of where an otherwise identical history began.
    if (count >= 6) this.distance += Math.round(1e7 * Math.abs(close - at(4)));
    let feature: Feature | undefined;
    if (count >= this.ready) {
      let high = -Infinity;
      let offset = 1;
      const nearHighs = [];
      const gains = [];
      for (const lookback of this.lookbacks) {
        if (count < lookback + 2) break;
        for (; offset <= lookback; offset++) high = Math.max(high, at(offset));
        nearHighs.push(close - high);
        gains.push(close - at(lookback));
      }
      const activity12h = (this.distance - this.path[(count + closes.length - 48) % closes.length]) / 4e7;
      feature = {
        close, nearHighs, gains, rawR4: rawClose - this.rawCloses[count % 4],
        r4: close - at(4), r8: close - at(8), r16: close - at(16), r48: close - at(48),
        meanAbsReturn: sum8 / 8e7,
        activity12h,
      };
    }
    this.rawCloses[count % 4] = rawClose;
    closes[slot] = close;
    this.path[slot] = this.distance;
    ranges[rangeSlot] = range;
    this.count++;
    return feature;
  }
}

const MOVE_WEIGHTS = [0.47, 0.72, 1];

function votes(f: Feature, config: Config): number {
  let count = 0;
  for (let i = 0; i < f.gains.length; i++) {
    if (f.nearHighs[i] >= -config.buffer && f.gains[i] >= config.move * MOVE_WEIGHTS[i]) count++;
  }
  return count;
}

export function choose(features: readonly (Feature | undefined)[], config: Config): Asset | undefined {
  let best: Asset | undefined;
  let bestStrength = -Infinity;
  for (let i = 0; i < ASSETS.length; i++) {
    const f = features[i];
    if (!f || f.r4 < config.impulse || f.r4 > config.maxImpulse || f.r16 < 0
      || f.meanAbsReturn > config.entryVolatility
      || (config.minEfficiency > 0 && f.r48 < config.minEfficiency * f.activity12h)) continue;
    const count = votes(f, config);
    if (count === 0) continue;
    const peer = Math.max(
      features[(i + 1) % ASSETS.length]?.r16 ?? -Infinity,
      features[(i + 2) % ASSETS.length]?.r16 ?? -Infinity,
    );
    if (peer < config.peer) continue;
    const strength = f.r48 + f.r16 + count * 0.01;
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

  private mark(equity: bigint, stage = 0, noiseAllowanceBps = 0) {
    if (equity > this.peak) this.peak = equity;
    const cfg = this.config;
    const earlyBrake = stage >= 3 ? cfg.fullBrakeBps
      : stage === 2 ? cfg.addedBrakeBps : cfg.initialBrakeBps;
    const brake = this.peak * 10_000n >= SCALE * (10_000n + cfg.brakeUnlockGain)
      ? cfg.brakeBps : earlyBrake;
    if (equity * 10_000n <= this.peak * (10_000n - brake - BigInt(noiseAllowanceBps))) {
      this.locked = true;
    }
  }

  entryTime() {
    if (this.locked || this.campaigns >= this.config.campaigns) {
      return Infinity;
    }
    return this.resume;
  }

  decide(asset: Asset, t: number, open: bigint, close: bigint, feature: Feature | undefined,
    leader: Asset | undefined, observedStep: number, directionalOrderAllowed: boolean): string {
    this.expire(t);
    this.settle(asset, t, open);
    if (this.order) return HOLD;

    const p = this.position;
    const cfg = this.config;
    if (!p) {
      this.mark(this.cash);
      if (!this.trades && observedStep >= FALLBACK_STEP && asset === 'ETH') {
        return this.buy(asset, t, 20, this.cash, true);
      }
      if (directionalOrderAllowed && observedStep <= LAST_ENTRY && t >= this.entryTime() && leader === asset
        && feature && feature.r4 > -0.004) {
        return this.buy(asset, t, 20, this.cash);
      }
      return HOLD;
    }

    if (p.asset !== asset) return HOLD;
    const equity = this.cash + p.amount * close / SCALE;
    const rawClose = Math.log(Number(close));
    const logClose = feature?.close ?? rawClose;
    // Strong four-hour trends get bounded tolerance for a raw close below the filtered close.
    const noiseAllowanceBps = feature && feature.r16 > cfg.brakeTrend4h
      ? Math.min(cfg.brakeNoiseBps, Math.max(0, Math.floor((logClose - rawClose) * 10_000)))
      : 0;
    this.mark(equity, p.stage, noiseAllowanceBps);
    if (!directionalOrderAllowed && !p.fallback) return HOLD;

    p.peak = Math.max(p.peak, logClose);
    const gain = p.peak - p.entry;
    const maxTrail = cfg.trailMax * (gain >= 0.09 ? 0.76 : gain >= 0.05 ? 0.88 : 1);
    const minTrail = Math.min(cfg.trailMin, maxTrail);
    const trail = Math.min(maxTrail, Math.max(minTrail, 5 * (feature?.meanAbsReturn ?? maxTrail)));
    p.stop = Math.max(p.stop, p.peak - trail);
    // Bank a sharp windfall. The next-open fill still bears gap risk.
    const rawGain = rawClose - p.entry;
    const surge = feature?.rawR4 ?? 0;
    const overheated = rawGain >= cfg.harvest && surge >= cfg.harvestImpulse;
    if (overheated) this.locked = true;
    const reversal = feature
      && feature.r4 < -(cfg.reversalFloor + cfg.reversalTrendWeight * Math.max(0, feature.r8));
    const failedProbe = p.stage === 1 && logClose - p.entry <= -cfg.probeLoss;
    // Once exposure increases, exit a weakening move before the wider trend stop.
    const postAddReversal = p.stage >= 2 && feature && feature.r4 < 0
      && p.peak - logClose > cfg.addedTrailMultiple * feature.meanAbsReturn;
    if (p.fallback || p.exiting || this.locked || failedProbe || reversal || postAddReversal || logClose <= p.stop) {
      p.exiting = true;
      // A 100% sell can leave a rounding remainder when the BTC balance is zero.
      const requested = equity * SCALE / close;
      const amount = requested < p.amount ? requested : p.amount;
      if (amount === 0n) return HOLD;
      this.order = { asset, time: t, side: 'sell', amount };
      return SELL;
    }

    if (observedStep <= LAST_ADD && p.stage < 3 && feature && feature.r4 > 0
      && feature.r8 >= cfg.addMomentum2h
      && (p.stage === 1 || feature.r16 >= cfg.fullMomentum4h)
      && p.peak - logClose <= cfg.buffer && logClose - p.entry >= cfg.add * p.stage) {
      const requiredVotes = p.stage + 1;
      if (votes(feature, cfg) >= requiredVotes) {
        // Floor the spend exactly as the ledger does and leave any sub-percent cash balance.
        const affordable = Math.min(100, Number(((this.cash + 1n) * 100n - 1n) / equity));
        const half = Number((50n * equity - 100n * (equity - this.cash)) / equity);
        const pct = p.stage === 1 ? Math.min(half, affordable) : affordable;
        if (pct >= 20) return this.buy(asset, t, pct, equity);
      }
    }
    return HOLD;
  }
}

export class Bot {
  private readonly histories: History[];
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
    this.histories = ASSETS.map(() => new History(config));
  }

  decide(asset: Asset, t: number, open: bigint, close: bigint): string {
    if (t !== this.t) {
      if (this.observed === 0) this.first = t;
      this.observed++;
      this.leader = t === this.t + STEP_MS
        ? choose(this.features, this.config) : undefined;
      this.features.fill(undefined);
      this.t = t;
    }
    const i = ASSETS.indexOf(asset);
    const feature = this.histories[i].push(t, Math.log(Number(close)));
    this.features[i] = feature;
    return this.portfolio.decide(asset, t, open, close, feature, this.leader, this.observed,
      t - this.first <= LAST_ORDER * STEP_MS);
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const bot = new Bot();
  const input = createInterface({ input: process.stdin, crlfDelay: Infinity });
  input.on('line', (line: string) => {
    const { asset, t, open, close } = JSON.parse(line) as WireCandle;
    const reply = bot.decide(asset, t, BigInt(open), BigInt(close));
    writeSync(1, reply + '\n');
  });
}
