// Economy gates, E1 (plan 08 §5, §10): node tests/econ.mjs [--seeds=10] [--one=seed]
//   M1 mass        raw in + brought = stock + work in progress + in use + air + left town, every year, exactly
//   M2 emergence   >= 6 trade types (a pair of goods, >= 20 deals a year, >= 5 sellers); a medium (>= 25 % of deals
//                  paid in it, >= 50 % of units taken in payment passed on within 4 weeks, 3 years running)  9 of 10
//   M3 prices      paired shock runs: a drought raises grain against a basket; a clay pit next to town lowers brick
//                  (3-year means either side, shocked minus control)                                                9 of 10
//   M4 houses      built from parts by people; median build time 0.5–3 years
//   M5 facts       wealth Gini 0.35–0.7 (8 of 10); firm sizes reported, "unsupported" under 15 firms; trade is local
//                  by construction (there is no outside market)
//   M8 speed       60 years < 3 s; the same seed gives the same economy
import { makeTown, stepYear } from '../src/social/town.js';
import { attachEcon, econYear, massCheck } from '../src/social/econ/econ.js';
import { NOW_YEAR, START_YEAR } from '../src/social/kit.js';
import { hash32 } from '../src/world/seed.js';

const argv = k => process.argv.find(a => a.startsWith(`--${k}=`))?.split('=')[1];
const N = +(argv('seeds') ?? 10), SHOCK_YEAR = 2000;
const SEEDS = argv('one') ? [argv('one')] : Array.from({ length: N }, (_, i) => `econ-${i + 1}`);
const BASKET = ['firewood', 'cloth', 'pot', 'timber', 'salt', 'tool'];

function run(seed, shock) {
  const t0 = performance.now();
  const T = makeTown({ seed, until: START_YEAR }), E = attachEcon(T, { shock });
  let massBad = null;
  while (T.year < NOW_YEAR) { stepYear(T); econYear(E, T); const m = massCheck(E); if (m.diff && !massBad) massBad = { year: T.year, diff: m.diff }; }
  return { E, T, ms: performance.now() - t0, massBad };
}
// a good's price against the basket (log ratio of medians of household beliefs)
const rel = (row, g) => Math.log(row.price[g]) - BASKET.reduce((s, b) => s + Math.log(row.price[b]), 0) / BASKET.length;
const at = (E, y) => E.rows.find(r => r.year === y);
// deal prices are noisy year to year (a few dozen deals of a good), so each side is the mean of 3 years: 1-3 years after
// the shock minus 1-3 years before (plan 08 §10 said 1 year each side; widened 2026-12-05 for noise, sign test unchanged)
const win = (E, g, y0, y1) => { let s = 0; for (let y = y0; y <= y1; y++) s += rel(at(E, y), g); return s / (y1 - y0 + 1); };
function shockEffect(base, shocked, g) {
  const d = r => win(r.E, g, SHOCK_YEAR + 1, SHOCK_YEAR + 3) - win(r.E, g, SHOCK_YEAR - 3, SHOCK_YEAR - 1);
  return d(shocked) - d(base);
}
function medium(rows) {
  // the first good that passes the medium test three years running
  for (let i = 2; i < rows.length; i++) {
    const ok = k => new Set(rows[k].media.filter(m => m.share >= 0.25 && m.passed >= 0.5).map(m => m.good));
    const a = ok(i), b = ok(i - 1), c = ok(i - 2);
    for (const g of a) if (b.has(g) && c.has(g)) return { good: g, from: rows[i - 2].year };
  }
  return null;
}
const median = a => { const s = [...a].sort((x, y) => x - y); return s.length ? s[s.length >> 1] : NaN; };
const pct = (n, d) => `${n}/${d}`;

const out = [], t0 = performance.now();
for (const seed of SEEDS) {
  const base = run(seed, {}), dry = run(seed, { drought: SHOCK_YEAR }), pit = run(seed, { pit: SHOCK_YEAR });
  const rows = base.E.rows, last = rows.at(-1);
  const types = Math.max(...rows.slice(-10).map(r => r.types.length));
  const weeks = base.E.builds.map(b => b.weeks), firms = rows.flatMap(r => r.firms);
  out.push({
    seed, ms: base.ms, mass: base.massBad || dry.massBad || pit.massBad, types, medium: medium(rows),
    drought: shockEffect(base, dry, 'grain'), pitD: shockEffect(base, pit, 'brick'),
    builds: weeks.length, buildY: median(weeks) / 52, gini: last.gini, firms: firms.length, firmMax: firms.length ? Math.max(...firms) : 0,
    hunger: last.hunger, rest: last.rest, cold: last.cold,
  });
  const o = out.at(-1);
  console.log(`${seed.padEnd(8)} ${String(o.ms | 0).padStart(5)} ms  mass ${o.mass ? 'BAD ' + JSON.stringify(o.mass) : 'ok'}  types ${o.types}  medium ${o.medium ? o.medium.good + ' from ' + o.medium.from : '-'}  drought ${o.drought.toFixed(2)}  pit ${o.pitD.toFixed(2)}  houses ${o.builds} median ${o.buildY.toFixed(2)} y  gini ${o.gini.toFixed(2)}  firms ${o.firms} (max ${o.firmMax})  hunger ${o.hunger.toFixed(2)} rest ${o.rest.toFixed(2)}`);
}
// determinism: the first seed again
const again = run(SEEDS[0], {});
const fp = E => hash32(JSON.stringify(E.rows.map(r => [r.deals, r.gini, r.mass.stock, r.price])));
const det = fp(again.E) === fp((() => { const r = run(SEEDS[0], {}); return r.E; })());

const n = out.length, need = k => Math.ceil(n * k / 10);
const g = {
  M1: out.every(o => !o.mass),
  M2: out.filter(o => o.types >= 6 && o.medium).length >= need(9),
  M3: out.filter(o => o.drought > 0 && o.pitD < 0).length >= need(9),
  M4: out.every(o => o.builds > 0) && out.filter(o => o.buildY >= 0.5 && o.buildY <= 3).length >= need(9),
  M5: out.filter(o => o.gini >= 0.35 && o.gini <= 0.7).length >= need(8),
  M8: out.every(o => o.ms < 3000) && det,
};
console.log('');
console.log(`M1 mass closes every year            ${g.M1 ? 'PASS' : 'FAIL'}`);
console.log(`M2 >= 6 types and a medium           ${g.M2 ? 'PASS' : 'FAIL'}  types ${pct(out.filter(o => o.types >= 6).length, n)}, medium ${pct(out.filter(o => o.medium).length, n)}`);
console.log(`M3 drought up, pit down              ${g.M3 ? 'PASS' : 'FAIL'}  drought ${pct(out.filter(o => o.drought > 0).length, n)}, pit ${pct(out.filter(o => o.pitD < 0).length, n)}`);
console.log(`M4 median build 0.5–3 years          ${g.M4 ? 'PASS' : 'FAIL'}  ${pct(out.filter(o => o.buildY >= 0.5 && o.buildY <= 3).length, n)} in band`);
console.log(`M5 Gini 0.35–0.7                     ${g.M5 ? 'PASS' : 'FAIL'}  ${pct(out.filter(o => o.gini >= 0.35 && o.gini <= 0.7).length, n)} in band; firm tails ${out.reduce((s, o) => s + o.firms, 0) < 15 ? 'unsupported (< 15 firms)' : 'reported'}; trade local by construction`);
console.log(`M8 < 3 s and deterministic           ${g.M8 ? 'PASS' : 'FAIL'}  slowest ${Math.max(...out.map(o => o.ms)) | 0} ms, same seed same economy ${det}`);
console.log(`total ${((performance.now() - t0) / 1000).toFixed(0)} s`);
if (!Object.values(g).every(Boolean)) process.exitCode = 1;
