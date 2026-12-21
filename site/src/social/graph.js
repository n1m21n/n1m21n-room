// The town tree: who is tied to whom, which clusters that makes, and each person's social score.
// Today's ties are structural (family, household, building, shop): plan 07's encounters add and decay ties on top.
//   ties(T)            Map id -> Map(otherId -> weight), symmetric
//   clusters(T, G)     label propagation (weighted, seeded order) -> Map id -> cluster id
//   scores(T, G)       0..100: 0.6 strength + 0.25 PageRank + 0.15 two-step reach, each as a town percentile (07 s.8)
import { rng, childSeed } from '../world/seed.js';
import { blood } from './kin.js';
import { isHere } from './town.js';

export const TIE = { household: 1.0, spouse: 1.0, parent: 0.8, sibling: 0.6, grand: 0.45, aunt: 0.3, cousin: 0.25, inlaw: 0.35, neighbour: 0.15, cowork: 0.4, courting: 0.7 };

export function ties(T) {
  const here = T.people.filter(isHere), G = new Map(here.map(p => [p.id, new Map()]));
  const add = (a, b, w) => { if (a === b || !G.has(a) || !G.has(b)) return; const m = G.get(a), n = G.get(b); const v = Math.max(m.get(b) || 0, w); m.set(b, v); n.set(a, v); };
  for (const h of T.hh.values()) { const ms = [...h.members]; for (const a of ms) for (const b of ms) if (a < b) add(a, b, TIE.household); }
  // kin by blood distance, in-laws through spouses
  const ids = here.map(p => p.id);
  for (let i = 0; i < ids.length; i++) for (let j = i + 1; j < ids.length; j++) {
    const a = ids[i], b = ids[j], r = blood(T.people, a, b, 3);
    if (!r) continue;
    const [x, y] = r, w = x + y === 1 ? TIE.parent : x === 1 && y === 1 ? TIE.sibling : x + y === 2 ? TIE.grand : x + y === 3 ? TIE.aunt : x === 2 && y === 2 ? TIE.cousin : 0.12;
    add(a, b, w);
  }
  for (const p of here) {
    if (p.court != null && T.people[p.court]?.court === p.id) add(p.id, p.court, p.bond ?? TIE.cowork);   // Bonds r1: courting, as strong as the bond
    if (p.spouse != null) { add(p.id, p.spouse, TIE.spouse); for (const [k, w] of [...G.get(p.spouse) || []]) if (w >= TIE.sibling && k !== p.id) add(p.id, k, TIE.inlaw); }
  }
  // neighbours: same building; coworkers: same shop, or posts in one public building
  const byLot = new Map();
  for (const h of T.hh.values()) { const home = T.map.byKey.get(h.home); if (!home) continue; const k = `${home.chunk}:${home.lot}`; if (!byLot.has(k)) byLot.set(k, []); byLot.get(k).push(...h.members); }
  for (const ms of byLot.values()) for (const a of ms) for (const b of ms) if (a < b) add(a, b, TIE.neighbour);
  for (const b of T.biz) if (b.open) { const ms = [b.owner, ...b.staff]; for (const a of ms) for (const c of ms) if (a < c) add(a, c, TIE.cowork); }
  if (T._postOf) {
    const at = new Map();
    for (const p of here) { const w = T._postOf(p); if (!w) continue; const k = `${w.at.x},${w.at.z}`; (at.get(k) || at.set(k, []).get(k)).push(p.id); }
    for (const ms of at.values()) for (const a of ms) for (const c of ms) if (a < c) add(a, c, TIE.cowork);
  }
  return G;
}

export function clusters(T, G, iters = 20) {
  const r = rng(childSeed(T.seed, 'lp' + T.year)), label = new Map([...G.keys()].map(k => [k, k]));
  const order = [...G.keys()];
  for (let it = 0; it < iters; it++) {
    let changed = 0;
    for (const v of r.shuffle(order)) {
      const tally = new Map();
      for (const [u, w] of G.get(v)) tally.set(label.get(u), (tally.get(label.get(u)) || 0) + w);
      let best = label.get(v), bw = tally.get(best) || 0;
      for (const [l, w] of tally) if (w > bw + 1e-9 || (Math.abs(w - bw) < 1e-9 && l < best)) { best = l; bw = w; }
      if (best !== label.get(v)) { label.set(v, best); changed++; }
    }
    if (!changed) break;
  }
  return label;
}

const pct = m => { const s = [...m.entries()].sort((a, b) => a[1] - b[1]); const out = new Map(); s.forEach(([k], i) => out.set(k, s.length > 1 ? i / (s.length - 1) : 0.5)); return out; };
export function scores(T, G) {
  const strength = new Map([...G].map(([k, m]) => [k, [...m.values()].reduce((s, w) => s + w, 0)]));
  // PageRank, weighted, 30 iterations
  const N = G.size, d = 0.85; let pr = new Map([...G.keys()].map(k => [k, 1 / N]));
  for (let it = 0; it < 30; it++) {
    const nx = new Map([...G.keys()].map(k => [k, (1 - d) / N]));
    for (const [v, m] of G) { const s = strength.get(v); if (!s) continue; for (const [u, w] of m) nx.set(u, nx.get(u) + d * pr.get(v) * w / s); }
    pr = nx;
  }
  const reach = new Map([...G].map(([k, m]) => { const s = new Set(m.keys()); for (const u of m.keys()) for (const x of G.get(u).keys()) s.add(x); s.delete(k); return [k, s.size]; }));
  const S = pct(strength), P = pct(pr), Rr = pct(reach);
  return new Map([...G.keys()].map(k => [k, Math.round(100 * (0.6 * S.get(k) + 0.25 * P.get(k) + 0.15 * Rr.get(k)))]));
}
