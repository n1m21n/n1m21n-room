// 34 W4 · the council of now: the ward rate (research/open-world/systems/politics.md).
// The places a ward's people founded and nobody pays for at the door (a public toilet, a waste point, a ward park,
// a phone booth) cost their keep every year: the lot's rent and the staff's pay (found.js yearlyPrice), the booth its
// line rent (PHONE.upkeep). The ward's people pay it, the same share each head, a little every day with the household's
// bills (together.js). It is the sum the ward weighed when it founded the place (found.js, meet.js: price over the ward's
// people); now it is paid. A clinic is paid at the door by the visit (clinic.js), so it is not on the rate.
// A household short that day pays nothing and owes it. How willingly the ward pays is its legitimacy: the share of its
// people's days they were not short (politics.js reads grievance the same way, over the history).
//   wardRates(T)          -> Map ward -> { places, keep, pop, perHead }   (a year; perHead = keep / pop)
//   rateOf(T, hhId)       -> what the household owes a day (0 off the plan)
//   addedRate(T, ward, price) -> what one more place of that yearly price adds per head a year (found.js weighs it)
//   councilYear(T, R)     -> { collected, owed, wards: Map ward -> { collected, owed, legit } } from a restDays run
import { YEAR } from '../../world/events.js';
import { isHere } from '../../social/town.js';

// what each kind of ward-kept place costs a year; filled by found.js and together.js (who own those numbers) so this
// file holds no price of its own
export const KEEP = new Map();
export const keepOf = use => KEEP.get(use) ?? 0;

function wardPop(T) {
  const W = T._plan, pop = new Map(); if (!W) return pop;
  for (const L of W.plan.lots) if (L.era <= T.year && L.people > 0) pop.set(L.ward, (pop.get(L.ward) || 0) + L.people);
  return pop;
}
export function wardRates(T) {
  const W = T._plan; if (!W) return new Map();
  const sig = W.plan.lots.reduce((s, L) => s + (L.founded ? 1 : 0), 0) * 1000 + (W.plan.booths?.length || 0);
  if (W.rates?.year === T.year && W.rates.sig === sig) return W.rates.m;
  const pop = wardPop(T), m = new Map();
  const add = (ward, use) => { const r = m.get(ward) || { places: 0, keep: 0, pop: pop.get(ward) || 0, perHead: 0 }; r.places++; r.keep += keepOf(use); m.set(ward, r); };
  for (const L of W.plan.lots) if (L.founded && keepOf(L.use) > 0) add(L.ward, L.use);
  for (const b of W.plan.booths || []) add(b.ward, 'booth');
  for (const r of m.values()) r.perHead = r.pop > 0 ? r.keep / r.pop : 0;
  W.rates = { year: T.year, sig, m };
  return m;
}
export const wardOfHH = (T, id) => T._plan?.E.H.get(id)?.lot?.ward ?? null;
export function rateOf(T, id) {
  const ward = wardOfHH(T, id); if (ward == null) return 0;
  const r = wardRates(T).get(ward); if (!r) return 0;
  const n = [...(T.hh.get(id)?.members || [])].filter(i => isHere(T.people[i])).length;
  return (r.perHead * n) / YEAR;
}
export const addedRate = (T, ward, price) => { const p = wardPop(T).get(ward) || 0; return p > 0 ? price / p : Infinity; };

// the year the council saw, from what together.js kept on each purse (rate due, paid, owed)
export function councilYear(T, R) {
  const wards = new Map(); let collected = 0, owed = 0;
  for (const [id, P] of R.purses || []) {
    if (!P.rate) continue; const ward = wardOfHH(T, id), w = wards.get(ward) || { collected: 0, owed: 0, days: 0, short: 0 };
    w.collected += P.paid; w.owed += P.owes; w.days += P.days; w.short += P.shortDays; wards.set(ward, w);
    collected += P.paid; owed += P.owes;
  }
  for (const w of wards.values()) w.legit = w.days ? 1 - w.short / w.days : 1;
  return { collected, owed, wards };
}
