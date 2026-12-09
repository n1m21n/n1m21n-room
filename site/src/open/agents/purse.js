// 34 W7 · money: a household's purse for the year, the gap between what it has and what it needs (felt squared by the
// laws.js cost), and the share of it that goes on food. Everything that charges or pays a household reads it here
// (founding, the clinic's fees, the meeting place, the grocers' boards).
import { LIVING, LOAN } from '../../social/kit.js';
import { isHere } from '../../social/town.js';
import { rateDue, owesRate } from './council.js';
import { YEAR } from '../../world/events.js';

// a household's year: what it needs (the floor of living, rent, the loan due, 34 W15: the ward rate and what it still
// owes from last year: council.js) and what it has (wages and savings)
export function purse(T, h) {
  const ms = [...h.members].map(i => T.people[i]).filter(isHere); if (!ms.length) return null;
  const need = ms.reduce((s, p) => s + LIVING.floor * (T.year - p.born < 18 ? LIVING.child : 1), 0)
    + (!h.owns ? T.map.byKey.get(h.home)?.rent || 0 : 0) + (h.loan > 0 ? Math.min(h.loan * (1 + LOAN.rate), h.loanPay) : 0)
    + rateDue(T, h.id, ms.length) * YEAR + owesRate(T, h.id);
  const have = ms.reduce((s, p) => s + (p.inc || 0) + Math.max(0, p.money), 0) + Math.max(0, h.money);
  return { n: ms.length, need, have };
}
export const gap = (have, need) => Math.max(0, 1 - have / need);

// Household surveys put food at about 40% of spending for households near the floor of living (Engel's law; e.g.
// World Bank ICP and national expenditure surveys of lower-middle-income countries: 39-46%)
export const FOOD_SHARE = 0.4;
