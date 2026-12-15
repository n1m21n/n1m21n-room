// Room pack P4, order (research/open-world/objects/pack-p4-order.md): lock-up, courtroom, judge's chamber, armoury,
// guard room. The P1 public look and helpers; merged into ROOMS by rooms.js.
//   orderRooms({ req, dress, fixtures }) -> { lockup: kit, ... }
import { WALLS, wallLen, wallToRoom, CELL } from '../layout.js';
import { FURN } from './furniture.js';
import './furniture_learning.js';
import './furniture_order.js';                           // P4's pieces join FURN
import { q, opposite, doorOf, depthFrom, sides, base, publicRooms } from './rooms_public.js';

const seatReach = it => FURN[it.id].use({ w: it.bw, d: it.bd, h: it.h }).filter(u => u.kind === 'sit').map(u => [u.x, Math.sign(u.z || 1) * (it.d / 2 + 0.15)]);
const seated = it => ({ ...it, reachLocal: seatReach(it) });
const hangOn = (p, r, req, id, walls, pref) => p.placeHang(r, { ...req(id, r.child(id + p.items.length)), y: r.range(...FURN[id].at) }, walls, pref ? { pref } : {});
const frame = (p, B) => ({ L: wallLen(p.room, B), ext: depthFrom(p.room, B), ry: wallToRoom(p.room, B, 0, 0).ry, P: (t, o) => wallToRoom(p.room, B, t, o) });

export function orderRooms({ req, dress, fixtures }) {
  const PUB = publicRooms({ req, dress, fixtures });
  return {
    lockup: {
      ...base, plain: true, H: [3.0, 3.4], size: { W: [3.5, 5], D: [3, 4.5] }, floors: ['concrete', 'concrete', 'terrazzo'], windows: [0, 1],
      plan(p, r) {
        // the bars across the room facing the door, the gate (left open) at one end; the cell behind, the corridor in front
        const door = doorOf(p), back = opposite[door.wall], L = wallLen(p.room, back), ext = depthFrom(p.room, back);
        const cell = q(r.range(1.9, 2.4)), gap = L < 3.1 ? 0.7 : 0.95, Lc = q(L - gap);
        if (ext - cell - 0.12 < 1.0 || Lc < 1.95) return false;   // a platform's length and a step: the narrowest cell a body lies down in
        const atStart = r.chance(0.5), t = atStart ? gap + Lc / 2 : Lc / 2, pt = wallToRoom(p.room, back, t, cell + 0.06);
        const gp = wallToRoom(p.room, back, atStart ? gap / 2 : Lc + gap / 2, cell + 0.06);
        const flap = (gp.x - pt.x) * Math.cos(pt.ry) - (gp.z - pt.z) * Math.sin(pt.ry) < 0 ? -1 : 1;
        const inside = wallToRoom(p.room, back, L / 2, cell / 2);
        if (!p.commit({ ...req('cell_bars', r.child('bars'), { w: Lc, bw: Lc }), x: pt.x, z: pt.z, ry: pt.ry, flap, mustReach: [[inside.x, inside.z]] })) return false;
        const pl = req('cell_platform', r.child('plat')); pl.clear = Math.min(pl.clear, cell - pl.d - 0.15);
        if (!p.placeOnWall(r.child('pl'), pl, [back])) return false;
        if (!p.placeOnWall(r.child('sp'), req('sentry_post', r.child('sentry')), [door.wall, ...sides(back)], { pref: (tt, w) => (w === door.wall ? 1 : 0) })) return false;
        if (r.chance(0.5)) hangOn(p, r.child('nb'), req, 'notice_board', [door.wall]);
        fixtures(p, r);
        return true;
      },
    },
    courtroom: {
      ...base, plain: true, H: [3.6, 4.2], size: { W: [9, 13], D: [9, 12] }, floors: ['terrazzo', 'terrazzo', 'tiles'], windows: [2, 3],
      plan(p, r) {
        // from the far wall toward the door: the judge's dais, the steno, the witness box and dock either side, the bar
        // tables, then the gallery's rows of benches either side of a middle aisle
        const door = doorOf(p), B = opposite[door.wall], f = frame(p, B);
        const jb = req('judge_bench', r.child('judge'));
        if (!p.placeOnWall(r.child('jb'), { ...jb, clear: 0.7, gap: FURN.judge_bench.gap, reachLocal: [[0, -jb.d / 2 - 0.45]] }, [B], { pref: t => -Math.abs(t - f.L / 2) * 2 })) return false;
        const J = p.items.find(i => i.id === 'judge_bench'), bt = J.t, front = FURN.judge_bench.gap + J.d;
        hangOn(p, r.child('sc'), req, 'scales_board', [B], t => -Math.abs(t - bt) * 3);
        const dk = req('office_desk', r.child('steno'))   /* the steno faces the court */, so = front + 0.85 + dk.d / 2, sp = f.P(bt + r.jitter(0.3), so);
        if (!p.commit({ ...dk, x: sp.x, z: sp.z, ry: f.ry + Math.PI, needsReach: true })) return false;
        // the witness box on one side of the dais, the dock further out on the other
        const side = r.pick([-1, 1]);
        const wb = req('witness_box', r.child('wb')), wp = f.P(bt + side * (J.w / 2 + 1.3), 1.5);
        if (!p.commit({ ...wb, x: wp.x, z: wp.z, ry: f.ry, needsReach: true, reachLocal: [[0, -0.45]] })) return false;
        const dc = req('dock', r.child('dock')), dp = f.P(bt - side * (J.w / 2 + 1.3), so + 0.6);
        if (!p.commit({ ...dc, x: dp.x, z: dp.z, ry: f.ry, needsReach: true, reachLocal: [[0, -0.45]] })) return false;
        // the bar tables, side by side, the lawyers facing the bench
        const bto = so + dk.d / 2 + 0.9;
        let bars = 0; const nb = r.int(1, 2);
        for (let k = 0; k < nb; k++) {
          const bt0 = req('bar_table', r.child('bt' + k)), bo = bto + bt0.d / 2, tt = nb === 1 ? bt : bt + (k ? 1 : -1) * (bt0.bw / 2 + 0.6), at = f.P(tt, bo);
          if (p.commit(seated({ ...bt0, x: at.x, z: at.z, ry: f.ry + Math.PI }))) bars++;
        }
        if (!bars) return false;
        // the gallery: from behind the bar tables to the door, a middle aisle that runs to the door: as wide as the doorway
        // and a cell each side, so the door's swing stays clear of the back rows (a 1.0 m aisle at the wall's middle put a
        // bench in the swing of a door off the middle or wider than it, and the court lost its back rows)
        const p0 = f.P(0, 0), p1 = f.P(1, 0), dm0 = wallToRoom(p.room, door.wall, (door.t0 + door.t1) / 2, 0);
        // (a door near a corner leaves one side too short for a bench: then the aisle keeps to the middle, as before)
        const sidesFor = (ac, aw) => ({ ac, aw, [-1]: q(Math.min(3.2, ac - aw / 2 - 0.6)), [1]: q(Math.min(3.2, f.L - ac - aw / 2 - 0.6)) });
        const dw = Math.max(1.0, door.t1 - door.t0 + 2 * CELL), byDoor = sidesFor(Math.max(dw / 2, Math.min(f.L - dw / 2, (dm0.x - p0.x) * (p1.x - p0.x) + (dm0.z - p0.z) * (p1.z - p0.z))), dw);
        const bws = Math.min(byDoor[-1], byDoor[1]) >= 2.0 ? byDoor : sidesFor(f.L / 2, 1.0), { ac, aw } = bws;
        const g0 = bto + req('bar_table', r.child('bt0')).d + 0.75;
        if (Math.min(bws[-1], bws[1]) < 2.0) return false;
        let rows = 0;
        for (let o = g0 + 0.25; o + 0.25 <= f.ext - 1.1 && rows < 5; o += q(Math.max(r.range(1.1, 1.2), FURN.court_bench.size.d + p.bodyGap(0)))) {   // a walker's way between the rows
          let got = 0;
          for (const s of [-1, 1]) {
            const bw = bws[s]; if (bw < 2.0) continue;
            const cb = req('court_bench', r.child('cb' + rows + s), { w: bw, bw }), at = f.P(ac + s * (aw / 2 + bw / 2), o);
            if (p.commit({ ...cb, x: at.x, z: at.z, ry: f.ry + Math.PI, needsReach: true })) got++;
          }
          if (got) rows++;
        }
        if (rows < 2 || p.items.filter(it => it.id === 'court_bench').length < 4) return false;
        if (r.chance(0.6)) p.placeOnWall(r.child('al'), req('almirah', r.child('al')), [B]);
        // down the side walls: the files, a bench for those waiting to be called, the boards and frames
        for (const [k, id] of ['records_rack', 'bench_steel', 'almirah', 'bench_steel', 'water_cooler', 'records_rack'].entries()) p.placeOnWall(r.child('x' + k), req(id, r.child('x' + k)), r.shuffle(sides(B)));
        for (const [k, id] of ['notice_board', 'wall_plaque', 'painting', 'wall_plaque', 'calendar'].entries()) if (FURN[id]?.at) p.placeHang(r.child('h' + k), { ...req(id, r.child('h' + k)), y: r.range(...FURN[id].at) }, r.shuffle(WALLS));
        fixtures(p, r, ['wall_clock']);
        return true;
      },
    },
    judge_chamber: {
      ...base, plain: true, H: [3.2, 3.6], size: { W: [3.5, 5], D: [3.5, 5] }, floors: ['terrazzo', 'tiles', 'lino'], windows: [1, 1],
      plan(p, r) {
        // the officer's cabin (P1), lined with law books
        if (!PUB.cabin.plan(p, r)) return false;
        let n = 0;
        for (let k = 0; k < r.int(1, 2) + 1 && n < 2; k++) if (p.placeOnWall(r.child('bs' + k), req('law_shelf', r.child('b' + k)), r.shuffle(WALLS))) n++;
        return n > 0;
      },
    },
    armoury: {
      ...base, plain: true, H: [3.0, 3.4], size: { W: [3, 5], D: [3, 4.5] }, floors: ['concrete', 'terrazzo'], windows: [0, 0],
      plan(p, r) {
        const door = doorOf(p);
        if (!p.placeOnWall(r.child('rt'), req('office_desk', r.child('reg')), [door.wall, ...sides(door.wall)], { pref: (t, w) => -p.doorDist(w, t) * 0.3 })) return false;
        let n = 0;
        for (let k = 0; k < r.int(2, 4) + 2 && n < 4; k++) if (p.placeOnWall(r.child('rr' + k), req('rifle_rack', r.child('r' + k)), r.shuffle(WALLS.filter(w => w !== door.wall)), { step: 0.05 })) n++;
        if (n < 2) return false;
        let s = 0;
        for (let k = 0; k < r.int(1, 2) + 1 && s < 2; k++) if (p.placeOnWall(r.child('sf' + k), req('safe', r.child('s' + k)), r.shuffle(WALLS))) s++;
        if (!s) return false;
        if (r.chance(0.7)) p.placeOnWall(r.child('am'), req('ammo_boxes', r.child('am')), r.shuffle(WALLS));
        // 35 buildings r4 (Look): the room is kept as well as stored in: a bench where rifles are cleaned with a stool to
        // it, the keys to the racks on a board by the register, a steel cupboard for the books and a notice of who drew what
        if (p.placeOnWall(r.child('wb'), req('workbench', r.child('wb')), r.shuffle(WALLS.filter(w => w !== door.wall))))
          p.placeFree(r.child('ws'), { ...req('steel_chair', r.child('ws')), needsReach: true }, { score: (x, z) => -Math.hypot(x - p.items.at(-1).x, z - p.items.at(-1).z) * 2 });
        hangOn(p, r.child('kb'), req, 'key_board', [door.wall, ...sides(door.wall)]);
        if (r.chance(0.6)) p.placeOnWall(r.child('al'), req('almirah', r.child('al')), r.shuffle(WALLS));
        hangOn(p, r.child('nb'), req, 'notice_board', r.shuffle(WALLS));
        fixtures(p, r);
        return true;
      },
    },
    guard_room: {
      ...base, plain: true, H: [3.0, 3.4], size: { W: [3.5, 5], D: [3, 4.5] }, floors: ['concrete', 'terrazzo'], windows: [1, 1],
      plan(p, r) {
        const door = doorOf(p);
        if (!p.placeOnWall(r.child('dt'), req('office_desk', r.child('duty')), r.shuffle(WALLS), { pref: (t, w) => -p.doorDist(w, t) * 0.3 })) return false;
        let c = 0;
        for (let k = 0; k < r.int(1, 2) + 1 && c < 2; k++) if (p.placeOnWall(r.child('cp' + k), req('cot', r.child('c' + k)), r.shuffle(WALLS.filter(w => w !== door.wall)))) c++;
        if (!c) return false;
        if (!hangOn(p, r.child('kb'), req, 'key_board', r.shuffle(WALLS))) return false;
        if (r.chance(0.5)) p.placeOnWall(r.child('rr'), req('rifle_rack', r.child('rr')), r.shuffle(WALLS));
        if (r.chance(0.5)) p.placeOnWall(r.child('al'), req('almirah', r.child('al')), r.shuffle(WALLS));
        fixtures(p, r, ['calendar']);
        return true;
      },
    },
  };
}
export const ORDER_TYPES = ['lockup', 'courtroom', 'judge_chamber', 'armoury', 'guard_room'];
