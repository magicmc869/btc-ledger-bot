import { loadBinance, loadPractice } from '../infra/candles.mjs';
import { runLedger, scoreOf } from '../kit/harness-src/sim/btc-ledger/ledger.ts';
import { ASSETS, Bot, CONFIG, DAY_SIGNAL_STEP, FALLBACK_STEP, History, Portfolio, WARMUP, choose } from './main.ts';

const SCALE = 1_000_000_000_000n;
const BARS = 288;
const DAY = 96;
const TRAIN = 300 * DAY;
const HOLDOUT = 301 * DAY;
const LIMITS = [105n, 110n, 115n, 120n].map(n => SCALE * n / 100n);
const NOISE_SEED = 0x17ae62b3;
const method = process.argv[2];
const historical = ['exact', 'neighbors', 'verify-fast'].includes(method);
const data = historical ? await loadBinance(new URL('../infra/data/', import.meta.url).pathname) : undefined;
const clean = data?.steps;
let steps = clean;
if (historical && steps.length !== 400 * DAY) throw new Error('Expected the archived 400-day series');

function noisySteps(seed, closeNoise, wicks) {
  const random = generator(seed);
  return clean.map(row => row.map(candle => {
    const shift = BigInt(random() % 6001) - 3000n;
    const spike = random() % 100;
    const c = closeNoise ? candle.c * (1_000_000n + shift) / 1_000_000n : candle.c;
    const { o } = candle;
    let h = candle.h > c ? candle.h : c;
    let l = candle.l < c ? candle.l : c;
    if (wicks && spike === 0) h = h * 102n / 100n;
    if (wicks && spike === 1) l = l * 98n / 100n;
    return { ...candle, o, c, h, l };
  }));
}

function generator(seed) {
  return () => {
    seed ^= seed << 13;
    seed ^= seed >>> 17;
    seed ^= seed << 5;
    return seed >>> 0;
  };
}

function q(sorted, p) {
  const i = (sorted.length - 1) * p;
  const j = Math.floor(i);
  return sorted[j] + (sorted[Math.ceil(i)] - sorted[j]) * (i - j);
}

function stats(results, from, to) {
  const chosen = results.filter(r => r.i >= from && r.i + BARS <= to);
  const sorted = chosen.map(r => Number(r.score) / Number(SCALE)).sort((a, b) => a - b);
  const tails = LIMITS.map(limit => {
    const hits = chosen.filter(r => r.score > limit);
    const ranges = [];
    let previous = -Infinity;
    for (const hit of hits) {
      const at = new Date(hit.t).toISOString();
      if (hit.i > previous + BARS) ranges.push({ first: at, last: at, count: 0 });
      const episode = ranges.at(-1);
      episode.last = at;
      episode.count++;
      previous = hit.i;
    }
    return { count: hits.length, rate: hits.length / chosen.length, episodes: ranges.length, ranges };
  });
  return { n: chosen.length, mean: sorted.reduce((a, b) => a + b, 0) / chosen.length,
    p10: q(sorted, 0.10), p99: q(sorted, 0.99), max: sorted.at(-1),
    maxStart: new Date(chosen.reduce((a, b) => a.score >= b.score ? a : b).t).toISOString(),
    noTrades: chosen.filter(r => !r.trades).length,
    ddOver4: chosen.filter(r => r.drawdown_ppm > 40_000n).length / chosen.length, tails };
}

function result(i, score) {
  return { i, t: data.window.start_ms + i * 900_000, ...score };
}

function exact(i, makeBot) {
  const bot = makeBot();
  return runLedger(ASSETS, steps.slice(i, i + BARS), (k, c) => bot(c)).score;
}

function currentBot(config) {
  const bot = new Bot(config);
  return c => bot.decide(c.asset, c.t, c.o, c.c);
}

async function baseline() {
  const { Bot: Round2 } = await import('../t5/main.ts');
  return () => {
    const bot = new Round2();
    return c => bot.decide(c.asset, c.t, c.o, c.c, c.h, c.l);
  };
}

function report(results) {
  return {
    full: stats(results, 0, steps.length),
    train: stats(results, 0, TRAIN),
    holdout: stats(results, HOLDOUT, steps.length),
  };
}

function featuresAcross(end) {
  const history = ASSETS.map(() => new History());
  return steps.slice(0, end).map(step => {
    const row = [undefined, undefined, undefined];
    for (const c of step) {
      const a = ASSETS.indexOf(c.asset);
      row[a] = history[a].push(c.t, Math.log(Number(c.c)));
    }
    return row;
  });
}

// Empty positions have constant equity. Skipping those bars preserves the exact score.
// The official ledger is used independently for the published results.
function fast(i, config, features, short, long) {
  const portfolio = new Portfolio(config);
  const curve = [SCALE];
  let latestClose;
  const end = i + BARS - 1;
  const entryEnd = i + FALLBACK_STEP - 4;
  const exitStart = i + FALLBACK_STEP - 1;
  let k = i + WARMUP + 3;
  while (k <= end) {
    const t = steps[k][0].t;
    portfolio.expire(t);
    const held = portfolio.position?.asset ?? portfolio.order?.asset;
    if (!held && k < exitStart) {
      const candidateAfter = k + Math.max(0, (portfolio.entryTime() - t) / 900_000);
      const day = i + DAY_SIGNAL_STEP - 1;
      const shortEntry = candidateAfter < day ? short.next[candidateAfter] : day;
      const entry = shortEntry < day ? shortEntry : long.next[Math.max(day, candidateAfter)];
      if (!(entry <= entryEnd)) {
        k = exitStart;
        continue;
      }
      if (entry !== k) {
        k = Math.min(entry, exitStart);
        continue;
      }
    }
    if (!held && k >= exitStart && portfolio.trades) break;
    const leaders = (k < i + DAY_SIGNAL_STEP - 1 ? short : long).leaders;
    const asset = held ?? (k < exitStart ? leaders[k] : 'ETH');
    const a = ASSETS.indexOf(asset);
    const candle = steps[k][a];
    if (candle?.asset !== asset) throw new Error('Fast replay requires a complete grid');
    const { t: closeTime, o, c } = candle;
    portfolio.decide(asset, closeTime, o, c, features[k][a],
      k <= entryEnd ? leaders[k] : undefined, k - i + 1, k === end);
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

function leaderSeries(config, features, hasDay) {
  const leaders = features.map((_, i) => i > 0
    ? choose(features[i - 1], config, hasDay && config.day !== false) : undefined);
  const next = new Int32Array(features.length);
  let candidate = features.length;
  for (let k = features.length - 1; k >= 0; k--) {
    const leader = leaders[k];
    if (leader && features[k][ASSETS.indexOf(leader)]?.r4 > -0.004) candidate = k;
    next[k] = candidate;
  }
  return { leaders, next };
}

function fastReport(config, features, end) {
  const short = leaderSeries(config, features, false);
  const long = leaderSeries(config, features, true);
  const rows = [];
  for (let i = 0; i + BARS <= end; i++) {
    rows.push(result(i, fast(i, config, features, short, long)));
  }
  return rows;
}

if (method === 'neighbors') {
  const cases = [
    ['selected', {}], ['move 3.1%', { move: 0.031 }], ['move 3.5%', { move: 0.035 }],
    ['expansion 1.25x', { expansion: 1.25 }], ['expansion 1.55x', { expansion: 1.55 }],
    ['trail 3.6%', { trail: 0.036 }], ['trail 4.2%', { trail: 0.042 }],
    ['risk 1.2%', { riskBps: 120 }], ['risk 1.4%', { riskBps: 140 }],
    ['12h only', { day: false }],
  ];
  if (process.argv[3] === 'noise') steps = noisySteps(NOISE_SEED, true, true);
  const features = featuresAcross(TRAIN);
  for (const [name, delta] of cases) {
    const cfg = { ...CONFIG, ...delta };
    console.log(JSON.stringify({ name, training: stats(fastReport(cfg, features, TRAIN), 0, TRAIN) }));
  }
} else if (method === 'exact') {
  const names = process.argv.length > 3 ? process.argv.slice(3) : ['selected'];
  const makeBaseline = names.some(name => name.split(':')[0] === 't5') ? await baseline() : undefined;
  for (const name of names) {
    const [policy, noise, seedText] = name.split(':');
    if (!['selected', 't5'].includes(policy) || (noise && !['both', 'wicks'].includes(noise))) {
      throw new Error('Use selected or t5 with an optional :both or :wicks suffix and seed');
    }
    const seed = seedText === undefined ? NOISE_SEED : Number(seedText);
    steps = noise ? noisySteps(seed, noise === 'both', true) : clean;
    const makeBot = policy === 't5' ? makeBaseline : () => currentBot(CONFIG);
    const results = [];
    let rejections = 0;
    for (let i = 0; i + BARS <= steps.length; i++) {
      const bot = makeBot();
      const { score, engine } = runLedger(ASSETS, steps.slice(i, i + BARS), (_, c) => bot(c));
      rejections += engine.log.filter(event => event.kind === 'rejected').length;
      results.push(result(i, score));
    }
    console.log(JSON.stringify({ name, rejections, ...report(results) }));
  }
} else if (method === 'verify-fast') {
  const features = featuresAcross(TRAIN);
  const short = leaderSeries(CONFIG, features, false);
  const long = leaderSeries(CONFIG, features, true);
  for (let i = 0; i + BARS <= TRAIN; i += Number(process.argv[3] || 1)) {
    const a = fast(i, CONFIG, features, short, long);
    const b = exact(i, () => currentBot(CONFIG));
    for (const key of Object.keys(a)) {
      if (a[key] !== b[key]) throw new Error(`${i} ${key}: ${a[key]} vs ${b[key]}`);
    }
  }
  console.log('Checked windows match the official ledger in every score field');
} else if (method === 'verify-gaps') {
  const random = generator(NOISE_SEED);
  function sample(min, max) {
    const gaps = new Set();
    while (gaps.size < 5) gaps.add(min + random() % (max - min));
    return gaps;
  }
  const start = 1_800_000 * 900_000;
  let tested = 0;
  for (let j = 0; j < 2048; j++) {
    const btc = j === 0 ? new Set([266, 268, 270, 272, 274])
      : sample(j % 4 ? 260 : 0, BARS);
    const eth = j === 0 ? new Set([276, 278, 280, 282, 284])
      : sample(j % 5 ? 260 : 0, BARS);
    const sol = sample(j % 3 ? 260 : 0, BARS);
    const ray = sample(j % 3 ? 260 : 0, BARS);
    const prices = [99_999_999_999_999_999_999n, 11_111_111_111_111_111_183n, 9_007_199_254_741_129n];
    const gaps = [eth, sol, ray];
    const bars = Array.from({ length: BARS }, (_, k) => btc.has(k) ? []
      : ASSETS.flatMap((asset, a) => {
        if (gaps[a].has(k)) return [];
        const p = prices[a];
        return [{ asset, t: start + k * 900_000, o: p, c: p, h: p, l: p, v: 0n }];
      }));
    const bot = currentBot(CONFIG);
    const { score, engine } = runLedger(ASSETS, bars, (_, candle) => bot(candle));
    const fills = engine.log.filter(e => e.kind === 'fill');
    if (score.trades !== 2 || fills[0].asset !== 'ETH' || fills[0].side !== 'buy'
      || fills[0].btc !== 200_000_000_000n || fills[1].side !== 'sell') {
      throw new Error('Fallback failed in case ' + j);
    }
    tested++;
  }
  console.log(tested + ' gap replays filled both sides of the ETH fallback');
} else if (method === 'verify-ladder') {
  const start = 1_800_000 * 900_000;
  const flat = 1_000_000_000_000_000n;
  let ray = flat;
  const bars = Array.from({ length: BARS }, (_, k) => ASSETS.map(asset => {
    const t = start + k * 900_000;
    const o = asset === 'RAY' ? ray : flat;
    if (asset === 'RAY' && k >= 75 && k < 138) ray = ray * 1005n / 1000n;
    if (asset === 'RAY' && k === 138) ray = ray * 930n / 1000n;
    const c = asset === 'RAY' ? ray : flat;
    return { asset, t, o, c, h: o > c ? o : c, l: o < c ? o : c, v: 0n };
  }));
  const bot = currentBot(CONFIG);
  const orders = [];
  const { engine } = runLedger(ASSETS, bars, (_, candle) => {
    const raw = bot(candle);
    const action = JSON.parse(raw);
    if (action.action !== 'hold') orders.push({ asset: candle.asset, ...action });
    return raw;
  });
  const buys = orders.filter(order => order.action === 'buy');
  if (buys.length < 2 || buys[0].pct !== 20 || orders.some(order => order.asset !== 'RAY')
      || orders.at(-1).action !== 'sell' || engine.log.some(event => event.kind === 'rejected')) {
    throw new Error('Expected the probe, add and complete exit: ' + JSON.stringify(orders));
  }
  console.log('Synthetic trend filled ' + buys.map(order => order.pct + '%').join(' + ') + ' buys and a full exit');
} else if (method === 'practice') {
  const kit = new URL('../kit/u-elha-btc-ledger-trade-14-assets-keep-the-most-2f05f6c4-kit/', import.meta.url);
  const practice = await loadPractice(kit.pathname);
  const bot = currentBot(CONFIG);
  const { score, engine } = runLedger(ASSETS, practice.steps, (k, c) => bot(c));
  console.log(score, engine.log.filter(e => e.kind !== 'hold'));
} else {
  throw new Error('Use neighbors [noise] | exact [selected|t5][:both|:wicks][:seed] | verify-fast | verify-gaps | verify-ladder | practice');
}
