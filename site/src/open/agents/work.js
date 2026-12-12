import { dm } from '../../pow.js';
// Work r1 (owner 2026-12-10): every building on the plan offers its posts (occupancy.js STAFF), and the town's own
// people hold them: a post goes to the people whose trade it is (trades.js POSTS: the life trade and its NCO 2015
// code), with no shop of their own and no other post, nearest the building first. The council office's clerks were the
// first of these (council.js clerksOf); this is the same law for the clinic, the post office, the school, the station.
// A post no one in town holds the trade for stays vacant and is counted (the town can see what it lacks); a trade no
// building employs (labourer, vendor, driver) works in homes, on the street or out of town (trades.js STREET_TRADES).
import { STAFF } from '../../world/occupancy.js';
import { POSTS, tradeOfPost } from '../../social/trades.js';
import { isHere } from '../../social/town.js';
import { isPlan, homeOf } from './reach.js';
import { clerksOf, wardRates } from './council.js';
import { SELLS } from './found.js';
import { hashSeed } from '../../sim/rng.js';
const h01 = (...k) => (hashSeed(...k) >>> 0) / 4294967296;

const sizeOf = k => (Array.isArray(k) ? Math.round((k[0] + k[1]) / 2) : k);
// the buildings with posts: the plan's facilities of a type STAFF knows. The grocer's keeper is the town's own
// (found.js) and the council office's clerks are its own law (council.js clerksOf, all named): both left to them.
const SKIP = new Set(['grocer', 'municipal council']);
// The households file is a sample: each sampled person stands for `scale` of the town (the plan's census over the
// sample). So of a trade's posts in town, the sample holds its share: each post is named with the chance the sample's
// people of that trade have of holding it (m / posts, at most 1), nearest home first; the rest are the town's unsampled
// people of the same trade. A post is vacant only where the whole town (sample x scale) has fewer of the trade than
// the town's posts want: the town's real shortage, not the sample's size.
export function postsOf(T, scale = 0) {
  const W = isPlan(T) ? T._plan : null; if (!W) return { map: new Map(), vacant: [], posts: 0, named: 0 };
  if (W.posts?.year === T.year && W.posts.n === T.people.length) return W.posts;
  const taken = clerksOf(T), by = new Map(), slots = new Map(), map = new Map(), vacant = [];
  for (const p of T.people) { if (!isHere(p) || !p.occ || p.biz != null || taken.has(p.id) || SELLS.has(p.occ)) continue; /* sellers keep their stall (day.js) */ const h = homeOf(T, p); if (!h) continue;
    let a = by.get(p.occ); if (!a) by.set(p.occ, (a = [])); a.push([p.id, h.x, h.z]); }
  let posts = 0;
  for (const f of W.plan.facilities || []) { if (!STAFF[f.name] || SKIP.has(f.name)) continue;
    for (const [role, k] of STAFF[f.name]) { const n = sizeOf(k), occ = tradeOfPost(role); posts += n;
      for (let i = 0; i < n; i++) { let a = slots.get(occ); if (!a) slots.set(occ, (a = [])); a.push({ f, role, i }); } } }
  const sc = scale > 0 ? scale : popScale(T);
  for (const [occ, list] of slots) {
    const pool = occ ? by.get(occ) || [] : [], have = pool.length * sc, short = Math.max(0, list.length - Math.round(have));
    // the short posts are the last ones listed (the town fills its first buildings first): vacant, by building and role
    for (const q of list.slice(list.length - short)) { const v = vacant.find(v => v.fac === q.f.name && v.role === q.role && v.at.x === q.f.x && v.at.z === q.f.z);
      if (v) v.open++; else vacant.push({ fac: q.f.name, role: q.role, trade: occ, open: 1, at: { x: q.f.x, z: q.f.z } }); }
    const share = list.length ? Math.min(1, pool.length / list.length) : 0;
    for (const q of list.slice(0, list.length - short)) {
      if (h01(T.seed, 'post', q.f.x, q.f.z, q.role, q.i) >= share) continue;   // held by one of the town the sample does not hold
      let best = -1, bd = Infinity; for (let j = 0; j < pool.length; j++) { const [id, x, z] = pool[j]; if (map.has(id)) continue; const d = dm.hypot(x - q.f.x, z - q.f.z); if (d < bd) { bd = d; best = j; } }
      if (best >= 0) map.set(pool[best][0], { at: { x: q.f.x, z: q.f.z }, fac: q.f.name, role: q.role });
    }
  }
  W.posts = { year: T.year, n: T.people.length, map, vacant, posts, named: map.size, scale: sc }; return W.posts;
}
// the plan's census over the sample's people (as council.js counterYear reads it)
export function popScale(T) {
  let pop = 0; for (const r of wardRates(T).values()) pop += r.pop;
  const alive = T.people.filter(isHere).length; return alive && pop ? pop / alive : 1;
}
export const postOf = (T, p) => postsOf(T).map.get(p.id) ?? null;
// the lookup reach.js workplaceOf reads (handed over on the town, as reach.js cannot import this file: a cycle)
export const postLookup = T => p => { const q = postOf(T, p) ?? clerksOf(T).get(p.id); return q ? { at: q.at } : null; };
// the people at their post in one building now (occupancy staffOf), by the day each of them is living
export function atPost(T, f, whereAt, day, hour) {
  const out = []; for (const [id, q] of postsOf(T).map) { if (q.fac !== (f.type || f.name) || dm.hypot(q.at.x - f.x, q.at.z - f.z) > 30) continue;
    const p = T.people[id], s = p && whereAt(T, p, day, hour); if (s && s.where === 'work') out.push({ id, role: q.role }); }
  return out;
}

// the jobs board: what the town's buildings employ, and the posts no one in town can fill
export function jobsBoard(T) {
  const P = postsOf(T);
  if (!P.posts) return 'No work is posted.';
  const open = P.vacant.slice().sort((a, b) => b.open - a.open).slice(0, 3).map(v => `${v.open} ${v.role} at the ${v.fac}`);
  const held = P.posts - P.vacant.reduce((n, v) => n + v.open, 0);
  return `Jobs in town: ${held} of ${P.posts} posts filled. ${open.length ? 'Wanted: ' + open.join(', ') + '.' : 'Nothing going today.'}`;
}
