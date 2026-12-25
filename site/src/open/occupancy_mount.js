// S5 in the open world: one call from main.js. mountOccupancy(world, o) makes the town's occupancy (world/occupancy.js),
// finds the live buildings in the scene (any group with userData.facility and rooms: the town hall kit so far), and
// when the hero is inside one (or near one with a house) runs it live: staff and visitors as bodies, the seated crowd
// as merged meshes (world/occupancy_view.js). Everywhere else the town is counts (occ.counts, tier 2).
// It ticks itself: world.onFrame is wrapped so main.js needs no tick line, and anyone else setting onFrame still runs.
//   ?occ=0 turns it off (frame-time A/B)
import * as THREE from 'three';
import { bodyFree } from './solids3d.js';
import { makeOccupancy, frameOf, stubStateAt as stubFallback, PART_R } from '../world/occupancy.js';
import { stateAt as hoursAt, simMinOf } from '../world/hours.js';

// S4's stateAt in S5's terms: S5 counts minutes from day 0 (t % 1440 is the time of day), S4 from 1966 with its own
// calendar; S4's event is { kind, name, t0, t1 } in hours, S5's house wants doors / start / end in minutes of the day
// (doors open 30 min before the start)
const DAYTIME = new Set(['school day', 'exam', 'market day', 'court session']);   // these run the rooms, they don't fill a house
export function s4StateAt(year) {
  return (f, t) => {
    const day = Math.floor(t / 1440), hour = (t - day * 1440) / 60;
    let s; try { s = hoursAt(f.type ? { ...f, name: f.type } : f, simMinOf(year(), ((day % 365) + 365) % 365, hour)); } catch { return null; }
    const e = s.event && !DAYTIME.has(s.event.kind) && { name: s.event.name || s.event.kind, kind: s.event.kind, doors: s.event.t0 * 60 - 30, start: s.event.t0 * 60, end: s.event.t1 * 60 };
    return { open: s.open, busy: s.busy > 0.75, event: e, lights: s.lights !== 'off' };
  };
}
import { makeHouseCrowd, makeWalkers } from '../world/occupancy_view.js';

// how far above and below a body's feet the floor under it is looked for (m): a step up and a stage's height down [S: a stride and a stage]
export const FLOOR = { up: 0.6, down: 1.6, post: 2.0 };   // post: a post is dealt at its room's floor level, which a stage or a ramp stands above
const OUTDOOR = new Set(['square', 'street', 'main_street', 'lane', 'fields']);

export function mountOccupancy(world, { plan, seed = 1, mindLOD = null, hero, clock, low = false, body = null, dz = 0, agentsIn = null, extra = [], staffOf = null, solids = null } = {}) {
  if (!plan || (typeof location !== 'undefined' && /[?&]occ=0/.test(location.search))) return null;
  const s4 = s4StateAt(() => clock().year || 1990);
  const occ = makeOccupancy({ plan, seed, mindLOD, agentsIn, extra, staffOf, stateAt: (f, t) => s4(f, t) || stubFallback(f, t) });   // agentsIn: the town's agents inside founded shops and clinics (agents/game.js)
  const simMin = () => { const c = clock(); return (((c.day || 0) % 365) + 365) % 365 * 1440 + c.hour * 60; };   // day of the year: the agents' days are by day of the year
  const S = { occ, buildings: [], b: null, hn: 0, live: null, crowd: null, walkers: null, scanT: 0, ms: 0, msMax: 0, frames: 0 };
  const v = new THREE.Vector3(), eye = new THREE.Vector3(), w4 = new THREE.Vector3();

  function scan() {                                 // groups carrying a facility and rooms; never descends into meshes
    const out = [], walk = o => { if (o.userData?.facility && o.userData.rooms) { out.push(o); return; } if (!o.isMesh) for (const c of o.children) walk(c); };
    walk(world.scene); S.buildings = out;
  }
  const insideOf = (b, p) => { v.copy(p); b.worldToLocal(v); return b.userData.rooms.some(r => !OUTDOOR.has(r.space) && v.x >= r.box[0] && v.x <= r.box[3] && v.z >= r.box[2] && v.z <= r.box[5] && v.y >= r.box[1] - 1.5 && v.y <= r.box[4] + 1); };
  const near = (b, p, d) => { b.getWorldPosition(v); return Math.hypot(v.x - p.x, v.z - p.z) < d; };

  function open(b) {
    b.getWorldPosition(v);
    const type = b.userData.facility, px = v.x, pz = v.z - dz;
    let f = null, bd = Infinity; for (const q of occ.facs) if (q.type === type) { const d = Math.hypot(q.x - px, q.z - pz); if (d < bd) { bd = d; f = q; } }
    if (!f) return;
    const frame = frameOf(b.userData, { uses: b.userData.occUses || [] });   // plan 21 B4: a kit A floor hands its use points over
    S.hn = b.userData.house?.length || 0;
    // a body fits where the game's own solids leave room (the hero's test, solids3d.js bodyFree), read in the world
    const w3 = new THREE.Vector3(); b.updateMatrixWorld(true);
    // the floor under a spot is the one the building really has (a stage stands above the room boxes' 0): a post on a stage is
    // not "inside" the stage's own slab (playtest: the town hall's post)
    const free = solids ? (x, y, z) => { const S3 = solids(); if (!S3) return true; w3.set(x, y, z); b.localToWorld(w3);
      if (bodyFree(S3, w3.x, w3.z, w3.y)) return true;
      const h = S3.down(w3.x, w3.z, w3.y + FLOOR.up, w3.y - FLOOR.down, 1); return !!h && h.y > w3.y + 1e-3 && bodyFree(S3, w3.x, w3.z, h.y); } : null;
    S.free = free; S.b = b; S.live = occ.live(f, frame, { cap: low ? 24 : 40, t0: simMin(), seed, warm: true, free });   // he walks in mid-day: the day already under way
    if (frame.house.length) { S.crowd = makeHouseCrowd(frame.house, { seed, ink: low ? 0 : 0.008 }); b.add(S.crowd.group); }
    S.walkers = makeWalkers({ body, seed, near: low ? 8 : 12 }); b.add(S.walkers.group);
  }
  function close() {
    if (!S.b) return;
    if (S.crowd) { S.b.remove(S.crowd.group); S.crowd.dispose(); }
    S.b.remove(S.walkers.group); S.walkers.dispose();
    S.b = S.live = S.crowd = S.walkers = null;
  }
  function tick(dt) {
    const t0 = performance.now();
    if ((S.scanT -= dt) <= 0) { S.scanT = 2; scan(); }
    const p = hero();
    const want = S.buildings.find(b => insideOf(b, p)) || S.buildings.find(b => b.userData.house?.length && near(b, p, 30)) || null;
    const keep = S.b && (insideOf(S.b, p) || (S.b.userData.house?.length && near(S.b, p, 40)));   // a little hysteresis
    if (S.b && !keep && want !== S.b) close();
    if (S.b && (S.b.userData.house?.length || 0) !== S.hn) close();   // S1 hands the seats over when it builds the inside (after we opened): open again with them
    if (!S.b && want) open(want);
    if (S.live) {
      const inHere = insideOf(S.b, p);
      v.set(p.x, p.y ?? 0, p.z); S.b.worldToLocal(v); S.live.step(dt, simMin(), inHere ? v : null);   // him too: the people inside step round him
      const me = inHere ? { x: v.x, z: v.z, wx: p.x, wz: p.z } : null;
      if (solids) { const S3 = solids(); if (S3) for (const a of S.live.agents) {   // feet on the floor the building really has (a stage, a ramped house, a landing: the room boxes only say 0)
        if (a.state !== 'post' && a.state !== 'walk' && a.state !== 'wait') continue;
        w4.set(a.x, a.y, a.z); S.b.localToWorld(w4); const h = S3.down(w4.x, w4.z, w4.y + (a.state === 'post' ? FLOOR.post : FLOOR.up), w4.y - FLOOR.down, 1);
        const gy = h ? h.y : world.groundAt?.(w4.x, w4.z);   // no solid under him: the open ground is the floor
        if (h || (gy < w4.y && gy > w4.y - FLOOR.down)) { w4.y = gy; S.b.worldToLocal(w4); a.y = w4.y; } } }
      S.crowd?.update(S.live.house.sat);
      world.camera.getWorldPosition(eye); S.b.worldToLocal(eye);
      S.walkers.update(S.live.agents, S.live.uses, eye, dt, me);
    }
    const ms = performance.now() - t0; S.ms = S.ms * 0.95 + ms * 0.05; S.msMax = Math.max(S.msMax, ms); S.frames++;
  }

  // S6's crowd murmur follows the people inside: walkers in, plus the seated house
  const people = () => S.live ? S.live.agents.filter(a => a.state !== 'out').length + (S.live.house?.filled || 0) : 0;
  if (typeof window !== 'undefined') { const hook = () => window.__roomsense?.setCrowdSource(people); hook(); setTimeout(hook, 0); }
  let other = world.onFrame || null;                // compose with whatever else sets onFrame
  const mine = dt => { tick(dt); other?.(dt); };
  Object.defineProperty(world, 'onFrame', { configurable: true, enumerable: true, get: () => mine, set: f => { other = f === mine ? other : f; } });
  world.occupancy = {
    occ, tick,
    get building() { return S.b?.userData.facility || null; }, get live() { return S.live; }, get crowd() { return S.crowd; }, get walkers() { return S.walkers; },
    get ms() { return +S.ms.toFixed(3); }, get msMax() { return +S.msMax.toFixed(2); }, resetMs() { S.msMax = 0; },
    counts(t = simMin()) { let staff = 0, visitors = 0, seated = 0; for (const f of occ.facs) { const c = occ.counts(f, t, f.type === 'town hall' ? 570 : 0); staff += c.staff; visitors += c.visitors; seated += c.seated; } return { staff, visitors, seated }; },
    rescan: scan,
    // plan 37 A3: the people in the building as bodies in the world (x, z, y, r), the ones within r m of (x, z)
    bodies(x, z, r) { if (!S.live || !S.b) return []; const out = []; S.b.updateMatrixWorld(true); for (const a of S.live.agents) { if (a.state === 'out') continue; v.set(a.x, a.y, a.z); S.b.localToWorld(v); if (Math.abs(v.x - x) < r && Math.abs(v.z - z) < r) out.push({ x: v.x, y: v.y, z: v.z, r: PART_R, ref: a }); } return out; },
    // how many of the drawn bodies stand where a body does not fit (inside a shelf, a counter, a wall): the clip count
    // collision: pairs of people inside closer than two bodies (occupancy PART_R each, less a slop), on one floor
    overlaps() { if (!S.live) return null; const a = S.live.agents.filter(a => a.state !== 'out'); let n = 0;
      for (let i = 0; i < a.length; i++) for (let j = i + 1; j < a.length; j++) if (Math.abs(a[i].y - a[j].y) < 1 && Math.hypot(a[i].x - a[j].x, a[i].z - a[j].z) < 2 * PART_R - 0.08) n++;
      let me = 0; { const p = hero(); if (insideOf(S.b, p)) { v.set(p.x, p.y ?? 0, p.z); S.b.worldToLocal(v); for (const q of a) if (Math.abs(q.y - v.y) < 1 && Math.hypot(q.x - v.x, q.z - v.z) < 2 * PART_R - 0.08) me++; } }   // and anyone in him
      return { n: n + me, of: a.length, me }; },
    clipped() { if (!S.live || !S.free) return null; let n = 0, of = 0; const who = []; for (const a of S.live.agents) if (a.state !== 'out') { of++; if (!S.free(a.x, a.y, a.z)) { n++; who.push({ role: a.role ?? a.kind, state: a.state, x: +a.x.toFixed(2), y: +a.y.toFixed(2), z: +a.z.toFixed(2) }); } } return { n, of, who }; },
  };
  return world.occupancy;
}
