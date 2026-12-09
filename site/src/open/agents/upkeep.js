// 34 W4b · municipal upkeep: the places a ward keeps (a public toilet, a waste point, a ward park, a phone booth) and
// what keeping them costs a year (the rows found.js and together.js give, who own those prices; read on first use so
// any file can load first). They run on the
// ward rate (council.js): the share of last year's rate the ward's purses paid is the share of days the guard and the
// line are paid this year; on the other days a park's gate stays shut and a booth's line is cut.
//   keepOf(use)            -> a year's keep of that kind of place (0 for a place not on the rate)
//   keptOn(T, ward, day)   -> is the ward's kept place staffed today
import { YEAR } from '../../world/events.js';
import { fundedShare } from './council.js';
import { keepRows as placeRows } from './found.js';
import { keepRows as lineRows } from './together.js';

let KEEP = null;
export const keepTable = () => KEEP ??= new Map([...placeRows(), ...lineRows()]);
export const keepOf = use => keepTable().get(use) ?? 0;

export function keptOn(T, ward, day) {
  const s = fundedShare(T, ward); if (s >= 1) return true;
  const d = ((day % YEAR) + YEAR) % YEAR, h = (Math.imul(((ward | 0) + 1) ^ (d << 10), 2654435761) >>> 0) / 4294967296;
  return h < s;
}
