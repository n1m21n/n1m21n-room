// 34 W8 · media: the town's morning paper and its radio. What they cost and what they give a home (together.js weighs
// them day by day), and what the paper prints: the notices the town's sellers put in when they open or shut
// (found.js notice), the kept places the ward's rate leaves shut today (upkeep.js keptOn) and how much of last year's
// rate came in (council.js). A plan loaded already founded (world/founded.js) prints from the year on each founded lot. The post office pins up the day's paper (main.js paperBoards).
//   notice(plan, q)          a seller's notice of opening or shutting, printed the year it happens
//   edition(T, day)          -> [['en', text]] the day's front page
import { KEEP, keptOn } from './upkeep.js';
import { YEAR } from '../../world/events.js';
import { fundedShare } from './council.js';

// step 16: the morning paper, brought to the door from the post office before the day starts. It prints which shops
// open today, so a reader whose shop is shut does not walk there. Nobody is told to take it: a person keeps a running
// worth of it (the walks to a shut shop it would have saved) and takes it while that beats the price
export const PAPER = { price: 3, round: 5.5 };
// step 16: a radio set in the home, tuned to the town's one programme. On an evening in, it is a little company (a voice
// in the room, far less than a person). A household keeps a running worth of the evenings in it would have eased and
// buys a set once that worth over the set's life beats its price; the set lasts its years, then they choose again
export const RADIO = { price: 400, years: 8, company: 0.1 };

export function notice(plan, q) { (plan.notices ||= []).push({ year: q.year, use: q.use || plan.lots[q.lot]?.use, ward: q.ward ?? plan.lots[q.lot]?.ward, close: !!q.close }); }

export function edition(T, day) {
  const W = T._plan; if (!W) return [];
  const plan = W.plan, all = plan.notices?.length ? plan.notices : plan.lots.filter(L => L.founded && L.since).map(L => ({ year: L.since, use: L.use, ward: L.ward })).sort((p, q) => p.year - q.year);
  const ns = all.filter(n => n.year <= T.year), last = ns[ns.length - 1], year = ns.filter(n => n.year === T.year);
  const kept = plan.lots.filter(L => KEEP.has(L.use) && L.era <= T.year), closed = kept.filter(L => !keptOn(T, L.ward, day)).length;
  const wards = [...new Set(kept.map(L => L.ward))], paid = wards.length ? wards.reduce((s, w) => s + fundedShare(T, w), 0) / wards.length : 1;
  const out = [['en', `Morning paper, day ${(day % YEAR) + 1}`]];
  if (last) out.push(['en', `${last.use} ${last.close ? 'shut' : 'opened'}, ward ${last.ward}, ${last.year}`]);
  out.push(['en', `${year.filter(n => !n.close).length} opened, ${year.filter(n => n.close).length} shut this year`]);
  if (kept.length) out.push(['en', `${closed} of ${kept.length} kept places shut today`], ['en', `Ward rates came in ${Math.round(paid * 100)}%`]);
  return out;
}
