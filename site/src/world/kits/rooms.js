import { dm } from '../../pow.js';
// Room kits: kitchen, bathroom, living, bedroom, study, hall. A room = kit (which furniture it must / may hold, how
// pieces relate) + seed (size, door, windows, scheme, finishes, which optional pieces, where everything goes).
// planRoom() is pure (sizes + positions, testable in node); buildRoom() turns a plan into a three.js group.
import { rng, childSeed } from '../seed.js';
import { due } from '../parts.js';
import { scheme as makeScheme } from '../palette.js';
import { Plan, makeOpenings, wallToRoom, itemPoint, wallLen, WALLS } from '../layout.js';
import { FURN } from './furniture.js';
import { publicRooms } from './rooms_public.js';
import { learningRooms } from './rooms_learning.js';
import { careRooms } from './rooms_care.js';
import { orderRooms } from './rooms_order.js';
import { tradeRooms } from './rooms_trade.js';
import { faithRooms } from './rooms_faith.js';
import { worksRooms } from './rooms_works.js';
import { playRooms } from './rooms_play.js';

const q = v => Math.round(v * 20) / 20;
// a furniture request: sampled size + the kit's rules
function req(id, r, over = {}) {
  const k = FURN[id], s = k.size;
  const w = q(r.span(s.w)), d = q(r.span(s.d)), h = k.flat ? s.h : q(r.span(s.h));
  const o = { id, w, d, h, bw: w, bd: d, clear: k.clear || 0, tall: !!k.tall, spanH: k.spanH, flat: !!k.flat, seed: r.seed, ...over };
  const read = k.place === 'hang' && k.use && k.use(o).find(u => u.kind === 'read');
  if (read) o.reachFront = o.d / 2 + read.z;
  if (k.pad) o.d = o.bd + 2 * k.pad;                                // dining: the chairs pulled out round the table
  return o;
}
const opposite = { N: 'S', S: 'N', E: 'W', W: 'E' };
const onWall = (p, w, ids) => p.items.some(f => f.wall === w && ids.includes(f.id));
const above = (p, ids) => (t, w) => (p.items.some(f => f.wall === w && ids.includes(f.id) && Math.abs(f.t - t) < f.w * 0.3) ? 3 : 0);
const longWalls = p => [...WALLS].sort((a, b) => wallLen(p.room, b) - wallLen(p.room, a));
// corners and wall gaps get plants / lamps
function dress(p, r, ids) {
  for (const id of ids) {
    const it = req(id, r.child(id + p.items.length));
    const k = FURN[id];
    if (k.place === 'hang') { const [a, b] = k.at; p.placeHang(r, { ...it, y: r.range(a, b) }, WALLS, { pref: above(p, ['sofa', 'bed', 'dresser', 'desk', 'tv_unit', 'counter']) }); }
    else if (k.place === 'corner') p.placeOnWall(r, it, r.shuffle(WALLS), { corner: true });
    else if (id === 'rug') p.placeFree(r, it, { rys: [0] }) && (p.items.at(-1).flat = true);
    else p.placeOnWall(r, it, r.shuffle(WALLS), { pref: (t, w) => -p.doorDist(w, t) * 0.1 });
  }
}

// every dry room: a tube light high on a wall, often a clock and a calendar (the ceiling fan is the shell's: build.js)
function fixtures(p, r0, extra = []) {
  const r = r0.child('fixtures'), it = req('tube_light', r.child('tube'));
  p.placeHang(r, { ...it, y: r.range(...FURN.tube_light.at) }, r.shuffle(WALLS), { pref: (t, w) => -Math.abs(t - wallLen(p.room, w) / 2) });
  dress(p, r.child('fx'), [...(r.chance(0.55) ? ['wall_clock'] : []), ...(r.chance(0.4) ? ['calendar'] : []), ...extra]);
}

// a public room's small things, from its building's character and its own size (no list per room): a cared-for place
// has plants, pictures and a clock; one with means has lamps and a cooler; a worn one has cartons and a bucket.
// DRESS: how many things a square metre carries and the odds each family is wanted; the allow row says why
export const DRESS = { perM2: 0.12, max: 9, wet: ['bucket', 'plant'], big: 50, hangEvery: 4, facing: 3, plain: ['waiting', 'office', 'cabin', 'records', 'counter_hall', 'hall'], hung: ['painting', 'wall_plaque', 'notice_board', 'chart', 'calendar', 'wall_shelf', 'painting'] };
function dressPublic(p, r, ch, kit, type) {
  const area = p.room.W * p.room.D, n = Math.min(DRESS.max, Math.round(area * DRESS.perM2 * (0.5 + ch.upkeep)));
  if (kit.wet) { dress(p, r.child('wet'), r.shuffle(DRESS.wet).slice(0, 1)); return; }
  const want = [                                                             // [id, how much this building wants it]
    ['plant', ch.upkeep * 1.5], ['plant', ch.upkeep], ['painting', ch.means * ch.upkeep], ['wall_plaque', 0.3 + ch.age * 0.5],
    ['wall_clock', 0.8], ['calendar', 0.6 + ch.age * 0.3], ['notice_board', 0.7], ['floor_lamp', ch.means * 0.8],
    ['water_filter', 0.4 + ch.means * 0.3], ['wall_shelf', 0.4 + ch.means * 0.3], ['almirah', 0.3 + ch.age * 0.4],
    ['dresser', 0.2 + ch.means * 0.5], ['wardrobe', kit.lodges ? 0.9 : 0],   // drawers; a wardrobe where people change or sleep
    ['steel_rack', (1 - ch.means) * 0.3], ['cartons', (1 - ch.upkeep) * 0.6], ['bucket', (1 - ch.upkeep) * 0.3],
  ];
  if (DRESS.plain.includes(type) && ch.keeps) dress(p, r.child('keeps'), ch.keeps.filter(id => FURN[id]));   // the building's own things first
  const have = new Set(p.items.map(i => i.id)), pick = [];
  for (const [id, w] of r.shuffle(want)) if (pick.length < n && FURN[id] && r.f() < w && !(have.has(id) && FURN[id].place !== 'hang' && id !== 'plant')) pick.push(id);
  dress(p, r, pick);
  // a big room's walls run long: past the small things, something hangs every few metres of them
  if (area > DRESS.big) {
    const kinds = r.shuffle(DRESS.hung).filter(id => FURN[id]?.place === 'hang'), m = Math.floor(2 * (p.room.W + p.room.D) / DRESS.hangEvery * (0.5 + ch.upkeep / 2));
    dress(p, r.child('walls'), Array.from({ length: m }, (_, k) => kinds[k % kinds.length]));
  }
  // the wall facing the door is what you see coming in: it is not left bare
  const door = p.room.openings?.find(o => o.kind === 'door');
  if (door) {
    const far = opposite[door.wall], fr = r.child('facing'), kinds = fr.shuffle(DRESS.hung).filter(id => FURN[id]?.place === 'hang');
    for (let k = 0; k < kinds.length && p.items.filter(i => i.wall === far).length < DRESS.facing; k++) {
      const id = kinds[k], it = req(id, fr.child(id + k));
      p.placeHang(fr.child('at' + k), { ...it, y: fr.range(...FURN[id].at) }, [far]);
    }
  }
}

// a public building's corridor (the room has a walker's body): one thing every few metres of wall, what people wait
// beside and read on the way
export const CORRIDOR = { every: 2.2, things: ['bench_steel', 'notice_board', 'wall_plaque', 'painting', 'water_cooler', 'chart', 'wall_clock', 'notice_board', 'bench_steel', 'plant'] };

export const ROOMS = {
  bedroom: {
    size: { W: [3.0, 4.6], D: [3.0, 4.2] }, floors: ['planks', 'carpet', 'terrazzo', 'planks', 'lino'], walls: ['plaster', 'plaster', 'stripe', 'pattern'],
    plan(p, r) {
      const bed = req('bed', r.child('bed'));
      const b = p.placeOnWall(r, bed, longWalls(p), { pref: (t, w) => p.doorDist(w, t) * 0.5 - Math.abs(t - wallLen(p.room, w) / 2) * 0.8 - (p.under(w, t) ? 0.5 : 0) });
      if (!b) return false;
      const ns = req('nightstand', r.child('ns'));
      for (const side of bed.w > 1.25 ? [-1, 1] : [r.pick([-1, 1])]) {
        const t = b.t + side * (b.w / 2 + ns.w / 2 + 0.04), pt = wallToRoom(p.room, b.wall, t, ns.d / 2);
        p.commit({ ...ns, x: pt.x, z: pt.z, ry: pt.ry, wall: b.wall, t, seed: childSeed(ns.seed, side) });
      }
      if (r.chance(0.85)) p.placeOnWall(r, req('wardrobe', r.child('wr')), r.shuffle(WALLS), { pref: (t, w) => (w === b.wall ? -1 : 0) });
      if (r.chance(0.5)) p.placeOnWall(r, req('dresser', r.child('dr')), r.shuffle(WALLS));
      if (r.chance(0.35)) p.placeOnWall(r, req('desk', r.child('dk')), r.shuffle(WALLS), { pref: (t, w) => (p.under(w, t) ? 2 : 0) });
      fixtures(p, r);
      dress(p, r, r.shuffle(['plant', 'floor_lamp', 'painting', 'painting', 'wall_shelf', 'rug', 'bookshelf']).slice(0, r.int(2, 5)));
      return true;
    },
  },
  living: {
    size: { W: [3.6, 5.6], D: [3.4, 5.0] }, floors: ['planks', 'terrazzo', 'tiles', 'concrete', 'planks'], walls: ['plaster', 'plaster', 'brick', 'stripe', 'pattern'],
    plan(p, r) {
      const sofa = req('sofa', r.child('sofa'));
      const s = p.placeOnWall(r, sofa, longWalls(p), { pref: (t, w) => p.doorDist(w, t) * 0.4 - Math.abs(t - wallLen(p.room, w) / 2) * 0.6 + (wallLen(p.room, w) > 4 ? 0.5 : 0) });
      if (!s) return false;
      // rug + coffee table in front of the sofa, armchair at its side facing in
      const ct = req('coffee_table', r.child('ct'));
      const gap = s.d / 2 + 0.45 + ct.d / 2, cp = itemPoint(s, 0, gap);
      const c = p.commit({ ...ct, w: Math.min(ct.w, s.w - 0.3), bw: Math.min(ct.w, s.w - 0.3), x: cp.x, z: cp.z, ry: s.ry });
      if (r.chance(0.8)) { const rug = req('rug', r.child('rug')), rp = itemPoint(s, 0, s.d / 2 + 0.6); p.commit({ ...rug, w: Math.min(rug.w, s.w + 0.4), bw: Math.min(rug.w, s.w + 0.4), x: rp.x, z: rp.z, ry: s.ry }); }
      if (c && r.chance(0.7)) {
        const ac = req('armchair', r.child('ac'));
        for (const side of r.shuffle([-1, 1])) {
          const ap = itemPoint(c, side * (c.w / 2 + 0.35 + ac.d / 2), 0);
          if (p.commit({ ...ac, overKeep: true, x: ap.x, z: ap.z, ry: c.ry - side * Math.PI / 2 })) break;
        }
      }
      if (r.chance(0.6)) { const st = req('side_table', r.child('st')); for (const side of r.shuffle([-1, 1])) { const sp = itemPoint(s, side * (s.w / 2 + 0.06 + st.w / 2), -s.d / 2 + st.d / 2 + 0.05); if (p.commit({ ...st, x: sp.x, z: sp.z, ry: s.ry })) break; } }
      // the TV faces the sofa from the opposite wall
      if (r.chance(0.85)) { const L = wallLen(p.room, s.wall); p.placeOnWall(r, req('tv_unit', r.child('tv')), [opposite[s.wall]], { pref: t => -Math.abs(t - (L - s.t)) * 2 }); }
      if (p.room.W * p.room.D > 19 && r.chance(0.6)) p.placeFree(r, req('dining', r.child('dn'), {}), { score: (x, z) => p.distFrom(x, z, s) });
      if (r.chance(0.6)) p.placeOnWall(r, req('bookshelf', r.child('bk')), r.shuffle(WALLS));
      fixtures(p, r);
      dress(p, r, r.shuffle(['plant', 'plant', 'floor_lamp', 'painting', 'painting', 'wall_shelf']).slice(0, r.int(2, 5)));
      return true;
    },
  },
  kitchen: {
    size: { W: [2.4, 4.0], D: [2.4, 3.8] }, floors: ['tiles', 'checker', 'lino', 'terrazzo'], walls: ['plaster', 'plaster', 'pattern'], sill: 1.0,
    plan(p, r) {
      // the main counter run along the longest clear wall, sink + stove in it, uppers over it, fridge at an end
      let best = null;
      for (const w of WALLS) for (const [a, b] of p.wallSpans(w, 0.92)) if (!best || b - a > best.b - best.a) best = { w, a, b };
      if (!best || best.b - best.a < 1.2) return false;
      const fridge = req('fridge', r.child('fr'));
      const len = Math.min(best.b - best.a - (best.b - best.a > 2.4 ? fridge.w + 0.05 : 0), r.range(1.8, 3.4));
      const n = Math.max(2, Math.round(len / 0.6)), L = q(n * 0.6 > best.b - best.a ? (n - 1) * 0.6 : n * 0.6);
      const atStart = r.chance(0.5), t = atStart ? best.a + L / 2 : best.b - L / 2;
      const pt = wallToRoom(p.room, best.w, t, 0.3);
      const run = p.commit({ ...req('counter', r.child('run')), w: L, bw: L, d: 0.6, h: 0.9, x: pt.x, z: pt.z, ry: pt.ry, wall: best.w, t, extras: ['sink', 'stove'] });
      if (!run) return false;
      const ft = atStart ? t + L / 2 + fridge.w / 2 + 0.03 : t - L / 2 - fridge.w / 2 - 0.03, fp = wallToRoom(p.room, best.w, ft, fridge.d / 2);
      if (!p.commit({ ...fridge, x: fp.x, z: fp.z, ry: fp.ry, wall: best.w, t: ft })) p.placeOnWall(r, fridge, r.shuffle(WALLS));
      // an L leg on a neighbouring wall, when the room is big enough
      if (r.chance(0.5)) {
        const i = WALLS.indexOf(best.w), nb = atStart ? WALLS[(i + 3) % 4] : WALLS[(i + 1) % 4];
        const leg = q(r.range(1.0, 1.8)), lt = atStart ? wallLen(p.room, nb) - 0.6 - leg / 2 : 0.6 + leg / 2, lp = wallToRoom(p.room, nb, lt, 0.3);
        p.commit({ ...req('counter', r.child('leg')), overKeep: true, w: leg, bw: leg, d: 0.6, h: 0.9, x: lp.x, z: lp.z, ry: lp.ry, wall: nb, t: lt, extras: [] });
      }
      if (r.chance(0.55)) { const up = req('upper_cabinets', r.child('up')); p.placeHang(r, { ...up, w: q(Math.min(L, up.w)), bw: q(Math.min(L, up.w)), y: 1.5 }, [best.w], { pref: tt => -Math.abs(tt - t) * 3 }); }
      const rk = req('steel_rack', r.child('rack')); p.placeHang(r, { ...rk, y: r.range(...FURN.steel_rack.at) }, [best.w, ...r.shuffle(WALLS)], { pref: (tt, w) => (w === best.w ? 2 - Math.abs(tt - t) : 0) });
      if (r.chance(0.7)) { const wf = req('water_filter', r.child('wf')); p.placeHang(r, { ...wf, y: r.range(...FURN.water_filter.at) }, [best.w, ...r.shuffle(WALLS)], { pref: (tt, w) => (w === best.w ? 2 : 0) }); }
      fixtures(p, r);
      if (p.room.W * p.room.D > 9 && r.chance(0.6)) p.placeFree(r, req('dining', r.child('dn'), { w: 1.0, bw: 1.0 }), { score: (x, z) => p.distFrom(x, z, run) });
      dress(p, r, r.shuffle(['plant', 'painting', 'wall_shelf']).slice(0, r.int(1, 2)));
      return true;
    },
  },
  bathroom: {
    size: { W: [1.7, 2.8], D: [1.8, 2.8] }, floors: ['tiles', 'checker', 'terrazzo', 'tiles'], walls: ['tile'], bath: true,
    plan(p, r) {
      const wet = r.chance(p.room.W > 2.3 || p.room.D > 2.3 ? 0.5 : 0) ? 'bathtub' : 'shower';
      if (wet === 'bathtub') { const tub = req('bathtub', r.child('tub')); if (!p.placeOnWall(r, tub, r.shuffle(WALLS), { corner: true })) p.placeOnWall(r, req('shower', r.child('sh')), r.shuffle(WALLS), { corner: true }); }
      else p.placeOnWall(r, req('shower', r.child('sh')), r.shuffle(WALLS), { corner: true, pref: (t, w) => p.doorDist(w, t) });
      if (!p.items.some(i => i.id === 'shower' || i.id === 'bathtub') && !p.placeOnWall(r, req('shower', r.child('sh2')), r.shuffle(WALLS))) return false;
      if (!p.placeOnWall(r, req('toilet', r.child('wc')), r.shuffle(WALLS))) return false;
      if (!p.placeOnWall(r, req('basin', r.child('bs')), r.shuffle(WALLS), { pref: (t, w) => (onWall(p, w, ['toilet']) ? 0.5 : 0) })) return false;
      const wz = p.items.find(i => i.id === 'shower' || i.id === 'bathtub');
      if (r.chance(0.85)) p.placeOnWall(r, req('bucket', r.child('bk')), r.shuffle(WALLS), { pref: (t, w) => { const pt = wallToRoom(p.room, w, t, 0); return -dm.hypot(pt.x - wz.x, pt.z - wz.z); } });
      if (r.chance(0.7)) { const gy = req('geyser', r.child('gy')); p.placeHang(r, { ...gy, y: r.range(...FURN.geyser.at) }, r.shuffle(WALLS), { pref: (t, w) => { const pt = wallToRoom(p.room, w, t, 0); return -dm.hypot(pt.x - wz.x, pt.z - wz.z); } }); }
      if (r.chance(0.4)) p.placeOnWall(r, req('washing_machine', r.child('wm')), r.shuffle(WALLS));
      dress(p, r, r.shuffle(['towel_rail', 'towel_rail', 'plant']).slice(0, r.int(1, 2)));
      return true;
    },
  },
  study: {
    size: { W: [2.6, 3.6], D: [2.6, 3.4] }, floors: ['planks', 'carpet', 'lino', 'planks'], walls: ['plaster', 'stripe', 'pattern', 'brick'],
    plan(p, r) {
      if (!p.placeOnWall(r, req('desk', r.child('dk')), r.shuffle(WALLS), { pref: (t, w) => (p.under(w, t) ? 3 : 0) + p.doorDist(w, t) * 0.3 })) return false;
      p.placeOnWall(r, req('bookshelf', r.child('bk')), r.shuffle(WALLS));
      if (r.chance(0.5)) p.placeOnWall(r, req('bookshelf', r.child('bk2')), r.shuffle(WALLS));
      if (r.chance(0.6)) p.placeFree(r, req('armchair', r.child('ac')), { rys: [0, Math.PI / 2, Math.PI, -Math.PI / 2], score: (x, z) => dm.hypot(x, z) });
      fixtures(p, r);
      dress(p, r, r.shuffle(['plant', 'floor_lamp', 'painting', 'wall_shelf', 'rug']).slice(0, r.int(2, 4)));
      return true;
    },
  },
  hall: {
    size: { W: [1.5, 2.2], D: [2.6, 4.2] }, floors: ['terrazzo', 'planks', 'tiles', 'checker'], walls: ['plaster', 'stripe', 'pattern'], windows: [0, 1],
    plan(p, r) {
      // a corridor keeps everything that stands on the floor to one long side: two things face to face closed it
      if (p.room.body) { const any = p.placeOnWall.bind(p), side = r.child('side').pick(longWalls(p)); p.placeOnWall = (rr, it, walls, o) => any(rr, it, [side], o); }
      p.placeOnWall(r, req('dresser', r.child('cons'), { d: 0.35, bd: 0.35 }), r.shuffle(WALLS));
      if (r.chance(0.4)) p.placeOnWall(r, req('bookshelf', r.child('bk'), { d: 0.28, bd: 0.28 }), r.shuffle(WALLS));
      fixtures(p, r);
      dress(p, r, r.shuffle(['plant', 'painting', 'painting', 'wall_shelf', 'rug']).slice(0, r.int(2, 4)));
      if (p.room.body) { const n = Math.round(Math.max(p.room.W, p.room.D) / CORRIDOR.every), d = r.child('corridor'), L = d.shuffle(CORRIDOR.things);
        dress(p, d, Array.from({ length: n }, (_, i) => L[i % L.length])); }
      return true;
    },
  },
};
Object.assign(ROOMS, publicRooms({ req, dress, fixtures }));
Object.assign(ROOMS, learningRooms({ req, dress, fixtures }));
Object.assign(ROOMS, careRooms({ req, dress, fixtures }));
Object.assign(ROOMS, orderRooms({ req, dress, fixtures }));
Object.assign(ROOMS, tradeRooms({ req, dress, fixtures }));
Object.assign(ROOMS, faithRooms({ req, dress, fixtures }));        // room pack P6, faith (sanctum, prayer hall, ablution, shared kitchen, pyre shelter, small hall, washing pens)
Object.assign(ROOMS, worksRooms({ req, dress, fixtures }));        // room pack P7, works (garage bay, control room, plant room, machine hall, platform, weighbridge)
Object.assign(ROOMS, playRooms({ req, dress, fixtures }));         // room pack P8, play (sports hall, gym, pool, changing room, auditorium, projection room, pavilion, kiosk, glasshouse, bandstand)
        // room pack P5, trade (stall, shed, cold room, auction floor, hotel lobby, guest room, restaurant)        // room pack P4, order (lock-up, courtroom, judge's chamber, armoury, guard room)
        // room pack P3, care (consult room, ward, pharmacy, theatre, sample lab, dormitory, mess, kitchen)   // room pack P2, learning (classroom, staff room, lab, workshop, reading room, stacks, creche)   // room pack P1, public (counter hall, office, cabin, records, waiting, toilet, store)
export const ROOM_TYPES = Object.keys(ROOMS);

// free-standing score helper: far from an anchor item, and from the walls
Plan.prototype.distFrom = function (x, z, it) {
  const { W, D } = this.room, wall = Math.min(W / 2 - Math.abs(x), D / 2 - Math.abs(z));
  return Math.min(dm.hypot(x - it.x, z - it.z), 3) * 0.6 + wall;
};

// the whole plan for (type, seed); same inputs = same room
// opts: W, D, H, openings, door (fit a room into a unit), home: { scheme, floor, wall } shared across a unit
export function planRoom(type, seed, opts = {}) { const it = planRoomSteps(type, seed, opts); let r; while (!(r = it.next()).done); return r.value; }
// the same, stepped: a try that would not fit hands the next one to the next slice of the build clock (a floor's plant
// room failed up to 8 tries of 20-40 ms each in one step)
export function* planRoomSteps(type, seed, opts = {}) {
  const kit = ROOMS[type]; if (!kit) throw new Error('no room kit ' + type);
  for (let attempt = 0; attempt < 8; attempt++) {
    if (attempt && due()) yield 'plan';
    const r = rng(childSeed(seed, `${type}#${attempt}`));
    const W = opts.W ?? q(r.span(kit.size.W)), D = opts.D ?? q(r.span(kit.size.D)), H = opts.H ?? q(r.range(...(kit.H || [2.7, 3.0])));
    const room = { W, D, H };
    if (opts.body) room.body = opts.body;                        // a walker wider than the plan's own (public floors: WALKER)
    if (opts.show) room.show = opts.show;                        // what the building's hall is for: a cinema's has a screen, not a stage
    room.openings = opts.openings || makeOpenings(r.child('open'), room, { door: opts.door, windows: kit.windows || [1, 2], bath: !!kit.bath, tall: !!kit.public });
    if (kit.shutter && opts.openings) {                          // a stall on a hall: its door is the whole wall it opens on, shuttered
      const d = room.openings.find(o => o.kind === 'door'), L = d && wallLen(room, d.wall);
      if (d && !d.street) { room.openings = room.openings.filter(o => o === d || o.wall !== d.wall); Object.assign(d, { t0: 0.2, t1: q(L - 0.2), y1: Math.min(2.7, q(H - 0.4)), shutter: true }); }
    }
    if (kit.shutter && !opts.openings) {                         // a shop front: the door becomes a rolling shutter across the wall
      const d = room.openings.find(o => o.kind === 'door'), L = wallLen(room, d.wall);
      Object.assign(d, { t0: 0.2, t1: q(L - 0.2), y1: Math.min(2.7, q(H - 0.4)), shutter: true });
    }
    if (kit.sill) for (const o of room.openings) if (o.kind === 'window') o.y0 = Math.max(o.y0, kit.sill);
    const p = new Plan(room);
    if (!kit.plan(p, r.child('plan'))) continue;
    // a building's front room with nowhere to ask or pay takes a desk by the door (public.js), before the dressing
    // The widest that fits on a wall, else a narrow one stood out on the floor
    if (opts.desk && !p.items.some(it => FURN[it.id]?.use?.(it).some(u => u.queue))) {
      const it = req('enquiry_desk', r.child('enquiry')), lo = FURN.enquiry_desk.size.w[0], er = r.child('ew');
      if (![it.w, lo].some(w => p.placeOnWall(er, { ...it, w, bw: w }, er.shuffle(WALLS), { pref: (t, wl) => -p.doorDist(wl, t) * 0.1 }))) p.placeFree(er, { ...it, w: lo, bw: lo }, {});
    }
    let c = makeScheme(r.child('scheme'));
    if (kit.look) {
      c = { ...c }; const lk = kit.look(r.child('look'), c, kit, opts, room);
      if (kit.public && !kit.bare) dressPublic(p, r.child('dresspub'), lk.char, kit, type);
      return { type, seed, attempt, room, scheme: c, ...lk, items: p.items, plan: p, public: !!kit.public, noFan: !!kit.noFan };
    }   // a pack's own look (P1: distemper over a dado)
    const fr = r.child('finish');
    const home = opts.home;                                     // a unit's shared look: one scheme, one main floor, one paint
    if (home) { c = { ...home.scheme }; if (type === 'bedroom' || type === 'study') { const hr = r.child('own'); c.fabric = hr.pick([c.fabric, c.fabric2, c.accent2]); c.accent2 = hr.pick([c.accent2, c.accent, c.fabric2]); } }
    let floor = { kind: fr.pick(kit.floors), a: fr.pick([c.floor, c.wood, c.floor, c.wall2]), b: fr.pick([c.wall2, c.accent2, '#FBF8E8', c.floor]), seed: fr.int(1, 1e6) };
    const wk = fr.pick(kit.walls);
    const wall = { kind: wk, a: wk === 'tile' ? fr.pick(['#FBF8E8', c.wall, '#CFE3F7', c.wall2]) : wk === 'brick' ? fr.pick(['#C8553D', '#D49A62', '#E8C6A0']) : c.wall, b: fr.pick([c.wall2, c.accent2, '#FBF8E8']), seed: fr.int(1, 1e6) };
    if (home) {
      const own = r.child('ownfin');
      if (type !== 'kitchen' && type !== 'bathroom' && !(type === 'bedroom' && own.chance(0.3))) floor = { ...home.floor };
      else if (type === 'kitchen' || type === 'bathroom') floor = { ...floor, kind: own.pick(kit.floors.filter(k => k !== 'planks' && k !== 'carpet')) };
      if (type === 'living' || type === 'hall' || ((type === 'bedroom' || type === 'study') && own.chance(0.5)) || wall.kind === 'brick') Object.assign(wall, home.wall);
    }
    // kitchens: a tiled splash band behind the counter; baths: tile to a height, paint above
    const band = type === 'kitchen' ? { kind: 'tile', a: fr.pick(['#FBF8E8', '#CFE3F7', c.accent2, c.wall2]), b: '#FBF8E8', y0: 0.9, y1: 1.5, seed: fr.int(1, 1e6) }
      : type === 'bathroom' ? { kind: 'tile', a: wall.a, b: '#FBF8E8', y0: 0, y1: fr.pick([1.2, 1.5, 2.1, H]), seed: wall.seed } : null;
    if (type === 'bathroom') { wall.kind = 'plaster'; wall.a = c.wall; }
    return { type, seed, attempt, room, scheme: c, floor, wall, band, items: p.items, plan: p };
  }
  throw new Error(`room ${type} ${seed}: no layout in 8 attempts`);
}
