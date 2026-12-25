// Step 14b (owner: "has the economy progressed so much that they all have cars?"): nobody is given a vehicle. Each year a
// household weighs, for each worker, walking, the bus, or a bicycle, two-wheeler or car of its own (social/travel.js),
// and buys on instalments only what its income carries. The road traffic drives only those vehicles. Checks:
//   paid     vehicles were paid for through pay() (the books test, tests/town.mjs, balances them)
//   income   who rides what follows pay: two-wheeler riders earn more than cyclists and walkers
//   day      a rider's way to work is a leg of their day, on their own vehicle, as long as the ride takes
//   hours    vehicles are out at the commute hours and none at 3 am
//   road     every vehicle the game's traffic spawns is a kind the town's households own (lab world, two hours)
//   parked   every vehicle at a kerb or in a pay-and-park lot is a kind the households own (cells round the lab junctions)
//   report   ways to work and household ownership next to NHTS 2025 (urban) and HCES 2023-24: a check, not a target
//   node tests/vehicles.mjs [seed]      exit 1 on any failure
import { makeTown, alive } from '../src/social/town.js';
import { dayOf } from '../src/social/day.js';
import { ridesUnderway, jobKm, commuteOf } from '../src/social/travel.js';
import { MODES } from '../src/social/kit.js';
import { driverOf, weatherOn, stepLane } from '../src/world/traffic.js';
import { traffic, roadSpots, town } from './lab/world.mjs';

const seed = process.argv[2] || 'n1m21n';
let pass = 0, fail = 0;
const ok = (c, msg) => { if (c) pass++; else { fail++; console.log('FAIL', msg); } };
const T = makeTown({ seed }), hh = [...T.hh.values()], ws = alive(T).filter(p => p.mode);
const fleet = hh.flatMap(h => h.fleet || []), models = new Set(fleet.map(v => v.model));
const cabs = new Set(['taxi', 'hatch', 'sedan', 'van', 'bus']);   // 'bus': the town's own transit service (the bus depot's fleet), not a household's   // a driver's trade car (travel.js), on the road only in their hours

// paid
ok(fleet.length > 0 && T.flow.vehicle > 0, `paid: ${fleet.length} vehicles, ${T.flow.vehicle} tha of instalments`);
ok(fleet.every(v => v.price > 0 && T.year - v.bought < MODES[v.mode].life), 'paid: every vehicle has its price and is within its life');

// income
const wage = m => { const a = ws.filter(p => p.mode === m); return a.length ? a.reduce((s, p) => s + (p.earn || p.inc), 0) / a.length : null; };
ok(wage('two') > wage('cycle') && wage('two') > wage('walk'), `income: two-wheeler ${wage('two') | 0} > cycle ${wage('cycle') | 0}, walk ${wage('walk') | 0}`);

// day
const rider = ws.find(p => p.mode === 'two' && dayOf(T, p, 2).some(s => s.act === 'to work'));
const leg = rider && dayOf(T, rider, 2).find(s => s.act === 'to work');
ok(leg?.mode === 'two' && Math.abs((leg.t1 - leg.t0) - jobKm(T, rider) / MODES.two.kmh) < 1e-6, `day: rider ${rider?.id} to work on their two-wheeler, ${((leg?.t1 - leg?.t0) * 60).toFixed(1)} min`);

// hours
const out = h => ridesUnderway(T, 2, h, dayOf).now.reduce((s, o) => s + o.w, 0);
ok(out(8.5) > out(11) && out(3) === 0, `hours: out at 8:30 ${out(8.5).toFixed(1)}, 11:00 ${out(11).toFixed(1)}, 3:00 ${out(3)}`);

// road
const seen = {};
for (const at of roadSpots(2)) for (const hour of [8.5, 11]) {
  const L = traffic(at, { hour }); L.step(150);
  for (const c of L.life.bodies(at[0], at[1], 400)) if (c.kind && c.kind !== 'person') seen[c.kind] = (seen[c.kind] || 0) + 1;
}
const kinds = Object.keys(seen);
ok(kinds.length > 0 && kinds.every(k => models.has(k) || cabs.has(k)), `road: spawned ${JSON.stringify(seen)}; owned ${[...models].join(', ')}`);

// parked
const TW = town(seed).T, still = {};
for (const [x, z] of roadSpots(4)) for (let di = -2; di <= 2; di++) for (let dj = -2; dj <= 2; dj++)
  for (const o of TW.parked(TW.ci(x) + di, TW.cj(z) + dj)) still[o.plan.kind] = (still[o.plan.kind] || 0) + 1;
const sk = Object.keys(still);
ok(sk.length > 0 && sk.every(k => models.has(k) || k === 'bus'), `parked: ${JSON.stringify(still)}`);

// rain: the same queue of cars covers less road in a wet minute, and drives as before once it dries
const run = wet => { const cs = [0, 12, 24, 36].map((x, i) => ({ id: 'w' + i, x, v: 0, len: 4, wid: 1.8, lane: '1:0', lat: 0, dir: 1, d: driverOf(i + 1, 'car') })); weatherOn(cs, wet);
  for (let k = 0; k < 600; k++) stepLane(cs, 1, 0, 2000, 0.1); return cs; };
const covered = cs => cs.reduce((s, c) => s + c.x, 0), dry = covered(run(false)), rain = covered(run(true)), back = run(true); weatherOn(back, false);
ok(rain < dry * 0.95 && Math.abs(back[0].d.v0 - driverOf(1, 'car').v0) < 1e-9, `rain: wet cars cover ${(rain / dry * 100).toFixed(0)}% of the dry distance`);
console.log(`rain: wet cars cover ${(rain / dry * 100).toFixed(0)}% of the dry distance in a minute`);

// report
const share = {}; for (const p of ws) share[p.mode] = (share[p.mode] || 0) + 1 / ws.length;
const owns = m => hh.filter(h => (h.fleet || []).some(v => v.mode === m)).length / hh.length;
const far = ws.filter(p => commuteOf(T, p) > 0), mins = far.reduce((s, p) => s + commuteOf(T, p), 0) / far.length * 60;
console.log('ways to work   town      NHTS 2025 urban (workers going 1 km or more)');
for (const [m, n] of [['walk', 13.5], ['cycle', 5.8], ['two', 52.3], ['car', 5.7], ['bus', 9.2 + 8.8 + 5.0]]) console.log(`  ${m.padEnd(6)}       ${((share[m] || 0) * 100).toFixed(1).padStart(5)}%    ${n.toFixed(1)}%${m === 'bus' ? ' (bus, auto, train)' : ''}`);
console.log(`households own: cycle ${(owns('cycle') * 100).toFixed(0)}%, two-wheeler ${(owns('two') * 100).toFixed(0)}%, car ${(owns('car') * 100).toFixed(0)}%   (HCES 2023-24 urban: car ~14%; all India two-wheeler >60%)`);
console.log(`mean time to work ${mins.toFixed(1)} min   (NHTS 2025 urban: 27 min)`);
console.log(`vehicles: ${seed}: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
