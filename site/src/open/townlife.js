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
import { streetPaint } from '../world/kits/cars.js';
import { lineD } from '../world/townplan.js';
const NEUTRAL = ['#F4F1E6', '#C9CCD1', '#9A9DA3', '#5E6168', '#1C1B24', '#E9E4D4'];
const BRIGHT = ['#E8263F', '#2E3BDB', '#3FC1B0', '#E0368F', '#2E9E5B', '#F2643A', '#B8B5F0', '#5A22B8', '#8A1F3D', '#2F6F8F'];
const BIKEPAINT = ['#E8263F', '#2E3BDB', '#141026', '#3FC1B0', '#F4D35E', '#FBF8E8', '#E0368F', '#2E9E5B', '#6B4E3A'];
import { stepLane, driverOf, signalFor } from '../world/traffic.js';
import { spawnPeople } from '../world/pedestrians.js';
import { genPerson, makePersonSteps } from '../crowd.js';
import { lanes, DENSITY } from '../world/roadspec.js';
import { makeFarCrowd, roadsNear } from '../world/farcrowd.js';
import { shared } from '../look.js';
import { throwBody, placeBody } from './thrown.js';

const WALK = 1.8, WALK_Y = 0.15, WIN = 90, ON = 40, OFF = 70;
// plan 22 R3: one road network. Nothing is made or taken away where he can see it (SEEN metres: past it the haze and the
// far crowd have it); a car takes a junction's other road (PTURN at a through junction, always at its road's end) or
// turns round at a dead end; VARS models of each kind, each its own seed (proportions, paint, trim)
const SEEN = 60, PTURN = 0.35;
// per 100 m: vehicles per direction (cars + two-wheelers) and walkers (both walks together), from roadspec's DENSITY
// table (plan 21 A2: one table per road class)
const CARS = Object.fromEntries(Object.entries(DENSITY).map(([k, d]) => [k, d.cars + d.two]));
const FOOT = Object.fromEntries(Object.entries(DENSITY).map(([k, d]) => [k, d.walkers]));
const TWOSHARE = Object.fromEntries(Object.entries(DENSITY).map(([k, d]) => [k, d.cars + d.two ? d.two / (d.cars + d.two) : 1]));
const TWO = ['scooter', 'scooter', 'motorbike', 'motorbike', 'bicycle'], FOUR = ['hatch', 'hatch', 'sedan', 'taxi', 'van', 'kei', 'suv'];

const clampN = (v, a, b) => Math.max(a, Math.min(b, v));
export function makeTownLife({ world, town, scene, makeCar, crowdBase, solids = null, groundAt = () => 0, low = false, off = false, horn = null, fallKit = null, downTwo = null }) {
  const roads = town.roads, live = new Map(), proto = new Map(), queue = [], group = new THREE.Group(); group.name = 'townlife'; scene.add(group);
  const maxRoads = low ? 5 : 8, scale = low ? 0.6 : 1, VARS = low ? 3 : 5, RIDERS = low ? 24 : 44;
  const turning = [], riders = [], free = [], tr = rng(childSeed(world, 'tlturn'));
  let riderCur = null, riderN = 0, hero0 = null;
  let clock = 0, carsN = 0, cool = 0, time = 0, farClock = 1;
  const stats = { roads: 0, cars: 0, walkers: 0, farWalkers: 0, farCars: 0, stops: 0, slow: [], turns: 0, uturns: 0, seam: 0, seamNear: 0, spawned: 0, refused: 0, riders: 0 };
  const tm = (what, t0) => { const ms = performance.now() - t0; if (ms > 8) stats.slow.push(what + ':' + ms.toFixed(0)); };
  const MS = stats.ms = {}, acc = (what, t0) => { const t = performance.now(); MS[what] = (MS[what] || 0) + t - t0; return t; };   // D0: each part's time, summed (tests/play/frames.mjs)
  if (off) return { update() {}, stats, cars: () => [], bodies: () => [], knock() {}, walkers: () => [], walkersOnRoad: () => [], people: () => [], shove() {}, nudge() {}, touches: [], thrown: [] };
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
    T.boxes = out; T.walkAge = 0;
    return out;
  }
  // plan 22 R1: a window at a road's end: walkers turn round there (past it they would be pinned to the end point,
  // into whatever stands there). R3's network will turn them onto the next road instead
  const ends = (T, st) => { st.x0 = T.lo <= 0.5 ? -T.mid : null; st.x1 = T.hi >= T.R.total - 0.5 ? T.R.total - T.mid : null; };
  // a car's body (its lane, any pull-out) against the window's boxes
  const inBox = (T, c) => T.boxes?.some(b => Math.abs(c.x - T.mid - b.x) < c.len / 2 + b.hx && Math.abs(c.lat + (c.pass || 0) - b.z) < (c.wid || 1.8) / 2 + b.hz);

  function open(k, hx, hz, fresh = false) {
    const R = roads[k], h = project(R, hx, hz); arc(R);
    const lo = Math.max(0, h.s - WIN), hi = Math.min(R.total, h.s + WIN), T = { k, R, lo, hi, cars: [], people: null, mid: (lo + hi) / 2 };
    if (hi - lo < 24) { T.short = true; return T; }
    T.junc = (town.junctions?.(k) || []).filter(J => CARS[roads[J.other].kind]);   // the roads traffic can take from this one
    roadBoxes(T);
    const r = rng(childSeed(world, 'townlife' + k)), span = hi - lo; T.want = 0; T.made = 0;
    // cars: each direction, each lane, spread over the window (scooters only on the narrow lanes)
    if (CARS[R.kind]) for (const dir of [1, -1]) for (const [li, off] of lanesOf(R).entries()) {
      const n = Math.max(1, Math.round(CARS[R.kind] * span / 100 * scale / lanesOf(R).length));
      T.want += n;
      for (let q = 0; q < n; q++) queue.push({ T, dir, lane: `${dir}:${li}`, lat: -dir * off, s: lo + (q + r.range(0.1, 0.8)) / n * span, seed: childSeed(world, `tl${k},${dir},${li},${q}`), kind: R.kind === 'lane' || r.chance(TWOSHARE[R.kind]) ? r.pick(TWO) : r.pick(FOUR), fresh: fresh ? time + 1.5 : 0 });   // fresh: may appear in view only till then (the teleport's first moment)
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
  // a car leaves the world: its rider back to the pool (clones of a shared model: nothing to dispose)
  function drop(c) { group.remove(c.m); carsN--; if (c.m.userData.damage) c.m.traverse(o => { if (o.userData.ownGeo) o.geometry.dispose(); }); /* plan 25 C5: a dented car had its own shapes */ if (c.rider) { c.m.remove(c.rider.g); free.push(c.rider); c.rider = null; } }
  function close(T) {
    for (const c of T.cars) drop(c);
    for (let i = turning.length - 1; i >= 0; i--) if (turning[i].from === T || turning[i].T2 === T) { drop(turning[i].c); turning.splice(i, 1); }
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
    for (const c of [...T.cars]) {                                          // left behind: back in at the front, unless he would see it come
      if (c.x >= lo && c.x < hi) continue;
      c.x += c.x < lo ? hi - lo : -(hi - lo); const p = at(T.R, c.x);
      if (Math.hypot(p.x - hx, p.z - hz) < SEEN) { drop(c); T.cars.splice(T.cars.indexOf(c), 1); stats.seam++; }
    }
    roadBoxes(T); if (T.st) ends(T, T.st);
    if (T.people) for (const n of T.people.people) { const p = n.Lp || n.p.g.position; p.x -= dl; if (p.x < -T.st.L / 2 - 3) p.x += T.st.L + 6; else if (p.x > T.st.L / 2 + 3) p.x -= T.st.L + 6; }
  }
  // plan 22 R2: a rider's pose on his two-wheeler: seated, hands on the grips, feet on the pegs or the pedals (the crank's
  // +x arm is his left). In the vehicle's own frame, so a scooter's rider is posed once; a bicycle's when its crank turns
  const _bar = [new THREE.Vector3(), new THREE.Vector3()], _ft = [new THREE.Vector3(), new THREE.Vector3()];
  function poseRider(c) {
    const rd = c.rider, M = c.pts; if (!rd || !M) return;
    rd.ride(M.ride, M.seat?.[1] ?? 0.8, c.crank || 0);
    if (c.crankG) c.crankG.rotation.x = c.crank;
    c.m.updateWorldMatrix(true, true);
    const bars = M.bars ? [...M.bars].sort((a, b) => b[0] - a[0]) : M.wheel || null;   // a car: the rim of its wheel (plan 24 V1)
    if (bars) for (let i = 0; i < 2; i++) c.m.localToWorld(_bar[i].set(...bars[i]));
    let feet = null;
    if (c.crankG) { const arms = c.crankG.children.filter(o => o.isGroup); if (arms.length === 2) { arms[1].localToWorld(_ft[0].set(0.13, -0.17, 0)); arms[0].localToWorld(_ft[1].set(-0.13, -0.17, 0)); feet = _ft; } }
    else if (M.pedals) { c.m.localToWorld(_ft[0].set(...M.pedals[0])); c.m.localToWorld(_ft[1].set(...M.pedals[1])); feet = _ft; }
    else if (M.pegs) { const [, py, pz] = M.pegs, w = M.ride === 'scooter' ? 0.12 : 0.2; c.m.localToWorld(_ft[0].set(w, py, pz)); c.m.localToWorld(_ft[1].set(-w, py, pz)); feet = _ft; }
    rd.grip(bars ? _bar : null, feet, c.m, M.ride !== 'scooter');
  }
  function place(T, c) {
    const p = at(T.R, c.x), nx = -p.tz, nz = p.tx, y = 0;
    const lat = c.lat + (c.pass || 0);                                      // plan 21 C6: pulled out round him
    c.m.position.set(p.x + nx * lat, y, p.z + nz * lat); c.m.rotation.y = Math.atan2(p.tx * c.dir, p.tz * c.dir);
  }

  // ---- plan 22 R3: the network. A car's lane point in the world, its heading along dir
  const wpos = (T, x, lat) => { const p = at(T.R, x); return { x: p.x - p.tz * lat, z: p.z + p.tx * lat, tx: p.tx, tz: p.tz }; };
  // room in a lane at x for a car len long (the lane's cars and anything turning into it there)
  const roomAt = (T, lane, x, len, self = null) => !T.cars.some(o => o !== self && o.lane === lane && Math.abs(o.x - x) < (o.len + len) / 2 + 6)
    && !turning.some(t => t.c !== self && t.T2 === T && t.lane2 === lane && Math.abs(t.x2 - x) < (t.c.len + len) / 2 + 6);
  // leave the lane on a cubic from where it is (heading h0) to the new lane's point (heading h3); k: the handles' length
  function startPath(T, c, p0, h0, p3, h3, k, to) {
    const P = [[p0.x, p0.z], [p0.x + h0[0] * k, p0.z + h0[1] * k], [p3.x - h3[0] * k, p3.z - h3[1] * k], [p3.x, p3.z]];
    let L = 0, q = P[0]; for (let i = 1; i <= 12; i++) { const b = bez(P, i / 12); L += Math.hypot(b[0] - q[0], b[1] - q[1]); q = b; }
    T.cars.splice(T.cars.indexOf(c), 1);
    c.pass = 0; c.passTo = null; c.passX = null; c.held = 0; c.v = Math.min(c.v, 7);
    turning.push({ c, from: T, lane: c.lane, ox0: c.x, ox: c.x, dir: c.dir, P, L: Math.max(1, L), u: 0, ...to });
  }
  const bez = (P, u) => { const a = 1 - u, w0 = a * a * a, w1 = 3 * a * a * u, w2 = 3 * a * u * u, w3 = u * u * u; return [P[0][0] * w0 + P[1][0] * w1 + P[2][0] * w2 + P[3][0] * w3, P[0][1] * w0 + P[1][1] * w1 + P[2][1] * w2 + P[3][1] * w3]; };
  // at a junction: onto the other road, either way it goes from there, into a lane with room at the mouth
  function tryTurn(T, c, J) {
    const T2 = live.get(J.other); if (!T2 || T2.short) return false;
    const R2 = T2.R; if (R2.kind === 'lane' && !c.two) return false;
    const L2 = lanesOf(R2), dirs = J.s2 < 4 ? [1] : J.s2 > R2.total - 4 ? [-1] : tr.chance(0.5) ? [1, -1] : [-1, 1];
    for (const dir2 of dirs) {
      const x2 = J.s2 + dir2 * (T.R.w / 2 + 2); if (x2 < T2.lo + 2 || x2 > T2.hi - 2) continue;
      const li = c.two ? L2.length - 1 : tr.int(0, L2.length - 1), lane2 = `${dir2}:${li}`, lat2 = -dir2 * L2[li];
      if (!roomAt(T2, lane2, x2, c.len)) continue;
      const p0 = wpos(T, c.x, c.lat + (c.pass || 0)), p3 = wpos(T2, x2, lat2), d = Math.hypot(p3.x - p0.x, p3.z - p0.z);
      startPath(T, c, p0, [p0.tx * c.dir, p0.tz * c.dir], p3, [p3.tx * dir2, p3.tz * dir2], Math.max(2, d * 0.5), { T2, x2, dir2, lane2, lat2 });
      stats.turns++; return true;
    }
    return false;
  }
  // a dead end (or a junction with no way on): round into the other way's lane, a little further on
  function tryUturn(T, c, room) {
    const li = +c.lane.split(':')[1], L = lanesOf(T.R), dir2 = -c.dir, lane2 = `${dir2}:${li}`, lat2 = -dir2 * L[li];
    const k = Math.abs(lat2 - c.lat) * 0.7 + 1.5, x2 = c.x + c.dir * Math.max(0, Math.min(k * 0.6, room));
    if (!roomAt(T, lane2, x2, c.len)) return false;
    const p0 = wpos(T, c.x, c.lat + (c.pass || 0)), p3 = wpos(T, x2, lat2), h = [p0.tx * c.dir, p0.tz * c.dir];
    startPath(T, c, p0, h, p3, [-h[0], -h[1]], k, { T2: T, x2, dir2, lane2, lat2 });
    stats.uturns++; return true;
  }
  // riders: people made a step at a time (like the walkers), kept in a pool; a two-wheeler goes out only with one on it
  function growRiders(ms) {
    const base = crowdBase(); if (!base || riderN >= RIDERS || free.length >= 3) return;
    const end = performance.now() + ms;
    while (performance.now() < end) {
      riderCur ||= makePersonSteps(base, genPerson(childSeed(world, 'rider' + riderN), { style: 'everyday', carry: 'none' }));
      const r = riderCur.next(); if (r.done) { riderCur = null; riderN++; riders.push(r.value); free.push(r.value); break; }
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
        for (const k of e.roads) { const R = roads[k]; if (R.kind === 'gali' || want.has(k)) continue; want.set(k, lineD(hero.x, hero.z, R.pts) - R.w / 2); }
      }
      for (const [k, T] of live) { const d = want.get(k); if (d == null || d > OFF) { close(T); live.delete(k); } }
      const near = [...want].filter(([k, d]) => d < ON && !live.has(k)).sort((a, b) => a[1] - b[1]);
      const jump = hero0 ? Math.hypot(hero.x - hero0.x, hero.z - hero0.z) : Infinity, jumped = jump > 25 || time < 3; hero0 = { x: hero.x, z: hero.z };   // a teleport (or the start): fill at once
      for (const [k] of near) { if (live.size >= maxRoads) break; const t0 = performance.now(); live.set(k, open(k, hero.x, hero.z, jumped)); tm('open', t0); }
      for (const T of live.values()) follow(T, hero.x, hero.z);
      // plan 22 R3: a road short of its traffic (cars that turned off, or the far end's) gets one at a seam he can't see,
      // driving in from there (never at a road's end: nothing comes out of a dead end)
      for (const T of live.values()) {
        if (T.short || !CARS[T.R.kind]) continue;
        const have = T.cars.length + queue.filter(q => q.T === T).length + turning.filter(t => t.T2 === T).length; if (have >= T.want) continue;
        const L = lanesOf(T.R), dir = tr.chance(0.5) ? 1 : -1, li = tr.int(0, L.length - 1), x = dir > 0 ? T.lo + 1 : T.hi - 1;
        if (dir > 0 ? T.lo <= 0.5 : T.hi >= T.R.total - 0.5) continue;
        const p = at(T.R, x); if (Math.hypot(p.x - hero.x, p.z - hero.z) < SEEN) continue;
        const sd = childSeed(world, `tl${T.k}+${T.made++}`), r = rng(sd);
        queue.push({ T, dir, lane: `${dir}:${li}`, lat: -dir * L[li], s: x, seed: sd, kind: T.R.kind === 'lane' || r.chance(TWOSHARE[T.R.kind]) ? r.pick(TWO) : r.pick(FOUR), fresh: false });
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
    cool -= dt;
    growRiders(low ? 1 : 1.5);
    for (let n = 0; n < 4 && queue.length && carsN < (low ? 28 : 44); n++) {
      const q = queue[0], two = TWO.includes(q.kind), key = q.kind + ':' + (q.seed % VARS);
      if (!live.has(q.T.k) || live.get(q.T.k) !== q.T) { queue.shift(); continue; }
      if (!(q.fresh > time)) { const p = wpos(q.T, q.s, q.lat); if (Math.hypot(p.x - hero.x, p.z - hero.z) < SEEN) { queue.shift(); stats.refused++; continue; } }   // he would see it appear
      if (two && !free.length) { queue.push(queue.shift()); continue; }             // waits for its rider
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
      if (two) { const rd = c.rider = free.pop(); rd.g.position.set(made.seat?.[0] || 0, 0, made.seat?.[2] || 0); rd.g.rotation.set(0, 0, 0); c.m.add(rd.g); c.m.userData.rider = rd.g; rd.g.userData.person = rd;
        c.pts = c.m.userData.pts = made; c.crankG = c.m.getObjectByName('crank') || null; c.crank = (q.seed % 628) / 100; }
      else if (made.wheel && free.length > 2) { const rd = c.rider = free.pop(); rd.g.position.set(made.seat[0], 0, made.seat[2]); rd.g.rotation.set(0, 0, 0); c.m.add(rd.g); c.m.userData.rider = rd.g; rd.g.userData.person = rd; c.pts = c.m.userData.pts = made; }   // a driver when the pool can spare one
      c.v = c.d.v0 * 0.7; q.T.cars.push(c); group.add(c.m); carsN++; stats.spawned++; place(q.T, c);
      if (two || c.rider) poseRider(c);
    }
    let walkers = 0, grew = false; stats.stops = 0;
    let tq = acc('spawn', tu);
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
        const dir = cars[0].dir;                                               // plan 22 R3: a road's end holds its traffic (they turn off or round before it)
        if (dir > 0 && T.hi >= T.R.total - 0.5) obstacles.push({ x: T.R.total + 0.5, w: 0, stop: true });
        if (dir < 0 && T.lo <= 0.5) obstacles.push({ x: -0.5, w: 0, stop: true });
        for (const t of turning) {                                             // one leaving this lane still blocks it for a while; one coming in holds the lane at its mouth
          if (t.from === T && t.lane === key && t.u < 0.5) obstacles.push({ x: t.ox, w: t.c.len, stop: true });
          if (t.T2 === T && t.lane2 === key && t.u > 0.2) obstacles.push({ x: t.x2 - t.dir2 * 2, w: t.c.len + 2, stop: true });
        }
        for (const c of cars) { c.px = c.x; c.pp = c.pass || 0; c.pt = time; }
        const L = stepLane(cars, cars[0].dir, T.lo, T.hi, dt, { obstacles, pass: true });   // plan 21 C6: honk, then go round
        if (L.honks) { stats.honks = (stats.honks || 0) + L.honks; horn?.(); }
        for (const c of cars) {                                                  // plan 25 C1: a car he hit stands, shoved, then eases back into lane
          const k = c.hit; if (!k) continue;
          c.v = 0; c.x = c.px + k.va * dt; c.pass = clampN(c.pp + k.vl * dt, -1.4, 1.4); c.passTo = null; c.passX = null;
          const sp = Math.hypot(k.va, k.vl), f = sp > 1e-3 ? Math.max(0, sp - 7 * dt) / sp : 0; k.va *= f; k.vl *= f;   // tyres scrub at 0.7 g
          if ((k.t -= dt) <= 0) { c.hit = null; c.passTo = 0; c.held = 0; }
        }
        for (const c of cars) {                                                  // plan 22 R1: never into a box: no further out, else no further on
          if (!inBox(T, c)) continue;
          if ((c.pass || 0) !== c.pp) { c.pass = c.pp; c.passTo = c.pp; }
          if (inBox(T, c)) { c.x = c.px; c.v = 0; }
          stats.blocked = (stats.blocked || 0) + 1;
        }
        for (const c of [...cars]) {                                             // plan 22 R3: seams, junctions, road ends
          const span = T.hi - T.lo, wrapped = Math.abs(c.x - c.px) > span / 2;
          if (wrapped) {                                                         // through the window's seam: only where he can't see either side
            const a = at(T.R, c.px), b = at(T.R, c.x), da = Math.hypot(a.x - hero.x, a.z - hero.z), db = Math.hypot(b.x - hero.x, b.z - hero.z);
            if (da < SEEN || db < SEEN) { if (da < SEEN) stats.seamNear++; stats.seam++; drop(c); T.cars.splice(T.cars.indexOf(c), 1); }
            continue;
          }
          let gone = false;
          for (const J of T.junc || []) {
            const a = J.s - c.dir * (roads[J.other].w / 2 + 3);
            if ((c.px - a) * c.dir >= 0 || (c.x - a) * c.dir < 0) continue;
            if ((J.end === c.dir || tr.chance(PTURN)) && tryTurn(T, c, J)) { gone = true; break; }
          }
          if (gone) continue;
          const endS = c.dir > 0 ? (T.hi >= T.R.total - 0.5 ? T.R.total : null) : (T.lo <= 0.5 ? 0 : null);
          if (endS != null) { const room = (endS - c.x) * c.dir - c.len / 2 - 1; if (room < 9) tryUturn(T, c, room); }
        }
        for (const c of cars) if (T.cars.includes(c)) place(T, c);
      }
      tq = acc('traffic', tq);
      // walkers: back to the straight plan, a step, onto the curve
      const P = T.people; if (!P) continue;
      let t0 = performance.now(); if (!grew && T.growing !== 0) { T.growing = P.grow(1.5); grew = true; tm('grow', t0); } t0 = performance.now();   // one road fills a little each frame (grow's count includes the half-made one)
      for (const n of P.people) if (n.Lp) { n.p.g.position.copy(n.Lp); n.p.g.rotation.y = n.Lry; }
      let me = null;                                                       // plan 25 C2: him in this street's plan, if he is on it
      if (!ride && !inside) { const h = project(T.R, hero.x, hero.z); if (h.d < 15 && h.s > T.lo - 3 && h.s < T.hi + 3) me = { x: h.s - T.mid, z: h.lat }; }
      P.update(dt, { hero: me, blocked: lyingIn(T), contact: (a, b, close) => { touches.push({ t: time, a, b, close }); if (touches.length > 50) touches.shift(); } });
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
      else if (end && !roomAt(t.T2, t.lane2, t.x2, c.len, c)) c.v = 0;
      else c.v += THREE.MathUtils.clamp(vt - c.v, -3 * dt, 2 * dt);
      t.u = Math.min(1, t.u + c.v * dt / t.L); t.ox = t.ox0 + t.dir * t.u * t.L * 0.6;
      const [x, z] = bez(t.P, t.u), [x2, z2] = bez(t.P, Math.min(1, t.u + 0.02)), [x1, z1] = bez(t.P, Math.max(0, t.u - 0.02));
      c.m.position.set(x, 0, z); c.m.rotation.y = Math.atan2(x2 - x1, z2 - z1);
      if (t.u >= 1 && roomAt(t.T2, t.lane2, t.x2, c.len, c)) {
        turning.splice(turning.indexOf(t), 1);
        Object.assign(c, { dir: t.dir2, lane: t.lane2, lat: t.lat2, x: t.x2, px: t.x2, pass: 0, passTo: null, passX: null });
        t.T2.cars.push(c); place(t.T2, c);
      }
    }
    resolve();
    stats.roads = live.size; stats.cars = carsN; stats.walkers = walkers; stats.riders = riderN; stats.turning = turning.length;
    // the far crowd, four times a second: every road within reach, minus the stretches the live windows draw
    farClock += dt;
    if (farClock > 0.25) {
      farClock = 0; const t0 = performance.now(), ks = roadsNear(town.index, town.ci(hero.x), town.cj(hero.z), Math.ceil(260 / (town.PX || 120)));
      const f = far.fill(roads, ks, hero.x, hero.z, time, (k, s, d, isCar) => { const T = live.get(k); return isCar && T && !T.short && s >= T.lo && s <= T.hi; }, world);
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
      out.push({ n, T, x: g.x, z: g.z, vx, vz, r: 0.25, kind: 'person', down });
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
  // plan 25 C3: a spot in a street's plan that a body would be inside a world solid at (a parked scooter, a pole, a stall)
  const _pf = { x: 0, z: 0 };
  const lyingIn = T => !solids ? null : (lx, lz) => { const S = solids(); if (!S) return false;
    const p = at(T.R, T.mid + lx), x = p.x - p.tz * lz, z = p.z + p.tx * lz; return !!S.pushFlat(x, z, WALK_Y + 0.15, WALK_Y + 0.9, 0.2, _pf); };   // over the kerb, under an awning
  // moved out of something this frame (a car's box): the world move, kept in the street's plan too
  const nudge = (b, dx, dz) => {
    const T = b.T, n = b.n, p = at(T.R, T.mid + n.Lp.x);
    n.Lp.x += dx * p.tx + dz * p.tz; n.Lp.z += -dx * p.tz + dz * p.tx; n.p.g.position.x += dx; n.p.g.position.z += dz;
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
  function resolve() {
    const all = [];
    for (const T of live.values()) for (const c of T.cars) if (c.m) all.push({ c, T });
    for (const t of turning) if (t.c.m) all.push({ c: t.c, t });
    const box = v => { const m = v.c.m; return [m.position.x, m.position.z, m.rotation.y, v.c.len / 2 + 0.15, (v.c.wid || (v.c.two ? 0.8 : 1.8)) / 2 + 0.05]; };
    const prev = v => { const c = v.c;
      if (v.t) { const t = v.t; if (t.pu == null || t.pu === t.u) return null; const [x, z] = bez(t.P, t.pu), [x2, z2] = bez(t.P, Math.min(1, t.pu + 0.02)), [x1, z1] = bez(t.P, Math.max(0, t.pu - 0.02)); return [x, z, Math.atan2(x2 - x1, z2 - z1)]; }
      if (c.pt !== time || c.px == null || (c.px === c.x && (c.pp || 0) === (c.pass || 0)) || Math.abs(c.x - c.px) > 20) return null;
      const p = at(v.T.R, c.px), lat = c.lat + (c.pp || 0); return [p.x - p.tz * lat, p.z + p.tx * lat, Math.atan2(p.tx * c.dir, p.tz * c.dir)]; };
    const back = v => { const c = v.c; c.v = 0;
      if (v.t) { const t = v.t; t.u = t.pu; const [x, z] = bez(t.P, t.u), [x2, z2] = bez(t.P, Math.min(1, t.u + 0.02)), [x1, z1] = bez(t.P, Math.max(0, t.u - 0.02)); c.m.position.set(x, 0, z); c.m.rotation.y = Math.atan2(x2 - x1, z2 - z1); }
      else { c.x = c.px; c.pass = c.pp || 0; if ((c.passTo ?? null) !== null) c.passTo = c.pass; place(v.T, c); }
      c.m.updateMatrixWorld(true); if (c.rider) poseRider(c);                // the rider's hands and feet follow the step back this frame
      stats.gaveWay = (stats.gaveWay || 0) + 1; };
    for (let round = 0; round < 3; round++) {
      let any = false;
      for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) {
        const a = all[i], b = all[j], A = box(a), B = box(b);
        if (Math.abs(A[0] - B[0]) > 9 || Math.abs(A[1] - B[1]) > 9) continue;
        const o = _ov(...A, ...B); if (!o) continue;
        const fa = Math.sin(A[2]) * (B[0] - A[0]) + Math.cos(A[2]) * (B[1] - A[1]), fb = Math.sin(B[2]) * (A[0] - B[0]) + Math.cos(B[2]) * (A[1] - B[1]);
        const order = (a.t && !b.t) ? [a, b] : (b.t && !a.t) ? [b, a] : fa >= fb ? [a, b] : [b, a];   // a turning car gives way to the lane; else the one behind
        for (const v of order) {                                                     // the first that can step back does; the other goes on
          const q = prev(v); if (!q) continue;
          const w = v === a ? B : A, P = box(v); if (_ov(q[0], q[1], q[2], P[3], P[4], ...w) >= o) continue;
          back(v); any = true; break;
        }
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
    let va = 0, vl = 0;
    if (T) { const p = at(T.R, c.x); va = dvx * p.tx + dvz * p.tz; vl = dvx * -p.tz + dvz * p.tx; }
    c.hit = { t: Math.max(c.hit?.t || 0, hold), va, vl }; c.v = 0;
    stats.knocks = (stats.knocks || 0) + 1;
    if (band !== 'brush') horn?.();
  };
  // plan 25 C6: a two-wheeler hit hard goes down. The rider is thrown with what they had (thrown.js), the bike leaves
  // the traffic and slides as a knock body (main.js downTwo -> knock.js); the rider lies, gets up, stands a while, and
  // goes back to the pool once he is away
  const thrown = [], _wp = new THREE.Vector3();
  function downRider(c, T, dvx, dvz, band) {
    const rd = c.rider, ry = c.m.rotation.y, fx = Math.sin(ry), fz = Math.cos(ry), cv = c.v || 0;
    c.m.updateWorldMatrix(true, true); rd.g.getWorldPosition(_wp);
    c.m.remove(rd.g); c.rider = null; c.m.userData.rider = null; group.add(rd.g);
    rd.root.position.set(0, 0, 0); rd.g.rotation.order = 'YXZ'; rd.g.rotation.set(0, ry, 0); rd.g.position.copy(_wp);
    const b = throwBody({ x: _wp.x, y: _wp.y + 0.5, z: _wp.z, vx: fx * cv * 0.8 + dvx, vz: fz * cv * 0.8 + dvz, vy: band === 'crash' ? 3 : 2, yaw: ry, band, len: 1.65 * (rd.S || 1), ...fallKit });
    thrown.push({ rd, b, after: 0 });
    const i = T ? T.cars.indexOf(c) : -1; if (i >= 0) T.cars.splice(i, 1);
    else { const k = turning.findIndex(t => t.c === c); if (k >= 0) turning.splice(k, 1); }
    drop(c); c.down = true;
    downTwo(c.m, c.kind, dvx + fx * cv * 0.5, dvz + fz * cv * 0.5, band);
    stats.downs = (stats.downs || 0) + 1;
    if (band !== 'brush') horn?.();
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
  const walkers = () => [...live.values()].flatMap(T => T.people ? T.people.people.map(n => ({ g: n.p.g, state: n.state, kind: n.kind, held: n.held || 0, walk: T.walk?.length || 0, lp: n.Lp && [n.Lp.x, n.Lp.z], L: T.st.L, near: n.Lp && T.walk?.map(b => ({ ...b, d: Math.max(Math.abs(n.Lp.x - b.x) - b.hx, Math.abs(n.Lp.z - b.z) - b.hz) })).sort((a, b) => a.d - b.d)[0] })) : []);
  // D0 (plan 26): every model built behind the loading card, a few per frame, so no car is built while he plays (each is
  // a 15-90 ms job, a hitch on its own). Returns the share done
  const todo = [...new Set([...TWO, ...FOUR])].flatMap(kind => Array.from({ length: VARS }, (_, v) => kind + ':' + v)), ALL = todo.length;
  const prewarm = (ms = 30) => { const end = performance.now() + ms;
    while (todo.length && performance.now() < end) { const key = todo.shift(), [kind, v] = key.split(':'); if (proto.has(key)) continue;
      const s0 = childSeed(world, 'proto' + kind) >>> 0, seed = s0 - (s0 % VARS) + +v, made = makeCar(seed, kind);
      made.two = TWO.includes(kind); made.kind = kind; made.key = key; proto.set(key, made); }
    return 1 - todo.length / ALL; };
  return { prewarm, protos: () => [...proto.values()].map(p => p.m), update, stats, cars, bodies, knock, walkers, people, shove, nudge, touches, group, thrown };
}
