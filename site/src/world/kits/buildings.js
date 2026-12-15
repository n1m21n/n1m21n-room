// Seeded buildings: units stacked into floors around a stair core, wrapped in a facade cut from the units' real
// windows. Every floor of a column shares one unit layout (so windows stack like a real building) and is furnished with
// its own seed. Interiors are built only when asked (interiors: 'all' | a floor index | 'none'), so a street of these
// costs a facade each until someone walks in.
//
// Style 'brutalist' (the default, owner pick 2026-12-04: German brutalist) dresses the same plan in board-marked or
// precast concrete: deep window reveals, projecting slab edges, fins, cantilevered or continuous balconies, a heavy
// attic and flat roofs on every kind. style 'classic' keeps the older plaster / brick look.
//
// Building coords: x across the front, z toward the street (+z = front), y up, ground floor at y = 0.
import { buildFit } from './shopfit.js';
import * as THREE from 'three';
import { rng, childSeed } from '../seed.js';
import { box, cyl, at, tiledBox, geoPart, bake, due } from '../parts.js';
import { finish } from '../finishes.js';
import { planUnit, planUnitSteps } from './units.js';
import { planPublicFloorSteps, PUBLIC } from './public.js';
import { buildUnit, buildRoomSteps } from './build.js';
import { PAL } from '../../textures.js';
import { fakePane, fakeCell, WHO } from '../fakerooms.js';
import { FACE } from '../civicface.js';                       // read only when a front is built (the two modules import each other)

const T = 0.12, SKIN = 0.05, SLAB = 0.3;
const q = v => Math.round(v * 10) / 10;

export const BUILDING_KINDS = {
  bungalow: { floors: [1, 1], units: 1, core: false, roof: 'gable', kinds: ['1bhk', '2bhk', 'study'] },
  house: { floors: [2, 2], units: 1, core: 'side', roof: 'gable', kinds: ['1bhk', '2bhk', 'study'] },
  shophouse: { floors: [3, 5], units: 1, core: 'side', roof: 'flat', kinds: ['1bhk', '2bhk', 'study'] },               // plan 10 B2: one flat wide, flats over a shop
  walkup: { floors: [3, 5], units: 2, core: 'mid', roof: 'flat', kinds: ['1bhk', '2bhk', '2bhk', 'study'] },
  block: { floors: [6, 9], units: 2, core: 'mid', roof: 'flat', kinds: ['2bhk', '3bhk', 'study', '2bhk'] },
  tower: { floors: [10, 15], units: 2, core: 'mid', roof: 'flat', kinds: ['1bhk', '2bhk', 'study'] },              // Punkthochhaus
  row: { floors: [2, 4], units: 1, core: false, roof: 'flat', kinds: ['1rk'] },                                  // a narrow row house on an old-city lot (one 1RK a floor)
  slab: { floors: [4, 7], units: 2, core: 'mid', sections: [2, 3], roof: 'flat', kinds: ['1bhk', '2bhk', '2bhk', '3bhk'] },   // Zeilenbau: stair sections in a row
  public: { floors: [1, 4], units: 1, core: 'side', roof: 'flat', kinds: [] },                                  // kit A (public.js): opts.program names the type
};
// German brutalist: concrete greys (warm to cool), one signal accent at most, dark or anodised frames
const CONCRETE = ['#D6D1C6', '#CCC7BC', '#DCD8CF', '#C9C5BD', '#D2CCBE', '#CDCAC3'];
const ACCENTS = ['#C8642B', '#D9A43A', '#2E5C8A', '#3F7A5A', '#9E3B2F'];
// artistic colour schemes on the concrete: raw grey with one accent, or the whole frame painted (render on concrete),
// balcony parapets painted per building ('one'), per stack ('column') or as a ramp up the floors ('floor')
const SCHEMES = {
  raw: { wall: CONCRETE, trim: ['#C2BDB2', '#CAC5BA'], para: [ACCENTS], paint: 'one', frame: ['#2B2B2E', '#4A4640', '#8E8A80'], base: ['#ADA99F', '#A29E95'] },
  rose: { wall: ['#E7A1A6', '#DE8C93', '#EBB2AE'], trim: ['#F4D9D0', '#B85C6B'], para: [['#3B5BA9', '#7E4FA0', '#2F8F9D'], ['#3B5BA9', '#F4D9D0']], paint: 'column', frame: ['#3B2A4A'], base: ['#B85C6B'] },
  terracotta: { wall: ['#C8704A', '#B9603C', '#D4825A'], trim: ['#E8C9A0', '#8E3F2A'], para: [['#2E5C8A'], ['#E8C9A0', '#2E5C8A']], paint: 'column', frame: ['#2B2B2E', '#E8C9A0'], base: ['#8E3F2A'] },
  ochre: { wall: ['#D9B65A', '#CFA748', '#E2C47A'], trim: ['#7E6A4A', '#F1E4C0'], para: [['#3F7A5A', '#2E5C8A', '#C8553D'], ['#3F7A5A']], paint: 'column', frame: ['#3A3326'], base: ['#7E6A4A'] },
  ramp: { wall: CONCRETE, trim: ['#C2BDB2', '#EDE8DD'], para: [['#F4D35E', '#F2A33A', '#E8692C', '#C8402F', '#8E2A3A'], ['#BFE3D0', '#7CC4B0', '#3FA0A0', '#2E6E9E', '#2A3F7E'], ['#F7C6C0', '#E7A1A6', '#C76B98', '#7E4FA0', '#3B2A6E']], paint: 'floor', frame: ['#2B2B2E'], base: ['#ADA99F'] },
  dusk: { wall: ['#5A6390', '#4E5784', '#66709C'], trim: ['#AEB6D6', '#D9DCEB'], para: [['#F4B942', '#E0736A'], ['#F4B942']], paint: 'column', frame: ['#1E2140', '#F4B942'], base: ['#3A4068'] },
  mint: { wall: ['#A8D5C2', '#9CCBB8', '#B8DDCB'], trim: ['#EDE7D6', '#3F7A6A'], para: [['#D9534F', '#F4B942'], ['#D9534F']], paint: 'one', frame: ['#24403A', '#EDE7D6'], base: ['#3F7A6A'] },
};
export const BUILDING_SCHEMES = ['raw', 'rose', 'terracotta', 'ochre', 'ramp', 'dusk', 'mint'];
const SCHEME_W = { raw: 3, rose: 1, terracotta: 1.2, ochre: 1, ramp: 1.6, dusk: 0.8, mint: 0.8 };
export const parapet = (F, f, ci, nf) => F.para[F.paint === 'floor' ? Math.min(F.para.length - 1, Math.floor((f - 1) / Math.max(1, nf - 1) * F.para.length)) : F.paint === 'column' ? ci % F.para.length : 0];   // a ramp runs up the whole height
function brutFacade(fr, kind, want, scheme) {
  const tall = kind !== 'bungalow' && kind !== 'house', drawn = SCHEMES[fr.weighted(SCHEME_W)], sc = SCHEMES[scheme] || drawn, a = fr.pick(sc.wall);
  const para = sc.paint === 'one' && sc.wall === CONCRETE ? [fr.pick(ACCENTS)] : fr.pick(sc.para);
  const accent = sc.wall === CONCRETE && sc.paint === 'one' ? (fr.chance(0.45) ? para[0] : null) : para[0];
  const F = {
    style: 'brutalist', scheme: Object.keys(SCHEMES).find(k => SCHEMES[k] === sc), kind: want === 'board' || want === 'panel' ? want : fr.weighted({ board: 3, panel: 2 }), a, b: a, seed: fr.int(1, 1e6),
    base: fr.chance(0.5) ? { kind: 'board', a: fr.pick(sc.base), seed: fr.int(1, 1e6) } : null,
    trim: fr.pick(sc.trim), frame: fr.pick(sc.frame),
    accent, para: accent ? para : null, paint: sc.paint, panelAccent: !!accent && (sc !== SCHEMES.raw || fr.chance(0.6)), band: null, roof: '#8C8577',
    door: accent || fr.pick(['#2B2B2E', '#7A4A2A', '#4A4640']),
    edge: q(fr.range(0.15, 0.35)), reveal: fr.range(0.22, 0.4),                       // slab edge and window reveal depth (m)
    fins: fr.chance(tall ? 0.6 : 0.3), finD: fr.range(0.45, 0.8),
    balcony: tall ? fr.weighted({ band: 2, box: 4, none: 1 }) : fr.weighted({ box: 1, none: 2 }),
    bd: fr.range(1.2, 1.6), balconyChance: fr.range(0.6, 0.95),
    attic: tall ? fr.range(1.1, 1.8) : fr.range(0.4, 0.7), atticOv: fr.range(0.15, 0.4),
    ac: 0, tank: false,
  };
  if (sc.paint === 'floor') { if (F.balcony === 'none') F.balcony = tall ? 'band' : 'box'; F.balconyChance = 1; }   // a ramp needs balconies to show on
  return F;
}
const FACADES = [
  { kind: 'brick', a: ['#C8553D', '#B5543C', '#D49A62', '#9E4A3A', '#E8C6A0'] },
  { kind: 'plaster', a: ['#F2E6CF', '#E9D3B0', '#CFE3F7', '#F7C6C0', '#BFD8C8', '#FBF8E8', '#E7E1F5', '#F4D35E'] },
  { kind: 'concrete', a: ['#C9C2B0', '#B9B4A8', '#D8D2C4'] },
  { kind: 'tile', a: ['#FBF8E8', '#CFE3F7', '#BFD8C8'] },
];

// ---------------------------------------------------------------------------------------------------------- plan
export function planBuilding(seed, opts = {}) {
  const it = planBuildingSteps(seed, opts); let s;
  while (!(s = it.next()).done);
  return s.value;
}
// the first draws of a plan: kind, floors, height, unit kind, depth and the columns, none of them furnished yet
function frame(seed, opts) {
  const r = rng(childSeed(seed, 'building'));
  const kind = opts.kind || r.weighted({ bungalow: 1, house: 2, walkup: 3, block: 2 });
  const K = BUILDING_KINDS[kind];
  const pub = kind === 'public' ? opts.program : null;              // kit A: a public type's floors from public.js
  const floors = opts.floors ?? (pub ? PUBLIC[pub].floors : r.int(K.floors[0], K.floors[1]));
  const H = pub ? PUBLIC[pub].H ?? 3.4 : q(r.range(2.7, 3.0)), FH = H + SLAB;
  const unitKind = opts.unitKind || r.pick(K.kinds);
  const hall = unitKind !== '1bhk' && unitKind !== '1rk';
  const D0 = q(hall ? r.range(9.2, 10.4) : r.range(7.6, 8.6)), D = pub ? q(opts.D) : opts.D ? q(Math.min(D0, opts.D)) : D0;   // opts.D: a lot's depth caps it
  const party = opts.party || [];                                  // sides built against a neighbour: no windows there
  const coreW = K.core ? q(r.range(2.6, 3.0)) : 0;
  // columns left to right: [unit] / [unit core] / [unit core unit]
  const cols = [];
  const outsideFor = (side) => ['N', 'S', ...side].filter(w => !party.includes(w));
  if (K.units === 1 && !K.core) cols.push({ type: 'unit', entrance: 'S', outside: outsideFor(['E', 'W']) });
  else if (K.units === 1) {
    const left = r.chance(0.5);                                      // the core on one side
    if (left) cols.push({ type: 'core' }, { type: 'unit', entrance: 'W', outside: outsideFor(['E']) });
    else cols.push({ type: 'unit', entrance: 'E', outside: outsideFor(['W']) }, { type: 'core' });
  } else {
    const n = K.sections ? r.int(K.sections[0], K.sections[1]) : 1;   // units only face out at the row's two ends
    for (let k = 0; k < n; k++) cols.push({ type: 'unit', entrance: 'E', outside: outsideFor(k === 0 ? ['W'] : []) }, { type: 'core' }, { type: 'unit', entrance: 'W', outside: outsideFor(k === n - 1 ? ['E'] : []) });
  }
  return { r, kind, K, pub, floors, H, FH, unitKind, D, coreW, party, cols };
}
// what a building is without planning its rooms: kind, floors and which columns are homes of which kind (the town's
// sixty years need only this; the rooms are planned when the street is built, from the same seed)
export function planBuildingShape(seed, opts = {}) {
  const { kind, floors, unitKind, cols } = frame(seed, opts);
  for (const c of cols) if (c.type === 'unit') c.unit0 = { kind: unitKind };
  return { kind, floors, cols };
}
// the same, stepped: a kit A floor plan yields between rooms (the home kits plan in one go)
export function* planBuildingSteps(seed, opts = {}) {
  const { r, kind, K, pub, floors, H, FH, unitKind, D, coreW, party, cols } = frame(seed, opts);
  // fix each unit column's layout once (floor 0 proves it furnishes), then lay the columns out side by side
  let x = 0;
  for (const [i, c] of cols.entries()) {
    if (c.type === 'unit') {
      c.layoutSeed = childSeed(seed, 'col' + i);
      c.uW = opts.unitW;                                             // a lot's width: the unit is laid out to it
      const u0 = pub ? yield* planPublicFloorSteps(childSeed(seed, `f0c${i}`), { type: pub, floors, floor: 0, D, H, entrance: c.entrance, outside: c.outside, layoutSeed: c.layoutSeed, W: c.uW })
        : yield* planUnitSteps(childSeed(seed, `f0c${i}`), { kind: unitKind, D, H, entrance: c.entrance, outside: c.outside, layoutSeed: c.layoutSeed, W: c.uW });
      c.layoutAttempt = u0.attempt; c.W = u0.bbox.x1 - u0.bbox.x0; c.unit0 = u0;
      c.ox = x - u0.bbox.x0; c.oz = -D / 2 - u0.bbox.z0;              // unit coords -> building coords
    } else c.W = coreW;
    c.x0 = x; c.x1 = x + c.W; x += c.W + T;
  }
  const W = x - T, shift = -W / 2;                                    // centre the footprint on x = 0
  for (const c of cols) { c.x0 += shift; c.x1 += shift; if (c.ox != null) c.ox += shift; }
  // the look
  const style = opts.style || 'brutalist', roof = style === 'brutalist' ? 'flat' : K.roof;
  const fr = r.child('facade');
  const facade = style === 'brutalist' ? brutFacade(fr, kind, opts.facade, opts.scheme) : classicFacade(fr, kind, opts.facade);
  // a public building is dressed as the department built it, not as flats: no balconies to hang washing on; the fifties
  // and sixties carry deep fins between the bays, the seventies on a continuous slab band at each floor
  const yr = pub && FACE[pub]?.year;
  if (yr && style === 'brutalist') { facade.balcony = yr < 1970 || floors < 2 ? 'none' : 'band'; facade.fins = yr >= 1945 && yr < 1970 ? true : facade.fins && yr >= 1970; }
  const quirks = opts.quirks === false ? null : planQuirks(r.child('quirks'), { kind, floors, cols, W, D, roof, facade });
  if (yr && quirks) { quirks.repaint = []; quirks.addOn = null; quirks.enclose = 0; }   // no one repaints their flat or builds a room on the police station's roof
  if (quirks?.tank) facade.tank = true;
  return { seed, kind, program: pub, style, roof, floors, H, FH, D, W, cols, facade, party, quirks, x0: -W / 2, x1: W / 2, z0: -D / 2, z1: D / 2,
    height: floors * FH + (roof === 'flat' ? Math.max(1.0, facade.attic || 0) : D * 0.35) + (quirks?.addOn ? quirks.addOn.h : 0) };
}
// How people change a building after it is built (refs: research/open-world/design/refs/streets.md, "buildings"): an
// owner repaints just their flat, a family adds a room on the roof, balconies get glazed or grilled in, AC boxes and
// dishes go wherever someone wanted them, rain streaks the concrete under sills, a downpipe is run down the front.
// Pure data from the building's seed, so it is the same every time the building is built.
const REPAINT = ['#E9D3B0', '#CFE3F7', '#F7C6C0', '#BFD8C8', '#F4D35E', '#E7E1F5', '#F2A97A', '#A8D5C2', '#FBF8E8'];
function planQuirks(r, { kind, floors, cols, W, D, roof }) {
  const units = cols.map((c, ci) => c.type === 'unit' ? ci : -1).filter(ci => ci >= 0), q = { repaint: [], pipes: [] };
  if (floors > 1) for (let k = 0, n = r.weighted({ 0: 2, 1: 3, 2: 1.5 }); k < n; k++) {     // one flat's own paint, floor(s) of one column
    const f0 = r.int(1, floors - 1), f1 = Math.min(floors - 1, f0 + (r.chance(0.3) ? r.int(1, 2) : 0));
    q.repaint.push({ ci: r.pick(units), f0, f1, col: r.pick(REPAINT), seed: r.int(1, 1e6) });
  }
  if (roof === 'flat' && kind !== 'tower' && r.chance(kind === 'slab' ? 0.15 : 0.4)) {   // a room on the roof, never the full width
    const left = r.chance(0.5), cores = cols.filter(c => c.type === 'core');   // in the run from one end to the nearest stair core
    const room = left ? Math.min(W, ...cores.map(c => c.x0 + W / 2 - 0.3)) : Math.min(W, ...cores.map(c => W / 2 - c.x1 - 0.3));
    const w = Math.min(room - 0.4, Math.max(3, W * r.range(0.25, 0.6))), d = Math.max(3, D * r.range(0.4, 0.8)), inset = Math.min(0.6, Math.max(0, room - w - 0.1)) * r.f();
    if (w >= 2.6) q.addOn = { x: left ? -W / 2 + w / 2 + inset : W / 2 - w / 2 - inset, z: -D / 2 + d / 2 + r.range(0, 0.5), w, d, h: r.range(2.4, 2.8),
      wall: r.weighted({ brick: 2, plaster: 2 }), col: r.pick(['#B5543C', '#C8553D', ...REPAINT]), roof: r.pick(['#8FA6B4', '#9E4A3A', '#2E5C8A', '#7E8A8E']), tin: r.chance(0.65), seed: r.int(1, 1e6) };
  }
  for (let k = 0, n = r.weighted({ 0: 1, 1: 2, 2: 1 }); k < n; k++) q.pipes.push({ ci: r.int(0, cols.length - 1), off: r.range(0.25, 0.7) * (r.chance(0.5) ? 1 : -1), col: r.pick(['#8C8577', '#2B2B2E', '#C9C2B0', '#3F6A8A']) });
  q.tank = roof === 'flat' && r.chance(0.55);
  q.dish = roof === 'flat' && r.chance(0.35);
  q.ac = r.range(0.06, 0.26); q.enclose = r.range(0.1, 0.45); q.stain = r.range(0.1, 0.5);   // per window / balcony chances
  return q;
}
function classicFacade(fr, kind, want) {
  const fam = want || fr.weighted({ brick: 3, plaster: 4, concrete: 1, tile: 1 });
  const F = FACADES.find(f => f.kind === fam);
  return {
    kind: fam, a: fr.pick(F.a), b: fr.pick(['#FBF8E8', '#E8C6A0', '#C9C2B0']), seed: fr.int(1, 1e6),
    base: fr.chance(0.6) ? { kind: fr.pick(['concrete', 'brick', 'plaster', 'tile']), a: fr.pick(['#8C8577', '#C9C2B0', '#5A4A6E', '#2A1A9E', '#B5543C']), seed: fr.int(1, 1e6) } : null,
    trim: fr.pick([PAL.white, '#FBF8E8', PAL.ink, '#2A1A9E', '#C9C2B0']),
    band: kind === 'walkup' || kind === 'block' ? fr.pick([null, '#C9C2B0', PAL.white, '#8C8577']) : null,
    roof: fr.pick(['#B5543C', '#5A4A6E', '#2A1A9E', '#8C8577', '#3FC1B0']),
    door: fr.pick(['#2A1A9E', '#C8553D', PAL.ink, '#3FC1B0', '#F4D35E']),
    balcony: fr.range(0, kind === 'block' ? 0.7 : 0.5), ac: fr.range(0.1, 0.5), tank: fr.chance(0.6),
  };
}

// the unit plan for (floor, column): same layout as floor 0, furnished with its own seed
// a kit A floor above the ground, stepped (floor 0's layout, this floor's rooms)
function publicFloorSteps(b, f, ci) {
  const c = b.cols[ci];
  return planPublicFloorSteps(childSeed(b.seed, `f${f}c${ci}`), { type: b.program, floors: b.floors, floor: f, D: b.D, H: b.H, entrance: c.entrance, outside: c.outside, layoutSeed: c.layoutSeed, layoutAttempt: c.layoutAttempt, W: c.uW });
}
function* unitAtSteps(b, f, ci) {
  const c = b.cols[ci];
  if (b.program) return yield* publicFloorSteps(b, f, ci);
  return yield* planUnitSteps(childSeed(b.seed, `f${f}c${ci}`), { kind: c.unit0.kind, D: b.D, H: b.H, entrance: c.entrance, outside: c.outside, layoutSeed: c.layoutSeed, layoutAttempt: c.layoutAttempt, W: c.uW });
}
export function unitAt(b, f, ci) {
  const c = b.cols[ci];
  if (f === 0) return c.unit0;
  if (b.program) { const it = publicFloorSteps(b, f, ci); let s; while (!(s = it.next()).done); return s.value; }
  return planUnit(childSeed(b.seed, `f${f}c${ci}`), { kind: c.unit0.kind, D: b.D, H: b.H, entrance: c.entrance, outside: c.outside, layoutSeed: c.layoutSeed, layoutAttempt: c.layoutAttempt, W: c.uW });
}

// ---------------------------------------------------------------------------------------------------------- facade
// a side of the building as a strip: t runs left to right seen from outside, o outward from the outer wall face
function side(b, s) {
  const X0 = b.x0 - T - SKIN, X1 = b.x1 + T + SKIN, Z0 = b.z0 - T - SKIN, Z1 = b.z1 + T + SKIN;
  if (s === 'S') return { len: X1 - X0, ry: 0, P: (t, o) => ({ x: X0 + t, z: b.z1 + T + o }), T: (x, z) => x - X0 };
  if (s === 'N') return { len: X1 - X0, ry: Math.PI, P: (t, o) => ({ x: X1 - t, z: b.z0 - T - o }), T: (x, z) => X1 - x };
  if (s === 'E') return { len: Z1 - Z0, ry: Math.PI / 2, P: (t, o) => ({ x: b.x1 + T + o, z: Z1 - t }), T: (x, z) => Z1 - z };
  return { len: Z1 - Z0, ry: -Math.PI / 2, P: (t, o) => ({ x: b.x0 - T - o, z: Z0 + t }), T: (x, z) => z - Z0 };
}
// a room opening (room wall + t) -> the building side's t range
function openingOnSide(b, sd, c, rect, o) {
  const ux = v => v + c.ox, uz = v => v + c.oz;
  const pt = t => (o.wall === 'N' ? [ux(rect.x0 + t), uz(rect.z0)] : o.wall === 'S' ? [ux(rect.x1 - t), uz(rect.z1)] : o.wall === 'E' ? [ux(rect.x1), uz(rect.z0 + t)] : [ux(rect.x0), uz(rect.z1 - t)]);
  const a = sd.T(...pt(o.t0)), e = sd.T(...pt(o.t1));
  return { t0: Math.min(a, e), t1: Math.max(a, e), y0: o.y0, y1: o.y1, kind: o.kind };
}
// the street door's x (building frame): the core's door, or the street-side entrance of a home without one; null if none
export function streetDoorX(b, shopCols = []) {
  const h = holes(b, 'S', 0, shopCols).find(o => o.kind === 'door'); return h ? side(b, 'S').P((h.t0 + h.t1) / 2, 0).x : null;
}
// the street front's openings on every floor, as x spans in the building frame (civicface.js keeps its piers off them)
export function frontOpenings(b) {
  const sd = side(b, 'S'), out = [];
  for (let f = 0; f < b.floors; f++) for (const h of holes(b, 'S', f)) { const a = sd.P(h.t0, 0).x, e = sd.P(h.t1, 0).x; out.push([Math.min(a, e), Math.max(a, e)]); }
  return out;
}
// every hole in side s on a floor: unit windows (same every floor) and the core's door / stair windows
function holes(b, s, f, shopCols = []) {
  const sd = side(b, s), out = [];
  b.cols.forEach((c, ci) => {
    if (c.type === 'unit' && f === 0 && s === 'S' && shopCols.includes(ci)) {   // a shop: the whole frontage opens behind the shopfront
      const a = sd.T(c.x0 + 0.12, 0), e = sd.T(c.x1 - 0.12, 0);
      out.push({ t0: Math.min(a, e), t1: Math.max(a, e), y0: 0, y1: 2.6, kind: 'shop', ci });
    } else if (c.type === 'unit') {
      for (const m of c.unit0.rooms) for (const o of m.openings) {
        if (o.kind === 'window' && o.wall === s && m.outside.includes(s)) out.push({ ...openingOnSide(b, sd, c, m.rect, o), room: m.type, ci });
        if (o.entrance && o.wall === s && f === 0 && m.outside.includes(s)) out.push({ ...openingOnSide(b, sd, c, m.rect, o), kind: 'door', ci });
      }
    } else if (s === 'S' || s === 'N') {
      const mid = sd.T((c.x0 + c.x1) / 2, 0), w = s === 'S' && f === 0 ? 1.4 : 0.7;
      if (s === 'S' && f === 0) out.push({ t0: mid - w / 2, t1: mid + w / 2, y0: 0, y1: 2.3, kind: 'door', core: true });
      else if (s === 'S' && b.style === 'brutalist') out.push({ t0: mid - 0.25, t1: mid + 0.25, y0: 0.25, y1: b.H - 0.1, kind: 'window', core: true });   // a stacked slot
      else if (s === 'S') out.push({ t0: mid - w / 2, t1: mid + w / 2, y0: 0.9, y1: 2.1, kind: 'window', core: true });
      else out.push({ t0: mid - w / 2, t1: mid + w / 2, y0: b.FH / 2 - 0.2 + 0.0, y1: Math.min(b.FH / 2 + 1.0, b.FH - 0.2), kind: 'window', core: true });
    }
  });
  return out.sort((p, q2) => p.t0 - q2.t0);
}
// a strip of wall with holes, texture continuous along it
function strip(grp, sd, len, y0, y1, hs, fin, depth, o, opt = {}) {
  const piece = (a, e, p0, p1) => {
    if (e - a < 0.01 || p1 - p0 < 0.01) return;
    const m = tiledBox(e - a, p1 - p0, depth, fin.tex, fin.tile, { u0: a, v0: p0, ink: 0.01, own: !!opt.own });
    const p = sd.P((a + e) / 2, o + depth / 2); m.position.set(p.x, (p0 + p1) / 2, p.z); m.rotation.y = sd.ry; grp.add(m);
  };
  let s = 0;
  for (const h of hs) {
    const hy0 = y0 + h.y0, hy1 = y0 + h.y1;
    piece(s, h.t0, y0, y1);
    piece(h.t0, h.t1, y0, Math.min(y1, hy0)); piece(h.t0, h.t1, Math.max(y0, hy1), y1);
    s = Math.max(s, h.t1);
  }
  piece(s, len, y0, y1);
}

// the street door's leaf: shut from the street; built for the inside (he just came through it) it stands open into the
// lobby, so the lens can follow him in through the doorway
function streetLeaf(g, w, h, F, inner, pull) {
  const lf = new THREE.Group(); lf.position.set(-w / 2 + 0.03, 0, -T / 2); lf.rotation.y = inner ? 1.45 : 0; g.add(lf);
  lf.add(at(box(w - 0.06, h.y1 - 0.02, 0.06, F.door, { ink: 0.008, mat: 'paint' }), (w - 0.06) / 2, h.y1 / 2, 0));
  if (pull) lf.add(at(box(0.08, 0.3, 0.03, PAL.ink, { mat: 'metal', ink: 0.003 }), w * 0.8 - 0.03, 1.05, 0.05));
}
// the glass: lit at night, a fake room behind it (plan 20 T8: the view goes on into one of our own rooms, picked by the
// room behind this window and the window's seed); by day the curtain or the sky's colour
// plan 23 A2 night: a building built by day kept its windows dark all night (only the old city rebuilt after dark). With
// opts.glow each window that will be lit gets a warm pane just proud of the day glass, gathered into grp.userData.glow
// (towngen bakes it and shows it after dark, NIGHT_GLOWS). A third of the lit panes are cool (tube light), as in any
// real street at night; the mix is the window's own seed, so the same flats are lit every night
function glowPane(g, h, w, hh, z) {
  if (!h.glow) return;
  const m = at(box(w * 0.96, hh * 0.94, 0.01, h.glow, { ink: false, unlit: true }), 0, h.y0 + hh / 2, z + 0.03);
  m.userData.glowPane = true; g.add(m);
}
function pane(b, h, f, w, hh, z, col) {
  // plan 20 T8: a lit window shows its room lamp-lit; by day a bare window (no curtain) shows it dim behind the sky's glint
  const mode = h.core ? 0 : h.lit ? 1 : !h.night && !h.curtain ? 2 : 0;
  if (!mode) return at(box(w, hh, 0.02, h.lit ? '#F7D774' : col, { ink: false, unlit: true }), 0, h.y0 + hh / 2, z);
  // someone may be in a room people stay in (not a bathroom, hall or store): the pane's own number picks who and where
  const key = `fake${f}:${h.ci}:${Math.round(h.t0 * 10)}`, stay = !['bathroom', 'toilet', 'hall', 'lobby', 'store'].includes(h.room);
  const m = fakePane(w, hh, h.y0, fakeCell(h.room, childSeed(b.seed, key)), mode, stay ? 1 + rng(childSeed(b.seed, key + ':who')).int(0, WHO - 1) : 0); m.position.z = z + 0.011; return m;
}
// a public building's windows wear the sun hood of the years it was built (civicface FACE year), so a front reads as
// its decade from across the street: a moulded drip on brackets before the forties, a deep slab boxed in by side fins
// through the fifties and sixties, a thin plain slab after
const HOOD = { drip: { d: 0.2, t: 0.14, bw: 0.1, bh: 0.22 }, box: { d: 0.6, t: 0.08, fin: 0.08 }, slab: { d: 0.45, t: 0.07 }, lift: 0.12, over: 0.15, conc: '#C9C2B0' };
function hood(g, b, h, w, o, F, fw = 0, fh = 0) {                 // fw, fh: the window's own frame (a concrete surround) it stands clear of
  const yr = FACE[b.program]?.year; if (!yr) return;
  const top = h.y1 + HOOD.lift + fh, over = HOOD.over + fw, B = (bw, bh, bd, c, x, y, z) => g.add(at(box(bw, bh, bd, c, { mat: 'concrete', ink: 0.006 }), x, y, z));
  if (yr < 1945) {
    const H = HOOD.drip; B(w + 2 * over + H.bw, H.t, H.d, F.trim, 0, top, o + H.d / 2);
    for (const sx of [-1, 1]) B(H.bw, H.bh, H.d * 0.8, F.trim, sx * (w / 2 + over), top - H.t / 2 - H.bh / 2, o + H.d * 0.4);
  } else if (yr < 1970) {
    const H = HOOD.box, lo = h.y0 - HOOD.lift - fh; B(w + 2 * over, H.t, H.d, HOOD.conc, 0, top, o + H.d / 2);
    for (const sx of [-1, 1]) B(H.fin, top - lo, H.d, HOOD.conc, sx * (w / 2 + over - H.fin / 2), (top + lo) / 2, o + H.d / 2);
  } else { const H = HOOD.slab; B(w + 2 * over, H.t, H.d, HOOD.conc, 0, top, o + H.d / 2); }
}
function windowDressing(grp, b, sd, h, y, r, F, f, inner) {
  const w = h.t1 - h.t0, hh = h.y1 - h.y0, mid = (h.t0 + h.t1) / 2;
  const g = new THREE.Group(), p = sd.P(mid, 0); g.position.set(p.x, y, p.z); g.rotation.y = sd.ry; grp.add(g);
  const o = SKIN;                                                       // outer face of the skin
  if (F.style === 'brutalist') return brutWindow(g, b, h, F, f, inner);
  if (h.kind === 'door') {                                              // the street door of the stair core, with a canopy
    if (!inner || h.core) {                                            // a flat's own door: its room builds the leaf
      // from the street it is shut; built for the inside (he just came through it) it stands open into the lobby, so the
      // lens can follow him in through the doorway
      streetLeaf(g, w, h, F, inner || h.ajar, true);   // a walk-in building (opts.hollow): its door stands open, the rooms stream in behind
    }
    for (const [x, yy, bw, bh] of [[0, h.y1 + 0.04, w + 0.16, 0.08], [-w / 2 - 0.04, h.y1 / 2, 0.08, h.y1], [w / 2 + 0.04, h.y1 / 2, 0.08, h.y1]])
      g.add(at(box(bw, bh, 0.05, F.trim, { mat: 'paint', ink: 0.005 }), x, yy, o + 0.025));
    g.add(at(box(w + 0.8, 0.1, 0.9, F.trim, { mat: 'concrete', ink: 0.008 }), 0, h.y1 + 0.25, o + 0.45));
    g.add(at(box(w + 0.6, 0.15, 0.6, '#8C8577', { mat: 'concrete', ink: 0.006 }), 0, -0.05, o + 0.3));
    return;
  }
  if (!inner) { g.add(pane(b, h, f, w, hh, -T / 2 - SKIN / 2, h.curtain || '#CFE3F7')); glowPane(g, h, w, hh, -T / 2 - SKIN / 2); }
  for (const [x, yy, bw, bh] of [[0, h.y1 + 0.04, w + 0.16, 0.08], [-w / 2 - 0.04, h.y0 + hh / 2, 0.08, hh], [w / 2 + 0.04, h.y0 + hh / 2, 0.08, hh]])
    g.add(at(box(bw, bh, 0.05, F.trim, { mat: 'paint', ink: 0.005 }), x, yy, o + 0.025));
  g.add(at(box(w + 0.2, 0.06, 0.14, F.trim, { mat: 'paint', ink: 0.005 }), 0, h.y0 - 0.03, o + 0.07));   // sill
  if (inner) return;
  if (b.program && !h.core) hood(g, b, h, w, o, F);
  // things outside some windows: stacked balconies on the front, AC boxes, flower boxes
  const cr = rng(childSeed(b.seed, `w${h.ci}:${Math.round(h.t0 * 10)}`));          // per column: the same every floor
  const fr2 = r;
  if (sd.ry === 0 && f > 0 && (h.room === 'living' || h.room === 'bedroom') && cr.f() < F.balcony) {
    const bw = w + 0.6, bd = 1.0;
    g.add(at(box(bw, 0.12, bd, '#C9C2B0', { mat: 'concrete', ink: 0.008 }), 0, -0.06, o + bd / 2));
    if (cr.chance(0.5)) {                                                                                       // solid parapet, three sides
      g.add(at(box(bw, 0.9, 0.06, F.trim, { mat: 'steel', ink: 0.008 }), 0, 0.45, o + bd - 0.03));
      for (const sx of [-1, 1]) g.add(at(box(0.06, 0.9, bd - 0.06, F.trim, { mat: 'steel', ink: 0.008 }), sx * (bw / 2 - 0.03), 0.45, o + (bd - 0.06) / 2));
    } else {                                                                                                    // rail and balusters, three sides
      const n = Math.round(bw / 0.14), m = Math.round(bd / 0.14);
      g.add(at(box(bw, 0.05, 0.05, PAL.ink, { mat: 'steel', ink: 0.003 }), 0, 0.95, o + bd - 0.03));
      for (let k = 0; k <= n; k++) g.add(at(box(0.02, 0.9, 0.02, PAL.ink, { mat: 'steel', ink: false }), -bw / 2 + k * bw / n, 0.45, o + bd - 0.03));
      for (const sx of [-1, 1]) {
        g.add(at(box(0.05, 0.05, bd, PAL.ink, { mat: 'steel', ink: 0.003 }), sx * (bw / 2 - 0.025), 0.95, o + bd / 2));
        for (let k = 1; k < m; k++) g.add(at(box(0.02, 0.9, 0.02, PAL.ink, { mat: 'steel', ink: false }), sx * (bw / 2 - 0.025), 0.45, o + k * bd / m));
      }
    }
    if (fr2.chance(0.5)) g.add(at(cyl(0.14, 0.11, 0.26, fr2.pick(['#C8553D', PAL.white, PAL.teal]), { mat: 'clay', ink: 0.004 }), fr2.range(-bw / 2 + 0.2, bw / 2 - 0.2), 0.13, o + 0.3));
    if (fr2.chance(0.3)) g.add(at(box(0.5, 0.5, 0.5, fr2.pick(['#5FBF7A', PAL.green]), { ink: 0.005, mat: 'leaf' }), fr2.range(-bw / 2 + 0.3, bw / 2 - 0.3), 0.35, o + 0.4));
  } else if (fr2.f() < F.ac && h.room !== 'bathroom') {
    const sx = fr2.pick([-1, 1]);
    g.add(at(box(0.8, 0.55, 0.32, '#E8E6DF', { ink: 0.006, mat: 'metal' }), sx * (w / 2 + 0.55), h.y0 + 0.2, o + 0.16));
    const fan = at(cyl(0.2, 0.2, 0.02, '#8C8577', { mat: 'metal', ink: 0.003 }), sx * (w / 2 + 0.55) + 0.1, h.y0 + 0.22, o + 0.33); fan.rotation.x = Math.PI / 2; g.add(fan);
  } else if (h.y0 > 0.7 && fr2.chance(0.15)) {
    g.add(at(box(w, 0.2, 0.22, fr2.pick(['#C8553D', '#8C5A3C', F.trim]), { mat: 'paint', ink: 0.005 }), 0, h.y0 - 0.16, o + 0.13));
    for (let k = 0; k < 4; k++) g.add(at(box(0.18, 0.16, 0.16, fr2.pick([PAL.red, PAL.mag, '#5FBF7A', '#F4D35E']), { ink: 0.003, mat: 'leaf' }), -w / 2 + (k + 0.5) * w / 4, h.y0 + 0.02, o + 0.13));
  }
}

// brutalist: a deep concrete reveal round each window, dark frames with mullions, cantilevered balconies with solid
// parapets on the front, a thick concrete canopy over doors. g is the hole's group: x along the wall, z outward.
function brutWindow(g, b, h, F, f, inner) {
  const w = h.t1 - h.t0, hh = h.y1 - h.y0, o = SKIN, R = F.reveal, k = 0.16, C = F.trim;
  if (h.kind === 'door') {
    if (!inner || h.core) streetLeaf(g, w, h, F, inner || h.ajar, false);
    for (const sx of [-1, 1]) g.add(at(box(k, h.y1, R, C, { mat: 'concrete', ink: 0.006 }), sx * (w / 2 + k / 2), h.y1 / 2, o + R / 2));
    g.add(at(box(w + 1.8, 0.28, 1.5, C, { mat: 'concrete', ink: 0.01 }), 0, h.y1 + 0.14, o + 0.75));
    g.add(at(box(w + 0.6, 0.15, 0.9, '#8C8577', { mat: 'concrete', ink: 0.006 }), 0, -0.05, o + 0.45));
    return;
  }
  const z = -T / 2 - SKIN / 2;
  if (!inner) {
    g.add(pane(b, h, f, w, hh, z, h.curtain || '#8FA6B4')); glowPane(g, h, w, hh, z);
    const fb = 0.05, n = Math.max(0, Math.round(w / 0.9) - 1);
    for (const [x, yy, bw, bh] of [[0, h.y1 - fb / 2, w, fb], [0, h.y0 + fb / 2, w, fb], [-w / 2 + fb / 2, h.y0 + hh / 2, fb, hh], [w / 2 - fb / 2, h.y0 + hh / 2, fb, hh]])
      g.add(at(box(bw, bh, 0.06, F.frame, { mat: 'paint', ink: false }), x, yy, z + 0.03));
    for (let i = 1; i <= n; i++) g.add(at(box(fb, hh, 0.06, F.frame, { mat: 'paint', ink: false }), -w / 2 + i * w / (n + 1), h.y0 + hh / 2, z + 0.03));
    if (hh > 1.5) g.add(at(box(w, fb, 0.06, F.frame, { mat: 'paint', ink: false }), 0, h.y0 + hh * 0.72, z + 0.03));
  }
  g.add(at(box(w + 2 * k, k, R, C, { mat: 'concrete', ink: 0.006 }), 0, h.y1 + k / 2, o + R / 2));                    // lintel
  g.add(at(box(w + 2 * k, k, R + 0.04, C, { mat: 'concrete', ink: 0.006 }), 0, h.y0 - k / 2, o + (R + 0.04) / 2));   // sill, a lip proud
  for (const sx of [-1, 1]) g.add(at(box(k, hh, R, C, { mat: 'concrete', ink: 0.006 }), sx * (w / 2 + k / 2), h.y0 + hh / 2, o + R / 2));
  if (!inner && b.program && !h.core) hood(g, b, h, w, o, F, k, k);
  const Q = b.quirks, qr = rng(childSeed(b.seed, `q${f}:${h.ci}:${Math.round(h.t0 * 10)}`));   // per window, per floor
  const balc = !(inner || h.core || F.balcony !== 'box' || f === 0 || g.rotation.y !== 0 || h.room === 'bathroom') && rng(childSeed(b.seed, `w${h.ci}:${Math.round(h.t0 * 10)}`)).f() < F.balconyChance;
  if (Q && !h.core && qr.chance(Q.stain)) {                                        // rain streaks down from the sill
    const sw = w * qr.range(0.25, 0.9), sl = qr.range(0.5, Math.min(2.4, h.y0 + b.FH - 0.6));
    g.add(at(box(sw, sl, 0.01, '#' + new THREE.Color(F.a).multiplyScalar(qr.range(0.6, 0.8)).getHexString(), { mat: 'plaster', ink: false }), qr.range(-0.2, 0.2) * (w - sw), h.y0 - k - sl / 2, o + 0.006));
  }
  if (Q && !h.core && !balc && f > 0 && qr.chance(Q.ac)) {                          // a split-AC box on a bracket under the window
    const ax = qr.range(-0.3, 0.3) * w, ay = h.y0 - k - 0.5;
    g.add(at(box(0.8, 0.55, 0.3, qr.pick(['#E8E6DF', '#D8D6CF', '#BDBAB0']), { ink: 0.006, mat: 'metal' }), ax, ay, o + 0.2));
    g.add(at(box(0.5, 0.42, 0.02, '#4A4650', { mat: 'steel', ink: false }), ax + 0.1, ay, o + 0.36));
    g.add(at(box(0.9, 0.04, 0.38, '#5A5660', { mat: 'concrete', ink: false }), ax, ay - 0.3, o + 0.2));
  }
  if (!balc) return;
  const cr = rng(childSeed(b.seed, `w${h.ci}:${Math.round(h.t0 * 10)}`)); cr.f();   // per column: the same every floor
  const bw = w + 1.2, bd = F.bd, pc = F.panelAccent ? parapet(F, f, h.ci, b.floors) : C;
  g.add(at(box(bw, 0.2, bd, C, { mat: 'concrete', ink: 0.008 }), 0, -0.1, o + bd / 2));
  g.add(at(box(bw, 1.05, 0.14, pc, { mat: 'steel', ink: 0.008 }), 0, 0.525, o + bd - 0.07));
  for (const sx of [-1, 1]) g.add(at(box(0.14, 1.05, bd - 0.14, C, { mat: 'concrete', ink: 0.008 }), sx * (bw / 2 - 0.07), 0.525, o + (bd - 0.14) / 2));
  if (cr.chance(0.4)) for (let i = 0; i < 3; i++) g.add(at(box(0.36, 0.3, 0.3, cr.pick(['#5FBF7A', '#4E8F5A', '#7FAF5A']), { ink: 0.004, mat: 'leaf' }), -bw / 2 + (i + 0.5) * bw / 3, 1.2, o + bd - 0.2));
  if (Q && qr.chance(Q.enclose)) {                         // this flat closed its balcony in
    const top = b.FH - SLAB - 0.05, eh = top - 1.05, kind2 = qr.weighted({ grille: 3, glass: 2, sheet: 1 }), ey = 1.05 + eh / 2, ez = o + bd - 0.07;
    if (kind2 === 'glass') { g.add(at(box(bw - 0.1, eh, 0.03, qr.pick(['#8FB4C4', '#9FC0B8', '#7E98B0']), { mat: 'glass', ink: false, unlit: true }), 0, ey, ez)); for (let x = -bw / 2 + 0.05; x <= bw / 2; x += bw / Math.max(2, Math.round(bw / 0.9))) g.add(at(box(0.05, eh, 0.06, qr.pick(['#E8E6DF', '#2B2B2E', '#8C8577']), { mat: 'steel', ink: false }), x, ey, ez)); }
    else if (kind2 === 'sheet') g.add(at(box(bw - 0.1, eh * qr.range(0.5, 1), 0.03, qr.pick(['#2E5C8A', '#3F7A5A', '#8FA6B4', '#C8553D']), { mat: 'steel', ink: 0.004 }), 0, 1.05 + eh * 0.25, ez));
    else { const gc = qr.pick(['#2B2B2E', '#3F7A5A', '#2E5C8A', '#E8E6DF']); for (let x = -bw / 2 + 0.06; x < bw / 2; x += 0.13) g.add(at(box(0.025, eh, 0.025, gc, { mat: 'steel', ink: false }), x, ey, ez)); for (const yy of [1.1, 1.05 + eh * 0.5, top - 0.03]) g.add(at(box(bw - 0.1, 0.04, 0.04, gc, { mat: 'steel', ink: false }), 0, yy, ez)); }
  }
}
// building-level quirks: repainted flats (over the skin, holes kept), downpipes, a room built on the roof, a dish
function buildQuirks(grp, b, F, opts) {
  const Q = b.quirks; if (!Q) return;
  const sd = side(b, 'S'), top = b.floors * b.FH;
  for (const p of Q.repaint) {
    const c = b.cols[p.ci]; if (!c) continue;
    const fin = finish(F.kind === 'board' || F.kind === 'panel' ? 'plaster' : F.kind, p.col, p.col, p.seed);
    const ta = sd.T(c.x0 - T / 2, 0), tb = sd.T(c.x1 + T / 2, 0), t0 = Math.min(ta, tb), len = Math.abs(tb - ta);
    for (let f = p.f0; f <= p.f1; f++) {
      const hs = holes(b, 'S', f, opts.shopCols).filter(h => h.t1 > t0 && h.t0 < t0 + len).map(h => ({ ...h, t0: Math.max(0, h.t0 - t0), t1: Math.min(len, h.t1 - t0) }));
      strip(grp, { ry: sd.ry, P: (t, o) => sd.P(t0 + t, o) }, len, f * b.FH, f * b.FH + b.H, hs, fin, 0.012, SKIN);
    }
  }
  for (const p of Q.pipes) {
    const c = b.cols[p.ci]; if (!c) continue;
    const t = sd.T(p.off > 0 ? c.x1 - p.off : c.x0 - p.off, 0), q2 = sd.P(Math.min(sd.len - 0.1, Math.max(0.1, t)), SKIN + 0.07);
    grp.add(at(cyl(0.045, 0.045, top + 0.2, p.col, { mat: 'steel', ink: 0.004 }, 6), q2.x, (top + 0.2) / 2 + 0.02, q2.z));
    for (let y = 1.2; y < top; y += b.FH) grp.add(at(box(0.14, 0.05, 0.1, p.col, { mat: 'steel', ink: false }), q2.x, y, q2.z));
  }
  weather(grp, b, F, opts);
  if (b.roof !== 'flat') return;
  const y = top;
  if (Q.addOn) {                                                                   // the extra room on the roof
    const A = Q.addOn, fin = finish(A.wall, A.col, A.col, A.seed);
    grp.add(at(tiledBox(A.w, A.h, A.d, fin.tex, fin.tile, { ink: 0.01 }), A.x, y + A.h / 2, A.z));
    grp.add(at(box(0.9, 1.0, 0.04, '#1E1A2E', { ink: 0.004, unlit: true }), A.x + A.w * 0.2, y + 1.5, A.z + A.d / 2 + 0.02));
    grp.add(at(box(0.85, 2.0, 0.04, '#5A4A3A', { mat: 'wood', ink: 0.004 }), A.x - A.w * 0.25, y + 1.0, A.z + A.d / 2 + 0.02));
    const rf = box(A.w + 0.5, 0.05, A.d + 0.5, A.roof, { ink: 0.006, mat: 'metal' }); rf.position.set(A.x, y + A.h + 0.15, A.z); rf.rotation.x = A.tin ? 0.08 : 0; grp.add(rf);
  }
  if (Q.dish) { const d = cyl(0.42, 0.06, 0.18, '#E8E6DF', { mat: 'metal', ink: 0.004 }, 14); d.position.set(b.x1 - 1.2, y + F.attic + 0.5, b.z1 - 0.6); d.rotation.x = -1.0; grp.add(d); }
}
// what the rains leave on a plastered front (refs: research/open-world/design/refs/streets.md, "buildings"): dark streaks
// run down from the roof's edge where water spills over it, between the windows of the top floor, and the foot of every
// open side is splashed and soiled to knee height, broken only where a door stands. Its own seed, so the plan is untouched
const SOIL = { streak: [0.5, 2.6], gap: [1.6, 4.5], foot: [0.3, 0.65], dark: [0.62, 0.8] };   // [S: a shape] metres; how much darker than the wall
function weather(grp, b, F, opts) {
  const r = rng(childSeed(b.seed, 'weather')), top = b.floors * b.FH, tint = k => '#' + new THREE.Color(F.a).multiplyScalar(k).getHexString();
  for (const s of ['S', 'N', 'E', 'W']) {
    if (b.party.includes(s)) continue;
    const sd = side(b, s), up = holes(b, s, b.floors - 1, opts.shopCols), dn = holes(b, s, 0, opts.shopCols).filter(h => (h.y0 ?? 0) < SOIL.foot[1]);
    const free = (t, w, list) => !list.some(h => t + w / 2 > h.t0 - 0.1 && t - w / 2 < h.t1 + 0.1);
    for (let t = r.range(0.4, 1.2); t < sd.len - 0.4; t += r.range(...SOIL.gap)) {   // streaks from the roof edge
      const w = r.range(0.15, 0.6), len = Math.min(b.FH * 1.1, r.range(...SOIL.streak));
      if (!free(t, w, up)) continue;
      const p = sd.P(t, SKIN + 0.008), m = box(w, len, 0.01, tint(r.range(...SOIL.dark)), { mat: 'plaster', ink: false }); m.position.set(p.x, top - len / 2, p.z); m.rotation.y = sd.ry; grp.add(m);
    }
    const fh = r.range(...SOIL.foot), col = tint(r.range(SOIL.dark[0] + 0.05, SOIL.dark[1] + 0.05));   // the splash band, in runs between doors
    const cuts = dn.map(h => [h.t0, h.t1]).sort((a, c) => a[0] - c[0]); let t0 = 0;
    for (const [a, c] of [...cuts, [sd.len, sd.len]]) {
      if (a - t0 > 0.3) { const p = sd.P((t0 + a) / 2, SKIN + 0.009), m = box(a - t0, fh, 0.01, col, { mat: 'plaster', ink: false }); m.position.set(p.x, fh / 2, p.z); m.rotation.y = sd.ry; grp.add(m); }
      t0 = Math.max(t0, c);
    }
  }
}
// a band all round the building (slab edge, attic): front and back run past the corners, party sides stay flush
function concreteRing(grp, b, y0, hgt, out, fin) {
  const X0 = b.x0 - T, X1 = b.x1 + T, Z0 = b.z0 - T, Z1 = b.z1 + T, e = SKIN + out;
  const eW = b.party.includes('W') ? SKIN : e, eE = b.party.includes('E') ? SKIN : e;
  for (const sz of [-1, 1]) grp.add(at(tiledBox(X1 - X0 + eW + eE, hgt, e, fin.tex, fin.tile, { ink: 0.01 }), (X0 - eW + X1 + eE) / 2, y0 + hgt / 2, sz > 0 ? Z1 + e / 2 : Z0 - e / 2));
  if (!b.party.includes('W')) grp.add(at(tiledBox(e, hgt, Z1 - Z0, fin.tex, fin.tile, { ink: 0.01 }), X0 - e / 2, y0 + hgt / 2, (Z0 + Z1) / 2));
  if (!b.party.includes('E')) grp.add(at(tiledBox(e, hgt, Z1 - Z0, fin.tex, fin.tile, { ink: 0.01 }), X1 + e / 2, y0 + hgt / 2, (Z0 + Z1) / 2));
}
// fins on the front and back at every column joint and both ends; continuous balconies on the front
function brutFront(grp, b, F, fin) {
  fin = finish(F.kind, F.trim, F.trim, F.seed + 1);
  const top = b.floors * b.FH + F.attic, band = F.balcony === 'band' && b.floors > 1;
  const finD = Math.max(F.finD, band ? F.bd + 0.1 : 0), ft = 0.22;
  for (const s of ['S', 'N']) {
    const sd = side(b, s), ts = new Set([ft / 2, sd.len - ft / 2]);
    for (const c of b.cols.slice(1)) ts.add(sd.T(c.x0 - T / 2, 0));
    if (F.fins || (band && s === 'S')) for (const t of ts) {
      const p = sd.P(t, SKIN + finD / 2), m = tiledBox(ft, top - 0.02, finD, fin.tex, fin.tile, { ink: 0.01 });
      m.position.set(p.x, top / 2, p.z); m.rotation.y = sd.ry; grp.add(m);
    }
  }
  if (!band) return;
  const sd = side(b, 'S');
  for (let f = 1; f < b.floors; f++) {
    const pc = F.panelAccent ? parapet(F, f, 0, b.floors) : F.trim;
    const y = f * b.FH, p = sd.P(sd.len / 2, SKIN + F.bd / 2);
    grp.add(at(box(sd.len, 0.2, F.bd, F.trim, { mat: 'concrete', ink: 0.01 }), p.x, y - 0.1, p.z));
    const q2 = sd.P(sd.len / 2, SKIN + F.bd - 0.07);
    grp.add(at(box(sd.len, 1.05, 0.14, pc, { mat: 'steel', ink: 0.01 }), q2.x, y + 0.525, q2.z));
  }
}

// ---------------------------------------------------------------------------------------------------------- core
function buildCore(grp, b, c, f, cut, fin) {
  const { FH, H } = b, y = f * FH, Wc = c.x1 - c.x0, lobby = Math.min(4.2, b.D * 0.42), zs = b.z1 - lobby;   // stairs behind the lobby
  // lobby floor; the stair zone has the flights (none above the top floor)
  grp.add(at(box(Wc + T, 0.1, lobby + T, '#C9C2B0', { mat: 'concrete', ink: 0.008 }), (c.x0 + c.x1) / 2, y - 0.05, b.z1 - lobby / 2 + T / 2));
  // front and back walls of the core (the units' walls stop at their own columns), holed like the skin
  for (const s of ['S', 'N']) {
    const sd = side(b, s), t0 = sd.T(s === 'S' ? c.x0 - T / 2 : c.x1 + T / 2, 0), len = Wc + T;
    const hs = holes(b, s, f).filter(h => h.core).map(h => ({ ...h, t0: h.t0 - t0, t1: h.t1 - t0 }));
    strip(grp, { ry: sd.ry, P: (t, o) => sd.P(t0 + t, o) }, len, y, y + (cut ? Math.min(1.0, H) : H), hs, fin, T, -T);
  }
  if (f === 0) grp.add(at(box(Wc + T, 0.1, zs - b.z0, '#C9C2B0', { mat: 'concrete', ink: 0.008 }), (c.x0 + c.x1) / 2, y - 0.05, (b.z0 + zs) / 2));
  if (f < b.floors - 1 || b.roofAccess) {
    const n = Math.ceil(FH / 2 / 0.18), rise = FH / 2 / n, fw = (Wc - 0.08) / 2, run = Math.min(0.27, (zs - b.z0 - 1.1) / n);
    const land = zs - n * run;                                                 // the half landing at the back
    for (let i = 0; i < n; i++) {
      grp.add(at(box(fw, rise, run, '#D8D2C4', { mat: 'concrete', ink: 0.004 }), c.x0 + fw / 2, y + (i + 0.5) * rise, zs - (i + 0.5) * run));
      grp.add(at(box(fw, rise, run, '#D8D2C4', { mat: 'concrete', ink: 0.004 }), c.x1 - fw / 2, y + FH / 2 + (i + 0.5) * rise, land + (i + 0.5) * run));
    }
    grp.add(at(box(Wc, 0.15, land - b.z0, '#C9C2B0', { mat: 'concrete', ink: 0.006 }), (c.x0 + c.x1) / 2, y + FH / 2 - 0.075, (b.z0 + land) / 2));
    grp.add(at(box(0.06, FH, n * run, '#8C8577', { mat: 'concrete', ink: 0.004 }), (c.x0 + c.x1) / 2, y + FH / 2, zs - n * run / 2));   // the wall between flights
  }
  // side linings over the units' walls: core paint, holes for the flat doors
  const top = cut ? Math.min(1.0, H) : H;
  for (const sideX of ['W', 'E']) {
    const x = sideX === 'W' ? c.x0 : c.x1;
    const sd = { ry: sideX === 'W' ? Math.PI / 2 : -Math.PI / 2, P: (t, o) => ({ x: sideX === 'W' ? x + o : x - o, z: sideX === 'W' ? b.z1 - t : b.z0 + t }) };
    const hs = [];
    for (const u of b.cols) if (u.type === 'unit') for (const m of u.unit0.rooms) for (const o of m.openings) if (o.entrance && Math.abs((sideX === 'W' ? m.rect.x1 + u.ox + T : m.rect.x0 + u.ox - T) - x) < 0.05) {
      const z0 = (o.wall === 'E' ? m.rect.z0 + o.t0 : m.rect.z1 - o.t1) + u.oz, z1 = (o.wall === 'E' ? m.rect.z0 + o.t1 : m.rect.z1 - o.t0) + u.oz;
      hs.push(sideX === 'W' ? { t0: b.z1 - z1, t1: b.z1 - z0, y0: 0, y1: 2.1 } : { t0: z0 - b.z0, t1: z1 - b.z0, y0: 0, y1: 2.1 });
    }
    strip(grp, sd, b.D, y, y + top, hs.sort((p, q2) => p.t0 - q2.t0), fin, 0.02, 0);
  }
}

// one floor's inside in the building frame, for a shell built hollow (opts.hollow): the rooms of every unit column and,
// above the ground floor, the stair core (the shell builds the ground floor's). opts go to buildUnit (detail: false
// leaves the plan 20 layer to the caller, which keeps it unbaked)
export function buildFloorInside(b, f, opts = {}) {
  const grp = new THREE.Group(); grp.name = `inside:${b.kind}:${b.seed}:${f}`;
  const coreFin = finish('plaster', '#E8E6DF', '#FBF8E8', b.seed % 1000 + 1), y = f * b.FH;
  for (const [ci, c] of b.cols.entries()) {
    if (c.type === 'core') { if (f > 0) buildCore(grp, b, c, f, false, coreFin); continue; }
    const u = unitAt(b, f, ci), ug = buildUnit(u, opts); ug.position.set(c.ox, y, c.oz); ug.userData.unit = u; grp.add(ug);
  }
  return grp;
}
// the same, stepped (a generator for the interiors runtime's time slices): yields after the core, each room and inside
// a room whenever the build clock is due
export function* floorInsideSteps(b, f, opts = {}) {
  const grp = new THREE.Group(); grp.name = `inside:${b.kind}:${b.seed}:${f}`;
  const y = f * b.FH;
  for (const [ci, c] of b.cols.entries()) {
    if (c.type === 'core') { if (f > 0) { buildCore(grp, b, c, f, false, finish('plaster', '#E8E6DF', '#FBF8E8', b.seed % 1000 + 1)); yield 'core'; } continue; }
    const u = b.program && f > 0 ? yield* publicFloorSteps(b, f, ci) : f === 0 ? c.unit0 : yield* unitAtSteps(b, f, ci), ug = new THREE.Group(); ug.position.set(c.ox, y, c.oz); ug.userData.unit = u; grp.add(ug);
    yield 'plan';
    for (const m of u.rooms) {
      const rg = yield* buildRoomSteps(m.plan, { half: m.half, detail: opts.detail }); rg.position.set((m.rect.x0 + m.rect.x1) / 2, 0, (m.rect.z0 + m.rect.z1) / 2); rg.userData.room = m; ug.add(rg);
      yield m.type;
    }
  }
  return grp;
}
// the ground floor's doors on the street side, building frame [[x, 0, z], ...], the units' entrances first and the stair core's
// door last (the interiors runtime measures to them)
// plan 21 B3: the same doors with their widths and heights, [x, z, w, h] (the shut leaves and the lock over them)
export function streetDoorSpans(b) {
  const sd = side(b, 'S');
  return holes(b, 'S', 0).filter(h => h.kind === 'door').map(h => { const p = sd.P((h.t0 + h.t1) / 2, 0); return [p.x, p.z, h.t1 - h.t0, (h.y1 ?? 2.3) - (h.y0 ?? 0)]; });
}
export function streetDoors(b) {
  const sd = side(b, 'S');
  return holes(b, 'S', 0).filter(h => h.kind === 'door').sort((p, q) => !!p.core - !!q.core).map(h => { const p = sd.P((h.t0 + h.t1) / 2, 0); return [p.x, 0, p.z]; });
}

// ---------------------------------------------------------------------------------------------------------- roofs
function gableRoof(grp, b, F) {
  const y = b.floors * b.FH - SLAB, ov = 0.45, Wr = b.W + 2 * T + 2 * ov, half = b.D / 2 + T + ov, pitch = 0.55, rise = (b.D / 2 + T) * Math.tan(pitch);
  for (const sz of [-1, 1]) {
    const len = half / Math.cos(pitch), m = box(Wr, 0.14, len, F.roof, { ink: 0.012, mat: 'clay' });
    m.position.set(0, y + (rise - ov * Math.tan(pitch)) / 2 + 0.08, sz * half / 2); m.rotation.x = sz * pitch; grp.add(m);
  }
  // the two gable triangles in facade skin
  const sh = new THREE.Shape();
  sh.moveTo(-b.D / 2 - T - SKIN, 0); sh.lineTo(b.D / 2 + T + SKIN, 0); sh.lineTo(0, rise + 0.05); sh.closePath();
  const geo = new THREE.ExtrudeGeometry(sh, { depth: 0.1, bevelEnabled: false });
  for (const sx of [-1, 1]) {
    const m = geoPart(geo.clone(), F.a, { mat: 'plaster', ink: 0.01 }); m.rotation.y = Math.PI / 2; m.position.set(sx > 0 ? b.x1 + T + SKIN - 0.1 : b.x0 - T - SKIN, y, 0); grp.add(m);
  }
  grp.add(at(box(Wr, 0.1, 0.1, F.trim, { mat: 'concrete', ink: 0.006 }), 0, y + rise + 0.16, 0));
}
// 35 buildings r4 (Look): what a flat roof is finished in, seen from the street and the next roof up. The bare slab
// takes a cover: tar felt (dark, the common one) or broken white tiles (laid to keep the top floor cool), patched
// where it leaked; a home's roof has a washing line between two posts, since that is where its washing dries
export const COVER = { tar: '#5B5852', tile: '#E3DFD4', patchTar: '#46443F', patchTile: '#CFCABD', edge: 0.35, h: 0.03 };
const LINE = { post: 1.7, sag: 0.12, cloth: ['#C8553D', '#2E5C8A', '#E8E2C8', '#6E8B5A', '#D9A441', '#7A4A6E'] };
function roofCover(grp, b, y, r) {
  const tile = r.chance(0.35), w = b.W + 2 * T - 2 * COVER.edge, d = b.D + 2 * T - 2 * COVER.edge;
  grp.add(at(box(w, COVER.h, d, tile ? COVER.tile : COVER.tar, { mat: tile ? 'glaze' : 'asphalt', ink: 0.004 }), 0, y + COVER.h / 2, 0));
  for (let k = r.int(1, 4); k > 0; k--) {                                         // repairs: a square laid over a leak
    const pw = r.range(0.8, Math.min(3, w * 0.4)), pd = r.range(0.8, Math.min(3, d * 0.4));
    grp.add(at(box(pw, COVER.h, pd, tile ? COVER.patchTile : COVER.patchTar, { mat: tile ? 'glaze' : 'asphalt', ink: 0.003 }), r.range(-w / 2 + pw / 2, w / 2 - pw / 2), y + COVER.h * 1.5, r.range(-d / 2 + pd / 2, d / 2 - pd / 2), r.range(-0.2, 0.2)));
  }
  // the line runs along the front, clear of the stair cabins (behind the lobby line) and of a room built on the roof
  const zs = b.z1 - Math.min(4.2, b.D * 0.42), A = b.quirks?.addOn;
  if (b.program || !r.chance(0.6) || b.z1 - zs < 1.6) return;                     // a public roof dries no one's washing
  const zl = r.range(zs + 0.7, b.z1 - 0.7);
  let x0 = -w / 2 + 0.8, x1 = w / 2 - 0.8;
  if (A && A.z + A.d / 2 > zl - 0.4) { if (A.x < 0) x0 = Math.max(x0, A.x + A.w / 2 + 0.6); else x1 = Math.min(x1, A.x - A.w / 2 - 0.6); }
  const len = x1 - x0; if (len < 3) return;
  for (const x of [x0, x1]) grp.add(at(box(0.06, LINE.post, 0.06, PAL.ink, { mat: 'steel', ink: false }), x, y + LINE.post / 2, zl));
  grp.add(at(box(len, 0.012, 0.012, PAL.ink, { mat: 'steel', ink: false }), (x0 + x1) / 2, y + LINE.post - LINE.sag, zl));
  for (let x = x0 + r.range(0.3, 0.8); x < x1 - 0.5; x += r.range(0.6, 1.4)) {   // what hangs on it today
    const cw = r.range(0.35, 0.9), ch = r.range(0.4, 1.0);
    grp.add(at(box(cw, ch, 0.01, r.pick(LINE.cloth), { mat: 'fabric', ink: 0.003 }), x + cw / 2, y + LINE.post - LINE.sag - ch / 2, zl));
  }
}
// the stair bulkhead's height over the roof slab: a door and its lintel (CABIN.h); a public building's stands that clear
// of its tall parapet (attic) too, so the skyline steps up over the stair from across the street (civicface.js bands it)
export const CABIN = { h: 2.4, clear: 1.6 };
export const cabinH = b => b.program && b.style === 'brutalist' ? Math.max(CABIN.h, (b.facade?.attic || 0) + CABIN.clear) : CABIN.h;
function flatRoof(grp, b, F, fin, r) {
  const y = b.floors * b.FH - SLAB;
  grp.add(at(box(b.W + 2 * T + 2 * SKIN, SLAB, b.D + 2 * T + 2 * SKIN, '#C9C2B0', { mat: 'concrete', ink: 0.01 }), 0, y + SLAB / 2, 0));
  roofCover(grp, b, y + SLAB, r.child('cover'));
  if (F.style === 'brutalist') concreteRing(grp, b, y, SLAB + F.attic, F.edge + F.atticOv, fin);
  else for (const s of ['N', 'E', 'S', 'W']) { const sd = side(b, s); strip(grp, sd, sd.len, y + SLAB, y + SLAB + 0.9, [], fin, 0.15, -0.15); }
  const cores = b.cols.filter(c => c.type === 'core');
  const bh = cabinH(b);
  for (const core of cores) {                                                                  // stair bulkhead + door to the roof
    const zs = b.z1 - Math.min(4.2, b.D * 0.42), cw = core.x1 - core.x0 + 2 * T, cd = zs - b.z0 + 2 * T;
    grp.add(at(box(cw, bh, cd, F.a, { mat: 'plaster', ink: 0.01 }), (core.x0 + core.x1) / 2, y + SLAB + bh / 2, (b.z0 + zs) / 2));
    grp.add(at(box(0.8, 2.0, 0.05, F.door, { mat: 'paint', ink: 0.006 }), (core.x0 + core.x1) / 2, y + SLAB + 1.0, zs + T + 0.03));
    if (F.tank) {                                                              // a water tank on legs, wood or plastic
      const wood = r.chance(0.2), tx = (core.x0 + core.x1) / 2, tz = (b.z0 + zs) / 2, ty = y + SLAB + bh;
      for (const [lx, lz] of [[-0.6, -0.6], [0.6, -0.6], [-0.6, 0.6], [0.6, 0.6]]) grp.add(at(box(0.08, 0.8, 0.08, PAL.ink, { mat: 'steel', ink: false }), tx + lx, ty + 0.4, tz + lz));
      grp.add(at(cyl(0.85, 0.85, 1.4, wood ? '#8C5A3C' : PAL.ink, { ink: 0.01, mat: wood ? 'wood' : 'plastic' }), tx, ty + 1.5, tz));
      if (wood) grp.add(at(cyl(0.15, 0.95, 0.5, '#8C5A3C', { mat: 'wood', ink: 0.008 }), tx, ty + 2.45, tz));
    }
  }
  for (let k = 0; k < r.int(0, 3); k++) {                                    // rooftop clutter: AC condensers, vents
    const x = r.range(b.x0 + 0.8, b.x1 - 0.8), z = r.range(b.z0 + 0.8, b.z1 - 0.8);
    if (cores.some(c => x > c.x0 - 0.8 && x < c.x1 + 0.8)) continue;
    grp.add(at(box(1.0, 0.7, 0.6, '#E8E6DF', { ink: 0.008, mat: 'metal' }), x, y + SLAB + 0.35, z, r.pick([0, Math.PI / 2])));
  }
}

// the lid of a closed cell on floor f: the next floor's slab over every unit and the lobby (the ceiling), and over the
// stair zone the stairwell one floor further up (its walls and flights, so the flight he climbs leads somewhere), capped
function cellLid(grp, b, f, coreFin, fin) {
  const y = (f + 1) * b.FH;
  for (const s of ['N', 'E', 'S', 'W']) { const sd = side(b, s); strip(grp, sd, sd.len, y - SLAB, y, [], fin, SKIN, 0); }   // the skin's band at the slab, all round
  for (const c of b.cols) {
    if (c.type === 'core') {
      const lobby = Math.min(4.2, b.D * 0.42), up = f < b.floors - 1 || b.roofAccess, top = up ? y + b.FH : y;
      grp.add(at(box(c.x1 - c.x0 + T, SLAB - 0.1, lobby + T, '#E2DCCD', { mat: 'concrete', ink: 0.006 }), (c.x0 + c.x1) / 2, y - 0.1 - (SLAB - 0.1) / 2, b.z1 - lobby / 2 + T / 2));
      if (up && f + 1 < b.floors) buildCore(grp, b, c, f + 1, false, coreFin);
      else if (up) for (const s of ['S', 'N']) { const sd = side(b, s), t0 = sd.T(s === 'S' ? c.x0 - T / 2 : c.x1 + T / 2, 0); strip(grp, { ry: sd.ry, P: (t, o) => sd.P(t0 + t, o) }, c.x1 - c.x0 + T, y, top, [], coreFin, T, -T); }
      if (up) for (const x of [c.x0, c.x1]) grp.add(at(box(T, b.FH + SLAB, b.D, '#E2DCCD', { mat: 'plaster', ink: 0.006 }), x, y + (b.FH - SLAB) / 2, 0));   // the shaft's sides above the units' walls, down through the slab
      grp.add(at(box(c.x1 - c.x0 + 2 * T, SLAB, b.D - lobby + T, '#E2DCCD', { mat: 'concrete', ink: 0.006 }), (c.x0 + c.x1) / 2, top - 0.1 + SLAB / 2, b.z0 + (b.D - lobby) / 2));
    } else grp.add(at(box(c.x1 - c.x0 + 2 * T, SLAB - 0.1, b.D + 2 * T, '#E2DCCD', { mat: 'concrete', ink: 0.006 }), (c.x0 + c.x1) / 2, y - 0.1 - (SLAB - 0.1) / 2, 0));
  }
}

// ---------------------------------------------------------------------------------------------------------- build
// opts.interiors: 'none' (facade only, for streets) | 'all' | n (floors 0..n with interiors, floor n cut low, nothing above)
// opts.cell (with interiors: n): floor n is a closed room instead of a cutaway (plan 12 step 2): full walls, the slab
// above as its ceiling, and the stairwell walled one floor further and capped, so nothing outside shows but through
// windows and doors
export function buildBuilding(b, opts = {}) { const it = buildBuildingSteps(b, opts); let s; while (!(s = it.next()).done); return s.value; }
// the same, stepped: a tower's shell is thousands of parts (one took up to 120 ms whole); it hands on a floor's side at a
// time when the build clock says so (the same parts, in the same order)
export function* buildBuildingSteps(b, opts = {}) {
  const grp = new THREE.Group(); grp.name = `building:${b.kind}:${b.seed}`;
  const r = rng(childSeed(b.seed, 'build')), F = b.facade;
  const fin = finish(F.kind, F.a, F.b, F.seed), bfin = F.base ? finish(F.base.kind, F.base.a, '#FBF8E8', F.base.seed) : fin;
  const inter = opts.interiors ?? 'none', cutAt = typeof inter === 'number' ? inter : null;
  const top = cutAt != null ? cutAt : b.floors - 1, cell = cutAt != null && !!opts.cell;
  const coreFin = finish('plaster', '#E8E6DF', '#FBF8E8', b.seed % 1000 + 1);
  const night = !!opts.night, gr = rng(childSeed(b.seed, 'glow'));
  // plinth
  grp.add(at(box(b.W + 2 * T + 2 * SKIN + 0.3, 0.45, b.D + 2 * T + 2 * SKIN + 0.3, '#8C8577', { mat: 'concrete', ink: 0.01 }), 0, -0.3, 0));
  const wl = {};                                                         // Block N: lit windows of the low floors, one soft light per side
  for (let f = 0; f <= top; f++) {
    if (f && due()) yield 'shell';
    const y = f * b.FH, cut = f === cutAt && !cell, wallTop = cut ? 1.0 : b.H, withIn = inter === 'all' || (cutAt != null && f <= cutAt);
    // slab under the floor (not over the stair zone)
    if (f > 0) {
      for (const c of b.cols) {
        if (c.type === 'core') { const lobby = Math.min(4.2, b.D * 0.42); grp.add(at(box(c.x1 - c.x0 + T, SLAB - 0.1, lobby + T, '#C9C2B0', { mat: 'concrete', ink: 0.006 }), (c.x0 + c.x1) / 2, y - 0.1 - (SLAB - 0.1) / 2, b.z1 - lobby / 2 + T / 2)); }
        else grp.add(at(box(c.x1 - c.x0 + 2 * T, SLAB - 0.1, b.D + 2 * T, '#C9C2B0', { mat: 'concrete', ink: 0.006 }), (c.x0 + c.x1) / 2, y - 0.1 - (SLAB - 0.1) / 2, 0));
      }
    }
    // skin on every side; slab band between floors (brutalist: a projecting slab edge all round)
    if (f > 0 && F.style === 'brutalist') concreteRing(grp, b, y - SLAB, SLAB, F.edge, finish(F.kind, F.trim, F.trim, F.seed + 1));
    for (const s of ['N', 'E', 'S', 'W']) {
      const sd = side(b, s), hs = holes(b, s, f, opts.shopCols).map(h => ({ ...h, night, ajar: !!opts.hollow && f === 0, lit: night && r.chance(0.55), glow: opts.glow && !h.core && h.kind === 'window' && gr.chance(0.42) ? (gr.chance(0.33) ? '#DCEBFF' : gr.pick(['#F7D774', '#FFC86B', '#F9E1A0'])) : null, curtain: !night && r.chance(0.3) ? r.pick(F.style === 'brutalist' ? ['#E8E2D0', '#D8C8A8', '#B9C4C9', '#C9B8A0'] : ['#F7A39F', '#E2B07A', '#B8B5F0', '#9FC9C0', '#FBF8E8']) : null }));
      if (f <= 2 && !cut) for (const h of hs) if ((h.lit || h.glow) && h.kind !== 'shop') {
        const p = sd.P((h.t0 + h.t1) / 2, 1.2), a = wl[s] ||= { x: 0, y: 0, z: 0, n: 0 };
        a.x += p.x; a.z += p.z; a.y += y + (h.y0 + h.y1) / 2; a.n++;
      }
      const skin = f === 0 && F.base ? bfin : fin;
      strip(grp, sd, sd.len, y, y + wallTop, hs, skin, SKIN, 0);
      if (f > 0 && F.style !== 'brutalist') strip(grp, sd, sd.len, y - SLAB, y, [], F.band ? finish('plaster', F.band, F.band, 7) : skin, SKIN + (F.band ? 0.03 : 0), 0);
      if (cut) continue;
      for (const h of hs) if (!(f === 0 && s === 'S' && opts.shopCols?.includes(h.ci))) if (!b.party.includes(s) || h.core) windowDressing(grp, b, sd, h, y, r.child(`d${f}${s}${Math.round(h.t0 * 10)}`), F, f, withIn);
      if (due()) yield 'shell';
    }
    // inside: the core, and the flats
    for (const [ci, c] of b.cols.entries()) {
      if (c.type === 'core') { if (withIn || f === 0) buildCore(grp, b, c, f, cut, coreFin); continue; }
      const fitPlan = f === 0 && opts.shopFit?.[ci];
      if (fitPlan && withIn) { const fg = buildFit(fitPlan, c.x1 - c.x0, b.z1 - b.z0, b.FH, { cut }); fg.position.set((c.x0 + c.x1) / 2, y, (b.z0 + b.z1) / 2); grp.add(fg); continue; }
      if (!withIn && (opts.hollow || opts.hollowCols?.includes(ci))) continue;   // kit A, a founded shop: the inside streams in (world/interiors.js)
      if (!withIn) {                                                            // facade-only: a dark box so nothing shows through
        grp.add(at(box(c.x1 - c.x0, wallTop, b.D, '#2A2340', { ink: false, unlit: true }), (c.x0 + c.x1) / 2, y + wallTop / 2, 0));
        continue;
      }
      const u = unitAt(b, f, ci), ug = buildUnit(u, { cut: cut ? 'all' : undefined, stub: 1.0 });
      ug.position.set(c.ox, y, c.oz); grp.add(ug);
    }
  }
  if (due()) yield 'shell';
  if (cell) cellLid(grp, b, cutAt, coreFin, fin);
  if (cutAt == null) { if ((b.roof || BUILDING_KINDS[b.kind].roof) === 'gable') gableRoof(grp, b, F); else flatRoof(grp, b, F, fin, r.child('roof')); }
  if (F.style === 'brutalist' && cutAt == null) brutFront(grp, b, F, fin);
  if (cutAt == null) buildQuirks(grp, b, F, opts);
  let glow = null;
  if (opts.glow) { grp.updateMatrixWorld(true); const ps = []; grp.traverse(o => { if (o.userData.glowPane) ps.push(o); });
    if (ps.length) { glow = new THREE.Group(); for (const o of ps) glow.attach(o); } }
  grp.userData = { glow, building: b, W: b.W + 2 * T, D: b.D + 2 * T, H: b.height,
    lights: Object.values(wl).map(a => ({ x: a.x / a.n, y: a.y / a.n, z: a.z / a.n, kind: 'window', n: a.n })) };
  // facade-only buildings bake into a few meshes (a street of them stays cheap); interiors stay live parts
  if (opts.bake ?? inter === 'none') { const out = bake(grp); grp.traverse(o => { if (o.isMesh) o.geometry.dispose(); }); return out; }
  return grp;
}
