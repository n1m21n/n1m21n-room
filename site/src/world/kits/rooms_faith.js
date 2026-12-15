// Room pack P6, faith and rites (research/open-world/objects/pack-p6-faith.md): sanctum, prayer hall (a plinth, a
// wall niche or a canopy at its focus, by seed), ablution, shared kitchen, pyre shelter, small hall, washing pens. The P1 public look and
// helpers; merged into ROOMS by rooms.js. The pyre shelter and the washing pens open on their whole front
// (kit.shutter, as P5's stall).
//   faithRooms({ req, dress, fixtures }) -> { sanctum: kit, ... }
import { WALLS, wallLen, wallToRoom, itemRect, itemPoint, spreadScore } from '../layout.js';
import { FURN } from './furniture.js';
import './furniture_faith.js';                           // P6's pieces join FURN
import { q, opposite, doorOf, depthFrom, sides, base } from './rooms_public.js';

const seatReach = it => FURN[it.id].use({ w: it.bw, d: it.bd, h: it.h }).filter(u => u.kind === 'sit').map(u => [u.x, Math.sign(u.z || 1) * (it.d / 2 + 0.15)]);
const hangOn = (p, r, req, id, walls, pref) => p.placeHang(r, { ...req(id, r.child(id + p.items.length)), y: r.range(...FURN[id].at) }, walls, pref ? { pref } : {});
const frame = (p, B) => ({ L: wallLen(p.room, B), ext: depthFrom(p.room, B), ry: wallToRoom(p.room, B, 0, 0).ry, P: (t, o) => wallToRoom(p.room, B, t, o) });
const centred = L => t => -Math.abs(t - L / 2) * 3;
const spread = spreadScore;                           // layout.js: spread out from what is already down
const light = (p, r, req) => hangOn(p, r.child('tube'), req, 'tube_light', r.shuffle(WALLS), null);

// lay flat pieces (mats, floor rugs, strips) in a grid off wall B, each facing B (or every other row turned, flip), on
// floor that is free: not on furniture, its clear zones or the door's swing. Laid last, so nothing is put on them.
function lay(p, r, req, id, B, { o0, o1, pt, po, margin = 0.5, max = 99, flip = false, size = {} }) {
  const f = frame(p, B), it0 = req(id, r.child(id), size), n = Math.floor((f.L - 2 * margin + (pt - it0.w)) / pt), a = (f.L - (n * pt - (pt - it0.w))) / 2;
  let k = 0, row = 0;
  for (let o = o0 + it0.d / 2; o + it0.d / 2 <= o1 && k < max; o += po, row++) for (let i = 0; i < n && k < max; i++) {
    const t = a + i * pt + it0.w / 2, at = f.P(t, o), ry = at.ry + (flip && row % 2 ? Math.PI : 0);
    const rect = itemRect(at.x, at.z, ry, -it0.w / 2, -it0.d / 2, it0.w / 2, it0.d / 2);
    if (!p.fits(rect, null)) continue;
    p.commit({ ...req(id, r.child(id + k), { ...size, w: it0.w, bw: it0.w, d: it0.d, bd: it0.d }), x: at.x, z: at.z, ry, flat: true });
    k++;
  }
  return k;
}

export function faithRooms({ req, dress, fixtures }) {
  // the focus of a hall or shrine, centred on the far wall
  const focus = (p, r, id, B) => {
    const it = req(id, r.child(id + 'i')), us = FURN[id].use ? FURN[id].use({ w: it.bw, d: it.bd, h: it.h }) : [];
    return p.placeOnWall(r.child(id), { ...it, gap: FURN[id].gap, reachLocal: us.map(u => [u.x, u.z]) }, [B], { pref: centred(wallLen(p.room, B)) });
  };
  const bellAndLamps = (p, r, door, B, nl) => {
    hangOn(p, r.child('bell'), req, 'hanging_bell', [door.wall, ...sides(door.wall)], (t, w) => -p.doorDist(w, t) * 0.5);
    for (let k = 0; k < nl; k++) p.placeOnWall(r.child('ls' + k), req('lamp_stand', r.child('l' + k)), r.shuffle(sides(B)), { pref: (t, w) => -p.doorDist(w, t) * -0.2 });
  };
  return {
    sanctum: {
      ...base, H: [3.2, 3.8], size: { W: [2.6, 4], D: [2.6, 4] }, floors: ['terrazzo', 'tiles'], windows: [0, 0],
      plan(p, r) {
        // the inner room: the shrine on the far wall, the bell by the door, a lamp; no window, no clock
        const door = doorOf(p), B = opposite[door.wall];
        if (!focus(p, r, 'shrine_plinth', B)) return false;
        bellAndLamps(p, r, door, B, r.int(1, 2));
        if (!p.items.some(i => i.id === 'hanging_bell')) return false;
        light(p, r, req);
        return true;
      },
    },
    prayer_hall: {
      ...base, H: [4.0, 5.0], size: { W: [8, 13], D: [7, 11] }, floors: ['terrazzo', 'tiles', 'terrazzo'], windows: [2, 3],
      plan(p, r) {
        const door = doorOf(p), B = opposite[door.wall], f = frame(p, B), v = p.variant = r.pick(['plinth_hall', 'niche_hall', 'canopy_hall']);
        if (v === 'niche_hall') {
          // the wall_niche in the focus wall, the stepped_pulpit to its right, rows of mats behind the leader's place
          const m = focus(p, r, 'wall_niche', B);
          if (!m) return false;
          const mb = req('stepped_pulpit', r.child('stepped_pulpit'));
          if (!p.placeOnWall(r.child('mb'), mb, [B], { pref: t => -Math.abs(t - (m.t + m.w / 2 + mb.w / 2 + 0.15)) * 4 })) return false;
          light(p, r, req);
          if (r.chance(0.6)) p.placeOnWall(r.child('al'), req('almirah', r.child('al')), [door.wall]);       // the Qurans' cupboard
          return lay(p, r.child('mats'), req, 'prayer_mat', B, { o0: 1.4, o1: f.ext - 1.2, pt: 0.78, po: 1.25 }) >= 12;
        }
        // plinth or canopy: the focus on the far wall, white floor rugs across the floor
        if (!focus(p, r, v === 'plinth_hall' ? 'shrine_plinth' : 'canopy_seat', B)) return false;
        if (v === 'plinth_hall') bellAndLamps(p, r, door, B, r.int(1, 2));
        else for (let k = 0; k < r.int(0, 2); k++) p.placeOnWall(r.child('ls' + k), req('lamp_stand', r.child('l' + k)), [B]);
        light(p, r, req);
        const dw = q(Math.min(5, (f.L - 1.6) / 2));
        return lay(p, r.child('dur'), req, 'floor_rug', B, { o0: 2.0, o1: f.ext - 1.2, pt: dw + 0.6, po: 2.6, size: { w: dw, bw: dw, d: 2.2, bd: 2.2 } }) >= 2;
      },
    },
    ablution: {
      ...base, H: [3.0, 3.4], size: { W: [3, 6], D: [3, 5] }, floors: ['tiles', 'tiles', 'concrete'], windows: [1, 1],
      plan(p, r) {
        const door = doorOf(p), walls = WALLS.filter(w => w !== door.wall);
        let n = 0;
        for (let k = 0; k < 4 && n < 2; k++) if (p.placeOnWall(r.child('wb' + k), req('wash_bench', r.child('w' + k)), r.shuffle(walls), { pref: (t, w) => -Math.abs(t - wallLen(p.room, w) / 2) })) n++;
        if (!n) return false;
        if (!p.placeOnWall(r.child('tk'), req('water_tank', r.child('tank')), r.shuffle(WALLS))) return false;
        for (let k = 0; k < r.int(0, 2); k++) p.placeOnWall(r.child('bk' + k), req('bucket', r.child('b' + k)), r.shuffle(WALLS));
        light(p, r, req);
        return true;
      },
    },
    shared_kitchen: {
      ...base, H: [3.6, 4.4], size: { W: [8, 13], D: [6, 10] }, floors: ['concrete', 'terrazzo', 'terrazzo'], windows: [2, 3],
      plan(p, r) {
        // the cooking on one wall, the plate wash by the door, rows of strips across the floor facing each other
        const door = doorOf(p), cw = r.pick(sides(door.wall)), near = (t, w) => -p.doorDist(w, t) * 0.4;
        if (!p.placeOnWall(r.child('cr'), req('cooking_range', r.child('range')), [cw])) return false;
        if (!p.placeOnWall(r.child('wt'), req('wash_trough', r.child('wash')), r.shuffle([door.wall, ...sides(door.wall)]), { pref: near })) return false;
        if (r.chance(0.6)) p.placeOnWall(r.child('sc'), req('serving_counter', r.child('serve')), [cw, opposite[door.wall]]);
        fixtures(p, r);
        const B = opposite[cw], f = frame(p, B), sl = q(Math.min(6, f.L - 2.2));
        return lay(p, r.child('rows'), req, 'floor_runner', B, { o0: 0.9, o1: f.ext - 2.4, pt: sl + 1, po: 1.5, flip: true, margin: 0.8, size: { w: sl, bw: sl } }) >= 3;
      },
    },
    pyre_shelter: {
      ...base, shutter: true, H: [4.2, 5.0], size: { W: [5, 8], D: [4.5, 6.5] }, floors: ['concrete'], windows: [0, 0],
      plan(p, r) {
        // a roofed platform open on its front: the pyre in the middle, wood stacked on a side wall, a bench for the family
        const door = doorOf(p), B = opposite[door.wall], pl = req('pyre_platform', r.child('pyre'));
        const rl = [[-pl.w / 4, pl.d / 2 + 0.45], [pl.w / 4, pl.d / 2 + 0.45], [0, -pl.d / 2 - 0.4]];
        const f = frame(p, B), c = f.P(f.L / 2, f.ext / 2);
        if (!p.placeFree(r.child('pp'), { ...pl, needsReach: true, reachLocal: rl }, { rys: [f.ry + Math.PI], score: (x, z) => -Math.hypot(x - c.x, z - c.z) })) return false;
        if (!p.placeOnWall(r.child('ws'), req('wood_stack', r.child('wood')), r.shuffle(sides(door.wall)))) return false;
        for (let k = 0; k < r.int(1, 2); k++) p.placeOnWall(r.child('bn' + k), req('bench_steel', r.child('b' + k)), r.shuffle(WALLS.filter(w => w !== door.wall)));
        if (r.chance(0.6)) p.placeOnWall(r.child('bk'), req('bucket', r.child('bk')), r.shuffle(WALLS));
        return true;
      },
    },
    small_hall: {
      ...base, H: [4.0, 5.0], size: { W: [6, 9], D: [8, 13] }, floors: ['terrazzo', 'tiles', 'planks'], windows: [2, 3],
      plan(p, r) {
        // the altar on the far wall, the cross over it, the lectern to one side, pews either side of a middle aisle
        const door = doorOf(p), B = opposite[door.wall], f = frame(p, B);
        const a = focus(p, r, 'altar', B);
        if (!a) return false;
        if (!hangOn(p, r.child('cx'), req, 'wall_plaque', [B], t => -Math.abs(t - a.t) * 4)) return false;
        const side = r.pick([-1, 1]), le = req('lectern', r.child('lect')), lp = f.P(a.t + side * (a.w / 2 + 0.9), FURN.altar.size.d[1] + 0.9);
        p.commit({ ...le, x: lp.x, z: lp.z, ry: f.ry, needsReach: true, reachLocal: [[0, -le.d / 2 - 0.3]] });   // the lectern where a body still gets round it
        const bw = q(Math.min(3.2, (f.L - 1.0 - 2 * p.bodyGap(0.5)) / 2));   // a walker's way down each side too (a 0.55 m slot by the wall closed one side's pews on public floors)
        if (bw < 2.0) return false;
        let rows = 0;
        const pitch = Math.max(1.0, (+FURN.pew.size.d[1] || +FURN.pew.size.d) + p.bodyGap(0));   // a pew and a body's way past it
        for (let o = 2.6 + 0.3; o + 0.3 <= f.ext - 1.2 && rows < 8; o += pitch) {
          let got = 0;
          for (const s of [-1, 1]) {
            const pw = req('pew', r.child('pw' + rows + s), { w: bw, bw }), at = f.P(f.L / 2 + s * (0.5 + bw / 2), o);
            if (p.commit({ ...pw, x: at.x, z: at.z, ry: f.ry + Math.PI, needsReach: true, reachLocal: seatReach({ ...pw }) })) got++;
          }
          if (got) rows++;
        }
        if (rows < 2 || p.items.filter(it => it.id === 'pew').length < 4) return false;
        light(p, r, req);
        dress(p, r, r.shuffle(['painting', 'plant']).slice(0, r.int(0, 2)));
        return true;
      },
    },
    washing_pens: {
      ...base, shutter: true, H: [3.4, 4.0], size: { W: [6, 10], D: [4.5, 7] }, floors: ['concrete'], windows: [0, 1],
      plan(p, r) {
        // the laundry yard's shed: pens in a row on the far wall and the sides, lines of washing across the middle
        const door = doorOf(p), B = opposite[door.wall];
        let n = 0;
        for (let k = 0; k < 9 && n < 6; k++) if (p.placeOnWall(r.child('wp' + k), req('wash_pen', r.child('w' + k)), k < 4 ? [B] : r.shuffle(sides(door.wall)), { step: 0.05 })) n++;
        if (n < 3) return false;
        let d = 0;
        for (let k = 0; k < 5 && d < 3; k++) if (p.placeFree(r.child('dl' + k), { ...req('drying_line', r.child('d' + k)), needsReach: true }, { score: spread(p, () => 0) })) d++;
        for (let k = 0; k < 5 && !d; k++) if (p.placeOnWall(r.child('dw' + k), { ...req('drying_line', r.child('dv' + k)), needsReach: true }, sides(door.wall), { step: 0.05 })) d++;   // a narrow shed: the line along a side wall
        if (!d) return false;
        for (let k = 0; k < r.int(1, 2); k++) p.placeOnWall(r.child('cb' + k), req('cloth_bundles', r.child('c' + k)), r.shuffle(WALLS));
        return true;
      },
    },
  };
}
export const FAITH_TYPES = ['sanctum', 'prayer_hall', 'ablution', 'shared_kitchen', 'pyre_shelter', 'small_hall', 'washing_pens'];
