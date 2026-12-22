// Pedestrians on a seeded street: walkers up and down both sidewalks, shoppers at stalls, sitters on benches.
// Everyone is a crowd.js person (everyday style). On the town's own streets the walkers are townspeople (opts.who:
// their seed, sex and age), and the roster follows the town's day: someone whose street leg is over leaves at the
// street's end, someone just setting out arrives there (add). Walkers cross at the zebra on the walk phase only:
// they reach it, wait at the kerb facing the road, cross at 1.2-1.4 m/s, carry on along the other side.
// planPeople is pure data; spawnPeople builds them and returns update(dt, ctx).
// Everyone moves in the street's straight plan (n.L); each frame that is mapped onto the bent, sloped ground (st.shape).
import * as THREE from 'three';
import { rng, childSeed } from './seed.js';
import { itemBox } from './footprint.js';
import { genPerson, makePerson, makePersonSteps } from '../crowd.js';
import { mapPt } from './kits/streetshape.js';
import { toon } from '../look.js';
import { pairBond } from '../social/bonds.js';

// what they sit on and sell, in the world's own shading (a lit material draws black here: the town has no lamps to light it)
const PAINTS = new Map(), paint = c => PAINTS.get(c) ?? PAINTS.set(c, toon(c)).get(c);
const STOOL = new THREE.CylinderGeometry(0.17, 0.21, 0.42, 10), STOOL_BACK = 0.07;   // set back under the seat bones, so its back half shows behind the calves (a stool centred under the hips was hidden by the thighs and clothes: they read as sitting on air)
const Y = 0.15, BODY_R = 0.25, CLR = 0.2, _bb = new THREE.Box3();   // CLR: how far a walker's centre keeps off a box (plan 26: 0.15 put hips and shoulders into posts and pits)                                              // sidewalk top; a walker's body (plan 25 C2)                                                              // sidewalk top
const GLANCE_R = 6;     // [S] m: how near a walker coming toward him is when they may look at him (plan 36 L4)
const GAIT_NEAR = 16;   // m from him within which a walker takes the captured walk (crowd.js gait), past it the cheap swing
// the mouth through someone's talk, at t seconds: phrases of about two seconds with a breath between, four or five
// syllables a second. '' shut, 'a' open, 'o' rounded
export function mouthAt(t, seed) {
  if (Math.sin(t * 1.9 + seed) < -0.35) return '';
  const v = Math.sin(t * 13 + seed) + 0.6 * Math.sin(t * 7.7 + seed * 2);
  return v > 0.5 ? 'a' : v < -0.6 ? 'o' : '';
}
const band = st => { const w = st.front - st.road / 2; return st.kind === 'alley' ? [0.35, st.front - 0.55] : [st.road / 2 + Math.min(0.85, w * 0.3), st.front - Math.min(0.9, w * 0.35)]; };   // the walkable band (a alley: the whole lane); never empty on a narrow walk
function walker(st, seed, i, r, look = null) {
  const [z0, z1] = band(st), side = i % 2 ? 1 : -1, laneT = r.range(0.15, 0.85);
  return { kind: 'walk', seed: look?.seed ?? seed, fem: look?.fem, age: look?.age, pid: look?.pid ?? null, wear: look?.wear, carry: look?.carry, tired: look?.tired, x: r.range(st.x0 != null ? st.x0 + 1 : -st.L / 2, st.x1 != null ? st.x1 - 1 : st.L / 2), z: side * (z0 + (z1 - z0) * laneT), lane: laneT, side, dir: r.chance(0.5) ? 1 : -1, z0, z1, crossP: r.range(0.15, 0.5) };
}
// the house fronts of a street (a lane house stands back behind its yard), and a stool carried out to one, facing the road
function doorsOf(st) {
  const plot = new Map((st.plots || []).map(p => [p.key, p]));
  return (st.lots || []).map(l => ({ x: l.x, w: l.w, shop: l.use === 'shop', zf: l.zf ?? (l.side === 'N' ? -1 : 1) * (st.front + (l.use === 'shop' ? 0 : plot.get(l.plot)?.setback || 0)) })).sort((a, b) => a.x - b.x);
}
// a seller with no stall free sells off the ground: a cloth spread at a shop front, wares heaped on it, they sit behind
const CLOTH = new THREE.PlaneGeometry(1.1, 0.75).rotateX(-Math.PI / 2), HEAP = new THREE.ConeGeometry(0.13, 0.12, 8);
function matAt(l, r) { return { ...stoolAt(l, r), kind: 'sit', stool: null, mat: r.pick(['#B8322A', '#2B5FA8', '#D9A21B', '#6B3E8E']), perch: 0.12 }; }
function stoolAt(l, r) {
  const s = Math.sign(l.zf) || 1;
  return { kind: 'sit', stool: r.pick(['#C8203A', '#2E9E5B', '#2E3BDB', '#E8E4D8']), x: l.x + r.range(-0.3 * l.w, 0.3 * l.w), z: l.zf - s * r.range(0.45, 0.7), ry: s > 0 ? Math.PI : 0, perch: 0.42 };
}
const STAY = new Set(['sitting out', 'selling', 'buying']);
// Bonds (systems/bonds.md): two of one household out on the same errand walk together: side by side, shoulder to
// shoulder (two bodies' half widths, townlife.js r 0.25, and a hand's gap), one pace, the slower one's [S: PAIR]
export const PAIR = { gap: 0.55 };   // acts that keep a person at one spot (day.js)
export function planPeople(st, opts = {}) {
  const r = rng(childSeed(st.seed, 'people')), out = [], town = !!opts.who, seats = [];
  // on the town's streets the seats are not filled by chance: they hold the townspeople sitting out now (day.js, those
  // who chose to rest), the rest of the roster walks
  if (town) opts.who.filter(w => !STAY.has(w.act)).forEach((w, i) => out.push(walker(st, w.seed, i, r, w)));
  else { const n = opts.walkers ?? Math.round(st.L / (st.kind === 'alley' ? 2 : st.kind === 'market' ? 2.2 : 3)) /* B4: 2.5x the walkers */, F = opts.faces?.(n) || [];   // faces: townspeople out on this road now (the rest stay passers-by)
    for (let i = 0; i < n; i++) out.push(walker(st, F[i]?.seed ?? childSeed(st.seed, 'p' + i), i, r, F[i] || null));
    for (let i = 1; i < n; i++) { const a = F[i - 1], b = F[i], A = out[i - 1];
      if (!a || !b || a.act !== b.act || A.mate != null || !(a.hh != null && a.hh === b.hh || pairBond(null, { id: a.pid, spouse: a.spouse, court: a.court }, { id: b.pid, spouse: b.spouse, court: b.court }))) continue;   // one roof, or wed or courting: out together
      const w = A.z1 - A.z0, dl = PAIR.gap / w;                             // the partner a gap across the walk (its lane: the walk's width share)
      if (dl > 1) continue;                                                  // a walk too narrow for two abreast: they go one behind the other
      if (A.lane + dl > 1 && A.lane - dl < 0) { A.lane = (1 - dl) / 2; A.z = A.side * (A.z0 + w * A.lane); }   // no room beside where the first one walks: the two share the walk, each a step off its middle
      const lane = A.lane + dl <= 1 ? A.lane + dl : A.lane - dl;
      out[i] = { ...out[i], x: A.x, z: A.side * (A.z0 + w * lane), side: A.side, dir: A.dir, lane, z0: A.z0, z1: A.z1, mate: A.seed }; A.mate = out[i].seed; } }
  for (const it of st.items) {
    if (it.id === 'stall' && (town || r.chance(0.8))) {                  // in town every stall is a spot; only today's sellers fill it                               // a seller behind, sometimes a shopper in front
      const s = Math.sign(it.z);                                            // the cart's front faces the road
      out.push({ kind: 'sell', stall: it.seed, seed: childSeed(it.seed, 'seller'), x: it.x, z: it.z + s * 0.85, ry: s > 0 ? Math.PI : 0 });
      if (town || r.chance(0.6)) out.push({ kind: 'shop', stall: it.seed, seed: childSeed(it.seed, 'shopper'), x: it.x + r.range(-0.6, 0.6), z: it.z - s * 0.95, ry: s > 0 ? 0 : Math.PI });
    }
    if (it.id === 'bench' && (town || r.chance(0.5))) out.push({ kind: 'sit', seed: childSeed(it.seed, 'sitter'), x: it.x + r.range(-0.4, 0.4), z: it.z, ry: it.ry || 0 });
  }
  if (town) {                                                             // the seats take the people sitting out, nearest first; empty ones stay empty
    const sitting = opts.who.filter(w => w.act === 'sitting out'), spots = out.filter(d => d.kind === 'sit' || d.kind === 'chat');
    const kept = out.filter(d => d.kind !== 'sit' && d.kind !== 'chat');
    // nobody wanting to sit out goes without: past the street's own seats they carry a stool out to a house front, the
    // way people sit at their door, facing the road (spread along the fronts; a street with no houses has them walk)
    const doors = doorsOf(st), sr = r.child('stools'), door = k => stoolAt(doors[Math.floor(((k + 0.5) * doors.length) / Math.max(1, sitting.length - spots.length))], sr);
    sitting.forEach((w, i) => { const d = spots[i] || (doors.length ? door(i - spots.length) : null), me = { seed: w.seed, fem: w.fem, age: w.age, pid: w.pid };
      kept.push(d ? { ...d, ...me } : walker(st, w.seed, i, r, w)); });
    // the market: a stall is worked only by a townsperson who chose to sell today, a shopper's place only by one out buying;
    // a stall with nobody selling stays empty, and past the spots the rest walk the street
    const fill = (kind, act) => { const sp = kept.filter(d => d.kind === kind && (kind !== 'shop' || staffed.has(d.stall))), who = opts.who.filter(w => w.act === act);
      sp.forEach((d, i) => { if (who[i]) Object.assign(d, { seed: who[i].seed, fem: who[i].fem, age: who[i].age, pid: who[i].pid }); else d.empty = true; });
      who.slice(sp.length).forEach((w, i) => kept.push({ ...walker(st, w.seed, i, r, w), act })); };
    const staffed = new Set();                                           // a buyer stands only at a stall someone is selling from
    fill('sell', 'selling'); kept.forEach(d => { if (d.kind === 'sell' && !d.empty) staffed.add(d.stall); }); kept.forEach(d => { if (d.kind === 'shop' && !staffed.has(d.stall)) d.empty = true; }); fill('shop', 'buying');
    const over = kept.filter(d => d.kind === 'walk' && d.act === 'selling'), fronts = doors.filter(l => l.shop).length ? doors.filter(l => l.shop) : doors, mr = r.child('mats');
    if (fronts.length) over.forEach((d, i) => kept.splice(kept.indexOf(d), 1, { ...matAt(fronts[Math.floor(((i + 0.5) * fronts.length) / over.length)], mr), seed: d.seed, fem: d.fem, age: d.age, pid: d.pid }));
    return kept.filter(d => !d.empty);
  }
  return out;
}

// 35 physics Edge (crowds): a body staggering into one standing passes the push on. Two people of a weight, restitution
// PASS.e: the one struck takes (1 + e) / 2 of the closing speed and the pusher keeps (1 - e) / 2; the struck one goes a
// band lower (a body gives where a car does not). Within PASS.r centre to centre, closing faster than PASS.min, once each
export const PASS = { r: 0.6, min: 0.6, e: 0.2 };
const LOWER = { crash: 'hit', hit: 'bump', bump: 'brush', brush: null };
// a touch's answer in the body (radians at the peak): the spine leans off it and twists the touched shoulder away; a
// brush is that at half; front / behind is a touch within ~70 degrees of the facing or the back [S: REACT]
export const REACT = { lean: 0.25, twist: 0.45, brush: 0.5, front: 0.35 };
export function passOn(B, x, z, others) {
  const out = []; if (!LOWER[B.band]) return out;
  for (const o of others) {
    if (B.hit?.has(o.id)) continue;
    const dx = o.x - x, dz = o.z - z, d = Math.hypot(dx, dz); if (d > PASS.r || d < 1e-3) continue;
    const vn = (B.vx * dx + B.vz * dz) / d; if (vn <= PASS.min) continue;
    const ux = dx / d, uz = dz / d, give = vn * (1 + PASS.e) / 2, keep = vn * (1 - PASS.e) / 2;
    B.vx += (keep - vn) * ux; B.vz += (keep - vn) * uz; (B.hit ||= new Set()).add(o.id);
    out.push({ id: o.id, vx: ux * give, vz: uz * give, band: LOWER[B.band] });
  }
  return out;
}
const SIT = { secs: 1.1, tip: 0.45 };                    // sitting down: how long it takes, and how far the trunk leans forward on the way
// walkers a closed street let go, kept a while by who they are and how they look: when he turns back and the street opens
// again, they come back as they were instead of each being built anew (a person is a few ms of steps). The oldest go first
const SPARE = new Map(), SPARE_MAX = 40;   // [S: a shape] about two streets' walkers
const lookKey = (d, look) => d.seed + ':' + JSON.stringify(look);
function spare(k, p) {
  const was = SPARE.get(k); if (was && was !== p) was.g.userData.free?.();
  SPARE.delete(k); SPARE.set(k, p);
  while (SPARE.size > SPARE_MAX) { const [k0, p0] = SPARE.entries().next().value; SPARE.delete(k0); p0.g.userData.free?.(); }
}
const REACH = 4;                                          // metres a walker, their stool and their wares reach from where they stand (cull.js)
export function spawnPeople(st, base, opts = {}) {
  const g = new THREE.Group(), P = [];
  const own = [...st.items.map(itemBox), ...(st.parkedTwo || [])];                                      // plan 10 C3: the footprints walkers keep out of
  let boxes = own;                                                        // plan 22 R1: plus what the one world (opts.boxes) has on the walk
  const blocks = st.items.map(it => ({ x: it.x, z: it.z, r: { lamp: 0.35, tree: 0.6, bench: 1.0, bin: 0.4, bollard: 1.0, stall: 1.3 }[it.id] }));
  const lookOf = d => {
    const lane = !d.pid && opts.mix && rng(childSeed(d.seed, 'style')).f() < opts.mix;   // opts.mix: share in lane dress
    return { ...(lane ? {} : { style: 'everyday' }), ...(d.kind === 'sell' ? { carry: 'none' } : d.carry ? { carry: d.carry } : {}), ...(d.fem != null ? { fem: d.fem } : {}), ...(d.age ? { age: d.age } : {}), ...(d.tired ? { tired: d.tired } : {}), ...d.wear };
  };
  const make = (d, made = null) => {
    const p = made || makePerson(base, genPerson(d.seed, lookOf(d)));
    const all = opts.boxes ? own.concat(opts.boxes()) : own;
    if (d.kind === 'walk') for (let k = 0; k < 24 && (blocks.some(b => Math.hypot(b.x - d.x, b.z - d.z) < b.r + 0.4) || all.some(b => Math.abs(d.x - b.x) < b.hx + 0.2 && Math.abs(d.z - b.z) < b.hz + 0.2)); k++) d.x += 0.8;   // never start inside a stall / bench / a parked bike (plan 22 R1)
    p.g.position.set(d.x, Y, d.z); p.g.userData.reach = REACH; g.userData.holds = true; g.add(p.g);
    if (d.kind === 'sit') { p.sit(d.perch ?? 0.45); p.g.rotation.y = d.ry; }
    if (d.mat && !p.g.userData.stool) {                                    // the cloth and the wares on it, in front of them
      const m = new THREE.Group(), hr = rng(childSeed(d.seed, 'wares')), cloth = new THREE.Mesh(CLOTH, paint(d.mat));
      cloth.position.set(0, 0.155 - Y, 0.6); m.add(cloth);
      for (let k = 0; k < 4; k++) { const h = new THREE.Mesh(HEAP, paint(hr.pick(['#C0392B', '#E67E22', '#7DA634', '#F1C40F', '#8E5A2B']))); h.position.set(-0.4 + k * 0.27, 0.215 - Y, 0.6 + hr.range(-0.15, 0.15)); m.add(h); }
      p.g.add(m); p.g.userData.stool = m;
    }
    else if (d.stool && !p.g.userData.stool) {                                  // the stool they brought out goes when they go
      const s = new THREE.Mesh(STOOL, paint(d.stool)); s.position.set(0, 0.21 - Y + 0.15, -STOOL_BACK); p.g.add(s); p.g.userData.stool = s;
    }
    else if (d.kind !== 'walk') { p.walk(0, 0); p.g.rotation.y = d.ry; }
    const n = { ...d, spareKey: lookKey(d, lookOf(d)), p, ph: rng(d.seed).range(0, 6), off: 0, speed: 0.75 * p.P.gait.speed + 0.35, t: rng(d.seed + 1).range(0, 9), state: 'walk', passed: null };
    if (n.mate != null) { const m = P.find(o => o.seed === n.mate); if (m) { const v = Math.min(m.speed, n.speed); m.speed = n.speed = v; m.with = n; n.with = m; } }   // one pace: the slower one's
    P.push(n); return n;
  };
  // opts.lazy: people are made a few at a time by grow() (the open world calls it every frame within a budget), so a
  // street filling up never stalls a frame; otherwise all at once
  const queue = planPeople(st, opts);
  // one person at a time is built in steps (makePersonSteps), so even one person never takes a whole frame
  // a step is not started unless the last ones show it fits in what is left (one always runs, so the street still fills):
  // the budget was overrun by a whole step (grow 2.5 ms a frame against 1.5)
  let cur = null, stepMs = 0;
  const grow = (ms = 3) => {
    const t0 = performance.now(), end = t0 + ms; let now = t0;
    while ((cur || queue.length) && (now === t0 || now + stepMs < end)) {
      if (!cur) {
        const d = queue.shift(), look = lookOf(d), k = lookKey(d, look), sp = d.kind === 'walk' && SPARE.get(k);
        if (sp) { SPARE.delete(k); make(d, sp); now = performance.now(); continue; }   // seen on this street before: back as they were
        cur = { d, it: makePersonSteps(base, genPerson(d.seed, look)) };
      }
      const r = cur.it.next();
      if (r.done) { make(cur.d, r.value); cur = null; }
      const t = performance.now(); stepMs = Math.max(t - now, stepMs * 0.9); now = t;   // the costliest recent step, fading
    }
    return queue.length + (cur ? 1 : 0);
  };
  if (!opts.lazy) grow(Infinity);
  const walkersOf = () => P.filter(n => n.kind === 'walk');
  const remove = n => { g.remove(n.p.g); n.p.g.userData.free?.(); P.splice(P.indexOf(n), 1); };
  // the street closes: plain walkers (no stool, wares or seat) are kept for its return (SPARE), the rest leave the graphics card
  const release = () => {
    for (const n of P) { g.remove(n.p.g); if (n.kind === 'walk' && n.s == null && !n.p.g.userData.stool) spare(n.spareKey, n.p); else n.p.g.userData.free?.(); }
    P.length = 0; g.traverse(o => o.userData.free?.());
  };
  // a townsperson setting out: they come in at one end of the street
  function add(look) {
    const r = rng(childSeed(look.seed, 'arrive')), doors = look.act === 'sitting out' ? doorsOf(st) : [];
    if (doors.length) {                                                   // come to sit out: walk in, to a house front, and sit
      const spot = stoolAt(r.pick(doors), r), n = make({ ...spot, seed: look.seed, fem: look.fem, age: look.age, pid: look.pid }), end = r.chance(0.5) ? 1 : -1;
      n.home = { x: spot.x, z: spot.z, ry: spot.ry }; n.p.g.position.x = end * (st.L / 2 + 2.5); n.p.g.position.z = spot.z; return n;
    }
    const n = make(walker(st, look.seed, r.int(0, 1), r, look));
    n.dir = r.chance(0.5) ? 1 : -1; n.p.g.position.x = -n.dir * (st.L / 2 + 2.5); return n;
  }
  const sh = st.shape;
  function update(dt, ctx = {}) {
    if (sh) for (const n of P) if (n.L) { n.p.g.position.copy(n.L); n.p.g.rotation.y = n.Lry; }   // back to the straight plan
    step(dt, ctx);
    if (sh) for (const n of P) {                                        // onto the real ground
      const pos = n.p.g.position; (n.L ??= new THREE.Vector3()).copy(pos); n.Lry = n.p.g.rotation.y;
      const m = mapPt(sh, pos.x, pos.z); pos.set(m.x, Y + m.y, m.z); n.p.g.rotation.y += m.ry;
    }
    for (const n of P) if (n.hold > 0 && (n.hold -= dt) > 0 && n.face) turnTo(n, dt);   // step 17: face him while they talk (on the ground's frame)
  }
  // step 17 (D8): someone he spoke to stops, turns to him and answers; they walk on after `secs`. (wx, wz) is where he
  // stands in the world; the turn is read in the street's own frame each frame (after the ground mapping)
  const _w = new THREE.Vector3();
  function talk(n, secs, wx, wz) { if (!n || n.kind !== 'walk' || n.state !== 'walk') return false; n.hold = secs; n.faceRy = null; n.face = { x: wx, z: wz }; return true; }
  function turnTo(n, dt) {
    const pos = n.p.g.position; _w.set(n.face.x, 0, n.face.z); g.worldToLocal(_w);
    const want = Math.atan2(_w.x - pos.x, _w.z - pos.z), now = n.faceRy ?? n.p.g.rotation.y, d = Math.atan2(Math.sin(want - now), Math.cos(want - now));
    n.p.g.rotation.y = n.faceRy = now + d * Math.min(1, dt * 6);   // its own turn, kept across frames (step() resets the walk's)
  }
  // Plan 10 A4: people the camera can't see (lod 2, set by the open world) keep walking but strike no poses; far ones
  // (lod 1, past 18 m) pose every other frame. Poses are set from absolute phases, so a skipped frame just holds the last
  let tick = 0;
  // plan 25 C2: a knock. vx, vz: the speed it took (m/s, the street's plan); band: brush / bump / hit / crash; fx, fz:
  // where it came from. A brush is a look and a step; a bump a stagger, arms out; a hit or a crash puts them down, they
  // lie a moment and get up. They never end inside a thing: the push stops at it.
  let chains = 0;
  function bump(n, vx, vz, band, fx, fz) {
    if (n.kind === 'sit') return;
    if (n.bump && (n.bump.band === 'hit' || n.bump.band === 'crash') && band !== 'crash') return;   // already down
    if (n.kind !== 'walk' && !n.home) n.home = { x: n.p.g.position.x, z: n.p.g.position.z, ry: n.p.g.rotation.y };
    n.bump = { t: 0, vx, vz, v0: Math.hypot(vx, vz), ux: vx / (Math.hypot(vx, vz) || 1), uz: vz / (Math.hypot(vx, vz) || 1), band, fx, fz, ry0: n.p.g.rotation.y, T: { brush: 0.7, bump: 1.4, hit: 4.2, crash: 7 }[band] };
    n.look = { t: 2, o: { x: fx, z: fz } };
  }
  const rel = (g, x, z, ry) => { const a = Math.atan2(x - g.position.x, z - g.position.z) - ry; return Math.atan2(Math.sin(a), Math.cos(a)); };
  function stagger(n, q, dt, blocked) {
    const B = n.bump, down = B.band === 'hit' || B.band === 'crash', k = Math.exp(-(down ? 2.5 : 5) * dt), pos = q.g.position, px = pos.x, pz = pos.z; B.t += dt;   // down: thrown, they slide further
    pos.x += B.vx * dt; pos.z += B.vz * dt; B.vx *= k; B.vz *= k;
    { const near = P.filter(o => o !== n && !o.bump && o.kind !== 'sit' && o.p && Math.abs(o.p.g.position.x - pos.x) < PASS.r && Math.abs(o.p.g.position.z - pos.z) < PASS.r).map(o => ({ id: o, x: o.p.g.position.x, z: o.p.g.position.z }));
      for (const h of near.length ? passOn(B, pos.x, pos.z, near) : []) { bump(h.id, h.vx, h.vz, h.band, pos.x, pos.z); chains++; } }   // 35 physics Edge: a crowd passes the push on
    // a body lying from (x, z) toward (ux, uz) is clear of the street's boxes and the world's solids (C3: not through a parked scooter)
    const free = (x, z, ux, uz) => [0, 0.45, 0.85].every(u => { const bx = x + ux * u, bz = z + uz * u;
      return !boxes.some(b => Math.abs(bx - b.x) < b.hx + 0.15 && Math.abs(bz - b.z) < b.hz + 0.15) && !((u > 0 || down) && blocked?.(bx, bz)); });
    if (!free(pos.x, pos.z, down && B.dir != null ? B.ux : 0, down && B.dir != null ? B.uz : 0)) { pos.x = px; pos.z = pz; B.vx = B.vz = 0; }
    if (n.kind === 'walk' && n.state === 'walk') {                         // kept on the walk; the lane follows where they ended
      const lo = st.road < 6 ? 0.4 : n.z0; pos.z = n.side * THREE.MathUtils.clamp(pos.z * n.side, lo, n.z1);
      n.off = pos.z - n.side * (n.z0 + (n.z1 - n.z0) * n.lane);
    }
    const look = rel(q.g, B.fx, B.fz, q.g.rotation.y);
    if (B.band === 'brush' || B.band === 'bump') {
      const a = Math.sin(Math.min(1, B.t / B.T) * Math.PI), sp = Math.hypot(B.vx, B.vz);
      n.ph += dt * q.cadence(sp, Math.min(1, sp * 1.5)); q.walk(n.ph, Math.min(1, sp * 1.5));
      // the body answers where the touch came from (look: its angle off their facing). Met from in front they lean
      // back and the hands come up between them; from behind they lurch on and the arms go out ahead to catch; from a
      // side the touched shoulder turns away and the arms go wide. A brush is the shoulder and the glance only, smaller
      const fr = Math.cos(look), sd = Math.sin(look), g = B.band === 'bump' ? 1 : REACT.brush;
      q.more('spine', -REACT.lean * fr * a * g, -REACT.twist * sd * a * g, 0);
      if (B.band === 'bump') {
        if (fr > REACT.front) { q.set('upperarmL', -1.1 * a, 0.2 * a, 0.3 * a); q.set('upperarmR', -1.1 * a, -0.2 * a, -0.3 * a); q.set('forearmL', 1.5 * a); q.set('forearmR', 1.5 * a); }
        else if (fr < -REACT.front) { q.set('upperarmL', -0.8 * a, 0, 0.35 * a); q.set('upperarmR', -0.8 * a, 0, -0.35 * a); q.set('forearmL', 0.3 * a); q.set('forearmR', 0.3 * a); }
        else { q.set('upperarmL', 0.25 * a, 0, 0.95 * a); q.set('upperarmR', 0.25 * a, 0, -0.95 * a); q.set('forearmL', 0.3 * a); q.set('forearmR', 0.3 * a); }
      }
      q.set('head', 0.05, THREE.MathUtils.clamp(look, -1.1, 1.1));
    } else {                                                               // down: fall with the push, lie, get up
      if (B.t === dt || B.dir == null) {
        const f = [Math.sin(B.ry0), Math.cos(B.ry0)], p0 = Math.atan2(B.vx, B.vz);
        // the head goes with the push, unless a solid is there: then turned off it, up to a side (never back into what hit them)
        const turns = [0, 0.6, -0.6, Math.PI / 2, -Math.PI / 2, 2.2, -2.2, Math.PI];   // back toward what hit them only when nothing else is open
        let push = turns.map(d => p0 + d).find(h => free(pos.x, pos.z, Math.sin(h), Math.cos(h)));
        if (push == null) { push = p0; B.boxed = true; }
        const fwd = f[0] * Math.sin(push) + f[1] * Math.cos(push) > 0;
        B.ux = Math.sin(push); B.uz = Math.cos(push);
        B.dir = fwd ? 1 : -1; B.ry = fwd ? push : push + Math.PI; q.g.rotation.order = 'YXZ';
      }
      const fall = 0.35, lie = B.T - 1.6, up = B.T;
      const x = B.t < fall ? (B.t / fall) ** 2 : B.t < lie ? 1 : Math.max(0, 1 - (B.t - lie) / (up - lie)) ** 0.6;
      q.g.rotation.y = B.ry; q.g.rotation.x = B.dir * x * Math.PI / 2;
      q.idle(n.t); q.set('upperarmL', 0.3 * x, 0, 1.2 * x); q.set('upperarmR', 0.3 * x, 0, -1.2 * x); q.set('thighL', 0.3 * x); q.set('shinR', -0.6 * x);
      if (B.drop == null && B.t >= fall) {                                 // flat: how far the body reaches under the feet, once
        q.g.updateMatrixWorld(true); _bb.setFromObject(q.g); B.drop = Math.max(0, q.g.matrixWorld.elements[13] - _bb.min.y);
      }
      n.lift = x * (B.drop ?? 0.15);
    }
    if (B.t >= B.T) {
      n.bump = null; n.lift = 0; q.g.rotation.x = 0;
      if (n.kind === 'walk') q.g.rotation.y = n.dir > 0 ? Math.PI / 2 : -Math.PI / 2; else if (!n.home) q.g.rotation.y = B.ry0;
      return false;
    }
    return true;
  }
  const NOPOSE = { blink(dt) { const p = Object.getPrototypeOf(this); p._dtSkip = Math.min(1, (p._dtSkip || 0) + dt); }, idle() {}, set() {}, more() {}, walk() {}, sit() {} };   // L4: a skipped frame's time is kept for the body clock
  const still = p => p.still ??= Object.assign(Object.create(p), NOPOSE);
  function step(dt, ctx) {
    if (opts.boxes) boxes = own.concat(opts.boxes());
    const phase = ctx.phase || 'none', W = walkersOf(); tick++;
    for (const n of [...P]) {
      const lod = n.p.g.userData.lod || 0, q = lod >= 2 || (lod === 1 && (tick + (n.seed | 0)) & 1) ? still(n.p) : n.p; n.t += dt; q.blink(dt);
      if (n.bump && stagger(n, n.p, dt, ctx.blocked)) continue;                         // plan 25 C2: knocked by him (or a car, C3)
      if (n.home && n.kind !== 'walk' && !n.bump) {                        // pushed off their spot: back to it at a walk
        const pos = n.p.g.position, dx = n.home.x - pos.x, dz = n.home.z - pos.z, d = Math.hypot(dx, dz), st = Math.min(d, 0.8 * dt);
        if (n.p.g.userData.stool) n.p.g.userData.stool.visible = d < 0.02;      // the stool is set down when they get there
        if (d < 0.02) { pos.x = n.home.x; pos.z = n.home.z; n.home.turn = n.p.g.rotation.y; if (n.kind === 'sit') { n.sit = { s: 0, from: n.home.turn, to: n.home.ry }; n.p.hold?.(SIT.secs, SIT.tip); n.p.sit(n.perch ?? 0.45); } else n.p.g.rotation.y = n.home.ry; n.home = null; }
        else { pos.x += dx / d * st; pos.z += dz / d * st; n.p.g.rotation.y = Math.atan2(dx, dz); n.ph += q.cadence(st / Math.max(dt, 1e-4), 0.5) * dt; q.walk(n.ph, 0.5); continue; }
      }
      if (n.kind === 'chat') {                                            // standing in a knot: weight shifts, a hand when talking, looks round the group
        q.idle(n.t, n.pose ??= q.pose === 'phone' ? 'hang' : q.pose); const talk = Math.max(0, Math.sin(n.t * 0.5 + n.ph)) ** 3;
        if (talk > 0.02 || n.pose === 'hang') { q.set('upperarmR', 0.35 + talk * 0.5, 0, -0.1 - talk * 0.2); q.set('forearmR', 0.6 + talk * 0.9); }   // a talker's hand leaves their hold
        q.set('head', 0.08 + Math.sin(n.t * 0.7 + n.ph) * 0.05, Math.sin(n.t * 0.21 + n.ph) * 0.5); continue;
      }
      if (n.kind === 'sit') {
        if (n.sit) {                                                      // coming down onto the seat: turning as they go
          n.sit.s += dt; const k = Math.min(1, n.sit.s / SIT.secs), d = Math.atan2(Math.sin(n.sit.to - n.sit.from), Math.cos(n.sit.to - n.sit.from));
          n.p.g.rotation.y = n.sit.from + d * k * k * (3 - 2 * k); n.p.sit(n.perch ?? 0.45);
        }
        q.set('head', 0.15 + Math.sin(n.t * 0.3) * 0.05, Math.sin(n.t * 0.17) * 0.4);
        if (n.sit) { q.ease?.(dt); if (n.sit.s >= SIT.secs) n.sit = null; }
        continue;
      }
      if (n.kind === 'sell') { q.idle(n.t, 'hang'); q.set('upperarmR', 0.6 + Math.sin(n.t * 1.3) * 0.2, 0, -0.1); q.set('forearmR', 0.9); q.set('head', 0.3, Math.sin(n.t * 0.4) * 0.3); continue; }
      if (n.kind === 'shop') { q.idle(n.t, 'hang'); q.set('head', 0.45, Math.sin(n.t * 0.25) * 0.25); q.set('upperarmL', 0.4, 0, 0.1); q.set('forearmL', 1.1); continue; }
      const pos = q.g.position;
      const as = m => { if (n.as !== m) { if (n.as) q.hold?.(); n.as = m; } };   // a new way of standing or walking: cross over to it
      // at the zebra: wait at the kerb for the walk phase, then cross
      if (n.state === 'wait') {
        as('wait'); q.idle(n.t); q.g.rotation.y = n.side > 0 ? Math.PI : 0; q.set('head', 0, Math.sin(n.t * 0.6) * 0.4); q.ease?.(dt);
        n.waitT = (n.waitT || 0) + dt;                                    // no signal (a street without cars): a look both ways, then go
        if ((phase === 'walk' && (ctx.walkLeft ?? 9) > st.road / 1.2) || (phase === 'none' && n.waitT > 1 + rng(n.seed + 7).range(0, 1.5))) { n.waitT = 0; n.state = 'cross'; n.crossV = 1.2 + rng(n.seed + 5).range(0, 0.25); }
        continue;
      }
      if (n.state === 'cross') {
        pos.z -= n.side * n.crossV * dt; n.ph += dt * q.cadence(n.crossV, 1); as('cross'); q.walk(n.ph, 1); q.ease?.(dt); q.g.rotation.y = n.side > 0 ? Math.PI : 0;
        if (pos.z * -n.side >= n.z0) { n.side = -n.side; n.state = 'walk'; n.off = 0; n.lane = 0.15; }
        continue;
      }
      if (st.crossing != null && n.passed !== st.crossing && (st.crossing - pos.x) * n.dir > 0 && (st.crossing - pos.x) * n.dir < 0.4) {
        n.passed = st.crossing;                                             // one decision per pass
        if (rng(childSeed(n.seed, 'x' + Math.floor(n.t))).f() < n.crossP) {
          const kz = n.side * n.z0, clear = x => blocks.every(b => Math.hypot(b.x - x, b.z - kz) > b.r + 0.35)   // a kerb spot clear of bollards / lamps
            && W.every(o => o === n || (o.state !== 'wait' && o.state !== 'cross') || Math.hypot(o.p.g.position.x - x, o.p.g.position.z - kz) > 0.55);   // and of the others waiting
          const x = [0, 0.6, -0.6, 1.2, -1.2, 1.8, -1.8].map(o => st.crossing + o + (rng(n.seed).f() - 0.5) * 0.3).find(clear);
          if (x != null) { n.state = 'wait'; pos.z = kz; pos.x = x; continue; } }
      }
      if (n.passed != null && Math.abs(pos.x - st.crossing) > 4) n.passed = null;
      // walkers: along x, sidestep stalls / trees / benches / oncoming people, wrap round past the street's ends
      let want = 0;
      // a dodge holds until the thing is passed (no letting go the moment it worked: that twitches)
      if (n.dodge && !((n.dodge.x - pos.x) * n.dir > -(n.dodge.r + 0.4) && Math.abs(n.dodge.x - pos.x) < n.dodge.r + 1.2)) n.dodge = null;
      for (const b of blocks) if (Math.sign(b.z) === n.side && (b.x - pos.x) * n.dir > -(b.r + 0.4) && Math.abs(b.x - pos.x) < b.r + 1.2 && (n.dodge === b || Math.abs(b.z - pos.z) < b.r + 0.35)) {
        if (n.dodge !== b) { n.dodge = b; n.dodgeS = null; }
        const out = pos.z - b.z >= 0 ? 1 : -1, fits = s => { const zz = (b.z + s * (b.r + 0.35)) * n.side; return zz >= (st.road < 6 ? 0.4 : n.z0) && zz <= n.z1; };
        n.dodgeS ??= fits(out) || !fits(-out) ? out : -out; want += n.dodgeS * 0.9;   // round the side there is room on
      }
      if (n.pass && !(n.pass.state === 'walk' && (n.pass.p.g.position.x - pos.x) * n.dir > -0.6 && Math.abs(n.pass.p.g.position.x - pos.x) < 2.4)) n.pass = null;
      for (const o of W) if (o.state === 'wait' && o.side === n.side && (o.p.g.position.x - pos.x) * n.dir > -0.5 && Math.abs(o.p.g.position.x - pos.x) < 1.4 && Math.abs(o.p.g.position.z - pos.z) < 0.6) want += (pos.z >= o.p.g.position.z ? 1 : -1) * 0.6;   // round those waiting at the kerb
      for (const o of W) if (o !== n && o.state === 'walk' && o.side === n.side && o.dir !== n.dir && (o.p.g.position.x - pos.x) * n.dir > -0.6 && Math.abs(o.p.g.position.x - pos.x) < 2 && (n.pass === o || Math.abs(o.p.g.position.z - pos.z) < 0.6)) { n.pass ??= o; want += n.dir * n.side * 0.7; }
      const hero = ctx.hero;                                               // plan 25 C2: walkers see him and step round him
      if (hero && (hero.x - pos.x) * n.dir > -0.4 && Math.abs(hero.x - pos.x) < 2.4 && Math.abs(hero.z - pos.z) < 0.75) want += (pos.z >= hero.z ? 1 : -1) * 0.8;
      if (n.slipT > 0) n.slipT -= dt; else n.off += (want - n.off) * Math.min(1, dt * 2);   // mid-sidestep round a thing: hold the line
      let v = n.hold > 0 ? 0 : n.speed;                                   // step 17: stopped to talk to him (talk())
      // plan 10 C3: caught up with someone slower: fall in behind
      for (const o of W) if (o !== n && o.state === 'walk' && o.dir === n.dir && o.side === n.side) { const d = (o.p.g.position.x - pos.x) * n.dir; if (d > 0 && d < 1.1 && Math.abs(o.p.g.position.z - pos.z) < 0.5) v = Math.min(v, o.speed * (d < 0.6 ? 0.5 : 0.95)); }
      const px = pos.x, pz = pos.z; pos.x += n.dir * v * dt;
      const zc = n.side * (n.z0 + (n.z1 - n.z0) * n.lane) + n.off, lo = st.road < 6 ? 0.4 : n.z0;
      pos.z = n.side * THREE.MathUtils.clamp(zc * n.side, lo, n.z1);   // a lane with no cars: step off the kerb to pass a stall
      // plan 10 C3: never inside a thing. Stepping into one: slip round its nearer free side (within the walk), or
      // wait behind it; held up too long, turn back
      const hit = B => B.find(b => Math.abs(pos.x - b.x) < b.hx + CLR && Math.abs(pos.z - b.z) < b.hz + CLR);
      let b = hit(boxes);
      if (b && (b.x - px) * n.dir < 0) {                                  // beside or behind him: a sideways drift (a dodge, a pass) must not carry him in
        const o = pos.z, inside0 = Math.abs(px - b.x) < b.hx + CLR && Math.abs(pz - b.z) < b.hz + CLR;
        if (inside0) b = null;                                            // already in it (it grew in): walking out is free
        else { pos.z = pz; n.off += pz - o; b = hit(boxes); if (b && (b.x - px) * n.dir < 0) { pos.x = px; b = hit(boxes); if (b && (b.x - px) * n.dir < 0) b = null; } }   // plan 22 R1: hold his line; else hold still
      }
      if (b) {
        const zs = [b.z - b.hz - CLR - 0.02, b.z + b.hz + CLR + 0.02].filter(z => z * n.side >= lo && z * n.side <= n.z1).sort((a, c) => Math.abs(a - pz) - Math.abs(c - pz));
        const z = zs.find(z => { const o = pos.z; pos.z = z; const h = hit(boxes); pos.z = o; return !h; });
        if (z != null && Math.abs(z - pz) < 1.2 * dt * 4 + 0.05) { n.off += z - pos.z; pos.z = z; b = null; n.slipT = 0.5; }
        else if (z != null) {                                             // too far to hop: stop and sidestep toward it at walking pace
          const zz = pz + THREE.MathUtils.clamp(z - pz, -1.2 * dt, 1.2 * dt); pos.x = px; const o = pos.z; pos.z = zz;
          if (!hit(boxes.filter(q => q !== b))) { n.off += zz - o; n.slipT = 0.5; b = null; n.held = 0; } else pos.z = o;
        }
      }
      if (b) {
        pos.x = px; pos.z = pz; n.held = (n.held || 0) + dt;
        if (Math.abs(pos.x - b.x) < b.hx && Math.abs(pos.z - b.z) < b.hz) { pos.z = n.side * THREE.MathUtils.clamp((b.z + Math.sign(pz - b.z || n.side) * (b.hz + CLR + 0.02)) * n.side, lo, n.z1); }   // made inside one (it grew in): step out
        if (n.held > 1.5) { n.dir = -n.dir; n.held = 0; }
      } else n.held = 0;
      // and never inside another person: a step that closes on someone already within arm's reach waits (both may;
      // the one held longest turns back)
      let yielded = false;
      if (!b) for (const o of W) { if (o === n || (o.state !== 'walk' && o.state !== 'wait')) continue; const q = o.p.g.position, d = Math.hypot(pos.x - q.x, pos.z - q.z);
        if (d < 2 * BODY_R + 0.02 && d < Math.hypot(px - q.x, pz - q.z)) {
          pos.x = px; pos.z = pz; yielded = true;
          if (n.touch !== o) { n.touch = o; n.look = { t: 1.2, o }; const close = Math.abs(n.dir * v - (o.state === 'walk' ? o.dir * o.speed : 0)); ctx.contact?.(n, o, close); }
          break; } }
      if (!b && !yielded && hero) { const d = Math.hypot(pos.x - hero.x, pos.z - hero.z);
        if (d < BODY_R + 0.32 && d < Math.hypot(px - hero.x, pz - hero.z)) { pos.x = px; pos.z = pz; yielded = true; n.look = { t: 1.2, o: hero }; } }
      if (!yielded) n.touch = null;
      n.yieldT = yielded ? (n.yieldT || 0) + dt : 0;
      if (n.yieldT > 1.5 + (n.seed % 7) * 0.1) { n.dir = -n.dir; n.yieldT = 0; }   // staggered, so two face to face don't both turn
      if (st.x1 != null && pos.x > st.x1 - 0.8) { n.dir = -1; pos.x = st.x1 - 0.8; }   // a street that stops: turn round
      if (st.x0 != null && pos.x < st.x0 + 0.8) { n.dir = 1; pos.x = st.x0 + 0.8; }
      if (Math.abs(pos.x) > st.L / 2 + 3) {                                 // the street's end: gone home, or round again
        if (n.pid != null && ctx.stay && !ctx.stay(n.pid)) { remove(n); continue; }
        pos.x = -Math.sign(pos.x) * (st.L / 2 + 3);
      }
      n.ph += dt * q.cadence(v);                                             // planted: the phase runs on distance, not time
      if (q.say) { const m = n.hold > 0 ? mouthAt(n.t, n.seed) : ''; if (m !== (n.mouth || '')) { q.say(n.mouth = m); if (m) { const e = q.g.matrixWorld.elements; ctx.voice?.(e[12], e[14], m, n.seed); } } }
      as(n.hold > 0 ? 'talk' : hero && v > 0.2 && Math.hypot(pos.x - hero.x, pos.z - hero.z) < GAIT_NEAR ? 'gait' : 'swing');
      if (n.hold > 0) {                                                    // stopped to talk with him: they stand easy, speak with a hand, nod
        q.idle(n.t, q.pose === 'phone' ? 'hang' : q.pose);
        const k = Math.max(0, Math.sin(n.t * 1.9 + n.seed)) ** 2;           // a hand for a phrase, then down
        q.set('upperarmR', 0.3 + k * 0.45, 0, -0.1 - k * 0.15); q.set('forearmR', 0.55 + k * 0.85); q.set('handR', -0.15 * k);
        q.set('head', 0.05 + 0.08 * Math.max(0, Math.sin(n.t * 4.3 + n.seed)) * (1 - k), Math.sin(n.t * 0.8 + n.seed) * 0.07);
      } else if (hero && v > 0.2 && Math.hypot(pos.x - hero.x, pos.z - hero.z) < GAIT_NEAR) q.gait(v, dt);   // close enough to see feet: the captured walk, cadence on distance
      else { q.walk(n.ph, Math.min(1, v / 1.1)); q._g = null; }
      const beat = q._g != null ? Math.floor(q._g * 2) : Math.floor(n.ph / Math.PI - 0.5);   // a foot down, twice a cycle
      if (beat !== n.beat) { if (v > 0.2 && n.beat != null) ctx.step?.(n.p.g.matrixWorld.elements[12], n.p.g.matrixWorld.elements[14]); n.beat = beat; }
      // plan 36 L4: attention. Coming toward him, a walker may glance at him once a pass: the lonelier they are (their social
      // motive low, main.js feel), the likelier; a glance lasts about a second and a half
      if (hero && !n.look) { const dh = Math.hypot(pos.x - hero.x, pos.z - hero.z), ahead = (hero.x - pos.x) * n.dir > 0;
        if (dh < GLANCE_R && ahead && !n.glanced) { n.glanced = true; const need = 1 - (q.body?.st.feel.social ?? 0.7);
          if (rng(childSeed(n.seed, 'glance' + Math.floor(n.t))).f() < need) n.look = { t: 1 + need, o: hero }; }
        else if (dh > GLANCE_R + 3) n.glanced = false; }
      if (n.look && (n.look.t -= dt) > 0) { const o = n.look.o.p ? n.look.o.p.g.position : n.look.o; q.set('head', 0.05, THREE.MathUtils.clamp(rel(q.g, o.x, o.z, n.dir > 0 ? Math.PI / 2 : -Math.PI / 2), -1.1, 1.1)); } else n.look = null;
      if (q.P.carry === 'phone') { q.set('upperarmR', 0.55, 0, -0.1); q.set('forearmR', 1.75); q.set('handR', -0.3); q.more('head', 0.35); }
      q.ease?.(dt);
      q.g.rotation.y = n.dir > 0 ? Math.PI / 2 : -Math.PI / 2;
    }
  }
  update(0);
  // someone who lives on this road sitting out at their own door (a road window's sitters: townlife.js): the stool set
  // down in front of the house (l: the door front, { x, w, zf } on the straight plan), them on it facing the road
  const seatAt = (who, l) => queue.push({ ...stoolAt(l, rng(childSeed(who.seed, 'stool'))), seed: who.seed, fem: who.fem, age: who.age, pid: who.pid });
  const unseat = n => { const q = queue.indexOf(n); if (q >= 0) queue.splice(q, 1); else if (P.includes(n)) remove(n); };
  const waiting = () => (cur ? [cur.d, ...queue] : [...queue]);
  // walkers on the carriageway (local x, z), for the traffic to hold for
  const onRoad = () => P.filter(n => n.state === 'cross').map(n => n.L || n.p.g.position);   // in the straight plan
  return { group: g, people: P, update, add, release, seatAt, unseat, waiting, onRoad, grow, bump, talk, get chains() { return chains; }, get pending() { return queue.length + (cur ? 1 : 0); }, has: pid => P.some(n => n.pid === pid) || queue.some(d => d.pid === pid) || cur?.d.pid === pid };   // cur: the one half built this frame
}
