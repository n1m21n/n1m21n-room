// The interiors runtime (S1, research/open-world/19 section 5). A building's inside is data until he comes within
// `near` (30 m) of one of its doors; then it is built in slices of at most `budget` ms a frame (a generator, stepped
// like parts.js bakeSteps), collision and all, and freed again past `far` (60 m). At most `max` (3) are live at once,
// the nearest kept. A big building streams one floor at a time: the floor he is on and the ones next to it when he is
// inside, the entry floor when he is not. Lit windows after dark are the caller's (the shell's glow, from the plan),
// so they show whether or not the inside is built.
//
//   addSite({ id, anchor, doors, box, floors, entry })   a kit's chunk job registers its building (see towngen.js)
//     anchor   an Object3D in the chunk (the building's frame); the inside is placed by its world matrix. When the
//              chunk leaves the scene the site goes and its inside is freed
//     doors    [[x, y, z], ...] in the building's frame: distance is measured on plan to the nearest one
//     box      [x0, y0, z0, x1, y1, z1] in the building's frame: inside it, the distance is 0
//     floors   [{ y0, y1, steps: () => generator returning an Object3D (baked: its boxes and sit spots go to the
//              collision) }]; entry: the floor index built first (default 0)
//   makeInteriors({ solids, scene, near, far, max, budget, show })  -> rt: rt.tick(heroPos, camPos), rt.stats
//   mountInteriors(world)   world.interiors = rt, ticked every frame once world.ready
import * as THREE from 'three';
import { STEP, BOX_N, release } from './parts.js';

export const SITES = new Set();
// [S: a shape] a site whose anchor is not in the scene this long after it was first looked at never will be (a stepped street build takes well under this)
const UNSHOWN_MS = 60000;
const GATE = { r: 0.95, h: 1.15, shut: 8 };       // the block across a doorway (m, half sizes), and how near (m) a door shuts while its floor is not ready
const RUSH = { near: 16, k: 4 };                  // within this many m of a door whose floor is missing, a slice may be this many times longer
export function addSite(site) { site.live = new Map(); site.seen = false; SITES.add(site); return site; }

const _v = new THREE.Vector3(), _v2 = new THREE.Vector3(), _inv = new THREE.Matrix4(), _bb = new THREE.Box3();
const rootOf = o => { while (o.parent) o = o.parent; return o; };

export function makeInteriors({ solids, scene, near = 30, far = 60, max = 3, budget = 4, show = 8, sites = SITES } = {}) {
  const stats = { slices: 0, maxSlice: 0, sliceMs: [], built: 0, freed: 0, live: 0, peakLive: 0, buildMs: [], attachMs: 0, aborted: 0, gates: 0 };
  let job = null, lastT = null;                         // { site, k, gen, t0, ms, out }; the last tick's time (fans)

  const key = (site, k) => 'int:' + site.id + ':' + k;
  // his distance to a site on plan (m) and the floor he is on (null: not inside the box)
  function where(site, p) {
    site.anchor.updateWorldMatrix(true, false);
    _v.copy(p).applyMatrix4(_inv.copy(site.anchor.matrixWorld).invert());
    const [x0, y0, z0, x1, y1, z1] = site.box;
    if (_v.x >= x0 && _v.x <= x1 && _v.z >= z0 && _v.z <= z1 && _v.y >= y0 - 1 && _v.y <= y1) {
      const f = site.floors.findIndex(f => _v.y >= f.y0 - 0.5 && _v.y < f.y1);
      return { d: 0, floor: f < 0 ? site.entry || 0 : f };
    }
    let d = Infinity; for (const [x, , z] of site.doors) d = Math.min(d, Math.hypot(_v.x - x, _v.z - z));
    return { d, floor: null };
  }
  function free(site, k) {
    const g = site.live.get(k); if (!g) return;
    site.live.delete(k); g.parent?.remove(g); for (let i = 0; i < (g.userData.nparts || 0); i++) solids?.remove(key(site, k) + ':' + i);
    release(g);
    stats.freed++;
  }
  function abort() {                                   // a job no longer wanted: stop it, take back what it had put in
    job.gen.return?.();
    if (job.attach) for (let i = 0; i < job.attach.i; i++) solids?.remove(key(job.site, job.k) + ':' + i);
    if (job.out) release(job.out);
    job = null; stats.aborted++;
  }
  // plan 37 A2: a door stays shut (a block in the doorway) while his floor is not built, and only while he is outside
  function gate(site, on) {
    if (!!site.gated === on) return;
    site.gated = on;
    for (let i = 0; i < site.doors.length; i++) {
      const k = 'int:gate:' + site.id + ':' + i;
      if (!on) { solids?.remove(k); continue; }
      const [x, y, z] = site.doors[i], o = new THREE.Object3D(); o.position.set(x, y + GATE.h, z); site.anchor.add(o);
      o.boxes = [0, 0, 0, GATE.r, 0, 0, 0, GATE.h, 0, 0, 0, GATE.r, 0]; o.updateMatrixWorld(true);
      solids?.add(k, o); site.anchor.remove(o);
    }
    stats.gates += on ? 1 : 0;
  }
  function freeSite(site) {
    gate(site, false);
    if (job?.site === site) abort();
    for (const k of [...site.live.keys()]) free(site, k);
  }
  // a built floor goes in over a few frames: its collision in parts of `PART` boxes (solids3d add walks every box),
  // then it is shown. The parts are stand-ins holding a slice of the baked group's boxes in its world frame
  const PART = 500;
  const DETAIL_NEAR = 1.5;
  function attachStart(site, k, g) {
    site.anchor.updateWorldMatrix(true, false);
    g.matrixAutoUpdate = false; g.matrix.copy(site.anchor.matrixWorld); g.updateMatrixWorld(true);
    const parts = [];
    g.traverse(o => {
      if (o.seats) { const p = new THREE.Object3D(); p.seats = o.seats; parts.push([p, o]); }
      const b = o.boxes; if (!b?.length) return;
      for (let i = 0; i < b.length; i += PART * BOX_N) { const p = new THREE.Object3D(); p.boxes = b.slice(i, i + PART * BOX_N); parts.push([p, o]); }
    });
    return { site, k, g, parts, i: 0 };
  }
  function attachStep(a) {
    const t = performance.now(), { site, k, g } = a;
    if (a.i < a.parts.length) {
      const [p, o] = a.parts[a.i]; p.matrixAutoUpdate = false; p.matrix.copy(o.matrixWorld);
      solids?.add(key(site, k) + ':' + a.i, p); a.i++;
    }
    stats.attachMs = Math.max(stats.attachMs, performance.now() - t);
    if (a.i < a.parts.length) return false;
    const [x0, y0, z0, x1, y1, z1] = site.box;                   // the site's box in the world (not the merged meshes': cheap)
    g.userData.bb = _bb.set(_v.set(x0, y0, z0), _v2.set(x1, y1, z1)).applyMatrix4(site.anchor.matrixWorld).expandByScalar(show).clone();
    g.userData.nparts = a.parts.length;
    // plan 20 T7: each room's detail (kits/detail.js: userData.detail its box in its frame) draws only while the camera is
    // in that room or within DETAIL_NEAR m of it: a building's detail costs the room he is in, not every room. T3: a desk's
    // props (userData.near) only within that many m of the desk. Holders: a room's group, its near props inside it, or (a
    // bake keeps them apart) the meshes; never an ink hull
    const dl = []; g.traverse(o => { const d = o.userData.detail; if (d && !o.parent?.isMesh && !(o.isMesh && o.parent?.userData.detail && !o.userData.near)) dl.push([o, new THREE.Box3(new THREE.Vector3(d[0], d[1], d[2]), new THREE.Vector3(d[3], d[4], d[5])).applyMatrix4(o.matrixWorld).expandByScalar(o.userData.near ?? DETAIL_NEAR)]); });
    g.userData.details = dl;
    const spins = []; g.traverse(o => { if (o.userData.spin) spins.push(o); }); g.userData.spins = spins;   // ceiling fans turning
    g.userData.still = true; scene.add(g); site.live.set(k, g); stats.built++;
    return true;
  }

  function tick(hero, cam) {
    const t0 = performance.now();
    // the sites still in the world, and how near he is to each
    const cand = [];
    for (const site of sites) {
      if (rootOf(site.anchor) !== scene) { if (site.seen || performance.now() - (site.outAt ??= performance.now()) > UNSHOWN_MS) { freeSite(site); sites.delete(site); } continue; }   // gone, or its street was dropped while still building (its anchor held the whole street)
      site.seen = true;
      const w = where(site, hero); site.d = w.d; site.floor = w.floor;
      if (w.d <= near || (site.live.size || job?.site === site) && w.d < far) cand.push(site);
      else freeSite(site);
    }
    cand.sort((a, b) => a.d - b.d);
    for (const site of cand.slice(max)) freeSite(site);
    const keep = cand.slice(0, max);
    // the floors each wants: his and the ones next to it when he is in, else the entry floor
    const want = new Map();
    for (const site of keep) {
      const f = site.floor, n = site.floors.length, w = new Set();
      if (f == null) w.add(site.entry || 0); else for (const k of [f, f - 1, f + 1]) if (k >= 0 && k < n) w.add(k);
      want.set(site, w);
      for (const k of [...site.live.keys()]) if (!w.has(k)) free(site, k);
    }
    if (job && !want.get(job.site)?.has(job.k)) abort();
    // one job at a time: a finished one is attached on its own frame; else the next wanted floor starts
    if (job?.attach) { stats.phase = 'attach'; if (attachStep(job.attach)) { stats.buildMs.push(Math.round(performance.now() - job.t0)); job = null; } }
    else if (job?.out) { stats.phase = 'place'; job.attach = attachStart(job.site, job.k, job.out); }
    else {
      if (!job) for (const site of keep) {
        const w = [...want.get(site)].sort((a, b) => (a === site.floor ? -1 : 0) - (b === site.floor ? -1 : 0));
        const k = w.find(k => !site.live.has(k));
        if (k != null) { job = { site, k, gen: site.floors[k].steps(), t0: performance.now(), out: null }; break; }
      }
      if (job) {
        const st = STEP.t, sm = STEP.ms;
        const rush = job.site.floor == null && job.site.d < RUSH.near && job.k === (job.site.entry || 0) ? 1 + (RUSH.k - 1) * (1 - job.site.d / RUSH.near) : 1;   // A2: nearer the door, bigger bites
        const slice = budget * 0.25 * rush;
        STEP.t = performance.now(); STEP.ms = slice; // a step yields after a quarter of the slice: one more unit of work must still fit
        try {
          let r; do { r = job.gen.next(); stats.phase = r.done ? 'done' : r.value; } while (!r.done && r.value !== 'slice' && performance.now() - t0 < slice);   // 'slice': the next step is big, start it in a fresh slice
          if (r.done) job.out = r.value;
        } finally { STEP.t = st; STEP.ms = sm; }
      }
    }
    for (const site of sites) gate(site, keep.includes(site) && site.floor == null && site.d < GATE.shut && !site.live.has(site.entry || 0));
    // a live inside draws while the camera is within `show` m of it (as open/main.js showInsides did)
    let live = 0; const dt = Math.min(0.1, (t0 - (lastT ?? t0)) / 1000); lastT = t0;
    for (const site of sites) for (const g of site.live.values()) {
      live++; g.visible = !cam || g.userData.bb.containsPoint(cam);
      if (g.visible) for (const [o, b] of g.userData.details) o.visible = !cam || b.containsPoint(cam);
      if (g.visible) for (const o of g.userData.spins || []) if (o.visible) o.rotation.y += o.userData.spin * dt;
    }
    stats.live = new Set([...sites].filter(s => s.live.size)).size; stats.peakLive = Math.max(stats.peakLive, stats.live);
    const ms = performance.now() - t0; stats.slices++; stats.maxSlice = Math.max(stats.maxSlice, ms);
    if (ms > budget && (stats.over ||= []).length < 100) stats.over.push([+ms.toFixed(2), stats.phase]);   // over budget: when, and in which step
    if (ms > 0.05) { stats.sliceMs.push(+ms.toFixed(2)); if (stats.sliceMs.length > 600) stats.sliceMs.shift(); }
    return live;
  }
  // the walk-in he stands in, as a flat world rectangle x0, z0, x1, z1 (null: he is out): the picture lights that room
  function here() {
    for (const s of sites) if (s.d === 0 && s.floor != null && s.live.size) {
      const [x0, , z0, x1, , z1] = s.box, c = [[x0, z0], [x1, z0], [x0, z1], [x1, z1]].map(([x, z]) => _v.set(x, 0, z).applyMatrix4(s.anchor.matrixWorld).clone());
      const xs = c.map(p => p.x), zs = c.map(p => p.z);
      return [Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs)];
    }
    return null;
  }
  return { tick, stats, sites, here, get job() { return job && { id: job.site.id, floor: job.k }; },
    live: () => [...sites].filter(s => s.live.size).map(s => ({ id: s.id, floors: [...s.live.keys()], d: +s.d.toFixed(1) })) };
}

// the open world's: ticks every frame with his feet and the camera once the world is up
export function mountInteriors(world) {
  const rt = makeInteriors({ solids: world.solids3d, scene: world.scene });
  world.interiors = rt;
  const loop = () => { if (world.ready && world.H?.pos) rt.tick(world.H.pos, world.camera.position); requestAnimationFrame(loop); };
  requestAnimationFrame(loop);
  return rt;
}
