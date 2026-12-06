// Pedestrians on a seeded street: walkers up and down both sidewalks, shoppers at stalls, sitters on benches.
// Everyone is a crowd.js person (everyday style). On the town's own streets the walkers are townspeople (opts.who:
// their seed, sex and age), and the roster follows the town's day: someone whose street leg is over leaves at the
// street's end, someone just setting out arrives there (add). Walkers cross at the zebra on the walk phase only:
// they reach it, wait at the kerb facing the road, cross at 1.2-1.4 m/s, carry on along the other side.
// planPeople is pure data; spawnPeople builds them and returns update(dt, ctx).
// Everyone moves in the street's straight plan (n.L); each frame that is mapped onto the bent, sloped ground (st.shape).
import * as THREE from 'three';
import { rng, childSeed } from './seed.js';
import { stepCrowdORCA } from './crowd_flow.js';
import { genPerson, makePerson } from '../crowd.js';
import { mapPt } from './kits/streetshape.js';

const Y = 0.15;                                                              // sidewalk top
const band = st => st.kind === 'gali' ? [0.35, st.front - 0.55] : [st.road / 2 + 0.85, st.front - 0.9];   // the walkable band (a gali: the whole lane)
function walker(st, seed, i, r, look = null) {
  const [z0, z1] = band(st), side = i % 2 ? 1 : -1, laneT = r.range(0.15, 0.85);
  return { kind: 'walk', seed: look?.seed ?? seed, fem: look?.fem, age: look?.age, pid: look?.pid ?? null, x: r.range(-st.L / 2, st.L / 2), z: side * (z0 + (z1 - z0) * laneT), lane: laneT, side, dir: r.chance(0.5) ? 1 : -1, z0, z1, crossP: r.range(0.15, 0.5) };
}
export function planPeople(st, opts = {}) {
  const r = rng(childSeed(st.seed, 'people')), out = [];
  if (opts.who) opts.who.forEach((w, i) => out.push(walker(st, w.seed, i, r, w)));
  else { const n = opts.walkers ?? Math.round(st.L / (st.kind === 'gali' ? 4 : st.kind === 'market' ? 5 : 7.5)); for (let i = 0; i < n; i++) out.push(walker(st, childSeed(st.seed, 'p' + i), i, r)); }
  for (const it of st.items) {
    if (it.id === 'stall' && r.chance(0.8)) {                               // a seller behind, sometimes a shopper in front
      const s = Math.sign(it.z);                                            // the cart's front faces the road
      out.push({ kind: 'sell', seed: childSeed(it.seed, 'seller'), x: it.x, z: it.z + s * 0.85, ry: s > 0 ? Math.PI : 0 });
      if (r.chance(0.6)) out.push({ kind: 'shop', seed: childSeed(it.seed, 'shopper'), x: it.x + r.range(-0.6, 0.6), z: it.z - s * 0.95, ry: s > 0 ? 0 : Math.PI });
    }
    if (it.id === 'chai') {                                               // the adda: the chaiwala, people on the stools and the bench, a knot standing
      const s = Math.sign(it.z), W = (lx, lz) => ({ x: it.x - s * lx, z: it.z - s * lz });   // the cart's frame: lz > 0 toward the lane
      const lane = s > 0 ? Math.PI : 0, cr = r.child('adda' + it.seed), cx = it.x, cz = it.z - s * 1.4;
      out.push({ kind: 'sell', seed: childSeed(it.seed, 'chaiwala'), ...W(-0.3, -0.62), ry: lane });
      const [bx, bz] = it.bench || [1.55, -0.75];
      for (let k = 0, n = cr.int(1, 2); k < n; k++) out.push({ kind: 'sit', seed: childSeed(it.seed, 'bench' + k), ...W(bx + (k - 0.5) * 0.6 + cr.range(-0.08, 0.08), bz + 0.05), ry: lane, perch: 0.44 });
      for (const [k, [a, z, kind]] of (it.stools || []).entries()) if (cr.chance(0.6)) out.push({ kind: 'sit', seed: childSeed(it.seed, 'stool' + k), ...W(a, z), ry: Math.atan2(it.x - W(a, z).x, it.z - W(a, z).z), perch: kind === 'bricks' ? 0.22 : kind === 'crate' ? 0.3 : 0.42 });
      for (let k = 0, n = cr.int(1, 3); k < n; k++) {                          // a knot standing in the lane with their glasses
        const a = cr.range(-1.2, 1.2), rad = cr.range(0.8, 1.2), p = { x: cx + Math.sin(a) * rad * 1.4, z: cz - s * Math.abs(Math.cos(a)) * rad * 0.5 };
        out.push({ kind: 'chat', seed: childSeed(it.seed, 'adda' + k), x: p.x, z: p.z, ry: Math.atan2(cx - p.x, it.z - p.z), cx, cz });
      }
    }
    if (it.id === 'chabutra') {                                           // people sitting round the platform's edge, one or two standing to talk
      const cr = r.child('chab' + it.seed), h = (it.size || 3.2) / 2 + 0.15, n = cr.int(2, 6), s = Math.sign(it.z);
      for (let k = 0; k < n; k++) {
        const side = cr.pick([0, 1, 1, 2]), t = cr.range(-0.8, 0.8) * (h - 0.3), sit = cr.chance(0.75);
        const [dx, dz, ry] = side === 0 ? [-h, t, -Math.PI / 2] : side === 1 ? [t, -s * h, s > 0 ? Math.PI : 0] : [h, t, Math.PI / 2];
        const o = sit ? 0 : 0.5;
        const px = it.x + dx + Math.sign(dx) * o * (side !== 1), pz = it.z + dz - s * o * (side === 1);
        out.push({ kind: sit ? 'sit' : 'chat', seed: childSeed(it.seed, 'chab' + k), x: px, z: pz, ry: sit ? ry : Math.atan2(it.x - px, it.z - pz), cx: it.x, cz: it.z, perch: sit ? 0.56 : 0 });
      }
    }
    if (it.id === 'bench' && r.chance(0.5)) out.push({ kind: 'sit', seed: childSeed(it.seed, 'sitter'), x: it.x + r.range(-0.4, 0.4), z: it.z, ry: it.ry || 0 });
  }
  return out;
}

export function spawnPeople(st, base, opts = {}) {
  const g = new THREE.Group(), P = [];
  const blocks = st.items.map(it => ({ x: it.x, z: it.z, r: { lamp: 0.35, tree: 0.6, bench: 1.0, bin: 0.4, bollard: 1.0, stall: 1.3, chai: 1.6, chabutra: (it.size || 3.2) / 2 + 0.8 }[it.id] }));
  const make = d => {
    const lane = !d.pid && opts.mix && rng(childSeed(d.seed, 'style')).f() < opts.mix;   // opts.mix: share in lane dress
    const look = { ...(lane ? {} : { style: 'everyday' }), ...(d.kind === 'sell' ? { carry: 'none' } : {}), ...(d.fem != null ? { fem: d.fem } : {}), ...(d.age ? { age: d.age } : {}) };
    const p = makePerson(base, genPerson(d.seed, look));
    if (d.kind === 'walk') for (let k = 0; k < 12 && blocks.some(b => Math.hypot(b.x - d.x, b.z - d.z) < b.r + 0.4); k++) d.x += 0.8;   // never start inside a stall / bench
    p.g.position.set(d.x, Y, d.z); g.add(p.g);
    if (d.kind === 'sit') { p.sit(d.perch ?? 0.45); p.g.rotation.y = d.ry; }
    else if (d.kind !== 'walk') { p.walk(0, 0); p.g.rotation.y = d.ry; }
    const n = { ...d, p, ph: rng(d.seed).range(0, 6), off: 0, speed: 0.75 * p.P.gait.speed + 0.35, t: rng(d.seed + 1).range(0, 9), state: 'walk', passed: null };
    P.push(n); return n;
  };
  planPeople(st, opts).forEach(make);
  const walkersOf = () => P.filter(n => n.kind === 'walk');
  const remove = n => { g.remove(n.p.g); P.splice(P.indexOf(n), 1); };
  // a townsperson setting out: they come in at one end of the street
  function add(look) {
    const r = rng(childSeed(look.seed, 'arrive')), n = make(walker(st, look.seed, r.int(0, 1), r, look));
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
  }
  function step(dt, ctx) {
    const phase = ctx.phase || 'none', W = walkersOf();
    const orcaMap = new Map();
    if (dt > 0 && W.length > 1) {
      const agents = W.map(n => {
        const pos = n.L || n.p.g.position;
        const zc = n.side * (n.z0 + (n.z1 - n.z0) * n.lane);
        return { x: pos.x, z: pos.z, vx: n.vx ?? n.dir * n.speed, vz: n.vz ?? 0, prefVx: n.dir * n.speed, prefVz: (zc - pos.z) * 1.5, r: 0.28, maxSpeed: Math.max(0.5, n.speed * 1.15) };
      });
      stepCrowdORCA(agents, { dt, tau: 1.8, neighborDist: 3.5, sfWeight: 0.15 });
      W.forEach((n, idx) => orcaMap.set(n, agents[idx]));
    }
    for (const n of [...P]) {
      const q = n.p; n.t += dt; q.blink(dt);
      if (n.kind === 'chat') {                                            // standing in a knot: weight shifts, a hand when talking, looks round the group
        q.idle(n.t, n.pose ??= q.pose === 'phone' ? 'hang' : q.pose); const talk = Math.max(0, Math.sin(n.t * 0.5 + n.ph)) ** 3;
        if (talk > 0.02 || n.pose === 'hang') { q.set('upperarmR', 0.35 + talk * 0.5, 0, -0.1 - talk * 0.2); q.set('forearmR', 0.6 + talk * 0.9); }   // a talker's hand leaves their hold
        q.set('head', 0.08 + Math.sin(n.t * 0.7 + n.ph) * 0.05, Math.sin(n.t * 0.21 + n.ph) * 0.5); continue;
      }
      if (n.kind === 'sit') { q.set('head', 0.15 + Math.sin(n.t * 0.3) * 0.05, Math.sin(n.t * 0.17) * 0.4); continue; }
      if (n.kind === 'sell') { q.idle(n.t, 'hang'); q.set('upperarmR', 0.6 + Math.sin(n.t * 1.3) * 0.2, 0, -0.1); q.set('forearmR', 0.9); q.set('head', 0.3, Math.sin(n.t * 0.4) * 0.3); continue; }
      if (n.kind === 'shop') { q.idle(n.t, 'hang'); q.set('head', 0.45, Math.sin(n.t * 0.25) * 0.25); q.set('upperarmL', 0.4, 0, 0.1); q.set('forearmL', 1.1); continue; }
      const pos = q.g.position;
      // at the zebra: wait at the kerb for the walk phase, then cross
      if (n.state === 'wait') {
        q.idle(n.t); q.g.rotation.y = n.side > 0 ? Math.PI : 0; q.set('head', 0, Math.sin(n.t * 0.6) * 0.4);
        n.waitT = (n.waitT || 0) + dt;                                    // no signal (a street without cars): a look both ways, then go
        if ((phase === 'walk' && (ctx.walkLeft ?? 9) > st.road / 1.2) || (phase === 'none' && n.waitT > 1 + rng(n.seed + 7).range(0, 1.5))) { n.waitT = 0; n.state = 'cross'; n.crossV = 1.2 + rng(n.seed + 5).range(0, 0.25); }
        continue;
      }
      if (n.state === 'cross') {
        pos.z -= n.side * n.crossV * dt; n.ph += dt * (2.4 + n.crossV * 1.6); q.walk(n.ph, 1); q.g.rotation.y = n.side > 0 ? Math.PI : 0;
        if (pos.z * -n.side >= n.z0) { n.side = -n.side; n.state = 'walk'; n.off = 0; n.lane = 0.15; }
        continue;
      }
      if (st.crossing != null && n.passed !== st.crossing && (st.crossing - pos.x) * n.dir > 0 && (st.crossing - pos.x) * n.dir < 0.4) {
        n.passed = st.crossing;                                             // one decision per pass
        if (rng(childSeed(n.seed, 'x' + Math.floor(n.t))).f() < n.crossP) { n.state = 'wait'; pos.z = n.side * n.z0;
          const clear = x => blocks.every(b => Math.hypot(b.x - x, b.z - pos.z) > b.r + 0.35);   // a kerb spot clear of bollards / lamps
          pos.x = [0, 0.6, -0.6, 1.2, -1.2, 1.8, -1.8].map(o => st.crossing + o + (rng(n.seed).f() - 0.5) * 0.3).find(clear) ?? pos.x; continue; }
      }
      if (n.passed != null && Math.abs(pos.x - st.crossing) > 4) n.passed = null;
      // walkers: ORCA + Social Force steering around people, plus sidestepping stalls / trees / benches
      let want = 0;
      for (const b of blocks) if (Math.sign(b.z) === n.side && (b.x - pos.x) * n.dir > -(b.r + 0.4) && Math.abs(b.x - pos.x) < b.r + 1.2 && Math.abs(b.z - pos.z) < b.r + 0.35) want += (pos.z - b.z >= 0 ? 1 : -1) * 0.9;
      const oa = orcaMap.get(n);
      if (oa) {
        n.vx = oa.vx; n.vz = oa.vz;
        pos.x += oa.vx * dt;
        const zc = pos.z + (oa.vz + want * 1.5) * dt;
        pos.z = n.side * THREE.MathUtils.clamp(zc * n.side, st.road < 6 ? 0.4 : n.z0, n.z1);
      } else {
        n.off += (want - n.off) * Math.min(1, dt * 2);
        pos.x += n.dir * n.speed * dt;
        const zc = n.side * (n.z0 + (n.z1 - n.z0) * n.lane) + n.off;
        pos.z = n.side * THREE.MathUtils.clamp(zc * n.side, st.road < 6 ? 0.4 : n.z0, n.z1);   // a lane with no cars: step off the kerb to pass a stall
      }
      if (st.x1 != null && pos.x > st.x1 - 0.8 && n.dir > 0) { n.dir = -1; pos.x = st.x1 - 0.8; }   // a street that stops: turn round
      if (Math.abs(pos.x) > st.L / 2 + 3) {                                 // the street's end: gone home, or round again
        if (n.pid != null && ctx.stay && !ctx.stay(n.pid)) { remove(n); continue; }
        pos.x = -Math.sign(pos.x) * (st.L / 2 + 3);
      }
      n.ph += dt * (2.4 + n.speed * 1.6);
      q.walk(n.ph, Math.min(1, n.speed / 1.1));
      if (q.P.carry === 'phone') { q.set('upperarmR', 0.55, 0, -0.1); q.set('forearmR', 1.75); q.set('handR', -0.3); q.more('head', 0.35); }
      q.g.rotation.y = n.dir > 0 ? Math.PI / 2 : -Math.PI / 2;
    }
  }
  update(0);
  // walkers on the carriageway (local x, z), for the traffic to hold for
  const onRoad = () => P.filter(n => n.state === 'cross').map(n => n.L || n.p.g.position);   // in the straight plan
  return { group: g, people: P, update, add, onRoad, has: pid => P.some(n => n.pid === pid) };
}
