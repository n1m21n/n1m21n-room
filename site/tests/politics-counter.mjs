// 35 physical (politics): the council counter's queue, from the homes that come to pay (council.js counterAt), and the
// line it makes in the hall (world/occupancy.js makeLive: one line behind the counter nearest the door). Node only.
//   rush     a weekday in the tax rush (March) draws more to the counter than a weekday in July
//   will     a town that pays less of its rate sends fewer: halve every home's paid share and the year's visits halve
//   line     with two windows and three benches and the rush's arrivals, a line forms behind the counter, its bodies
//            0.7 m apart toward the door, served first come first served, none stuck, all gone by closing
//   node tests/politics-counter.mjs
const { makeTownPlan } = await import('../src/world/townplan.js');
const { FOUNDED, BOOTHS } = await import('../src/world/founded.js');
const { toSeed } = await import('../src/world/seed.js');
const { makeTown } = await import('../src/social/town.js');
const { gameOnPlan } = await import('../src/open/agents/game.js');
const { townRest } = await import('../src/open/agents/together.js');
const C = await import('../src/open/agents/council.js');
const { makeLive, LINE } = await import('../src/world/occupancy.js');
const fails = [], seed = 'n1m21n', world = toSeed(seed);
const P = makeTownPlan(world, { founded: FOUNDED[world >>> 0] }); P.booths = BOOTHS[world >>> 0] || [];
const T = makeTown({ seed });
if (!gameOnPlan(T, P, world)) { console.log('no households file'); process.exit(1); }
townRest(T);
const dayPeak = d => { let m = 0, sum = 0; for (let h = 10; h < 17.75; h += 0.25) { const n = C.counterAt(T, d, h); m = Math.max(m, n); sum += n; } return [m, sum]; };
const wk = (from, to) => { const out = []; for (let d = from; d < to; d++) if (d % 7 < 5) out.push(dayPeak(d)); return out; };
const avg = a => a.reduce((s, [m]) => s + m, 0) / Math.max(1, a.length);
const mar = wk(59, 90), jul = wk(181, 212);
console.log(`rush     in the office at its busiest hour: March weekdays ${avg(mar).toFixed(1)} on average (top ${Math.max(...mar.map(x => x[0]))}), July ${avg(jul).toFixed(1)}`);
if (!(avg(mar) > 1.5 * avg(jul))) fails.push('the tax rush does not fill the office');
const year = () => { let n = 0; for (const a of T._plan.counter.days.values()) n += a.length; return n; };
const full = year(), keep = T._rest.payers;
T._rest.payers = new Map([...keep].map(([id, s]) => [id, s / 2])); T._plan.counter = null; C.counterAt(T, 0, 11);
const half = year(); T._rest.payers = keep; T._plan.counter = null;
console.log(`will     visits a year from the sample: ${full}; with every home paying half as much: ${half}`);
if (!(half < 0.7 * full)) fails.push('a town that pays less does not send fewer to the counter');
// the line, in a hall: a door at z = 0, two windows at the far wall (z = 12), three benches along the side
const frame = { doors: [{ x: 0, y: 0, z: 0, portal: 0 }], uses: [{ kind: 'pay', x: -1, y: 0, z: 12 }, { kind: 'pay', x: 1, y: 0, z: 12 }, { kind: 'sit', x: -4, y: 0, z: 6 }, { kind: 'sit', x: -4, y: 0, z: 7 }, { kind: 'sit', x: -4, y: 0, z: 8 }, { kind: 'work', x: 0, y: 0, z: 13, staffOnly: true }], rooms: [], portals: [], house: [] };
const peakNow = Math.max(...mar.map(x => x[0]));
const occ = { stateAt: () => ({ open: true }), staffIn: () => [], visitOf: () => ({ stay: C.VISITS.stay, uses: ['pay', 'buy', 'post', 'sit'] }), rate: (f, t) => (t < 300 ? peakNow / C.VISITS.stay : 0), pickVisitor: (f, i) => i, houseFill: () => 0 };
const L = makeLive(occ, { id: 'mc', type: 'municipal council' }, frame, { cap: 40 });
let maxLine = 0, order = [], gapOk = true;
for (let k = 0; k < 600 * 4; k++) {
  const before = L.line.map(a => a);
  L.step(0.25, k * 0.25);
  for (const a of before) if (!L.line.includes(a) && a.use >= 0) order.push(a.id);
  maxLine = Math.max(maxLine, L.line.length);
  const w = L.line.filter(a => a.state === 'wait');
  for (let i = 1; i < w.length; i++) { const g = Math.hypot(w[i].x - w[i - 1].x, w[i].z - w[i - 1].z); if (Math.abs(g - LINE.gap) > 0.25 && L.line.indexOf(w[i]) === L.line.indexOf(w[i - 1]) + 1) gapOk = false; }
}
const sorted = order.every((id, i) => i === 0 || id > order[i - 1]);
console.log(`line     ${peakNow} in the office at the rush's peak: longest line ${maxLine} (max ${LINE.max}), queued ${L.stats.queued}, served in order ${sorted}, spaced ${LINE.gap} m ${gapOk}, stuck ${L.stats.stuckMax.toFixed(1)} sim-min, left ${L.agents.length} inside at the end`);
if (!(maxLine >= 3)) fails.push('no line formed at the rush');
if (!sorted) fails.push('the line was not served in order');
if (!gapOk) fails.push('the line is not spaced a body apart');
if (L.agents.length) fails.push(`${L.agents.length} still inside after the arrivals stopped`);
// clerks: the office's posts held by townspeople, who walk in from home on the days the rate paid for
const { dayOf } = await import('../src/social/day.js');
const { staffAt } = await import('../src/open/agents/game.js');
const K = C.clerksOf(T), want = (await import('../src/world/occupancy.js')).STAFF['municipal council'].reduce((s, [, k]) => s + k, 0) * C.councilStands(T).length;
let walked = 0, home = 0, days = 0, inside = 0;
for (let d = 1; d < 15; d++) { if (d % 7 === 6) continue; days++; const open = C.officeOpen(T, d);
  for (const [id] of K) { const ds = dayOf(T, T.people[id], d), w = ds.find(s => s.where === 'work');
    if (open && w && w.chunk === K.get(id).at && ds.some(s => s.act === 'to work')) walked++; if (!open && !w) home++; } }
const q0 = [...K.values()][0]?.at; if (q0) for (let d = 1; d < 15; d++) if (d % 7 !== 6 && C.officeOpen(T, d)) { inside = staffAt(T)({ type: 'municipal council', x: q0.x, z: q0.z }, d * 1440 + 12 * 60).length; break; }
console.log(`clerks   ${K.size} townspeople hold the office's ${want} posts; over two weeks ${walked} walks in to the office, ${home} days at home when it was unpaid; ${inside} inside at noon on an open day`);
if (!(K.size >= want * 0.6)) fails.push('too few townspeople hold the office posts');
if (!(walked > 0 && inside > 0)) fails.push('no clerk walks in to the office');
console.log(fails.length ? `FAIL\n  ${fails.join('\n  ')}` : 'PASS politics counter: the rush and the town\'s will fill the office, and the overflow stands in line');
process.exit(fails.length ? 1 : 0);
