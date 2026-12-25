// The spiral town (research/open-world/15-spiral-town-plan.md): one pure plan of the whole town from one seed. The town
// winds out from the 1966 core on its hill; each turn outward is a later era; the spiral road is the main street, with
// a local spiral street down the middle of each turn; eight radials cut across the turns; cross streets every ~80 m keep
// blocks short. A river comes from the jungle hills (north-west), bends past the core and runs to the creek and the sea
// (south); industry, the sewage plant and the dump sit downwind and downstream (east).
// Everything a town of 50,000 has (15 section 10) is placed as data: footprint facilities on the streets, small ones in
// lots, bus stops as points. No three.js: the world streams it, the map draws it, tests check it.
//
// Size is honest: lots hold flats by floor area and era (core rooms are small and crowded, colonies one family a
// floor), and the number of turns is what 50,000 people need at that form (about 600 m radius, ~110 ha).
//
//   plan coordinates in metres, centre of the core square at (0, 0), +x east, +z south (the sea)
import { edgeIndex } from './frontage.js';
import { rng, childSeed } from './seed.js';

const TAU = Math.PI * 2;
export const SPIRAL = { A0: 70, GAP: 120, TURNS: 6.2 };             // r = A0 + GAP / 2pi * t
const B = SPIRAL.GAP / TAU, TMAX = SPIRAL.TURNS * TAU;
export const spiralR = t => SPIRAL.A0 + B * t;
export const spiralAt = (t, o = 0) => { const r = spiralR(t) + o; return [Math.cos(t) * r, Math.sin(t) * r]; };
export const armHeading = t => { const r = spiralR(t); return Math.atan2(B * Math.sin(t) + r * Math.cos(t), B * Math.cos(t) - r * Math.sin(t)); };
export const R_OUT = spiralR(TMAX);
export const POP = 50000;                                            // townspeople (15 option B); villagers come in on top

// eras by band: the core inside the first turn, then the band outside each turn. flat: floor area per household (m2)
export const BANDS = [
  { id: 'core', year: 1966, label: 'core 1966, alleys', front: [4, 7], depth: [8, 10], set: 0, floors: [2, 4], cover: 0.92, flat: 40 },
  { id: 't1', year: 1975, label: 'turn 1, 1970s-80s', front: [5, 9], depth: [16, 20], set: 0, floors: [3, 5], cover: 0.85, flat: 55 },
  { id: 't2', year: 1988, label: 'turn 2, 1980s-90s', front: [7.5, 10], depth: [17, 20], set: 1.5, floors: [3, 4], cover: 0.62, flat: 80 },
  { id: 't3', year: 2000, label: 'turn 3, 1990s-2000s', front: [9, 12], depth: [18, 20], set: 3, floors: [3, 5], cover: 0.58, flat: 90 },
  { id: 't4', year: 2012, label: 'turn 4, 2000s-10s', front: [10, 15], depth: [18, 20], set: 3, floors: [3, 6], cover: 0.55, flat: 90, towers: 0.06 },
  { id: 't5', year: 2024, label: 'the growing end', front: [10, 16], depth: [18, 20], set: 3, floors: [3, 5], cover: 0.45, flat: 100, sites: 0.2 },
];
const NB = BANDS.length - 1;
const ROAD = { arm: [12, 18, 18, 24, 24], local: 9, radial: 18, cross: 8, alley: 3, lane: 7, highway: 24 };
const APPROACH = 16;                                                   // how far a public building's front is looked at for its road: a deep lot and a footway
export const LOCAL = SPIRAL.GAP / 2;                                  // the local street runs this far out from each arm

// the land (15 section 2), drawn for a 430 m town and scaled to this one
const K = R_OUT / 430, sc = L => L.map(([x, z]) => [x * K, z * K]);
export const LAND = {
  river: sc([[-820, -760], [-560, -500], [-360, -300], [-215, -110], [-200, 90], [-110, 250], [70, 330], [230, 420], [330, 520], [380, 600]]),
  riverW: 26,
  canal: sc([[-560, -500], [-330, -600], [0, -640], [340, -600], [640, -470], [780, -250]]),
  drain: sc([[-470, 260], [-300, 440], [-60, 490], [180, 500], [330, 540]]),
  rail: 485 * K, highway: 515 * K, beach: 560 * K, sea: 590 * K, xspan: [-900 * K, 900 * K],
  jungle: sc([[-900, -900], [-380, -900], [-560, -380], [-900, -200]]),
  wind: 'from the sea (south-west): dirty uses east',
};
export const RADIALS = Array.from({ length: 8 }, (_, k) => k * Math.PI / 4 + 0.2);
const CORE_RADIALS = [0, 3, 5];                                       // these three run in to the square as markets

// the facility catalogue (15 section 10). scope: lot = a use given to n existing lots; ward / band = one each; town =
// n placed in the allowed bands; out = outside the town at an anchor. area in m2 (0 = inside a lot).
// at: radial = by a radial crossing; square = round the core square; fringe = outside the last turn; anchor = [x, z]
export const FACILITIES = [
  // education
  ['childcare', 'education', 'lot', { per: 1000 }], ['nursery', 'education', 'lot', { per: 2500 }],
  ['primary school', 'education', 'ward', { area: 4000 }],
  ['secondary school', 'education', 'town', { n: 6, area: 9000, bands: [2, 3, 4] }],
  ['college', 'education', 'out', { area: 50000, at: [300 * K, -500 * K] }],
  ['ITI', 'education', 'out', { area: 20000, at: [560 * K, 40 * K] }],
  ['library', 'education', 'town', { n: 1, area: 1000, at: 'square' }], ['ward reading room', 'education', 'lot', { n: 3 }],
  ['coaching centre', 'education', 'lot', { per: 5000, main: true }],
  // health
  ['dispensary', 'health', 'band', { area: 1000, bands: [0, 1, 2, 3] }],
  ['health centre', 'health', 'town', { n: 1, area: 3000, bands: [1] }],
  ['nursing home', 'health', 'town', { n: 2, area: 2500, bands: [1, 2] }],
  ['hospital', 'health', 'town', { n: 1, area: 10000, bands: [2], at: 'radial' }],
  ['clinic', 'health', 'lot', { per: 2500, main: true }], ['chemist', 'health', 'lot', { per: 2500, main: true }],
  ['vet clinic', 'health', 'out', { area: 1000, at: [470 * K, 380 * K] }],
  // safety
  ['police outpost', 'safety', 'town', { n: 2, area: 1600, bands: [0, 1], at: 'radial' }],
  ['police station', 'safety', 'town', { n: 1, area: 15000, bands: [2], at: 'radial' }],
  ['fire station', 'safety', 'town', { n: 1, area: 10000, bands: [2], at: 'radial' }],
  ['court and sub-jail', 'safety', 'town', { n: 1, area: 5000, bands: [1] }],
  // civic and offices
  ['municipal council', 'civic', 'town', { n: 1, area: 4000, at: 'square' }],
  ['district office', 'civic', 'town', { n: 1, area: 3000, at: 'square' }],
  ['utility offices', 'civic', 'town', { n: 3, area: 1500, bands: [1] }],
  ['post office', 'civic', 'band', { area: 500, bands: [0, 1, 2] }],
  ['bank', 'civic', 'lot', { per: 5000, main: true }], ['co-op society', 'civic', 'lot', { n: 2 }],
  ['offices', 'civic', 'lot', { per: 1250, main: true }],
  ['office block', 'civic', 'town', { n: 1, area: 6000, bands: [3], at: 'radial' }],
  ['telephone exchange', 'civic', 'town', { n: 1, area: 2000, bands: [1] }],
  // water, sewage, power, waste
  ['water works', 'utility', 'out', { area: 10000, at: [-470 * K, -470 * K] }],
  ['hill water tank', 'utility', 'town', { n: 1, area: 400, at: 'square' }],
  ['ward water tank', 'utility', 'town', { n: 4, area: 400, bands: [2, 3] }],
  ['sewage pumping station', 'utility', 'town', { n: 2, area: 300, bands: [2, 3] }],
  ['sewage treatment plant', 'utility', 'out', { area: 20000, at: [430 * K, 470 * K] }],
  ['public toilet', 'utility', 'lot', { n: 15, main: true }],
  ['substation', 'utility', 'out', { area: 5000, at: [520 * K, -60 * K] }],
  ['petrol pump', 'utility', 'out', { n: 3, area: 1000, at: 'highway' }],
  ['waste collection point', 'utility', 'ward', { area: 150 }],
  ['dump and recycling yard', 'utility', 'out', { area: 30000, at: [660 * K, 300 * K] }],
  // markets and trade
  ['weekly market', 'market', 'town', { n: 1, area: 4000, at: 'square' }],
  ['covered market', 'market', 'town', { n: 1, area: 5000, bands: [1], at: 'radial' }],
  ['grocer', 'market', 'lot', { per: 1000 }],
  ['wholesale market and cold storage', 'market', 'out', { area: 20000, at: [560 * K, 380 * K] }],
  ['slaughterhouse', 'market', 'out', { area: 2000, at: [640 * K, 160 * K] }],
  ['fish landing', 'market', 'out', { area: 1500, at: [400 * K, 560 * K] }],
  ['hotel', 'market', 'lot', { n: 10, main: true }],
  ['industrial estate', 'market', 'out', { area: 100000, at: [700 * K, 60 * K] }],
  // play and sport
  ['tot lot', 'play', 'ward', { area: 500, perWard: 1000 }],
  ['ward park', 'play', 'ward', { area: 5000 }],
  ['playing field', 'play', 'town', { n: 3, area: 15000, bands: [2, 3, 4] }],
  ['stadium', 'play', 'out', { area: 70000, at: [-60 * K, -580 * K] }],
  ['pool, gym and indoor hall', 'play', 'town', { n: 2, area: 2500, bands: [2, 3] }],
  ['common', 'play', 'town', { n: 1, area: 12000, bands: [0] }],
  ['botanical garden', 'play', 'out', { area: 20000, at: [-330 * K, -150 * K] }],
  // culture and social
  ['hill shrine', 'culture', 'town', { n: 1, area: 900, at: 'square' }],
  ['place of worship', 'culture', 'lot', { per: 1800 }],
  ['game room', 'culture', 'lot', { n: 1, main: true }],   // held by the agents (AGENT_KINDS): a hall of tables, founded where evenings out have no room
  ['community hall', 'culture', 'band', { area: 2000, bands: [1, 2, 3, 4] }],
  ['cinema', 'culture', 'town', { n: 2, area: 2000, bands: [2, 3] }],
  ['town hall', 'culture', 'town', { n: 1, area: 2500, at: 'square', apron: 16 }],   // apron: an open forecourt (m) kept clear between its front and the square
  ['old age home', 'culture', 'town', { n: 1, area: 1500, bands: [2] }], ['orphanage', 'culture', 'town', { n: 1, area: 1500, bands: [3, 2] }],
  ['women\'s hostel', 'culture', 'town', { n: 1, area: 1500, bands: [3, 2] }],
  ['cremation ground', 'culture', 'out', { area: 10000, at: [300 * K, 455 * K] }], ['cemetery', 'culture', 'out', { area: 10000, at: [170 * K, 460 * K] }],
  ['laundry yard', 'culture', 'out', { area: 2000, at: [-300 * K, -230 * K] }],
  // transport
  ['bus stand', 'transport', 'town', { n: 1, area: 10000, bands: [2, 3], at: 'radial' }],
  ['interstate bus stand', 'transport', 'out', { area: 6000, at: 'highway' }],
  ['taxi stand', 'transport', 'lot', { n: 8, main: true }],
  ['parking', 'transport', 'town', { n: 4, area: 2500, bands: [1, 2, 3] }],
  ['railway station', 'transport', 'out', { area: 6000, at: [0 * K, 462 * K] }], ['goods yard', 'transport', 'out', { area: 15000, at: [470 * K, 455 * K] }],
  ['bus depot', 'transport', 'out', { area: 15000, at: [-470 * K, 380 * K] }],
  ['tram depot', 'transport', 'town', { n: 1, area: 8000, bands: [3], maybe: true }],
  ['jetty and boatyard', 'transport', 'out', { area: 3000, at: [340 * K, 575 * K] }],
].map(([name, group, scope, o]) => ({ name, group, scope, ...o }));

// plan 32: groups whose places only the agents found. The table above places none of them; a place of theirs stands
// only where the agents founded it in the run (open/agents/found.js), passed back in as opts.founded [{ use, lot }]
export const AGENT_GROUPS = new Set(['health']);
// single kinds handed over before the rest of their group: the places that sell food to households
export const AGENT_KINDS = new Set(['grocer', 'weekly market', 'covered market', 'ward park', 'public toilet', 'waste collection point', 'game room']);   // the last two: step 11, sanitation   // 'ward park': the agents found grounds on the game's seed (33 B, full-moon cue)
export const agentsHold = name => AGENT_KINDS.has(name) || AGENT_GROUPS.has(FACILITIES.find(f => f.name === name)?.group);
const TABLE = FACILITIES.filter(f => !agentsHold(f.name));

// ---------------------------------------------------------------------------------------------------- geometry helpers
const segD = (px, pz, ax, az, bx, bz) => { const dx = bx - ax, dz = bz - az, t = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / (dx * dx + dz * dz || 1))); return Math.hypot(px - ax - dx * t, pz - az - dz * t); };
export const lineD = (x, z, L) => { let m = Infinity; for (let i = 1; i < L.length; i++) m = Math.min(m, segD(x, z, L[i - 1][0], L[i - 1][1], L[i][0], L[i][1])); return m; };
// a polyline resampled every `step` metres: [{x, z, a (heading), s (distance along)}]
function walk(L, step) {
  const out = []; let s = 0, next = 0;
  for (let i = 1; i < L.length; i++) {
    const [ax, az] = L[i - 1], [bx, bz] = L[i], len = Math.hypot(bx - ax, bz - az), a = Math.atan2(bz - az, bx - ax);
    for (; next <= s + len; next += step) { const d = next - s; out.push({ x: ax + (bx - ax) * d / (len || 1), z: az + (bz - az) * d / (len || 1), a, s: next }); }
    s += len;
  }
  return out;
}
// a spiral street (offset o from the arm) from t0 to t1, a point every ~2 m
function spiralLine(t0, t1, o = 0, step = 2) { const P = []; for (let t = t0; t < t1; t += step / (spiralR(t) + o)) P.push([...spiralAt(t, o), t]); P.push([...spiralAt(t1, o), t1]); return P; }
// the spiral parameter of a point: u is the t of the arm just inside it (u < 0 in the core)
export function spiralU(x, z) {
  const r = Math.hypot(x, z); let phi = Math.atan2(z, x); if (phi < 0) phi += TAU;
  let u = -Infinity; for (let k = 0; k <= SPIRAL.TURNS + 1; k++) { const t = phi + k * TAU; if (t <= TMAX && spiralR(t) <= r) u = t; }
  return u;
}
export const bandOf = (x, z) => { const u = spiralU(x, z); return u < 0 ? 0 : Math.min(NB, 1 + Math.floor(u / TAU)); };
const angDist = (t, a) => Math.abs(((t - a) % TAU + TAU + Math.PI) % TAU - Math.PI);

// an occupancy grid at 2 m: 0 free, else an owner code
function grid(half, cell = 2) {
  const n = Math.ceil(half * 2 / cell), a = new Uint8Array(n * n);
  const idx = (x, z) => { const i = Math.floor((x + half) / cell), j = Math.floor((z + half) / cell); return i < 0 || j < 0 || i >= n || j >= n ? -1 : j * n + i; };
  // the cells of an oriented rectangle (centre, heading, frontage along the heading, depth across)
  const each = (cx, cz, a0, w, d, fn) => { const c = Math.cos(a0), s = Math.sin(a0);
    for (let u = -w / 2; u <= w / 2 + 1e-6; u += cell * 0.7) for (let v = -d / 2; v <= d / 2 + 1e-6; v += cell * 0.7) if (fn(idx(cx + c * u - s * v, cz + s * u + c * v)) === false) return false; return true; };
  return {
    // the interior only, so neighbours that touch don't collide on a shared cell
    free: (cx, cz, a0, w, d) => each(cx, cz, a0, Math.max(0.5, w - 2.4), Math.max(0.5, d - 2.4), k => k >= 0 && !a[k]),
    mark: (cx, cz, a0, w, d, code) => each(cx, cz, a0, w, d, k => { if (k >= 0) a[k] = code; }),
    at: (x, z) => { const k = idx(x, z); return k < 0 ? 255 : a[k]; },
    // open ground: nothing built there (streets and green may cross it); fill: mark only the empty cells
    open: (cx, cz, a0, w, d) => each(cx, cz, a0, w, d, k => k >= 0 && (!a[k] || a[k] === 1 || a[k] === 4)),
    fill: (cx, cz, a0, w, d, code) => each(cx, cz, a0, w, d, k => { if (k >= 0 && !a[k]) a[k] = code; }),
    line: (L, w, code, only) => { for (const p of walk(L, 1)) { const c = Math.cos(p.a), s = Math.sin(p.a); for (let v = -w / 2; v <= w / 2; v += 1) { const k = idx(p.x - s * v, p.z + c * v); if (k >= 0 && (!only || !a[k])) a[k] = code; } } },
  };
}
const OCC = { road: 1, water: 2, rail: 3, green: 4, facility: 5, lot: 6, sea: 7 };

// ---------------------------------------------------------------------------------------------------- the plan
export function makeTownPlan(seed, opts = {}) {
  const r = rng(childSeed(seed, 'townplan')), G = grid(Math.ceil(R_OUT * 1.75));
  const roads = [], lots = [], facilities = [], stops = [], wards = [], missing = [];
  const add = (R, only) => { roads.push(R); G.line(R.pts, R.w, OCC.road, only); return R; };
  // keep the parts of a line that run over free ground (streets stop at a school wall, alleys at the square)
  const freeRuns = (pts, fn) => { let seg = []; for (const q of pts) { if (!G.at(q[0], q[1])) seg.push(q); else { if (seg.length > 4) fn(seg); seg = []; } } if (seg.length > 4) fn(seg); };

  // water and the coast first: nothing builds on them
  G.line(LAND.river, LAND.riverW + 6, OCC.water); G.line(LAND.canal, 10, OCC.water); G.line(LAND.drain, 12, OCC.water);
  for (let z = LAND.beach; z < R_OUT * 1.75; z += 2) G.line([[LAND.xspan[0], z], [LAND.xspan[1], z]], 2, OCC.sea);
  G.line([[LAND.xspan[0], LAND.rail], [LAND.xspan[1], LAND.rail]], 10, OCC.rail);

  // the main roads: the spiral arm (wider each turn out), the radials, the coast highway
  for (let k = 0; k < Math.ceil(SPIRAL.TURNS); k++) add({ kind: 'spiral', w: ROAD.arm[Math.min(k, 4)], turn: k, pts: spiralLine(k * TAU, Math.min((k + 1) * TAU, TMAX)).map(p => [p[0], p[1]]) });
  const clipSea = ([x, z]) => z > LAND.highway - 12 ? [x * (LAND.highway - 12) / z, LAND.highway - 12] : [x, z];
  RADIALS.forEach((a, k) => { const r0 = CORE_RADIALS.includes(k) ? 18 : spiralR(a), r1 = R_OUT + 320;
    add({ kind: 'radial', k, w: ROAD.radial, a, r0, pts: [clipSea([Math.cos(a) * r0, Math.sin(a) * r0]), clipSea([Math.cos(a) * r1, Math.sin(a) * r1])] }); });
  add({ kind: 'highway', w: ROAD.highway, pts: [[LAND.xspan[0], LAND.highway], [LAND.xspan[1], LAND.highway]] });
  G.mark(0, 0, 0, 40, 40, OCC.green);                                   // the core square

  // wards: core 1-2 (west and east halves), then 14 along the spiral by equal arm length (the Paris escargot)
  const armLen = []; { let s = 0, last = spiralAt(0); for (let t = 0; t <= TMAX; t += 0.01) { const q = spiralAt(t); s += Math.hypot(q[0] - last[0], q[1] - last[1]); last = q; armLen.push([t, s]); } }
  const total = armLen[armLen.length - 1][1], NW = 14, cut = [0];
  for (let w = 1; w < NW; w++) cut.push(armLen.find(([, s]) => s >= total * w / NW)[0]);
  cut.push(TMAX + 1e-6);
  wards.push({ n: 1, u: [-Infinity, 0], half: 'west' }, { n: 2, u: [-Infinity, 0], half: 'east' });
  for (let w = 0; w < NW; w++) wards.push({ n: w + 3, u: [cut[w], cut[w + 1]] });
  const wardOf = (x, z) => { const u = spiralU(x, z); if (u < 0) return x < 0 ? 1 : 2; for (const W of wards) if (W.n > 2 && u >= W.u[0] && u < W.u[1]) return W.n; return wards.length; };
  const radDist = t => Math.min(...RADIALS.map(a => angDist(t, a))) * spiralR(t);

  // a footprint facility on a spiral street: try positions along [t0, t1], nearest a radial first if asked. A small one
  // takes one block deep (street to the next street); a big one runs back across the whole turn, the local street
  // stopping at its wall. A long compound follows the curve in 16 m pieces so it never cuts into the road.
  const place = (f, x, z, a, w, d, pieces) => { const o = { name: f.name, group: f.group, x, z, a, w, d, area: Math.round(w * d), ward: wardOf(x, z), band: bandOf(x, z), maybe: !!f.maybe }; if (pieces) o.pieces = pieces; facilities.push(o); return o; };
  // the main street (the arm) is kept for shops and for what needs to be seen and reached (by a radial); schools,
  // parks, worship and the rest face the quieter local street
  const onSpiral = (f, area, t0, t1, prefRadial, band) => {
    const cand = [], big = area >= 7000, openEnd = t1 > TMAX - TAU, onArm = band === 0 || openEnd || big || prefRadial || f.group === 'civic' || f.group === 'market';
    for (let t = Math.max(t0, 0.15); t < t1; t += 8 / spiralR(t)) {
      for (const side of band === 0 ? [-1] : [1, -1]) {
        let ta = t, o = 0, reach, k = Math.min(4, Math.floor(t / TAU));
        const open = t + TAU > TMAX;
        if (onArm) {                                                // 1: outside the arm at t; -1: inside the arm one turn out
          if (side < 0 && band !== 0) { ta = t + TAU; if (ta > TMAX || big) continue; }
          k = Math.min(4, Math.floor(ta / TAU));
          reach = band === 0 ? 45 : open && side > 0 ? 160 : big ? SPIRAL.GAP - ROAD.arm[k] / 2 - ROAD.arm[Math.min(4, k + 1)] / 2 - 4 : LOCAL - ROAD.arm[k] / 2 - ROAD.local / 2 - 3;
        } else {                                                    // either side of the local street in the middle of the turn
          if (open) continue; o = LOCAL; reach = LOCAL - ROAD.arm[Math.min(4, k + (side > 0 ? 1 : 0))] / 2 - ROAD.local / 2 - 3;
        }
        const w0 = o ? ROAD.local : ROAD.arm[k], D = Math.min(reach, Math.max(16, Math.sqrt(area) * 0.8)), F = area / D, n = Math.max(1, Math.ceil(F / 16)), off = w0 / 2 + 2 + D / 2;
        const pieces = []; for (let i = 0; i < n; i++) { const ti = ta + (i - (n - 1) / 2) * (F / n) / (spiralR(ta) + o), [x, z] = spiralAt(ti, o);
          pieces.push({ x: x + Math.cos(ti) * side * off, z: z + Math.sin(ti) * side * off, a: armHeading(ti), w: F / n + 0.6, d: D }); }
        const mid = pieces[Math.floor(n / 2)];
        cand.push({ x: mid.x, z: mid.z, a: mid.a, F, D, pieces, score: (prefRadial ? radDist(ta) : r.f() * 400) });
      }
    }
    cand.sort((p, q) => p.score - q.score);
    for (const c of cand) if (c.pieces.every(q => G.free(q.x, q.z, q.a, q.w, q.d))) { for (const q of c.pieces) G.mark(q.x, q.z, q.a, q.w, q.d, OCC.facility); return place(f, c.x, c.z, c.a, c.F, c.D, c.pieces); }
    return null;
  };
  // a footprint at an anchor: the nearest free spot on a widening search
  const atPoint = (f, area, ax, az, a0 = 0) => {
    const F = Math.sqrt(area) * 1.2, D = area / F, ap = f.apron || 0;
    // a front apron faces the anchor along z (the kit turns its front to it): open ground, so no street or lot takes it
    const apz = (x, z) => z + (z >= az ? -1 : 1) * (D / 2 + ap / 2);
    for (let rr = 0; rr < 500; rr += 6) for (let k = 0, m = Math.max(1, Math.round(rr / 3)); k < m; k++) { const th = k / m * TAU, x = ax + Math.cos(th) * rr, z = az + Math.sin(th) * rr;
      if (G.free(x, z, a0, F + 4, D + 4) && (!ap || G.open(x, apz(x, z), a0, F, ap))) { G.mark(x, z, a0, F, D, OCC.facility); if (ap) G.fill(x, apz(x, z), a0, F, ap, OCC.green); return place(f, x, z, a0, F, D); } }
    return null;
  };

  // a ward's share of the people (by arm length), for the ward-scoped facilities that scale with people (tot lots)
  const wardShare = W => { if (W.n <= 2) return 0.06; const s = a => armLen.find(([t]) => t >= a)?.[1] ?? total; return 0.88 * (s(W.u[1]) - s(W.u[0])) / total; };
  const bandT = b => b === 0 ? [0, TAU] : [(b - 1) * TAU, Math.min(b * TAU, TMAX)];
  const jobs = [];
  for (const f of TABLE) {
    if (f.scope === 'lot') continue;
    const n = f.n ?? 1;
    if (f.scope === 'out') {
      for (let i = 0; i < n; i++) jobs.push({ f, area: f.area, run: () => f.at === 'highway' ? atPoint(f, f.area, (-300 + i * 330) * K + r.range(-40, 40), LAND.highway - 30) : atPoint(f, f.area, f.at[0], f.at[1]) });
    } else if (f.at === 'square') {
      jobs.push({ f, area: f.area, run: () => atPoint(f, f.area, 0, 0) });
    } else if (f.scope === 'ward') {
      for (const W of wards) {
        const k = f.perWard ? Math.max(1, Math.round(POP * wardShare(W) / f.perWard)) : 1;
        for (let i = 0; i < k; i++) jobs.push({ f, area: f.area, run: () => W.n <= 2 ? atPoint(f, f.area, (W.n === 1 ? -1 : 1) * r.range(50, 150), r.range(-120, 120)) : onSpiral(f, f.area, W.u[0], W.u[1], false) });
      }
    } else {
      const reps = f.scope === 'band' ? f.bands.length : n;
      for (let i = 0; i < reps; i++) { const b = f.bands[i % f.bands.length];
        // no room in its band: the nearest other band (inner first on a tie), so every facility asked for is built
        const near = [...BANDS.keys()].filter(c => c !== b).sort((p, q) => Math.abs(p - b) - Math.abs(q - b) || p - q);
        jobs.push({ f, area: f.area, run: () => onSpiral(f, f.area, ...bandT(b), f.at === 'radial', b), alt: () => near.some(c => onSpiral(f, f.area, ...bandT(c), f.at === 'radial', c)) }); }
    }
  }
  jobs.sort((p, q) => q.area - p.area);
  // a ward-scoped facility with no room in its ward takes the nearest room along the whole spiral; a band one the nearest band
  for (const j of jobs) if (!j.run() && !(j.f.scope === 'ward' && onSpiral(j.f, j.area, 0.15, TMAX, false)) && !j.alt?.()) missing.push(j.f.name);

  // the local spiral street down the middle of each turn, and cross streets every ~80 m from arm to arm (a point on the
  // arm and the point one turn out lie on the same ray, so they are radial); both stop at facility walls
  freeRuns(spiralLine(0.1, TMAX - TAU * 0.02, LOCAL).filter(q => q[2] + TAU <= TMAX + TAU * 0.5), seg => add({ kind: 'local', w: ROAD.local, pts: seg.map(q => [q[0], q[1]]) }, true));
  const nearRadial = (t, m) => RADIALS.some(a => angDist(t, a) * spiralR(t) < m);
  for (let t = 0.3, s = 0; t < TMAX; t += 2 / spiralR(t)) {
    s += 2; if (s < 80 || nearRadial(t, 40)) continue; s = 0;
    const outer = t + TAU <= TMAX, [x0, z0] = spiralAt(t), [x1, z1] = outer ? spiralAt(t + TAU) : spiralAt(t, 140);
    const pts = []; for (let k = 0; k <= 60; k++) { const u = k / 60, x = x0 + (x1 - x0) * u, z = z0 + (z1 - z0) * u; pts.push([x, z]); }
    freeRuns(pts.slice(5, -5), seg => add({ kind: outer ? 'cross' : 'lane', w: outer ? ROAD.cross : ROAD.lane, pts: seg }, true));
  }
  // core alleys: a rotated grid of 3 m lanes, one lot deep each side, kept where nothing else stands
  const rot = 0.3, cr = Math.cos(rot), sr = Math.sin(rot), inCore = (x, z) => spiralU(x, z) < 0 && Math.hypot(x, z) > 22 && Math.hypot(x, z) < spiralR(((Math.atan2(z, x) % TAU) + TAU) % TAU) - ROAD.arm[0] / 2 - 14;
  for (const dir of [0, 1]) for (let o = -300; o <= 300; o += dir ? 46 : 22) {
    const pts = []; for (let s = -320; s <= 320; s += 2) { const u = dir ? o : s, v = dir ? s : o, x = cr * u - sr * v, z = sr * u + cr * v; pts.push(inCore(x, z) ? [x, z] : [1e5, 1e5]); }
    freeRuns(pts, seg => add({ kind: 'alley', w: ROAD.alley, pts: seg }, true));
  }

  // a way in for every place that stands off the street (the market, the yards, the station, the works): a straight
  // road from its wall to the nearest street that takes traffic, so carts, buses and walkers reach it like any other
  // front. Big ones get a local street, small ones a lane. Facilities nearest the street go first, so a farther one
  // joins the roads already made
  // the street end is the one the building's front faces (the nearer long side, as the public-front rule below picks it)
  const fronts = f => [1, -1].map(sg => { const c = Math.cos(f.a), n = Math.sin(f.a), v = sg * (f.d / 2 + 2); return [f.x - n * v, f.z + c * v]; });
  const reachable = (f, [px, pz]) => { let d = Infinity, at = null; for (const R of roads) { if (R.kind === 'alley') continue; for (const q of R.pts) { const e = Math.hypot(q[0] - px, q[1] - pz); if (e < d) { d = e; at = q; } } } return { d, at }; };
  const nearest = f => fronts(f).map(q => ({ q, ...reachable(f, q) })).sort((p, q) => p.d - q.d)[0];
  for (const f of [...facilities].sort((p, q) => nearest(p).d - nearest(q).d)) {
    const { q: from, d, at } = nearest(f); if (d < APPROACH + 4 || !at) continue;
    const L = d, ux = (at[0] - from[0]) / L, uz = (at[1] - from[1]) / L, n = Math.ceil((L + 4) / 3), pts = [];
    for (let k = 0; k <= n; k++) pts.push([from[0] + ux * (L + 4) * k / n, from[1] + uz * (L + 4) * k / n]);
    const kind = f.area >= 5000 ? 'local' : 'lane';
    freeRuns(pts, seg => add({ kind, w: ROAD[kind], pts: seg }, true));
  }

  // lots: one row each side of every street, sized by the band's era; anything that would overlap water, a road, a
  // facility, the square or another lot is skipped. Past the town's edge they are villages (not in the town's count)
  for (const kind of ['spiral', 'radial', 'local', 'cross', 'alley', 'lane', 'highway']) for (const R of roads.filter(q => q.kind === kind)) {
    for (const side of [1, -1]) {
      const W = walk(R.pts, 1); let i = 0;
      while (i < W.length) {
        const p = W[i], b = bandOf(p.x, p.z), Z = BANDS[b], rl = rng(childSeed(seed, `lot${kind}${Math.round(p.x)},${Math.round(p.z)},${side}`));
        const F = rl.range(...Z.front), nx = -Math.sin(p.a) * side, nz = Math.cos(p.a) * side;
        // the era's depth, or shallower where the block is shallow (a corner, a back-to-back block)
        let ok = false, cx, cz, D, village;
        for (const shrink of [1, 0.82, 0.66]) {
          D = rl.range(...Z.depth) * shrink; const off = R.w / 2 + Z.set + D / 2;
          cx = p.x + nx * off + Math.cos(p.a) * F / 2; cz = p.z + nz * off + Math.sin(p.a) * F / 2; const rr = Math.hypot(cx, cz);
          village = rr > R_OUT + 40; ok = rr < R_OUT + 330 && (kind !== 'highway' || village) && G.free(cx, cz, p.a, F, D);
          if (ok || D < 8) break;
        }
        if (ok) {
          G.mark(cx, cz, p.a, F - 0.2, D - 0.2, OCC.lot);
          const tower = Z.towers && rl.chance(Z.towers), site = !village && Z.sites && rl.chance(Z.sites);
          lots.push({ x: cx, z: cz, a: p.a, w: F - 0.2, d: D - 0.2, road: kind, band: b, era: Z.year, ward: village ? 0 : wardOf(cx, cz), floors: site ? 0 : tower ? rl.int(8, 14) : village ? rl.int(1, 2) : rl.int(...Z.floors),
            use: village ? 'village' : site ? 'site' : tower ? 'tower' : 'home', main: kind === 'spiral' || kind === 'radial', side });   // side: the road is at -side * normal (its front faces it)
        }
        i += Math.max(2, Math.round(ok ? F : 3));
      }
    }
  }

  // a public building keeps its front on the street: a house that stands between its front and its road is not built.
  // Walking out from the front, strip by strip, until the road: whatever is stood on first goes. The front is the side
  // whose road is nearer (towngen frontOf, the same rule)
  const gapIdx = edgeIndex(roads, false), roadGap = (x, z) => gapIdx.query(x, z)?.d ?? Infinity;   // frontage.js: a grid of the road segments (the plain loop over all of them took 25 s of the start-up)
  const hidden = new Set();
  for (const f of facilities) {
    const c = Math.cos(f.a), s = Math.sin(f.a), at = (u, v) => [f.x + c * u - s * v, f.z + s * u + c * v];
    const sg = roadGap(...at(0, f.d / 2)) <= roadGap(...at(0, -f.d / 2)) ? 1 : -1;
    const near = lots.filter(L => Math.hypot(L.x - f.x, L.z - f.z) < Math.hypot(f.w, f.d) / 2 + APPROACH + Math.hypot(L.w, L.d) / 2);
    for (let u = -f.w / 2 + 1; u <= f.w / 2 - 1; u += 2) for (let k = 0.5; k < APPROACH; k += 1) {
      const [x, z] = at(u, sg * (f.d / 2 + k)); if (roadGap(x, z) <= 0) break;
      for (const L of near) { const lc = Math.cos(L.a), ls = Math.sin(L.a), dx = x - L.x, dz = z - L.z;
        if (Math.abs(dx * lc + dz * ls) < L.w / 2 && Math.abs(-dx * ls + dz * lc) < L.d / 2) hidden.add(L); }
    }
  }
  for (let i = lots.length - 1; i >= 0; i--) if (hidden.has(lots[i])) lots.splice(i, 1);

  // people: a lot holds floors x flats per floor (floor area by the era's flat size), 4.3 to a household
  const HH = 4.3; let people = 0;
  for (const L of lots) { L.flats = L.use === 'site' || L.use === 'village' ? 0 : L.floors * Math.max(1, Math.floor(L.w * L.d * BANDS[L.band].cover / BANDS[L.band].flat)); L.people = L.flats * HH; people += L.people; }

  // lot uses from the catalogue, spread out (each pick the lot furthest from the others of its kind)
  for (const f of TABLE.filter(q => q.scope === 'lot')) {
    const n = f.n ?? Math.ceil(people / f.per), pool = lots.filter(L => L.use === 'home' && (!f.main || L.main)), got = [];
    for (let i = 0; i < n && pool.length; i++) {
      let best = 0, bd = -1;
      for (let j = 0; j < pool.length; j += 2) { const L = pool[j]; let d = 1e9; for (const g of got) { const e = Math.hypot(L.x - g.x, L.z - g.z); if (e < d) d = e; } if (d > bd) { bd = d; best = j; } }
      const L = pool[best]; L.use = f.name; L.group = f.group; got.push(L); pool.splice(best, 1);
    }
  }

  // what the agents founded, on the lots they chose (the same lots in the same plan: indices are stable for a seed)
  for (const q of opts.founded || []) { const L = lots[q.lot]; if (!L) continue; if (q.close) { if (L.founded) unfound(L); } else if (L.use === 'home') { foundOn(L, q.use); L.since = q.year; if (q.by) L.by = q.by; } }

  // bus stops every ~350 m along the spiral, the local streets of the outer turns and the radials, in town
  for (const R of roads.filter(q => q.kind === 'spiral' || q.kind === 'radial' || (q.kind === 'local' && q.pts.length > 150))) for (const q of walk(R.pts, 350)) if (Math.hypot(q.x, q.z) < R_OUT + 60) stops.push({ x: q.x, z: q.z, on: R.kind });
  for (const W of wards) { W.people = 0; W.lots = 0; }
  for (const L of lots) { const W = wards[L.ward - 1]; if (W) { W.people += L.people; W.lots++; } }
  return { G: opts.debug ? G : undefined, wardOf, seed, people, spiral: { ...SPIRAL, TMAX, R_OUT, LOCAL }, land: LAND, radials: RADIALS, bands: BANDS, roads, lots, facilities, stops, wards, missing };
}

// a home lot becomes a place the agents founded on its ground floor (flats above stay, as on the table's lot uses)
export function foundOn(L, use) {
  const f = FACILITIES.find(q => q.name === use);
  L.use = use; L.group = f?.group; L.founded = true;
  if (L.group === 'play') L.open = true;                 // plan 33: a ground the agents keep is open land, no building
  return L;
}
// a place the agents closed: the ground floor is a home again
export function unfound(L) { L.use = 'home'; delete L.group; delete L.founded; delete L.open; delete L.by; delete L.since; return L; }

// catchment check (15 section 10): the share of people whose home is within `m` metres (straight line) of each need
export const NEEDS = {
  'primary school': ['primary school'], park: ['ward park', 'tot lot', 'playing field', 'common'], clinic: ['dispensary', 'clinic', 'health centre', 'hospital', 'nursing home'],
  grocer: ['grocer'], childcare: ['childcare'], 'bus stop': ['@stop'], 'place of worship': ['place of worship', 'hill shrine'],
};
export function catchments(plan, m = 400) {
  const out = {}; let tot = 0; for (const L of plan.lots) tot += L.people;
  for (const [need, kinds] of Object.entries(NEEDS)) {
    const P = kinds.includes('@stop') ? plan.stops : [...plan.facilities, ...plan.lots].filter(o => kinds.includes(o.name ?? o.use));
    let ok = 0; for (const L of plan.lots) if (L.people && P.some(q => Math.hypot(q.x - L.x, q.z - L.z) <= m)) ok += L.people;
    out[need] = { share: ok / tot, n: P.length };
  }
  return out;
}
