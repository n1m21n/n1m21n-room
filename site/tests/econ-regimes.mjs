// E3 Financial & Economic Regimes gate (R1–R8, M1, M6, M8; plan 08 §8e, §12):
//   node tests/econ-regimes.mjs [--seeds=10] [--regimes=R1,R2,...]
import { makeTown, stepYear } from '../src/social/town.js';
import { attachEcon, econYear, massCheck } from '../src/social/econ/econ.js';
import { REGIME_IDS } from '../src/social/econ/regimes.js';
import { NOW_YEAR, START_YEAR } from '../src/social/kit.js';

const argv = k => process.argv.find(a => a.startsWith(`--${k}=`))?.split('=')[1];
const N = +(argv('seeds') ?? 10);
const SEEDS = Array.from({ length: N }, (_, i) => `econ-${i + 1}`);
const REGIMES = argv('regimes') ? argv('regimes').split(',') : REGIME_IDS;

const median = a => { const s = [...a].sort((x, y) => x - y); return s.length ? s[s.length >> 1] : NaN; };
const mean = a => a.reduce((s, x) => s + x, 0) / a.length;
const ci95 = a => {
  const m = mean(a);
  if (a.length < 2) return { m, lo: m, hi: m };
  const v = a.reduce((s, x) => s + (x - m) ** 2, 0) / (a.length - 1);
  const hw = 1.96 * Math.sqrt(v / a.length);
  return { m, lo: m - hw, hi: m + hw };
};

function runRegime(seed, regime) {
  const t0 = performance.now();
  const T = makeTown({ seed, until: START_YEAR });
  const E = attachEcon(T, { regime });
  let massBad = null;
  let ledgerBad = null;
  while (T.year < NOW_YEAR) {
    stepYear(T);
    econYear(E, T);
    const m = massCheck(E);
    if (m.diff !== 0 && !massBad) massBad = { year: T.year, diff: m.diff };
    if ((regime === 'R3' || regime === 'R3b') && !ledgerBad) {
      let sumBal = 0;
      for (const H of E.H.values()) sumBal += H.bal || 0;
      const st = E.regime.state;
      const diff = (sumBal + st.outsideBal) - st.ledgerSupply;
      if (diff !== 0 || (regime === 'R3b' && st.ledgerSupply !== 0)) {
        ledgerBad = { year: T.year, sumBal, outside: st.outsideBal, supply: st.ledgerSupply };
      }
    }
  }
  const ms = performance.now() - t0;
  const last = E.rows.at(-1);
  const weeks = E.builds.map(b => b.weeks);
  const buildY = weeks.length ? median(weeks) / 52 : NaN;
  const wasteKg = E.wasteOut / 1000;
  return {
    regime, seed, ms, massBad, ledgerBad,
    gini: last.gini,
    buildY,
    wasteKg,
    deals: last.deals,
    hunger: last.hunger,
    houses: E.builds.length,
    firms: E.rows.reduce((s, r) => s + r.firms.length, 0),
  };
}

const tAll = performance.now();
const byRegime = Object.fromEntries(REGIMES.map(r => [r, []]));

for (const regime of REGIMES) {
  for (const seed of SEEDS) {
    byRegime[regime].push(runRegime(seed, regime));
  }
  const rs = byRegime[regime];
  const gCI = ci95(rs.map(r => r.gini));
  const bVals = rs.map(r => r.buildY).filter(Number.isFinite);
  const bCI = bVals.length ? ci95(bVals) : { m: NaN, lo: NaN, hi: NaN };
  const wCI = ci95(rs.map(r => r.wasteKg));
  const maxMs = Math.max(...rs.map(r => r.ms)) | 0;
  const massOk = rs.every(r => !r.massBad);
  const ledgerOk = rs.every(r => !r.ledgerBad);
  console.log(
    `${regime.padEnd(4)} max=${String(maxMs).padStart(4)}ms  mass=${massOk ? 'ok' : 'BAD'}  ledger=${ledgerOk ? 'ok' : 'BAD'}  ` +
    `gini=${gCI.m.toFixed(3)}[${gCI.lo.toFixed(3)},${gCI.hi.toFixed(3)}]  ` +
    `build=${bCI.m.toFixed(2)}y[${bCI.lo.toFixed(2)},${bCI.hi.toFixed(2)}]  ` +
    `waste=${(wCI.m / 1000).toFixed(1)}t[${(wCI.lo / 1000).toFixed(1)},${(wCI.hi / 1000).toFixed(1)}]  ` +
    `deals=${mean(rs.map(r => r.deals)).toFixed(0)}  hunger=${mean(rs.map(r => r.hunger)).toFixed(3)}`
  );
}

// Check M1, M8, and M6 separability (paired-difference 95% CIs on Gini, build time, waste)
const allResults = Object.values(byRegime).flat();
const m1Pass = allResults.every(r => !r.massBad && !r.ledgerBad);
const m8Pass = allResults.every(r => r.ms < 3000);

function pairedDiffCI(rA, rB, metric) {
  const diffs = [];
  for (let i = 0; i < SEEDS.length; i++) {
    const a = byRegime[rA][i][metric], b = byRegime[rB][i][metric];
    if (Number.isFinite(a) && Number.isFinite(b)) diffs.push(a - b);
  }
  if (diffs.length < 2) return false;
  const { lo, hi } = ci95(diffs);
  return lo > 0 || hi < 0;
}

// Count how many regime pairs separate on each metric, and check if >= 3 regimes are separable on >= 2 of 3 metrics
const sepMetrics = ['gini', 'buildY', 'wasteKg'];
const separableMetrics = [];
for (const m of sepMetrics) {
  let pairs = 0;
  for (let i = 0; i < REGIMES.length; i++) {
    for (let j = i + 1; j < REGIMES.length; j++) {
      if (pairedDiffCI(REGIMES[i], REGIMES[j], m)) pairs++;
    }
  }
  if (pairs >= 2) separableMetrics.push(`${m}(${pairs} pairs)`);
}
const m6Pass = separableMetrics.length >= 2;

console.log('');
console.log(`M1 mass & ledger conservation : ${m1Pass ? 'PASS' : 'FAIL'}`);
console.log(`M6 regime separability (>=2/3): ${m6Pass ? 'PASS' : 'FAIL'}  ${separableMetrics.join(', ') || 'none'}`);
console.log(`M8 runtime < 3s/seed          : ${m8Pass ? 'PASS' : 'FAIL'}  slowest=${Math.max(...allResults.map(r => r.ms)) | 0} ms`);
console.log(`total ${((performance.now() - tAll) / 1000).toFixed(1)} s`);

if (!m1Pass || !m6Pass || !m8Pass) process.exitCode = 1;
