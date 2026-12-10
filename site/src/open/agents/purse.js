// 34 W7 · money: a household's purse for the year, the gap between what it has and what it needs (felt squared by the
// laws.js cost), and the share of it that goes on food. Everything that charges or pays a household reads it here
// (founding, the clinic's fees, the meeting place, the grocers' boards).
import { LIVING, LOAN, DEBT_PAY } from '../../social/kit.js';
import { isHere } from '../../social/town.js';
import { rateDue, owesRate } from './council.js';
import { YEAR } from '../../world/events.js';
import { WORK_DAYS } from '../../social/kit.js';
import { sickDaysKnown } from './clinic.js';
import { papersKnown } from './together.js';
import { PAPER } from './paper.js';
import { rainOn } from '../../world/sky.js';
import { cost } from './laws.js';
import { hurtDaysKnown } from '../contact.js';
import { doseDaysKnown } from './strays.js';
import { keptShare, hasKept } from './upkeep.js';
import { upkeepOf } from '../../world/fabric.js';
import { swing } from '../../settings.js';

// a household's year: what it needs (the floor of living, rent, the loan due, 34 W15: the ward rate and what it still
// owes from last year: council.js) and what it has (wages and savings)
// the year's bills before the ward rate: the floor of living, rent and the loan due (together.js charges the rate day by
// day itself, so it reads this part alone: one sum for both)
export const billsOf = (T, h, ms) => ms.reduce((s, p) => s + LIVING.floor * (T.year - p.born < 18 ? LIVING.child : 1), 0)
  + (!h.owns ? T.map.byKey.get(h.home)?.rent || 0 : 0) + (h.loan > 0 ? Math.min(h.loan * (1 + LOAN.rate), h.loanPay) : 0);
export function purse(T, h) {
  const ms = [...h.members].map(i => T.people[i]).filter(isHere); if (!ms.length) return null;
  // 35 money r1: the parts, named, so the person card shows where the year's money goes (the same sums the sim uses)
  const rent = !h.owns ? T.map.byKey.get(h.home)?.rent || 0 : 0, loan = h.loan > 0 ? Math.min(h.loan * (1 + LOAN.rate), h.loanPay) : 0;
  const parts = { living: billsOf(T, h, ms) - rent - loan, rent, loan,
    rate: rateDue(T, h.id, ms.length) * YEAR + owesRate(T, h.id),
    paper: papersKnown(T, h) * PAPER.price,                              // 35 A (money -> media): the paper it took
    upkeep: upkeepOf(T, h) + wasteBill(T, h),                            // 35 A (money -> buildings, municipal)
    debt: Math.min(Math.max(0, -h.money), DEBT_PAY * ms.reduce((s, p) => s + incOf(T, p), 0)) + (h.owes || 0) };   // 35 money r1: debt is a bill, not clipped to nothing; r3: paid at up to half the home's pay (RBI)
  const need = Object.values(parts).reduce((t, v) => t + v, 0);                                  // 35 A (money -> buildings, municipal)
  // 35 A (money -> body): a day down sick is a day's pay lost (most of the town's work is paid by the day worked: a shape)
  // 35 A (money -> nature): a building site stops in heavy rain, and a labourer paid by the day is not paid (rainedOff)
  // 35 A (money -> physics, animals): days down after a knock (contact.js) and the bite course's clinic trips (strays.js)
  const lost = p => sickDaysKnown(T, p.id) + rainedDays(T, p) + hurtDaysKnown(T, p.id) + doseDaysKnown(T, p.id);
  const have = ms.reduce((s, p) => s + incOf(T, p) * (1 - Math.min(1, lost(p) / WORK_DAYS)) + Math.max(0, p.money), 0) + Math.max(0, h.money);
  return { n: ms.length, need, have, parts, debt: Math.max(0, -h.money) };
}
export const gap = (have, need) => Math.max(0, 1 - have / need);

// 35 A (money -> nature): outdoor day work stops on a day of heavy rain (the sky's 0..1; RAINED.wet and over is a
// downpour that floods a trench and soaks mortar). Building labour is paid by the day worked, so the day is lost.
// [est] which work and how hard: building labour only, the heavier half of rainy days
export const RAINED = { occ: new Set(['labourer']), wet: 0.5 };
export const rainedOff = (T, p, doy) => RAINED.occ.has(p.occ) && rainOn(T.seed, T.year, ((doy % YEAR) + YEAR) % YEAR) >= RAINED.wet;
function rainedDays(T, p) {
  if (!RAINED.occ.has(p.occ)) return 0;
  if (T._rained?.year !== T.year) { let n = 0; for (let d = 0; d < YEAR; d++) if (rainOn(T.seed, T.year, d) >= RAINED.wet) n++; T._rained = { year: T.year, n }; }
  return T._rained.n * WORK_DAYS / YEAR;                                 // the share of them that fall on working days
}

// Household surveys put food at about 40% of spending for households near the floor of living (Engel's law; e.g.
// World Bank ICP and national expenditure surveys of lower-middle-income countries: 39-46%)
export const FOOD_SHARE = 0.397;                                       // food's share of urban spending, 39.68% (HCES 2023-24 fact sheet, Statement 1) (35 money r2)

// 35 A (physics -> money): a bill paid out of a household's money now (a repair after a knock: contact.js): its own
// purse first, then its members', what it cannot pay it owes (h.owes, read by the person card). Returns what was paid.
export function spend(T, h, amt) {
  if (!h || !(amt > 0)) return 0;
  let left = amt; const take = o => { const t = Math.min(left, Math.max(0, o.money || 0)); o.money -= t; left -= t; };
  take(h); for (const i of h.members) { if (left <= 0) break; const p = T.people[i]; if (p && isHere(p)) take(p); }
  if (left > 0) h.owes = (h.owes || 0) + left;
  return amt - left;
}

// 35 A (money -> play): how far a wage sits from the town's mean wage follows the economy slider (settings.js)
function incOf(T, p) {
  if (!(p.inc > 0)) return 0;
  if (T._incM?.year !== T.year) { let s = 0, n = 0; for (const q of T.people) if (isHere(q) && q.inc > 0) { s += q.inc; n++; } T._incM = { year: T.year, m: n ? s / n : 0 }; }
  return Math.max(0, swing('economy', p.inc, T._incM.m));
}
// 35 A (money -> municipal): on the days a ward's waste point is not cleared (upkeep.js) a household pays a private
// collector: PRIVATE.waste a year at none cleared [est]
export const PRIVATE = { waste: 60 };
function wasteBill(T, h) {
  const ward = T._plan?.E.H.get(h.id)?.lot?.ward; if (ward == null || !hasKept(T, ward, 'waste collection point')) return 0;
  return PRIVATE.waste * (1 - keptShare(T, ward, 'waste collection point'));
}
// 35 A (money -> mind): what paying amt out of a household's year costs it, felt by everyone in it: the rise in its money
// deficit's cost (laws.js), after what it already paid. clinic.js weighs the fee with it
export const shortCost = (P, amt, paid = 0) => (P ? P.n * (cost(gap(P.have - paid - amt, P.need)) - cost(gap(P.have - paid, P.need))) : 0);
