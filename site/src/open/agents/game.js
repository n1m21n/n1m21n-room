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
import { insideAt } from './visits.js';
import { whereAt } from '../../social/day.js';
import { isHere } from '../../social/town.js';
import { founderOf, KINDS, SELL, SELLS } from './found.js';

export function gameOnPlan(T, plan, world) {
  const F = HOUSEHOLDS[world >>> 0]; if (!F || !plan) return false;
  const H = new Map();
  for (const [id, i] of Object.entries(F.lots)) { const L = plan.lots[i]; if (L) H.set(+id, { id: +id, lot: L }); }
  const wards = plan.wards.map((w, i) => ({ ward: w.n, disease: F.wards[i]?.[0] ?? 0, pop: F.wards[i]?.[1] ?? 0 }));
  onPlan(T, { H, services: { wards } }, plan);
  return true;
}
// simMin counts minutes from day 0 of the year (occupancy_mount's clock: day % 365)
export const agentsIn = T => (f, t) => (isPlan(T) && f.src ? insideAt(T, f.src, Math.floor(t / 1440), (t % 1440) / 60).length : 0);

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
