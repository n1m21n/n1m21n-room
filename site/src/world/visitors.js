// Townspeople out in nature: the households crowdAt puts at the beach, on the jungle walk or in the country, placed
// on the nature chunks nearest town, each household together. Pure placement (placeOf, planVisitors) + a builder.
//   beach: the family takes a towel / umbrella spot, the kids play near the water, someone stands at the shoreline
//   jungle: the household walks the path in a file, slowly, stopping to look
//   country: a walk along the track, the elders on the bench if there is one
import * as THREE from 'three';
import { rng, childSeed, hash32 } from './seed.js';
import { genPerson, makePerson } from '../crowd.js';

// the nature chunks a town outing lands on: six along each edge nearest the core
export const SPOTS = { beach: k => [-3 + k, 3], jungle: k => [-4, -3 + k], country: k => [-3 + k, -4] };
export function placeOf(where, hh, day) { return SPOTS[where](hash32(`spot/${hh}/${day}/${where}`) % 6); }

// the households on one chunk: crowd[where] grouped by household, kept if their spot is this chunk
export function visitorsOn(T, crowd, where, i, j, day, cap = 18) {
  const by = new Map();
  for (const q of crowd[where] || []) { const p = T.people[q.id]; if (p.hh == null) continue; (by.get(p.hh) ?? by.set(p.hh, []).get(p.hh)).push(p); }
  const out = []; let n = 0;
  for (const [hh, ms] of [...by].sort((a, b) => a[0] - b[0])) {
    const [si, sj] = placeOf(where, hh, day); if (si !== i || sj !== j) continue;
    if (n + ms.length > cap) break; out.push({ hh, members: ms }); n += ms.length;
  }
  return out;
}

// pure layout: where each visitor stands / sits / walks (chunk-local), from the chunk's own items
export function planVisitors(p, items, groups, ageOf, look) {
  const r = rng(childSeed(p.seed, 'visitors')), out = [], W = 74, D = 52;
  const spots = items.filter(it => it.id === 'umbrella' || it.id === 'towel').map(it => ({ ...it })), used = new Set();
  const shore = -D / 2 + 28;                                              // a little up the sand from the waterline
  const bench = items.find(it => it.id === 'bench');
  groups.forEach((g, gi) => {
    const gr = rng(childSeed(p.seed, 'hh' + g.hh)), ms = g.members;
    if (p.zone === 'beach') {
      let s = spots.find((_, k) => !used.has(k) && gr.chance(0.7)); const k = spots.indexOf(s);
      if (!s) s = { x: gr.range(-W / 2 + 4, W / 2 - 4), z: -D / 2 + gr.range(20, 26) }; else used.add(k);
      ms.forEach((m, mi) => {
        const a = ageOf(m), L = look(m);
        if (a < 13) out.push({ ...L, kind: 'play', x: s.x + gr.range(-5, 5), z: shore + gr.range(-1.5, 2), ph: gr.range(0, 6), r0: gr.range(1.5, 3.5) });
        else if (mi % 3 === 2 && a < 60) out.push({ ...L, kind: 'stand', x: s.x + gr.range(-3, 3), z: shore - 1 + gr.range(-1, 1), ry: gr.range(-0.5, 0.5) });   // looking out to sea (+z)
        else out.push({ ...L, kind: 'sit', ground: true, x: s.x + (mi - ms.length / 2) * 0.75 + 0.3, z: Math.min(-2, s.z) + gr.range(-0.2, 0.3), ry: gr.range(-0.3, 0.3) });   // on the towel, facing the sea
      });
    } else {                                                              // jungle or country: walk the path, in a file
      const dir = gr.chance(0.5) ? 1 : -1, x0 = gr.range(-W / 2, W / 2), lane = gr.range(-0.9, 0.9), speed = gr.range(0.55, 0.85);
      ms.forEach((m, mi) => {
        const a = ageOf(m), L = look(m);
        if (p.zone === 'country' && bench && a >= 60 && !used.has('bench')) { used.add('bench'); out.push({ ...L, kind: 'sit', x: bench.x, z: bench.z, ry: bench.ry || 0 }); return; }
        out.push({ ...L, kind: 'walk', x: x0 - dir * mi * 1.4, z: lane + (mi % 2 ? 0.55 : 0), dir, speed });
      });
    }
  });
  return out;
}

// builds them; height(x, z) gives the ground at a chunk-local point
export function spawnVisitors(p, items, groups, base, { ageOf, look, height }) {
  const g = new THREE.Group(), P = [];
  for (const d of planVisitors(p, items, groups, ageOf, look)) {
    const q = makePerson(base, genPerson(d.seed, { style: 'everyday', carry: 'none', fem: d.fem, age: d.age }));
    q.g.position.set(d.x, height(d.x, d.z), d.z); q.g.userData.reach = 4; g.userData.holds = true; g.add(q.g);
    if (d.kind === 'sit' && d.ground) { q.sit(0.13); q.set('shinL', -0.3, 0, 0); q.set('shinR', -0.12, 0, 0); q.g.rotation.y = d.ry; }   // on the sand, legs out
    else if (d.kind === 'sit') { q.sit(0.45); q.g.rotation.y = d.ry; }
    else if (d.kind === 'stand') { q.walk(0, 0); q.g.rotation.y = d.ry; }
    P.push({ ...d, q, t: rng(d.seed).range(0, 9), ph: d.ph ?? 0 });
  }
  const W = 74;
  function update(dt) {
    for (const n of P) {
      const q = n.q, pos = q.g.position; n.t += dt; q.blink(dt);
      if (n.kind === 'sit') { q.set('head', 0.1 + Math.sin(n.t * 0.3) * 0.05, Math.sin(n.t * 0.2) * 0.5); continue; }
      if (n.kind === 'stand') { q.walk(0, 0); q.set('head', -0.05, Math.sin(n.t * 0.15) * 0.3); continue; }
      if (n.kind === 'play') {                                           // kids run little loops at the water's edge
        const w = 0.9, a = n.t * w / n.r0 + n.ph, x = n.x + Math.cos(a) * n.r0, z = n.z + Math.sin(a) * n.r0 * 0.4;
        q.g.rotation.y = Math.atan2(x - pos.x, z - pos.z); pos.set(x, height(x, z), z);
        q.walk(n.t * 7, 1); continue;
      }
      pos.x += n.dir * n.speed * dt;
      if (pos.x > W / 2 + 2) pos.x -= W + 4; else if (pos.x < -W / 2 - 2) pos.x += W + 4;
      pos.y = height(pos.x, pos.z); q.walk(n.t * q.cadence(n.speed), Math.min(1, n.speed / 1.1));
      q.g.rotation.y = n.dir > 0 ? Math.PI / 2 : -Math.PI / 2;
    }
  }
  update(0);
  return { group: g, people: P, update };
}

// the hands at a works yard's gate (towngen.js userData.yardFolk, chunk-local): they stand watching the street, or turn on the spot at a task
export function spawnYardFolk(list, base) {
  const g = new THREE.Group(), P = [];
  for (const d of list) {
    const q = makePerson(base, genPerson(d.seed, { style: 'everyday', carry: 'none', fem: d.fem, age: d.age }));
    q.g.position.set(d.x, 0, d.z); q.g.rotation.y = d.ry; q.g.userData.reach = 4; g.userData.holds = true; g.add(q.g); q.walk(0, 0);
    P.push({ ...d, q, t: rng(d.seed).range(0, 9) });
  }
  function update(dt) {
    for (const n of P) { n.t += dt; n.q.blink(dt); n.q.set('head', -0.05 + (n.kind === 'work' ? 0.35 : 0), Math.sin(n.t * 0.2) * 0.4); if (n.kind === 'work') n.q.g.rotation.y = n.ry + Math.sin(n.t * 0.4) * 0.5; }
  }
  update(0);
  return { group: g, people: P, update };
}
