import { loadBinance, loadPractice } from '../infra/candles.mjs';
import { runLedger, scoreOf } from '../kit/harness-src/sim/btc-ledger/ledger.ts';
import { Bot as Staged } from '../t5/main.ts';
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

function replay(bars, staged = false, config = CONFIG) {
  const bot = staged ? new Staged() : new Bot(config);
  return runLedger(ASSETS, bars, (_, c) => bot.decide(c.asset, c.t, c.o, c.c, c.h, c.l));
}

function exact(input, staged) {
  const rows = [];
  for (let i = 0; i + BARS <= input.length; i++) {
    const { score, engine } = replay(input.slice(i, i + BARS), staged);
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

// For training on the complete Binance grid, skip the flat-equity spans between signals.
function fast(input, i, config, features, leaders, next) {
  const portfolio = new Portfolio(config);
  const curve = [SCALE];
  let latestClose;
  const end = i + BARS - 1;
  const entryEnd = i + FALLBACK_STEP - 4;
  const fallbackStart = i + FALLBACK_STEP - 1;
  let k = i + warmup(config) + 1;
  while (k <= end) {
    const t = input[k][0].t;
    portfolio.expire(t);
    const held = portfolio.position?.asset ?? portfolio.order?.asset;
    if (!held && k < fallbackStart) {
      const eligible = k + Math.max(0, (portfolio.entryTime() - t) / STEP_MS);
      const entry = eligible <= entryEnd ? next[eligible] : fallbackStart;
      if (entry !== k) {
        k = Math.min(entry, fallbackStart);
        continue;
      }
    }
    if (!held && k >= fallbackStart && portfolio.trades) break;
    const asset = held ?? (k < fallbackStart ? leaders[k] : 'ETH');
    const a = ASSETS.indexOf(asset);
    const { o, c } = input[k][a];
    portfolio.decide(asset, t, o, c, features[k][a], k <= entryEnd ? leaders[k] : undefined,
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

function screen() {
  const configurations = [CONFIG];
  for (const [key, values] of Object.entries({
    lookbacks: [[16, 32, 64], [24, 48, 96], [48, 96, 192]],
    peer: [-Infinity], move: [0.045, 0.055], buffer: [0.003, 0.008],
    impulse: [0.002, 0.008], add: [0.0025, 0.0075],
    brakeBps: [200n, 225n, 300n], trailMin: [0.014], trailMax: [0.018, 0.031],
    harvest: [0.20, 0.22], campaigns: [1],
  })) {
    for (const v of values) configurations.push({ ...CONFIG, [key]: v });
  }
  if (process.argv[3] === 'risk') {
    configurations.length = 0;
    for (const initialBrakeBps of [100n, 125n, 150n, 175n, 200n]) {
      for (const brakeUnlockGain of [200n, 400n, 600n]) {
        for (const add of [0.0025, 0.005, 0.0075, 0.01]) {
          configurations.push({ ...CONFIG, initialBrakeBps, brakeUnlockGain, add });
        }
      }
    }
    configurations.push(CONFIG);
  }
  const source = process.env.CLOSE_NOISE ? perturb(steps, Number(process.env.CLOSE_NOISE)) : steps;
  const training = source.slice(0, TRAIN);
  if (training.some(step => step.length !== ASSETS.length)) throw new Error('Incomplete training grid');
  const groups = new Map();
  for (const config of configurations) {
    const key = String(config.lookbacks);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(config);
  }
  for (const group of groups.values()) {
    const features = featuresAcross(training, group[0]);
    for (const config of group) {
      const { leaders, next } = leaderSeries(config, features);
      const rows = [];
      const stride = Number(process.env.STRIDE ?? 1);
      for (let i = 0; i + BARS <= TRAIN; i += stride) {
        const score = fast(training, i, config, features, leaders, next);
        rows.push({ i, ...score });
      }
      const s = stats(rows, 0, TRAIN);
      console.log(JSON.stringify({ config, ...compact(s) }, (_, v) => typeof v === 'bigint' ? Number(v) : v));
    }
  }
}

function verifyFast() {
  const features = featuresAcross(steps, CONFIG);
  const { leaders, next } = leaderSeries(CONFIG, features);
  for (let i = 0; i + BARS <= steps.length; i += 31) {
    const a = fast(steps, i, CONFIG, features, leaders, next);
    const { score: b } = replay(steps.slice(i, i + BARS));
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
  const crash = 119;
  let ray = flat;
  const bars = Array.from({ length: BARS }, (_, k) => {
    const open = ray;
    if (k === crash) ray = ray * 960n / 1000n;
    else if (k >= 20) ray = ray * 1002n / 1000n;
    return ASSETS.map(asset => ({
      asset, t: start + k * STEP_MS, o: asset === 'RAY' ? open : flat,
      c: asset === 'RAY' ? ray : flat,
    }));
  });
  const { engine } = replay(bars);
  const fills = engine.log.filter(e => e.kind === 'fill');
  if (fills.length !== 4 || fills.some(e => e.asset !== 'RAY')
    || fills[0].btc !== SCALE / 5n || fills.slice(0, 3).some(e => e.side !== 'buy')
    || fills[3].side !== 'sell' || fills[3].decided !== crash
    || engine.log.some(e => e.kind === 'rejected')) {
    throw new Error('Expected three RAY buys and one brake exit without re-entry');
  }
  console.log('Synthetic trend filled 20%, about 50%, and near-full exposure, then the equity brake exited and locked');
}

const method = process.argv[2];
if (method === 'screen') screen();
else if (method === 'verify-fast') verifyFast();
else if (method === 'verify-gaps') verifyGaps();
else if (method === 'verify-ladder') verifyLadder();
else if (method === 'exact') {
  const staged = process.argv[3] === 't5';
  const seed = Number(process.argv[4] ?? 0);
  const spikesOnly = process.argv[5] === 'wicks';
  const input = seed ? perturb(steps, seed, !spikesOnly) : steps;
  console.log(JSON.stringify({ bot: staged ? 't5' : 'ensemble', seed, spikesOnly, ...exact(input, staged) }));
} else if (method === 'practice') {
  const kit = url('../kit/u-elha-btc-ledger-trade-14-assets-keep-the-most-2f05f6c4-kit/');
  const practice = await loadPractice(kit);
  for (const staged of [false, true]) {
    const { score, engine } = replay(practice.steps, staged);
    console.log({ staged, score, events: engine.log.filter(e => e.kind !== 'hold') });
  }
} else {
  throw new Error('Use screen, exact ensemble|t5 [seed] [wicks], practice, verify-fast, verify-gaps or verify-ladder');
}
