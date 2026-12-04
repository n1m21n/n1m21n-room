// Pedestrians on a seeded street: walkers up and down both sidewalks, shoppers at stalls, sitters on benches.
// Everyone is a crowd.js person (everyday style) whose seed is a child of the street seed, so the same street seed
// brings the same people. planPeople is pure data; spawnPeople builds them and returns update(dt).
import * as THREE from 'three';
import { rng, childSeed } from './seed.js';
import { genPerson, makePerson } from '../crowd.js';

export function planPeople(st, opts = {}) {
  const r = rng(childSeed(st.seed, 'people')), out = [];
  const n = opts.walkers ?? Math.round(st.L / (st.kind === 'market' ? 5 : 7.5));
  const z0 = st.road / 2 + 0.85, z1 = st.front - 0.9;                      // the walkable band of a sidewalk
  for (let i = 0; i < n; i++) {
    const side = i % 2 ? 1 : -1, laneT = r.range(0.15, 0.85);
    out.push({ kind: 'walk', seed: childSeed(st.seed, 'p' + i), x: r.range(-st.L / 2, st.L / 2), z: side * (z0 + (z1 - z0) * laneT), lane: laneT, side, dir: r.chance(0.5) ? 1 : -1, z0, z1 });
  }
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
  const g = new THREE.Group(), list = planPeople(st, opts), Y = 0.15;     // sidewalk top
  const blocks = st.items.map(it => ({ x: it.x, z: it.z, r: { lamp: 0.35, tree: 0.6, bench: 1.0, bin: 0.4, bollard: 1.0, stall: 1.3 }[it.id] }));
  const P = list.map(d => {
    const lane = opts.mix && rng(childSeed(d.seed, 'style')).f() < opts.mix;      // opts.mix: share in lane dress (kurta, saree, turban)
    const p = makePerson(base, genPerson(d.seed, { ...(lane ? {} : { style: 'everyday' }), ...(d.kind === 'sell' ? { carry: 'none' } : {}) }));
    p.g.position.set(d.x, Y, d.z); g.add(p.g);
    if (d.kind === 'sit') { p.sit(0.45); p.g.rotation.y = d.ry; }
    else if (d.kind !== 'walk') { p.walk(0, 0); p.g.rotation.y = d.ry; }
    return { ...d, p, ph: rng(d.seed).range(0, 6), off: 0, speed: 0.75 * p.P.gait.speed + 0.35, t: rng(d.seed + 1).range(0, 9) };
  });
  const walkers = P.filter(n => n.kind === 'walk');
  function update(dt) {
    for (const n of P) {
      const q = n.p; n.t += dt; q.blink(dt);
      if (n.kind === 'sit') { q.set('head', 0.15 + Math.sin(n.t * 0.3) * 0.05, Math.sin(n.t * 0.17) * 0.4); continue; }
      if (n.kind === 'sell') { q.walk(0, 0); q.set('upperarmR', 0.6 + Math.sin(n.t * 1.3) * 0.2, 0, -0.1); q.set('forearmR', 0.9); q.set('head', 0.3, Math.sin(n.t * 0.4) * 0.3); continue; }
      if (n.kind === 'shop') { q.walk(0, 0); q.set('head', 0.45, Math.sin(n.t * 0.25) * 0.25); q.set('upperarmL', 0.4, 0, 0.1); q.set('forearmL', 1.1); continue; }
      // walkers: along x, sidestep stalls / trees / benches / oncoming people, wrap round past the street's ends
      const pos = q.g.position;
      let want = 0;
      for (const b of blocks) if (Math.sign(b.z) === n.side && (b.x - pos.x) * n.dir > 0 && Math.abs(b.x - pos.x) < b.r + 1.2 && Math.abs(b.z - pos.z) < b.r + 0.35) want += (pos.z - b.z >= 0 ? 1 : -1) * 0.9;
      for (const o of walkers) if (o !== n && o.side === n.side && o.dir !== n.dir && (o.p.g.position.x - pos.x) * n.dir > 0 && Math.abs(o.p.g.position.x - pos.x) < 2 && Math.abs(o.p.g.position.z - pos.z) < 0.6) want += n.dir * n.side * 0.5;
      n.off += (want - n.off) * Math.min(1, dt * 2);
      pos.x += n.dir * n.speed * dt;
      const zc = n.side * (n.z0 + (n.z1 - n.z0) * n.lane) + n.off;
      pos.z = n.side * THREE.MathUtils.clamp(zc * n.side, n.z0, n.z1);
      if (pos.x > st.L / 2 + 3) pos.x = -st.L / 2 - 3; else if (pos.x < -st.L / 2 - 3) pos.x = st.L / 2 + 3;
      n.ph += dt * (2.4 + n.speed * 1.6);
      q.walk(n.ph, Math.min(1, n.speed / 1.1));
      if (q.P.carry === 'phone') { q.set('upperarmR', 0.55, 0, -0.1); q.set('forearmR', 1.75); q.set('handR', -0.3); q.more('head', 0.35); }
      q.g.rotation.y = n.dir > 0 ? Math.PI / 2 : -Math.PI / 2;
    }
  }
  update(0);
  return { group: g, people: P, update };
}
