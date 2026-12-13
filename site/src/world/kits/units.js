// Seeded units (a flat, or one floor of a house): a footprint packed into bands of rooms, doors on shared walls, windows
// on outside walls, then every room planned and furnished by its room kit. Same (seed, opts) -> same unit.
//
//   front band (street side, +z):  living [ kitchen ]            entrance in the living room's outside wall
//   hall strip (bigger units):     one corridor across the unit
//   back band:                     bedrooms, bathroom, study, (kitchen in small units)
//
// Room rectangles are interiors in unit coordinates (x right, z toward the front). Neighbours sit one wall thickness
// apart; each side builds half of a shared wall.
import { rng, childSeed } from '../seed.js';
import { planRoomSteps } from './rooms.js';
import { due } from '../parts.js';
import { scheme as makeScheme } from '../palette.js';

const T = 0.12;
const q = v => Math.round(v * 10) / 10;

// unit programs by size: back-band rooms left to right get shuffled, the front band is living (+ kitchen)
const PROGRAMS = {
  // a 1RK: one room kitchen, the narrow old-city home (pol / row house: slender front, rooms one behind another, kitchen
  // and bath at the back). [ref] research/open-world/16-town-in-world.md (narrow lots)
  '1rk': { back: ['kitchen', 'bathroom'], front: ['living'], hall: false },
  '1bhk': { back: ['kitchen', 'bathroom', 'bedroom'], front: ['living'], hall: false },
  '2bhk': { back: ['bedroom', 'bathroom', 'bedroom'], front: ['living', 'kitchen'], hall: true },
  '3bhk': { back: ['bedroom', 'bathroom', 'bedroom', 'bedroom'], front: ['living', 'kitchen'], hall: true },
  'study': { back: ['bedroom', 'bathroom', 'study'], front: ['living', 'kitchen'], hall: true },
};
export const UNIT_KINDS = Object.keys(PROGRAMS).filter(k => k !== '1rk');   // 1rk only when a building asks for it
const WIDTH = { bedroom: [3.0, 4.0], bathroom: [1.8, 2.5], kitchen: [2.4, 3.2], study: [2.5, 3.1], living: [3.8, 5.6] };

// which wall of rectangle a faces rectangle b across a wall gap, and the shared stretch along it (unit coords)
function shared(a, b) {
  const g = T + 0.01;
  if (Math.abs(b.z0 - a.z1) < g) return { wa: 'S', wb: 'N', axis: 'x', lo: Math.max(a.x0, b.x0), hi: Math.min(a.x1, b.x1) };
  if (Math.abs(a.z0 - b.z1) < g) return { wa: 'N', wb: 'S', axis: 'x', lo: Math.max(a.x0, b.x0), hi: Math.min(a.x1, b.x1) };
  if (Math.abs(b.x0 - a.x1) < g) return { wa: 'E', wb: 'W', axis: 'z', lo: Math.max(a.z0, b.z0), hi: Math.min(a.z1, b.z1) };
  if (Math.abs(a.x0 - b.x1) < g) return { wa: 'W', wb: 'E', axis: 'z', lo: Math.max(a.z0, b.z0), hi: Math.min(a.z1, b.z1) };
  return null;
}
// a unit-coord position along a room's wall -> that wall's t (layout.js: N runs +x, E runs +z, S runs -x, W runs -z)
function toT(rc, w, u) {
  if (w === 'N') return u - rc.x0;
  if (w === 'S') return rc.x1 - u;
  if (w === 'E') return u - rc.z0;
  return rc.z1 - u;
}
function opening(rc, w, u0, u1, extra) {
  const a = toT(rc, w, u0), b = toT(rc, w, u1);
  return { wall: w, t0: Math.min(a, b), t1: Math.max(a, b), ...extra };
}
const wallL = (rc, w) => (w === 'N' || w === 'S' ? rc.x1 - rc.x0 : rc.z1 - rc.z0);

// a window of width ww somewhere on wall w clear of what is already there
function addWindow(r, room, w, ww, y0, y1) {
  const L = wallL(room.rect, w);
  if (ww > L - 0.8) ww = L - 0.8;
  if (ww < 0.5) return;
  const busy = room.openings.filter(o => o.wall === w);
  for (let k = 0; k < 8; k++) {
    const t = k === 0 ? L / 2 : r.range(0.4 + ww / 2, L - 0.4 - ww / 2), t0 = t - ww / 2, t1 = t + ww / 2;
    if (busy.every(o => t1 + 0.3 < o.t0 || t0 - 0.3 > o.t1)) { room.openings.push({ kind: 'window', wall: w, t0, t1, y0, y1 }); return; }
  }
}

// door between rooms a (owns the leaf, swings into a) and b; false if the shared stretch is too short
function addDoor(r, a, b, first) {
  const s = shared(a.rect, b.rect); if (!s) return false;
  const dw = r.pick([0.8, 0.85, 0.9]), lo = s.lo + 0.15 + dw / 2, hi = s.hi - 0.15 - dw / 2;
  if (hi < lo) return false;
  const busy = [...a.openings.filter(o => o.wall === s.wa).map(o => [o, a.rect, s.wa]), ...b.openings.filter(o => o.wall === s.wb).map(o => [o, b.rect, s.wb])];
  const cands = [lo, hi, ...Array.from({ length: 6 }, () => r.range(lo, hi))];
  if (r.chance(0.5)) cands.reverse();
  for (const u of cands) {
    const A = opening(a.rect, s.wa, u - dw / 2, u + dw / 2, { kind: 'door', y0: 0, y1: 2.1 });
    const clash = busy.some(([o, rc, w]) => { const B = opening(rc, w, u - dw / 2, u + dw / 2, {}); return B.t1 + 0.25 > o.t0 && B.t0 - 0.25 < o.t1; });
    if (clash) continue;
    const B = opening(b.rect, s.wb, u - dw / 2, u + dw / 2, { kind: 'door', y0: 0, y1: 2.1, leaf: false });
    if (first) a.openings.unshift(A); else a.openings.push(A);        // a room's first door is the one it is entered by
    b.openings.push(B);
    return true;
  }
  return false;
}

// pack widths for a band of rooms into total width Wt (gaps of T between rooms)
function packBand(r, types, Wt) {
  const want = types.map(t => r.span(WIDTH[t]));
  const free = Wt - T * (types.length - 1), sum = want.reduce((a, b) => a + b, 0);
  const ws = want.map(w => q(w * free / sum));
  ws[ws.length - 1] = q(free - ws.slice(0, -1).reduce((a, b) => a + b, 0));
  return ws;
}

function layoutUnit(r, kind, opts) {
  const P = PROGRAMS[kind];
  const back = r.shuffle([...P.back]);
  if (back[0] === 'bathroom' && r.chance(0.6)) back.push(back.shift());           // baths away from the outside corner, mostly
  const front = r.chance(0.5) ? [...P.front] : [...P.front].reverse();
  const bandW = ts => ts.reduce((s, t) => s + (WIDTH[t][0] + WIDTH[t][1]) / 2, 0) + T * (ts.length - 1);
  // a living room much wider than ~6 m reads empty: a back bedroom moves to the front (hall units, so it still has a door)
  if (P.hall && back.length > 3 && (opts.W ?? bandW(back)) - bandW(front) + WIDTH.living[1] > 6.5) {
    const k = back.findIndex(t => t === 'bedroom' || t === 'study');
    front.push(back.splice(k, 1)[0]);
    if (r.chance(0.5)) front.reverse();
  }
  if (opts.entrance === 'E' || opts.entrance === 'W') {          // the door from a stair core: the living room takes that end
    front.splice(front.indexOf('living'), 1);
    if (opts.entrance === 'E') front.push('living'); else front.unshift('living');
  }
  const W = opts.W ?? q(Math.max(bandW(back), bandW(front)) * r.range(0.95, 1.08));
  const Db = q(r.range(3.2, 4.0)), Dh = P.hall ? q(r.range(1.2, 1.5)) : 0, Df = q(r.range(3.8, 4.8));
  let D = q(Db + Df + Dh + (P.hall ? 2 * T : T));
  if (opts.D) { D = opts.D; if (D - Db - Dh - (P.hall ? 2 * T : T) < 3.6) return null; }
  const x0 = -W / 2, z0 = -D / 2;
  const rooms = [];
  const band = (types, za, zb) => {
    const ws = packBand(r, types, W); let x = x0;
    types.forEach((t, i) => { rooms.push({ type: t, rect: { x0: x, x1: x + ws[i], z0: za, z1: zb }, openings: [] }); x += ws[i] + T; });
  };
  band(back, z0, z0 + Db);
  let zf = z0 + Db + T;
  if (P.hall) { rooms.push({ type: 'hall', rect: { x0, x1: x0 + W, z0: zf, z1: zf + Dh }, openings: [] }); zf += Dh + T; }
  band(front, zf, z0 + D);
  // snap rects to the 0.1 m planner grid in size (positions stay exact so the wall gaps line up)
  for (const rm of rooms) { rm.W = q(rm.rect.x1 - rm.rect.x0); rm.D = q(rm.rect.z1 - rm.rect.z0); rm.rect.x1 = rm.rect.x0 + rm.W; rm.rect.z1 = rm.rect.z0 + rm.D; }
  return { W, D, rooms };
}

// doors: entrance into the living room, then every room joined to the living room or the hall
function connect(r, U, entrance) {
  const living = U.rooms.find(m => m.type === 'living'), hall = U.rooms.find(m => m.type === 'hall');
  const rc = living.rect, ew = entrance || 'S';
  const L = wallL(rc, ew), dw = 0.9, t = r.chance(0.5) ? r.range(0.6, L / 2 - 0.6) + dw / 2 : r.range(L / 2 + 0.6, L - 0.6) - dw / 2;
  living.openings.push({ kind: 'door', wall: ew, t0: t - dw / 2, t1: t + dw / 2, y0: 0, y1: 2.1, entrance: true });
  if (hall && !addDoor(r, hall, living, true)) return false;
  for (const m of U.rooms) {
    if (m === living || m === hall) continue;
    const via = m.type === 'kitchen' && shared(m.rect, living.rect) ? [living, hall] : [hall || living, living];
    if (!via.some(v => v && addDoor(r, m, v, true))) return false;
  }
  return true;
}

// windows on every outside wall a room has (the unit's own N/E/S/W edges); baths high and small
function glaze(r, U, outside) {
  const R = U.rooms.map(m => m.rect);
  const ex = { N: Math.min(...R.map(c => c.z0)), S: Math.max(...R.map(c => c.z1)), W: Math.min(...R.map(c => c.x0)), E: Math.max(...R.map(c => c.x1)) };
  for (const m of U.rooms) {
    const rc = m.rect, walls = [];
    if (Math.abs(rc.z0 - ex.N) < 0.01 && outside.includes('N')) walls.push('N');
    if (Math.abs(rc.z1 - ex.S) < 0.01 && outside.includes('S')) walls.push('S');
    if (Math.abs(rc.x0 - ex.W) < 0.01 && outside.includes('W')) walls.push('W');
    if (Math.abs(rc.x1 - ex.E) < 0.01 && outside.includes('E')) walls.push('E');
    m.outside = walls;
    r.shuffle(walls).forEach((w, i) => {
      if (i > 0 && r.chance(0.5)) return;
      if (m.type === 'bathroom') addWindow(r, m, w, r.range(0.5, 0.8), 1.55, 2.1);
      else if (m.type === 'hall') { if (r.chance(0.5)) addWindow(r, m, w, 0.9, 1.0, 2.2); }
      else { const y0 = r.pick([0.9, 0.9, 1.0, 0.6]); addWindow(r, m, w, r.pick([1.2, 1.5, 1.8]), y0, Math.min(2.4, y0 + r.pick([1.2, 1.4, 1.5]))); }
    });
  }
}

// the layout half of a unit (rooms, doors, windows); cheap and the same for every floor of a building column
function layoutAt(layoutSeed, attempt, opts) {
  const r = rng(childSeed(layoutSeed, 'unit#' + attempt));
  const kind = opts.kind || r.pick(UNIT_KINDS);
  const U = layoutUnit(r.child('layout'), kind, opts); if (!U) return null;
  if (!connect(r.child('doors'), U, opts.entrance)) return null;
  glaze(r.child('windows'), U, opts.outside || ['N', 'E', 'S', 'W']);
  U.kind = kind; U.H = opts.H ?? q(r.range(2.7, 3.0));
  const R = U.rooms.map(m => m.rect), bb = { x0: Math.min(...R.map(c => c.x0)), x1: Math.max(...R.map(c => c.x1)), z0: Math.min(...R.map(c => c.z0)), z1: Math.max(...R.map(c => c.z1)) };
  for (const m of U.rooms) {                                   // half walls only between the unit's own rooms
    const c = m.rect, edge = { N: Math.abs(c.z0 - bb.z0) < 0.01, S: Math.abs(c.z1 - bb.z1) < 0.01, W: Math.abs(c.x0 - bb.x0) < 0.01, E: Math.abs(c.x1 - bb.x1) < 0.01 };
    m.half = ['N', 'E', 'S', 'W'].filter(w => !edge[w]);
  }
  U.bbox = bb;
  return U;
}
// the furnishing half: the home's look and every room's plan
function* furnishSteps(U, seed, salt, opts) {
  const hr = rng(childSeed(seed, 'home' + salt)), sc = opts.scheme || makeScheme(hr.child('scheme'));
  const home = {
    scheme: sc,
    floor: { kind: hr.pick(['planks', 'terrazzo', 'planks', 'tiles', 'concrete', 'lino']), a: hr.pick([sc.floor, sc.wood, sc.floor]), b: hr.pick([sc.wall2, '#FBF8E8', sc.accent2]), seed: hr.int(1, 1e6) },
    wall: { kind: hr.pick(['plaster', 'plaster', 'plaster', 'stripe', 'pattern']), a: sc.wall, b: hr.pick([sc.wall2, '#FBF8E8']), seed: hr.int(1, 1e6) },
  };
  for (const [i, m] of U.rooms.entries()) { m.plan = yield* planRoomSteps(m.type, childSeed(seed, `room${i}` + (salt ? '#' + salt : '')), { W: m.W, D: m.D, H: U.H, openings: m.openings, home }); if (due()) yield 'plan'; }
  return home;
}

// opts: kind (1bhk | 2bhk | 3bhk | study), W/D to fit a building, H, entrance wall (S | E | W), outside walls that get
// windows, layoutSeed (+ layoutAttempt once known) to share one layout between floors while each floor is furnished anew
export function planUnit(seed, opts = {}) { const it = planUnitSteps(seed, opts); let r; while (!(r = it.next()).done); return r.value; }
// the same, stepped: yields between rooms and between a room's tries once the build clock is due
export function* planUnitSteps(seed, opts = {}) {
  const ls = opts.layoutSeed ?? seed, fixed = opts.layoutAttempt != null;
  for (const a of fixed ? [opts.layoutAttempt] : Array.from({ length: 12 }, (_, k) => k)) {
    for (const salt of fixed ? [0, 1, 2, 3, 4, 5] : [0]) {
      const U = layoutAt(ls, a, opts); if (!U) break;          // fresh rooms each try: planRoom raises sills in place
      try {
        const home = yield* furnishSteps(U, seed, salt, opts);
        return { seed, attempt: a, kind: U.kind, W: U.W, D: U.D, H: U.H, bbox: U.bbox, home, rooms: U.rooms };
      } catch (e) { /* next salt / attempt */ }
    }
  }
  throw new Error(`unit ${seed}: no layout`);
}
