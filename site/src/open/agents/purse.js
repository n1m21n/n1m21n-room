// 34 W7 · money: a household's purse for the year, the gap between what it has and what it needs (felt squared by the
// laws.js cost), and the share of it that goes on food. Everything that charges or pays a household reads it here
// (founding, the clinic's fees, the meeting place, the grocers' boards).
import { LIVING, LOAN } from '../../social/kit.js';
import { isHere } from '../../social/town.js';
import { rateDue, owesRate } from './council.js';
import { YEAR } from '../../world/events.js';
import { WORK_DAYS } from '../../social/kit.js';
import { sickDaysKnown } from './clinic.js';
import { papersKnown } from './together.js';
import { PAPER } from './paper.js';
import { rainOn } from '../../world/sky.js';

// a household's year: what it needs (the floor of living, rent, the loan due, 34 W15: the ward rate and what it still
// owes from last year: council.js) and what it has (wages and savings)
// the year's bills before the ward rate: the floor of living, rent and the loan due (together.js charges the rate day by
// day itself, so it reads this part alone: one sum for both)
export const billsOf = (T, h, ms) => ms.reduce((s, p) => s + LIVING.floor * (T.year - p.born < 18 ? LIVING.child : 1), 0)
  + (!h.owns ? T.map.byKey.get(h.home)?.rent || 0 : 0) + (h.loan > 0 ? Math.min(h.loan * (1 + LOAN.rate), h.loanPay) : 0);
export function purse(T, h) {
  const ms = [...h.members].map(i => T.people[i]).filter(isHere); if (!ms.length) return null;
  const need = billsOf(T, h, ms)
    + rateDue(T, h.id, ms.length) * YEAR + owesRate(T, h.id)
    + papersKnown(T, h) * PAPER.price;                                   // 35 A (money -> media): the paper it took
  // 35 A (money -> body): a day down sick is a day's pay lost (most of the town's work is paid by the day worked: a shape)
  // 35 A (money -> nature): a building site stops in heavy rain, and a labourer paid by the day is not paid (rainedOff)
  const have = ms.reduce((s, p) => s + (p.inc || 0) * (1 - Math.min(1, (sickDaysKnown(T, p.id) + rainedDays(T, p)) / WORK_DAYS)) + Math.max(0, p.money), 0) + Math.max(0, h.money);
  return { n: ms.length, need, have };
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
export const FOOD_SHARE = 0.4;
