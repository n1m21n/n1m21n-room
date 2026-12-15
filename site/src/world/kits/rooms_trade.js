// Room pack P5, trade (research/open-world/objects/pack-p5-trade.md): stall, shed, cold room, auction floor, hotel
// lobby, guest room, restaurant. The P1 public look and helpers; merged into ROOMS by rooms.js. The stall, shed and
// auction floor open on a rolling shutter (kit.shutter: planRoom widens the door across the wall).
//   tradeRooms({ req, dress, fixtures }) -> { stall: kit, ... }
import { WALLS, wallLen, wallToRoom, itemPoint, spreadScore } from '../layout.js';
import { FURN } from './furniture.js';
import './furniture_trade.js';                           // P5's pieces join FURN
import { q, opposite, doorOf, depthFrom, sides, base } from './rooms_public.js';

const seatReach = it => FURN[it.id].use({ w: it.bw, d: it.bd, h: it.h }).filter(u => u.kind === 'sit').map(u => [u.x, Math.sign(u.z || 1) * (it.d / 2 + 0.15)]);
const seated = it => ({ ...it, reachLocal: seatReach(it) });
const hangOn = (p, r, req, id, walls, pref) => p.placeHang(r, { ...req(id, r.child(id + p.items.length)), y: r.range(...FURN[id].at) }, walls, pref ? { pref } : {});
// free spots scored by their distance from what is already down (capped), so a run of heaps or stacks spreads out
// rather than every candidate crowding the first one's spot
const spread = spreadScore;                           // layout.js: spread out from what is already down
const doorPoint = p => { const d = doorOf(p); return wallToRoom(p.room, d.wall, (d.t0 + d.t1) / 2, 0.3); };
// a counter set off a wall with the clerk behind it (reception, till): its buy and work points both reached
const offWall = (p, r, req, id, walls, pref) => {
  const it = req(id, r.child(id)), us = FURN[id].use({ w: it.w, d: it.d, h: it.h });
  return p.placeOnWall(r.child(id + 'w'), { ...it, gap: FURN[id].gap, reachLocal: us.map(u => [u.x, Math.sign(u.z) * (it.d / 2 + 0.2)]) }, walls, { pref });
};

export function tradeRooms({ req, dress, fixtures }) {
  return {
    stall: {
      ...base, shutter: true, H: [3.0, 3.2], size: { W: [2.8, 3.4], D: [2.8, 3.4] }, floors: ['concrete', 'terrazzo'], windows: [0, 0],
      plan(p, r) {
        // the counter across the stall a step in from the shutter, a gap at one end; the plinth of goods behind the seller
        const door = doorOf(p), back = opposite[door.wall], L = wallLen(p.room, back), ext = depthFrom(p.room, back);
        const off = q(ext - 0.8 - 0.3), gap = 0.8, Lc = q(Math.min(3.2, L - gap));
        if (off - 0.3 < 1.25 || Lc < 1.6) return false;
        const atStart = r.chance(0.5), t = atStart ? L - Lc / 2 : Lc / 2, pt = wallToRoom(p.room, back, t, off);
        const ci = req('stall_counter', r.child('counter'), { w: Lc, bw: Lc }), probe = { x: pt.x, z: pt.z, ry: pt.ry };
        const mustReach = FURN.stall_counter.use({ w: Lc, d: ci.d, h: ci.h }).map(u => { const a = itemPoint(probe, u.x, u.z - Math.sign(u.z) * 0.1); return [a.x, a.z]; });
        const gp = wallToRoom(p.room, back, atStart ? (L - Lc) / 2 : Lc + (L - Lc) / 2, off);
        const flap = (gp.x - pt.x) * Math.cos(pt.ry) - (gp.z - pt.z) * Math.sin(pt.ry) < 0 ? -1 : 1;
        if (!p.commit({ ...ci, x: pt.x, z: pt.z, ry: pt.ry, mustReach, flap })) return false;
        const gpl = req('goods_plinth', r.child('plinth')); gpl.clear = Math.min(gpl.clear, off - 0.3 - gpl.d - 0.05);
        if (!p.placeOnWall(r.child('pl'), { ...gpl, w: Math.min(gpl.w, L - 0.9), bw: Math.min(gpl.w, L - 0.9) }, [back])) return false;
        if (r.chance(0.6)) p.placeOnWall(r.child('sk'), req(r.pick(['sacks', 'cartons']), r.child('sk')), sides(back));
        fixtures(p, r);
        return true;
      },
    },
    shed: {
      ...base, shutter: true, H: [3.8, 4.6], size: { W: [6, 10], D: [5, 8] }, floors: ['concrete', 'concrete', 'terrazzo'], windows: [0, 1],
      plan(p, r) {
        const door = doorOf(p), dp = doorPoint(p), near = (t, w) => -p.doorDist(w, t) * 0.3;
        if (!p.placeOnWall(r.child('sc'), req('platform_scale', r.child('scale')), sides(door.wall), { pref: near })) return false;
        if (!p.placeOnWall(r.child('dk'), req('office_desk', r.child('clerk')), r.shuffle([...sides(door.wall), door.wall]), { pref: near })) return false;
        let n = 0;
        for (let k = 0; k < 10 && n < 6; k++) if (p.placeFree(r.child('ss' + k), req('sack_stack', r.child('s' + k)), { score: spread(p, (x, z) => Math.hypot(x - dp.x, z - dp.z) * 0.3) })) n++;
        if (n < 3) return false;
        for (let k = 0; k < r.int(0, 3); k++) p.placeOnWall(r.child('cr' + k), req(r.pick(['crate_stack', 'cartons', 'sacks']), r.child('c' + k)), r.shuffle(WALLS));
        fixtures(p, r);
        return true;
      },
    },
    cold_room: {
      ...base, H: [3.0, 3.2], size: { W: [3, 5], D: [3, 4] }, floors: ['tiles', 'concrete'], windows: [0, 0],
      plan(p, r) {
        const door = doorOf(p);
        let n = 0;
        for (let k = 0; k < 7 && n < 4; k++) if (p.placeOnWall(r.child('cr' + k), req('cold_rack', r.child('r' + k)), r.shuffle(WALLS.filter(w => w !== door.wall)), { step: 0.05 })) n++;
        if (n < 2) return false;
        if (!hangOn(p, r.child('cu'), req, 'cooling_unit', r.shuffle(WALLS.filter(w => w !== door.wall)))) return false;
        if (r.chance(0.6)) p.placeOnWall(r.child('fc'), req('crate_stack', r.child('fc')), r.shuffle(WALLS));
        fixtures(p, r);
        return true;
      },
    },
    cutting_hall: {
      ...base, wet: true, H: [3.6, 4.2], size: { W: [6, 10], D: [5, 8] }, floors: ['tiles', 'concrete'], windows: [1, 2],
      plan(p, r) {
        // the slaughterhouse's hall: hook rails down the middle over their gutters, steel cutting tables on the walls, a
        // basin to wash at, the scale by the door, crates waiting for the cold store
        const door = doorOf(p);
        let n = 0;
        for (let k = 0; k < 6 && n < 2; k++) if (p.placeFree(r.child('hr' + k), { ...req('hook_rail', r.child('h' + k)), needsReach: true }, { score: spread(p, (x, z) => -Math.hypot(x, z) * 0.1) })) n++;
        if (!n) return false;
        let t = 0;
        for (let k = 0; k < 6 && t < 3; k++) if (p.placeOnWall(r.child('st' + k), req('steel_table', r.child('t' + k)), r.shuffle(WALLS.filter(w => w !== door.wall)), { step: 0.05 })) t++;
        if (t < 2) return false;
        p.placeOnWall(r.child('bs'), req('basin', r.child('bs')), r.shuffle(WALLS));
        if (r.chance(0.7)) p.placeOnWall(r.child('sc'), req('platform_scale', r.child('scale')), sides(door.wall), { pref: (t1, w) => -p.doorDist(w, t1) * 0.3 });
        if (r.chance(0.6)) p.placeOnWall(r.child('cs'), req('crate_stack', r.child('cs')), r.shuffle(WALLS));
        fixtures(p, r);
        return true;
      },
    },
    auction_floor: {
      ...base, shutter: true, H: [4.0, 4.8], size: { W: [8, 12], D: [7, 10] }, floors: ['concrete', 'concrete', 'terrazzo'], windows: [1, 2],
      plan(p, r) {
        // the auctioneer's stand on the far wall, the scale by the front, heaps on jute across the floor
        const door = doorOf(p), B = opposite[door.wall], LB = wallLen(p.room, B);
        if (!p.placeOnWall(r.child('st'), req('auction_stand', r.child('stand')), [B], { pref: t => -Math.abs(t - LB / 2) })) return false;
        if (!p.placeOnWall(r.child('sc'), req('platform_scale', r.child('scale')), sides(door.wall), { pref: (t, w) => -p.doorDist(w, t) * 0.3 })) return false;
        let n = 0;
        for (let k = 0; k < 12 && n < 7; k++) {
          const h = req('produce_heap', r.child('h' + k)), rl = [[-h.w / 5, -(h.d / 2 + 0.2)], [h.w / 5, h.d / 2 + 0.2]];
          if (p.placeFree(r.child('hp' + k), { ...h, needsReach: true, reachLocal: rl }, { score: spread(p, (x, z) => -Math.hypot(x, z) * 0.2) })) n++;
        }
        if (n < 3) return false;
        for (let k = 0; k < r.int(1, 3); k++) p.placeOnWall(r.child('bn' + k), req('bench_steel', r.child('b' + k)), r.shuffle(sides(door.wall)));
        if (r.chance(0.5)) p.placeOnWall(r.child('sk'), req('sacks', r.child('sk')), r.shuffle(WALLS));
        fixtures(p, r);
        return true;
      },
    },
    hotel_lobby: {
      ...base, H: [3.4, 3.8], size: { W: [6, 9], D: [5, 7] }, floors: ['terrazzo', 'terrazzo', 'tiles'], windows: [1, 2],
      plan(p, r) {
        // the reception desk off the wall facing the door, keys behind; a sofa and armchairs round a table on a side wall
        const door = doorOf(p), B = opposite[door.wall], LB = wallLen(p.room, B);
        const rd = offWall(p, r, req, 'reception_desk', [B, ...sides(door.wall)], (t, w) => (w === B ? 2 - Math.abs(t - LB / 2) * 0.5 : 0));
        if (!rd) return false;
        hangOn(p, r.child('kr'), req, 'key_rack', [rd.wall], t => -Math.abs(t - rd.t) * 3);
        // the lounge set goes down whole or not at all: where the chairs find no room the sofa moves along the wall,
        // and with no room at the table's ends one chair faces the sofa across it
        const sofa = req('sofa', r.child('sofa'));
        let a = 0;
        for (const at of [0.5, 0.3, 0.7]) {
          const snap = p.snapshot(), n = at === 0.5 ? '' : at;
          const s = p.placeOnWall(r.child('so' + n), sofa, sides(rd.wall).concat(rd.wall === B ? [] : [B]).filter(w => w !== door.wall), { pref: (t, w) => -Math.abs(t - wallLen(p.room, w) * at) * 0.5 });
          if (!s) { p.restore(snap); continue; }
          const ct = req('coffee_table', r.child('ct')), cp = itemPoint(s, 0, s.d / 2 + 0.65 + ct.d / 2);   // room to walk in between and sit down
          const c = p.commit({ ...ct, w: Math.min(ct.w, s.w - 0.3), bw: Math.min(ct.w, s.w - 0.3), x: cp.x, z: cp.z, ry: s.ry });
          if (c) {
            for (const side of [-1, 1]) {
              const ac = req('armchair', r.child('ac' + side)), ap = itemPoint(c, side * (c.w / 2 + 0.55 + ac.d / 2), 0);
              if (p.commit({ ...ac, overKeep: true, reachLocal: [[0, ac.d / 2 + 0.2]], x: ap.x, z: ap.z, ry: c.ry - side * Math.PI / 2 })) a++;
            }
            if (!a) { const ac = req('armchair', r.child('ac0')), ap = itemPoint(c, 0, c.d / 2 + 0.55 + ac.d / 2); if (p.commit({ ...ac, overKeep: true, reachLocal: [[0, ac.d / 2 + 0.2]], x: ap.x, z: ap.z, ry: c.ry + Math.PI })) a++; }
          }
          if (a) break;
          p.restore(snap);
        }
        if (!a) return false;
        if (r.chance(0.5)) p.placeOnWall(r.child('bn'), req('bench_steel', r.child('bn')), r.shuffle(WALLS));
        fixtures(p, r, ['wall_clock']);
        dress(p, r, r.shuffle(['plant', 'plant', 'painting', 'painting']).slice(0, r.int(2, 4)));
        return true;
      },
    },
    guest_room: {
      ...base, H: [3.0, 3.4], size: { W: [3.5, 4.5], D: [3.5, 4.5] }, floors: ['terrazzo', 'tiles', 'lino'], windows: [1, 1],
      plan(p, r) {
        const bed = req('guest_bed', r.child('bed')), door = doorOf(p);
        const b = p.placeOnWall(r.child('b'), bed, WALLS.filter(w => w !== door.wall), { pref: (t, w) => p.doorDist(w, t) * 0.5 - Math.abs(t - wallLen(p.room, w) / 2) * 0.8 - (p.under(w, t) ? 0.5 : 0) });
        if (!b) return false;
        const ns = req('nightstand', r.child('ns'));
        let got = false;
        for (const side of r.shuffle([-1, 1])) { const t = b.t + side * (b.w / 2 + ns.w / 2 + 0.04), pt = wallToRoom(p.room, b.wall, t, ns.d / 2); if (p.commit({ ...ns, x: pt.x, z: pt.z, ry: pt.ry, wall: b.wall, t })) { got = true; break; } }
        if (!got && !p.placeOnWall(r.child('ns'), ns, r.shuffle(WALLS), { pref: (t, w) => (w === b.wall ? 2 - Math.abs(t - b.t) : 0) })) return false;
        if (!p.placeOnWall(r.child('wr'), req('wardrobe', r.child('wr')), r.shuffle(WALLS), { pref: (t, w) => (w === b.wall ? -1 : 0) })) return false;
        if (!p.placeOnWall(r.child('lr'), req('luggage_rack', r.child('lr')), r.shuffle(WALLS))) return false;
        if (r.chance(0.5)) p.placeOnWall(r.child('dk'), req('desk', r.child('dk')), r.shuffle(WALLS), { pref: (t, w) => (p.under(w, t) ? 2 : 0) });
        fixtures(p, r);
        dress(p, r, r.shuffle(['painting', 'painting', 'plant']).slice(0, r.int(1, 2)));
        return true;
      },
    },
    restaurant: {
      ...base, H: [3.4, 3.8], size: { W: [7, 11], D: [6, 9] }, floors: ['terrazzo', 'tiles', 'terrazzo'], windows: [1, 2],
      plan(p, r) {
        // the till by the door, the basin beside it, tables for four in rows across the room
        const door = doorOf(p), near = (t, w) => -p.doorDist(w, t) * 0.4;
        const cc = offWall(p, r, req, 'cash_counter', [...sides(door.wall), door.wall], near);
        if (!cc) return false;
        hangOn(p, r.child('mb'), req, 'menu_board', [cc.wall, ...sides(door.wall)], (t, w) => (w === cc.wall ? 1 - Math.abs(t - cc.t) : 0));
        if (!p.placeOnWall(r.child('bs'), req('basin', r.child('basin')), r.shuffle([door.wall, ...sides(door.wall)]), { pref: near })) return false;
        // the back row's chairs a body's width off the wall, so a diner reaches them
        const B = opposite[door.wall], L = wallLen(p.room, B), ext = depthFrom(p.room, B), t0 = req('cafe_table', r.child('t'));
        const pt = q(t0.w + 1.0), po = q(t0.d + 0.6), nt = Math.floor((L - 0.6) / pt), a = (L - nt * pt) / 2;
        let n = 0;
        for (let o = 0.75 + t0.d / 2; o + t0.d / 2 <= ext - 1.4; o += po) for (let i = 0; i < nt; i++) {
          const it = req('cafe_table', r.child('t' + n + o.toFixed(1) + i), { w: t0.w, bw: t0.w, d: t0.d, bd: t0.bd }), at = wallToRoom(p.room, B, a + pt * (i + 0.5), o);
          if (p.commit(seated({ ...it, x: at.x, z: at.z, ry: at.ry }))) n++;
        }
        if (n < Math.max(3, nt)) return false;                          // a full row across the room, three tables at least (a shallow room on a public floor takes one row)
        if (r.chance(0.5)) p.placeOnWall(r.child('wc'), req(r.pick(['water_cooler', 'fridge']), r.child('wc')), r.shuffle(WALLS));
        fixtures(p, r, ['wall_clock']);
        return true;
      },
    },
  };
}
export const TRADE_TYPES = ['stall', 'shed', 'cold_room', 'cutting_hall', 'auction_floor', 'hotel_lobby', 'guest_room', 'restaurant'];
