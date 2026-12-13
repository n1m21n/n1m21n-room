// Room pack P8, play (research/open-world/objects/pack-p8-play.md): sports hall, gym, pool, changing room, auditorium
// (a flat-floored hall, a raked hall or a cinema, by seed), projection room, pavilion, kiosk, glasshouse, bandstand. The
// P1 public look and helpers; merged into ROOMS by rooms.js. The pavilion, the kiosk and the bandstand open on their
// whole front (kit.shutter, as P5's stall).
//   playRooms({ req, dress, fixtures }) -> { sports_hall: kit, ... }
import { WALLS, wallLen, wallToRoom, itemRect, spreadScore } from '../layout.js';
import { FURN } from './furniture.js';
import './furniture_play.js';                            // P8's pieces join FURN
import { q, opposite, doorOf, depthFrom, sides, base } from './rooms_public.js';

const hangOn = (p, r, req, id, walls, pref) => p.placeHang(r, { ...req(id, r.child(id + p.items.length)), y: r.range(...FURN[id].at) }, walls, pref ? { pref } : {});
const frame = (p, B) => ({ L: wallLen(p.room, B), ext: depthFrom(p.room, B), ry: wallToRoom(p.room, B, 0, 0).ry, P: (t, o) => wallToRoom(p.room, B, t, o) });
const spread = spreadScore;                           // layout.js: spread out from what is already down
const usesReach = (id, it) => (FURN[id].use ? FURN[id].use({ w: it.bw, d: it.bd, h: it.h }) : []).map(u => [u.x, u.z]);
const withReach = (id, it) => ({ ...it, needsReach: true, reachLocal: usesReach(id, it) });
const benches = (p, r, req, walls, n, id = 'bench_steel') => { let b = 0; for (let k = 0; k < n * 3 && b < n; k++) if (p.placeOnWall(r.child('bn' + k), req(id, r.child('b' + k)), r.shuffle(walls))) b++; return b; };
// flat pieces in a grid on free floor (as P6's lay)
function lay(p, r, req, id, B, { o0, o1, pt, po, margin = 0.5, max = 99 }) {
  const f = frame(p, B), it0 = req(id, r.child(id)), n = Math.floor((f.L - 2 * margin + (pt - it0.w)) / pt), a = (f.L - (n * pt - (pt - it0.w))) / 2;
  let k = 0;
  for (let o = o0 + it0.d / 2; o + it0.d / 2 <= o1 && k < max; o += po) for (let i = 0; i < n && k < max; i++) {
    const at = f.P(a + i * pt + it0.w / 2, o), rect = itemRect(at.x, at.z, at.ry, -it0.w / 2, -it0.d / 2, it0.w / 2, it0.d / 2);
    if (!p.fits(rect, null)) continue;
    p.commit({ ...req(id, r.child(id + k)), x: at.x, z: at.z, ry: at.ry, flat: true }); k++;
  }
  return k;
}

export function playRooms({ req, dress, fixtures }) {
  return {
    sports_hall: {
      ...base, H: [7.0, 9.0], size: { W: [13, 17], D: [19, 24] }, floors: ['planks', 'concrete'], windows: [2, 4], noFan: true,
      plan(p, r) {
        // the court down the middle of the long way, the net across it, a hoop at each end, benches down the sides
        const court = req('court_lines', r.child('court'));
        p.commit({ ...court, x: 0, z: 0, ry: 0, flat: true });
        if (!p.commit({ ...req('net_posts', r.child('net')), x: 0, z: 0, ry: 0 })) return false;
        for (const w of ['N', 'S']) hangOn(p, r.child('hoop' + w), req, 'basket_hoop', [w], t => -Math.abs(t - p.room.W / 2));
        if (benches(p, r, req, ['E', 'W'], r.int(3, 5)) < 2) return false;
        if (!hangOn(p, r.child('sb'), req, 'scoreboard', r.shuffle(['E', 'W']))) return false;
        // round the edge, what a hall in use gathers: lockers, a drink, the rules and the clock
        for (let k = 0, n = r.int(2, 4); k < n; k++) p.placeOnWall(r.child('lk' + k), req('locker_bank', r.child('lk' + k)), r.shuffle(WALLS));
        p.placeOnWall(r.child('wc'), req('water_cooler', r.child('wc')), r.shuffle(WALLS));
        for (const [k, id] of ['notice_board', 'wall_clock', 'wall_plaque', 'chart', 'notice_board', 'painting'].entries()) if (FURN[id]) hangOn(p, r.child('h' + k), req, id, r.shuffle(WALLS));
        return true;
      },
    },
    gym: {
      ...base, H: [3.4, 4.0], size: { W: [6, 10], D: [5, 8] }, floors: ['concrete', 'lino'], windows: [1, 2],
      plan(p, r) {
        // the rack and the mirror on one wall, the benches out on the floor, mats where it is clear
        const door = doorOf(p), walls = r.shuffle(WALLS.filter(w => w !== door.wall));
        if (!p.placeOnWall(r.child('dr'), req('dumbbell_rack', r.child('dr')), walls)) return false;
        const rw = p.items.at(-1).wall;
        if (!hangOn(p, r.child('mr'), req, 'gym_mirror', [rw, ...walls])) return false;
        let n = 0;
        for (let k = 0; k < 8 && n < 3; k++) if (p.placeFree(r.child('wb' + k), withReach('weight_bench', req('weight_bench', r.child('w' + k))), { score: spread(p, () => 0) })) n++;
        if (n < 2) return false;
        lay(p, r, req, 'exercise_mat', opposite[door.wall], { o0: 0.6, o1: depthFrom(p.room, door.wall) - 1.4, pt: 1.0, po: 2.2, max: 4 });
        if (r.chance(0.5)) p.placeOnWall(r.child('wc'), req('water_cooler', r.child('wc')), r.shuffle(WALLS));
        fixtures(p, r, ['wall_clock']);
        return true;
      },
    },
    pool: {
      ...base, H: [5.0, 7.0], size: { W: [13, 17], D: [20, 26] }, floors: ['tiles'], windows: [2, 4], noFan: true,
      plan(p, r) {
        // the basin in the middle with a deck all round, the lifeguard's chair at its side, benches on the walls
        const { W, D } = p.room, bw = q(Math.min(10, W - 5.5)), bd = q(Math.min(20, D - 6));
        if (!p.commit({ ...req('pool_basin', r.child('basin'), { w: bw + 0.6, bw, d: bd + 0.6, bd }), x: 0, z: 0, ry: 0 })) return false;
        const side = r.pick([-1, 1]), lg = req('lifeguard_chair', r.child('lg'));
        const lgi = withReach('lifeguard_chair', lg);   // beside the water, facing it
        if (!p.placeFree(r.child('lgp'), lgi, { rys: [side > 0 ? -Math.PI / 2 : Math.PI / 2], score: (x, z) => -Math.abs(x - side * (bw / 2 + 1.1)) * 3 - Math.abs(z) * 0.3 })
          && !p.placeFree(r.child('lgq'), lgi, { rys: [side > 0 ? Math.PI / 2 : -Math.PI / 2], score: (x, z) => -Math.abs(x + side * (bw / 2 + 1.1)) * 3 - Math.abs(z) * 0.3 })) return false;
        if (benches(p, r, req, sides(doorOf(p).wall), r.int(2, 4)) < 2) return false;
        if (r.chance(0.5)) hangOn(p, r.child('ck'), req, 'station_clock', r.shuffle(WALLS));
        return true;
      },
    },
    changing_room: {
      ...base, H: [3.0, 3.4], size: { W: [4, 7], D: [4, 6] }, floors: ['tiles'], windows: [0, 1],
      plan(p, r) {
        // lockers on the walls, a bench before them, a shower in a corner, a basin
        const door = doorOf(p), walls = r.shuffle(WALLS.filter(w => w !== door.wall));
        // a bigger room takes more of each: a bank of lockers per ~8 m2 of floor, a shower per ~14, a bench per ~12, as many as fit
        const area = p.room.W * p.room.D, want = (per, top) => Math.max(1, Math.min(top, Math.floor(area / per)));
        let l = 0; for (let k = 0, n = want(8, 4); k < n * 2 && l < n; k++) if (p.placeOnWall(r.child('lk' + k), req('locker_bank', r.child('l' + k)), walls)) l++;
        if (!l) return false;
        const shower = k => p.placeOnWall(r.child('sh' + (k || '')), { ...req('shower', r.child('sh' + (k || '')), { w: 0.75, bw: 0.75, d: 0.75, bd: 0.75 }), reachLocal: [[0, 0.6]] }, r.shuffle(WALLS), { corner: true, pref: (t, w) => p.doorDist(w, t) });
        if (!shower(0)) return false;
        for (let k = 1, n = want(14, 3); k < n; k++) shower(k);
        for (let k = 0, n = want(12, 2); k < n; k++) {
          const cb = req('changing_bench', r.child('cb' + (k || '')));
          if (!p.placeFree(r.child('cbp' + (k || '')), withReach('changing_bench', cb), { score: spread(p, () => 0) }) && !k) return false;
        }
        p.placeOnWall(r.child('bs'), req('basin', r.child('bs')), r.shuffle(WALLS));
        for (let k = 0, n = r.int(1, 2); k < n; k++) hangOn(p, r.child('tw' + k), req, 'towel_rail', r.shuffle(WALLS));   // towels drying by the showers
        hangOn(p, r.child('nb'), req, 'notice_board', r.shuffle(WALLS));                                          // the pool's rules and timings
        return true;
      },
    },
    auditorium: {
      ...base, H: [6.0, 8.0], size: { W: [12, 18], D: [16, 24] }, floors: ['terrazzo', 'planks'], windows: [0, 0], noFan: true,
      plan(p, r) {
        // the stage (or the screen) on the far wall; rows of seats in two blocks with a centre aisle and side aisles; a
        // raked hall and a cinema climb a riser a row; a cross aisle at the back by the door
        const any = r.pick(['hall', 'raked', 'cinema']), variant = p.variant = p.room.show || any;
        const door = doorOf(p), B = opposite[door.wall], f = frame(p, B);
        let front;
        if (variant === 'cinema') {
          const sc = req('cinema_screen', r.child('scr')), w = q(Math.min(sc.w, f.L - 3));
          if (!p.placeHang(r.child('scp'), { ...sc, w, bw: w, y: r.range(...FURN.cinema_screen.at) }, [B], { pref: t => -Math.abs(t - f.L / 2) })) return false;
          front = 4.5;
        } else {
          const st = req('stage_block', r.child('stage')), w = q(Math.min(14, f.L - 3));
          if (!p.placeOnWall(r.child('stp'), { ...st, w, bw: w, reachLocal: [[0, st.d / 2 + 0.3]] }, [B], { pref: t => -Math.abs(t - f.L / 2) })) return false;
          if (r.chance(0.3)) hangOn(p, r.child('scr'), req, 'cinema_screen', [B], t => -Math.abs(t - f.L / 2));
          front = st.d + 2.0;
        }
        const aisle = 1.3, mid = 1.2, bw = q(Math.min(9, (f.L - 2 * aisle - mid) / 2)), pitch = 1.15;
        let n = 0, k = 0;
        for (let o = front + 0.275; o + 0.275 <= f.ext - 2.2; o += pitch, k++) for (const sgn of [-1, 1]) {
          const at = f.P(f.L / 2 + sgn * (mid / 2 + bw / 2), o), rise = variant === 'hall' ? 0 : q(0.15 * (k + 1));
          if (p.commit({ ...req('seat_row', r.child('row' + k + sgn), { w: bw, bw, h: rise }), x: at.x, z: at.z, ry: at.ry + Math.PI })) n++;
        }
        if (n < 6) return false;
        // curtains at the ends of the front wall, low lamps down both side walls
        for (const end of [0, 1]) hangOn(p, r.child('drape' + end), req, 'house_drape', [B], t => -Math.abs(t - end * f.L));
        for (const wall of ['N', 'S', 'E', 'W'].filter(w => w !== B && w !== opposite[B])) for (let i = 1; i <= 3; i++) hangOn(p, r.child('lamp' + wall + i), req, 'house_lamp', [wall], t => -Math.abs(t - f.ext * i / 4));
        fixtures(p, r, ['wall_clock']);
        return true;
      },
    },
    projection_room: {
      ...base, H: [3.0, 3.4], size: { W: [3, 5], D: [2.5, 4] }, floors: ['concrete'], windows: [0, 0], noFan: true,
      plan(p, r) {
        // the projectors at the ports in the wall to the hall, the reels on a rack, a chair
        const door = doorOf(p), B = opposite[door.wall], L = wallLen(p.room, B);
        let n = 0;
        for (let k = 0; k < 2; k++) if (p.placeOnWall(r.child('pj' + k), withReach('projector', req('projector', r.child('p' + k))), [B], { pref: t => -Math.abs(t - L * (k + 1) / 3) })) n++;
        if (!n) return false;
        if (!p.placeOnWall(r.child('rr'), req('reel_rack', r.child('rr')), r.shuffle(sides(B)))) return false;
        p.placeOnWall(r.child('ch'), req('steel_chair', r.child('ch')), r.shuffle(WALLS));
        fixtures(p, r, ['calendar']);
        return true;
      },
    },
    pavilion: {
      ...base, shutter: true, H: [3.4, 4.0], size: { W: [8, 14], D: [4, 6] }, floors: ['concrete', 'terrazzo'], windows: [0, 0], noFan: true,
      plan(p, r) {
        // benches along the back looking out on the field, the scoreboard over them, a water cooler
        const door = doorOf(p), B = opposite[door.wall];
        if (benches(p, r, req, [B], r.int(4, 6)) < 3) return false;
        if (!hangOn(p, r.child('sb'), req, 'scoreboard', [B])) return false;
        if (r.chance(0.6)) p.placeOnWall(r.child('wc'), req('water_cooler', r.child('wc')), r.shuffle(sides(door.wall)));
        if (r.chance(0.5)) hangOn(p, r.child('nb'), req, 'notice_board', r.shuffle(sides(door.wall)));
        return true;
      },
    },
    kiosk: {
      ...base, shutter: true, H: [3.0, 3.2], size: { W: [2.6, 3.4], D: [2.6, 3.4] }, floors: ['concrete'], windows: [0, 0], noFan: true,
      plan(p, r) {
        // the booth: a counter with its grille off the back wall, the seller behind it, a board of times
        const B = opposite[doorOf(p).wall], kc = req('kiosk_counter', r.child('kc'));
        if (!p.placeOnWall(r.child('kcp'), { ...kc, gap: FURN.kiosk_counter.gap, reachLocal: usesReach('kiosk_counter', kc) }, [B, ...sides(B)], { pref: (t, w) => (w === B ? 2 : 0) - Math.abs(t - wallLen(p.room, w) / 2) })) return false;   // the back wall, or a side where a window takes the back
        hangOn(p, r.child('nb'), req, 'notice_board', r.shuffle(sides(B)));
        return true;
      },
    },
    glasshouse: {
      ...base, H: [3.6, 4.6], size: { W: [6, 12], D: [5, 9] }, floors: ['concrete', 'tiles'], windows: [3, 5], noFan: true,
      plan(p, r) {
        // benches of pots in rows across the house, worked from both sides
        const door = doorOf(p), dp = wallToRoom(p.room, door.wall, (door.t0 + door.t1) / 2, 0.3);
        let n = 0;
        for (let k = 0; k < 10 && n < 6; k++) if (p.placeFree(r.child('pb' + k), withReach('plant_bench', req('plant_bench', r.child('b' + k))), { score: spread(p, (x, z) => Math.hypot(x - dp.x, z - dp.z) * 0.1) })) n++;
        if (n < 3) return false;
        if (r.chance(0.6)) p.placeOnWall(r.child('bk'), req('bucket', r.child('bk')), r.shuffle(WALLS));
        return true;
      },
    },
    bandstand: {
      ...base, shutter: true, H: [3.6, 4.4], size: { W: [6, 9], D: [6, 9] }, floors: ['terrazzo', 'concrete'], windows: [0, 0], noFan: true,
      plan(p, r) {
        // the band in an arc facing the open front, a chair and a stand each
        const door = doorOf(p), B = opposite[door.wall], f = frame(p, B), c = f.P(f.L / 2, f.ext - 0.3), R = Math.min(f.L / 2, f.ext) * 0.6;
        let n = 0;
        for (let k = 0; k < 12 && n < 7; k++) {
          const ms = req('music_stand', r.child('m' + k));
          if (p.placeFree(r.child('mp' + k), { ...ms, needsReach: true, reachLocal: [[0, -ms.d / 2 - 0.2]] }, { rys: [f.ry], score: spread(p, (x, z) => -Math.abs(Math.hypot(x - c.x, z - c.z) - R) * 0.6) })) n++;
        }
        if (n < 3) return false;
        return true;
      },
    },
  };
}
export const PLAY_TYPES = ['sports_hall', 'gym', 'pool', 'changing_room', 'auditorium', 'projection_room', 'pavilion', 'kiosk', 'glasshouse', 'bandstand'];
