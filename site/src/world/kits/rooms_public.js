// Room pack P1, public (research/open-world/objects/pack-p1-public.md): counter hall, office, officer's cabin, records
// room, waiting room, toilet block, store. Written like the home rooms in rooms.js and merged into ROOMS there, so
// planRoom / buildRoom / the lab take them as they are. A factory (it is handed rooms.js's helpers) so the two files
// do not import each other.
//   publicRooms({ req, dress, fixtures }) -> { counter_hall: kit, office: kit, ... }
import { WALLS, wallLen, wallToRoom, itemPoint } from '../layout.js';
import { FURN } from './furniture.js';
import { windowsOf } from './furniture_public.js';

export const q = v => Math.round(v * 20) / 20;
export const opposite = { N: 'S', S: 'N', E: 'W', W: 'E' };
export const doorOf = p => p.openings.find(o => o.kind === 'door');
export const depthFrom = (room, w) => (w === 'N' || w === 'S' ? room.D : room.W);      // how far the room runs away from wall w
export const sides = w => (w === 'N' || w === 'S' ? ['E', 'W'] : ['N', 'S']);

// the look of a public room, read off its building and itself (no list of rooms): the building carries a character
// (planPublicFloorSteps: a hue of its own, its age, its upkeep, its means), every room takes that and its own traits
// (wet, size, how much it is lived in) and picks its paint, its lower wall, its floor colours and its dressing.
// LOOK: the ranges that turn those traits into colour; the allow row says why each one
export const LOOK = {
  wallL: [0.6, 0.86], wallS: [0.22, 0.68], dadoL: [0.3, 0.48], dadoS: [0.18, 0.5],   // a pale distemper over a deep oil dado
  roomHue: 40, accentHue: [120, 200], fade: 0.55,                                     // rooms drift round their building's hue; age greys the paint
  dadoY: [0.9, 1.4], tileY: [1.2, 2.1], bigRoom: 40,                                   // a dado's height; tiled to a hand's or a head's height; a hall
};
const hsl = (h, s, l) => {                                                              // -> '#rrggbb' (h degrees, s l 0..1)
  h = ((h % 360) + 360) % 360; const k = n => (n + h / 30) % 12, a = s * Math.min(l, 1 - l);
  const f = n => Math.round(255 * (l - a * Math.max(-1, Math.min(k(n) - 3, 9 - k(n), 1)))).toString(16).padStart(2, '0');
  return '#' + f(0) + f(8) + f(4);
};
// a building's character, once (planPublicFloorSteps; units.js may pass one): hue, age, upkeep, means, all 0..1 but hue
export function character(r, given = {}) {
  return { hue: given.hue ?? r.range(0, 360), age: given.age ?? r.f(), upkeep: given.upkeep ?? r.f(), means: given.means ?? r.f(), ...given };
}
export function look(fr, c, kit, opts = {}, room = null) {
  const ch = opts.home?.char || character(fr.child('char')), L = LOOK;
  const hue = ch.hue + fr.range(-L.roomHue, L.roomHue), dull = 1 - ch.age * L.fade * (1 - ch.upkeep);
  const area = room ? room.W * room.D : 20, big = area > L.bigRoom;
  const wallA = hsl(hue, fr.range(...L.wallS) * dull, fr.range(...L.wallL));
  const dh = hue + fr.pick([0, 180]) + fr.range(-30, 30), dado = hsl(dh, fr.range(...L.dadoS) * dull, fr.range(...L.dadoL));
  c.wall = wallA; c.trim = dado; c.wall2 = hsl(hue + fr.range(...L.accentHue), fr.range(...L.wallS), fr.range(...L.wallL));
  c.fabric = hsl(hue + fr.range(...L.accentHue), 0.45 * dull + 0.1, 0.5); c.fabric2 = hsl(hue + 180, 0.35 * dull + 0.1, 0.42);
  // the wall: a room that is cared for and has means is papered or panelled; a hall is bare or brick; the rest distemper.
  // A room the town keeps (kit.plain: offices, schools, clinics, works, stations) is painted, never papered: the public
  // works paint it by the tin, and paper would not last its traffic
  const paper = kit.plain ? 0 : 1;
  const w = { plaster: 0.8 + ch.age * 1.4, stripe: paper * ch.means * ch.upkeep * 3 * (big ? 0.3 : 1), pattern: paper * ch.upkeep * (1 - ch.age) * 2 * (big ? 0.3 : 1),
    panel: ch.means * 1.5, brick: big ? 1.2 + ch.age : 0.2, board: big ? 0.8 : 0.1 };
  const tot = Object.values(w).reduce((a, b) => a + b, 0); let x = fr.f() * tot, wk = 'plaster';
  for (const [k, v] of Object.entries(w)) { if ((x -= v) < 0) { wk = k; break; } }
  if (kit.wet) wk = 'plaster';
  const wa = wk === 'brick' ? hsl(fr.range(8, 30), 0.45 * dull + 0.1, fr.range(0.42, 0.62)) : wk === 'board' ? hsl(hue, 0.06, fr.range(0.62, 0.78)) : wk === 'panel' ? hsl(fr.pick([hue, fr.range(18, 34)]), fr.range(0.15, 0.45) * dull, fr.range(0.4, 0.7)) : wallA;
  const fk = fr.pick(kit.floors), fh = fr.pick([hue, hue + 180, fr.range(20, 45)]);
  const fa = fk === 'concrete' ? hsl(fr.range(0, 30), 0.25 * dull, fr.range(0.38, 0.55)) : hsl(fh, fr.range(0.06, 0.3) * dull, fr.range(0.5, 0.75)), fb = hsl(fh + fr.range(-20, 20), 0.12, fr.range(0.3, 0.5));
  // the lower wall: wet rooms tile to a head; else a painted dado, a tile dado or a wooden wainscot, or none on brick
  const dk = kit.wet ? 'tile' : wk === 'brick' || wk === 'board' ? null : fr.pick(['plaster', 'plaster', 'tile', ch.means > 0.5 ? 'panel' : 'plaster', ch.age > 0.6 ? null : 'plaster']);
  const band = !dk ? null : dk === 'tile' ? { kind: 'tile', a: hsl(hue + fr.range(-40, 40), fr.range(0.05, 0.3), fr.range(0.72, 0.9)), b: '#FBF8E8', y0: 0, y1: q(kit.wet ? fr.range(...L.tileY) : fr.range(...L.dadoY)), seed: fr.int(1, 1e6), all: true }
    : { kind: dk, a: dk === 'panel' ? hsl(fr.range(18, 32), 0.4, fr.range(0.3, 0.45)) : dado, b: dado, y0: 0, y1: q(fr.range(...L.dadoY)), seed: fr.int(1, 1e6), all: true };
  const out = {
    floor: { kind: fk, a: fa, b: fb, seed: fr.int(1, 1e6) },
    wall: { kind: wk, a: wa, b: wk === 'stripe' || wk === 'pattern' ? c.wall2 : wa, seed: fr.int(1, 1e6) },
    band, char: ch, curtains: ch.upkeep * (0.5 + ch.means) > 0.35,
  };
  // the building's own livery (public.js): its wall, floor and dado colour in every dry room
  const lv = opts.home?.livery;
  if (lv && !kit.wet) {
    c.wall = lv.wall; c.trim = lv.dado;
    out.floor = { ...out.floor, kind: lv.floor, a: lv.a, b: lv.b };
    out.wall = { kind: 'plaster', a: lv.wall, b: lv.wall, seed: out.wall.seed };
    out.band = { kind: 'plaster', a: lv.dado, b: lv.dado, y0: 0, y1: band?.y1 ?? q(fr.range(...L.dadoY)), seed: out.wall.seed, all: true };
  }
  return out;
}
export const base = { H: [3.2, 3.6], look, public: true };

// a store's stock: one rack every so many metres of wall; past a small room, aisles of racks and stacks on the floor
export const STOCK = { wallEvery: 3.2, small: 14, rowM2: 9, wallGap: 2, aisle: 2.4, bay: 2, gapOdds: 0.25 };
// those who wait want a seat: a bench for so much floor, and past a small room rows of them out in the middle
export const WAIT = { benchM2: 7, rowM2: 22, most: 12 };
// clerks follow the floor: a desk, its chair and the walk round them take about this much of an office (the rows below
// still decide how many fit); a small office keeps two
export const CLERK = { deskM2: 7, least: 2 };

export function publicRooms({ req, dress, fixtures }) {
  const P = {
    counter_hall: {
      ...base, plain: true, size: { W: [7, 12], D: [6, 9] }, floors: ['terrazzo', 'terrazzo', 'concrete', 'tiles'], windows: [1, 3],
      plan(p, r) {
        // the counter runs across the room, wall to wall, facing the door; one end is the staff's gap
        const door = doorOf(p), back = opposite[door.wall], L = wallLen(p.room, back), ext = depthFrom(p.room, back);
        // a door in the back wall swings into the clerks' side: a body has to fit between the open leaf and the stools
        const slim = r.range(1.9, 2.3), roomy = p.room.openings.some(o => o.kind === 'door' && o.wall === back) ? Math.max(slim, Math.min(slim + 0.5, ext - 3.6)) : slim;
        const staff = q(roomy), gap = q(r.range(1.15, 1.35)), Lc = q(L - gap);   // 35: a 0.95 m gap left him 0.4 m past the wall's skirting and the flap
        if (ext - staff - 0.6 < 3.0 || Lc < 3.0) return false;
        if (Math.min(2.8, ext - staff - 0.6 - 2.1) < 1.2) return false;   // no room for the lanes' rails (below): it would fail after all the placing
        const atStart = r.chance(0.5), t = atStart ? gap + Lc / 2 : Lc / 2, pt = wallToRoom(p.room, back, t, staff + 0.3);
        const ci = req('counter_grille', r.child('counter'), { w: Lc, bw: Lc });
        const n = windowsOf(Lc), wx = i => -Lc / 2 + Lc * (i + 0.5) / n;
        const probe = { x: pt.x, z: pt.z, ry: pt.ry };
        const mustReach = Array.from({ length: n }, (_, i) => { const a = itemPoint(probe, wx(i), -0.3 - 0.45); return [a.x, a.z]; });
        const gp = wallToRoom(p.room, back, atStart ? gap / 2 : Lc + gap / 2, staff + 0.3);   // the gap's side, in the counter's own x
        const flap = (gp.x - pt.x) * Math.cos(pt.ry) - (gp.z - pt.z) * Math.sin(pt.ry) < 0 ? -1 : 1;
        const counter = p.commit({ ...ci, x: pt.x, z: pt.z, ry: pt.ry, mustReach, flap });
        if (!counter) return false;
        p.keepClear(back, atStart ? 0 : Lc, atStart ? gap : L, staff - 0.6, staff + 0.6 + 0.9);   // the staff's way through stays clear (a bench once sat in it)
        // the staff side: almirahs against the back wall, the token board over the counter
        for (let k = 0; k < r.int(1, 3); k++) p.placeOnWall(r.child('alm' + k), req('almirah', r.child('al' + k)), [back]);
        const tb = req('token_board', r.child('token'));
        p.placeHang(r, { ...tb, y: r.range(...FURN.token_board.at) }, [back], { pref: tt => -Math.abs(tt - t) });
        // the lanes: a rail at each window edge, running back from the counter
        // (35: the rails go over the keep-clear, so they stop a door leaf's swing and a body short of the door wall: a rail
        // that ended 1.45 m from it left 0.55 m past the open street door, and the lanes beyond it were walled off)
        const rl = q(Math.min(2.8, ext - staff - 0.6 - 2.1)), rails = [];
        if (rl >= 1.2) for (let i = 0; i <= n; i++) {
          const rp = itemPoint(counter, -Lc / 2 + Lc * i / n + (i === 0 ? 0.05 : i === n ? -0.05 : 0), 0.3 + 0.15 + rl / 2);
          const got = p.commit({ ...req('queue_rail', r.child('rail' + i)), w: 0.06, bw: 0.06, d: rl, bd: rl, x: rp.x, z: rp.z, ry: counter.ry, overKeep: true });
          if (got) rails.push(got);
        }
        // the public side: benches on the door wall and the sides, a notice board
        const pub = [door.wall, ...sides(back)];
        for (let k = 0; k < r.int(1, 3); k++) p.placeOnWall(r.child('bn' + k), req('bench_steel', r.child('b' + k)), r.shuffle(pub), { pref: (tt, w) => (w === door.wall ? 1 : 0) });
        p.placeHang(r, { ...req('notice_board', r.child('nb')), y: r.range(...FURN.notice_board.at) }, r.shuffle(pub));
        fixtures(p, r);
        return rails.length >= 2;
      },
    },
    office: {
      ...base, plain: true, size: { W: [5, 9], D: [4, 7] }, floors: ['terrazzo', 'concrete', 'lino', 'tiles'],
      plan(p, r) {
        // tables in rows facing the door (the clerk looks at whoever comes in), almirahs on the walls
        const door = doorOf(p), dw = door.wall, L = wallLen(p.room, dw), ext = depthFrom(p.room, dw), ry = wallToRoom(p.room, dw, 0, 0).ry;
        const want = Math.max(CLERK.least, Math.round(p.room.W * p.room.D / CLERK.deskM2 * r.range(0.8, 1.1))), dk = req('office_desk', r.child('desk'));
        const cols = Math.max(1, Math.floor((L - 0.6) / (dk.w + 0.9))), rows = Math.max(1, Math.floor((ext - 0.7 - 1.7 - dk.d) / (dk.d + 1.5)) + 1);   // a row while its chair still clears the far wall
        let placed = 0;
        for (let j = 0; j < rows && placed < want; j++) for (let i = 0; i < cols && placed < want; i++) {
          const tt = (L - cols * (dk.w + 0.9)) / 2 + (dk.w + 0.9) * (i + 0.5) + r.jitter(0.1), o = 1.7 + dk.d / 2 + j * (dk.d + 1.5);
          const pt = wallToRoom(p.room, dw, tt, o);
          if (p.commit({ ...req('office_desk', r.child('d' + i + '_' + j)), x: pt.x, z: pt.z, ry })) placed++;
        }
        if (!placed && p.placeOnWall(r.child('dw'), req('office_desk', r.child('dw')), r.shuffle(WALLS))) placed++;   // doors on three sides: the one table goes against a wall
        if (!placed) return false;   // an office is wherever one clerk's table goes
        let alm = 0;
        for (let k = 0; k < r.int(1, 3); k++) if (p.placeOnWall(r.child('al' + k), req('almirah', r.child('a' + k)), r.shuffle(WALLS), { pref: (tt, w) => (w === dw ? -1 : 0) })) alm++;
        if (!alm && !p.placeOnWall(r.child('rr0'), req('records_rack', r.child('rr0')), r.shuffle(WALLS))) return false;   // files on a wall: a cupboard, or a rack where no cupboard goes
        if (alm && r.chance(0.4)) p.placeOnWall(r, req('records_rack', r.child('rr')), r.shuffle(WALLS));
        if (r.chance(0.6)) { const wf = req('water_filter', r.child('wf')); p.placeHang(r, { ...wf, y: r.range(...FURN.water_filter.at) }, r.shuffle(WALLS)); }
        if (r.chance(0.6)) p.placeHang(r, { ...req('notice_board', r.child('nb')), y: r.range(...FURN.notice_board.at) }, r.shuffle(WALLS));
        fixtures(p, r);
        return true;
      },
    },
    cabin: {
      ...base, plain: true, H: [3.0, 3.4], size: { W: [3, 4.2], D: [3, 4] }, floors: ['terrazzo', 'tiles', 'lino'], windows: [1, 1],
      plan(p, r) {
        // the officer's table across the room, his back to the far wall, two visitor chairs in front of it
        const door = doorOf(p), dw = door.wall, L = wallLen(p.room, dw), ext = depthFrom(p.room, dw), ry = wallToRoom(p.room, dw, 0, 0).ry;
        const dk = req('officer_desk', r.child('desk')), tt = L / 2 + r.jitter(0.25);
        // in a shallow cabin the officer sits closer to the wall behind, so the visitors' chairs stay clear of the door
        let desk = null;
        // and in a narrow one the table goes up against a side wall, leaving one way round instead of two half ones
        const side0 = r.chance(0.5) ? 1 : -1, across = [tt, ...[side0, -side0].map(k => L / 2 + k * (L / 2 - dk.w / 2 - 0.03))];
        // two visitor chairs; one, in a cabin too small for the second to clear the door
        for (const [need, t1, clear] of [2, 1].flatMap(n => across.flatMap(t1 => [dk.clear, dk.clear - 0.15, dk.clear - 0.25].map(c => [n, t1, c])))) {
          const s0 = p.snapshot(), pt = wallToRoom(p.room, dw, t1, ext - clear - dk.d / 2 - 0.05);
          const d0 = p.commit({ ...dk, clear, x: pt.x, z: pt.z, ry });
          if (!d0) continue;
          let seats = 0;
          for (const side of [-1, 1]) {
            const cp = itemPoint(d0, side * 0.38, -d0.d / 2 - 0.4);
            if (p.commit({ ...req('steel_chair', r.child('vc' + side)), clear: 0, needsReach: true, x: cp.x, z: cp.z, ry })) seats++;
          }
          if (seats >= need) { desk = { ...d0, t0: t1 }; break; }
          p.restore(s0);
        }
        if (!desk) return false;
        if (r.chance(0.7)) p.placeOnWall(r, req('almirah', r.child('al')), r.shuffle(WALLS), { pref: (t2, w) => (w === dw ? -1 : 0) });
        const far = opposite[dw];
        p.placeHang(r, { ...req('painting', r.child('photo')), y: 1.75 }, [far], { pref: t2 => -Math.abs(t2 - (wallLen(p.room, far) - desk.t0)) });   // the photograph over his chair
        fixtures(p, r, ['calendar']);
        return true;
      },
    },
    records: {
      ...base, plain: true, H: [3.0, 3.4], size: { W: [4, 7], D: [4, 6] }, floors: ['concrete', 'terrazzo'], windows: [0, 1],
      plan(p, r) {
        let n = 0; const want = Math.max(3, Math.min(8, Math.round(p.room.W * p.room.D / 5) + r.int(0, 2)));   // a rack per 5 m² or so: a records room is full
        for (let k = 0; k < want + 4 && n < want; k++) if (p.placeOnWall(r.child('w' + k), req('records_rack', r.child('r' + k)), r.shuffle(WALLS), { step: 0.05 })) n++;
        for (let k = 0; k < 6 && n < want; k++) if (p.placeFree(r.child('f' + k), req('records_rack', r.child('rf' + k)), { rys: [0, Math.PI / 2, Math.PI, -Math.PI / 2] })) n++;   // a free-standing row
        if (n < 3) return false;
        if (r.chance(0.4)) p.placeOnWall(r, req('office_desk', r.child('desk')), r.shuffle(WALLS));
        fixtures(p, r);
        return true;
      },
    },
    waiting: {
      ...base, plain: true, H: [3.0, 3.4], size: { W: [4, 7], D: [3.5, 6] }, floors: ['terrazzo', 'concrete', 'tiles'],
      plan(p, r) {
        const door = doorOf(p);
        const area = p.room.W * p.room.D;
        let n = 0; const want = Math.min(WAIT.most, Math.max(r.int(2, 4), Math.round(area / WAIT.benchM2)));
        const rows = Math.max(0, Math.min(want - 2, Math.floor(area / WAIT.rowM2)));
        for (let k = 0; k < want + 3 && n < want - rows; k++) if (p.placeOnWall(r.child('b' + k), req('bench_steel', r.child('bn' + k)), r.shuffle(WALLS), { pref: (t, w) => (w === door.wall ? -0.5 : 0) })) n++;
        if (n < 2) return false;
        const turn = door.wall === 'N' || door.wall === 'S' ? Math.PI / 2 : 0;   // rows run in from the door, so the way through stays open
        for (let k = 0; k < rows * 3 && n < want; k++) if (p.placeFree(r.child('mid' + k), req('bench_steel', r.child('mb' + k)), { rys: [turn, turn + Math.PI] })) n++;
        if (!p.placeOnWall(r, req('water_cooler', r.child('wc')), r.shuffle(WALLS), { pref: (t, w) => -p.doorDist(w, t) * 0.2 })) return false;
        if (r.chance(0.7)) p.placeHang(r, { ...req('notice_board', r.child('nb')), y: r.range(...FURN.notice_board.at) }, r.shuffle(WALLS));
        fixtures(p, r);
        dress(p, r, r.chance(0.5) ? ['plant'] : []);
        return true;
      },
    },
    toilet: {
      ...base, plain: true, H: [3.0, 3.4], size: { W: [3, 5], D: [3, 4.5] }, floors: ['tiles', 'checker', 'terrazzo'], windows: [1, 1], bath: true, wet: true, noFan: true,
      plan(p, r) {
        // the stalls in a row along the longest clear wall, the basins on another
        const door = doorOf(p);
        let best = null;
        for (const w of WALLS) if (w !== door.wall) for (const [a, b] of p.wallSpans(w, 9)) if (!best || b - a > best.b - best.a) best = { w, a, b };
        if (!best) return false;
        const st = req('wc_stall', r.child('stall')), n = Math.min(p.room.W * p.room.D > 30 ? 8 : 4, Math.floor((best.b - best.a) / st.w));
        let got = 0;
        for (let i = 0; i < n; i++) {
          const t = best.a + st.w * (i + 0.5), pt = wallToRoom(p.room, best.w, t, st.d / 2);
          if (p.commit({ ...st, seed: st.seed + i, x: pt.x, z: pt.z, ry: pt.ry, wall: best.w, t })) got++;
        }
        // a narrow wall takes one stall: the second goes where else it fits
        if (got < 2 && p.placeOnWall(r.child('stall2'), { ...st, seed: st.seed + n + 1 }, r.shuffle(WALLS.filter(w => w !== door.wall)))) got++;
        if (!got) return false;
        let bs = 0;
        for (let k = 0; k < 3; k++) if (p.placeOnWall(r.child('bs' + k), req('basin', r.child('b' + k)), r.shuffle(WALLS.filter(w => w !== best.w)), { pref: (t, w) => (p.items.some(f => f.id === 'basin' && f.wall === w) ? 1 : 0) })) bs++;
        if (bs < Math.min(2, got)) return false;
        if (r.chance(0.6)) p.placeOnWall(r, req('bucket', r.child('bk')), r.shuffle(WALLS));
        // a big washroom has somewhere to sit and put things down, and more along its walls
        if (p.room.W * p.room.D > 30) for (const [k, id] of ['bench_steel', 'locker_bank', 'water_filter', 'bucket', 'bench_steel'].entries()) p.placeOnWall(r.child('x' + k), req(id, r.child('x' + k)), r.shuffle(WALLS));
        for (const [k, id] of ['towel_rail', 'notice_board', 'towel_rail'].entries()) if (FURN[id]?.at) p.placeHang(r.child('h' + k), { ...req(id, r.child('h' + k)), y: r.range(...FURN[id].at) }, r.shuffle(WALLS));
        const tl = req('tube_light', r.child('tube')); p.placeHang(r, { ...tl, y: 2.4 }, r.shuffle(WALLS));
        return true;
      },
    },
    store: {
      ...base, plain: true, H: [3.0, 3.4], size: { W: [2.5, 4.5], D: [2.5, 4] }, floors: ['concrete', 'concrete', 'terrazzo'], windows: [0, 1],
      plan(p, r) {
        // stock follows the room: racks along the walls, rows out on the floor of a big one, cartons and sacks between
        const { W, D } = p.room, wallRacks = Math.max(r.int(2, 4), Math.round(2 * (W + D) / STOCK.wallEvery)), rows = Math.max(0, Math.floor((W * D - STOCK.small) / STOCK.rowM2));
        let n = 0;
        for (let k = 0; k < wallRacks + 3 && n < wallRacks; k++) if (p.placeOnWall(r.child('s' + k), req('store_rack', r.child('r' + k)), r.shuffle(WALLS))) n++;
        if (n < 1) return false;
        const along = W > D, L = Math.max(W, D), S = Math.min(W, D);            // aisles run the short way, a walk between them
        for (let u = -L / 2 + STOCK.wallGap; rows && u <= L / 2 - STOCK.wallGap; u += STOCK.aisle)
          for (let v = -S / 2 + STOCK.wallGap + 0.4; v <= S / 2 - STOCK.wallGap - 0.4; v += STOCK.bay) {
            const rr = r.child(`aisle${u.toFixed(1)}:${v.toFixed(1)}`);
            if (rr.chance(STOCK.gapOdds)) continue;                             // sold, sent out or not yet in
            const it = req(rr.pick(['store_rack', 'store_rack', 'store_rack', 'cartons', 'sacks']), rr);
            p.commit({ ...it, x: along ? u : v, z: along ? v : u, ry: along ? Math.PI / 2 : 0 });
          }
        for (let k = 0; k < r.int(1, 3) + rows; k++) p.placeOnWall(r.child('c' + k), req('cartons', r.child('ct' + k)), r.shuffle(WALLS));
        if (r.chance(0.6)) p.placeOnWall(r, req('sacks', r.child('sk')), r.shuffle(WALLS));
        const tl = req('tube_light', r.child('tube')); p.placeHang(r, { ...tl, y: 2.4 }, r.shuffle(WALLS));
        return true;
      },
    },
  };
  return P;
}
export const PUBLIC_TYPES = ['counter_hall', 'office', 'cabin', 'records', 'waiting', 'toilet', 'store'];
