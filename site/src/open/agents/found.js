// Plan 32: the agents found the town's places. Nothing in the table builds a place of a group the agents hold
// (townplan AGENT_GROUPS); each year the people of each ward weigh one more place of each kind they know how to run:
//   relief  what it would take off a measured want, per person-day: the services' own model run on to where it settles
//           (L2: a deficit costs its square)
//   cost    what it costs them: the lot's yearly rent and its staff's pay, shared per head of the ward, felt as a rise
//           in each household's money deficit (the census's own money want, also squared)
// The best kind worth more than it costs is founded, at most one per ward a year, on the home lot nearest the ward's
// households. A kind whose place reaches no measured want is never founded: the agents only build what they want.
//   foundYear(E, T, plan)  -> [{ use, lot, ward, year, value }] founded this year (also pushed onto plan.founded)
import { SITE_RENT, OCCUPATIONS, LIVING, LOAN } from '../../social/kit.js';
import { isHere } from '../../social/town.js';
import { cost } from './laws.js';
import { healthCovOf, diseaseNext, recover } from '../../social/econ/city_services.js';
import { foundOn } from '../../world/townplan.js';

// where a disease settles if this year's risk holds (the yearly step is a contraction: it converges in a few dozen steps)
function settle(d, risk, cov) { for (let k = 0; k < 60; k++) d = diseaseNext(d, risk, cov); return d; }

// the kinds the agents can found: who it takes to run one, and what one more of it would relieve in a ward
export const KINDS = [
  { use: 'clinic', staff: ['doctor'], want: 'health',
    relief: w => cost(settle(w.disease, w.risk, w.healthCov)) - cost(settle(w.disease, w.risk, healthCovOf(w.clinics + 1, w.pop))) },
];
const mid = ([a, b]) => (a + b) / 2;
export const yearlyPrice = k => SITE_RENT + k.staff.reduce((s, o) => s + mid(OCCUPATIONS[o].inc), 0);

// a household's year: what it needs (the floor of living, rent, the loan due) and what it has (wages and savings)
function purse(T, h) {
  const ms = [...h.members].map(i => T.people[i]).filter(isHere); if (!ms.length) return null;
  const need = ms.reduce((s, p) => s + LIVING.floor * (T.year - p.born < 18 ? LIVING.child : 1), 0)
    + (!h.owns ? T.map.byKey.get(h.home)?.rent || 0 : 0) + (h.loan > 0 ? Math.min(h.loan * (1 + LOAN.rate), h.loanPay) : 0);
  const have = ms.reduce((s, p) => s + (p.inc || 0) + Math.max(0, p.money), 0) + Math.max(0, h.money);
  return { n: ms.length, need, have };
}
const gap = (have, need) => Math.max(0, 1 - have / need);

export function foundYear(E, T, plan) {
  if (!E.services) return [];
  plan.founded ||= [];
  const out = [], purses = [];
  for (const [id, H] of E.H) { const h = T.hh.get(id), p = h && purse(T, h); if (p && H.lot) purses.push({ ...p, lot: H.lot }); }
  if (!purses.length) return out;
  const lived = new Set(purses.map(p => `${p.lot.x},${p.lot.z}`));
  for (const w of E.services.wards) {
    // the ward's own households decide; a ward with none of the sampled households is weighed by the town's sample
    const own = purses.filter(p => p.lot.ward === w.ward), who = own.length ? own : purses, n = who.reduce((s, p) => s + p.n, 0);
    let best = null;
    for (const k of KINDS) {
      const perHead = yearlyPrice(k) / w.pop;
      const pay = who.reduce((s, p) => s + p.n * (cost(gap(p.have - perHead * p.n, p.need)) - cost(gap(p.have, p.need))), 0);
      const value = k.relief(w) * n - pay;
      if (value > 0 && (!best || value > best.value)) best = { k, value };
    }
    if (!best) continue;
    // the home lot in the ward nearest its households (or its middle), not one a sampled household lives on
    const at = own.length ? own.map(p => p.lot) : [{ x: w.cx, z: w.cz }];
    let lot = -1, bd = Infinity;
    plan.lots.forEach((L, i) => {
      if (L.ward !== w.ward || L.use !== 'home' || lived.has(`${L.x},${L.z}`)) return;
      const d = at.reduce((s, q) => s + Math.hypot(L.x - q.x, L.z - q.z), 0); if (d < bd) { bd = d; lot = i; }
    });
    if (lot < 0) continue;
    foundOn(plan.lots[lot], best.k.use);
    const q = { use: best.k.use, lot, ward: w.ward, year: T.year, value: +best.value.toFixed(4) };
    plan.founded.push(q); out.push(q);
  }
  if (out.length) recover(E, plan);
  return out;
}
