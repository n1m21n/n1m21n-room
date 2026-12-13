import { dm } from '../pow.js';
// The open world from one seed: an endless grid of chunks. Each city chunk is one seeded street (60 m, along x) with
// its two building rows, plus the cross road (along z) on its east side; the beach band runs along the south edge and
// the jungle grows west of the city. Chunks build in two levels of detail: 'full' (the street kit, live vehicles,
// people) near him, 'far' (boxes with window grids, one bake) further out. Pure layout lives here; builders below.
//
//   world x = i * PX + local x, world z = j * PZ + local z;  street centre line at local z = 0
import * as THREE from 'three';
import { rng, childSeed } from '../world/seed.js';
import { box, at, tiledBox, bake, bakeSteps, canvasTex, tmat } from '../world/parts.js';
import { finish } from '../world/finishes.js';
import { planStreet, buildStreet, buildStreetSteps, runSteps, planLane } from '../world/kits/street.js';
import { planBuilding, planBuildingShape } from '../world/kits/buildings.js';
import { planShop } from '../world/kits/shops.js';
import { planVehicle } from '../world/kits/vehicles.js';
import { itemBox, lotBox, vehicleBox, hitsAny, parksCars, PARK, flatBox } from '../world/footprint.js';
import { mapPt, unmapZ, liftAt, riseAt, warpGroup } from '../world/kits/streetshape.js';

export const L = 60, CW = 14, PX = L + CW, PZ = 52, ZW = 3;         // street length, cross-road corridor, walk on it
export const BEACH_J = 3, JUNGLE_I = -4;
export const SEA_Y = -0.35, BEACH_Z0 = BEACH_J * PZ - PZ / 2;              // sea level; where the beach band starts (world z)
export const SHORE_Z = BEACH_Z0 + 14 + (0.15 - SEA_Y) / 0.032;         // the waterline (world z), where the sand meets the sea

// districts: the 1966 town core, the outskirts ring of lanes and empty plots the town grows into, then open country
export const CORE = { i: [-1, 0], j: [-1, 0] }, EDGE_R = 2;
// the old alley (src/city.js, the first street built, kept as it was) stands in this core chunk, its mouth on the cross
// road east of the chunk; the chunk's own seeded alley runs from the west end up to its end wall (local x < OLD_X1)
export const OLD_ALLEY = { i: -1, j: 0 }, OLD_X1 = 1.6;
export function districtOf(i, j) {
  const di = Math.max(CORE.i[0] - i, i - CORE.i[1], 0), dj = Math.max(CORE.j[0] - j, j - CORE.j[1], 0), d = Math.max(di, dj);
  return d === 0 ? 'core' : d <= EDGE_R ? 'edge' : 'country';
}
// ?town=spiral (towngen.js): the spiral town plan is the town; set once at boot, before any chunk is planned
export let TOWNW = null;
export const setTownWorld = T => { TOWNW = T; plans.clear(); };
export function zoneOf(i, j) {
  if (j > BEACH_J) return 'sea';
  if (j === BEACH_J) return 'beach';
  if (TOWNW) return TOWNW.zone(i, j);
  if (i <= JUNGLE_I) return 'jungle';
  return districtOf(i, j) === 'country' ? 'country' : 'city';
}

// what stands on each outskirts plot: set from the town (setPlots), read when a lane is planned. Empty = open land
const PLOTS = new Map();
export function setPlots(world, list) {
  PLOTS.clear(); for (const pl of list) if (pl.use) PLOTS.set(world + '|' + pl.key, pl);
  for (const k of [...plans.keys()]) if (plans.get(k).edge) plans.delete(k);
}
// the building a plot's use puts up (pure: the town sim and the world build the same one)
// the stalls the town's sellers put up on a street (together.js: one for every seller who came and found none free),
// set from the town, read when the street is planned. The street's own stalls count toward them
const STALLS = new Map();
export function setStalls(world, byChunk) {
  for (const k of [...STALLS.keys()]) if (k.startsWith(world + '|')) { STALLS.delete(k); plans.delete(k); }
  for (const [k, n] of Object.entries(byChunk)) { STALLS.set(world + '|' + k, n); plans.delete(world + '|' + k); }
}
// how many stalls the street could hold if every free stretch of kerb had one (the most the sellers can put up)
export function stallRoom(world, i, j) {
  const p = planChunk(world, i, j);
  return p.stOpts ? planStreet(p.seed, { ...p.stOpts, stalls: 999 }).items.filter(it => it.id === 'stall').length : 0;
}
const plotKind = (plot, use) => { const s = childSeed(plot.seed, use); return { s, kind: use === 'rental' ? 'walkup' : use === 'shop' ? 'house' : rng(s).chance(0.5) ? 'house' : 'bungalow', floors: use === 'rental' ? 3 : undefined }; };
// the building on a plot as the town's years need it: its kind, floors, home columns and shop, rooms not planned
// (plotBuilding gives the same columns with their rooms, when the street is built)
export function plotShape(plot, use) {
  const { s, kind, floors } = plotKind(plot, use), b = planBuildingShape(s, { kind, floors }), shops = [];
  if (use === 'shop') { const ci = b.cols.findIndex(c => c.type === 'unit'); shops.push({ ci, plan: planShop(childSeed(s, 'shop'), { kind: plot.shopKind }) }); }
  return { b, shops };
}
export function plotBuilding(plot, use) {
  const { s, kind, floors } = plotKind(plot, use);
  const b = planBuilding(s, { kind, floors });
  const shops = [];
  if (use === 'shop') { const ci = b.cols.findIndex(c => c.type === 'unit'); shops.push({ ci, x0: b.cols[ci].x0, x1: b.cols[ci].x1, plan: planShop(childSeed(s, 'shop'), { kind: plot.shopKind }) }); }
  return { b, shops };
}
export const chunkOf = (x, z) => [Math.round(x / PX), Math.round(z / PZ)];

const plans = new Map();
// districts: market streets near the old centre, main streets further out (a seeded wobble so it isn't a ring)
export function planChunk(world, i, j) {
  const key = i + ',' + j, ck = world + '|' + key;
  if (plans.has(ck)) return plans.get(ck);
  const zone = zoneOf(i, j), seed = childSeed(world, 'c' + key), r = rng(seed);
  const p = { key, i, j, zone, seed, x: i * PX, z: j * PZ, district: TOWNW ? zone : districtOf(i, j) };
  if (TOWNW) { if (zone === 'town') p.vehicles = TOWNW.parked(i, j); }   // the town plan holds what stands here (towngen.js); what is parked too
  else if (zone === 'city' && p.district === 'edge') {
    p.edge = true;
    p.st = planLane(seed, { length: L, key, built: k => PLOTS.get(world + '|' + k), building: plotBuilding });
    p.plots = p.st.plots;
    p.vehicles = parkVehicles(p, r.child('park')).filter((v, k) => k % 3 === 0);
  } else if (zone === 'city') {
    // alleys cluster round the old centre (the market quarter), market streets ring them, main roads further out
    const d = dm.hypot(i, j * 1.4) + r.range(-0.8, 0.8), old = i === OLD_ALLEY.i && j === OLD_ALLEY.j;
    const kind = old ? 'alley' : r.weighted(p.district === 'core' ? { alley: 5, market: 3.5, main: 1.5 } : d < 2.2 ? { alley: 3, market: 4.5, main: 2.5 } : { alley: 0.6, market: 1.7, main: 7.7 });
    p.stOpts = { kind, length: L, ...(old ? { x1: OLD_X1 } : {}) };
    p.st = planStreet(seed, { ...p.stOpts, stalls: STALLS.get(ck) || 0 });
    if (old) p.oldAlley = true;
    p.vehicles = parkVehicles(p, r.child('park'));
    // a road that leads nowhere: now and then the cross road east of the street is closed at the chunk's south edge
    // (a kerb, bollards, a planter), the way through-traffic gets cut in old neighbourhoods
    p.deadEnd = r.child('dead').chance(0.18) && zoneOf(i, j + 1) === 'city';
  }
  plans.set(ck, p);
  if (plans.size > 400) plans.delete(plans.keys().next().value);
  return p;
}

// parked along both kerbs: cars on the carriageway edge, two-wheelers on the walk by the kerb; nothing at the crossing,
// a lamp, a tree or a stall. Right-hand traffic: south-side vehicles face +x, north-side ones face -x
function parkVehicles(p, r) {
  const st = p.st, out = [], parked = []; let solid = null; st.parkedTwo = [];
  for (const sz of [-1, 1]) {
    for (let x = -L / 2 + r.range(2, 6); x < L / 2 - 3; x += r.range(3.2, 8)) {   // B3: kerbs packed with bikes and cars
      if (st.crossing != null && Math.abs(x - st.crossing) < 3.5) continue;
      const vs = childSeed(p.seed, `v${sz}${Math.round(x)}`), v = planVehicle(vs, r.chance(st.kind === 'market' ? 0.7 : 0.45) ? { kind: r.pick(['bicycle', 'scooter', 'scooter', 'motorbike']) } : {});
      const two = ['bicycle', 'scooter', 'motorbike'].includes(v.kind);
      if (two && st.items.some(it => Math.sign(it.z) === sz && Math.abs(it.x - x) < 1.6)) continue;
      if (!two && !parksCars(st, sz)) continue;                             // market lanes are too narrow to park a car; a main road parks one kerb
      if (st.kind === 'alley' && (!two || r.chance(0.55) || (st.x1 != null && x > st.x1 - 2))) continue;   // a alley: a scooter here and there
      const z = two ? sz * (st.road / 2 + 0.75) : sz * (st.road / 2 - PARK / 2);
      // plan 10 C1: it must fit between the buildings, the furniture and the vehicles already parked
      const ry0 = (sz > 0 ? 1 : -1) * Math.PI / 2 + (two ? sz * 0.5 : 0), vb = vehicleBox(v, x, z, ry0);
      if (hitsAny(vb, solid ||= [...st.lots.map(lotBox), ...st.items.map(itemBox)]) || hitsAny(vb, parked)) continue;
      parked.push(vb); if (two) (st.parkedTwo ||= []).push(flatBox(vb));   // on the walk: walkers keep out of it
      if (two && st.shape && riseAt(st.shape, x) > 0.04) continue;          // no room on the walk beside a retaining wall
      const m = st.shape ? mapPt(st.shape, x, z) : { x, z, y: 0, ry: 0 };
      out.push({ id: `${p.key}:${out.length}`, plan: v, x: p.x + m.x, z: p.z + m.z, ry: (sz > 0 ? 1 : -1) * Math.PI / 2 + (two ? sz * 0.5 : 0) + m.ry, y: two ? 0.15 : 0 });
    }
  }
  return out;
}

// ground height (y of the walkable surface) at a world point
export function groundAt(world, x, z) {
  const [i, j] = chunkOf(x, z), p = planChunk(world, i, j), lx = x - p.x, lz = z - p.z;
  if (p.zone === 'city') {
    const sh = p.st.shape;
    if (p.oldAlley && lx > OLD_X1 && lx < L / 2) return 0;                                 // the old alley's own floor
    if (sh && Math.abs(lx) < L / 2) {                                                    // the bent, sloped street
      const pz = unmapZ(sh, lx, lz);
      return (Math.abs(pz) < p.st.road / 2 ? 0 : 0.15) + liftAt(sh, lx, pz);
    }
    if (Math.abs(lz) < p.st.road / 2 && Math.abs(lx) < L / 2 + CW / 2) return 0;          // the street's carriageway
    const cx = Math.abs(lx) - (L / 2 + ZW);                                               // the cross roads
    if (cx > 0 && cx < CW - 2 * ZW) return 0;
    return 0.15;
  }
  if (p.zone === 'town') return TOWNW.ground(x, z);
  if (p.zone === 'jungle') return jungleHeight(x, z);
  if (p.zone === 'country') return countryHeight(x, z);
  if (p.zone === 'beach' || p.zone === 'sea') return beachHeight(z);
  return 0;
}
// open country: flat where it meets the outskirts, then long low swells; the tracks stay level
export function countryHeight(x, z) {
  if (TOWNW) { const h = dm.sin(x * 0.021 + 1.3) * 0.9 + dm.cos(z * 0.027 - x * 0.008) * 0.7 + 0.8; return 0.12 + Math.max(0, h) * TOWNW.fade(x, z) + TOWNW.hill(x, z); }   // plan 21 A3: the hills round the town
  const x0 = (CORE.i[0] - EDGE_R - 0.5) * PX, x1 = (CORE.i[1] + EDGE_R + 0.5) * PX, z0 = (CORE.j[0] - EDGE_R - 0.5) * PZ, z1 = (CORE.j[1] + EDGE_R + 0.5) * PZ;
  const out = Math.max(x0 - x, x - x1, z0 - z, z - z1, 0), rise = THREE.MathUtils.smoothstep(out, 4, 45);
  const h = dm.sin(x * 0.021 + 1.3) * 0.9 + dm.cos(z * 0.027 - x * 0.008) * 0.7 + 0.8;
  const track = dm.exp(-((z - Math.round(z / PZ) * PZ) ** 2) / 10);
  return 0.12 + Math.max(0, h) * rise * (1 - track * 0.9);
}
export function jungleHeight(x, z) {
  const edge = TOWNW ? TOWNW.fade(x, z) : THREE.MathUtils.smoothstep(-(x - (JUNGLE_I + 0.5) * PX), 0, 30);          // flat where it meets the city
  const h = dm.sin(x * 0.045) * 0.9 + dm.cos(z * 0.05 + x * 0.02) * 0.8 + dm.sin((x + z) * 0.11) * 0.25 + 0.6;
  const path = dm.exp(-((z - Math.round(z / PZ) * PZ) ** 2) / 8);                      // the dirt paths carry on the streets
  return 0.15 + Math.max(0, h) * edge * (1 - path * 0.85) + (TOWNW ? TOWNW.hill(x, z) : 0);
}
export function beachHeight(z) {
  const z0 = BEACH_J * PZ - PZ / 2;                                                       // where the beach band starts
  if (z < z0 + 14) return z < z0 + 4.5 ? 0.15 : z < z0 + 11.5 ? 0 : 0.15;               // walk | coast road | promenade
  return Math.max(-1.2, 0.15 - (z - (z0 + 14)) * 0.032);                                // sand sloping to the sea
}

// ------------------------------------------------------------------------------------------------ builders
// window-grid texture for far boxes, one per wall colour (white-ish walls, dark or lit windows)
const farTex = new Map();
export function farMat(col) {
  if (!farTex.has(col)) {
    const r = rng(childSeed(7, col));
    farTex.set(col, canvasTex(64, 64, (c, w, h) => {                  // one tile = 3 m x 3 m (a floor, a bay)
      c.fillStyle = col; c.fillRect(0, 0, w, h);
      c.fillStyle = 'rgba(20,16,38,0.16)'; c.fillRect(0, h - 6, w, 6);
      c.fillStyle = r.chance(0.2) ? '#F4D35E' : '#2A3566'; c.fillRect(18, 14, 28, 30);
      c.fillStyle = 'rgba(251,248,232,0.5)'; c.fillRect(18, 14, 28, 3);
    }));
  }
  return farTex.get(col);
}
const slab = (w, d, y, col, x, z, fin) => fin ? at(tiledBox(w, 0.1, d, fin.tex, fin.tile, { ink: false }), x, y - 0.05, z) : at(box(w, 0.1, d, col, { mat: 'concrete', ink: false }), x, y - 0.05, z);

// the cross road east of the street (local x = L/2 .. L/2 + CW), walks on both sides outside the street's own walks
function crossRoad(g, p, next) {
  const st = p.st, xr = L / 2 + CW / 2, rf = finish('concrete', st.look.road, '#3E3A4C', st.look.seed);
  g.add(at(tiledBox(CW - 2 * ZW, 0.1, PZ, rf.tex, rf.tile, { ink: false }), xr, -0.056, 0));
  for (let z = -PZ / 2 + 1.5; z < PZ / 2; z += 3) if (Math.abs(z) > st.road / 2 + 1) g.add(at(box(0.12, 0.012, 1.6, '#FBF8E8', { mat: 'paint', ink: false }), xr, 0.0, z));
  const wf = finish('tile', st.look.walk, '#FBF8E8', st.look.seed + 1);
  const zA = st.road / 2 + st.walk + 4, zB = next ? next.st.road / 2 + next.st.walk + 4 : zA;
  for (const [x, z0] of [[L / 2 + ZW / 2, zA], [L / 2 + CW - ZW / 2, zB]]) for (const sz of [-1, 1]) {
    const len = PZ / 2 - z0; if (len > 0.1) g.add(at(tiledBox(ZW, 0.15, len, wf.tex, wf.tile, { ink: 0.008 }), x, 0.075, sz * (z0 + len / 2)));
  }
  if (p.deadEnd) {                                                           // the cross road stops: kerb, bollards, a planter
    const z = PZ / 2 - 0.4, w = CW - 2 * ZW;
    g.add(at(box(w, 0.18, 0.5, st.look.kerb, { mat: 'stone', ink: 0.008 }), xr, 0.09, z));
    for (let x = -w / 2 + 0.6; x < w / 2 - 0.4; x += 1.4) g.add(at(box(0.18, 0.9, 0.18, x > 1 ? '#E8C547' : '#3A3646', { mat: 'paint', ink: 0.006 }), xr + x, 0.45, z - 0.6));
    g.add(at(box(1.6, 0.55, 0.8, '#9A958A', { mat: 'concrete', ink: 0.008 }), xr + 1.4, 0.45, z));
    g.add(at(box(1.4, 0.3, 0.6, '#3E7A3A', { mat: 'leaf', ink: 0.006 }), xr + 1.4, 0.85, z));
  }
  for (const sz of [-1, 1]) for (const k of [-1, 1]) {                        // zebra crossings over the cross road
    const z = sz * (st.road / 2 + 0.9);
    for (let x = L / 2 + ZW + 0.3; x < L / 2 + CW - ZW - 0.2; x += 0.9) g.add(at(box(0.45, 0.012, 1.4, '#FBF8E8', { mat: 'paint', ink: false }), x, 0.002, z + k * 0));
  }
}
// yards behind the rows (between the walks and the next street's yards)
function* yards(g, p) {
  const st = p.st, z0 = st.road / 2 + st.walk + 4, len = PZ / 2 - z0, yf = finish('concrete', '#B7C49A', '#D8D2C4', p.seed % 997 + 3);
  const yg = new THREE.Group();
  for (const sz of [-1, 1]) yg.add(at(tiledBox(L + 2 * ZW, 0.14, len, yf.tex, yf.tile, { mat: 'concrete', ink: false, seg: [Math.ceil((L + 2 * ZW) / 2), 1, Math.max(1, Math.ceil(len / 3))] }), 0, 0.07, sz * (z0 + len / 2)));
  const o = yield* bakeSteps(yg, { ground: true }); yg.traverse(m => m.geometry?.dispose());
  if (st.shape) warpGroup(st.shape, o, 'walk');                              // yards follow the street's bend and slope
  g.add(o);
}

export function buildCityFull(p, world, o) { return runSteps(buildCityFullSteps(p, world, o)); }
export function* buildCityFullSteps(p, world, { night = false } = {}) {
  const g = yield* buildStreetSteps(p.st, { skyline: false, ext: CW / 2, walkExt: ZW, night });
  yield 'cross';
  const extra = new THREE.Group();
  crossRoad(extra, p, planChunk(world, p.i + 1, p.j).zone === 'city' ? planChunk(world, p.i + 1, p.j) : null);
  yield 'yards';
  if (!p.edge) yield* yards(extra, p);
  yield 'extrabake';
  g.add(yield* bakeSteps(extra)); extra.traverse(o => o.geometry?.dispose());
  return g;
}

export function buildCityFar(p, world) {
  const st = p.st, g = new THREE.Group(), gr = new THREE.Group(), gw = new THREE.Group(), n = Math.ceil((L + CW) / 4);
  const xr = st.x1 ?? L / 2 + CW / 2, xw = st.x1 ?? L / 2 + ZW;                // the old alley's chunk: only up to its end wall
  gr.add(at(box(xr + L / 2 + CW / 2, 0.1, st.road, st.look.road, { mat: 'asphalt', ink: false, seg: [n, 1, 1] }), (xr - L / 2 - CW / 2) / 2, -0.05, 0));
  for (const sz of [-1, 1]) gw.add(at(box(xw + L / 2 + ZW, 0.15, PZ / 2 - st.road / 2, p.edge ? '#5E9E4E' : st.look.walk, { mat: 'paving', ink: false, seg: [n, 1, 4] }), (xw - L / 2 - ZW) / 2, 0.075, sz * (st.road / 2 + (PZ / 2 - st.road / 2) / 2)));   // outskirts: grass, not paving
  for (const [G, layer] of [[gr, 'road'], [gw, 'walk']]) { const o = bake(G); G.traverse(m => m.geometry?.dispose()); if (st.shape) warpGroup(st.shape, o, layer); g.add(o); }
  g.add(at(box(CW - 2 * ZW, 0.1, PZ, st.look.road, { mat: 'asphalt', ink: false }), L / 2 + CW / 2, -0.056, 0));
  for (const lot of st.lots) {
    const b = lot.b, h = b.floors * b.FH;
    const y0 = 0.15 + (lot.y || 0);
    g.add(at(tiledBox(lot.w, h, lot.d, farMat(b.facade.a), 3, { mat: 'plaster', unlit: false, ink: 0.03 }), lot.x, y0 + h / 2, lot.z));
    if (b.height > h + 0.5) g.add(at(box(lot.w * 0.98, (b.height - h) * 0.6, lot.d * 0.9, b.facade.roof, { mat: 'concrete', ink: 0.03 }), lot.x, y0 + h + (b.height - h) * 0.3, lot.z));
  }
  const out = bake(g); g.traverse(o => o.geometry?.dispose());
  return out;
}

// solids of a city chunk in world coords: building footprints and street furniture (from the plan, no build needed)
export function citySolids(p) {
  const st = p.st, out = [];
  for (const lot of st.lots) out.push([p.x + lot.x - lot.w / 2, p.z + lot.z - lot.d / 2, p.x + lot.x + lot.w / 2, p.z + lot.z + lot.d / 2, lot]);
  const sh = st.shape;
  for (const it of st.items) {
    const { hx: rad, hz: rz } = itemBox(it), m = sh ? mapPt(sh, it.x, it.z) : it;
    out.push([p.x + m.x - rad, p.z + m.z - rz, p.x + m.x + rad, p.z + m.z + rz]);
  }
  if (sh?.rise) for (let x = -L / 2; x < L / 2; x += 1) {                     // the retaining walls of a raised carriageway
    if (Math.max(riseAt(sh, x), riseAt(sh, x + 1)) <= 0.04) continue;
    for (const sz of [-1, 1]) { const a = mapPt(sh, x + 0.5, sz * (st.road / 2 + 0.12)); out.push([p.x + a.x - 0.52, p.z + a.z - 0.16, p.x + a.x + 0.52, p.z + a.z + 0.16]); }
  }
  if (p.deadEnd) out.push([p.x + L / 2 + ZW, p.z + PZ / 2 - 1.1, p.x + L / 2 + CW - ZW, p.z + PZ / 2]);
  return out;
}
