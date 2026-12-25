// Life on the spiral town's roads (2026-12-07, owner: "where are the cars, where are the people"): moving traffic and
// walkers on the roads near him. The old street world spawns these per straight chunk (main.js makeTraffic,
// pedestrians.js); the spiral town's roads are long curves through many chunks, so here each road near him gets a
// window of its own length (WIN metres either side of him along it) and everything moves in that window's straight
// plan, mapped onto the curve every frame:
//   x = arc length along the road (the window's middle at 0 for walkers), z = across it (+ = the road's left normal).
// Traffic is pedestrians' sibling: IDM per lane (traffic.js stepLane), left-hand, two lanes a way on the 18-24 m roads.
// Walkers are pedestrians.js people on a straight street the window's length, its walk the town's 1.8 m walk.
// A window follows him along the road; what falls out of the back comes in at the front, WIN metres off (in the haze).
import * as THREE from 'three';
import { WALK, WALK_Y } from '../world/frontage.js';
import { rng, childSeed } from '../world/seed.js';
import { streetPaint } from '../world/kits/cars.js';
import { lineD } from '../world/townplan.js';
import { drawOf } from '../world/occupancy.js';
const NEUTRAL = ['#F4F1E6', '#C9CCD1', '#9A9DA3', '#5E6168', '#1C1B24', '#E9E4D4'];
const BRIGHT = ['#E8263F', '#2E3BDB', '#3FC1B0', '#E0368F', '#2E9E5B', '#F2643A', '#B8B5F0', '#5A22B8', '#8A1F3D', '#2F6F8F'];
const BIKEPAINT = ['#E8263F', '#2E3BDB', '#141026', '#3FC1B0', '#F4D35E', '#FBF8E8', '#E0368F', '#2E9E5B', '#6B4E3A'];
import { stepLane, driverOf, signalFor, weatherOn } from '../world/traffic.js';
import { makeSpace, MARGIN } from './agents/space.js';
import { driveKnobs } from './agents/temper.js';
import { makeRoutes } from './agents/routes.js';
import { spawnPeople } from '../world/pedestrians.js';
import { genPerson, makePersonSteps, rng as pickRng } from '../crowd.js';
import { lanes, laneBand, DENSITY } from '../world/roadspec.js';
import { makeFarCrowd, roadsNear } from '../world/farcrowd.js';
import { shared } from '../look.js';
import { throwBody, placeBody } from './thrown.js';
import { WARY } from './contact.js';
import { shoulderR } from '../world/bodyspace.js';
import { makeKerbStop } from './kerbstop.js';
import { streetDoors } from '../world/kits/buildings.js';

const WIN = 90, REACH = { on: 70, off: 100 }, REACH_LOW = { on: 40, off: 70 };   // m from him a road comes alive / goes; a tablet keeps the nearer one (frame rate)
// plan 22 R3: one road network. Nothing is made or taken away where he can see it (SEEN metres: past it the haze and the
// far crowd have it); a car takes a junction's other road when its driver's way lies there (plan 31 T4: routes.js, no
// turn dice), always at its road's end, or turns round at a dead end; VARS models of each kind, each its own seed
const SEEN = 60;
// per 100 m: vehicles per direction (cars + two-wheelers) and walkers (both walks together), from roadspec's DENSITY
// table (plan 21 A2: one table per road class)
const CARS = Object.fromEntries(Object.entries(DENSITY).map(([k, d]) => [k, d.cars + d.two]));
const FOOT = Object.fromEntries(Object.entries(DENSITY).map(([k, d]) => [k, d.walkers]));
// the kinds that ride a two-wheeler's lane, and the rest (each vehicle on the road is a household's own: rideOf below)
const TWO = ['scooter', 'motorbike', 'bicycle'], FOUR = ['hatch', 'sedan', 'van', 'kei', 'suv', 'taxi'];
// step 14b: what a trip is driven in is a household's own vehicle (social/travel.js): one ridden in this hour, weighed by
// the hours of it in the hour, or, when no one is riding, one the town owns. A lane takes only two-wheelers. The town's
// households stand for the city's: the same household's scooter may be met twice. null: no such vehicle (no trip)
// the two-wheelers' share of the vehicles out now (of those the town owns when no one rides): the far stand-ins' split
function twoOf(R) {
  if (!R) return null;
  const list = R.now.length ? R.now : R.stock.map(v => ({ v, w: 1 })), all = list.reduce((s, o) => s + o.w, 0);
  return all ? list.reduce((s, o) => s + (TWO.includes(o.v.model) ? o.w : 0), 0) / all : null;
}
function rideOf(R, r, narrow) {
  if (!R) return null;
  for (const list of [R.now, R.stock.map(v => ({ v, w: 1 }))]) {
    const ok = list.filter(o => !narrow || TWO.includes(o.v.model));
    if (ok.length) return r.weighted(ok.map(o => [o.v, o.w])).model;
  }
  return null;
}

const clampN = (v, a, b) => Math.max(a, Math.min(b, v));
const BEND = 0.15;   // metres a box drawn on the window's straight plan can be off its car where the road curves
export function makeTownLife({ world, town, scene, makeCar, crowdBase, solids = null, sitters = null, groundAt = () => 0, low = false, off = false, horn = null, fallKit = null, downTwo = null, step = null, voice = null, parked = null, bare = false, load = null, trips = () => 1, rides = () => null, wet = () => false, who = null, homes = null }) {   // load: the lab's input (tests/lab), never a game rule: vehicles per 100 m of a lane, under the table's
  // bare: no people at all (the lab, in node): two-wheelers go out with no rider figure, so the traffic mix is the game's
  let nearKeys = [];
  const roads = town.roads, live = new Map(), proto = new Map(), queue = [], group = new THREE.Group(); group.name = 'townlife'; group.userData.holds = true; scene.add(group);
  const { on: ON, off: OFF } = low ? REACH_LOW : REACH;
  const maxRoads = low ? 5 : 8, scale = low ? 0.6 : 1, VARS = low ? 3 : 5, RIDERS = low ? 24 : 44;
  const turning = [], riders = [], free = [], tr = rng(childSeed(world, 'tlturn'));
  // plan 31 T4: every driver is going somewhere. The network and the places people drive to (lots by floor area), made once
  let routes = null;
  const routesOf = () => routes ??= makeRoutes(roads, k => town.junctions?.(k) || [], { usable: k => !!CARS[roads[k].kind], lots: (town.plan?.lots || []).map(L => ({ ...L, z: L.z + (town.dz || 0) })) });
  function wayAt(T, c, J) {
    const R = routesOf(); if (c.dest == null || c.dest < 0) c.dest = R.pick(tr.f());
    let o = R.toward(c.dest, T.k, c.x, c.dir, J);
    if (o?.arrived) { stats.arrived = (stats.arrived || 0) + 1; c.dest = R.pick(tr.f()); o = R.toward(c.dest, T.k, c.x, c.dir, J); }   // there: the next trip
    return o;
  }
  let riderCur = null, riderN = 0, hero0 = null;
  let seatT = 5, clock = 0, carsN = 0, cool = 0, time = 0, farClock = 1;
  const stats = { roads: 0, cars: 0, walkers: 0, farWalkers: 0, farCars: 0, stops: 0, slow: [], turns: 0, uturns: 0, seam: 0, seamNear: 0, spawned: 0, refused: 0, riders: 0 };
  const tm = (what, t0) => { const ms = performance.now() - t0; if (ms > 8) stats.slow.push(what + ':' + ms.toFixed(0)); };
  const MS = stats.ms = {}, acc = (what, t0) => { const t = performance.now(); MS[what] = (MS[what] || 0) + t - t0; return t; };   // D0: each part's time, summed (tests/play/frames.mjs)
  if (off) return { haltNow: () => false, halting: () => null, update() {}, stats, cars: () => [], bodies: () => [], knock() {}, walkers: () => [], roadFolk: () => [], talk: () => false, walkersOnRoad: () => [], people: () => [], shove() {}, nudge() {}, greet() { return false; }, touches: [], thrown: [] };
  // A2: the far crowd, everything past the live windows as instanced stand-ins (two-three draw calls)
  const far = makeFarCrowd(THREE, shared); scene.add(far.group);


  // a road's arc length table, made once
  const arc = R => { if (R.cum) return R.cum; const c = [0]; for (let m = 1; m < R.pts.length; m++) c.push(c[m - 1] + Math.hypot(R.pts[m][0] - R.pts[m - 1][0], R.pts[m][1] - R.pts[m - 1][1])); R.cum = c; R.total = c[c.length - 1]; return c; };
  // the point s metres along, its tangent
  function at(R, s) {
    const c = arc(R); s = THREE.MathUtils.clamp(s, 0, R.total);
    let lo = 1, hi = c.length - 1; while (lo < hi) { const md = (lo + hi) >> 1; if (c[md] < s) lo = md + 1; else hi = md; }
    const [ax, az] = R.pts[lo - 1], [bx, bz] = R.pts[lo], L = (c[lo] - c[lo - 1]) || 1, t = (s - c[lo - 1]) / L;
    return { x: ax + (bx - ax) * t, z: az + (bz - az) * t, tx: (bx - ax) / L, tz: (bz - az) / L };
  }
  // where he is along a road: arc length and the signed offset across it (+ = the left normal (-tz, tx))
  function project(R, x, z, m0 = 1, m1 = R.pts.length) {          // m0..m1: only these segments (D0: a window's boxes)
    const c = arc(R); let best = { d: Infinity, s: 0, lat: 0 };
    for (let m = m0; m < m1; m++) {
      const [ax, az] = R.pts[m - 1], [bx, bz] = R.pts[m], dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz || 1, t = THREE.MathUtils.clamp(((x - ax) * dx + (z - az) * dz) / l2, 0, 1);
      const px = ax + dx * t, pz = az + dz * t, d = Math.hypot(x - px, z - pz);
      if (d < best.d) { const l = Math.sqrt(l2); best = { d, s: c[m - 1] + t * l, lat: (-(dz / l) * (x - px) + (dx / l) * (z - pz)) }; }
    }
    return best;
  }
  const lanesOf = lanes;                                          // roadspec: either side of the median on a divided road
  // plan 22 R1: what stands on this window's road and walks in the one world (S3: the parked bake, kerb props, carts,
  // pad parts), as boxes in the window's straight plan (x along from the middle, z across, + = left). Walkers keep out
  // of those on the walks; cars treat those in their lane as obstacles (held, honk, go round) and never pull out into
  // one. Made when the window opens or moves, and again every couple of seconds (a chunk that builds later brings its
  // parked bikes)
  function roadBoxes(T) {
    const out = [], S = solids?.(); if (!S) return out;
    const R = T.R, c = arc(R), half = R.w / 2, far = half + WALK + 0.6;
    const key = S.version + ':' + T.lo.toFixed(1) + ':' + T.hi.toFixed(1) + ':' + T.mid.toFixed(1);   // D0: nothing built or moved: the boxes stand
    if (T.boxKey === key && T.boxes) { T.walkAge = 0; return T.boxes; } T.boxKey = key;
    let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
    let m0 = R.pts.length, m1 = 0;                                  // the segments the window spans (plus one each side)
    for (let m = 0; m < R.pts.length; m++) { if (c[m] < T.lo - 12 || c[m] > T.hi + 12) continue; m0 = Math.min(m0, m); m1 = Math.max(m1, m); const [x, z] = R.pts[m]; x0 = Math.min(x0, x); z0 = Math.min(z0, z); x1 = Math.max(x1, x); z1 = Math.max(z1, z); }
    for (const s of [T.lo, T.hi]) { const p = at(R, s); x0 = Math.min(x0, p.x); z0 = Math.min(z0, p.z); x1 = Math.max(x1, p.x); z1 = Math.max(z1, p.z); }
    if (!(x1 >= x0)) return out;
    S.each(x0 - far, -1e4, z0 - far, x1 + far, 1e4, z1 + far, (b, o) => {
      const h = project(R, b[o], b[o + 2], Math.max(1, m0 - 1), Math.min(R.pts.length, m1 + 2)); if (h.s < T.lo - 5 || h.s > T.hi + 5) return;   // walkers wrap 3 m past the window's ends
      const p = at(R, h.s), nx = -p.tz, nz = p.tx; let ea = 0, el = 0, ey = 0;
      for (let a = 0; a < 3; a++) { const ux = b[o + 3 + a * 3], uy = b[o + 4 + a * 3], uz = b[o + 5 + a * 3], e = b[o + 12 + a]; ea += Math.abs(ux * p.tx + uz * p.tz) * e; el += Math.abs(ux * nx + uz * nz) * e; ey += Math.abs(uy) * e; }
      if (Math.abs(h.lat) - el > far) return;                                  // past the walk
      const g = groundAt(b[o], b[o + 2]); if (b[o + 1] - ey > g + 1.5 || b[o + 1] + ey < g + 0.35) return;   // over his head, or a kerb he steps on
      if (ea > 12 || el > 6) return;                                           // a building's wall: the walk's edge already keeps them off it
      out.push({ x: h.s - T.mid, z: h.lat, hx: ea, hz: el });
    });
    T.walk = out.filter(b => Math.abs(b.z) + b.hz > half - 0.3);
    // parked cars are the street's own list, not S3 boxes: walkers keep out of the ones reaching onto the walks
    for (const [cx, cz, ry, len, wid] of parked?.(x0 - far, z0 - far, x1 + far, z1 + far) || []) {
      const h = project(R, cx, cz, Math.max(1, m0 - 1), Math.min(R.pts.length, m1 + 2)); if (h.s < T.lo - 5 || h.s > T.hi + 5) continue;
      const p = at(R, h.s), c = Math.abs(Math.sin(ry) * p.tx + Math.cos(ry) * p.tz), s = Math.sqrt(Math.max(0, 1 - c * c));
      const hx = (len * c + wid * s) / 2 + BEND, hz = (len * s + wid * c) / 2 + BEND;
      if (Math.abs(h.lat) - hz <= far && Math.abs(h.lat) + hz > half - 0.3) T.walk.push({ x: h.s - T.mid, z: h.lat, hx, hz });
    }
    out.sort((a, b) => a.x - b.x); T.boxHx = out.reduce((m, b) => Math.max(m, b.hx), 0);   // along the road in order: a car looks only at the boxes its length can reach
    T.boxes = out; T.walkAge = 0;
    return out;
  }
  // plan 22 R1: a window at a road's end: walkers turn round there (past it they would be pinned to the end point,
  // into whatever stands there). R3's network will turn them onto the next road instead
  const ends = (T, st) => { st.x0 = T.lo <= 0.5 ? -T.mid : null; st.x1 = T.hi >= T.R.total - 0.5 ? T.R.total - T.mid : null; };
  // a car's body (its lane, any pull-out) against the window's boxes
  const inBox = (T, c) => {
    const B = T.boxes; if (!B?.length) return false;
    const x = c.x - T.mid, reach = c.len / 2 + (T.boxHx || 0), lat = c.lat + (c.pass || 0), hw = (c.wid || 1.8) / 2;
    let lo = 0, hi = B.length; while (lo < hi) { const m = (lo + hi) >> 1; if (B[m].x < x - reach) lo = m + 1; else hi = m; }
    for (let i = lo; i < B.length && B[i].x <= x + reach; i++) { const b = B[i]; if (Math.abs(x - b.x) < c.len / 2 + b.hx && Math.abs(lat - b.z) < hw + b.hz) return true; }
    return false;
  };

  // a place that draws callers fills its street: the walkers on a window grow with what the places beside it pull (occupancy
  // drawOf), a station's forecourt is busier than a lane of houses
  const pull = (R, lo, hi) => {
    let n = 0;
    for (const f of town.plan?.facilities || []) {
      const h = project(R, f.x, f.z + (town.dz || 0)), r = Math.max(f.w || 0, f.d || 0) / 2; if (h.s < lo - 20 - r || h.s > hi + 20 + r || Math.abs(h.lat) - r > 35) continue;   // from its edge, not its middle: a big yard's callers start at its gate
      n += drawOf(f) / 4;
    }
    return n;
  };
  function open(k, hx, hz, fresh = false) {
    const R = roads[k], h = project(R, hx, hz); arc(R);
    const lo = Math.max(0, h.s - WIN), hi = Math.min(R.total, h.s + WIN), T = { k, R, lo, hi, cars: [], people: null, mid: (lo + hi) / 2 };
    if (hi - lo < 24 && !pull(R, lo, hi)) { T.short = true; return T; }   // a stub a place draws callers to still has its people
    T.junc = (town.junctions?.(k) || []).filter(J => CARS[roads[J.other].kind]);   // the roads traffic can take from this one
    roadBoxes(T);
    const r = rng(childSeed(world, 'townlife' + k)), span = hi - lo; T.want = 0; T.made = 0;
    // cars: each direction, each lane, spread over the window (scooters only on the narrow lanes)
    const called = pull(R, lo, hi);   // what the places beside the road draw: callers come by cart, bus and bike as well as on foot
    if (CARS[R.kind]) for (const dir of [1, -1]) for (const [li, off] of lanesOf(R).entries()) {
      const n0 = Math.max(1, Math.round((Math.min(CARS[R.kind] / lanesOf(R).length, load ?? Infinity) * span / 100 + called / (2 * lanesOf(R).length)) * scale)), n = Math.max(Math.round(n0 * trips()), called > 0 && li === 0 ? 1 : 0);   // a place that draws callers keeps one car a way on its road at every hour
      T.base = (T.base || 0) + n0; T.want += n;
      const own = rides();
      for (let q = 0; q < n; q++) { const kind = rideOf(own, r, R.kind === 'lane'); if (kind) queue.push({ T, dir, lane: `${dir}:${li}`, lat: -dir * off, s: lo + (q + r.range(0.1, 0.8)) / n * span, seed: childSeed(world, `tl${k},${dir},${li},${q}`), kind, fresh: fresh ? time + 1.5 : 0 }); }   // fresh: may appear in view only till then (the teleport's first moment)
    }
    // A2: the junctions in the window: traffic driving in stops at the painted stop line on red. One signal a junction,
    // shared by both roads: the lower-numbered road has the first half of the cycle, the other the second
    T.stops = (town.stopLines?.(k) || []).filter(q => q.s > lo - 1 && q.s < hi + 1).map(q => {
      const [a, b] = [k, q.other].sort((x, y) => x - y), sig = signalFor(childSeed(world, `sig${a},${b}`), Math.max(R.w, roads[q.other]?.w ?? R.w));   // one signal: both roads time it the same (its walk crosses the wider)
      return { ...q, sig, first: k === a };
    });
    // walkers: a straight street the window's length, its walk the town's walk
    const base = crowdBase();
    if (base && FOOT[R.kind]) {
      const st = { seed: childSeed(world, 'townwalk' + k), L: span, road: R.w, front: R.w / 2 + WALK, kind: 'street', items: [], crossing: null };
      ends(T, st);
      T.people = spawnPeople(st, base, { lazy: true, boxes: () => spotBoxes(T), walkers: Math.max(2, Math.round((FOOT[R.kind] * span / 100 + pull(R, lo, hi)) * scale)), faces: who ? n => who(k, n, nearKeys) : null, mix: R.kind === 'spiral' || R.kind === 'radial' ? 0.5 : 0.3 });
      T.st = st; group.add(T.people.group); seat(T, hx, hz, fresh);
    }
    return T;
  }
  // Townspeople sitting out (day.js) are at their own front door: the ones whose door is on this window's road (and no
  // other window has them) get a stool there; they go in when their day moves on. Nobody comes or goes where he can see
  function seat(T, hx, hz, fresh) {
    if (!T.people || !sitters) return;
    const P = T.people, mine = new Map();
    for (const q of sitters()) {
      const h = project(T.R, q.x, q.z), lat = Math.abs(h.lat);
      if (lat > T.R.w / 2 + 6 || h.s < T.lo + 1 || h.s > T.hi - 1) continue;
      if ([...live.values()].some(o => o !== T && o.people?.has(q.pid))) continue;
      mine.set(q.pid, { q, h, lat });
    }
    const seen = s => { if (fresh) return false; const p = at(T.R, s); return Math.hypot(p.x - hx, p.z - hz) < SEEN; };
    for (const n of [...P.waiting(), ...P.people]) if (n.s != null) { if (!mine.has(n.pid) && !(n.p && seen(n.s))) P.unseat(n); }
    for (const [pid, { q, h, lat }] of mine) {
      if (P.has(pid) || seen(h.s)) continue;
      P.seatAt(q, { x: h.s - T.mid, w: q.w, zf: Math.sign(h.lat) * lat });
      const d = P.waiting().at(-1); T.growing = 1; d.s = T.mid + d.x; d.lift = Math.abs(d.z) > T.R.w / 2 + WALK ? -WALK_Y : 0;   // a deep setback: the stool is on the yard's ground
    }
  }
  // a car leaves the world: its rider back to the pool (clones of a shared model: nothing to dispose)
  function drop(c) { group.remove(c.m); carsN--; if (c.m.userData.damage) c.m.traverse(o => { if (o.userData.ownGeo) o.geometry.dispose(); }); /* plan 25 C5: a dented car had its own shapes */ if (c.rider) { c.m.remove(c.rider.g); free.push(c.rider); c.rider = null; } }
  function close(T) {
    for (const c of T.cars) drop(c);
    for (let i = turning.length - 1; i >= 0; i--) if (turning[i].from === T || turning[i].T2 === T) { drop(turning[i].c); turning.splice(i, 1); }
    for (let i = queue.length - 1; i >= 0; i--) if (queue[i].T === T) queue.splice(i, 1);
    if (T.people) { group.remove(T.people.group); T.people.release(); }   // plain walkers kept for the street's return, the rest's faces and clothes leave the graphics card (crowd.js)
  }
  // the window follows him: shift it, and anything it left behind comes in at the far end
  function follow(T, hx, hz) {
    const h = project(T.R, hx, hz), want = THREE.MathUtils.clamp(h.s, WIN, Math.max(WIN, T.R.total - WIN)), d = want - T.mid;
    if (Math.abs(d) < 25 || T.short) return;
    const lo = Math.max(0, want - WIN), hi = Math.min(T.R.total, want + WIN), dl = lo - T.lo;
    if (hi - lo < (T.hi - T.lo) - 0.5) return;                              // at an end of the road: keep the window
    T.lo = lo; T.hi = hi; T.mid = (lo + hi) / 2;
    for (const c of [...T.cars]) {                                          // left behind: back in at the front, unless he would see it come
      if (c.x >= lo && c.x < hi) continue;
      c.x += c.x < lo ? hi - lo : -(hi - lo); c.next = undefined; const p = at(T.R, c.x);
      if (Math.hypot(p.x - hx, p.z - hz) < SEEN) { drop(c); T.cars.splice(T.cars.indexOf(c), 1); stats.seam++; }
    }
    for (const c of T.cars) if (c.next === null) c.next = undefined;      // nothing was ahead: the moved window may hold a junction now
    roadBoxes(T); if (T.st) ends(T, T.st);
    seat(T, hx, hz, false);
    if (T.people) for (const n of T.people.people) { if (n.s != null) continue; const p = n.Lp || n.p.g.position; p.x -= dl; if (p.x < -T.st.L / 2 - 3) p.x += T.st.L + 6; else if (p.x > T.st.L / 2 + 3) p.x -= T.st.L + 6; }
  }
  // plan 22 R2: a rider's pose on his two-wheeler: seated, hands on the grips, feet on the pegs or the pedals (the crank's
  // +x arm is his left). In the vehicle's own frame, so a scooter's rider is posed once; a bicycle's when its crank turns
  const _bar = [new THREE.Vector3(), new THREE.Vector3()], _ft = [new THREE.Vector3(), new THREE.Vector3()];
  function poseRider(c) {
    if (!c.rider || !c.pts || kerb.posed(c)) return;
    // the saddle is set to this rider's leg, once: over a turn of the cranks, what the lower foot falls short by comes off it
    if (c.drop === undefined) {
      const at = c.crank || 0; c.drop = 0;
      for (let pass = 0; pass < 3; pass++) {
        let short = 0;
        for (let i = 0; i < (c.crankG ? 8 : 1); i++) { c.crank = at + i * Math.PI / 4; short = Math.max(short, seated(c)); }
        if (short < 0.01) break;
        c.drop = Math.min(0.25, c.drop + short);
      }
      c.crank = at;
    }
    seated(c);
  }
  // townspeople pulling up, getting off and on again (kerbstop.js)
  // Some stop at home (homes(): the town's built homes, towngen.js HOME_SITES): its street doors along each road, kept per
  // road till more homes are built
  const doorsAt = new Map();
  function homeDoors(T) {
    const S = homes?.(); if (!S?.size) return [];
    const e = doorsAt.get(T.k); if (e && e.n === S.size) return e.list;
    const R = T.R, list = [];
    for (const h of S.values()) {
      if (h.door === undefined) { const d = streetDoors(h.b)[0], cs = Math.cos(h.ry), sn = Math.sin(h.ry); h.door = d ? [h.at[0] + d[0] * cs + d[2] * sn, h.at[1] - d[0] * sn + d[2] * cs] : null; }
      if (!h.door || Math.abs(h.door[0] - R.pts[0][0]) > R.total + 20) continue;
      const q = project(R, h.door[0], h.door[1]);
      if (q.d < R.w / 2 + WALK * 0.5 || q.d > R.w / 2 + WALK + 4) continue;   // on the walk itself, or set back past a front yard: not this road's door
      list.push({ s: q.s, lat: q.lat });
    }
    doorsAt.set(T.k, { n: S.size, list }); return list;
  }
  const lose = (T, c) => { const i = T.cars.indexOf(c); if (i >= 0) { T.cars.splice(i, 1); drop(c); } };
  const kerb = makeKerbStop({ lanesOf, inBox: (T, c) => inBox(T, c), seated: c => seated(c), stats, walk: { w: WALK, y: WALK_Y }, doors: homeDoors, ground: groundAt, lose, back: rd => free.push(rd) });
  // the pose itself; returns how far the worse foot still is from its peg or pedal, m
  function seated(c) {
    const rd = c.rider, M = c.pts;
    rd.ride(M.ride, (M.seat?.[1] ?? 0.8) - c.drop, c.crank || 0);
    if (c.crankG) c.crankG.rotation.x = c.crank;
    c.m.updateWorldMatrix(true, true);
    const bars = M.bars ? [...M.bars].sort((a, b) => b[0] - a[0]) : M.wheel || null;   // a car: the rim of its wheel (plan 24 V1)
    if (bars) for (let i = 0; i < 2; i++) c.m.localToWorld(_bar[i].set(...bars[i]));
    let feet = null;
    if (c.crankG) { const arms = c.crankG.children.filter(o => o.isGroup); if (arms.length === 2) { arms[1].localToWorld(_ft[0].set(0.13, -0.17, 0)); arms[0].localToWorld(_ft[1].set(-0.13, -0.17, 0)); feet = _ft; } }
    else if (M.pedals) { c.m.localToWorld(_ft[0].set(...M.pedals[0])); c.m.localToWorld(_ft[1].set(...M.pedals[1])); feet = _ft; }
    else if (M.pegs) { const [, py, pz] = M.pegs, w = M.ride === 'scooter' ? 0.12 : 0.2; c.m.localToWorld(_ft[0].set(w, py, pz)); c.m.localToWorld(_ft[1].set(-w, py, pz)); feet = _ft; }
    return rd.grip(bars ? _bar : null, feet, c.m, M.ride !== 'scooter');
  }
  function place(T, c) {
    const p = at(T.R, c.x), nx = -p.tz, nz = p.tx, y = 0;
    const lat = c.lat + (c.pass || 0);                                      // plan 21 C6: pulled out round him
    c.m.position.set(p.x + nx * lat, y, p.z + nz * lat); c.m.rotation.y = Math.atan2(p.tx * c.dir, p.tz * c.dir);
  }

  // ---- plan 22 R3: the network. A car's lane point in the world, its heading along dir
  const wpos = (T, x, lat) => { const p = at(T.R, x); return { x: p.x - p.tz * lat, z: p.z + p.tx * lat, tx: p.tx, tz: p.tz }; };
  // room in a lane at x for a car len long (the lane's cars and anything turning into it there)
  // plan 27: room ahead is a following gap (6 m), behind only a bumper's (1 m): the one behind brakes for it; a full 6 m both ways
  // left a car stood behind the mouth and the turn waiting on it for ever
  const clear = (d, l) => d >= 0 ? d >= l + 6 : -d >= l + 1;
  const fillsAt = (T, lane, x, len, self = null) => { const dir = parseInt(lane, 10) || 1;   // who stands in the way of a car landing at x (null: room)
    return T.cars.find(o => o !== self && o.lane === lane && !clear((o.x - x) * dir, (o.len + len) / 2))
      || turning.find(t => t.c !== self && t.T2 === T && t.lane2 === lane && Math.abs(t.x2 - x) < (t.c.len + len) / 2 + 6)?.c || null; };
  const roomAt = (T, lane, x, len, self = null) => !fillsAt(T, lane, x, len, self);
  // plan 30 step 0: a turn that has reached its lane joins it when its body fits there (no overlap): it is already
  // there. The gap behind and ahead is the lane's own following (IDM) from then on, not a rule of the turn's
  const fits = (T, lane, x, len, self = null) => !T.cars.some(o => o !== self && o.lane === lane && Math.abs(o.x - x) < (o.len + len) / 2 + 0.3);
  const bez = (P, u) => { const a = 1 - u, w0 = a * a * a, w1 = 3 * a * a * u, w2 = 3 * a * u * u, w3 = u * u * u; return [P[0][0] * w0 + P[1][0] * w1 + P[2][0] * w2 + P[3][0] * w3, P[0][1] * w0 + P[1][1] * w1 + P[2][1] * w2 + P[3][1] * w3]; };
  // plan 30 step 0: intent ahead. A car picks its next move (a turn, the way round at a road's end, or straight on) as
  // the junction comes into its window, so its way through the box is in shared space before it gets there: the others
  // see where it will go and give way or go first. Nothing is tried at the mouth and dropped.
  // Where a move starts: 3 m short of the other road, and never short of the stop line (a red holds it there)
  function moveStart(T, c, J) {
    let a = J.s - c.dir * (roads[J.other].w / 2 + 3);
    for (const q of T.stops || []) { const g = (J.s - q.s) * c.dir; if (q.dir !== c.dir || g <= 0 || g >= 40) continue;
      const b = q.s - c.dir * (c.len / 2 - 0.5); if ((b - a) * c.dir > 0) a = b; }
    return a;
  }
  // onto the other road, either way it goes from there (the way it can, near the other road's ends)
  function turnTo(T, c, J, a, pref = 0) {
    const T2 = live.get(J.other); if (!T2 || T2.short) return null;
    const R2 = T2.R; if (R2.kind === 'lane' && !c.two) return null;
    const L2 = lanesOf(R2), L = lanesOf(T.R), li = +c.lane.split(':')[1], must = J.end === c.dir;
    // lane discipline: the kerb-side turn from the kerb lane into the kerb lane, the turn across from the inner lane into
    // the inner lane (so two lanes turning together never cross). A one-lane road may turn either way from its one lane, but
    // lands by the same rule, two-wheelers too: a turn across into the kerb lane cuts the kerb-side turn coming the other way
    const pJ = at(T.R, J.s), kerb = dir2 => { const p = at(R2, J.s2 + dir2 * 5); return Math.sign((p.x - pJ.x) * -pJ.tz + (p.z - pJ.z) * pJ.tx) === Math.sign(c.lat); };
    // never into a stub: the way ahead of the landing must hold the car and room to come round (its width)
    const ahead = d2 => (d2 > 0 ? R2.total - J.s2 : J.s2) - (T.R.w / 2 + 2) >= c.len + R2.w;
    let dirs = (pref ? [pref, -pref] : [1, -1]).filter(ahead); if (!dirs.length) return null;   // the way the route goes first
    if (L.length > 1) { const want = li === L.length - 1, fit = dirs.filter(d2 => kerb(d2) === want); dirs = must ? [...fit, ...dirs.filter(d2 => !fit.includes(d2))] : fit; }
    for (const dir2 of dirs) {
      const x2 = J.s2 + dir2 * (T.R.w / 2 + 2); if (x2 < T2.lo + 2 || x2 > T2.hi - 2) continue;
      const li2 = c.two || (L.length > 1 && kerb(dir2)) ? L2.length - 1 : L.length > 1 ? 0 : tr.int(0, L2.length - 1);
      return { J, a, T2, x2, dir2, lane2: `${dir2}:${li2}`, lat2: -dir2 * L2[li2] };
    }
    return null;
  }
  // o stands, through a chain of others standing, for c (who waits on whom: the why each car names)
  function standsFor(T, o, c) { for (let x = o, n = 0; x && x.v <= 0.3 && n < 12; x = T.cars.find(y => y.id === x.why?.by), n++) if (x.why?.by === c.id) return true; return false; }
  // a dead end (or an end with no way on): round into the other way's lane, starting where the turn still fits
  function roundAt(T, c, endS) {
    const dir = c.dir, L = lanesOf(T.R), li = +c.lane.split(':')[1], dir2 = -dir, lat2 = -dir2 * L[li], k = Math.abs(lat2 - c.lat) * 0.7 + 1.5;
    let a = endS - dir * (c.len / 2 + 1 + k * 0.6); if ((a - c.x) * dir < 0) a = c.x;
    const room = (endS - a) * dir - c.len / 2 - 1, x2 = a + dir * Math.max(0, Math.min(k * 0.6, room));
    return { J: null, a, round: true, k, T2: T, x2, dir2, lane2: `${dir2}:${li}`, lat2 };
  }
  // the next move: the first junction ahead in the window (a turn where the route turns, always at its road's end), else the road's end
  function planNext(T, c) {
    const dir = c.dir, inWin = x => x >= T.lo && x <= T.hi;
    const ahead = (T.junc || []).map(J => ({ J, a: moveStart(T, c, J) })).filter(o => inWin(o.J.s) && ((o.a - c.x) * dir > 0 || o.J.end === dir))
      .sort((p, q) => (p.J.s - c.x) * dir - (q.J.s - c.x) * dir);
    for (const { J, a } of ahead) {
      const stub = (dir > 0 ? T.R.total - J.s : J.s) - (roads[J.other].w / 2 + 2) < c.len + T.R.w;   // past it, too short to come round in: a road's end (a round there sweeps the junction)
      const must = J.end === dir || stub;
      const way = wayAt(T, c, J);
      if (!must && !way?.turn) return { J, a, straight: true };
      const mv = turnTo(T, c, J, (a - c.x) * dir < 0 ? c.x : a, way?.dir2 || 0); if (mv) { mv.must = must; return mv; }
      if (!must) return { J, a, straight: true };
    }
    const endS = dir > 0 ? (T.hi >= T.R.total - 0.5 ? T.R.total : null) : (T.lo <= 0.5 ? 0 : null);
    return endS != null ? roundAt(T, c, endS) : null;
  }
  // (14c) the side of its lane a turn leaves by, in c.pass's sign (+1 / -1), once within 40 m of it (the reach it slows
  // for its move); 0 going on
  function lineUpOf(T, c) {
    const mv = c.next; if (!mv || mv.straight || !mv.T2 || (mv.a - c.x) * c.dir >= 40) return 0;
    const p0 = wpos(T, mv.a, c.lat), p3 = wpos(mv.T2, mv.x2, mv.lat2), s = (p3.x - p0.x) * -p0.tz + (p3.z - p0.z) * p0.tx;
    return s >= 0 ? 1 : -1;
  }
  // the move's way: a cubic from the lane at x (heading along the road) to the new lane's point; k the handles' length
  function curveOf(T, c, mv, x = mv.a, lat = c.lat) {
    const p0 = wpos(T, x, lat), p3 = wpos(mv.T2, mv.x2, mv.lat2), h0 = [p0.tx * c.dir, p0.tz * c.dir];
    const h3 = mv.round ? [-h0[0], -h0[1]] : [p3.tx * mv.dir2, p3.tz * mv.dir2], k = mv.round ? mv.k : Math.max(2, Math.hypot(p3.x - p0.x, p3.z - p0.z) * 0.5);
    const P = [[p0.x, p0.z], [p0.x + h0[0] * k, p0.z + h0[1] * k], [p3.x - h3[0] * k, p3.z - h3[1] * k], [p3.x, p3.z]];
    let L = 0, q = P[0]; for (let i = 1; i <= 12; i++) { const b = bez(P, i / 12); L += Math.hypot(b[0] - q[0], b[1] - q[1]); q = b; }
    return { P, L: Math.max(1, L) };
  }
  // a plan that no longer holds: the road it meant went out of reach, or the window moved off its start
  const stale = (T, mv) => mv && ((mv.a < T.lo || mv.a > T.hi) || (!mv.straight && (mv.T2 !== live.get(mv.T2.k) || mv.x2 < mv.T2.lo + 2 || mv.x2 > mv.T2.hi - 2)));
  // off the lane onto its way, from where it actually is
  function go(T, c, mv) {
    const cv = curveOf(T, c, mv, c.x, c.lat + (c.pass || 0));
    T.cars.splice(T.cars.indexOf(c), 1);
    c.pass = 0; c.passTo = null; c.passX = null; c.held = 0; c.next = undefined;
    turning.push({ c, from: T, lane: c.lane, ox0: c.x, ox: c.x, olat: c.lat + (c.pass || 0), dir: c.dir, P: cv.P, L: cv.L, u: 0, T2: mv.T2, x2: mv.x2, dir2: mv.dir2, lane2: mv.lane2, lat2: mv.lat2 });
    if (mv.round) stats.uturns++; else stats.turns++;
  }
  // riders: people made a step at a time (like the walkers), kept in a pool; a two-wheeler goes out only with one on it
  let riderMs = 0;
  function growRiders(ms) {
    const base = crowdBase(); if (!base || riderN >= RIDERS || free.length >= 3) return;
    const t0 = performance.now(), end = t0 + ms; let now = t0;
    while (now === t0 || now + riderMs < end) {   // a step starts only if the costliest recent one fits (pedestrians.js grow)
      riderCur ||= makePersonSteps(base, genPerson(childSeed(world, 'rider' + riderN), { style: 'everyday', carry: 'none', age: pickRng(childSeed(world, 'riderage' + riderN)).wpick({ young: 0.45, mid: 0.37, old: 0.18 }) }));   // grown-ups only: these drive and ride
      const r = riderCur.next(); const t = performance.now(); riderMs = Math.max(t - now, riderMs * 0.9); now = t;
      if (r.done) { riderCur = null; riderN++; riders.push(r.value); free.push(r.value); break; }
    }
  }
  // is a junction red for this road now (the half of its signal's cycle that isn't this road's)
  const red = q => { const u = ((time + q.sig.offset) % q.sig.C) / q.sig.C, mine = q.first ? u < 0.5 : u >= 0.5; return !mine || (q.first ? u > 0.44 : u > 0.94); };   // the last 6% of a green is amber: stop if you can
  function update(dt, hero, { night = false, inside = false, ride = null } = {}) {
    const tu = performance.now(); MS.frames = (MS.frames || 0) + 1;
    clock += dt; time += dt;
    if (thrown.length) stepThrown(dt, hero);
    if (clock > 0.5) {                                                       // which roads are near him
      clock = 0; const tk0 = performance.now();
      const want = new Map(), ci = town.ci(hero.x), cj = town.cj(hero.z);
      for (let i = ci - 1; i <= ci + 1; i++) for (let j = cj - 1; j <= cj + 1; j++) {
        const e = town.index.get(i + ',' + j); if (!e) continue;
        for (const k of e.roads) { const R = roads[k]; if (R.kind === 'alley' || want.has(k)) continue; want.set(k, lineD(hero.x, hero.z, R.pts) - R.w / 2); }
      }
      for (const [k, T] of live) { const d = want.get(k); if (d == null || d > OFF) { close(T); live.delete(k); } }
      const near = [...want].filter(([k, d]) => d < ON && !live.has(k)).sort((a, b) => a[1] - b[1]);
      const jump = hero0 ? Math.hypot(hero.x - hero0.x, hero.z - hero0.z) : Infinity, jumped = jump > 25 || time < 3; hero0 = { x: hero.x, z: hero.z };   // a teleport (or the start): fill at once
      nearKeys = [...want].filter(([, d]) => d < ON).sort((a, b) => a[1] - b[1]).slice(0, maxRoads).map(([k]) => k);   // the roads he is among: the town's walkers share them
      // one road is opened a frame (an open is a 10-50 ms job); the next waits for the next frame. A jump fills at once.
      let opened = 0;
      for (const [k] of near) { if (live.size >= maxRoads) break; if (opened && !jumped) { clock = 0.5; break; } const t0 = performance.now(); live.set(k, open(k, hero.x, hero.z, jumped)); tm('open', t0); opened++; }
      for (const T of live.values()) follow(T, hero.x, hero.z);
      // plan 22 R3: a road short of its traffic (cars that turned off, or the far end's) gets one at a seam he can't see,
      // driving in from there (never at a road's end: nothing comes out of a dead end)
      // step 12 (31 T4.2): DENSITY is the road at 11:00 on a weekday; the cars on it now are that, times the town's trips
      // under way now over its trips at that hour (day.js tripsUnderway): cars come in, or leave, only at a hidden seam
      const tw = trips();
      for (const T of live.values()) {
        if (T.short || !CARS[T.R.kind]) continue;
        T.want = Math.round(T.base * tw);
        const have = T.cars.length + queue.filter(q => q.T === T).length + turning.filter(t => t.T2 === T).length; if (have >= T.want) continue;
        const L = lanesOf(T.R), dir = tr.chance(0.5) ? 1 : -1, li = tr.int(0, L.length - 1), x = dir > 0 ? T.lo + 1 : T.hi - 1;
        if (dir > 0 ? T.lo <= 0.5 : T.hi >= T.R.total - 0.5) continue;
        const p = at(T.R, x); if (Math.hypot(p.x - hero.x, p.z - hero.z) < SEEN) continue;
        const sd = childSeed(world, `tl${T.k}+${T.made++}`), r = rng(sd);
        const kind = rideOf(rides(), r, T.R.kind === 'lane'); if (!kind) continue;
        queue.push({ T, dir, lane: `${dir}:${li}`, lat: -dir * L[li], s: x, seed: sd, kind, fresh: false });
      }
      let fresh = 0;                                                           // one road's walk boxes a tick, oldest first
      tm('tick', tk0);
      for (const T of [...live.values()].filter(T => !T.short).sort((a, b) => b.walkAge - a.walkAge)) { T.walkAge += 0.5; if (!fresh && T.walkAge > 2) { const t0 = performance.now(); roadBoxes(T); tm('boxes', t0); fresh = 1; } }
    }
    // plan 22 R3: each car its own paint on its model's shared geometry. The bake keeps one mesh per material, so the
    // paint is its own mesh; a car swaps that mesh's material for one per (model, colour), shared by every car painted so.
    // Street paint is mostly white, silver, grey and black, with a share of bright ones; taxis keep their yellow.
    const repaint = (c, made, seed) => {
      if (!made.paint || made.kind === 'taxi' || made.paint === '#FBF8E8') return made.key;   // white shares its material with the plate
      const r = rng(childSeed(seed, 'paint')), hex = made.kind === 'bicycle' ? r.pick(BIKEPAINT) : made.two ? r.pick(r.chance(0.55) ? NEUTRAL : BRIGHT) : streetPaint(r);   // plan 24 V2: cars take the street mix
      const want = new THREE.Color(made.paint).getHex(), mats = made.mats ||= new Map();
      c.m.traverse(o => { if (!o.isMesh || !o.material?.color || o.material.color.getHex() !== want) return;
        const k = o.material.uuid + hex; let m = mats.get(k); if (!m) { m = o.material.clone(); m.color.set(hex); mats.set(k, m); } o.material = m; });
      return made.key + '/' + hex;
    };
    // cars are clones of a few models (two per kind), so a new car costs nothing; a model is built (a 20-40 ms job)
    // at most once every 0.4 s, and till it is, a car takes a model of its class (two wheels or four) already made
    if ((seatT -= dt) <= 0) { seatT = 5; for (const T of live.values()) seat(T, hero.x, hero.z, false); }   // the day moves on: out to sit, in again
    cool -= dt;
    // speed: one body a frame is in the making, a rider's or a walker's by turns (both at once took 3 ms a frame
    // of tests/play/profile.mjs's walk)
    const riderTurn = !!(MS.frames & 1) && riderN < RIDERS && free.length < 3;
    if (riderTurn) growRiders(low ? 1 : 1.5);
    for (let n = 0; n < 4 && queue.length && carsN < (low ? 28 : 44); n++) {
      const q = queue[0], two = TWO.includes(q.kind), key = q.kind + ':' + (q.seed % VARS);
      if (!live.has(q.T.k) || live.get(q.T.k) !== q.T) { queue.shift(); continue; }
      if (!(q.fresh > time)) { const p = wpos(q.T, q.s, q.lat); if (Math.hypot(p.x - hero.x, p.z - hero.z) < SEEN) { queue.shift(); stats.refused++; continue; } }   // he would see it appear
      if (two && !free.length && !bare) { q.since ??= time; if (time - q.since > 8) { queue.shift(); stats.refused++; continue; } queue.push(queue.shift()); continue; }   // waits for its rider; past 8 s it gives its place back
      { const p = wpos(q.T, q.s, q.lat), h = Math.atan2(p.tx * q.dir, p.tz * q.dir);   // plan 28: never made inside another body (a junction from the side)
        if (occupied(p.x, p.z, h)) { queue.shift(); stats.refused++; continue; } }
      let made = proto.get(key);
      if (!made && cool <= 0) { const t0 = performance.now(); made = makeCar(q.seed, q.kind); tm('car ' + q.kind, t0); made.two = two; made.kind = q.kind; made.key = key; proto.set(key, made); cool = low ? 0.4 : 0.25; }
      made ||= [...proto.values()].find(m => m.two === two && (!two || m.kind === q.kind)) || [...proto.values()].find(m => m.two === two);
      if (!made) break;
      queue.shift();
      const c = { m: made.m.clone(), dir: q.dir, lane: q.lane, lat: q.lat, x: q.s, v: 0, len: made.len, wid: made.wid, d: driverOf(q.seed, made.ride), two, kind: made.kind };
      for (let k = 0; k < 8 && inBox(q.T, c); k++) c.x = q.T.lo + ((c.x - q.T.lo + 3) % (q.T.hi - q.T.lo));   // plan 22 R1: never made inside a cart or a bike
      if (inBox(q.T, c) || !roomAt(q.T, c.lane, c.x, c.len)) continue;
      if (!(q.fresh > time) && c.x !== q.s) { const p = wpos(q.T, c.x, c.lat); if (Math.hypot(p.x - hero.x, p.z - hero.z) < SEEN) { stats.refused++; continue; } }   // moved out of a box into his view
      c.m.userData.look = repaint(c, made, q.seed); c.m.userData.two = two;
      if (two && free.length) { const rd = c.rider = free.pop(); c.drop = undefined; rd.g.position.set(made.seat?.[0] || 0, 0, made.seat?.[2] || 0); rd.g.rotation.set(0, 0, 0); c.m.add(rd.g); c.m.userData.rider = rd.g; rd.g.userData.person = rd;
        c.pts = c.m.userData.pts = made; c.crankG = c.m.getObjectByName('crank') || null; c.crank = (q.seed % 628) / 100; }
      else if (!two && made.wheel && free.length > 2) { const rd = c.rider = free.pop(); c.drop = undefined; rd.g.position.set(made.seat[0], 0, made.seat[2]); rd.g.rotation.set(0, 0, 0); c.m.add(rd.g); c.m.userData.rider = rd.g; rd.g.userData.person = rd; c.pts = c.m.userData.pts = made; }   // a driver when the pool can spare one
      { const pr = rng(q.seed ^ 0x5bd1e995), who = { traits: { A: pr.range(0, 1), C: pr.range(0, 1) }, mood: { arousal: pr.range(0, 1), stress: pr.range(0, 1), valence: pr.range(0, 1) } };   // plan 28: the driver's mind sets the driving
        const K = driveKnobs(c.d, who, { late: pr.range(0, 1) }); c.d = K.d; c.push = K.push; c.margin = K.margin; c.honkS = K.honk; c.passS = K.pass; c.id = 'v' + (vid++); }
      c.v = c.d.v0 * 0.7; c.m.userData.reach = c.len + 4; q.T.cars.push(c); group.add(c.m); carsN++; stats.spawned++; place(q.T, c);
      if (two || c.rider) poseRider(c);
    }
    let walkers = 0, grew = riderTurn; stats.stops = 0;
    kerb.pick(dt, live, hero);
    // plan 28: shared space. Every vehicle claims the way it will drive the next seconds, in turn; room = how far it may go
    others.length = 0;
    for (const T of live.values()) for (const c of T.cars) if (c.m) others.push({ c, T, x: c.m.position.x, z: c.m.position.z, ry: c.m.rotation.y, len: c.len, wid: c.wid || (c.two ? 0.8 : 1.8) });
    for (const t of turning) if (t.c.m) others.push({ c: t.c, T: null, x: t.c.m.position.x, z: t.c.m.position.z, ry: t.c.m.rotation.y, len: t.c.len, wid: t.c.wid || (t.c.two ? 0.8 : 1.8) });
    const room = space.tick(agentsNow(), dt); stats.room = room;
    let tq = acc('spawn', tu);
    for (const T of live.values()) {
      if (T.short) continue;
      // traffic: per lane, held for him when he stands in it
      const h = project(T.R, hero.x, hero.z), lanes = {};
      for (const c of T.cars) (lanes[c.lane] ??= []).push(c);
      for (const key in lanes) {
        const cars = lanes[key], obstacles = [];
        const w = ride ? 2.2 : 0.8;                                         // on a ride he is as wide as main.js's old lanes take him
        if (!inside && Math.abs(h.lat - cars[0].lat) < 1.9 + w / 2 && h.s > T.lo && h.s < T.hi) obstacles.push({ x: h.s, w, lat: h.lat, why: 'hero' });
        // a red light: wait, never honk or go round. A sneaker ([lit] HCM 2010 ch. 18: a turner waiting at the head when
        // its green ends clears in the change interval, the permitted turn's only way through when the oncoming queue
        // fills the green): the head car standing at the line for a gap across, as the green ends, may still go when the
        // way across opens (its room in shared space), till the next green
        for (const q of T.stops || []) { if (q.dir !== cars[0].dir) continue;
          const r = red(q), was = (q.was ??= {})[key]; q.was[key] = r;
          if (!r) { for (const c of cars) if (c.sneak === q) c.sneak = null; continue; }
          if (was === false) { const up = c => (q.s - c.x) * c.dir - c.len / 2, head = cars.filter(c => up(c) > -0.3).sort((a, b) => up(a) - up(b))[0];
            if (head && head.v <= 0.3 && up(head) < 1.5 && head.next && !head.next.straight && !head.next.round && head.why?.k === 'space') { head.sneak = q; stats.sneak = (stats.sneak || 0) + 1; } }
          obstacles.push({ x: q.s, w: 0, stop: true, why: 'red', but: cars.find(c => c.sneak === q) }); stats.stops++; }
        for (const b of T.boxes || []) if (Math.abs(b.z - cars[0].lat) < b.hz + 0.9 + 0.25) obstacles.push({ x: T.mid + b.x, w: 2 * b.hx, lw: 2 * b.hz, lat: b.z, why: 'box' });   // plan 22 R1: a cart or a bike in the lane
        for (const c of cars) kerb.obstacles(T, c, obstacles);
        const dir = cars[0].dir;                                               // plan 22 R3: a road's end holds its traffic (they turn off or round before it)
        if (dir > 0 && T.hi >= T.R.total - 0.5) obstacles.push({ x: T.R.total + 0.5, w: 0, stop: true, why: 'end' });
        if (dir < 0 && T.lo <= 0.5) obstacles.push({ x: -0.5, w: 0, stop: true, why: 'end' });
        for (const t of turning) {                                             // one leaving this lane still blocks it for a while (one coming in claims its way in shared space)
          if (t.from === T && t.lane === key && t.u < 0.5) obstacles.push({ x: t.ox, w: t.c.len, lw: t.c.wid || (t.c.two ? 0.8 : 1.8), lat: t.olat, stop: true, why: 'leaving', by: t.c.id });   // (14c) where it stands across the lane: one beside it is not held
        }
        // keep clear: one come later to turn round at a road's end stops behind one in another lane already waiting to,
        // out of its sweep (unless that one stands for it)
        for (const c of cars) { const q = c.next?.round && T.rq?.[c.dir]; if (!q) continue; const i = q.indexOf(c);
          for (const h of i < 0 ? q : q.slice(0, i)) if (h.lane !== c.lane && !standsFor(T, h, c) && (h.x - c.x) * c.dir > 0) obstacles.push({ x: h.x - h.dir * (h.len / 2 + 1), w: 0, stop: true, why: 'keep', by: h.id, own: c }); }
        for (const c of cars) { const h = boxHold(T, c, cars); c.bh = h; if (h) obstacles.push({ x: h.s, w: 0, stop: true, why: 'box-full', by: h.by, own: c }); }
        for (const c of cars) { const r = room.get(c.id); if (r != null && r < Infinity) obstacles.push({ x: c.x + c.dir * (c.len / 2 + r), w: 0, stop: true, why: 'space', by: space.by.get(c.id), own: c }); }   // plan 28: shared space
        for (const c of cars) { c.px = c.x; c.pp = c.pass || 0; c.pt = time; c.lineUp = lineUpOf(T, c); }   // (14c) within the reach it slows for its move: it keeps to its turn's side
        const li = +key.split(':')[1], off = lanesOf(T.R)[li], [bi, bo] = (T.band ??= {})[li] ??= laneBand(T.R, li), sd = -dir;   // plan 33 step 14c: the lane's width, in c.pass
        const band = [Math.min(sd * (bi - off), sd * (bo - off)) + MARGIN, Math.max(sd * (bi - off), sd * (bo - off)) - MARGIN];   // shared space's margin kept from the lane's edges (else two on either side of a line claim each other's way)
        weatherOn(cars, wet());
        const L = stepLane(cars, cars[0].dir, T.lo, T.hi, dt, { obstacles, pass: true, band, side: 2 * MARGIN, wary: wary.has(T.k) ? WARY.slow : 1 });   // side by side as far apart as shared space keeps them   // plan 21 C6: honk, then go round
        for (const c of cars) if (c.halt) kerb.hold(c, dt);
        for (const c of cars) {                                                  // probes: why a slow car stands (tests/lab/probe.mjs)
          if (c.halt && c.halt.phase !== 'pull') continue;
          if (c.v > 0.3) { c.why = null; continue; }
          let best = Infinity, why = null;
          for (const o of cars) { if (o === c || Math.abs(c.lat + (c.pass || 0) - o.lat - (o.pass || 0)) >= ((c.wid || 1.8) + (o.wid || 1.8)) / 2 + 2 * MARGIN) continue; const raw = (o.x - c.x) * c.dir, g = (raw + (raw < -0.5 ? T.hi - T.lo : 0)) - (o.len + c.len) / 2; if (g > -0.5 && g < best && g <= c.d.s0 + 1.5) { best = g; why = { k: raw < -0.5 ? 'ring' : 'queue', by: o.id }; } }   // ring: the lane's window wraps, its front follows its back; only a car within his jam distance holds him
          for (const o of obstacles) { if (o.own && o.own !== c) continue; const g = (o.x - c.x) * c.dir - c.len / 2 - (o.w || 0) / 2; if (g > -0.6 && g < best) { best = g; why = { k: o.why || '?', by: o.by }; } }
          c.why = why || { k: 'start' };                                        // nothing holds him: he is pulling away
        }
        for (const c of cars) {                                                  // plan 30 step 0: slow for the move ahead (to a stand if its exit is full)
          const mv = c.next; if (!mv || mv.straight) continue;
          const dist = (mv.a - c.x) * c.dir; if (dist > 40) continue;
          const fill = fillsAt(mv.T2, mv.lane2, mv.x2, c.len, c), room = !fill;
          if (fill && dist < 8 && c.v <= 0.3) c.why = { k: 'exit', by: fill.id };   // probes: the exit it waits on
          mv.wait = !room && dist < 8 && c.v < 1 ? (mv.wait || 0) + dt : 0;        // waiting on a full exit: as long as his patience lasts (temper),
          if (mv.wait > (c.passS ?? 6) && !mv.round && mv.J.end !== c.dir) { c.next = { J: mv.J, a: mv.a, straight: true }; continue; }   // then on, and turn later
          const vt = room ? Math.min(6, c.d.v0 * 0.55) : 0;
          c.v = Math.min(c.v, Math.sqrt(vt * vt + 2 * c.d.b * Math.max(0, dist)));
        }
        if (L.honks) { stats.honks = (stats.honks || 0) + L.honks; horn?.(c.m?.position); }
        for (const c of cars) {                                                  // plan 25 C1: a car he hit stands, shoved, then eases back into lane
          const k = c.hit; if (!k) continue;
          c.v = 0; c.x = c.px + k.va * dt; c.pass = clampN(c.pp + k.vl * dt, -1.4, 1.4); c.passTo = null; c.passX = null;
          const sp = Math.hypot(k.va, k.vl), f = sp > 1e-3 ? Math.max(0, sp - 7 * dt) / sp : 0; k.va *= f; k.vl *= f;   // tyres scrub at 0.7 g
          if ((k.t -= dt) <= 0) { c.hit = null; c.passTo = 0; c.held = 0; }
        }
        for (const c of cars) {                                                  // plan 22 R1: never into a box: no further out, else no further on
          if (!inBox(T, c)) continue;
          if ((c.pass || 0) !== c.pp) { c.pass = c.pp; c.passTo = c.pp; }
          if (inBox(T, c)) { c.x = c.px; c.v = 0; c.why = { k: 'box' }; }
          stats.blocked = (stats.blocked || 0) + 1;
        }
        for (const c of [...cars]) {                                             // plan 22 R3: seams, junctions, road ends
          const span = T.hi - T.lo, wrapped = Math.abs(c.x - c.px) > span / 2;
          if (wrapped) {                                                         // through the window's seam: only where he can't see either side
            const a = at(T.R, c.px), b = at(T.R, c.x), da = Math.hypot(a.x - hero.x, a.z - hero.z), db = Math.hypot(b.x - hero.x, b.z - hero.z);
            if (da < SEEN || db < SEEN) { if (da < SEEN) stats.seamNear++; stats.seam++; drop(c); T.cars.splice(T.cars.indexOf(c), 1); }
            else if (T.cars.length > T.want) { stats.left = (stats.left || 0) + 1; drop(c); T.cars.splice(T.cars.indexOf(c), 1); }   // fewer trips now: it leaves unseen
            c.next = undefined; continue;
          }
          if (c.next === undefined || stale(T, c.next)) c.next = planNext(T, c);   // plan 30 step 0: the move is chosen ahead, once
          const mv = c.next; if (!mv) continue;
          // the head of its lane near a road's end joins the turns there (its place kept while the way to its start is held)
          if (mv.round && (c.x - mv.a) * c.dir < 0 && (c.x - mv.a) * c.dir >= -15 && !T.cars.some(o => o !== c && o.lane === c.lane && (o.x - c.x) * c.dir > 0)) { const q = (T.rq ??= {})[c.dir] ??= []; if (!q.includes(c)) q.push(c); }
          if ((c.x - mv.a) * c.dir < 0) continue;
          if (mv.straight) { c.next = undefined; continue; }                       // past it: the next one
          const sp = room.get(c.id) ?? Infinity;                                 // shared space: its way in is clear (a round at a road's end starts where it stands)
          // a round from the kerb lane crosses the inner ones: it waits for one beside it that is level or further on (the
          // one further on goes first; one behind waits on it, and one standing for this car's own room waits on it: else the
          // two stand for good; its own way in must still be clear), and one at a time at a road's end
          const beside = mv.round ? T.cars.find(o => o !== c && o.dir === c.dir && +o.lane.split(':')[1] < +c.lane.split(':')[1] && Math.abs(o.x - c.x) < (o.len + c.len) / 2 + 3 && (o.x - c.x) * c.dir > -0.5 && !standsFor(T, o, c)) : null;
          // and in the order they came to it: those standing to come round at a road's end take turns, first come first served
          let first = null;
          if (mv.round) { const q = (T.rq ??= {})[c.dir] = ((T.rq[c.dir] || []).filter(o => o.next?.round && T.cars.includes(o) && (o.x - o.next.a) * o.dir >= -15)); if (!q.includes(c)) q.push(c);
            first = q.find(o => o === c || !standsFor(T, o, c)); if (first === c) first = null; }   // (not one standing, through others, for this car)
          const along = mv.round && (beside || first || turning.some(t => t.c !== c && t.from === T && t.T2 === T && t.u < 1 && Math.abs(t.ox0 - c.x) < 20));
          if (sp > 0.3 && !along && !c.cut && roomAt(mv.T2, mv.lane2, mv.x2, c.len, c)) go(T, c, mv);   // into the box only with room on the far side
          else if (sp <= 0.3) { c.v = 0; c.why = { k: 'space', by: space.by.get(c.id) }; }
          else if (along) { c.v = 0; c.why = { k: 'beside', by: (beside || first)?.id }; }
          else { c.v = 0; const o = fillsAt(mv.T2, mv.lane2, mv.x2, c.len, c);
            c.why = { k: 'exit', by: o?.id }; }                                      // probes: who fills the exit
        }
        for (const c of cars) if (T.cars.includes(c)) place(T, c);
      }
      tq = acc('traffic', tq);
      // walkers: back to the straight plan, a step, onto the curve
      const P = T.people; if (!P) continue;
      let t0 = performance.now(); if (!grew && T.growing !== 0) { T.growing = P.grow(1.5); grew = true; tm('grow', t0); } t0 = performance.now();   // one road fills a little each frame (grow's count includes the half-made one)
      for (const n of P.people) { if (n.Lp) { n.p.g.position.copy(n.Lp); n.p.g.rotation.y = n.Lry; } if (n.s != null && !n.bump) { n.p.g.position.x = n.s - T.mid; if (n.home) n.home.x = n.s - T.mid; } }   // a door stays put as the window moves
      let me = null;                                                       // plan 25 C2: him in this street's plan, if he is on it
      if (!ride && !inside) { const h = project(T.R, hero.x, hero.z); if (h.d < 15 && h.s > T.lo - 3 && h.s < T.hi + 3) me = { x: h.s - T.mid, z: h.lat }; }
      P.update(dt, { hero: me, step, voice, blocked: lyingIn(T), contact: (a, b, close) => { touches.push({ t: time, a, b, close }); if (touches.length > 50) touches.shift(); } });
      for (const n of P.people) {
        const pos = n.p.g.position; (n.Lp ??= new THREE.Vector3()).copy(pos); n.Lry = n.p.g.rotation.y;
        const p = at(T.R, T.mid + pos.x), wx = p.x - p.tz * pos.z, wz = p.z + p.tx * pos.z;
        pos.set(wx, WALK_Y + (n.lift || 0), wz); n.p.g.rotation.y += Math.atan2(p.tx, p.tz) - Math.PI / 2;
        const d = Math.hypot(wx - hero.x, wz - hero.z); n.p.g.userData.lod = d > 45 ? 2 : d > 18 ? 1 : 0; n.p.g.visible = d < 50;   // past 50 m the haze has them: not drawn
      }
      tm('walk', t0); walkers += P.people.length; tq = acc('walk', tq);
    }
    // plan 22 R2: bicycles near him pedal: the crank turns with the speed (as his own: v / 0.9 * 1.2 rad/s), the legs follow
    for (const T of live.values()) for (const c of T.cars) if (c.crankG && c.v > 0.3 && Math.hypot(c.m.position.x - hero.x, c.m.position.z - hero.z) < 40) { c.crank += c.v / 0.9 * dt * 1.2; poseRider(c); }
    for (const t of turning) { const c = t.c; if (c.crankG && c.v > 0.3) { c.crank += c.v / 0.9 * dt * 1.2; poseRider(c); } }
    // plan 22 R3: cars between lanes (a turn, a turn round) drive their curve, then join the new lane where there is room
    for (const t of [...turning]) {
      t.pu = t.u;
      const c = t.c, vt = Math.min(6, c.d.v0 * 0.55), end = t.u >= 1;
      if (c.hit) { c.v = 0; if ((c.hit.t -= dt) <= 0) c.hit = null; }            // plan 25 C1: hit mid-turn, it stands
      else if (end && !fits(t.T2, t.lane2, t.x2, c.len, c)) { c.v = 0; c.why = { k: 'no-room' }; }
      else {                                                                   // plan 28: brake for the room shared space leaves
        const r = room.get(c.id) ?? Infinity, want = Math.min(vt, Math.sqrt(2 * 3 * Math.max(0, r)));
        c.v += THREE.MathUtils.clamp(want - c.v, -6 * dt, 2 * dt); if (c.v < 0) c.v = 0;
        if (r < Infinity) c.v = Math.min(c.v, r / dt);
        c.why = c.v > 0.3 ? null : { k: 'space', by: space.by.get(c.id) };
      }
      t.u = Math.min(1, t.u + c.v * dt / t.L); t.ox = t.ox0 + t.dir * t.u * t.L * 0.6;
      const [x, z] = bez(t.P, t.u), [x2, z2] = bez(t.P, Math.min(1, t.u + 0.02)), [x1, z1] = bez(t.P, Math.max(0, t.u - 0.02));
      c.m.position.set(x, 0, z); c.m.rotation.y = Math.atan2(x2 - x1, z2 - z1);
      if (t.u >= 1 && fits(t.T2, t.lane2, t.x2, c.len, c)) {
        turning.splice(turning.indexOf(t), 1);
        Object.assign(c, { dir: t.dir2, lane: t.lane2, lat: t.lat2, x: t.x2, px: t.x2, pass: 0, passTo: null, passX: null });
        t.T2.cars.push(c); place(t.T2, c);
      }
    }
    resolve();
    stats.time = time; stats.roads = live.size; stats.cars = carsN; stats.walkers = walkers; stats.riders = riderN; stats.turning = turning.length;
    // the far crowd, four times a second: every road within reach, minus the stretches the live windows draw
    farClock += dt;
    if (farClock > 0.25) {
      farClock = 0; const t0 = performance.now(), ks = roadsNear(town.index, town.ci(hero.x), town.cj(hero.z), Math.ceil(260 / (town.PX || 120)));
      const f = far.fill(roads, ks, hero.x, hero.z, time, (k, s, d, isCar) => { const T = live.get(k); return isCar && T && !T.short && s >= T.lo && s <= T.hi; }, world, trips(), twoOf(rides()));
      stats.farWalkers = f.walkers; stats.farCars = f.cars; tm('far', t0);
    }
  }
  // plan 25 C2: every person standing or walking near (x, z) as a body (a 0.25 m capsule) with its world velocity
  const touches = [];                                                     // walker into walker, the last 50 (tests)
  const people = (x, z, r = 3) => {
    const out = [];
    for (const T of live.values()) if (T.people) for (const n of T.people.people) {
      if (n.kind === 'sit' || !n.Lp) continue; const g = n.p.g.position; if (Math.abs(g.x - x) > r || Math.abs(g.z - z) > r) continue;
      let vx = 0, vz = 0;
      if (n.bump) { const p = at(T.R, T.mid + n.Lp.x); vx = n.bump.vx * p.tx - n.bump.vz * p.tz; vz = n.bump.vx * p.tz + n.bump.vz * p.tx; }
      else if (n.kind === 'walk' && n.state === 'walk' && !n.held && !n.yieldT) { const p = at(T.R, T.mid + n.Lp.x); vx = p.tx * n.dir * n.speed; vz = p.tz * n.dir * n.speed; }
      const down = !!n.bump && (n.bump.band === 'hit' || n.bump.band === 'crash');
      out.push({ n, T, x: g.x, z: g.z, vx, vz, r: shoulderR(n.fem), kind: 'person', down });
      if (down && n.bump.t > 0.28) { const p = at(T.R, T.mid + n.Lp.x), ux = n.bump.ux * p.tx - n.bump.uz * p.tz, uz = n.bump.ux * p.tz + n.bump.uz * p.tx;   // lying (once fallen): the body too
        out.push({ n, T, x: g.x + ux * 0.85, z: g.z + uz * 0.85, vx, vz, r: 0.3, kind: 'person', down, part: 'body' }); }
    }
    return out;
  };
  // he (or a car) knocked one: dvx, dvz the world velocity it took, band the contact band, (fx, fz) where from
  const shove = (b, dvx, dvz, band, fx, fz) => {
    const T = b.T, n = b.n, p = at(T.R, T.mid + n.Lp.x), f = project(T.R, fx, fz), lx = f.s - T.mid, lz = f.lat;
    T.people.bump(n, dvx * p.tx + dvz * p.tz, -dvx * p.tz + dvz * p.tx, band, lx, lz);
    stats.shoves = (stats.shoves || 0) + 1;
    if (band === 'hit' || band === 'crash') for (const o of T.people.people)   // plan 25 C3: everyone near turns to look
      if (o !== n && o.Lp && Math.hypot(o.Lp.x - lx, o.Lp.z - lz) < 15 && o.kind !== 'sell') o.look = { t: 3 + (o.seed % 5) * 0.4, o: { x: lx, z: lz } };
  };
  // collision -> society: two who know each other and meet stop and have a word instead of a stagger (pedestrians.js
  // talk: stood, facing the other, for secs). The other's world spot, into this street's plan
  const greet = (b, ox, oz, secs) => { const T = b.T, f = project(T.R, ox, oz); return T.people.talk(b.n, secs, f.s - T.mid, f.lat); };
  // plan 25 C3: a spot in a street's plan that a body would be inside a world solid at (a parked scooter, a pole, a stall)
  const _pf = { x: 0, z: 0 };
  const lyingIn = T => !solids ? null : (lx, lz) => { const S = solids(); if (!S) return false;
    const p = at(T.R, T.mid + lx), x = p.x - p.tz * lz, z = p.z + p.tx * lz; return !!S.pushFlat(x, z, WALK_Y + 0.15, WALK_Y + 0.9, 0.2, _pf); };   // over the kerb, under an awning
  // moved out of something this frame (a car's box): the world move, kept in the street's plan too
  const nudge = (b, dx, dz) => {
    const T = b.T, n = b.n, p = at(T.R, T.mid + n.Lp.x);
    const lz = -dx * p.tz + dz * p.tx; n.Lp.x += dx * p.tx + dz * p.tz; n.Lp.z += lz; n.p.g.position.x += dx; n.p.g.position.z += dz;
    if (n.kind === 'walk') n.off = (n.off || 0) + lz;   // collision: a walker parted sideways keeps the step (its lane eases back after)
  };
  const cars = () => [...live.values()].flatMap(T => T.cars.map(c => c.m)).concat(turning.map(t => t.c.m));
  // plan 25 C1: every traffic vehicle near (x, z) as a body: where, which way, how big, how fast, what kind
  // owner 12-08: one rule for every vehicle, whatever lane or road or turn it is on: none moves into another. The lanes
  // keep their gaps to the car in front; this catches the rest (a turn across a lane, an overtake into a bike, two roads
  // meeting). Of two that touch, the one with the other in front of it gives way: it goes back to where it was this frame
  // and stops (unless that spot was deeper in, so two that met never lock). Three rounds, so a queue behind it gives way too.
  const _ov = (ax, az, ar, al, aw, bx, bz, br, bl, bw) => {
    let min = Infinity; const dx = bx - ax, dz = bz - az;
    for (const h of [ar, br]) for (const [ux, uz] of [[Math.sin(h), Math.cos(h)], [Math.cos(h), -Math.sin(h)]]) {
      const ea = al * Math.abs(ux * Math.sin(ar) + uz * Math.cos(ar)) + aw * Math.abs(ux * Math.cos(ar) - uz * Math.sin(ar));
      const eb = bl * Math.abs(ux * Math.sin(br) + uz * Math.cos(br)) + bw * Math.abs(ux * Math.cos(br) - uz * Math.sin(br));
      const o = ea + eb - Math.abs(dx * ux + dz * uz); if (o <= 0) return 0; min = Math.min(min, o); }
    return min;
  };
  const space = makeSpace({ reserve: true }), others = []; let vid = 0;
  function occupied(x, z, h) {
    const cars = [...[...live.values()].flatMap(T => T.cars), ...turning.map(t => t.c)];
    for (const c of cars) { const m = c.m; if (!m || Math.abs(m.position.x - x) > 9 || Math.abs(m.position.z - z) > 9) continue;
      if (_ov(x, z, h, 2.6 + 1, 1.0 + 0.5, m.position.x, m.position.z, m.rotation.y, c.len / 2, (c.wid || (c.two ? 0.8 : 1.8)) / 2)) return true; }
    return false;
  }
  // plan 28: every vehicle as a shared-space agent: where it is d metres on along its own way, and whether that is in a junction
  // plan 30 step 0: the yellow box. A car going on through a junction goes in only when the far side has room for it:
  // its lane's next car stands clear of the box by his length and jam distance (s0), or is driving away. Else he waits
  // at the box's edge, claiming none of it. (A turn has its own test: room in its exit, roomAt.) -> { s, by } or null
  function boxHold(T, c, lane) {
    const dir = c.dir; let J = null, near = 0, far = 0, best = 40;
    for (const Q of T.junc || []) { const r = roads[Q.other].w / 2 + 1, n = Q.s - dir * r, g = (n - c.x) * dir - c.len / 2;
      if (g > -0.3 && g < best) { best = g; J = Q; near = n; far = Q.s + dir * r; } }
    if (!J || (c.next && !c.next.straight && c.next.J === J)) return null;
    let o = null, od = Infinity;
    for (const q of lane) { if (q === c) continue; const d = (q.x - c.x) * dir; if (d > 0 && d < od) { od = d; o = q; } }
    if (!o || o.v > 1 || ((o.x - o.dir * o.len / 2) - far) * dir >= c.len + c.d.s0) return null;
    return { s: near, by: o.id };
  }
  function agentsNow() {
    const out = [];
    for (const [k, T] of live) {
      if (T.short) continue;
      const jb = (T.junc || []).map(J => [J.s, roads[J.other].w / 2 + 1]), inJ = x => jb.some(([s, r]) => Math.abs(x - s) < r);
      for (const c of T.cars) { if (!c.m) continue; const lat = c.lat + (c.pass || 0), dir = c.dir;
        let lim = dir > 0 ? T.R.total - c.x : c.x;                         // its own plan ends where it must stand: a red light, the road's end
        for (const q of T.stops || []) if (q.dir === dir && red(q) && c.sneak !== q) { const g = (q.s - c.x) * dir - c.len / 2; if (g > -0.3) lim = Math.min(lim, Math.max(0, g)); }
        const mv = c.next && !c.next.straight && c.next.T2 === live.get(c.next.T2.k) ? c.next : null, da = mv ? Math.max(0, (mv.a - c.x) * dir) : Infinity;
        if (mv && (!mv.cv || mv.cvp !== (c.pass || 0))) { mv.cv = curveOf(T, c, mv, mv.a, c.lat + (c.pass || 0)); mv.cvp = c.pass || 0; }   // plan 30 step 0: its way through the box, claimed ahead, from where it stands across its lane (14c)
        c.cut = !!mv && !roomAt(mv.T2, mv.lane2, mv.x2, c.len, c);
        if (c.cut) lim = Math.min(lim, da);   // its exit is full: it will stand at its turn, so it claims no box (and its room says nothing of the way across: it goes a tick later, on a room that does)
        if (c.bh) lim = Math.min(lim, Math.max(0, (c.bh.s - c.x) * dir - c.len / 2));
        // (14c) its lane plan ends at the back of the one it follows in its lane (one it would touch side to side): the lane
        // keeps them apart there, so the plan claims no way through it (else that one's turn finds its follower in its way)
        for (const o of T.cars) { if (o === c || o.lane !== c.lane || Math.abs(lat - o.lat - (o.pass || 0)) >= ((c.wid || 1.8) + (o.wid || 1.8)) / 2 + 2 * MARGIN) continue;
          const g = (o.x - c.x) * dir - (o.len + c.len) / 2; if (g > -0.5) lim = Math.min(lim, Math.max(0, g)); }   // the far side is full: he stands at the box's edge
        out.push({ id: c.id, v: c.v, want: c.d.v0, acc: c.d.a, hl: c.len / 2, hw: (c.wid || (c.two ? 0.8 : 1.8)) / 2, push: c.push || 0, margin: c.margin, group: `${k}|${c.lane}`, yields: da < 40,
          at: d => {
            if (d >= da && da < lim) { const u = (d - da) / mv.cv.L;
              if (u <= 1) { const P = mv.cv.P, [x, z] = bez(P, u), [xa, za] = bez(P, Math.min(1, u + 0.02)), [xb, zb] = bez(P, Math.max(0, u - 0.02)); return { x, z, h: Math.atan2(xa - xb, za - zb), box: u > 0 }; }   // at its turn, not yet in: the way across is reserved against it
              const T2 = mv.T2, x = Math.min(T2.R.total, Math.max(0, mv.x2 + mv.dir2 * (u - 1) * mv.cv.L)), p = wpos(T2, x, mv.lat2); return { x: p.x, z: p.z, h: Math.atan2(p.tx * mv.dir2, p.tz * mv.dir2), box: false }; }
            const held = d >= lim, x = c.x + dir * Math.min(d, lim), p = wpos(T, x, lat); return { x: p.x, z: p.z, h: Math.atan2(p.tx * dir, p.tz * dir), box: !held && inJ(x), ln: true }; } }); }
    }
    for (const t of turning) { const c = t.c; if (!c.m) continue;
      out.push({ id: c.id, v: c.v, want: Math.min(6, c.d.v0 * 0.55), acc: c.d.a, hl: c.len / 2, hw: (c.wid || (c.two ? 0.8 : 1.8)) / 2, push: c.push || 0, margin: c.margin,
        group: undefined,                                                     // (14c) a lane holds bodies side by side: one turning out claims against all of them; the lane behind still stops for it ('leaving')
        at: d => { const u = t.u + d / t.L;
          if (u <= 1) { const [x, z] = bez(t.P, u), [xa, za] = bez(t.P, Math.min(1, u + 0.02)), [xb, zb] = bez(t.P, Math.max(0, u - 0.02)); return { x, z, h: Math.atan2(xa - xb, za - zb), box: u > 0 }; }   // just set off (u 0): still at the line, so two let go at once are ordered with the way reserved
          const T2 = t.T2, x = Math.min(T2.R.total, Math.max(0, t.x2 + t.dir2 * (u - 1) * t.L)), p = wpos(T2, x, t.lat2); return { x: p.x, z: p.z, h: Math.atan2(p.tx * t.dir2, p.tz * t.dir2), box: false }; } });
    }
    return out;
  }
  function resolve() {
    const all = [];
    for (const T of live.values()) for (const c of T.cars) if (c.m) all.push({ c, T });
    for (const t of turning) if (t.c.m) all.push({ c: t.c, t });
    const box = v => { const m = v.c.m; return [m.position.x, m.position.z, m.rotation.y, v.c.len / 2 + 0.15, (v.c.wid || (v.c.two ? 0.8 : 1.8)) / 2 + 0.05]; };
    const prev = v => { const c = v.c;
      if (v.t) { const t = v.t; if (t.pu == null || t.pu === t.u) return null; const [x, z] = bez(t.P, t.pu), [x2, z2] = bez(t.P, Math.min(1, t.pu + 0.02)), [x1, z1] = bez(t.P, Math.max(0, t.pu - 0.02)); return [x, z, Math.atan2(x2 - x1, z2 - z1)]; }
      if (c.pt !== time || c.px == null || (c.px === c.x && (c.pp || 0) === (c.pass || 0)) || Math.abs(c.x - c.px) > 20) return null;
      const p = at(v.T.R, c.px), lat = c.lat + (c.pp || 0); return [p.x - p.tz * lat, p.z + p.tx * lat, Math.atan2(p.tx * c.dir, p.tz * c.dir)]; };
    const back = (v, w2, o2) => { const c = v.c; c.v = 0;
      if (v.t) { const t = v.t; t.u = t.pu; const [x, z] = bez(t.P, t.u), [x2, z2] = bez(t.P, Math.min(1, t.u + 0.02)), [x1, z1] = bez(t.P, Math.max(0, t.u - 0.02)); c.m.position.set(x, 0, z); c.m.rotation.y = Math.atan2(x2 - x1, z2 - z1); }
      else { c.x = c.px; c.pass = c.pp || 0; if ((c.passTo ?? null) !== null) c.passTo = c.pass; place(v.T, c); }
      c.m.updateMatrixWorld(true); if (c.rider) poseRider(c);                // the rider's hands and feet follow the step back this frame
      stats.gaveWay = (stats.gaveWay || 0) + 1; c.why = { k: 'gave-way', by: w2.c.id }; };
    const hold = (v, w2, o2) => { if (v.c.v > 0) { v.c.v = 0; stats.held = (stats.held || 0) + 1; } v.c.why = { k: 'touch', by: w2.c.id }; };
    for (let round = 0; round < 3; round++) {
      let any = false;
      for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) {
        const a = all[i], b = all[j], A = box(a), B = box(b);
        if (Math.abs(A[0] - B[0]) > 9 || Math.abs(A[1] - B[1]) > 9) continue;
        const o = _ov(...A, ...B); if (!o) continue;
        const fa = Math.sin(A[2]) * (B[0] - A[0]) + Math.cos(A[2]) * (B[1] - A[1]), fb = Math.sin(B[2]) * (A[0] - B[0]) + Math.cos(B[2]) * (A[1] - B[1]);
        const [v, w] = fa >= fb ? [a, b] : [b, a];                                  // the one with the other in front of it waits;
        const q = prev(v), P = box(v), W = v === a ? B : A;                         // the one in front drives on, away from it
        if (q && _ov(q[0], q[1], q[2], P[3], P[4], ...W) < o) back(v, w, o); else hold(v, w, o);
        any = true;
      }
      if (!any) break;
    }
  }
  const bodies = (x, z, r = 20) => {
    const out = [], add = (c, T) => { const m = c.m; if (!m || Math.hypot(m.position.x - x, m.position.z - z) > r) return;
      out.push({ c, T, x: m.position.x, z: m.position.z, ry: m.rotation.y, len: c.len, wid: c.wid || (c.two ? 0.8 : 1.8), v: c.hit ? 0 : c.v, kind: c.kind || 'car' }); };
    for (const T of live.values()) for (const c of T.cars) add(c, T);
    for (const t of turning) add(t.c, null);
    return out;
  };
  // he hit it: dv the world velocity it took (m/s), band the contact band. It stands for a while (longer the harder),
  // slides off what it took, honks at a bump or worse, then eases back into its lane
  const knock = (b, dvx, dvz, band) => {
    const c = b.c, T = b.T, hold = { brush: 0.8, bump: 2.5, hit: 4, crash: 6 }[band] || 1;
    if (c.two && c.rider && fallKit && downTwo && (band === 'hit' || band === 'crash')) return downRider(c, T, dvx, dvz, band);
    if (c.two && !c.rider && c.halt?.phase === 'inside' && T && downTwo && (band === 'hit' || band === 'crash')) {      // parked with its rider indoors (kerbstop.js): it goes down alone
      lose(T, c); c.down = true; downTwo(c.m, c.kind, dvx, dvz, band); stats.downs = (stats.downs || 0) + 1; return; }
    let va = 0, vl = 0;
    if (T) { const p = at(T.R, c.x); va = dvx * p.tx + dvz * p.tz; vl = dvx * -p.tz + dvz * p.tx; }
    c.hit = { t: Math.max(c.hit?.t || 0, hold), va, vl }; c.v = 0;
    stats.knocks = (stats.knocks || 0) + 1;
    if (band !== 'brush') horn?.(c.m?.position);
  };
  // plan 25 C6: a two-wheeler hit hard goes down. The rider is thrown with what they had (thrown.js), the bike leaves
  // the traffic and slides as a knock body (main.js downTwo -> knock.js); the rider lies, gets up, stands a while, and
  // goes back to the pool once he is away
  const thrown = [], _wp = new THREE.Vector3();
  function downRider(c, T, dvx, dvz, band) {
    const rd = c.rider, ry = c.m.rotation.y, fx = Math.sin(ry), fz = Math.cos(ry), cv = c.v || 0;
    c.m.updateWorldMatrix(true, true); rd.g.getWorldPosition(_wp);
    c.m.remove(rd.g); c.rider = null; c.m.userData.rider = null; rd.g.userData.reach = 4; group.add(rd.g);
    rd.root.position.set(0, 0, 0); rd.g.rotation.order = 'YXZ'; rd.g.rotation.set(0, ry, 0); rd.g.position.copy(_wp);
    const b = throwBody({ x: _wp.x, y: _wp.y + 0.5, z: _wp.z, vx: fx * cv * 0.8 + dvx, vz: fz * cv * 0.8 + dvz, vy: band === 'crash' ? 3 : 2, yaw: ry, band, len: 1.65 * (rd.S || 1), ...fallKit });
    thrown.push({ rd, b, after: 0 });
    const i = T ? T.cars.indexOf(c) : -1; if (i >= 0) T.cars.splice(i, 1);
    else { const k = turning.findIndex(t => t.c === c); if (k >= 0) turning.splice(k, 1); }
    drop(c); c.down = true;
    downTwo(c.m, c.kind, dvx + fx * cv * 0.5, dvz + fz * cv * 0.5, band);
    stats.downs = (stats.downs || 0) + 1;
    if (band !== 'brush') horn?.(c.m?.position);
  }
  const _q2 = new THREE.Quaternion(), _e2 = new THREE.Euler(0, 0, 0, 'YXZ');
  let RKIT = null;
  function stepThrown(dt, hero) {
    for (let i = thrown.length - 1; i >= 0; i--) {
      const r = thrown[i], b = r.b, rd = r.rd;
      if (b.phase !== 'done') {
        b.step(dt); const k = b.down;
        _e2.set(b.dir * b.pitch, b.yaw, 0); _q2.setFromEuler(_e2);
        if (b.phase === 'fly') rd.g.quaternion.copy(_q2); else rd.g.quaternion.slerp(_q2, Math.min(1, dt * 10));
        rd.idle(time); rd.root.position.set(0, 0, 0);
        rd.set('upperarmL', 0.3 * k, 0, 1.2 * k); rd.set('upperarmR', 0.3 * k, 0, -1.2 * k); rd.set('thighL', 0.3 * k); rd.set('shinR', -0.6 * k);
        rd.g.position.set(b.x, b.y, b.z); placeBody(rd.g, b, RKIT ||= { ...fallKit, step: 4 }, THREE);
        if (b.phase === 'done') { rd.g.rotation.set(0, b.yaw, 0); rd.g.position.y = b.y; }
      } else {                                                                 // up: stands looking at him, then gone when he is away
        r.after += dt; rd.idle(time);
        const away = Math.hypot(rd.g.position.x - hero.x, rd.g.position.z - hero.z);
        if ((r.after > 8 && away > 30) || r.after > 60) { group.remove(rd.g); rd.g.rotation.set(0, 0, 0); free.push(rd); thrown.splice(i, 1); }
      }
    }
  }
  // every live walker (for the play gates): its body, what it is doing, the boxes its window keeps it out of
  const walkers = () => [...live.values()].flatMap(T => T.people ? T.people.people.map(n => ({ g: n.p.g, pid: n.pid ?? null, act: n.act ?? null, mate: n.with ? (n.with.pid ?? -1) : null, apart: n.with?.p?.g && n.p.g ? n.p.g.position.distanceTo(n.with.p.g.position) : null, state: n.state, kind: n.kind, held: n.held || 0, walk: T.walk?.length || 0, lp: n.Lp && [n.Lp.x, n.Lp.z], L: T.st.L, near: n.Lp && T.walk?.map(b => ({ ...b, d: Math.max(Math.abs(n.Lp.x - b.x) - b.hx, Math.abs(n.Lp.z - b.z) - b.hz) })).sort((a, b) => a.d - b.d)[0] })) : []);
  // the road walkers, and stopping one to face a world point (their walk is planned straight, so the point is put into
  // their road's own frame). The streets' own walkers are main.js's; townsfolk() there is both
  function* roadFolk() { for (const T of live.values()) if (T.people) yield* T.people.people; }
  const talk = (n, secs, wx, wz) => { for (const T of live.values()) if (T.people?.people.includes(n)) { const h = project(T.R, wx, wz); return T.people.talk(n, secs, h.s - T.mid, h.lat); } return false; };
  // D0 (plan 26): every model built behind the loading card, a few per frame, so no car is built while he plays (each is
  // a 15-90 ms job, a hitch on its own). Returns the share done
  const todo = [...new Set([...TWO, ...FOUR])].flatMap(kind => Array.from({ length: VARS }, (_, v) => kind + ':' + v)), ALL = todo.length;
  const prewarm = (ms = 30) => { const end = performance.now() + ms;
    while (todo.length && performance.now() < end) { const key = todo.shift(), [kind, v] = key.split(':'); if (proto.has(key)) continue;
      const s0 = childSeed(world, 'proto' + kind) >>> 0, seed = s0 - (s0 % VARS) + +v, made = makeCar(seed, kind);
      made.two = TWO.includes(kind); made.kind = kind; made.key = key; proto.set(key, made); }
    return 1 - todo.length / ALL; };
  // 35 physics r2 (Life): walkers step round the pieces of a fresh knock (marks.js freshSpots, world points from main.js),
  // as boxes on the window's walk beside the solids'
  let spots = [], spotsV = 0;
  const setSpots = l => { spots = l || []; spotsV++; };
  function spotBoxes(T) {
    if (!spots.length) return T.walk || [];
    if (T.spotKey === spotsV + ':' + T.boxKey) return T.spotBoxes; T.spotKey = spotsV + ':' + T.boxKey;
    const add = [];
    for (const q of spots) { const h = project(T.R, q.x, q.z); if (h.s < T.lo - 5 || h.s > T.hi + 5 || Math.abs(Math.abs(h.lat) - T.R.w / 2) > q.r + WALK) continue; add.push({ x: h.s - T.mid, z: h.lat, hx: q.r, hz: q.r, spot: true }); }
    return (T.spotBoxes = (T.walk || []).concat(add));
  }
  // 35 physics Life: the roads with a fresh crash on them (main.js sets them each day from contact.js waryRoads)
  let wary = new Set();
  const setWary = s => { wary = s; };
  return { liveRoads: () => [{ queue: queue.length, carsN, free: free.length, riderN, time: +time.toFixed(1) }, ...[...live].map(([k, T]) => ({ k, kind: T.R.kind, short: !!T.short, cars: T.cars.length, lo: T.lo | 0, hi: T.hi | 0 }))], haltNow: (hero, o) => kerb.pick(0, live, hero, true, o), parkedNow: () => kerb.parked().map(H => ({ phase: H.phase, t: H.t, car: H.c, rider: !!H.c.rider })), halting: () => { const h = kerb.now(); return h && { phase: h.phase, t: h.t, car: h.c }; }, roadFolk, talk, setSpots, spotBoxes, setWary, prewarm, protos: () => [...proto.values()].map(p => p.m), update, stats, red, cars, bodies, knock, walkers, people, shove, nudge, greet, touches, group, thrown, turning };
}
