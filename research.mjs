import { loadBinance, loadPractice } from '../infra/candles.mjs';
import { runLedger, scoreOf } from '../kit/harness-src/sim/btc-ledger/ledger.ts';
import { Bot as Staged } from '../u6/main.ts';
import { Bot as Ensemble } from '../u7/main.ts';
import { Bot as Filtered } from '../u8/main.ts';
import { Bot as Reversal } from '../u9/main.ts';
import { Bot as Probe } from '../u10/main.ts';
import { Bot as Round7 } from '../u11/main.ts';
import { Bot as Round8 } from '../u12/main.ts';
import { ASSETS, Bot, CONFIG, FALLBACK_STEP, LAST_ORDER, STEP_MS, History, Portfolio, choose, warmup } from './main.ts';

const SCALE = 1_000_000_000_000n;
const BARS = 288;
const DAY = 96;
const TRAIN = 300 * DAY;
const LIMITS = [105n, 110n, 115n, 120n].map(n => SCALE * n / 100n);
const url = path => new URL(path, import.meta.url).pathname;
const { window, steps } = await loadBinance(url('../infra/data/'));
if (steps.length !== 400 * DAY) throw new Error('Expected the archived 400-day series');

function percentile(sorted, p) {
  const i = (sorted.length - 1) * p;
  return sorted[Math.floor(i)] + (sorted[Math.ceil(i)] - sorted[Math.floor(i)]) * (i % 1);
}

function stats(rows, from, through) {
  const chosen = rows.filter(r => r.i >= from && r.i + BARS <= through);
  const sorted = chosen.map(r => Number(r.score) / Number(SCALE)).sort((a, b) => a - b);
  const tails = LIMITS.map(limit => {
    const episodes = [];
    let count = 0;
    for (const { i, score } of chosen) {
      if (score <= limit) continue;
      count++;
      const previous = episodes.at(-1);
      if (previous && i - previous.end <= BARS) previous.end = i;
      else episodes.push({ start: i, end: i });
    }
    const date = i => new Date(window.start_ms + (i + 1) * STEP_MS).toISOString();
    return { count, rate: count / sorted.length, episodes: episodes.length,
      dates: episodes.map(({ start, end }) => [date(start), date(end)]) };
  });
  return { n: sorted.length, mean: sorted.reduce((a, b) => a + b, 0) / sorted.length,
    p10: percentile(sorted, 0.10), p99: percentile(sorted, 0.99), max: sorted.at(-1),
    noTrades: chosen.filter(r => !r.trades).length,
    rejected: chosen.reduce((count, r) => count + (r.rejected ?? 0), 0), tails };
}

function report(rows) {
  return {
    all: stats(rows, 0, steps.length),
    training: stats(rows, 0, TRAIN),
    holdout: stats(rows, steps.length - 99 * DAY, steps.length),
  };
}

const baselines = { u6: Staged, u7: Ensemble, u8: Filtered, u9: Reversal, u10: Probe, u11: Round7, u12: Round8 };

function replay(bars, variant = 'u13', config = CONFIG) {
  const bot = variant === 'u13' ? new Bot(config) : new baselines[variant]();
  return runLedger(ASSETS, bars, (_, c) => bot.decide(c.asset, c.t, c.o, c.c, c.h, c.l));
}

function exact(input, variant) {
  const rows = [];
  for (let i = 0; i + BARS <= input.length; i++) {
    const { score, engine } = replay(input.slice(i, i + BARS), variant);
    rows.push({ i, ...score, rejected: engine.log.filter(e => e.kind === 'rejected').length });
  }
  return report(rows);
}

function featuresAcross(input, config) {
  const histories = ASSETS.map(() => new History(config));
  return input.map(step => step.map((c, a) => histories[a].push(c.t, Math.log(Number(c.c)))));
}

function leaderSeries(config, features) {
  const leaders = features.map((_, i) => i > 0 ? choose(features[i - 1], config) : undefined);
  const next = new Int32Array(features.length);
  let candidate = features.length;
  for (let k = features.length - 1; k >= 0; k--) {
    const leader = leaders[k];
    if (leader && features[k][ASSETS.indexOf(leader)]?.r4 > -0.004) candidate = k;
    next[k] = candidate;
  }
  return { leaders, next };
}

function prepare(input, config) {
  const features = featuresAcross(input, config);
  const full = leaderSeries(config, features);
  const fullWarmup = warmup({ ...config, earlyVoteBars: 0 });
  const early = warmup(config) < fullWarmup ? features.map(step => step.map(f => f && ({
    ...f, nearHighs: f.nearHighs.slice(0, 2), gains: f.gains.slice(0, 2),
  }))) : undefined;
  return { features, full, fullWarmup, early: early && { features: early, ...leaderSeries(config, early) } };
}

// On the complete Binance grid, skip flat-equity spans between signals.
function fast(input, i, config, { features, full, fullWarmup, early }) {
  const portfolio = new Portfolio(config);
  const curve = [SCALE];
  let latestClose;
  const end = i + BARS - 1;
  const entryEnd = i + FALLBACK_STEP - 4;
  const fallbackStart = i + FALLBACK_STEP - 1;
  const firstFull = i + fullWarmup;
  let k = i + warmup(config) + 1;
  while (k <= end) {
    const t = input[k][0].t;
    portfolio.expire(t);
    const held = portfolio.position?.asset ?? portfolio.order?.asset;
    if (!held && k < fallbackStart) {
      const eligible = k + Math.max(0, (portfolio.entryTime() - t) / STEP_MS);
      const earlyEntry = early && eligible <= firstFull ? early.next[eligible] : Infinity;
      const fullStart = early ? Math.max(eligible, firstFull + 1) : eligible;
      const fullEntry = fullStart <= entryEnd ? full.next[fullStart] : Infinity;
      const entry = Math.min(earlyEntry <= firstFull ? earlyEntry : Infinity, fullEntry);
      if (entry !== k) {
        k = entry <= entryEnd ? entry : fallbackStart;
        continue;
      }
    }
    if (!held && k >= fallbackStart && portfolio.trades) break;
    const leader = (early && k <= firstFull ? early : full).leaders[k];
    const asset = held ?? (k < fallbackStart ? leader : 'ETH');
    const a = ASSETS.indexOf(asset);
    const { o, c } = input[k][a];
    const feature = (early && k < firstFull ? early.features : features)[k][a];
    portfolio.decide(asset, t, o, c, feature, k <= entryEnd ? leader : undefined,
      k - i + 1, k - i <= LAST_ORDER);
    const p = portfolio.position;
    latestClose = c;
    curve.push(portfolio.cash + (p ? p.amount * c / SCALE : 0n));
    k++;
  }
  const p = portfolio.position;
  const liquidation = p ? (p.amount * latestClose / SCALE) * 997n / 1000n : 0n;
  curve.push(portfolio.cash + liquidation);
  return scoreOf(curve, portfolio.trades);
}

function seeded(seed) {
  return () => {
    seed ^= seed << 13;
    seed ^= seed >>> 17;
    seed ^= seed << 5;
    return seed >>> 0;
  };
}

function perturb(input, seed, closes = true) {
  const next = seeded(seed);
  return input.map(step => step.map(c => {
    const offset = BigInt(next() % 601) - 300n;
    const spike = next() % 100;
    const close = closes ? c.c * (100_000n + offset) / 100_000n : c.c;
    const high = spike === 0 ? c.h * 102n / 100n : c.h;
    const low = spike === 1 ? c.l * 98n / 100n : c.l;
    return { ...c, c: close, h: high < close ? close : high, l: low > close ? close : low };
  }));
}

function compact(s) {
  return { tails: s.tails.map(t => t.count), episodes: s.tails.map(t => t.episodes),
    max: s.max, p99: s.p99, mean: s.mean, p10: s.p10 };
}

function neighbors(seed) {
  const input = seed ? perturb(steps, seed) : steps;
  if (input.some(step => step.length !== ASSETS.length)) throw new Error('Incomplete Binance grid');
  const variants = [
    ['u13', {}],
    ['close mean 33%', { closeMeanWeight: 0.33 }],
    ['close mean 37%', { closeMeanWeight: 0.37 }],
    ['early votes 3 bars', { earlyVoteBars: 3 }],
    ['early votes 5 bars', { earlyVoteBars: 5 }],
    ['add momentum 1.1%', { addMomentum2h: 0.011 }],
    ['add momentum 1.3%', { addMomentum2h: 0.013 }],
    ['full momentum 3.3%', { fullMomentum4h: 0.033 }],
    ['full momentum 3.5%', { fullMomentum4h: 0.035 }],
    ['full brake 1.18%', { fullBrakeBps: 118n }],
    ['full brake 1.22%', { fullBrakeBps: 122n }],
    ['u12', { closeMeanWeight: 0, earlyVoteBars: 0, addMomentum2h: -Infinity,
      fullMomentum4h: -Infinity, fullBrakeBps: 105n }],
    ['u11', { closeMeanWeight: 0, earlyVoteBars: 0, addMomentum2h: -Infinity,
      fullMomentum4h: -Infinity, fullBrakeBps: 105n, add: 0.005, probeLoss: 0.007 }],
  ];
  for (const [variant, options] of variants) {
    const config = { ...CONFIG, ...options };
    const prepared = prepare(input, config);
    const rows = [];
    for (let i = 0; i + BARS <= input.length; i++) {
      rows.push({ i, ...fast(input, i, config, prepared) });
    }
    const { all, training, holdout } = report(rows);
    console.log(JSON.stringify({ variant, seed, all: compact(all), training: compact(training), holdout: compact(holdout) }));
  }
}

function verifyFast(seed) {
  const input = seed ? perturb(steps, seed) : steps;
  const prepared = prepare(input, CONFIG);
  for (let i = 0; i + BARS <= input.length; i += 31) {
    const a = fast(input, i, CONFIG, prepared);
    const { score: b } = replay(input.slice(i, i + BARS));
    for (const key of Object.keys(a)) {
      if (a[key] !== b[key]) throw new Error(`Window ${i} ${key}: ${a[key]} vs ${b[key]}`);
    }
  }
  console.log('Fast replay matched the house ledger in all sampled windows');
}

function verifyGaps() {
  const random = seeded(0x17ae62b3);
  function sample(min, max) {
    const gaps = new Set();
    while (gaps.size < 5) gaps.add(min + random() % (max - min));
    return gaps;
  }
  const start = 1_800_000 * STEP_MS;
  for (let j = 0; j < 2048; j++) {
    const btc = j === 0 ? new Set([266, 268, 270, 272, 274])
      : j === 1 ? new Set([0, 1, 2, 3, 4]) : sample(j % 4 ? 260 : 0, BARS);
    const eth = j === 0 ? new Set([276, 278, 280, 282, 284])
      : j === 1 ? new Set([5, 6, 7, 8, 9]) : sample(j % 5 ? 260 : 0, BARS);
    const gaps = j === 1 ? [eth, eth, eth] : [eth, sample(260, BARS), sample(260, BARS)];
    const prices = [99_999_999_999_999_999_999n, 11_111_111_111_111_111_183n, 9_007_199_254_741_129n];
    const bars = Array.from({ length: BARS }, (_, k) => btc.has(k) ? []
      : ASSETS.flatMap((asset, a) => {
        if (gaps[a].has(k)) return [];
        const p = prices[a];
        return [{ asset, t: start + k * STEP_MS, o: p, c: p, h: p, l: p, v: 0n }];
      }));
    const { score, engine } = replay(bars);
    const fills = engine.log.filter(e => e.kind === 'fill');
    if (score.trades !== 2 || fills[0].asset !== 'ETH' || fills[0].side !== 'buy'
      || fills[0].btc !== 200_000_000_000n || fills[1].side !== 'sell') {
      throw new Error('Fallback failed in case ' + j);
    }
  }
  console.log('2,048 gap replays filled both sides of the ETH fallback');
}

function verifyLadder() {
  const start = 1_800_000 * STEP_MS;
  const flat = 10_000_000n;
  const brakeConfig = { ...CONFIG, lookbacks: [24, 48, 58] };
  const scenarios = [
    { phase: 'early', crash: 70, keep: 987n },
    { phase: 'established', crash: 119, keep: 960n },
  ];
  for (const { phase, crash, keep } of scenarios) {
    let ray = flat;
    const bars = Array.from({ length: BARS }, (_, k) => {
      const open = ray;
      if (k === crash) ray = ray * keep / 1000n;
      else if (k >= 20) ray = ray * 10022n / 10000n;
      return ASSETS.map(asset => ({
        asset, t: start + k * STEP_MS, o: asset === 'RAY' ? open : flat,
        c: asset === 'RAY' ? ray : flat,
      }));
    });
    const { engine } = replay(bars, 'u13', brakeConfig);
    const fills = engine.log.filter(e => e.kind === 'fill');
    if (fills.length !== 4 || fills.some(e => e.asset !== 'RAY')
      || fills[0].btc !== SCALE / 5n || fills.slice(0, 3).some(e => e.side !== 'buy')
      || fills[3].side !== 'sell' || fills[3].decided !== crash
      || engine.log.some(e => e.kind === 'rejected')) {
      throw new Error('Expected three RAY buys and one brake exit without re-entry at step ' + crash);
    }
    if (phase === 'early') {
      const { engine: original } = replay(bars, 'u13', {
        ...brakeConfig, addedBrakeBps: CONFIG.initialBrakeBps,
        fullBrakeBps: CONFIG.initialBrakeBps,
      });
      if (original.log.some(e => e.kind === 'fill' && e.side === 'sell' && e.decided === crash)) {
        throw new Error('The early crash should require the tighter brake after sizing up');
      }
    }
  }

  console.log('Synthetic trends exercised all three buy tiers and the early and established equity brakes');
}

function verifyImpulseCap() {
  const start = 1_800_000 * STEP_MS;
  const flat = 10_000_000n;
  let ray = flat;
  const bars = Array.from({ length: BARS }, (_, k) => {
    const open = ray;
    if (k === 74) ray = ray * 104n / 100n;
    else if (k >= 83) ray = ray * 1002n / 1000n;
    return ASSETS.map(asset => ({
      asset, t: start + k * STEP_MS, o: asset === 'RAY' ? open : flat,
      c: asset === 'RAY' ? ray : flat,
    }));
  });
  for (const [maxImpulse, earliest, latest] of [[CONFIG.maxImpulse, 80, 100], [Infinity, 74, 79]]) {
    const { engine } = replay(bars, 'u13', { ...CONFIG, maxImpulse });
    const fill = engine.log.find(e => e.kind === 'fill');
    if (fill?.asset !== 'RAY' || fill.side !== 'buy' || fill.step < earliest || fill.step > latest) {
      throw new Error('Unexpected entry while verifying the impulse cap');
    }
  }
  console.log('The impulse cap skipped the sharp first move and allowed the later breakout');
}

function verifyReversal() {
  const start = 1_800_000 * STEP_MS;
  const flat = 10_000_000n;
  function candles(rise) {
    let ray = flat;
    return Array.from({ length: BARS }, (_, k) => {
      const open = ray;
      if (k >= 60 && k <= 76) ray = ray * (k < 73 ? 1002n : rise) / 1000n;
      if (k >= 77 && k <= 80) ray = ray * 998n / 1000n;
      if (k >= 81 && k <= 85) ray = ray * 1002n / 1000n;
      return ASSETS.map(asset => ({
        asset, t: start + k * STEP_MS,
        o: asset === 'RAY' ? open : flat, c: asset === 'RAY' ? ray : flat,
      }));
    });
  }

  const weakTrend = candles(1002n);
  const strongTrend = candles(1004n);
  const cases = [
    [weakTrend, CONFIG, 82],
    [weakTrend, { ...CONFIG, reversalFloor: Infinity }, undefined],
    [strongTrend, CONFIG, undefined],
    [strongTrend, { ...CONFIG, reversalTrendWeight: 0 }, 81],
  ];
  for (const [bars, config, exitStep] of cases) {
    const { engine } = replay(bars, 'u13', config);
    const fills = engine.log.filter(e => e.kind === 'fill');
    if (fills[0]?.asset !== 'RAY' || fills[0].side !== 'buy' || fills[0].decided !== 73
      || fills.find(e => e.side === 'sell')?.decided !== exitStep
      || engine.log.some(e => e.kind === 'rejected')) {
      throw new Error('Unexpected fill while verifying the reversal and positive-trend allowance');
    }
  }
  console.log('The reversal exited the weakening trend and allowed the stronger trend to recover');
}

function verifyProbe() {
  const start = 1_800_000 * STEP_MS;
  const flat = 10_000_000n;
  let ray = flat;
  const bars = Array.from({ length: BARS }, (_, k) => {
    const open = ray;
    if (k >= 55 && k <= 68) ray = ray * 1002n / 1000n;
    if (k === 84) ray = ray * 989n / 1000n;
    return ASSETS.map(asset => ({
      asset, t: start + k * STEP_MS, o: asset === 'RAY' ? open : flat,
      c: asset === 'RAY' ? ray : flat,
    }));
  });
  const config = { ...CONFIG, reversalFloor: Infinity };
  const cases = [[config, 87], [{ ...config, probeLoss: Infinity }, undefined]];
  for (const [options, exitStep] of cases) {
    const { engine } = replay(bars, 'u13', options);
    const fills = engine.log.filter(e => e.kind === 'fill');
    if (fills[0]?.asset !== 'RAY' || fills[0].side !== 'buy' || fills[0].btc !== SCALE / 5n
      || fills.length !== (exitStep ? 2 : 1) || fills.find(e => e.side === 'sell')?.step !== exitStep
      || engine.log.some(e => e.kind === 'rejected')) {
      throw new Error('Unexpected fill while verifying the probe stop');
    }
  }
  console.log('The failed probe exited at the next open after the filtered close crossed its loss limit');
}

const method = process.argv[2];
if (method === 'neighbors') neighbors(Number(process.argv[3] ?? 0));
else if (method === 'verify-fast') verifyFast(Number(process.argv[3] ?? 0));
else if (method === 'verify-gaps') verifyGaps();
else if (method === 'verify-ladder') verifyLadder();
else if (method === 'verify-impulse-cap') verifyImpulseCap();
else if (method === 'verify-reversal') verifyReversal();
else if (method === 'verify-probe') verifyProbe();
else if (method === 'exact') {
  const variant = process.argv[3] ?? 'u13';
  if (variant !== 'u13' && !Object.hasOwn(baselines, variant)) throw new Error('Expected u6 through u13');
  const seed = Number(process.argv[4] ?? 0);
  const spikesOnly = process.argv[5] === 'wicks';
  const input = seed ? perturb(steps, seed, !spikesOnly) : steps;
  console.log(JSON.stringify({ bot: variant, seed, spikesOnly, ...exact(input, variant) }));
} else if (method === 'practice') {
  const kit = url('../kit/u-elha-btc-ledger-trade-14-assets-keep-the-most-2f05f6c4-kit/');
  const practice = await loadPractice(kit);
  for (const variant of ['u13', 'u12', 'u11', 'u10', 'u9', 'u8', 'u7', 'u6']) {
    const { score, engine } = replay(practice.steps, variant);
    console.log({ variant, score, events: engine.log.filter(e => e.kind !== 'hold') });
  }
} else {
  throw new Error('Use neighbors [seed], exact u13|u12|u11|u10|u9|u8|u7|u6 [seed] [wicks], practice, verify-fast [seed], verify-gaps, verify-ladder, verify-impulse-cap, verify-reversal or verify-probe');
}
