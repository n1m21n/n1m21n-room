// Kit A, the public building (research/open-world/19-building-programme.md section 8, card objects/kit-a-public.md):
// one floor plan shape for every civic, health and safety type, its rooms taken from the room packs (P1-P8) by the
// type's program. Pure data like units.js, and handed to buildings.js as the 'unit' of a 'public' building, so the
// shell, the stair core, the facade (windows cut from the rooms' real windows) and the flat roof are the homes' own.
//
//   back band  (N, -z):   rooms off the corridor; a toilet at the far end
//   corridor:             the full width, every room's door opens on it
//   front band (S, +z):   the entry room at the core end (street door at ground, the core's door every floor), rooms
//
// The cells are the same on every floor so the windows stack; each floor puts its own room kinds in them. A cell a kind
// cannot be planned into gets the type's filler. Same (seed, opts) -> same floors.
//
//   PUBLIC[type]                     { floors, entry, landing, rooms: [kind...], fill: [kind...], hours, uses }
//   planPublicFloor(seed, opts)      opts: type, floor, W, D, H, entrance (E | W: the core side), outside, layoutSeed
//                                    -> a unit (buildUnit takes it): { kind, W, D, H, bbox, home, rooms, program }
import { rng, childSeed } from '../seed.js';
import { planRoom, ROOMS } from './rooms.js';
import { scheme as makeScheme } from '../palette.js';
import { due } from '../parts.js';
import { WALKER } from '../layout.js';

const T = 0.12, DH = 1.8;
const q = v => Math.round(v * 10) / 10;

// the programs (doc 19 section 8, kit A rows), in room kinds that exist. Rooms fill the floors in this order, the big
// ones first; a kind that fits no cell moves up a floor. landing: the core-end room above the ground floor
const R = (k, n = 1) => Array(n).fill(k);
export const PUBLIC = {
  'library': { max: [28, 18], floors: 2, entry: 'counter_hall', landing: 'waiting', rooms: [...R('stacks', 3), ...R('reading_room', 2), 'records', 'cabin', 'toilet'], fill: ['reading_room', 'stacks', 'store'], hours: '9-20, shut Mon', uses: 'join, borrow and return, read, sit' },
  'municipal council': { floors: 2, entry: 'counter_hall', landing: 'waiting', rooms: [...R('office', 3), ...R('cabin', 2), 'records', 'toilet'], fill: ['office', 'records', 'store'], hours: '10-17:45', uses: 'pay tax, certificate' },
  'post office': { max: [20, 13], floors: 1, entry: 'counter_hall', landing: 'waiting', rooms: ['office', 'store', 'cabin', 'toilet'], fill: ['office', 'store'], hours: '9-17, Sat half', uses: 'stamp, letter, parcel, savings' },
  'district office': { floors: 2, entry: 'counter_hall', landing: 'waiting', rooms: [...R('office', 3), 'records', 'cabin', 'toilet'], fill: ['office', 'records'], hours: '10-17:45', uses: 'land record, certificate' },
  'utility offices': { max: [22, 13], floors: 1, entry: 'counter_hall', landing: 'waiting', rooms: ['office', 'store', 'toilet'], fill: ['office', 'store'], hours: '10-17', uses: 'pay a bill, complain' },
  'office block': { floors: 4, entry: 'waiting', landing: 'waiting', rooms: [...R('office', 10), ...R('cabin', 3), ...R('toilet', 4)], fill: ['office', 'cabin'], hours: '8-20', uses: 'visit a tenant' },
  'telephone exchange': { floors: 2, entry: 'counter_hall', landing: 'waiting', rooms: ['machine_hall', 'control_room', 'plant_room', 'office', 'toilet'], fill: ['office', 'store'], hours: '24 h, counter 10-17', uses: 'pay a bill, call from a booth' },
  'dispensary': { max: [17, 12], floors: 1, entry: 'waiting', landing: 'waiting', rooms: ['consult_room', 'pharmacy', 'store', 'toilet'], fill: ['consult_room', 'store'], hours: '9-13, 17-20', uses: 'queue, consult, medicine' },
  'health centre': { floors: 2, entry: 'counter_hall', landing: 'waiting', rooms: ['ward', ...R('consult_room', 3), 'pharmacy', 'sample_lab', 'records', 'toilet'], fill: ['consult_room', 'waiting', 'store'], hours: 'OPD 9-13, emergency 24 h', uses: 'register, consult, test, medicine' },
  'nursing home': { floors: 2, entry: 'waiting', landing: 'waiting', rooms: [...R('ward', 2), 'operating_theatre', 'big_kitchen', ...R('consult_room', 2), 'pharmacy', 'toilet'], fill: ['consult_room', 'store'], hours: '24 h', uses: 'consult, visit a patient' },
  'hospital': { floors: 3, entry: 'counter_hall', landing: 'waiting', rooms: [...R('ward', 4), 'mess_hall', ...R('operating_theatre', 2), 'big_kitchen', ...R('consult_room', 6), 'pharmacy', 'sample_lab', 'records', 'store', ...R('toilet', 3)], fill: ['consult_room', 'waiting', 'store'], hours: '24 h, OPD 9-14', uses: 'register, consult, test, medicine, visit' },
  'vet clinic': { max: [17, 12], floors: 1, entry: 'waiting', landing: 'waiting', rooms: ['ward', 'consult_room', 'pharmacy', 'toilet'], fill: ['consult_room', 'store'], hours: '9-17', uses: 'ask, buy' },
  'police outpost': { max: [13, 11], floors: 1, entry: 'office', landing: 'waiting', rooms: ['lockup', 'store', 'toilet'], fill: ['store', 'guard_room'], hours: '24 h', uses: 'report, ask the way' },
  'police station': { floors: 2, entry: 'counter_hall', landing: 'waiting', rooms: ['dormitory', 'mess_hall', 'office', 'records', ...R('lockup', 2), 'cabin', 'armoury', 'toilet'], fill: ['office', 'guard_room', 'store'], hours: '24 h', uses: 'file a report, pay a fine, visit the lock-up' },
  'court and sub-jail': { floors: 2, entry: 'counter_hall', landing: 'waiting', rooms: [...R('courtroom', 2), 'mess_hall', 'office', 'records', 'judge_chamber', ...R('lockup', 4), 'guard_room', ...R('toilet', 2)], fill: ['office', 'records', 'store'], hours: 'court 10:30-17 weekdays, jail 24 h', uses: 'sit in the gallery, file, pay' },
  'old age home': { floors: 2, entry: 'waiting', landing: 'waiting', rooms: [...R('dormitory', 2), 'mess_hall', 'big_kitchen', 'office', ...R('toilet', 2)], fill: ['dormitory', 'waiting', 'store'], hours: '24 h, visits 10-18', uses: 'visit, eat, play carrom' },
  'orphanage': { floors: 2, entry: 'office', landing: 'waiting', rooms: [...R('dormitory', 2), 'classroom', 'mess_hall', 'big_kitchen', ...R('toilet', 2)], fill: ['dormitory', 'classroom', 'store'], hours: '24 h, visits 10-17', uses: 'visit, donate, play' },
  "women's hostel": { floors: 3, entry: 'office', landing: 'waiting', rooms: [...R('dormitory', 3), 'mess_hall', 'big_kitchen', 'waiting', ...R('toilet', 3)], fill: ['dormitory', 'store'], hours: '24 h, curfew 21:30', uses: 'visiting room' },
  // 35 (doc 19 kit A rest, kit B, kit E hotel, the bank): the corridor plan fits any building of rooms off a corridor; its
  // hours are already world/hours.js's (kit B from events.js SCHOOL). Halls whose one room outgrows a band (cinema,
  // community hall, indoor hall: auditorium, sports_hall) wait for kit C's own shape. The hotel's own lobby and restaurant
  // (rooms_trade.js) plan in no room yet (pack-p5 0/10, open): it takes a waiting room and a dining hall till they do.
  'ward reading room': { max: [17, 12], floors: 1, entry: 'reading_room', landing: 'waiting', rooms: ['stacks', 'toilet'], fill: ['reading_room', 'stacks'], hours: '7-11, 16-20', uses: 'read the paper, sit' },
  'coaching centre': { max: [22, 14], floors: 2, entry: 'waiting', landing: 'waiting', rooms: [...R('classroom', 4), 'office', 'toilet'], fill: ['classroom'], hours: '7-21, Sun 8-12', uses: 'ask, enrol, attend a class' },
  'childcare': { max: [17, 12], floors: 1, entry: 'waiting', landing: 'waiting', rooms: [...R('creche', 2), 'big_kitchen', 'toilet'], fill: ['creche'], hours: 'school days, mornings', uses: 'drop a child, collect, ask' },
  'nursery': { max: [20, 13], floors: 1, entry: 'waiting', landing: 'waiting', rooms: [...R('creche', 2), 'classroom', 'office', 'toilet'], fill: ['creche'], hours: 'school days, mornings', uses: 'drop a child, collect, pay a fee' },
  'primary school': { max: [30, 18], floors: 2, entry: 'office', landing: 'waiting', rooms: [...R('classroom', 6), 'staff_room', 'reading_room', 'store', ...R('toilet', 2)], fill: ['classroom'], hours: 'school days', uses: 'pay a fee, meet a teacher, collect' },
  'secondary school': { floors: 3, entry: 'office', landing: 'waiting', rooms: [...R('classroom', 9), ...R('lab', 2), 'staff_room', 'reading_room', 'stacks', ...R('toilet', 3)], fill: ['classroom'], hours: 'school days', uses: 'pay a fee, meet a teacher, collect' },
  'college': { floors: 3, entry: 'counter_hall', landing: 'waiting', rooms: [...R('classroom', 8), ...R('lab', 3), 'reading_room', 'stacks', 'staff_room', 'records', ...R('toilet', 3)], fill: ['classroom', 'lab'], hours: 'term days', uses: 'enrol, pay a fee, read' },
  'ITI': { floors: 2, entry: 'office', landing: 'waiting', rooms: [...R('workshop', 4), ...R('classroom', 2), 'store', ...R('toilet', 2)], fill: ['workshop', 'classroom'], hours: 'term days', uses: 'enrol, pay a fee, watch a trade' },
  'bank': { max: [22, 14], floors: 1, entry: 'counter_hall', landing: 'waiting', rooms: [...R('cabin', 2), 'records', 'store', 'toilet'], fill: ['office', 'store'], hours: '10-16, Sat 10-13', uses: 'deposit, withdraw, ask' },
  'hotel': { max: [30, 14], floors: 3, entry: 'waiting', landing: 'waiting', rooms: ['mess_hall', 'big_kitchen', ...R('guest_room', 14), ...R('toilet', 3)], fill: ['guest_room'], hours: '24 h', uses: 'ask for a room, eat' },
};
export const PUBLIC_TYPES = Object.keys(PUBLIC);
// the footprint a type's building takes on a plot w x d (m, rooms only: the core and skin go round it)
export function publicSize(type, w, d) {
  const P = PUBLIC[type], [mw, md] = P.max || [34, 20];
  return { W: q(Math.max(10, Math.min(mw, w - 9))), D: q(Math.max(11.5, Math.min(md, d - 6))) };
}

const size = k => ROOMS[k].size;
// can kind k be planned into a cell W x D (a little under its smallest, a fair way over its largest)
const fits0 = (k, W, D) => { const s = size(k); return W >= s.W[0] - 0.3 && D >= s.D[0] - 0.3 && W <= s.W[1] + 4 && D <= s.D[1] + 4; };
// 35: or turned a quarter (a classroom 5.3 wide and 8.6 deep is a classroom across the corridor)
const fits = (k, W, D) => fits0(k, W, D) || fits0(k, D, W);

// split a band of length L into cells near `want` wide (walls of T between)
function split(r, L, want, lo) {
  const n = Math.max(1, Math.round((L + T) / (want + T)));
  const ws = Array.from({ length: n }, () => r.range(0.85, 1.15)), s = ws.reduce((a, b) => a + b, 0), free = L - T * (n - 1);
  const out = ws.map(w => q(Math.max(lo, w * free / s)));
  out[n - 1] = q(free - out.slice(0, -1).reduce((a, b) => a + b, 0));
  return out;
}

// the cells (shared by every floor): rects in unit coords, which band, which outside walls
function cells(r, P, { W, D, entrance }) {
  const Dc = D - DH - 2 * T;
  const big = P.rooms.some(k => size(k).D[0] > 6.2) || size(P.entry).D[0] > 5;
  let Df = q(Math.min(Dc - 3.4, Math.max(size(P.entry).D[0] + 0.2, big ? Dc * 0.55 : Dc * r.range(0.46, 0.54))));
  const Db = q(Dc - Df);
  if (Df < 3.4 || Db < 3.4) return null;
  const x0 = -W / 2, z0 = -D / 2, zh = z0 + Db + T, zf = zh + DH + T, coreE = entrance === 'E';
  const out = [];
  // front band: the entry cell at the core end, then the rest
  const ew = q(Math.min(W * 0.45, Math.max(size(P.entry).W[0] + 0.3, r.span(size(P.entry).W))));
  // the program's big rooms (a courtroom, a machine hall, a ward) each get a cell their size first, while they fit
  let rest = W - ew - T; const fw = [];
  for (const k of P.rooms.filter(k => size(k).W[0] >= 7 && size(k).D[0] <= Df + 0.3)) {
    const w = q(Math.min(size(k).W[1], Math.max(size(k).W[0] + 0.2, r.span(size(k).W) * 0.9)));
    if (rest - w - T >= 3.2 || Math.abs(rest - w) < 0.6) { fw.push(Math.min(w, rest)); rest -= w + T; } if (rest < 3.2) break;
  }
  if (rest >= 3.2) fw.push(...split(r, rest, r.range(5.2, 7.5), 3.2)); else if (fw.length) fw[fw.length - 1] = q(fw[fw.length - 1] + rest + T);
  r.shuffle(fw);
  const front = coreE ? [...fw, ew] : [ew, ...fw];
  if (!fw.length) { front.length = 0; front.push(W); }
  let x = x0;
  front.forEach((w, i) => { out.push({ band: 'front', entry: coreE ? i === front.length - 1 : i === 0, rect: { x0: x, x1: x + w, z0: zf, z1: z0 + D } }); x += w + T; });
  // back band: rooms; the far end (away from the core) a narrow cell for a toilet
  const tw = q(r.range(3.2, 3.8)), bw = split(r, W - tw - T, r.range(4.6, 7), 3.2), back = coreE ? [tw, ...bw] : [...bw, tw];
  x = x0;
  back.forEach((w, i) => { out.push({ band: 'back', wet: coreE ? i === 0 : i === back.length - 1, rect: { x0: x, x1: x + w, z0, z1: z0 + Db } }); x += w + T; });
  const hall = { band: 'hall', rect: { x0, x1: x0 + W, z0: zh, z1: zh + DH } };
  for (const c of [...out, hall]) { c.W = q(c.rect.x1 - c.rect.x0); c.D = q(c.rect.z1 - c.rect.z0); c.rect.x1 = c.rect.x0 + c.W; c.rect.z1 = c.rect.z0 + c.D; }
  return { cells: out, hall, Df, Db };
}

// which kind goes in each cell on each floor: the entry (or landing) first, the toilets in the wet cells, then the
// program's rooms biggest first into the cell that fits them closest; left cells get the filler
function assign(P, C, nf) {
  const left = [...P.rooms], floors = [];
  for (let f = 0; f < nf; f++) {
    const put = new Map();
    for (const c of C.cells) {
      if (c.entry) put.set(c, f === 0 ? P.entry : P.landing);
      else if (c.wet && left.includes('toilet')) { put.set(c, 'toilet'); left.splice(left.indexOf('toilet'), 1); }
    }
    const free = C.cells.filter(c => !put.has(c));
    const area = k => size(k).W[0] * size(k).D[0];
    for (const k of [...left].sort((a, b) => area(b) - area(a))) {
      let best = null, bs = Infinity;
      for (const c of free) if (!put.has(c) && fits(k, c.W, c.D)) { const s = Math.abs(c.W * c.D - area(k) * 1.3); if (s < bs) { bs = s; best = c; } }
      if (best) { put.set(best, k); left.splice(left.indexOf(k), 1); }
    }
    let n = f;
    for (const c of free) if (!put.has(c)) { const ok = P.fill.filter(k => fits(k, c.W, c.D)); put.set(c, c.wet ? 'toilet' : ok.length ? ok[n++ % ok.length] : 'store'); }
    floors.push(put);
  }
  return { floors, left };
}

// a door of width dw between cell a (owns the leaf) and the corridor, centred at x
function door(a, hall, x, dw) {
  const wa = a.band === 'front' ? 'N' : 'S', wh = a.band === 'front' ? 'S' : 'N';
  const tA = wa === 'N' ? x - a.rect.x0 : a.rect.x1 - x, tH = wh === 'N' ? x - hall.rect.x0 : hall.rect.x1 - x;
  return [{ kind: 'door', wall: wa, t0: q(tA - dw / 2), t1: q(tA + dw / 2), y0: 0, y1: 2.1 }, { kind: 'door', wall: wh, t0: q(tH - dw / 2), t1: q(tH + dw / 2), y0: 0, y1: 2.1, leaf: false }];
}
function windows(r, m, w, wet) {
  const L = w === 'N' || w === 'S' ? m.W : m.D, busy = m.openings.filter(o => o.wall === w);
  const n = wet ? 1 : Math.max(1, Math.min(4, Math.floor(L / 3.2))), ww = wet ? 0.7 : q(Math.min(1.6, L / n - 0.9));
  if (ww < 0.5) return;
  for (let k = 0; k < n; k++) {
    const t = (k + 0.5) * L / n, t0 = q(t - ww / 2), t1 = q(t + ww / 2);
    if (busy.some(o => t1 + 0.3 > o.t0 && t0 - 0.3 < o.t1)) continue;
    m.openings.push(wet ? { kind: 'window', wall: w, t0, t1, y0: 1.9, y1: 2.5 } : { kind: 'window', wall: w, t0, t1, y0: 0.9, y1: 2.6 });
  }
}

// the layout (cells, doors, windows): the same for every floor of the building
function layout(r, P, opts) {
  const C = cells(r.child('cells'), P, opts); if (!C) return null;
  const outside = opts.outside || ['N', 'E', 'S', 'W'], coreE = opts.entrance === 'E', lobby = Math.min(4.2, opts.D * 0.42);
  const all = [...C.cells, C.hall];
  for (const c of all) c.openings = [];
  for (const c of C.cells) {
    const mid = (c.rect.x0 + c.rect.x1) / 2, dw = c.W > 6 ? 1.2 : 1.0;
    const x = c.entry ? (coreE ? c.rect.x0 + 1.2 : c.rect.x1 - 1.2) : c.wet ? mid : q(mid + r.range(-0.25, 0.25) * (c.W - 2 * dw));
    const [a, h] = door(c, C.hall, x, dw); c.openings.push(a); C.hall.openings.push(h);
  }
  const E = C.cells.find(c => c.entry), sw = Math.min(1.8, E.W - 1.6);
  E.openings.unshift({ kind: 'door', wall: 'S', t0: q(E.W / 2 - sw / 2), t1: q(E.W / 2 + sw / 2), y0: 0, y1: 2.4, entrance: true, street: true });
  { const zc = opts.D / 2 - lobby / 2, t = coreE ? zc - E.rect.z0 : E.rect.z1 - zc;
    if (t - 0.5 < 0.15 || t + 0.5 > E.D - 0.15) return null;
    E.openings.push({ kind: 'door', wall: coreE ? 'E' : 'W', t0: q(t - 0.5), t1: q(t + 0.5), y0: 0, y1: 2.1, entrance: true }); }
  // outside walls and windows
  const bb = { x0: -opts.W / 2, x1: opts.W / 2, z0: -opts.D / 2, z1: opts.D / 2 };
  for (const c of all) {
    const rc = c.rect, e = 0.11, edge = { N: Math.abs(rc.z0 - bb.z0) < e, S: Math.abs(rc.z1 - bb.z1) < e, W: Math.abs(rc.x0 - bb.x0) < e, E: Math.abs(rc.x1 - bb.x1) < e };
    c.outside = ['N', 'E', 'S', 'W'].filter(w => edge[w] && outside.includes(w));
    c.half = ['N', 'E', 'S', 'W'].filter(w => !edge[w]);
    for (const w of c.wet ? c.outside.slice(0, 1) : c.outside) if (c.band !== 'hall' || w === 'E' || w === 'W') windows(r.child('win' + w), c, w, !!c.wet);
  }
  return { ...C, bbox: bb };
}

// one floor: the shared layout, its kinds, every room planned (a kind its cell will not take falls to the filler)
export function planPublicFloor(seed, opts = {}) {
  const it = planPublicFloorSteps(seed, opts); let s;
  while (!(s = it.next()).done);
  return s.value;
}
// the same, stepped (a room's furniture plan is a few ms, a floor 10-35 ms): yields after a room once the build clock is due
export function* planPublicFloorSteps(seed, opts = {}) {
  const P = PUBLIC[opts.type]; if (!P) throw new Error('no public program ' + opts.type);
  const ls = opts.layoutSeed ?? seed, H = opts.H ?? 3.4, nf = opts.floors ?? P.floors, f = opts.floor ?? 0;
  const fixed = opts.layoutAttempt != null;                       // floors above the first keep floor 0's layout
  for (const a of fixed ? [opts.layoutAttempt] : Array.from({ length: 12 }, (_, k) => k)) {
    const r = rng(childSeed(ls, 'public#' + a)), L = layout(r, P, { ...opts, W: q(opts.W), D: q(opts.D) });
    if (!L) continue;
    const kinds = assign(P, L, nf).floors[f];
    const hr = rng(childSeed(seed, 'home' + f)), sc = makeScheme(hr.child('scheme'));
    const home = { scheme: sc, floor: { kind: 'terrazzo', a: '#C9BFA6', b: '#8E857A', seed: hr.int(1, 1e6) }, wall: { kind: 'plaster', a: hr.pick(['#EEE6C8', '#DCE8D2', '#DCE6EA', '#F1E9D2']), b: '#FBF8E8', seed: hr.int(1, 1e6) } };
    const rooms = [];
    let ok = true;
    for (const [i, c] of [...L.cells, L.hall].entries()) {
      const want = c.band === 'hall' ? 'hall' : kinds.get(c);
      // a floor above the ground: no street door (the skin there is wall)
      const openings = () => c.openings.filter(o => !(o.street && f > 0)).map(o => ({ ...o }));
      let plan = null, type = want;
      for (const salt of ['', '#1', '#2']) {
        for (const k of [want, ...(c.band === 'hall' ? ['waiting'] : c.wet ? ['store'] : [...P.fill, 'office', 'waiting', 'store'])]) {
          try { plan = planRoom(k, childSeed(seed, `f${f}r${i}${salt}`), { W: c.W, D: c.D, H, openings: openings(), home, body: WALKER }); type = k; break; } catch (e) { /* next kind */ }
        }
        if (plan) break;
      }
      if (!plan) { ok = false; break; }
      rooms.push({ type, want, rect: { ...c.rect }, W: c.W, D: c.D, openings: plan.room.openings, outside: c.outside, half: c.half, band: c.band, plan });
      if (due()) yield 'plan';
    }
    if (!ok) continue;
    return { seed, attempt: a, kind: 'public:' + opts.type, W: q(opts.W), D: q(opts.D), H, bbox: L.bbox, home, rooms, program: opts.type, floor: f };
  }
  throw new Error(`public ${opts.type} ${seed}: no layout`);
}
