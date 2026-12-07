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
import { rng, childSeed } from '../world/seed.js';
import { lineD } from '../world/townplan.js';
import { stepLane, driverOf, signalFor } from '../world/traffic.js';
import { spawnPeople } from '../world/pedestrians.js';
import { lanes, DENSITY } from '../world/roadspec.js';
import { makeFarCrowd, roadsNear } from '../world/farcrowd.js';
import { shared } from '../look.js';

const WALK = 1.8, WALK_Y = 0.15, WIN = 90, ON = 40, OFF = 70;
// per 100 m: vehicles per direction (cars + two-wheelers) and walkers (both walks together), from roadspec's DENSITY
// table (plan 21 A2: one table per road class)
const CARS = Object.fromEntries(Object.entries(DENSITY).map(([k, d]) => [k, d.cars + d.two]));
const FOOT = Object.fromEntries(Object.entries(DENSITY).map(([k, d]) => [k, d.walkers]));
const TWOSHARE = Object.fromEntries(Object.entries(DENSITY).map(([k, d]) => [k, d.cars + d.two ? d.two / (d.cars + d.two) : 1]));
const TWO = ['scooter', 'scooter', 'motorbike', 'motorbike', 'bicycle'], FOUR = ['hatch', 'hatch', 'sedan', 'taxi', 'van', 'kei', 'suv'];

export function makeTownLife({ world, town, scene, makeCar, crowdBase, solids = null, groundAt = () => 0, low = false, off = false, horn = null }) {
  const roads = town.roads, live = new Map(), proto = new Map(), queue = [], group = new THREE.Group(); group.name = 'townlife'; scene.add(group);
  const maxRoads = low ? 5 : 8, scale = low ? 0.6 : 1;
  let clock = 0, carsN = 0, cool = 0, time = 0, farClock = 1;
  const stats = { roads: 0, cars: 0, walkers: 0, farWalkers: 0, farCars: 0, stops: 0, slow: [] };
  const tm = (what, t0) => { const ms = performance.now() - t0; if (ms > 8) stats.slow.push(what + ':' + ms.toFixed(0)); };
  if (off) return { update() {}, stats, cars: () => [], walkersOnRoad: () => [] };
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
  function project(R, x, z) {
    const c = arc(R); let best = { d: Infinity, s: 0, lat: 0 };
    for (let m = 1; m < R.pts.length; m++) {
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
    let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
    for (let m = 0; m < R.pts.length; m++) { if (c[m] < T.lo - 12 || c[m] > T.hi + 12) continue; const [x, z] = R.pts[m]; x0 = Math.min(x0, x); z0 = Math.min(z0, z); x1 = Math.max(x1, x); z1 = Math.max(z1, z); }
    for (const s of [T.lo, T.hi]) { const p = at(R, s); x0 = Math.min(x0, p.x); z0 = Math.min(z0, p.z); x1 = Math.max(x1, p.x); z1 = Math.max(z1, p.z); }
    if (!(x1 >= x0)) return out;
    S.each(x0 - far, -1e4, z0 - far, x1 + far, 1e4, z1 + far, (b, o) => {
      const h = project(R, b[o], b[o + 2]); if (h.s < T.lo - 5 || h.s > T.hi + 5) return;   // walkers wrap 3 m past the window's ends
      const p = at(R, h.s), nx = -p.tz, nz = p.tx; let ea = 0, el = 0, ey = 0;
      for (let a = 0; a < 3; a++) { const ux = b[o + 3 + a * 3], uy = b[o + 4 + a * 3], uz = b[o + 5 + a * 3], e = b[o + 12 + a]; ea += Math.abs(ux * p.tx + uz * p.tz) * e; el += Math.abs(ux * nx + uz * nz) * e; ey += Math.abs(uy) * e; }
      if (Math.abs(h.lat) - el > far) return;                                  // past the walk
      const g = groundAt(b[o], b[o + 2]); if (b[o + 1] - ey > g + 1.5 || b[o + 1] + ey < g + 0.35) return;   // over his head, or a kerb he steps on
      if (ea > 12 || el > 6) return;                                           // a building's wall: the walk's edge already keeps them off it
      out.push({ x: h.s - T.mid, z: h.lat, hx: ea, hz: el });
    });
    T.walk = out.filter(b => Math.abs(b.z) + b.hz > half - 0.3);
    T.boxes = out; T.walkAge = 0;
    return out;
  }
  // plan 22 R1: a window at a road's end: walkers turn round there (past it they would be pinned to the end point,
  // into whatever stands there). R3's network will turn them onto the next road instead
  const ends = (T, st) => { st.x0 = T.lo <= 0.5 ? -T.mid : null; st.x1 = T.hi >= T.R.total - 0.5 ? T.R.total - T.mid : null; };
  // a car's body (its lane, any pull-out) against the window's boxes
  const inBox = (T, c) => T.boxes?.some(b => Math.abs(c.x - T.mid - b.x) < c.len / 2 + b.hx && Math.abs(c.lat + (c.pass || 0) - b.z) < (c.wid || 1.8) / 2 + b.hz);

  function open(k, hx, hz) {
    const R = roads[k], h = project(R, hx, hz); arc(R);
    const lo = Math.max(0, h.s - WIN), hi = Math.min(R.total, h.s + WIN), T = { k, R, lo, hi, cars: [], people: null, mid: (lo + hi) / 2 };
    if (hi - lo < 24) { T.short = true; return T; }
    roadBoxes(T);
    const r = rng(childSeed(world, 'townlife' + k)), span = hi - lo;
    // cars: each direction, each lane, spread over the window (scooters only on the narrow lanes)
    if (CARS[R.kind]) for (const dir of [1, -1]) for (const [li, off] of lanesOf(R).entries()) {
      const n = Math.max(1, Math.round(CARS[R.kind] * span / 100 * scale / lanesOf(R).length));
      for (let q = 0; q < n; q++) queue.push({ T, dir, lane: `${dir}:${li}`, lat: -dir * off, s: lo + (q + r.range(0.1, 0.8)) / n * span, seed: childSeed(world, `tl${k},${dir},${li},${q}`), kind: R.kind === 'lane' || r.chance(TWOSHARE[R.kind]) ? r.pick(TWO) : r.pick(FOUR) });
    }
    // A2: the junctions in the window: traffic driving in stops at the painted stop line on red. One signal a junction,
    // shared by both roads: the lower-numbered road has the first half of the cycle, the other the second
    T.stops = (town.stopLines?.(k) || []).filter(q => q.s > lo - 1 && q.s < hi + 1).map(q => {
      const [a, b] = [k, q.other].sort((x, y) => x - y), sig = signalFor(childSeed(world, `sig${a},${b}`), R.w);
      return { ...q, sig, first: k === a };
    });
    // walkers: a straight street the window's length, its walk the town's walk
    const base = crowdBase();
    if (base && FOOT[R.kind]) {
      const st = { seed: childSeed(world, 'townwalk' + k), L: span, road: R.w, front: R.w / 2 + WALK, kind: 'street', items: [], crossing: null };
      ends(T, st);
      T.people = spawnPeople(st, base, { lazy: true, boxes: () => T.walk, walkers: Math.max(2, Math.round(FOOT[R.kind] * span / 100 * scale)), mix: R.kind === 'spiral' || R.kind === 'radial' ? 0.5 : 0.3 });
      T.st = st; group.add(T.people.group);
    }
    return T;
  }
  function close(T) {
    for (const c of T.cars) { group.remove(c.m); carsN--; }                 // clones of a shared model: nothing to dispose
    for (let i = queue.length - 1; i >= 0; i--) if (queue[i].T === T) queue.splice(i, 1);
    if (T.people) group.remove(T.people.group);                             // people share the crowd base's geometry: never dispose it
  }
  // the window follows him: shift it, and anything it left behind comes in at the far end
  function follow(T, hx, hz) {
    const h = project(T.R, hx, hz), want = THREE.MathUtils.clamp(h.s, WIN, Math.max(WIN, T.R.total - WIN)), d = want - T.mid;
    if (Math.abs(d) < 25 || T.short) return;
    const lo = Math.max(0, want - WIN), hi = Math.min(T.R.total, want + WIN), dl = lo - T.lo;
    if (hi - lo < (T.hi - T.lo) - 0.5) return;                              // at an end of the road: keep the window
    T.lo = lo; T.hi = hi; T.mid = (lo + hi) / 2;
    for (const c of T.cars) { if (c.x < lo) c.x += hi - lo; else if (c.x >= hi) c.x -= hi - lo; }
    roadBoxes(T); if (T.st) ends(T, T.st);
    if (T.people) for (const n of T.people.people) { const p = n.Lp || n.p.g.position; p.x -= dl; if (p.x < -T.st.L / 2 - 3) p.x += T.st.L + 6; else if (p.x > T.st.L / 2 + 3) p.x -= T.st.L + 6; }
  }
  function place(T, c) {
    const p = at(T.R, c.x), nx = -p.tz, nz = p.tx, y = 0;
    const lat = c.lat + (c.pass || 0);                                      // plan 21 C6: pulled out round him
    c.m.position.set(p.x + nx * lat, y, p.z + nz * lat); c.m.rotation.y = Math.atan2(p.tx * c.dir, p.tz * c.dir);
  }

  // is a junction red for this road now (the half of its signal's cycle that isn't this road's)
  const red = q => { const u = ((time + q.sig.offset) % q.sig.C) / q.sig.C, mine = q.first ? u < 0.5 : u >= 0.5; return !mine || (q.first ? u > 0.44 : u > 0.94); };   // the last 6% of a green is amber: stop if you can
  function update(dt, hero, { night = false, inside = false, ride = null } = {}) {
    clock += dt; time += dt;
    if (clock > 0.5) {                                                       // which roads are near him
      clock = 0;
      const want = new Map(), ci = town.ci(hero.x), cj = town.cj(hero.z);
      for (let i = ci - 1; i <= ci + 1; i++) for (let j = cj - 1; j <= cj + 1; j++) {
        const e = town.index.get(i + ',' + j); if (!e) continue;
        for (const k of e.roads) { const R = roads[k]; if (R.kind === 'gali' || want.has(k)) continue; want.set(k, lineD(hero.x, hero.z, R.pts) - R.w / 2); }
      }
      for (const [k, T] of live) { const d = want.get(k); if (d == null || d > OFF) { close(T); live.delete(k); } }
      const near = [...want].filter(([k, d]) => d < ON && !live.has(k)).sort((a, b) => a[1] - b[1]);
      for (const [k] of near) { if (live.size >= maxRoads) break; const t0 = performance.now(); live.set(k, open(k, hero.x, hero.z)); tm('open', t0); }
      for (const T of live.values()) follow(T, hero.x, hero.z);
      let fresh = 0;                                                           // one road's walk boxes a tick, oldest first
      for (const T of [...live.values()].filter(T => !T.short).sort((a, b) => b.walkAge - a.walkAge)) { T.walkAge += 0.5; if (!fresh && T.walkAge > 2) { roadBoxes(T); fresh = 1; } }
    }
    // cars are clones of a few models (two per kind), so a new car costs nothing; a model is built (a 20-40 ms job)
    // at most once every 0.4 s, and till it is, a car takes a model of its class (two wheels or four) already made
    cool -= dt;
    for (let n = 0; n < 4 && queue.length && carsN < (low ? 28 : 44); n++) {
      const q = queue[0], two = TWO.includes(q.kind), key = q.kind + ':' + (q.seed & 1);
      let made = proto.get(key);
      if (!made && cool <= 0) { const t0 = performance.now(); made = makeCar(q.seed, q.kind); tm('car ' + q.kind, t0); made.two = two; proto.set(key, made); cool = 0.4; }
      made ||= [...proto.values()].find(m => m.two === two);
      if (!made) break;
      queue.shift();
      const c = { m: made.m.clone(), dir: q.dir, lane: q.lane, lat: q.lat, x: q.s, v: 0, len: made.len, wid: made.wid, d: driverOf(q.seed, made.ride) };
      for (let k = 0; k < 8 && inBox(q.T, c); k++) c.x = q.T.lo + ((c.x - q.T.lo + 3) % (q.T.hi - q.T.lo));   // plan 22 R1: never made inside a cart or a bike
      if (inBox(q.T, c)) continue;
      c.v = c.d.v0 * 0.7; q.T.cars.push(c); group.add(c.m); carsN++; place(q.T, c);
    }
    let walkers = 0, grew = false; stats.stops = 0;
    for (const T of live.values()) {
      if (T.short) continue;
      // traffic: per lane, held for him when he stands in it
      const h = project(T.R, hero.x, hero.z), lanes = {};
      for (const c of T.cars) (lanes[c.lane] ??= []).push(c);
      for (const key in lanes) {
        const cars = lanes[key], obstacles = [];
        const w = ride ? 2.2 : 0.8;                                         // on a ride he is as wide as main.js's old lanes take him
        if (!inside && Math.abs(h.lat - cars[0].lat) < 1.9 + w / 2 && h.s > T.lo && h.s < T.hi) obstacles.push({ x: h.s, w, lat: h.lat });
        for (const q of T.stops || []) if (q.dir === cars[0].dir && red(q)) { obstacles.push({ x: q.s, w: 0, stop: true }); stats.stops++; }   // a red light: wait, never honk or go round
        for (const b of T.boxes || []) if (Math.abs(b.z - cars[0].lat) < b.hz + 0.9 + 0.25) obstacles.push({ x: T.mid + b.x, w: 2 * b.hx, lw: 2 * b.hz, lat: b.z });   // plan 22 R1: a cart or a bike in the lane
        for (const c of cars) { c.px = c.x; c.pp = c.pass || 0; }
        const L = stepLane(cars, cars[0].dir, T.lo, T.hi, dt, { obstacles, pass: true });   // plan 21 C6: honk, then go round
        if (L.honks) { stats.honks = (stats.honks || 0) + L.honks; horn?.(); }
        for (const c of cars) {                                                  // plan 22 R1: never into a box: no further out, else no further on
          if (!inBox(T, c)) continue;
          if ((c.pass || 0) !== c.pp) { c.pass = c.pp; c.passTo = c.pp; }
          if (inBox(T, c)) { c.x = c.px; c.v = 0; }
          stats.blocked = (stats.blocked || 0) + 1;
        }
        for (const c of cars) place(T, c);
      }
      // walkers: back to the straight plan, a step, onto the curve
      const P = T.people; if (!P) continue;
      let t0 = performance.now(); if (!grew && T.growing !== 0) { T.growing = P.grow(1.5); grew = true; tm('grow', t0); } t0 = performance.now();   // one road fills a little each frame (grow's count includes the half-made one)
      for (const n of P.people) if (n.Lp) { n.p.g.position.copy(n.Lp); n.p.g.rotation.y = n.Lry; }
      P.update(dt, {});
      for (const n of P.people) {
        const pos = n.p.g.position; (n.Lp ??= new THREE.Vector3()).copy(pos); n.Lry = n.p.g.rotation.y;
        const p = at(T.R, T.mid + pos.x), wx = p.x - p.tz * pos.z, wz = p.z + p.tx * pos.z;
        pos.set(wx, WALK_Y, wz); n.p.g.rotation.y += Math.atan2(p.tx, p.tz) - Math.PI / 2;
        const d = Math.hypot(wx - hero.x, wz - hero.z); n.p.g.userData.lod = d > 45 ? 2 : d > 18 ? 1 : 0; n.p.g.visible = d < 50;   // past 50 m the haze has them: not drawn
      }
      tm('walk', t0); walkers += P.people.length;
    }
    stats.roads = live.size; stats.cars = carsN; stats.walkers = walkers;
    // the far crowd, four times a second: every road within reach, minus the stretches the live windows draw
    farClock += dt;
    if (farClock > 0.25) {
      farClock = 0; const t0 = performance.now(), ks = roadsNear(town.index, town.ci(hero.x), town.cj(hero.z), Math.ceil(260 / (town.PX || 120)));
      const f = far.fill(roads, ks, hero.x, hero.z, time, (k, s, d, isCar) => { const T = live.get(k); return isCar && T && !T.short && s >= T.lo && s <= T.hi; }, world);
      stats.farWalkers = f.walkers; stats.farCars = f.cars; tm('far', t0);
    }
  }
  const cars = () => [...live.values()].flatMap(T => T.cars.map(c => c.m));
  // every live walker (for the play gates): its body, what it is doing, the boxes its window keeps it out of
  const walkers = () => [...live.values()].flatMap(T => T.people ? T.people.people.map(n => ({ g: n.p.g, state: n.state, kind: n.kind, held: n.held || 0, walk: T.walk?.length || 0, lp: n.Lp && [n.Lp.x, n.Lp.z], L: T.st.L, near: n.Lp && T.walk?.map(b => ({ ...b, d: Math.max(Math.abs(n.Lp.x - b.x) - b.hx, Math.abs(n.Lp.z - b.z) - b.hz) })).sort((a, b) => a.d - b.d)[0] })) : []);
  return { update, stats, cars, walkers, group };
}
