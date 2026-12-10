// 35 A · nature: how green a ward's verges, beds and park run this year, and what a storm blows over. The green is
// what the rain gives, kept or lost by what the town does to it:
//   rain        the year's wet days (world/sky.js rainOn)
//   politics    the verges the council plants where the ward's rate came in (council.js fundedShare)
//   municipal   the park its hand waters and tends on the days it is kept (upkeep.js keptShare)
//   money       pot plants on the steps of homes not short of the year (purse.js)
//   body        ... watered by whoever is well: a household's days down sick are days unwatered (clinic.js)
//   markets     the grocers' spoiled greens dug into the beds (found.js SELL: a ward's grocers)
//   society     children at play tread the verges bare (social/town.js: who lives in the ward, their ages)
//   animals     street dogs dig and lie on them (strays.js)
//   physics     a storm's gust tips a street bin when its push outweighs the bin's own (knock.js KNOCK.bin)
//   media       the paper names the greenest street by its sign (world/streetsigns.js)
//   greenOf(T, ward)   -> 0..1 this year (cached per year)
//   greenest(T)        -> { best: { ward, g, street }, worst: { ward, g } } for the paper
//   gustOn(T, day)     -> the day's strongest gust (m/s), 0 on no storm
//   binsDown(T, day)   -> how many of the town's street bins a storm blew over that day (0 on a calm one)
import { rainOn } from '../../world/sky.js';
import { YEAR } from '../../world/events.js';
import { fundedShare } from './council.js';
import { keptShare } from './upkeep.js';
import { purse, gap } from './purse.js';
import { sickDaysKnown } from './clinic.js';
import { SELL } from './found.js';
import { isHere, ageOf } from '../../social/town.js';
import { strays, STRAY } from './strays.js';
import { KNOCK } from '../knock.js';
import { roadNames } from '../../world/streetsigns.js';
import { lineD } from '../../world/townplan.js';

// [est] a shape, not a measurement: what each part adds to or takes from a ward's green (0..1).
//   wet: the share of rainy days that keeps verges fully green (about a third of the year: a monsoon climate's wet days)
//   pots, compost: the most pot plants and dug-in greens add; tread: lost at a ward of all children (its share of
//   children times it); dig: lost where the dogs run at the town's own rate of one to STRAY.people people (more dogs, more)
export const GREEN = { wet: 0.33, pots: 0.15, compost: 0.05, tread: 0.4, dig: 0.1 };
// a storm's gust [lit] Beaufort scale: a gale (force 8) gusts 17-21 m/s, a storm (force 10) 25-28. rain >= storm is a
// storm day, its gust rising with the rain. Air 1.2 kg/m3, a drum's drag coefficient about 1 (a short cylinder)
export const WIND = { storm: 0.8, gust: [17, 28], rho: 1.2, cd: 1 };

function wardsYear(T) {
  const W = T._plan; if (!W) return null;
  if (W.green?.year === T.year) return W.green;
  const plan = W.plan, ws = new Map(), at = w => ws.get(w) || ws.set(w, { lots: 0, kids: 0, people: 0, homes: 0, potted: 0, grocers: 0, dogs: 0 }).get(w);
  let wet = 0; for (let d = 0; d < YEAR; d++) if (rainOn(T.seed, T.year, d) > 0) wet++;
  for (const L of plan.lots) { if (L.era > T.year) continue; if (L.people > 0) at(L.ward).lots++; if (L.founded && L.use === SELL.use) at(L.ward).grocers++; }
  for (const p of T.people) { if (!isHere(p)) continue; const w = W.E.H.get(p.hh)?.lot?.ward; if (w == null) continue; const o = at(w); o.people++; if (ageOf(T, p) < 13) o.kids++; }
  for (const [id, H] of W.E.H) {
    const h = T.hh.get(id), w = H.lot?.ward; if (!h || w == null) continue;
    const P = purse(T, h); if (!P) continue;
    const o = at(w); o.homes++;
    if (gap(P.have, P.need) > 0) continue;
    const ms = [...h.members].map(i => T.people[i]).filter(isHere), sick = ms.reduce((s, p) => s + sickDaysKnown(T, p.id), 0) / Math.max(1, ms.length);
    o.potted += 1 - Math.min(1, sick / YEAR * 7);                  // a week unwatered in the heat and a pot is lost
  }
  for (const g of strays(T)) at(g.ward).dogs++;
  return (W.green = { year: T.year, rain: Math.min(1, wet / YEAR / GREEN.wet), ws });
}
export function greenOf(T, ward) {
  const Y = wardsYear(T), o = Y?.ws.get(ward); if (!o) return null;
  const tend = 0.4 + 0.3 * fundedShare(T, ward) + 0.3 * keptShare(T, ward, 'ward park');
  const g = Y.rain * tend + GREEN.pots * (o.homes ? o.potted / o.homes : 0) + GREEN.compost * Math.min(1, o.grocers * 1000 / Math.max(1, o.people))
    - GREEN.tread * (o.people ? o.kids / o.people : 0) - GREEN.dig * (o.people ? Math.min(2, o.dogs * STRAY.people / o.people) : 0);
  return Math.max(0, Math.min(1, g));
}
export function greenest(T) {
  const Y = wardsYear(T); if (!Y) return null;
  let best = null, worst = null;
  for (const w of Y.ws.keys()) { const g = greenOf(T, w); if (g == null) continue; if (!best || g > best.g) best = { ward: w, g }; if (!worst || g < worst.g) worst = { ward: w, g }; }
  if (!best) return null;
  const plan = T._plan.plan, ls = plan.lots.filter(L => L.ward === best.ward && L.people > 0);
  if (ls.length && plan.roads?.length) {
    const x = ls.reduce((s, L) => s + L.x, 0) / ls.length, z = ls.reduce((s, L) => s + L.z, 0) / ls.length, names = (plan._names ||= roadNames(plan.roads));
    let bi = -1, bd = Infinity; plan.roads.forEach((R, i) => { const d = lineD(x, z, R.pts); if (d < bd) { bd = d; bi = i; } });
    best.street = bi >= 0 ? names[bi]?.en ?? null : null;
  }
  return { best, worst };
}
// the gust that tips a bin: drag on its side face (2r wide, h tall) acting at half height, against its weight about
// the far rim: 0.5 rho v^2 cd (2 r h) (h / 2) = m g r
export const tipGust = (b = KNOCK.bin) => Math.sqrt(2 * b.m * 9.81 * b.r / (WIND.rho * WIND.cd * 2 * b.r * b.h * b.h / 2));
// the day's strongest gust (m/s), 0 on a day that is no storm: the paper's count and the street's bins both read it
export function gustOn(T, day) {
  const r = rainOn(T.seed, T.year, ((day % YEAR) + YEAR) % YEAR); if (r < WIND.storm) return 0;
  return WIND.gust[0] + (WIND.gust[1] - WIND.gust[0]) * (r - WIND.storm) / (1 - WIND.storm);
}
export function binsDown(T, day) {
  const plan = T._plan?.plan; if (!plan) return 0;
  if (gustOn(T, day) < tipGust()) return 0;
  return plan.lots.filter(L => L.era <= T.year && L.founded && L.use === 'waste collection point').length;
}
