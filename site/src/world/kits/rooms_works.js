// Room pack P7, works (research/open-world/objects/pack-p7-works.md): garage bay, control room, plant room, machine
// hall, platform, weighbridge cabin. The P1 public look and helpers; merged into ROOMS by rooms.js. The garage bay and
// the platform open on their whole front (kit.shutter, as P5's stall).
//   worksRooms({ req, dress, fixtures }) -> { garage_bay: kit, ... }
import { WALLS, wallLen, wallToRoom, spreadScore } from '../layout.js';
import { FURN } from './furniture.js';
import './furniture_works.js';                           // P7's pieces join FURN
import { q, opposite, doorOf, depthFrom, sides, base } from './rooms_public.js';

const hangOn = (p, r, req, id, walls, pref) => p.placeHang(r, { ...req(id, r.child(id + p.items.length)), y: r.range(...FURN[id].at) }, walls, pref ? { pref } : {});
const frame = (p, B) => ({ L: wallLen(p.room, B), ext: depthFrom(p.room, B), ry: wallToRoom(p.room, B, 0, 0).ry, P: (t, o) => wallToRoom(p.room, B, t, o) });
const spread = spreadScore;                           // layout.js: spread out from what is already down
const usesReach = (id, it) => (FURN[id].use ? FURN[id].use({ w: it.bw, d: it.bd, h: it.h }) : []).map(u => [u.x, u.z]);
const withReach = (id, it) => ({ ...it, needsReach: true, reachLocal: usesReach(id, it) });
const fromFront = it => ({ ...it, needsReach: true, reachLocal: [[0, (it.bd ?? it.d) / 2 + 0.15]] });   // a seat is sat on from in front

export function worksRooms({ req, dress, fixtures }) {
  return {
    garage_bay: {
      ...base, plain: true, shutter: true, H: [4.5, 5.5], size: { W: [7, 12], D: [8, 12] }, floors: ['concrete'], windows: [0, 1], noFan: true,
      plan(p, r) {
        // the vehicles nose-out to the shutter, a pit in one bay, the bench and tyres along the walls
        const door = doorOf(p), B = opposite[door.wall], f = frame(p, B);
        const bench = req('mech_bench', r.child('bench'));
        if (!p.placeOnWall(r.child('mb'), withReach('mech_bench', bench), r.shuffle(sides(door.wall)))) return false;
        hangOn(p, r.child('tb'), req, 'tool_board', [p.items.at(-1).wall], t => -Math.abs(t - p.items.find(i => i.id === 'mech_bench').t) * 3);
        const pit = req('service_pit', r.child('pit'));
        const tp = r.range(1.6, f.L - 1.6), pp = f.P(tp, f.ext - 0.6 - pit.d / 2);
        let pitOk = p.commit({ ...withReach('service_pit', pit), x: pp.x, z: pp.z, ry: f.ry });
        if (!pitOk) pitOk = p.placeFree(r.child('pf'), withReach('service_pit', pit), { rys: [f.ry], score: (x, z) => -Math.hypot(x, z) * 0.1 });
        if (!pitOk) return false;
        let v = 0; const big = [];                                     // a vehicle that would not go in: none at least as big will
        for (let k = 0; k < 4 && v < 2; k++) {
          const vh = req('vehicle', r.child('v' + k)); if (big.some(b => vh.w >= b.w && vh.d >= b.d)) continue;
          if (p.placeFree(r.child('vp' + k), { ...vh, needsReach: true, reachLocal: [[vh.w / 2 + 0.4, 0], [-vh.w / 2 - 0.4, 0]] }, { rys: [f.ry], score: spread(p, () => 0) })) v++; else big.push(vh);
        }
        // none of the long ones fits: a short one, in whichever way round it goes
        for (let k = 0; k < 4 && !v; k++) {
          const vh = { ...req('vehicle', r.child('short' + k)), w: 2.2, d: k < 2 ? 5.5 : 4.8 };
          if (k % 2 === 0 && big.some(b => b.w <= 2.2 && b.d <= vh.d)) continue;       // the same way round as a long one that would not go in
          if (p.placeFree(r.child('sp' + k), { ...vh, needsReach: true, reachLocal: [[vh.w / 2 + 0.4, 0], [-vh.w / 2 - 0.4, 0]] }, { rys: [k % 2 ? f.ry + Math.PI / 2 : f.ry], score: spread(p, () => 0) })) v++;
        }
        // no vehicle fits between the doors: it is out on its run, the pit and the bench stay
        for (let k = 0; k < r.int(1, 3); k++) p.placeOnWall(r.child('ty' + k), req(r.pick(['tyre_stack', 'oil_drums']), r.child('t' + k)), r.shuffle([B, ...sides(door.wall)]));
        hangOn(p, r.child('tube'), req, 'tube_light', r.shuffle(WALLS));
        return true;
      },
    },
    control_room: {
      ...base, plain: true, H: [3.2, 3.6], size: { W: [4, 7], D: [4, 6] }, floors: ['lino', 'terrazzo', 'tiles'], windows: [1, 2],
      plan(p, r) {
        // the panel along the far wall, the duty desk with its phones on a side wall, a records rack
        const door = doorOf(p), B = opposite[door.wall], L = wallLen(p.room, B);
        const pn = req('control_panel', r.child('panel'));
        if (!p.placeOnWall(r.child('cp'), { ...withReach('control_panel', { ...pn, w: Math.min(pn.w, L - 0.6), bw: Math.min(pn.w, L - 0.6) }) }, [B, ...sides(B)], { pref: (t, w) => (w === B ? 2 : 0) - Math.abs(t - wallLen(p.room, w) / 2) })) return false;
        if (!p.placeOnWall(r.child('cd'), withReach('control_desk', req('control_desk', r.child('desk'))), [...r.shuffle(sides(B)), B, door.wall])) return false;
        for (let k = 0; k < r.int(1, 2); k++) p.placeOnWall(r.child('ch' + k), req('steel_chair', r.child('c' + k)), r.shuffle(WALLS));
        if (r.chance(0.6)) p.placeOnWall(r.child('rr'), req('records_rack', r.child('rr')), r.shuffle(WALLS));
        if (r.chance(0.5)) hangOn(p, r.child('nb'), req, 'notice_board', r.shuffle(WALLS));
        fixtures(p, r, ['wall_clock']);
        return true;
      },
    },
    plant_room: {
      ...base, plain: true, H: [3.6, 4.4], size: { W: [5, 9], D: [4, 7] }, floors: ['concrete'], windows: [0, 1],
      plan(p, r) {
        // pumps on their plinths across the floor, pipes along the far wall, gauges, the starter panel on a side wall
        const door = doorOf(p), B = opposite[door.wall], dp = wallToRoom(p.room, door.wall, (door.t0 + door.t1) / 2, 0.3);
        if (!hangOn(p, r.child('pr'), req, 'pipe_run', [B]) && !sides(B).some(w => hangOn(p, r.child('pr' + w), req, 'pipe_run', [w]))) return false;   // a side wall where a window takes the far one
        // the starter panel first: four pumps spread over a small floor left it no wall (two in three plans failed there)
        if (!p.placeOnWall(r.child('sg'), withReach('switchgear', req('switchgear', r.child('sg'))), r.shuffle(sides(door.wall)))) return false;
        let n = 0;
        for (let k = 0; k < 8 && n < 4; k++) if (p.placeFree(r.child('ps' + k), withReach('pump_set', req('pump_set', r.child('p' + k))), { score: spread(p, (x, z) => Math.hypot(x - dp.x, z - dp.z) * 0.2) })) n++;
        if (n < 2) return false;
        if (!hangOn(p, r.child('gb'), req, 'gauge_board', r.shuffle(WALLS))) return false;
        if (r.chance(0.5)) p.placeOnWall(r.child('od'), req('oil_drums', r.child('od')), r.shuffle(WALLS));
        hangOn(p, r.child('tube'), req, 'tube_light', r.shuffle(WALLS));
        // what a pump man gathers round him over the years: spares on a rack, a drum, a bucket under the leaking gland,
        // a second run of pipe where a wall takes it, the shift's notices and its clock
        const extra = r.child('extra');
        for (const [k, id] of extra.shuffle(['steel_rack', 'bucket', 'cartons', 'steel_chair', 'oil_drums']).slice(0, extra.int(2, 4)).entries()) p.placeOnWall(extra.child('f' + k), req(id, extra.child('i' + k)), extra.shuffle(WALLS));
        if (extra.chance(0.7)) hangOn(p, extra.child('pr2'), req, 'pipe_run', extra.shuffle(sides(B)));
        for (const [k, id] of extra.shuffle(['notice_board', 'wall_clock', 'calendar']).slice(0, extra.int(1, 3)).entries()) hangOn(p, extra.child('h' + k), req, id, extra.shuffle(WALLS));
        return true;
      },
    },
    machine_hall: {
      ...base, plain: true, H: [3.6, 4.2], size: { W: [8, 14], D: [6, 10] }, floors: ['terrazzo', 'lino'], windows: [1, 2],
      plan(p, r) {
        // the exchange: rows of racks across the hall with 1.2 m aisles, the switchgear on a wall, the lineman's desk
        const door = doorOf(p), B = opposite[door.wall], f = frame(p, B);
        if (!p.placeOnWall(r.child('sg'), withReach('switchgear', req('switchgear', r.child('sg'))), r.shuffle(sides(door.wall)))) return false;
        if (!p.placeOnWall(r.child('dk'), req('office_desk', r.child('desk')), r.shuffle([door.wall, ...sides(door.wall)]), { pref: (t, w) => -p.doorDist(w, t) * 0.3 })) return false;
        const rk = req('exchange_rack', r.child('rk')), pitch = q(rk.w + 0.6), nrow = Math.floor((f.L - 2.4) / pitch);
        let n = 0;
        for (let o = 1.0 + rk.d / 2; o + rk.d / 2 <= f.ext - 1.6; o += q(rk.d + 1.2)) for (let i = 0; i < nrow; i++) {
          const at = f.P(1.2 + pitch * (i + 0.5), o);
          if (p.commit({ ...withReach('exchange_rack', req('exchange_rack', r.child('r' + n + o.toFixed(1) + i), { w: rk.w, bw: rk.w, h: rk.h })), x: at.x, z: at.z, ry: f.ry })) n++;
        }
        if (n < 4) return false;
        fixtures(p, r, ['wall_clock']);
        return true;
      },
    },
    platform: {
      ...base, plain: true, shutter: true, H: [4.0, 5.0], size: { W: [10, 16], D: [4.5, 7] }, floors: ['concrete', 'terrazzo'], windows: [0, 0],
      plan(p, r) {
        // the platform shed, open to the track: benches and the tea stall on the back wall, the clock over the middle
        const door = doorOf(p), B = opposite[door.wall], L = wallLen(p.room, B);
        if (!p.placeOnWall(r.child('ts'), { ...req('tea_stall', r.child('tea')), gap: FURN.tea_stall.gap, reachLocal: usesReach('tea_stall', req('tea_stall', r.child('tea'))) }, [B, ...sides(door.wall)], { pref: (t, w) => (w === B ? 1 : 0) })) return false;
        let b = 0;
        for (let k = 0; k < 8 && b < 5; k++) if (p.placeOnWall(r.child('bn' + k), req('bench_steel', r.child('b' + k)), [B], { pref: t => -Math.abs(t - L * (k + 0.5) / 6) })) b++;
        if (b < 3) return false;
        if (!hangOn(p, r.child('ck'), req, 'station_clock', [B], t => -Math.abs(t - L / 2))) return false;
        hangOn(p, r.child('tt'), req, 'timetable', r.shuffle([B, ...sides(door.wall)]));
        if (r.chance(0.6)) p.placeOnWall(r.child('wc'), req('water_cooler', r.child('wc')), r.shuffle(sides(door.wall)));
        // what waiting people read, and what they leave about
        for (const [k, id] of ['notice_board', 'timetable', 'wall_plaque', 'chart'].entries()) if (FURN[id]) hangOn(p, r.child('h' + k), req, id, r.shuffle([B, ...sides(door.wall)]));
        for (const [k, id] of r.shuffle(['cartons', 'cartons', 'plant', 'plant', 'bucket', 'water_filter']).slice(0, r.int(3, 5)).entries()) p.placeOnWall(r.child('x' + k), req(id, r.child('x' + k)), r.shuffle([B, ...sides(door.wall)]));
        return true;
      },
    },
    weighbridge: {
      ...base, plain: true, H: [3.0, 3.4], size: { W: [3, 4.5], D: [3, 4] }, floors: ['concrete', 'terrazzo'], windows: [1, 2],
      plan(p, r) {
        // the cabin by the bridge: the desk under the window, the readout over it, the slips in a rack
        if (!p.placeOnWall(r.child('dk'), req('office_desk', r.child('desk')), r.shuffle(WALLS), { pref: (t, w) => (p.under(w, t) ? 2 : 0) - p.doorDist(w, t) * -0.1 })) return false;
        const d = p.items.find(i => i.id === 'office_desk');
        if (!hangOn(p, r.child('wd'), req, 'weigh_display', r.shuffle(WALLS), (t, w) => (w === d.wall ? 1 : 0))) return false;
        p.placeOnWall(r.child('rr'), req('records_rack', r.child('rr')), r.shuffle(WALLS));
        p.placeOnWall(r.child('ch'), fromFront(req('steel_chair', r.child('ch'))), r.shuffle(WALLS));
        // where the drivers wait for their slip, and what the clerk keeps by him through a shift
        const extra = r.child('extra');
        for (const [k, id] of extra.shuffle(['bench_steel', 'water_filter', 'cartons', 'plant', 'bucket', 'sacks']).slice(0, extra.int(3, 5)).entries()) p.placeOnWall(extra.child('f' + k), id === 'bench_steel' ? fromFront(req(id, extra.child('i' + k))) : req(id, extra.child('i' + k)), extra.shuffle(WALLS));
        for (const [k, id] of extra.shuffle(['notice_board', 'wall_clock', 'chart']).entries()) if (FURN[id]) hangOn(p, extra.child('h' + k), req, id, extra.shuffle(WALLS));
        hangOn(p, extra.child('tube'), req, 'tube_light', extra.shuffle(WALLS));
        fixtures(p, r, ['calendar']);
        return true;
      },
    },
  };
}
export const WORKS_TYPES = ['garage_bay', 'control_room', 'plant_room', 'machine_hall', 'platform', 'weighbridge'];
