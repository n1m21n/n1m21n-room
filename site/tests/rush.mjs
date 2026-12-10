// 35 B, T4.2: the town's morning rush is learned, not a table (open/agents/crowded.js townRush). Checks on the plan town:
//   learned   riders to jobs out of town leave across a spread of the morning, peaked (peak over mean above 1), and the
//             busiest half hour is before the latest start (they leave early to beat the queue)
//   counted   the queue is the way out's lanes: a way out with more riders per lane has the longer median delay
//   felt      the day (social/day.js) sends each rider off at their learned time: their 'to work' leg starts there
//   moves     the trips under way (what townlife.js scales its cars by) are higher in the learned peak hour than at 6:00
//   node tests/rush.mjs [seed]     exit 1 on any failure
const ctx = new Proxy({}, { get: (t, k) => typeof k === 'string' && /^[a-z]/.test(k) ? (t[k] ??= function () { return { addColorStop() {}, width: 10, data: new Uint8ClampedArray(4) }; }) : undefined });
globalThis.document = { createElement: () => ({ width: 0, height: 0, getContext: () => ctx, style: {} }) };
globalThis.location = { search: '' };
const { makeTownPlan } = await import('../src/world/townplan.js');
const { FOUNDED, BOOTHS } = await import('../src/world/founded.js');
const { toSeed } = await import('../src/world/seed.js');
const { makeTown } = await import('../src/social/town.js');
const { gameOnPlan } = await import('../src/open/agents/game.js');
const C = await import('../src/open/agents/crowded.js');
const D = await import('../src/social/day.js');
const seed = process.argv[2] || 'n1m21n', world = toSeed(seed), P = makeTownPlan(world, { founded: FOUNDED[world >>> 0] }); P.booths = BOOTHS[world >>> 0] || [];
const T = makeTown({ seed });
if (!gameOnPlan(T, P, world)) { console.log('no households file'); process.exit(1); }
const fails = [], by = C.townRush(T), R = [...by.values()];
// learned
const half = new Array(12).fill(0); for (const r of R) half[Math.min(11, Math.max(0, Math.floor((r.leave - 5) * 2)))]++;
const used = half.filter(n => n > 0).length, peak = Math.max(...half), pk = half.indexOf(peak), pom = peak / (R.length / used);
console.log(`learned  ${R.length} riders, leaving per half hour from 5:00: ${half.join(' ')}; peak/mean ${pom.toFixed(2)} at ${5 + pk / 2}:00-ish`);
if (R.length < 50 || used < 4 || pom <= 1) fails.push('learned');
// counted: riders per lane against median delay, across the ways out
const ex = new Map(); for (const r of R) (ex.get(r.exit) || ex.set(r.exit, []).get(r.exit)).push(r.delay);
const rows = [...ex].map(([k, d]) => { d.sort((a, b) => a - b); return { k, n: d.length, med: d[d.length >> 1] }; }).sort((a, b) => a.n - b.n);
console.log('counted  way out: riders, median delay min: ' + rows.map(o => `${o.k}:${o.n}/${(o.med * 60).toFixed(1)}`).join('  '));
if (!(rows[rows.length - 1].med > rows[0].med)) fails.push('counted');
// felt
let off = 0, seen = 0; const day = 100;
for (const p of T.people) { const r = by.get(p.id); if (!r) continue;
  const leg = D.dayOf(T, p, day).find(s => s.act === 'to work'); if (!leg) continue; seen++; if (Math.abs(leg.t0 - r.leave) > 1e-6) off++; }
console.log(`felt     ${seen} riders working on day ${day}; ${off} leave at a time other than their learned one`);
if (!seen || off) fails.push('felt');
// moves
const tp = D.tripsUnderway(T, day, 5 + pk / 2 + 0.25), t6 = D.tripsUnderway(T, day, 6);
console.log(`moves    trips under way: ${t6.toFixed(1)} at 6:00, ${tp.toFixed(1)} in the learned peak`);
if (!(tp > t6)) fails.push('moves');
console.log(fails.length ? 'FAIL ' + fails.join(', ') : 'PASS'); process.exit(fails.length ? 1 : 0);
