// S5 people in buildings (world/occupancy.js), headless:
//   1. jobs: every facility on seed 1 gets its section-8 roster from the citizens; posts, vacancies, no one with two jobs
//   2. grey box (a post office counter hall + back office): staff in only in hours, visitors arrive and leave, nobody
//      stuck for 5 sim-minutes, everyone out at closing
//   3. the town hall's house fills for a show night and empties after (seated crowd as a drawn prefix)
//   4. tier 2: counts for all ~460 buildings at 10:00, 19:30 and 03:00, and what that costs
//   node tests/occupancy.mjs        -> build-cache/review/occupancy/occupancy.json, exit 1 on a failed check
import fs from 'node:fs';
import path from 'node:path';
import { performance } from 'node:perf_hooks';

const ctx = new Proxy({}, { get: (t, k) => k in t ? t[k] : /^create(Linear|Radial)Gradient$|^createPattern$/.test(k) ? () => ({ addColorStop() {} })
  : k === 'getImageData' ? (x, y, w, h) => ({ data: new Uint8ClampedArray(w * h * 4), width: w, height: h }) : k === 'measureText' ? s => ({ width: String(s).length * 8 }) : () => {},
  set: (t, k, v) => (t[k] = v, true) });
globalThis.document ??= { createElement: () => ({ width: 0, height: 0, style: {}, getContext: () => ctx }) };

const ROOT = path.resolve(import.meta.dirname, '..'), OUT = path.resolve(ROOT, '../build-cache/review/occupancy');
fs.mkdirSync(OUT, { recursive: true });
const { makeOccupancy, frameOf, stubStateAt } = await import(ROOT + '/src/world/occupancy.js');
const { makeTownPlan } = await import(ROOT + '/src/world/townplan.js');
const { greyBox } = await import(ROOT + '/src/world/occupancy_greybox.js');
const fails = [], ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails.push(m); };
const R = {};

// 1. jobs
const plan = makeTownPlan(1);
let t0 = performance.now();
const occ = makeOccupancy({ plan, seed: 1 });
R.jobs = { facilities: occ.facs.length, posts: occ.jobs.posts, vacant: occ.jobs.vacant, ms: Math.round(performance.now() - t0) };
const ids = [...occ.jobs.rosters.values()].flat().map(p => p.id).filter(i => i >= 0);
ok(occ.facs.length >= 440, `facilities with a roster: ${occ.facs.length}`);
ok(new Set(ids).size === ids.length, `posts ${R.jobs.posts}, filled ${ids.length}, nobody holds two (${R.jobs.ms} ms)`);
ok(R.jobs.vacant === 0, `vacant posts ${R.jobs.vacant}`);
const po = occ.facs.find(f => f.type === 'post office');
ok(occ.jobOf(occ.roster(po.id)[0].id) === po.id, `jobOf(citizen) names the facility: ${po.id}`);

// 2. grey box: a post office, Tuesday 08:00 -> 18:30 at 1 sim-minute a second, 4 steps a second
{
  const G = greyBox(), f = { ...po };
  const live = occ.live(f, G.frame, { cap: 40, t0: 1440 + 8 * 60, seed: 1 });
  const dt = 0.25, log = []; let staffBefore = 0, staffIn = 0, staffAfter = 0, maxStill = 0, outAtClose = null;
  for (let t = 1440 + 8 * 60; t < 1440 + 18.5 * 60; t += dt) {
    live.step(dt, t);
    const m = t % 1440, staff = live.agents.filter(a => a.role !== 'visitor').length, vis = live.agents.filter(a => a.role === 'visitor').length;
    if (m < 9 * 60 - 1) staffBefore = Math.max(staffBefore, staff - 1);              // the watchman stays
    if (m > 9 * 60 + 15 && m < 17 * 60) staffIn = Math.max(staffIn, staff);
    if (m > 17 * 60 + 30) staffAfter = Math.max(staffAfter, staff - 1);
    if (m >= 17 * 60 + 20 && outAtClose == null) outAtClose = vis;
    maxStill = Math.max(maxStill, ...live.agents.map(a => a.still));
    if (Math.abs(m % 30) < dt / 2) log.push({ at: `${Math.floor(m / 60)}:${String(Math.round(m % 60)).padStart(2, '0')}`, staff, visitors: vis, using: live.agents.filter(a => a.state === 'use').length });
  }
  R.greybox = { ...live.stats, staffIn, staffBefore, staffAfter, outAtClose, maxStill: +maxStill.toFixed(2), log };
  ok(staffBefore <= 0 && staffAfter <= 0, `staff only in hours (before 9: ${staffBefore} extra, after 17:30: ${staffAfter} extra, watchman apart)`);
  ok(staffIn >= occ.roster(f.id).length - 1, `staff on duty ${staffIn} of roster ${occ.roster(f.id).length}`);
  ok(live.stats.arrived >= 20 && live.stats.left >= live.stats.arrived - 2, `visitors arrived ${live.stats.arrived}, left ${live.stats.left}`);
  ok(maxStill < 5, `longest without progress ${maxStill.toFixed(2)} sim-min (< 5); walked through a jam ${live.stats.ghosted} times`);
  ok(outAtClose === 0, `visitors inside 20 min after closing: ${outAtClose}`);
}

// 3. the town hall on a show night (Thursday): 18:00 -> 22:15
{
  const { buildTownHall } = await import(ROOT + '/src/world/kits/townhall.js');
  const T = buildTownHall(7), ud = T.solid.userData, hall = occ.facs.find(f => f.type === 'town hall');
  const G = frameOf(ud, { seats: T.seats });
  const live = occ.live(hall, G, { cap: 40, t0: 3 * 1440 + 18 * 60, seed: 1 });
  const dt = 0.25, curve = []; let peak = 0, maxStill = 0, walkers = 0;
  for (let t = 3 * 1440 + 18 * 60; t < 3 * 1440 + 22.25 * 60; t += dt) {
    live.step(dt, t);
    peak = Math.max(peak, live.house.filled); walkers = Math.max(walkers, live.agents.filter(a => a.role === 'audience').length);
    maxStill = Math.max(maxStill, ...live.agents.map(a => a.still));
    const m = t % 1440; if (Math.abs(m % 15) < dt / 2) curve.push([`${Math.floor(m / 60)}:${String(Math.round(m % 60)).padStart(2, '0')}`, live.house.filled]);
  }
  R.hall = { seats: G.house.length, peak, end: live.house.filled, walkersMax: walkers, maxStill: +maxStill.toFixed(2), curve, staffMax: live.stats.staffMax };
  ok(G.house.length === 570, `house seats declared ${G.house.length}`);
  ok(peak >= 0.65 * 570, `house filled to ${peak} of 570 for the show`);
  ok(live.house.filled === 0, `empty after the show: ${live.house.filled}`);
  ok(maxStill < 5, `hall: longest without progress ${maxStill.toFixed(2)} sim-min`);
  const mon = stubStateAt(hall, 0 * 1440 + 19.5 * 60);
  ok(!mon.event, 'no show on a Monday night');
}

// 4. tier 2: every building's counts at three times
{
  const at = { '10:00': 1440 + 600, '19:30 Thu': 3 * 1440 + 1170, '03:00': 1440 + 180 }, out = {};
  t0 = performance.now();
  for (const [k, t] of Object.entries(at)) { let staff = 0, vis = 0, seated = 0, open = 0; for (const f of occ.facs) { const c = occ.counts(f, t, f.type === 'town hall' ? 570 : 0); staff += c.staff; vis += c.visitors; seated += c.seated; open += c.open; } out[k] = { open, staff, visitors: vis, seated }; }
  const ms = (performance.now() - t0) / 3;
  R.tier2 = { ...out, msPerPass: +ms.toFixed(2) };
  ok(out['10:00'].staff > out['03:00'].staff * 3 && out['03:00'].staff > 0, `staff in town 10:00 ${out['10:00'].staff}, 03:00 ${out['03:00'].staff} (24 h places and watchmen)`);
  ok(out['19:30 Thu'].seated > 300, `seated in the hall at 19:30 Thursday ${out['19:30 Thu'].seated}`);
  ok(ms < 8, `tier 2 counts for ${occ.facs.length} buildings: ${ms.toFixed(2)} ms a pass`);
}
fs.writeFileSync(OUT + '/occupancy.json', JSON.stringify(R, null, 1));
console.log(fails.length ? `${fails.length} failed` : 'all passed', '->', path.relative(process.cwd(), OUT + '/occupancy.json'));
process.exit(fails.length ? 1 : 0);
