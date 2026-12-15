// Room pack P2, learning (research/open-world/objects/pack-p2-learning.md): classroom, staff room, lab, workshop,
// reading room, book stacks, creche. The P1 public look and helpers; merged into ROOMS by rooms.js.
//   learningRooms({ req, dress, fixtures }) -> { classroom: kit, ... }
import { WALLS, wallLen, wallToRoom } from '../layout.js';
import { FURN } from './furniture.js';
import './furniture_learning.js';                        // P2's pieces join FURN
import { q, opposite, doorOf, depthFrom, sides, base } from './rooms_public.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
// a padded table's chairs: the point just behind each, outside the footprint, must stay reached from the door
const seatReach = it => FURN[it.id].use({ w: it.bw, d: it.bd, h: it.h }).filter(u => u.kind === 'sit' || u.kind === 'work').map(u => [u.x, Math.sign(u.z || 1) * (it.d / 2 + 0.15)]);
const seated = it => ({ ...it, reachLocal: seatReach(it) });
const hangOn = (p, r, req, id, walls, pref) => p.placeHang(r, { ...req(id, r.child(id + p.items.length)), y: r.range(...FURN[id].at) }, walls, pref ? { pref } : {});
// a wall-framed grid: (t along wall B, o out from it) -> room x, z and the ry that turns a piece's +z away from B
const frame = (p, B) => ({ L: wallLen(p.room, B), ext: depthFrom(p.room, B), ry: wallToRoom(p.room, B, 0, 0).ry, P: (t, o) => wallToRoom(p.room, B, t, o) });

export function learningRooms({ req, dress, fixtures }) {
  // a board wall beside the door's wall; the board hung on it, centred
  function board(p, r, need = true) {
    const B = r.pick(sides(doorOf(p).wall)), f = frame(p, B);
    const bb = req('blackboard', r.child('bb')); bb.w = bb.bw = q(Math.min(bb.w, f.L - 1.4));
    const got = hangOn(p, r, () => bb, 'blackboard', [B], t => -Math.abs(t - f.L / 2) * 2);
    return got || !need ? { B, f, board: got } : null;
  }
  return {
    classroom: {
      ...base, plain: true, size: { W: [6, 9], D: [5.5, 7.5] }, floors: ['terrazzo', 'concrete', 'concrete', 'tiles'], windows: [2, 3],
      plan(p, r) {
        const b = board(p, r); if (!b) return false;
        const { f } = b, bt = b.board.t;
        // the teacher's table in front of the board, a little to one side; the teacher between it and the board
        const tt = req('teacher_table', r.child('tt'));
        let ok = false;
        for (const dt of r.shuffle([-0.8, -0.5, 0.5, 0.8, 0])) { const pt = f.P(clamp(bt + dt, 1, f.L - 1), 0.95 + tt.d / 2); if (p.commit({ ...tt, x: pt.x, z: pt.z, ry: f.ry, needsReach: true })) { ok = true; break; } }
        if (!ok) return false;
        // columns of desk-benches facing the board: aisles 0.6 m or more, the front row 2.2 m off the board, 0.9 m behind
        const dk = req('desk_bench', r.child('desk')), nc = Math.floor((f.L - 0.6) / (dk.w + 0.6));
        if (nc < 2) return false;
        const ai = (f.L - nc * dk.w) / (nc + 1), pitch = dk.d + q(r.range(0.1, 0.18)), nr = Math.floor((f.ext - 0.9 - 2.2 + pitch - dk.d) / pitch);
        let n = 0;
        for (let k = 0; k < nr; k++) for (let j = 0; j < nc && n < 20; j++) {
          const pt = f.P(ai + dk.w / 2 + j * (dk.w + ai), 2.2 + dk.d / 2 + k * pitch);
          if (p.commit({ ...dk, seed: r.child('d' + k + '_' + j).seed, x: pt.x, z: pt.z, ry: f.ry, needsReach: true })) n++;
        }
        if (n < 4) return false;   // a tuition room of four benches is still a class
        if (r.chance(0.6)) p.placeOnWall(r.child('alm'), req('almirah', r.child('al')), [opposite[b.B]]);
        for (let k = 0; k < r.int(1, 3); k++) hangOn(p, r.child('ch' + k), req, 'chart', r.shuffle([opposite[b.B], ...sides(b.B)]));
        fixtures(p, r);
        return true;
      },
    },
    staff_room: {
      ...base, plain: true, lodges: true, size: { W: [4.5, 7], D: [4, 6] }, floors: ['terrazzo', 'concrete', 'tiles'], windows: [1, 2],
      plan(p, r) {
        if (!p.placeFree(r.child('t'), seated(req('staff_table', r.child('tab'))))) return false;
        let a = 0;
        for (let k = 0; k < r.int(1, 2); k++) if (p.placeOnWall(r.child('a' + k), req('almirah', r.child('al' + k)), r.shuffle(WALLS))) a++;
        if (!a) return false;
        if (!hangOn(p, r.child('nb'), req, 'notice_board', r.shuffle(WALLS))) return false;
        if (r.chance(0.5)) p.placeOnWall(r.child('rk'), req('records_rack', r.child('rk')), r.shuffle(WALLS));
        fixtures(p, r, r.chance(0.5) ? ['water_filter'] : []);
        return true;
      },
    },
    lab: {
      ...base, plain: true, size: { W: [7, 10], D: [6, 8] }, floors: ['terrazzo', 'tiles', 'checker'], windows: [2, 3],
      plan(p, r) {
        const b = board(p, r, false), { f } = b, bt = b.board ? b.board.t : f.L / 2;
        // in front of the board, or as near it as the door lets it stand
        const dt = req('demo_table', r.child('demo')), want = clamp(bt + r.jitter(0.4), 1.4, f.L - 1.4);
        if (![0, -0.8, 0.8, -1.6, 1.6, -2.4, 2.4].some(dx => { const dp = f.P(clamp(want + dx, 1.4, f.L - 1.4), 0.9 + dt.d / 2);
          return p.commit({ ...dt, x: dp.x, z: dp.z, ry: f.ry, needsReach: true }); })) return false;
        // island benches in rows parallel to the board, a 0.9 m aisle round each (stools inside their pad)
        // a shorter bench where that lets two stand side by side
        const full = req('lab_bench', r.child('bench')), half = (f.L - 2.4) / 2;
        const lb = half >= 2.2 && half < full.w ? { ...full, w: q(half - 0.02) } : full;
        const per = Math.max(1, Math.floor((f.L - 0.8) / (lb.w + 0.8)));
        const gap = (f.L - per * lb.w) / (per + 1);
        let n = 0;
        for (let o = 2.3 + lb.d / 2; o + lb.d / 2 + 0.9 <= f.ext && n < 4; o += lb.d + 0.9) for (let j = 0; j < per && n < 4; j++) {
          const pt = f.P(gap + lb.w / 2 + j * (lb.w + gap), o);
          if (p.commit(seated({ ...lb, seed: r.child('lb' + n).seed, x: pt.x, z: pt.z, ry: f.ry }))) n++;
        }
        if (!n) return false;   // one island bench where only one clears its aisle
        let c = 0;
        for (let k = 0; k < r.int(1, 3) + 1; k++) if (p.placeOnWall(r.child('gc' + k), req('glass_cupboard', r.child('g' + k)), r.shuffle([opposite[b.B], ...sides(b.B)]))) c++;
        if (!c) return false;
        if (r.chance(0.6)) hangOn(p, r.child('chart'), req, 'chart', sides(b.B));
        fixtures(p, r);
        return true;
      },
    },
    workshop: {
      ...base, plain: true, size: { W: [7, 12], D: [6, 9] }, floors: ['concrete', 'concrete', 'terrazzo'], windows: [2, 3], H: [3.6, 4.2],
      plan(p, r) {
        let n = 0; const want = r.int(2, 4);
        for (let k = 0; k < want + 3 && n < want; k++) if (p.placeOnWall(r.child('wb' + k), req('workbench', r.child('b' + k)), r.shuffle(WALLS), { pref: (t, w) => (p.under(w, t) ? 0.4 : 0) })) n++;   // benches under the windows, for the light
        if (n < 2) return false;
        let m = 0;
        for (const id of ['lathe', ...(r.chance(0.6) ? ['lathe'] : []), ...(r.chance(0.7) ? ['drill_press'] : [])])
          if (p.placeFree(r.child('m' + m), req(id, r.child(id + m)), { rys: [0, Math.PI / 2, Math.PI, -Math.PI / 2] })) m++;
        if (!m) return false;
        const benches = p.items.filter(i => i.id === 'workbench');
        for (let k = 0; k < r.int(1, 2); k++) hangOn(p, r.child('tb' + k), req, 'tool_board', r.shuffle(WALLS), (t, w) => (benches.some(b => b.wall === w && Math.abs(b.t - t) < 0.5) ? 1 : 0));
        if (r.chance(0.6)) p.placeOnWall(r.child('sr'), req('store_rack', r.child('sr')), r.shuffle(WALLS));
        fixtures(p, r);
        return true;
      },
    },
    reading_room: {
      ...base, plain: true, size: { W: [6, 10], D: [5, 8] }, floors: ['terrazzo', 'tiles', 'lino'], windows: [2, 3],
      plan(p, r) {
        const idk = req('issue_desk', r.child('id')), gap = p.staffGap(FURN.issue_desk.gap);
        if (!p.placeOnWall(r.child('desk'), { ...idk, gap, reachLocal: [[0, -idk.d / 2 - gap / 2]] }, r.shuffle(WALLS), { pref: (t, w) => -p.doorDist(w, t) })) return false;   // by the door
        let n = 0; const want = r.int(2, 4);
        // tables spread out: prefer spots far from the tables already down (placeFree tries only its best 400)
        const spread = (x, z) => Math.min(4, ...p.items.filter(i => i.id === 'reading_table').map(i => Math.hypot(i.x - x, i.z - z))) - Math.hypot(x, z) * 0.15;
        for (let k = 0; k < want + 2 && n < want; k++) if (p.placeFree(r.child('t' + k), seated(req('reading_table', r.child('rt' + k))), { score: spread })) n++;
        if (!n) return false;                            // a small branch library's room takes one table
        let s = 0;
        for (let k = 0; k < r.int(1, 2); k++) if (p.placeOnWall(r.child('ps' + k), req('paper_stand', r.child('p' + k)), r.shuffle(WALLS))) s++;
        if (!s) return false;
        hangOn(p, r.child('sil'), req, 'silence_board', r.shuffle(WALLS));
        if (r.chance(0.5)) p.placeOnWall(r.child('bs'), req('bookshelf', r.child('bs')), r.shuffle(WALLS));
        fixtures(p, r);
        return true;
      },
    },
    stacks: {
      ...base, plain: true, size: { W: [5, 9], D: [5, 8] }, floors: ['terrazzo', 'lino', 'tiles'], windows: [1, 2],
      plan(p, r) {
        // rows of double-sided stacks running away from the door's wall, so you look down the aisles as you come in
        const A = r.pick(sides(doorOf(p).wall)), f = frame(p, A), full = req('book_stack', r.child('stack'));
        // shorter stacks where that lets two stand end to end with an aisle between
        const half = (f.L - 3.0) / 2, st = half >= 1.5 && half < full.w ? { ...full, w: q(half - 0.02) } : full;
        const per = Math.max(1, Math.floor((f.L - 1.0) / (st.w + 1.0))), gap = (f.L - per * st.w) / (per + 1);
        let n = 0;
        for (let o = (f.ext < 5 ? 1.0 : 1.35) + st.d / 2; o + st.d / 2 + (f.ext < 5 ? 0.75 : 0.95) <= f.ext && n < 7; o += st.d + q(r.range(1.0, 1.15))) for (let j = 0; j < per && n < 7; j++) {
          const pt = f.P(gap + st.w / 2 + j * (st.w + gap), o);
          if (p.commit({ ...st, seed: r.child('s' + n).seed, x: pt.x, z: pt.z, ry: f.ry, needsReach: true })) n++;
        }
        if (n < 2) return false;   // two stacks make an aisle
        for (let k = 0; k < r.int(1, 3); k++) p.placeOnWall(r.child('ws' + k), req('bookshelf', r.child('bk' + k)), r.shuffle(WALLS), { step: 0.05 });
        fixtures(p, r);
        return true;
      },
    },
    creche: {
      ...base, plain: true, H: [3.0, 3.4], size: { W: [4, 6], D: [4, 5] }, floors: ['tiles', 'terrazzo', 'lino'], windows: [1, 2],
      plan(p, r) {
        let c = 0; const want = r.int(2, 5);
        for (let k = 0; k < want + 2 && c < want; k++) if (p.placeOnWall(r.child('cot' + k), req('baby_cot', r.child('c' + k)), r.shuffle(WALLS))) c++;
        if (c < 2) return false;
        if (!p.placeOnWall(r.child('ts'), req('toy_shelf', r.child('ts')), r.shuffle(WALLS))) return false;
        for (let k = 0; k < r.int(1, 2); k++) p.placeFree(r.child('mat' + k), req('play_mat', r.child('m' + k)), { rys: [0] });
        if (r.chance(0.7)) p.placeFree(r.child('lt'), req('low_table', r.child('lt')));
        for (let k = 0; k < r.int(2, 6); k++) p.placeFree(r.child('sc' + k), { ...req('small_chair', r.child('s' + k)), needsReach: true }, { rys: [0, Math.PI / 2, Math.PI, -Math.PI / 2] });
        for (let k = 0; k < r.int(1, 3); k++) hangOn(p, r.child('ch' + k), req, 'chart', r.shuffle(WALLS));
        fixtures(p, r);
        return true;
      },
    },
  };
}
export const LEARNING_TYPES = ['classroom', 'staff_room', 'lab', 'workshop', 'reading_room', 'stacks', 'creche'];
