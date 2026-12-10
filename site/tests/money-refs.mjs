// 35 money r3 (References): the town's homes and shops against India's surveys, one year of the history run per seed.
// Nothing is tuned to these; the sizes in kit.js are what they were. 1 tha = Rs 10 (kit.js HOME note).
//   rent    rent paid as a share of all the homes' spending (renters and owners together, as the survey counts it)
//           against MoSPI HCES 2023-24 urban: rent 6.58% of MPCE (HCES 2023-24 press note, non-food components)
//   yield   a home's rent a year over its price (kit.js HOME) against ANAROCK Q1 2024: 2.9% (Delhi) to 4.45% (Bengaluru)
//   shops   output (sales) per establishment, value added (sales less stock) per worker and start capital, against MoSPI
//           ASUSE 2023-24 (all India, rural and urban; factsheet and press note): GVO a year Rs 4,91,862 per establishment,
//           GVA Rs 1,49,742 per worker, fixed assets Rs 3,24,075 per establishment
// A report, ours beside each reference: lines out of band print OFF and stay open on the money card (exit 0).
// Found 2026-12-10: rents are half of what homes spend. They are not set by HOME: the rent index (town.js housing) climbs
// until a newcomer's pay less rent equals HOUSING.origin of it, so rent settles near 46% of pay whatever HOME says
// (rebased rents only pushed the index to 5.8). Open for the housing card.
//   node tests/money-refs.mjs
globalThis.document = { createElement: () => ({ getContext: () => new Proxy({}, { get: () => () => ({}) }), style: {} }) }; globalThis.location = { search: '' };
const { makeTown, stepYear } = await import('../src/social/town.js');
const { HOME, BUSINESSES } = await import('../src/social/kit.js');
const SRC = { rent: 0.0658, yieldLo: 0.029, yieldHi: 0.0445, gvo: 491862, gvaW: 149742, assets: 324075 };
const rows = [];
for (const seed of ['n1m21n', 'a', 'b', 'c', 'd']) {
  const T = makeTown({ seed }), F = { rent: 0, spend: 0 }, B = new Map();
  T.onPay = (f, t, a, why) => {
    if (why === 'rent') F.rent += a;
    if ((why === 'spend in town' || why === 'spend outside') && f && T.hh.get(f.id) === f) F.spend += a;
    if (why === 'sales in town' || why === 'sales outside') { const o = B.get(t) || B.set(t, { rev: 0, stock: 0 }).get(t); o.rev += a; }
    if (why === 'stock') { const o = B.get(f) || B.set(f, { rev: 0, stock: 0 }).get(f); o.stock += a; }
  };
  stepYear(T);
  const bs = [...B.entries()].filter(([b]) => b && b.kind);
  const gvo = bs.reduce((s, [, o]) => s + o.rev, 0) / bs.length * 10;
  const workers = bs.reduce((s, [b]) => s + 1 + (b.staff?.length || 0), 0);
  const gvaW = bs.reduce((s, [, o]) => s + o.rev - o.stock, 0) / workers * 10;
  const cap = bs.reduce((s, [b]) => s + BUSINESSES[b.kind].capital, 0) / bs.length * 10;
  rows.push({ seed, rent: F.rent / (F.rent + F.spend), shops: bs.length, gvo, gvaW, cap });
}
const ys = Object.entries(HOME).map(([k, h]) => [k, h.rent / h.price]);
const f = x => Math.round(x).toLocaleString('en-IN');
for (const r of rows) console.log(`${r.seed.padEnd(7)} rent ${(100 * r.rent).toFixed(2)}% of spending (survey 6.58) · ${r.shops} shops: sales Rs ${f(r.gvo)} each (ASUSE 4,91,862), value added Rs ${f(r.gvaW)} a worker (1,49,742), start capital Rs ${f(r.cap)} (fixed assets 3,24,075)`);
console.log(`yield  ${ys.map(([k, y]) => `${k} ${(100 * y).toFixed(2)}%`).join(', ')} (ANAROCK Q1 2024: 2.9-4.45%)`);
const fails = [], mean = k => rows.reduce((s, r) => s + r[k], 0) / rows.length;
if (Math.abs(mean('rent') / SRC.rent - 1) > 0.25) fails.push(`rent share ${(100 * mean('rent')).toFixed(2)}% more than 25% from 6.58%`);
for (const [k, y] of ys) if (y < SRC.yieldLo || y > SRC.yieldHi) fails.push(`${k} yield ${(100 * y).toFixed(2)}% outside 2.9-4.45%`);
// the survey is all India, rural and urban, and mostly one-person stalls; a town's shops may sit above it, not below it
// or more than twice it
for (const [k, v] of [['gvo', SRC.gvo], ['gvaW', SRC.gvaW], ['cap', SRC.assets]]) if (mean(k) < 0.75 * v || mean(k) > 2 * v) fails.push(`${k} Rs ${f(mean(k))} outside 0.75-2x the survey's Rs ${f(v)}`);
console.log(fails.length ? `OFF ${fails.length} (open on the money card):\n  ${fails.join('\n  ')}` : 'ALL IN BAND: rents, yields and shops sit with the surveys');
