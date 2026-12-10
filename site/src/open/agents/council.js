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
//   fundedShare(T, ward)  -> the share of last year's rate that came in (upkeep.js keeps the places on it)
import { finesFor } from '../fines.js';
import { YEAR } from '../../world/events.js';
import { isHere } from '../../social/town.js';

import { keepOf } from './upkeep.js';
import { notice } from './paper.js';
import { swing } from '../../settings.js';
import { knocksOn } from '../contact.js';
import { greenOf } from './green.js';
import { sickOn } from './clinic.js';
import { strays } from './strays.js';
import { takeContact } from './temper.js';
import { ties } from '../../social/graph.js';
import { SELL } from './found.js';
import { purse, gap } from './purse.js';
import { nearestPlace, walkHours } from './reach.js';
import { crowdOf, ROOMS, GATE } from '../../world/fabric.js';
export { keepOf } from './upkeep.js';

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
  const wards = new Map(), debts = new Map(); let collected = 0, owed = 0;
  for (const [id, P] of R.purses || []) {
    if (!P.rate) continue; const ward = wardOfHH(T, id), w = wards.get(ward) || { collected: 0, owed: 0, days: 0, short: 0 };
    w.collected += P.paid; w.owed += P.owes; w.days += P.days; w.short += P.shortDays; wards.set(ward, w);
    collected += P.paid; owed += P.owes; if (P.owes > 0) debts.set(id, P.owes);
  }
  for (const w of wards.values()) w.legit = w.days ? 1 - w.short / w.days : 1;
  return { collected, owed, wards, debts };
}
// what a household still owes the ward from last year's rate (0 when paid up, or before the year has been run)
// 34 W15: the rate a household of n is due a day from the ward's last worked rates (no recount: purse.js asks per home)
export function rateDue(T, hid, n) { const w = wardOfHH(T, hid), r = w != null && T._plan?.rates?.m?.get(w); return r ? r.perHead * n / YEAR : 0; }
export const owesRate = (T, hid) => T._rest?.council?.debts?.get(hid) || 0;

// 34 W4b · what the rate pays for. The guard's pay and the booth's line are paid from what came in: the share of the
// year's rate the ward's purses paid is the share of days its kept places are staffed the next year (a park's gate
// stays shut, a booth's line is cut, on the other days). townRest sets it from each year's council (together.js).
// 35 A (politics -> play): how far a ward's funding swings from paid-in-full follows the politics slider (settings.js)
export const fundedShare = (T, ward) => { const f = T._plan?.funded?.get(ward); return f == null ? 1 : Math.max(0, Math.min(1, swing('politics', f, 1))); };
export function setFunded(T, C) {
  if (!T._plan) return; const f = new Map();
  for (const [ward, w] of C.wards) { const due = w.collected + w.owed; f.set(ward, due > 0 ? Math.min(1, (w.collected + finesFor(T, ward)) / due) : 1); }   // 35 physics r3: the year's fines count with the rate (fines.js)
  T._plan.funded = f;
  // 34 W15 (politics -> media): the council puts the ward that paid least in the paper, when it fell short
  let worst = null; for (const [ward, s] of f) if (s < SHORT && (!worst || s < worst[1])) worst = [ward, s];
  if (worst && !T._plan.plan.notices?.some(n => n.rates != null && n.year === T.year)) notice(T._plan.plan, { year: T.year, use: 'ward rates', ward: worst[0], rates: worst[1] });
}
export const SHORT = 0.9;   // a ward that paid under nine tenths of its rate is news

// 35 A · what each ward asks the council about. Every ward is weighed the same way: for each thing that troubles it, the
// share of its people or homes it touches; the ward raises the one that touches most. How loud it is heard is that
// share times the share of its grown-ups whose temper makes them speak up rather than shrug (temper.js), carried
// further by how many close ties each has (social/graph.js: word passed on). What it can raise:
//   knocks   people knocked down or hit in the street this week (contact.js)        physics
//   sick     down sick today (clinic.js)                                            body
//   dogs     homes with a street dog lying up at the gate (strays.js, world/fabric.js GATE)   animals
//   bare     how bare its verges and park run (green.js)                             nature
//   short    households short of the year (purse.js)                                money
//   crowded  homes over ROOMS.over to a room (world/fabric.js)                       buildings
//   clinic   homes over ASK.far hours' walk from a clinic (reach.js)                 space
//   grocer   homes over ASK.far hours' walk from a grocer (found.js SELL)            markets
// ASK.far: [lit] WHO and the Lancet Commission on Global Surgery take two hours' travel as the access line for care;
// for an everyday errand on foot half an hour is the felt limit [est]. ASK.week: the knocks of the last seven days
export const ASK = { far: 0.5, week: 7 };
export const ASK_WORDS = { knocks: 'people knocked down in its streets', sick: 'the sickness', dogs: 'the street dogs', bare: 'its bare verges', short: 'the cost of the year', crowded: 'crowded homes', clinic: 'how far the clinic is', grocer: 'how far the grocer is' };
function asksYear(T) {
  const W = T._plan; if (!W) return null;
  if (W.asks?.year === T.year) return W.asks.m;
  if (T._ties?.year !== T.year) T._ties = { year: T.year, G: ties(T) };
  const m = new Map(), at = w => m.get(w) || m.set(w, { pop: 0, adults: 0, voices: 0, tied: 0, homes: 0, short: 0, crowded: 0, clinic: 0, grocer: 0, dogs: 0 }).get(w);
  for (const p of T.people) {
    if (!isHere(p)) continue; const w = wardOfHH(T, p.hh); if (w == null) continue;
    const o = at(w); o.pop++; if (T.year - p.born < 18) continue; o.adults++;
    if (takeContact(p.traits || {}, 'hit', 0) !== 'shrug') { o.voices++; let n = 0; for (const v of T._ties.G.get(p.id)?.values() || []) if (v >= 0.6) n++; o.tied += n; }
  }
  const dogs = strays(T);
  for (const [id, H] of W.E.H) {
    const h = T.hh.get(id), L = H.lot; if (!h || !L) continue;
    const P = purse(T, h); if (!P) continue;
    const o = at(L.ward), home = { x: L.x, z: L.z, W }; o.homes++;
    if (gap(P.have, P.need) > 0) o.short++;
    const c = crowdOf(T, h); if (c && c.n / c.rooms > ROOMS.over) o.crowded++;
    const far = use => { const q = nearestPlace(T, use, home); const hr = q ? walkHours(home, { x: q.x, z: q.z, W }) : null; return hr == null || hr > ASK.far; };
    if (far('clinic')) o.clinic++; if (far(SELL.use)) o.grocer++;
    if (dogs.some(g => Math.hypot(g.x - L.x, g.z - L.z) < GATE)) o.dogs++;
  }
  W.asks = { year: T.year, m }; return m;
}
// -> [{ ward, about, share, heard }] loudest first
export function asksOn(T, day) {
  const Y = asksYear(T); if (!Y) return [];
  const knocked = new Map(), sick = new Map();
  for (let d = day - ASK.week; d < day; d++) for (const id of knocksOn(T, d)?.who || []) { const w = wardOfHH(T, T.people[id]?.hh); if (w != null) knocked.set(w, (knocked.get(w) || 0) + 1); }
  for (const p of T.people) if (isHere(p) && sickOn(T, p.id, day)) { const w = wardOfHH(T, p.hh); if (w != null) sick.set(w, (sick.get(w) || 0) + 1); }
  const out = [];
  for (const [ward, o] of Y) {
    if (!o.pop || !o.homes) continue;
    const g = greenOf(T, ward), share = { knocks: (knocked.get(ward) || 0) / o.pop, sick: (sick.get(ward) || 0) / o.pop, dogs: o.dogs / o.homes, bare: g == null ? 0 : 1 - g,
      short: o.short / o.homes, crowded: o.crowded / o.homes, clinic: o.clinic / o.homes, grocer: o.grocer / o.homes };
    const [about, s] = Object.entries(share).sort((a, b) => b[1] - a[1])[0];
    const voice = o.adults ? o.voices / o.adults : 0, carry = o.voices ? 1 + o.tied / o.voices / 10 : 1;
    if (s > 0) out.push({ ward, about, share: s, heard: s * voice * carry });
  }
  return out.sort((a, b) => b.heard - a.heard);
}
