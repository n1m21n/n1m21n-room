// Pedestrians on a seeded street: walkers up and down both sidewalks, shoppers at stalls, sitters on benches.
// Everyone is a crowd.js person (everyday style). On the town's own streets the walkers are townspeople (opts.who:
// their seed, sex and age), and the roster follows the town's day: someone whose street leg is over leaves at the
// street's end, someone just setting out arrives there (add). Walkers cross at the zebra on the walk phase only:
// they reach it, wait at the kerb facing the road, cross at 1.2-1.4 m/s, carry on along the other side.
// planPeople is pure data; spawnPeople builds them and returns update(dt, ctx).
import * as THREE from 'three';
import { rng, childSeed } from './seed.js';
import { genPerson, makePerson } from '../crowd.js';

const Y = 0.15;                                                              // sidewalk top
const band = st => [st.road / 2 + 0.85, st.front - 0.9];                     // the walkable band of a sidewalk
function walker(st, seed, i, r, look = null) {
  const [z0, z1] = band(st), side = i % 2 ? 1 : -1, laneT = r.range(0.15, 0.85);
  return { kind: 'walk', seed: look?.seed ?? seed, fem: look?.fem, age: look?.age, pid: look?.pid ?? null, x: r.range(-st.L / 2, st.L / 2), z: side * (z0 + (z1 - z0) * laneT), lane: laneT, side, dir: r.chance(0.5) ? 1 : -1, z0, z1, crossP: r.range(0.15, 0.5) };
}
export function planPeople(st, opts = {}) {
  const r = rng(childSeed(st.seed, 'people')), out = [];
  if (opts.who) opts.who.forEach((w, i) => out.push(walker(st, w.seed, i, r, w)));
  else { const n = opts.walkers ?? Math.round(st.L / (st.kind === 'market' ? 5 : 7.5)); for (let i = 0; i < n; i++) out.push(walker(st, childSeed(st.seed, 'p' + i), i, r)); }
  for (const it of st.items) {
    if (it.id === 'stall' && r.chance(0.8)) {                               // a seller behind, sometimes a shopper in front
      const s = Math.sign(it.z);                                            // the cart's front faces the road
      out.push({ kind: 'sell', seed: childSeed(it.seed, 'seller'), x: it.x, z: it.z + s * 0.85, ry: s > 0 ? Math.PI : 0 });
      if (r.chance(0.6)) out.push({ kind: 'shop', seed: childSeed(it.seed, 'shopper'), x: it.x + r.range(-0.6, 0.6), z: it.z - s * 0.95, ry: s > 0 ? 0 : Math.PI });
    }
    if (it.id === 'bench' && r.chance(0.5)) out.push({ kind: 'sit', seed: childSeed(it.seed, 'sitter'), x: it.x + r.range(-0.4, 0.4), z: it.z, ry: it.ry || 0 });
  }
  return out;
}

export function spawnPeople(st, base, opts = {}) {
  const g = new THREE.Group(), P = [];
  const blocks = st.items.map(it => ({ x: it.x, z: it.z, r: { lamp: 0.35, tree: 0.6, bench: 1.0, bin: 0.4, bollard: 1.0, stall: 1.3 }[it.id] }));
  const make = d => {
    const lane = !d.pid && opts.mix && rng(childSeed(d.seed, 'style')).f() < opts.mix;   // opts.mix: share in lane dress
    const look = { ...(lane ? {} : { style: 'everyday' }), ...(d.kind === 'sell' ? { carry: 'none' } : {}), ...(d.fem != null ? { fem: d.fem } : {}), ...(d.age ? { age: d.age } : {}) };
    const p = makePerson(base, genPerson(d.seed, look));
    if (d.kind === 'walk') for (let k = 0; k < 12 && blocks.some(b => Math.hypot(b.x - d.x, b.z - d.z) < b.r + 0.4); k++) d.x += 0.8;   // never start inside a stall / bench
    p.g.position.set(d.x, Y, d.z); g.add(p.g);
    if (d.kind === 'sit') { p.sit(0.45); p.g.rotation.y = d.ry; }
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
  function update(dt, ctx = {}) {
    const phase = ctx.phase || 'none', W = walkersOf();
    for (const n of [...P]) {
      const q = n.p; n.t += dt; q.blink(dt);
      if (n.kind === 'sit') { q.set('head', 0.15 + Math.sin(n.t * 0.3) * 0.05, Math.sin(n.t * 0.17) * 0.4); continue; }
      if (n.kind === 'sell') { q.walk(0, 0); q.set('upperarmR', 0.6 + Math.sin(n.t * 1.3) * 0.2, 0, -0.1); q.set('forearmR', 0.9); q.set('head', 0.3, Math.sin(n.t * 0.4) * 0.3); continue; }
      if (n.kind === 'shop') { q.walk(0, 0); q.set('head', 0.45, Math.sin(n.t * 0.25) * 0.25); q.set('upperarmL', 0.4, 0, 0.1); q.set('forearmL', 1.1); continue; }
      const pos = q.g.position;
      // at the zebra: wait at the kerb for the walk phase, then cross
      if (n.state === 'wait') {
        q.walk(0, 0); q.g.rotation.y = n.side > 0 ? Math.PI : 0; q.set('head', 0, Math.sin(n.t * 0.6) * 0.4);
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
      // walkers: along x, sidestep stalls / trees / benches / oncoming people, wrap round past the street's ends
      let want = 0;
      for (const b of blocks) if (Math.sign(b.z) === n.side && (b.x - pos.x) * n.dir > -(b.r + 0.4) && Math.abs(b.x - pos.x) < b.r + 1.2 && Math.abs(b.z - pos.z) < b.r + 0.35) want += (pos.z - b.z >= 0 ? 1 : -1) * 0.9;
      for (const o of W) if (o !== n && o.state === 'walk' && o.side === n.side && o.dir !== n.dir && (o.p.g.position.x - pos.x) * n.dir > 0 && Math.abs(o.p.g.position.x - pos.x) < 2 && Math.abs(o.p.g.position.z - pos.z) < 0.6) want += n.dir * n.side * 0.7;
      n.off += (want - n.off) * Math.min(1, dt * 2);
      pos.x += n.dir * n.speed * dt;
      const zc = n.side * (n.z0 + (n.z1 - n.z0) * n.lane) + n.off;
      pos.z = n.side * THREE.MathUtils.clamp(zc * n.side, st.road < 6 ? 0.4 : n.z0, n.z1);   // a lane with no cars: step off the kerb to pass a stall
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
  const onRoad = () => P.filter(n => n.state === 'cross').map(n => n.p.g.position);
  return { group: g, people: P, update, add, onRoad, has: pid => P.some(n => n.pid === pid) };
}
