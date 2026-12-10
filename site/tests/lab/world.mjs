// The lab's headless world (plan 27, instant speed): the same game modules as world.html, built in node with no browser,
// no GPU and no draw. The town plan, the roads and the traffic are real; meshes are made but never drawn.
// Made once per process and shared by every case. ~0.5 s.
import * as THREE from 'three';
import { toSeed, childSeed } from '../../src/world/seed.js';
import * as C from '../../src/open/citygen.js';
import { makeTownWorld } from '../../src/open/towngen.js';
import { makeTownLife } from '../../src/open/townlife.js';
import { bake } from '../../src/world/parts.js';
import { buildVehicle, planVehicle } from '../../src/world/kits/vehicles.js';
import { makeTown } from '../../src/social/town.js';
import { dayOf } from '../../src/social/day.js';
import { ridesUnderway, fleetOf } from '../../src/social/travel.js';

export const SPAWN = [26, -924];
let W = null;

export function town(seed = 'n1m21n') {
  if (W && W.seed === seed) { C.setTownWorld(W.T); return W; }   // set again: a case may have left the street town on
  const world = toSeed(seed), TN = makeTown({ seed });   // the town's households, whose own vehicles drive the roads (made as main.js makes TOWN: before the town world is set)
  const T = makeTownWorld(world, { PX: C.PX, PZ: C.PZ, beachZ0: C.BEACH_Z0, farMat: C.farMat, lotState: () => ({ open: true, busy: 0.5 }), standingNow: () => fleetOf(TN) });
  C.setTownWorld(T);
  W = { seed, world, T, C, town: TN };
  return W;
}

// the same makeCar as main.js (its footprint is what the lanes and boxes use)
const makeCar = (seed, kind) => {
  const plan = planVehicle(seed, { kind }), live = buildVehicle(plan), crank = live.crank;
  if (crank) crank.removeFromParent();
  const m = bake(live.g); if (crank) { crank.name = 'crank'; m.add(crank); }
  const sz = new THREE.Box3().setFromObject(m).getSize(new THREE.Vector3());
  return { m, len: Math.max(sz.z, live.len || 0), wid: Math.max(sz.x, live.wid || 0), ride: live.ride, seat: live.seat, bars: live.bars, pegs: live.pegs, pedals: live.pedals, wheel: null, paint: plan.paint };
};

// traffic round a spot: a fresh townLife each call (cases must not share traffic state)
export function traffic(at = SPAWN, opts = {}) {
  const { world, T, town: TN } = town(opts.seed);
  // opts.draw: another roll of the traffic's own dice (who drives what, where they start, which way they turn) on the
  // same town; 0 is the game's draw
  const life = makeTownLife({ world: opts.draw ? childSeed(world, 'draw' + opts.draw) : world, town: T, scene: new THREE.Scene(), makeCar, crowdBase: () => null, groundAt: () => 0, bare: true, load: opts.load ?? null, rides: () => ridesUnderway(TN, opts.day ?? 2, opts.hour ?? 11, dayOf) });
  const hero = new THREE.Vector3(at[0], 0, at[1]);
  let f = 0; while (f < 1) f = life.prewarm(30);
  return { life, hero, step: (n, dt = 1 / 30) => { for (let i = 0; i < n; i++) life.update(dt, hero, {}); } };
}

// junction spots spread through the town, nearest the spawn first: [x, z]. Junctions are where traffic meets traffic.
export function roadSpots(n = 4, near = SPAWN, within = 900) {
  const { T } = town(), all = [];
  const at = (R, s) => { let acc = 0; for (let m = 1; m < R.pts.length; m++) { const [ax, az] = R.pts[m - 1], [bx, bz] = R.pts[m], L = Math.hypot(bx - ax, bz - az); if (acc + L >= s) { const t = (s - acc) / (L || 1); return [ax + (bx - ax) * t, az + (bz - az) * t]; } acc += L; } return R.pts.at(-1); };
  T.roads.forEach((R, k) => { for (const J of T.junctions(k)) if (k < J.other) { const p = at(R, J.s); const d = Math.hypot(p[0] - near[0], p[1] - near[1]); if (d < within) all.push([...p, d]); } });
  all.sort((a, b) => a[2] - b[2]);
  const out = [];
  for (const p of all) { if (out.every(q => Math.hypot(q[0] - p[0], q[1] - p[1]) > 120)) out.push([p[0], p[1]]); if (out.length >= n) break; }
  return out.length ? out : [SPAWN];
}

// true overlap of two turned boxes (no margin): metres of the least separating axis, 0 when apart
export function overlap(a, b) {
  const box = o => [o.x, o.z, o.ry, o.len / 2, o.wid / 2];
  const [ax, az, ar, al, aw] = box(a), [bx, bz, br, bl, bw] = box(b);
  let min = Infinity; const dx = bx - ax, dz = bz - az;
  for (const h of [ar, br]) for (const [ux, uz] of [[Math.sin(h), Math.cos(h)], [Math.cos(h), -Math.sin(h)]]) {
    const ea = al * Math.abs(ux * Math.sin(ar) + uz * Math.cos(ar)) + aw * Math.abs(ux * Math.cos(ar) - uz * Math.sin(ar));
    const eb = bl * Math.abs(ux * Math.sin(br) + uz * Math.cos(br)) + bw * Math.abs(ux * Math.cos(br) - uz * Math.sin(br));
    const o = ea + eb - Math.abs(dx * ux + dz * uz); if (o <= 0) return 0; min = Math.min(min, o);
  }
  return min;
}
