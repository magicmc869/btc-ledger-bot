import { loadBinance, loadPractice } from '../infra/candles.mjs';
import { runLedger, scoreOf } from '../kit/harness-src/sim/btc-ledger/ledger.ts';
import { ASSETS, Bot, CONFIG, FALLBACK_STEP, History, Portfolio, WARMUP, choose } from './main.ts';

const SCALE = 1_000_000_000_000n;
const BARS = 288;
const DAY = 96;
const TRAIN = 300 * DAY;
const LIMITS = [105n, 110n, 115n, 120n].map(n => SCALE * n / 100n);
const data = await loadBinance(new URL('../infra/data/', import.meta.url).pathname);
const { window, steps } = data;
const method = process.argv[2];
if (steps.length !== 400 * DAY) throw new Error('Expected the archived 400-day series');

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
    const days = [...new Set(hits.map(r => new Date(r.t).toISOString().slice(0, 10)))];
    let last = -Infinity;
    let episodes = 0;
    for (const hit of hits) {
      if (hit.i > last + BARS) episodes++;
      last = hit.i;
    }
    const dd = hits.map(r => Number(r.drawdown_ppm)).sort((a, b) => a - b);
    return { count: hits.length, rate: hits.length / chosen.length, days,
      episodes, dd50: dd.length ? q(dd, 0.5) : null, dd95: dd.length ? q(dd, 0.95) : null };
  });
  return { n: chosen.length, mean: sorted.reduce((a, b) => a + b, 0) / chosen.length,
    p10: q(sorted, 0.10), p99: q(sorted, 0.99), max: sorted.at(-1),
    maxStart: new Date(chosen.reduce((a, b) => a.score >= b.score ? a : b).t).toISOString(),
    noTrades: chosen.filter(r => !r.trades).length,
    ddOver4: chosen.filter(r => r.drawdown_ppm > 40_000n).length / chosen.length, tails };
}

function result(i, score) {
  return { i, t: window.start_ms + i * 900_000, ...score };
}

function exact(i, makeBot) {
  const bot = makeBot();
  return runLedger(ASSETS, steps.slice(i, i + BARS), (k, c) => bot(c)).score;
}

function currentBot(config) {
  const bot = new Bot(config);
  return c => bot.decide(c.asset, c.t, c.o, c.c, c.h, c.l);
}

async function reference(name) {
  const source = await import(`../${name}/main.ts`);
  return () => {
    if (name === 's1') {
      const bot = new source.Bot();
      return c => bot.decide({ asset: c.asset, t: c.t, open: String(c.o), close: String(c.c) });
    }
    if (name === 's2') {
      const bot = new source.Bot();
      return c => bot.decide(c.asset, c.t, c.o, c.c);
    }
    const bot = new source.Trader();
    return c => bot.decide(c.asset, c.t, c.o, c.c, c.h, c.l);
  };
}

function report(results) {
  return {
    full: stats(results, 0, steps.length),
    train: stats(results, 0, TRAIN),
    holdout: stats(results, steps.length - 99 * DAY, steps.length),
  };
}

function featuresAcross(end) {
  const history = ASSETS.map(() => new History());
  return steps.slice(0, end).map(step => {
    const row = [undefined, undefined, undefined];
    for (const c of step) {
      const a = ASSETS.indexOf(c.asset);
      row[a] = history[a].push(c.t, Math.log(Number(c.h)), Math.log(Number(c.l)), Math.log(Number(c.c)));
    }
    return row;
  });
}

// Empty positions have constant equity. Skipping those bars preserves the exact score.
// The official ledger is used independently for the published results.
function fast(i, config, features, leaders, next) {
  const portfolio = new Portfolio(config);
  const curve = [SCALE];
  let latestClose;
  const end = i + BARS - 1;
  const entryEnd = i + FALLBACK_STEP - 4;
  const exitStart = i + FALLBACK_STEP - 1;
  let k = i + WARMUP + 1;
  while (k <= end) {
    const t = steps[k][0].t;
    portfolio.expire(t);
    const held = portfolio.position?.asset ?? portfolio.order?.asset;
    if (!held && k < exitStart) {
      const candidateAfter = k + Math.max(0, (portfolio.entryTime() - t) / 900_000);
      const entry = candidateAfter <= entryEnd ? next[candidateAfter] : exitStart;
      if (entry !== k) {
        k = Math.min(entry, exitStart);
        continue;
      }
    }
    if (!held && k >= exitStart && portfolio.trades) break;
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

function leaderSeries(config, features) {
  const leaders = features.map((_, i) => i > 0 && config.mode !== 'fallback'
    ? choose(features[i - 1], config) : undefined);
  const next = new Int32Array(features.length);
  let candidate = features.length;
  for (let k = features.length - 1; k >= 0; k--) {
    const leader = leaders[k];
    if (leader && features[k][ASSETS.indexOf(leader)]?.r4 > -0.004) candidate = k;
    next[k] = candidate;
  }
  return { leaders, next };
}

function measure(config, features) {
  const { leaders, next } = leaderSeries(config, features);
  const rows = [];
  for (let i = 0; i + BARS <= TRAIN; i++) {
    rows.push(result(i, fast(i, config, features, leaders, next)));
  }
  const report = stats(rows, 0, TRAIN);
  const early = stats(rows, 0, TRAIN / 2);
  const late = stats(rows, TRAIN / 2, TRAIN);
  const weights = [0.15, 1, 1.5, 2];
  // Score both the rate and the number of non-overlapping market episodes.
  const value = report.tails.reduce((sum, tail, j) =>
    sum + weights[j] * (tail.rate * 100 + Math.min(tail.episodes, 5) * 0.20), 0);
  return { config: { ...config, brakeBps: Number(config.brakeBps) }, value, report,
    halves: [early, late].map(s => ({ counts: s.tails.map(t => t.count),
      episodes: s.tails.map(t => t.episodes), max: s.max })) };
}

if (method === 'neighbors') {
  if (steps.slice(0, TRAIN).some(step => step.length !== ASSETS.length)) {
    throw new Error('Training data must provide all candles for the fast sweep');
  }
  const features = featuresAcross(TRAIN);
  const settings = [
    ['selected', CONFIG],
    ['strongest', { ...CONFIG, mode: 'strongest', move: 0.05, startPct: 100 }],
    ['direct breakout', { ...CONFIG, startPct: 100 }],
    ['half-size breakout', { ...CONFIG, startPct: 50 }],
    ['without profit exit', { ...CONFIG, harvest: Infinity }],
    ['peer confirmation', { ...CONFIG, peer: 0 }],
    ['strict high', { ...CONFIG, highBuffer: 0 }],
  ];
  for (const [parameter, values] of Object.entries({
    add: [0.003, 0.006, 0.008], breakout: [12, 48], brakeBps: [250n, 350n],
    expansion: [1.15, 1.35], harvest: [0.20, 0.22], move: [0.04, 0.05],
    highBuffer: [0.00125, 0.00375, 0.005], trail: [0.020, 0.027],
  })) {
    for (const value of values) settings.push([`${parameter}=${value}`, { ...CONFIG, [parameter]: value }]);
  }
  for (const [name, config] of settings) console.log(JSON.stringify({ name, ...measure(config, features) }));
} else if (method === 'exact') {
  const names = process.argv.slice(3);
  for (const name of names) {
    const config = name === 'selected' ? CONFIG
      : name === 'strongest' ? { ...CONFIG, mode: 'strongest', move: 0.05, startPct: 100 }
      : name === 'fallback' ? { ...CONFIG, mode: 'fallback' } : undefined;
    const makeBot = config ? () => currentBot(config) : await reference(name);
    const results = [];
    for (let i = 0; i + BARS <= steps.length; i++) {
      results.push(result(i, exact(i, makeBot)));
    }
    console.log(JSON.stringify({ name, ...report(results) }));
  }
} else if (method === 'verify-fast') {
  const features = featuresAcross(TRAIN);
  const { leaders, next } = leaderSeries(CONFIG, features);
  for (let i = 0; i + BARS <= TRAIN; i++) {
    const a = fast(i, CONFIG, features, leaders, next);
    const b = exact(i, () => currentBot(CONFIG));
    for (const key of Object.keys(a)) {
      if (a[key] !== b[key]) throw new Error(`${i} ${key}: ${a[key]} vs ${b[key]}`);
    }
  }
  console.log('All training windows match the official ledger in every score field');
} else if (method === 'verify-gaps') {
  let seed = 0x17ae62b3;
  function random() {
    seed ^= seed << 13;
    seed ^= seed >>> 17;
    seed ^= seed << 5;
    return seed >>> 0;
  }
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
    if (asset !== 'RAY') return { asset, t, o: flat, c: flat, h: flat, l: flat, v: 0n };
    const o = ray;
    if (k >= 80 && k < 160) ray = ray * 1003n / 1000n;
    if (k === 160) ray = ray * 976n / 1000n;
    const h = ray > o ? ray : o;
    const l = ray < o ? ray : o;
    return { asset, t, o, c: ray, h, l, v: 0n };
  }));
  const bot = currentBot(CONFIG);
  const orders = [];
  const { engine, score } = runLedger(ASSETS, bars, (_, candle) => {
    const raw = bot(candle);
    const action = JSON.parse(raw);
    if (action.action !== 'hold') orders.push({ asset: candle.asset, ...action });
    return raw;
  });
  const pct = orders.map(order => order.pct);
  if (score.trades !== 4 || orders.some(order => order.asset !== 'RAY') ||
    pct[0] !== 20 || pct[1] !== 30 || pct[2] < 45 || pct[2] > 50 || pct[3] !== 100 ||
    orders.at(-1).action !== 'sell' || engine.log.some(event => event.kind === 'rejected')) {
    throw new Error('Expected all three buys and a complete chandelier exit: ' + JSON.stringify(orders));
  }
  console.log('Synthetic trend filled ' + pct.slice(0, 3).join('% + ') + '% buys and the trailing exit');
} else if (method === 'practice') {
  const kit = new URL('../kit/u-elha-btc-ledger-trade-14-assets-keep-the-most-2f05f6c4-kit/', import.meta.url);
  const practice = await loadPractice(kit.pathname);
  const bot = currentBot(CONFIG);
  const { score, engine } = runLedger(ASSETS, practice.steps, (k, c) => bot(c));
  console.log(score, engine.log.filter(e => e.kind !== 'hold'));
} else {
  throw new Error('Use neighbors | exact selected strongest fallback s1 s2 s3 | verify-fast | verify-gaps | verify-ladder | practice');
}
