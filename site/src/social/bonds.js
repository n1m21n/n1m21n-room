// Bonds r1 (research/open-world/systems/bonds.md): attraction, courting and a bond that moves, read from what the
// town already holds. Nothing here says how many court or marry: who meets whom is the town's own (the same building,
// the same shop), who is drawn to whom is the two people's own (who they are drawn to, how near in age they would
// choose, how alike they are), and how a bond goes is the life the two share (a home together, the money short).
//   drawTo(T, p, q)       0..1 how much p is drawn to q (not symmetric: each brings their own openness)
//   courtYear(T)          singles meet through the people round them; two drawn to each other court; a courting
//                         bond moves with the year (seen often or not); a fall past what either will bear, they part
//                         (their C: the careless part at a small fall, the careful hold on)
//   bondYear(T)           a couple's bond moves toward what their year gives: their fit, the days together, the strain
//   seenOf(T, p, q)       0..1 how much of the year the two are near: one home 1; one house, one shop or one place of
//                         work (a post at a public building: open/agents/work.js) a share
// The step: a bond moves BOND.halfLife of the way to what the year gives (a year to go half the way, as a mood settles
// over its own half-life: sim/utility.js); what a person keeps is their own (their C: careful people keep a bond longer).
import { rng, childSeed } from '../world/seed.js';
import { isHere, ageOf, householdOf } from './town.js';
import { marriageBlocked } from './kin.js';
import { roomsOf, ROOMS } from '../world/fabric.js';

export const BOND = { halfLife: 0.5 };
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const wants = (p, q) => p.orient === 'same' ? q.sex === p.sex : q.sex !== p.sex;
const alike = (p, q) => 1 - (Math.abs(p.traits.A - q.traits.A) + Math.abs(p.traits.C - q.traits.C) + Math.abs(p.traits.E - q.traits.E) + Math.abs(p.traits.O - q.traits.O)) / 4;

// how near in age p would choose: their own spread is their openness (O) over the years they have lived
export function drawTo(T, p, q) {
  if (!wants(p, q) || !wants(q, p) || p.orient !== q.orient) return 0;
  const a = ageOf(T, p), b = ageOf(T, q), spread = 1 + p.traits.O * a / 4;
  const age = clamp(1 - Math.abs(a - b) / spread);
  return +(age * (alike(p, q) * (1 - p.traits.O) + p.traits.O) * (0.5 + p.traits.E / 2)).toFixed(3);   // the open are drawn by difference too; the outgoing act on it
}

// the places two people share a year: one home, one house, one shop, one public building they work in
function placesOf(T) {
  const lot = new Map(), shop = new Map();
  for (const h of T.hh.values()) { const home = T.map.byKey.get(h.home); if (!home) continue; const k = `${home.chunk}:${home.lot}`; for (const id of h.members) lot.set(id, k); }
  for (const b of T.biz) if (b.open) for (const id of [b.owner, ...b.staff]) shop.set(id, b);
  const post = new Map();
  if (T._postOf) for (const p of T.people) { if (!isHere(p)) continue; const w = T._postOf(p); if (w) post.set(p.id, `${w.at.x},${w.at.z}`); }
  return { lot, shop, post };
}
export function seenOf(T, p, q, P = placesOf(T)) {
  if (p.hh != null && p.hh === q.hh) return 1;
  let s = 0;
  if (P.lot.get(p.id) && P.lot.get(p.id) === P.lot.get(q.id)) s = Math.max(s, (p.traits.soc + q.traits.soc) / 2);   // neighbours meet as often as they go out to meet
  if (P.shop.get(p.id) && P.shop.get(p.id) === P.shop.get(q.id)) s = Math.max(s, 1 - 1 / (1 + P.shop.get(p.id).staff.length));   // a small shop: every day side by side
  if (P.post.get(p.id) && P.post.get(p.id) === P.post.get(q.id)) s = Math.max(s, (p.traits.soc + q.traits.soc) / 2);   // colleagues: as often as they stop to talk
  return s;
}

// how two people on the street stand to each other as a bond: wed, or courting (a bond the town holds, not yet a household).
// The street keeps them closer than strangers (world/bodyspace.js tieBetween: they walk shoulder to shoulder)
export const pairBond = (T, p, q) => !p || !q ? null : p.spouse === q.id || q.spouse === p.id ? 'spouse' : p.court === q.id || q.court === p.id ? 'courting' : null;

const move = (b, to) => +(b + BOND.halfLife * (to - b)).toFixed(3);

export function courtYear(T) {
  const r = rng(childSeed(T.seed, 'court' + T.year)), P = placesOf(T), here = T.people.filter(isHere);
  const byLot = new Map(), byShop = new Map(), byPost = new Map(), into = (m, k, p) => { if (k) (m.get(k) || m.set(k, []).get(k)).push(p); };
  for (const p of here) { into(byLot, P.lot.get(p.id), p); into(byShop, P.shop.get(p.id), p); into(byPost, P.post.get(p.id), p); }
  const free = p => isHere(p) && p.spouse == null && ageOf(T, p) >= 16;
  T.row.courting = 0; T.row.parted = 0;
  // the courting go on, or part
  for (const p of here) {
    if (p.court == null || p.court < p.id && T.people[p.court].court === p.id) continue;
    const q = T.people[p.court];
    if (!q || !free(p) || !free(q) || q.court !== p.id) { p.court = null; p.bond = null; continue; }
    const seen = seenOf(T, p, q, P), b = move(p.bond, Math.min(drawTo(T, p, q), drawTo(T, q, p)) * (0.5 + seen / 2));
    if (b < p.bond * (1 - p.traits.C) || b < q.bond * (1 - q.traits.C)) { p.court = q.court = null; p.bond = q.bond = null; p.exes.push(q.id); q.exes.push(p.id); T.row.parted++; continue; }   // less than either will keep
    p.bond = q.bond = b; T.row.courting++;
  }
  // the unattached meet the people round them, and court whoever they are most drawn to, if drawn back
  for (const p of r.shuffle(here.filter(p => free(p) && p.court == null))) {
    if (p.court != null) continue;
    const round = new Set([...(byLot.get(P.lot.get(p.id)) || []), ...(byShop.get(P.shop.get(p.id)) || []), ...(byPost.get(P.post.get(p.id)) || [])]);
    let best = null, bs = 0;
    for (const q of round) {
      if (q === p || !free(q) || q.court != null || p.exes.includes(q.id) || marriageBlocked(T.people, p.id, q.id)) continue;
      const s = Math.min(drawTo(T, p, q), drawTo(T, q, p)) * seenOf(T, p, q, P);
      if (s > bs) { bs = s; best = q; }
    }
    if (best && r.chance(bs)) { p.court = best.id; best.court = p.id; p.bond = best.bond = +bs.toFixed(3); T.row.courting++; }
  }
}

export function bondYear(T) {
  for (const p of T.people) {
    if (!isHere(p) || p.spouse == null || p.spouse < p.id) continue;
    const q = T.people[p.spouse]; if (!q || !isHere(q)) continue;
    const h = householdOf(T, p), together = p.hh === q.hh ? 1 : 0.3;
    // 35 bonds <- buildings: a couple packed into a flat (more than ROOMS.over to a room, world/fabric.js) strain on each other
    // as much as a debt does: the worse of the two
    const rooms = h && roomsOf(T, h), live = rooms ? [...h.members].filter(i => isHere(T.people[i])).length / rooms : 0;
    const pay = Math.max(1, (p.inc || 0) + (q.inc || 0)), strain = Math.max(h && h.money < 0 ? clamp(-h.money / pay) : 0, clamp(live / ROOMS.over - 1));
    const fit = (drawTo(T, p, q) + drawTo(T, q, p)) / 2 || p.compat || 0.5;
    const b = clamp(move(p.bond ?? p.compat ?? 0.6, fit * together * (1 - strain) + 0.5 * (p.kids.length > 0)  * (1 - fit) * together));   // children hold a home together a while
    p.bond = q.bond = +b.toFixed(3);
  }
}
