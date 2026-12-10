// 34 W8 · media: the town's morning paper and its radio. What they cost and what they give a home (together.js weighs
// them day by day), and what the paper prints: the notices the town's sellers put in when they open or shut
// (found.js notice), the kept places the ward's rate leaves shut today (upkeep.js keptOn) and how much of last year's
// rate came in (council.js); 34 W13: who is down sick and who saw a doctor (clinic.js), how many took the paper
// yesterday (together.js), the town's grocers (found.js), its stray dogs (strays.js) and a full moon (laws.js). A plan loaded already founded (world/founded.js) prints from the year on each founded lot. The post office pins up the day's paper (main.js paperBoards).
//   notice(plan, q)          a seller's notice of opening or shutting, printed the year it happens
//   edition(T, day)          -> [['en', text]] the day's front page
import { SELL } from './found.js';
import { keepOf, keptOn, dogsAtWaste } from './upkeep.js';
import { YEAR } from '../../world/events.js';
import { fundedShare, asksOn, ASK_WORDS } from './council.js';
import { sickOn, seesDoctorOn } from './clinic.js';
import { strays } from './strays.js';
import { moonDay, FULL_MOON } from './laws.js';
import { paperOn } from './together.js';
import { knocksOn } from '../contact.js';
import { greenest, binsDown } from './green.js';

// step 16: the morning paper, brought to the door from the post office before the day starts. It prints which shops
// open today, so a reader whose shop is shut does not walk there. Nobody is told to take it: a person keeps a running
// worth of it (the walks to a shut shop it would have saved) and takes it while that beats the price
// read: hours a reader spends on it, about half an hour (an estimate; readership surveys put daily reading at 20-40 min)
export const PAPER = { price: 3, round: 5.5, read: 0.5 };
// step 16: a radio set in the home, tuned to the town's one programme. On an evening in, it is a little company (a voice
// in the room, far less than a person). A household keeps a running worth of the evenings in it would have eased and
// buys a set once that worth over the set's life beats its price; the set lasts its years, then they choose again
export const RADIO = { price: 400, years: 8, company: 0.1 };

export function notice(plan, q) { (plan.notices ||= []).push({ year: q.year, use: q.use || plan.lots[q.lot]?.use, ward: q.ward ?? plan.lots[q.lot]?.ward, close: !!q.close, rates: q.rates }); }

// 35 A: the day's items a reader can take to heart, as data (temper.js newsOf): yesterday's knocks, the latest rates
// notice, and the shops opened or shut this year with their wards
export function news(T, day) {
  const plan = T._plan?.plan; if (!plan) return null;
  const all = plan.notices || [], now = all.filter(n => n.year === T.year && n.rates == null);
  return { knocks: knocksOn(T, day - 1), rates: all.filter(n => n.year <= T.year && n.rates != null).pop() || null, shops: now };
}
export function edition(T, day) {
  const W = T._plan; if (!W) return [];
  const plan = W.plan, all = plan.notices?.length ? plan.notices : plan.lots.filter(L => L.founded && L.since).map(L => ({ year: L.since, use: L.use, ward: L.ward })).sort((p, q) => p.year - q.year);
  const ns = all.filter(n => n.year <= T.year && n.rates == null), rn = all.filter(n => n.year <= T.year && n.rates != null).pop(), last = ns[ns.length - 1], year = ns.filter(n => n.year === T.year);
  const kept = plan.lots.filter(L => keepOf(L.use) > 0 && L.era <= T.year), closed = kept.filter(L => !keptOn(T, L.ward, day, L.use)).length;
  const wards = [...new Set(kept.map(L => L.ward))], paid = wards.length ? wards.reduce((s, w) => s + fundedShare(T, w), 0) / wards.length : 1;
  const out = [['en', `Morning paper, day ${(day % YEAR) + 1}`]];
  if (last) out.push(['en', `${last.use} ${last.close ? 'shut' : 'opened'}, ward ${last.ward}, ${last.year}`]);
  out.push(['en', `${year.filter(n => !n.close).length} opened, ${year.filter(n => n.close).length} shut this year`]);
  const here = T.people.filter(p => p.died == null && p.left == null), y = day - 1;
  let sick = 0, doc = 0, read = 0; for (const p of here) { if (sickOn(T, p.id, day)) sick++; if (seesDoctorOn(T, p.id, day)) doc++; if (paperOn(T, p.id, y)) read++; }
  out.push(['en', `${sick} down sick, ${doc} to see a doctor`], ['en', `${plan.lots.filter(L => L.use === SELL.use && L.era <= T.year).length} grocers, some ${strays(T).length} stray dogs`]);
  if (rn) out.push(['en', `Ward ${rn.ward} paid ${Math.round(rn.rates * 100)}% of its rates in ${rn.year}`]);   // the council's notice (council.js)
  if (read) out.push(['en', `${read} took this paper yesterday`]);
  const kn = knocksOn(T, y);   // 35 A (media -> physics): yesterday's knocks in the street (contact.js)
  if (kn?.down) out.push(['en', `${kn.down} knocked down in the street yesterday`]);
  if (kn?.crash) out.push(['en', `${kn.crash} crash${kn.crash > 1 ? 'es' : ''} on the roads yesterday`]);
  if (kn?.rows) out.push(['en', `${kn.rows} row${kn.rows > 1 ? 's' : ''} in the street over it`]);   // 35 A: who made a row (contact.js, temper.js)
  if (kn?.streets?.length) out.push(['en', `Worst on ${kn.streets.sort((a, b) => kn.streets.filter(x => x === b).length - kn.streets.filter(x => x === a).length)[0]}`]);
  if (kn?.care?.length) out.push(['en', `${kn.care.length} seen to at the ${[...new Set(kn.care.map(c => c.use))].join(' and the ')}`]);
  for (const g of dogsAtWaste(T, day).slice(0, 2)) out.push(['en', `Ward ${g.ward}'s waste point not cleared: ${g.n} dog${g.n > 1 ? 's' : ''} at it${g.street ? ', on ' + g.street : ''}`]);   // 35 A (municipal -> animals; the street: animals -> media)
  const gr = day % 7 === 0 && greenest(T);   // 35 A (nature): the week's garden column, and a storm's damage
  if (gr?.best && gr.best.ward !== gr.worst.ward) out.push(['en', `Greenest verges: ward ${gr.best.ward}${gr.best.street ? `, along ${gr.best.street}` : ''}; barest: ward ${gr.worst.ward}`]);
  const bins = binsDown(T, y); if (bins) out.push(['en', `Storm yesterday: ${bins} street bin${bins > 1 ? 's' : ''} blown over`]);
  const ask = day % 7 === 3 && asksOn(T, day)[0];   // 35 A (politics): the week's council column, the loudest ask
  if (ask) out.push(['en', `Council: ward ${ask.ward} asks about ${ASK_WORDS[ask.about]} (${Math.round(ask.share * 100)}% of it)`]);
  if (moonDay(day) === FULL_MOON) out.push(['en', 'Full moon tonight']);
  if (kept.length) out.push(['en', `${closed} of ${kept.length} kept places shut today`], ['en', `Ward rates came in ${Math.round(paid * 100)}%`]);
  return out;
}
