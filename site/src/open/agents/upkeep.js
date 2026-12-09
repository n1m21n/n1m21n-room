// 34 W4b · municipal upkeep: the places a ward keeps (a public toilet, a waste point, a ward park, a phone booth) and
// what keeping them costs a year (KEEP, filled by found.js and together.js, who own those prices). They run on the
// ward rate (council.js): the share of last year's rate the ward's purses paid is the share of days the guard and the
// line are paid this year; on the other days a park's gate stays shut and a booth's line is cut.
//   keepOf(use)            -> a year's keep of that kind of place (0 for a place not on the rate)
//   keptOn(T, ward, day)   -> is the ward's kept place staffed today
import { YEAR } from '../../world/events.js';
import { fundedShare } from './council.js';

export const KEEP = new Map();
export const keepOf = use => KEEP.get(use) ?? 0;

export function keptOn(T, ward, day) {
  const s = fundedShare(T, ward); if (s >= 1) return true;
  const d = ((day % YEAR) + YEAR) % YEAR, h = (Math.imul(((ward | 0) + 1) ^ (d << 10), 2654435761) >>> 0) / 4294967296;
  return h < s;
}
