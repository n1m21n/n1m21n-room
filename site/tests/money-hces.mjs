// 35 money r2: the town's spending a head against India's urban household consumption survey (MoSPI HCES 2023-24 fact
// sheet: urban mean MPCE Rs 6,996, Gini 0.284, the poorest 5% Rs 2,376, the richest 5% Rs 20,310). One year's spending
// in town and outside per household, a head, in rupees a month (1 tha = Rs 10), over five seeds. Nothing is tuned to it.
globalThis.document = { createElement: () => ({ getContext: () => new Proxy({}, { get: () => () => ({}) }), style: {} }) }; globalThis.location = { search: '' };
const { makeTown, stepYear, isHere } = await import('../src/social/town.js');
const HCES = { mean: 6996, gini: 0.284, low: 2376, high: 20310 };
const fails = [], rows = [];
for (const seed of ['n1m21n', 'a', 'b', 'c', 'd']) {
  const T = makeTown({ seed }), sp = new Map();
  T.onPay = (f, t, a, why) => { if ((why === 'spend in town' || why === 'spend outside') && f && T.hh.get(f.id) === f) sp.set(f.id, (sp.get(f.id) || 0) + a); };
  stepYear(T);
  const ppl = [];
  for (const h of T.hh.values()) { const ms = [...h.members].map(i => T.people[i]).filter(isHere); if (!ms.length || !sp.has(h.id)) continue; for (const _ of ms) ppl.push(sp.get(h.id) / ms.length * 10 / 12); }
  ppl.sort((a, b) => a - b); const N = ppl.length, mean = ppl.reduce((s, v) => s + v, 0) / N;
  let g = 0; ppl.forEach((v, i) => { g += (2 * (i + 1) - N - 1) * v; }); g /= N * N * mean;
  const cls = (a, b) => { const s = ppl.slice(Math.floor(a * N), Math.floor(b * N)); return s.reduce((x, v) => x + v, 0) / s.length; };
  const r = { seed, people: N, mean: Math.round(mean), gini: +g.toFixed(3), low: Math.round(cls(0, 0.05)), high: Math.round(cls(0.95, 1)) }; rows.push(r);
  if (Math.abs(r.mean / HCES.mean - 1) > 0.25) fails.push(`${seed}: mean ${r.mean} more than 25% from ${HCES.mean}`);
  if (Math.abs(r.gini - HCES.gini) > 0.06) fails.push(`${seed}: Gini ${r.gini} more than 0.06 from ${HCES.gini}`);
  if (Math.abs(r.low / HCES.low - 1) > 0.25) fails.push(`${seed}: poorest 5% ${r.low} more than 25% from ${HCES.low}`);
  if (r.high < 0.5 * HCES.high) fails.push(`${seed}: richest 5% ${r.high} under half of ${HCES.high}`);
}
for (const r of rows) console.log(`${r.seed.padEnd(7)} ${r.people} people: mean Rs ${r.mean} (survey 6,996), Gini ${r.gini} (0.284), poorest 5% Rs ${r.low} (2,376), richest 5% Rs ${r.high} (20,310)`);
console.log(fails.length ? `FAIL ${fails.length}:\n  ${fails.join('\n  ')}` : 'PASS money hces: the town spends a head like urban India in level, spread and both tails');
process.exitCode = fails.length ? 1 : 0;
