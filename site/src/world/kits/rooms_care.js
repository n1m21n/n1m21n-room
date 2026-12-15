// Room pack P3, care (research/open-world/objects/pack-p3-care.md): consult room, ward, pharmacy, operating theatre,
// sample lab, dormitory, mess hall, big kitchen. The P1 public look and helpers; merged into ROOMS by rooms.js.
//   careRooms({ req, dress, fixtures }) -> { consult_room: kit, ... }
import { WALLS, wallLen, wallToRoom, itemPoint } from '../layout.js';
import { FURN } from './furniture.js';
import './furniture_learning.js';
import './furniture_care.js';                            // P3's pieces join FURN
import { q, opposite, doorOf, depthFrom, sides, base } from './rooms_public.js';

// a padded table's seats: the point just behind each, outside the footprint, must stay reached from the door
const seatReach = it => FURN[it.id].use({ w: it.bw, d: it.bd, h: it.h }).filter(u => u.kind === 'sit').map(u => [u.x, Math.sign(u.z || 1) * (it.d / 2 + 0.15)]);
const seated = it => ({ ...it, reachLocal: seatReach(it) });
const hangOn = (p, r, req, id, walls, pref) => p.placeHang(r, { ...req(id, r.child(id + p.items.length)), y: r.range(...FURN[id].at) }, walls, pref ? { pref } : {});
const byLength = p => [...WALLS].sort((a, b) => wallLen(p.room, b) - wallLen(p.room, a));

// a row of beds or cots, head to the wall, at a set pitch along each of the given walls (the door's span is skipped by commit)
function bedRows(p, r, req, id, walls, pitch, max) {
  let n = 0;
  for (const w of walls) {
    const L = wallLen(p.room, w), it0 = req(id, r.child(id + w)), pt = q(Math.max(it0.w + 0.1, pitch)), k = Math.floor((L - 0.2) / pt), a = (L - k * pt) / 2;
    for (let i = 0; i < k && n < max; i++) {
      const t = a + pt * (i + 0.5), it = req(id, r.child(id + w + i), { w: it0.w, bw: it0.w, d: it0.d, bd: it0.d }), at = wallToRoom(p.room, w, t, it.d / 2);
      const lie = FURN[id].use(it).find(u => u.kind === 'lie');              // the side he gets in from stays walkable
      if (p.commit({ ...it, x: at.x, z: at.z, ry: at.ry, wall: w, t, reachLocal: [[Math.sign(lie.x) * (it.w / 2 + 0.15), lie.z]] })) n++;
    }
  }
  return n;
}

export function careRooms({ req, dress, fixtures }) {
  return {
    consult_room: {
      ...base, plain: true, H: [3.0, 3.4], size: { W: [3.5, 5], D: [3, 4.5] }, floors: ['terrazzo', 'tiles', 'lino'], windows: [1, 1],
      plan(p, r) {
        // the doctor's desk off the wall facing the door, his chair behind it; the couch on another wall, the screen by it
        const door = doorOf(p), dk = req('doctor_desk', r.child('desk')), gap = p.staffGap(FURN.doctor_desk.gap);
        if (!p.placeOnWall(r.child('dd'), { ...dk, gap, reachLocal: [[0, -dk.d / 2 - gap / 2]] }, r.shuffle(WALLS.filter(w => w !== door.wall)), { pref: (t, w) => (w === opposite[door.wall] ? 1 : 0) })) return false;
        const desk = p.items.find(i => i.id === 'doctor_desk');
        const couch = p.placeOnWall(r.child('cc'), req('exam_couch', r.child('couch')), r.shuffle(WALLS.filter(w => w !== desk.wall)), { pref: (t, w) => p.doorDist(w, t) * 0.3 });
        if (!couch) return false;
        const cpt = p.items.find(i => i.id === 'exam_couch');
        const scr = req('folding_screen', r.child('screen'));                // by the couch, not on it: placeFree tries only its best 400, so aim at a ring
        if (!p.placeFree(r.child('scr'), scr, { score: (x, z) => -Math.abs(Math.hypot(x - cpt.x, z - cpt.z) - 1.4), rys: [cpt.ry, cpt.ry + Math.PI / 2, cpt.ry - Math.PI / 2] })
          && !p.placeOnWall(r.child('scw'), scr, r.shuffle(WALLS), { pref: (t, w) => (w === cpt.wall ? 1 : 0) })) return false;
        if (r.chance(0.7)) p.placeOnWall(r.child('bs'), req('basin', r.child('basin')), r.shuffle(WALLS));
        if (r.chance(0.6)) hangOn(p, r.child('xr'), req, 'xray_viewer', [desk.wall, ...sides(desk.wall)]);
        if (r.chance(0.5)) hangOn(p, r.child('ec'), req, 'eye_chart', r.shuffle(WALLS));
        if (r.chance(0.5)) p.placeOnWall(r.child('al'), req('almirah', r.child('al')), r.shuffle(WALLS));
        fixtures(p, r, ['calendar']);
        return true;
      },
    },
    ward: {
      ...base, plain: true, size: { W: [7, 12], D: [6, 8] }, floors: ['terrazzo', 'terrazzo', 'tiles'], windows: [2, 3],
      plan(p, r) {
        // beds down the two long walls, a 2 m aisle between; the nurse's table at one end
        const [a, b] = byLength(p).filter((w, i, all) => i === 0 || w === opposite[all[0]]).slice(0, 2);
        const n = bedRows(p, r, req, 'ward_bed', [a, b], r.range(2.2, 2.5), 16);
        if (n < 4) return false;
        if (!p.placeOnWall(r.child('nt'), req('office_desk', r.child('nurse')), r.shuffle(sides(a)))) return false;
        if (r.chance(0.6)) p.placeOnWall(r.child('vb'), req('bench_steel', r.child('vb')), r.shuffle(sides(a)));
        if (r.chance(0.5)) p.placeOnWall(r.child('al'), req('almirah', r.child('al')), r.shuffle(sides(a)));
        fixtures(p, r);
        return true;
      },
    },
    pharmacy: {
      ...base, plain: true, H: [3.0, 3.4], size: { W: [4, 7], D: [3.5, 5] }, floors: ['terrazzo', 'tiles'], windows: [1, 1],
      plan(p, r) {
        // the counter across the room, facing the door; a staff gap at one end; racks on the wall behind
        const door = doorOf(p), back = opposite[door.wall], L = wallLen(p.room, back), ext = depthFrom(p.room, back);
        const staff = q(r.range(1.35, 1.55)), gap = q(r.range(0.95, 1.1)), Lc = q(L - gap);
        if (ext - staff - 0.6 < 1.6 || Lc < 2.4) return false;
        const atStart = r.chance(0.5), t = atStart ? gap + Lc / 2 : Lc / 2, pt = wallToRoom(p.room, back, t, staff + 0.3);
        const ci = req('pharm_counter', r.child('counter'), { w: Lc, bw: Lc });
        const probe = { x: pt.x, z: pt.z, ry: pt.ry };
        const mustReach = FURN.pharm_counter.use({ w: Lc, d: ci.d, h: ci.h }).filter(u => u.kind === 'work').map(u => { const a = itemPoint(probe, u.x, u.z - 0.1); return [a.x, a.z]; });
        const gp = wallToRoom(p.room, back, atStart ? gap / 2 : Lc + gap / 2, staff + 0.3);
        const flap = (gp.x - pt.x) * Math.cos(pt.ry) - (gp.z - pt.z) * Math.sin(pt.ry) < 0 ? -1 : 1;
        if (!p.commit({ ...ci, x: pt.x, z: pt.z, ry: pt.ry, mustReach, flap })) return false;
        let racks = 0;
        for (let k = 0; k < r.int(2, 4) + 1 && racks < 4; k++) if (p.placeOnWall(r.child('mr' + k), req('medicine_rack', r.child('m' + k)), [back])) racks++;
        if (racks < 2) return false;
        if (r.chance(0.5)) p.placeOnWall(r.child('fr'), req('fridge', r.child('fr')), [back, ...sides(back)]);
        if (r.chance(0.6)) p.placeOnWall(r.child('bn'), req('bench_steel', r.child('bn')), r.shuffle([door.wall, ...sides(back)]));
        hangOn(p, r.child('cross'), req, 'cross_board', r.shuffle([back, ...sides(back)]));
        // the rest of the stock round the walls: cartons waiting to be shelved, cupboards, the papers pinned up
        for (const [k, id] of ['glass_cupboard', 'cartons', 'steel_rack', 'cartons', 'water_cooler'].entries()) p.placeOnWall(r.child('x' + k), req(id, r.child('x' + k)), r.shuffle(WALLS));
        for (const [k, id] of ['notice_board', 'chart', 'wall_shelf', 'calendar'].entries()) if (FURN[id].at) hangOn(p, r.child('h' + k), req, id, r.shuffle(WALLS));
        fixtures(p, r);
        return true;
      },
    },
    operating_theatre: {
      ...base, plain: true, wet: true, size: { W: [5, 7], D: [5, 7] }, floors: ['tiles', 'terrazzo'], windows: [0, 0],
      plan(p, r) {
        // the table in the middle (its long side across the door's view), the machine at its head, the trolley at its foot
        const door = doorOf(p), ry = wallToRoom(p.room, sides(door.wall)[0], 0, 0).ry + Math.PI / 2;
        const ot = req('ot_table', r.child('table'), {});
        ot.d = ot.bd;                                                    // no pad: the room round it is kept by the 1.2 m below
        const tb = p.commit({ ...ot, x: r.jitter(0.25), z: r.jitter(0.25), ry, needsReach: true });
        if (!tb) return false;
        const lim = 1.2;                                                 // the team's ring: nothing but the machine and trolley inside
        const am = req('anaesthesia_machine', r.child('am')), ap = itemPoint(tb, -tb.bw / 2 - 0.05, -tb.bd / 2 - am.d / 2 - 0.55);
        if (!p.commit({ ...am, x: ap.x, z: ap.z, ry: tb.ry + Math.PI, needsReach: true })) return false;
        const it = req('instrument_trolley', r.child('it')), ip = itemPoint(tb, tb.bw / 2 - 0.4, tb.bd / 2 + 0.75 + it.d / 2);
        if (!p.commit({ ...it, x: ip.x, z: ip.z, ry: tb.ry, needsReach: true })) return false;
        const ring = (x, z) => { const dx = x - tb.x, dz = z - tb.z, u = dx * Math.cos(tb.ry) - dz * Math.sin(tb.ry), v = dx * Math.sin(tb.ry) + dz * Math.cos(tb.ry); return Math.abs(u) < tb.bw / 2 + lim && Math.abs(v) < tb.bd / 2 + lim; };
        if (!p.placeOnWall(r.child('ss'), req('scrub_sink', r.child('sink')), r.shuffle(WALLS), { pref: (t, w) => -p.doorDist(w, t) * 0.3 })) return false;
        if (r.chance(0.7)) p.placeOnWall(r.child('gc'), req('glass_cupboard', r.child('gc')), r.shuffle(WALLS));
        if (p.items.some(i => !['ot_table', 'anaesthesia_machine', 'instrument_trolley'].includes(i.id) && ring(i.x, i.z))) return false;
        // up on the walls, clear of the team's ring: the film viewer, the shelves, the charts
        for (const [k, id] of ['xray_viewer', 'wall_shelf', 'chart', 'wall_shelf', 'chart'].entries()) if (FURN[id].at) hangOn(p, r.child('h' + k), req, id, r.shuffle(WALLS));
        fixtures(p, r, ['wall_clock']);
        return true;
      },
    },
    sample_lab: {
      ...base, plain: true, H: [3.0, 3.4], wet: true, size: { W: [3.5, 5], D: [3, 4.5] }, floors: ['tiles', 'terrazzo', 'lino'], windows: [1, 1],
      plan(p, r) {
        const door = doorOf(p);
        let n = 0;
        for (let k = 0; k < r.int(1, 2) + 1 && n < 2; k++) if (p.placeOnWall(r.child('pc' + k), req('path_counter', r.child('c' + k)), r.shuffle(WALLS.filter(w => w !== door.wall)))) n++;
        if (!n) return false;
        if (!p.placeOnWall(r.child('cc'), req('collection_chair', r.child('chair')), r.shuffle(WALLS), { pref: (t, w) => -p.doorDist(w, t) * 0.3 })) return false;
        if (r.chance(0.6)) p.placeOnWall(r.child('fr'), req('fridge', r.child('fr')), r.shuffle(WALLS));
        if (r.chance(0.5)) p.placeOnWall(r.child('bs'), req('basin', r.child('bs')), r.shuffle(WALLS));
        if (r.chance(0.5)) hangOn(p, r.child('ch'), req, 'chart', r.shuffle(WALLS));
        fixtures(p, r);
        return true;
      },
    },
    dormitory: {
      ...base, plain: true, lodges: true, H: [3.0, 3.4], size: { W: [6, 10], D: [5, 8] }, floors: ['concrete', 'terrazzo', 'tiles'], windows: [2, 3],
      plan(p, r) {
        const [a, b] = byLength(p).filter((w, i, all) => i === 0 || w === opposite[all[0]]).slice(0, 2);
        const n = bedRows(p, r, req, 'iron_cot', [a, b], r.range(1.6, 1.8), 16);
        if (n < 4) return false;
        for (let k = 0; k < r.int(0, 2); k++) p.placeOnWall(r.child('al' + k), req('almirah', r.child('a' + k)), r.shuffle(sides(a)));
        fixtures(p, r);
        return true;
      },
    },
    mess_hall: {
      ...base, plain: true, size: { W: [8, 14], D: [6, 10] }, floors: ['terrazzo', 'concrete', 'tiles'], windows: [2, 3],
      plan(p, r) {
        const door = doorOf(p), far = opposite[door.wall];
        if (!p.placeOnWall(r.child('sc'), req('serving_counter', r.child('sc')), [far, ...r.shuffle(sides(far))])) return false;
        if (!p.placeOnWall(r.child('wt'), req('wash_trough', r.child('wt')), r.shuffle(WALLS.filter(w => w !== far)), { pref: (t, w) => -p.doorDist(w, t) * 0.2 })) return false;
        // long tables, all one way (along the room's long side), spread over the floor
        const ry = p.room.W >= p.room.D ? 0 : Math.PI / 2;
        const spread = (x, z) => Math.min(4, ...p.items.filter(i => i.id === 'mess_table').map(i => Math.hypot(i.x - x, i.z - z))) - Math.hypot(x, z) * 0.1;
        let n = 0; const want = r.int(3, 6);
        for (let k = 0; k < want + 3 && n < want; k++) if (p.placeFree(r.child('t' + k), seated(req('mess_table', r.child('mt' + k))), { score: spread, rys: [ry] })) n++;
        if (n < 2) return false;
        if (r.chance(0.6)) p.placeOnWall(r.child('wc'), req('water_cooler', r.child('wc')), r.shuffle(WALLS));
        if (r.chance(0.5)) hangOn(p, r.child('nb'), req, 'notice_board', r.shuffle(WALLS));
        fixtures(p, r);
        return true;
      },
    },
    big_kitchen: {
      ...base, plain: true, wet: true, size: { W: [5, 9], D: [4, 7] }, floors: ['concrete', 'tiles', 'concrete'], windows: [1, 2],
      plan(p, r) {
        const door = doorOf(p);
        if (!p.placeOnWall(r.child('cr'), req('cooking_range', r.child('range')), r.shuffle(WALLS.filter(w => w !== door.wall)), { pref: (t, w) => p.doorDist(w, t) * 0.2 })) return false;
        // both cooks' places at a table, one on each long side, stay walkable
        const prep = id => { const t = req('prep_table', r.child(id)); return { ...t, needsReach: true, reachLocal: [[-t.w / 4, t.d / 2 + 0.3], [t.w / 4, -t.d / 2 - 0.3]] }; };
        if (!p.placeFree(r.child('pt'), prep('prep'), { rys: [0, Math.PI / 2] })) return false;
        if (!p.placeOnWall(r.child('wt'), req('wash_trough', r.child('wt')), r.shuffle(WALLS))) return false;
        if (r.chance(0.7)) p.placeOnWall(r.child('sk'), req('sacks', r.child('sk')), r.shuffle(WALLS));
        if (r.chance(0.6)) p.placeOnWall(r.child('sr'), req('store_rack', r.child('sr')), r.shuffle(WALLS));
        if (r.chance(0.4)) p.placeOnWall(r.child('fr'), req('fridge', r.child('fr')), r.shuffle(WALLS));
        // a big kitchen carries more the bigger it is: a second table, stores along the walls, the day's rota
        const big = Math.floor(p.room.W * p.room.D / 15);
        if (big > 1) p.placeFree(r.child('pt2'), prep('prep2'), { rys: [0, Math.PI / 2] });
        for (let k = 0; k < big + 1; k++) { const id = r.pick(['store_rack', 'sacks', 'crate_stack', 'oil_drums', 'steel_rack']); p.placeOnWall(r.child('x' + k), req(id, r.child('x' + k)), r.shuffle(WALLS)); }
        for (const [k, id] of ['wall_shelf', 'notice_board', 'wall_shelf', 'calendar'].entries()) if (FURN[id].at) hangOn(p, r.child('h' + k), req, id, r.shuffle(WALLS));
        fixtures(p, r);
        return true;
      },
    },
  };
}
export const CARE_TYPES = ['consult_room', 'ward', 'pharmacy', 'operating_theatre', 'sample_lab', 'dormitory', 'mess_hall', 'big_kitchen'];
