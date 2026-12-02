// Spatial awareness model for the n1m21n world: knows every room/zone, every world object's coordinates,
// occupancy/clutter/openness/wallDistance/security/novelty from the occupancy grid, and emotion-driven
// free-roam target selection across the whole world (main room, annex foyer/bath/kitchen, gallery, nature room).
import { makeGrid } from './grid.js';
import { clamp } from './rng.js';

export const WORLD_BOUNDS = { minX: -6, maxX: 46, minZ: -21, maxZ: 9 };

// Semantic zones matching room.js, annex.js, gallery.js, nature.js
export const WORLD_ZONES = [
  { id: 'room',    idx: 0, box: [-4.0, -3.0, 4.0, 3.0],     cozy: 0.75, open: 0.55 },
  { id: 'foyer',   idx: 1, box: [4.05, 0.5, 9.05, 2.7],    cozy: 0.45, open: 0.50 },
  { id: 'bath',    idx: 2, box: [4.25, -2.3, 7.55, 0.3],   cozy: 0.85, open: 0.25 },
  { id: 'kitchen', idx: 3, box: [4.25, 2.9, 8.55, 6.9],    cozy: 0.65, open: 0.55 },
  { id: 'gallery', idx: 4, box: [9.05, -20.0, 45.0, 8.0],    cozy: 0.25, open: 0.92 },
  { id: 'nature',  idx: 5, box: [-1e6, -1e6, -8.5, 1e6],     cozy: 0.55, open: 1.00 },
  { id: 'city',    idx: 6, box: [0.0, 24.0, 36.0, 56.0],     cozy: 0.30, open: 0.85 },
];

// Canonical world-object coordinates (exact match to furniture.js, annex.js, props.js, main.js)
export const WORLD_OBJECTS = {
  sleep:         { x: -3.28, z: -0.99, zone: 'room' },
  work:          { x: -0.65, z:  2.13, zone: 'room' },
  work_through:  { x: -0.65, z:  2.13, zone: 'room' },
  night_work:    { x: -0.65, z:  2.13, zone: 'room' },
  write_letter:  { x: -0.65, z:  2.13, zone: 'room' },
  keys:          { x:  2.20, z: -2.10, zone: 'room' },
  guitar:        { x:  1.10, z: -2.10, zone: 'room' },
  records:       { x:  1.30, z: -2.05, zone: 'room' },
  window:        { x: -2.80, z: -2.30, zone: 'room' },
  read:          { x: -1.80, z:  1.60, zone: 'room' },
  tv:            { x:  1.80, z:  1.60, zone: 'room' },
  dress:         { x: -3.10, z:  1.10, zone: 'room' },
  snake:         { x: -2.05, z: -0.30, zone: 'room' },
  phone_call:    { x: -0.15, z:  2.15, zone: 'room' },
  answer_phone:  { x: -0.15, z:  2.15, zone: 'room' },
  water_plant:   { x: -2.79, z:  1.88, zone: 'room' },
  art_sketch:    { x:  0.30, z:  0.00, zone: 'room' },
  art_refine:    { x:  0.30, z:  0.00, zone: 'room' },
  art_render:    { x:  0.30, z:  0.00, zone: 'room' },
  art_review:    { x:  0.30, z:  0.00, zone: 'room' },
  greet_visitor: { x:  3.25, z:  1.60, zone: 'room' },
  wash:          { x:  5.75, z: -1.58, zone: 'bath' },
  brush:         { x:  5.75, z: -1.58, zone: 'bath' },
  loo:           { x:  5.23, z: -0.70, zone: 'bath' },
  shower:        { x:  6.90, z: -1.72, zone: 'bath' },
  night_shower:  { x:  6.90, z: -1.72, zone: 'bath' },
  tea:           { x:  6.05, z:  5.95, zone: 'kitchen' },
  cook:          { x:  6.05, z:  5.95, zone: 'kitchen' },
  fridge:        { x:  5.10, z:  3.65, zone: 'kitchen' },
  eat:           { x:  6.02, z:  4.65, zone: 'kitchen' },
  bench:         { x: 14.00, z:  1.60, zone: 'gallery' },
  nap_bench:     { x: 14.00, z:  1.60, zone: 'gallery' },
  gallery_view:  { x: 18.00, z: -2.00, zone: 'gallery' },
  nature_escape: { x: -12.80, z: -1.00, zone: 'nature' },
  city_visit:    { x:  18.00, z: 36.50, zone: 'city' },
};

// Free-roam anchor points across all walkable zones (used as fallback when grid has no solids yet)
const ROAM_ZONES = [
  { x:  0.30, z:  1.20, zone: 'room' },
  { x: -1.60, z: -1.20, zone: 'room' },
  { x:  1.60, z: -0.60, zone: 'room' },
  { x: -2.40, z:  0.40, zone: 'room' },
  { x:  2.90, z:  0.20, zone: 'room' },
  { x:  6.00, z:  1.60, zone: 'foyer' },
  { x:  6.40, z:  4.80, zone: 'kitchen' },
  { x:  5.80, z: -1.00, zone: 'bath' },
  { x: 12.00, z:  1.60, zone: 'gallery' },
  { x: 16.50, z: -1.50, zone: 'gallery' },
  { x: 22.00, z: -4.00, zone: 'gallery' },
  { x: 28.00, z: -8.00, zone: 'gallery' },
];

export function zoneAt(x, z) {
  for (const zn of WORLD_ZONES) {
    const [x0, z0, x1, z1] = zn.box;
    if (x >= x0 && x <= x1 && z >= z0 && z <= z1) return zn;
  }
  return WORLD_ZONES[0];
}

export function makeSpatial({ rng, bounds = WORLD_BOUNDS, solids = null, withGrid = true } = {}) {
  const grid = withGrid ? makeGrid({ bounds, cell: 0.5, rng }) : null;
  if (grid && solids) for (const b of solids) grid.blockRect(b[0], b[1], b[2], b[3]);

  const objects = {};
  for (const [k, v] of Object.entries(WORLD_OBJECTS)) objects[k] = { ...v };

  let pos = { x: 0.3, z: 1.2 };
  let lastZone = 'room';
  let totalDist = 0;
  let newCellsCount = 0;

  function registerObject(name, x, z) {
    if (!Number.isFinite(x) || !Number.isFinite(z)) return;
    objects[name] = { x, z, zone: zoneAt(x, z).id };
  }

  function objectPos(act) {
    return objects[act] || null;
  }

  // Record a walk from current pos to (tx, tz), marking visited cells and returning { dist, noveltyGain, newZone }
  function moveTo(tx, tz, dt = 1) {
    const dist = Math.hypot(tx - pos.x, tz - pos.z);
    let noveltyGain = 0;
    if (grid) {
      const steps = Math.max(1, Math.min(24, Math.ceil(dist / 0.5)));
      for (let s = 1; s <= steps; s++) {
        const f = s / steps;
        const px = pos.x + (tx - pos.x) * f;
        const pz = pos.z + (tz - pos.z) * f;
        if (grid.novelty(px, pz) > 0.5) {
          noveltyGain += 0.25;
          newCellsCount++;
        }
        grid.visit(px, pz, dt / steps);
      }
      noveltyGain = clamp(noveltyGain, 0, 1.5);
    }
    const prevZone = lastZone;
    pos = { x: tx, z: tz };
    lastZone = zoneAt(tx, tz).id;
    if (lastZone !== prevZone) noveltyGain = clamp(noveltyGain + 0.35, 0, 1.5);
    totalDist += dist;
    return { dist, noveltyGain, newZone: lastZone !== prevZone, zone: lastZone };
  }

  // Live 3D frame sync: updates pos and marks grid visits smoothly
  function syncLive(x, z, dt = 0.016) {
    let noveltyGain = 0;
    if (grid) {
      if (grid.novelty(x, z) > 0.5) {
        noveltyGain = 0.5;
        newCellsCount++;
      }
      grid.visit(x, z, dt);
    }
    pos = { x, z };
    lastZone = zoneAt(x, z).id;
    return { noveltyGain, zone: lastZone };
  }

  // Pick an autonomous free-roam target anywhere reachable in the world, guided by emotion/curiosity/stress
  function pickRoamTarget(from = pos, state = {}, nav = null) {
    const stress = state.stress ?? 0.2;
    const valence = state.valence ?? 0.6;
    const energy = state.energy ?? 0.7;
    const preferCozy = stress > 0.48 || valence < 0.35;
    const preferExplore = !preferCozy && energy > 0.42;

    // Inside the Endless Nature World (x < -8.5): wander infinitely in any westward/north/south direction!
    if (from.x < -8.5) {
      const ang = (rng ? rng.next() : Math.random()) * Math.PI * 2;
      const dist = 5 + (rng ? rng.next() : Math.random()) * 14;
      const tx = Math.min(-10.5, from.x + Math.cos(ang) * dist);
      const tz = from.z + Math.sin(ang) * dist;
      return { x: +tx.toFixed(2), z: +tz.toFixed(2), zone: 'nature' };
    }
    // Inside the Procedural City World (0..36, 24..56): stroll between Cafe, Record Shop, Art Shop, and Plaza
    if (from.x >= 0 && from.x <= 36 && from.z >= 24 && from.z <= 56) {
      const spots = [
        { x: 10.5, z: 35.5 }, { x: 18.0, z: 35.5 }, { x: 25.5, z: 35.5 },
        { x: 14.0, z: 38.5 }, { x: 22.0, z: 38.5 }, { x: 18.0, z: 45.5 },
      ];
      const pick = rng ? rng.pick(spots) : spots[Math.floor(Math.random() * spots.length)];
      return { x: pick.x, z: pick.z, zone: 'city' };
    }

    // Try grid-sampled reachable cells first (gives true free-roam anywhere on the walkable floor)
    if (grid) {
      const candidates = [];
      for (let t = 0; t < 16; t++) {
        const c = grid.roamTarget(from, { tries: 18, minDist: preferCozy ? 1.0 : 1.8, preferNew: preferExplore });
        if (!c) continue;
        if (nav && (!nav.free(c.x, c.z) || !nav.path(from.x, from.z, c.x, c.z))) continue;
        const zn = zoneAt(c.x, c.z);
        const nov = grid.novelty(c.x, c.z);
        const sec = grid.security(c.x, c.z);
        const op = grid.openness(c.x, c.z, 1.5);
        const dist = Math.hypot(c.x - from.x, c.z - from.z);
        let score = 0;
        if (preferCozy) score = sec * 1.4 + zn.cozy * 0.8 - dist * 0.04;
        else score = nov * 1.6 + op * 0.7 + zn.open * 0.5 - dist * 0.015;
        candidates.push({ x: c.x, z: c.z, score, zone: zn.id });
      }
      if (candidates.length) {
        candidates.sort((a, b) => b.score - a.score);
        const top = candidates.slice(0, Math.min(3, candidates.length));
        const pick = rng ? rng.pick(top) : top[Math.floor(Math.random() * top.length)];
        return { x: pick.x, z: pick.z, zone: pick.zone };
      }
    }

    // Fallback over semantic roam anchors across all zones
    const scored = ROAM_ZONES.map(p => {
      const d = Math.hypot(p.x - from.x, p.z - from.z);
      const zn = zoneAt(p.x, p.z);
      const s = (preferCozy ? zn.cozy : zn.open) + (d > 1.2 ? 0.5 : -0.5) + (rng ? rng.next() * 0.4 : Math.random() * 0.4);
      return { ...p, s };
    }).sort((a, b) => b.s - a.s);
    return { x: scored[0].x, z: scored[0].z, zone: scored[0].zone };
  }

  // Sample spatial awareness features at current position
  function sense(atPos = pos) {
    const zn = zoneAt(atPos.x, atPos.z);
    const openness = grid ? grid.openness(atPos.x, atPos.z, 1.5) : zn.open;
    const clutter = grid ? grid.clutter(atPos.x, atPos.z, 1.5) : (1 - zn.open) * 0.6;
    const wallDistance = grid ? grid.wallDistance(atPos.x, atPos.z, 3.0) : (zn.cozy > 0.6 ? 1.1 : 2.4);
    const security = grid ? grid.security(atPos.x, atPos.z) : zn.cozy;
    const visitedFraction = grid ? grid.visitedFraction() : clamp(newCellsCount / 200, 0, 1);
    const localNovelty = grid ? grid.novelty(atPos.x, atPos.z) : 0;

    let nearestDist = 99;
    for (const o of Object.values(objects)) {
      const d = Math.hypot(o.x - atPos.x, o.z - atPos.z);
      if (d < nearestDist) nearestDist = d;
    }

    return {
      x: +atPos.x.toFixed(2),
      z: +atPos.z.toFixed(2),
      zone: zn.id,
      zoneIdx: zn.idx,
      openness: +clamp(openness, 0, 1).toFixed(3),
      clutter: +clamp(clutter, 0, 1).toFixed(3),
      wallDistance: +clamp(wallDistance, 0, 3).toFixed(3),
      security: +clamp(security, 0, 1).toFixed(3),
      visitedFraction: +clamp(visitedFraction, 0, 1).toFixed(3),
      localNovelty,
      nearestObjectDist: +Math.min(10, nearestDist).toFixed(2),
    };
  }

  function distanceToAct(act) {
    const o = objects[act];
    if (!o) return 0;
    return Math.hypot(o.x - pos.x, o.z - pos.z);
  }

  return {
    grid,
    objects,
    get pos() { return { ...pos }; },
    get zone() { return lastZone; },
    get totalDist() { return +totalDist.toFixed(1); },
    registerObject,
    objectPos,
    distanceToAct,
    moveTo,
    syncLive,
    pickRoamTarget,
    sense,
    snapshot: () => ({ pos: { ...pos }, lastZone, totalDist, newCellsCount, grid: grid?.snapshot() }),
    restore(s) {
      if (!s) return;
      if (s.pos) pos = { x: s.pos.x ?? 0.3, z: s.pos.z ?? 1.2 };
      lastZone = s.lastZone || zoneAt(pos.x, pos.z).id;
      totalDist = s.totalDist || 0;
      newCellsCount = s.newCellsCount || 0;
      if (s.grid) grid?.restore(s.grid);
    },
  };
}
