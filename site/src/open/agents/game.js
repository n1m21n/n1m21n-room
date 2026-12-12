import { dm } from '../../pow.js';
// START_HERE step 6: the game's people live on the plan. The game's town (social/town.js makeTown) is the census town
// (the same seed, the same people), but the sixty years of the economy that chose each household's lot take seconds,
// so they run in node (tests/lab/tools/found.mjs) and the game reads what they chose (world/households.js).
//   gameOnPlan(T, plan, world)   -> true when the town is put on the plan (onPlan), false if the seed has no file
//   agentsIn(T, clock)           -> (f, simMin) => how many agents are inside f now (world/occupancy.js agentsIn)
//   keeperOf(T, lot, day, hour)  -> { id } an agent selling there now, { founder } the one who opened it, or null (shut)
import { HOUSEHOLDS } from '../../world/households.js';
import { onPlan, isPlan } from './reach.js';
import { keptBy, shutOn } from './together.js';
export { keptBy };
import { insideAt, crowdAt } from './visits.js';
import { counterAt, clerksOf } from './council.js';
import { atPost, postLookup } from './work.js';
import { goersAt } from './fun.js';
import { VENUES } from './venues.js';
const ROOFED = new Set(Object.keys(VENUES).filter(k => VENUES[k].roof));
import { whereAt } from '../../social/day.js';
import { isHere } from '../../social/town.js';
import { founderOf, KINDS, SELL, SELLS } from './found.js';

export function gameOnPlan(T, plan, world) {
  const F = HOUSEHOLDS[world >>> 0]; if (!F || !plan) return false;
  const H = new Map();
  for (const [id, i] of Object.entries(F.lots)) { const L = plan.lots[i]; if (L) H.set(+id, { id: +id, lot: L }); }
  const wards = plan.wards.map((w, i) => ({ ward: w.n, disease: F.wards[i]?.[0] ?? 0, pop: F.wards[i]?.[1] ?? 0 }));
  onPlan(T, { H, services: { wards } }, plan);
  T._postOf = postLookup(T);                                         // Work r1: reach.js workplaceOf reads each one's post
  return true;
}
// step 15: the households living on a lot ('lot:x,z', towngen.js lotSiteId), from the plan the town is on
export function householdsAt(T, lotKey) {
  const W = T._plan; if (!W) return [];
  if (W.byLot?.sig !== W.E.H.size) { const m = new Map(); for (const [id, H] of W.E.H) if (H.lot) { const k = `lot:${Math.round(H.lot.x)},${Math.round(H.lot.z)}`; (m.get(k) || m.set(k, []).get(k)).push(id); } W.byLot = { sig: W.E.H.size, m }; }
  return W.byLot.m.get(lotKey) || [];
}
// simMin counts minutes from day 0 of the year (occupancy_mount's clock: day % 365)
export const agentsIn = T => (f, t) => {
  if (isPlan(T) && f.type === 'municipal council') return counterAt(T, Math.floor(t / 1440), (t % 1440) / 60);   // 35 physical: the homes that come to pay
  if (!isPlan(T) || !f.src) return 0;
  const day = Math.floor(t / 1440), hour = (t % 1440) / 60;
  if (f.type === 'grocer') { const c = crowdAt(T, f.src, day, hour); return c.sample.length + c.more; }   // 35 Markets r1: its statistical homes shop too
  if (ROOFED.has(f.type)) { const g = goersAt(T, f.src, day, hour, whereAt); return g.sample.length + g.more; }   // Entertainment r1: the town's goers (fun.js)
  const came = insideAt(T, f.src, day, hour).length;
  if (f.type !== 'home') return came;
  // step 16: a home holds the household members whose own day has them in and awake now (any act at home but sleep:
  // getting ready, the paper, resting after a knock; 35 A), and the ties calling on them
  let n = 0; for (const id of householdsAt(T, `lot:${Math.round(f.src.x)},${Math.round(f.src.z)}`)) for (const pid of T.hh.get(id)?.members || []) {
    const p = T.people[pid]; if (!isHere(p)) continue; const s = whereAt(T, p, day, hour); if (s && s.where === 'home' && s.act !== 'sleep' && s.chunk && Math.round(s.chunk.x) === Math.round(f.src.x)) n++; }
  return n + came;
};
// 35 physical (politics): the council office's staff inside are its clerks (council.js clerksOf) whose day has them at
// work there now, each by name (occupancy staffOf: makeLive walks them in at the door and out again)
export const staffAt = T => (f, t) => {
  if (isPlan(T) && f.type === 'grocer') return [];                    // 35 Markets r1: main.js stands the keeper of the town's own day at the counter
  if (!isPlan(T)) return null;
  if (f.type !== 'municipal council') {                                // Work r1: a building's named staff are the town's people posted there (work.js)
    const day = Math.floor(t / 1440), hour = (t % 1440) / 60, named = atPost(T, f, whereAt, day, hour);
    return named.length ? { mix: named } : null;                         // the posts the sample does not hold stay the roster's
  }
  const day = Math.floor(t / 1440), hour = (t % 1440) / 60, out = [];
  for (const [id, c] of clerksOf(T)) { if (dm.hypot(c.at.x - f.x, c.at.z - f.z) > 30) continue; const p = T.people[id]; const s = p && whereAt(T, p, day, hour); if (s && s.where === 'work') out.push({ id, role: c.role }); }
  return out;
};
// step 16: the lived home lots as places for occupancy (world/occupancy.js facilitiesOf leaves homes out)
export function homePlaces(T) {
  const W = T._plan; if (!W) return [];
  const seen = new Map(); for (const H of W.E.H.values()) if (H.lot) seen.set(`${Math.round(H.lot.x)},${Math.round(H.lot.z)}`, H.lot);
  return [...seen.values()].map(L => ({ id: `home@${Math.round(L.x)},${Math.round(L.z)}`, type: 'home', group: 'home', x: L.x, z: L.z, ward: L.ward, src: L }));
}

const AT_WORK = new Set(['selling', 'keeping shop']);
export function keeperOf(T, lot, day, hour) {
  if (isPlan(T)) for (const p of T.people) { if (!isHere(p)) continue; const s = whereAt(T, p, day, hour); if (s && AT_WORK.has(s.act) && s.chunk?.lot === lot) return { id: p.id }; }
  if (shutOn(T, lot, day)) return null;                               // its keepers are of the town and all rest today: shut
  return lot?.by ? { founder: runnerOf(T, lot) } : null;
}
// the one who opened it keeps it while they are of working age: no older than the oldest of the town still at work.
// Past that it has passed on, to someone drawn the same way from the town of now (found.js founderOf)
function runnerOf(T, lot) {
  let oldest = 0; for (const p of T.people) if (isHere(p) && p.occ && p.occ !== 'retired') oldest = Math.max(oldest, T.year - p.born);
  if (T.year - lot.by.born <= oldest) return lot.by;
  const trades = lot.use === SELL.use ? SELLS : new Set(KINDS.find(k => k.use === lot.use)?.staff || []);
  const q = founderOf(T, T.year, +lot.by.key.split('@')[0], trades);
  return q ? { ...q, key: `${lot.by.key}>${q.key}` } : lot.by;
}
