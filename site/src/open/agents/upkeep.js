// 34 W4b · municipal upkeep: the places a ward keeps (a public toilet, a waste point, a ward park, a phone booth) and
// what keeping them costs a year (the rows found.js and together.js give, who own those prices; read on first use so
// any file can load first). They run on the
// ward rate (council.js): the share of last year's rate the ward's purses paid is the share of days the guard and the
// line are paid this year; on the other days a park's gate stays shut and a booth's line is cut.
// 35 A: what else takes a kept day away, each read from what its own system has already worked (keptOn is asked inside
// the year's run, so nothing here works a year itself):
//   physics   the street mended after a crash in the ward this year comes out of the ward's keep (contact.js mendOf)
//   body      the hand is off sick at the town's worked rate of illness (clinic.js T._sick)
//   money     a labourer paid by the day is rained off in a downpour (purse.js rainedOff), so their place shuts
//   mind      short of money, the ward keeps first the place that eases the strongest drive (sim/reward.js)
//   space     ... and that most of its people can walk to (reach.js walkHours)
//   animals   an unkept waste point draws the ward's dogs (strays.js): the paper prints it
//   play      how much the hand's sick days swing year to year follows the fortune slider (settings.js)
//   keepOf(use)                 -> a year's keep of that kind of place (0 for a place not on the rate)
//   keptOn(T, ward, day, use?)  -> is the ward's kept place (of that use) staffed today
//   keptWhy(T, ward, day, use)  -> why it is shut today ('rate' | 'sick' | 'rain' | 'mend' | null when open)
//   dogsAtWaste(T, day)         -> [{ ward, n }] dogs at an unkept waste point today
import { YEAR } from '../../world/events.js';
import { fundedShare, wardRates } from './council.js';
import { keepRows as placeRows, KINDS, MEET } from './found.js';
import { keepRows as lineRows } from './together.js';
import { mendOf } from '../contact.js';
import { SICK } from './clinic.js';
import { strays, dogStreet } from './strays.js';
import { DRIVE_WEIGHTS } from '../../sim/reward.js';
import { RAINED, rainedOff } from './purse.js';
import { walkHours } from './reach.js';
import { swing } from '../../settings.js';

let KEEP = null;
export const keepTable = () => KEEP ??= new Map([...placeRows(), ...lineRows()]);
export const keepOf = use => keepTable().get(use) ?? 0;

// the drive each kept place eases (sim/reward.js DRIVE_WEIGHTS): a toilet the bladder, a waste point hygiene, a park and
// a phone line company. And who runs it: the booth is a line, nobody staffs it
export const KEEP_DRIVE = { 'public toilet': 'bladder', 'waste collection point': 'hygiene', 'ward park': 'social', booth: 'social' };
// near: a walk of a quarter hour counts as "can walk to it" [est: the 400 m catchment planners give a local amenity]
export const KEEP_NEAR = 0.25;
const staffOf = use => (KINDS.find(k => k.use === use) || (use === MEET.use ? MEET : null))?.staff || [];

// the hand's sick days: the town's worked share of person-days ill (clinic.js), 0 before a year is worked
function absent(T) {
  const S = T._sick; if (!S || !S.episodes) return 0;
  if (S.absent == null) { let n = 0; for (const p of T.people) if (p.died == null && p.left == null) n++; const L = (SICK.days[0] + SICK.days[1]) / 2; S.absent = Math.min(1, S.episodes * L / Math.max(1, n * YEAR)); }
  const u = ((S.year * 2654435761) >>> 0) / 2 ** 32;               // this year's luck: a bad year or a good one
  return Math.max(0, Math.min(1, swing('fortune', S.absent * (0.5 + u), S.absent)));
}
// the ward's kept places in the order it keeps them when short: the drive eased times the share of its homes within
// a short walk. Worked once a year per ward (the plan's lots and streets do not change within it)
function order(T, ward) {
  const W = T._plan; if (!W) return [];
  const C = (W.keepOrder?.year === T.year ? W.keepOrder : (W.keepOrder = { year: T.year, m: new Map() })).m;
  if (C.has(ward)) return C.get(ward);
  const plan = W.plan, homes = plan.lots.filter(L => L.ward === ward && L.people > 0 && L.era <= T.year);
  const places = [...plan.lots.filter(L => L.ward === ward && L.founded && keepOf(L.use) > 0).map(L => ({ use: L.use, x: L.x, z: L.z })),
    ...(plan.booths || []).filter(b => b.ward === ward).map(b => ({ use: 'booth', x: b.x, z: b.z }))];
  const reachShare = q => { if (!homes.length) return 0; let n = 0, all = 0; for (const L of homes) { all += L.people; const h = walkHours({ x: L.x, z: L.z, W }, { x: q.x, z: q.z, W }); if (h != null && h <= KEEP_NEAR) n += L.people; } return n / all; };
  const out = places.map(q => ({ use: q.use, w: (DRIVE_WEIGHTS[KEEP_DRIVE[q.use]] || 0) * (0.5 + 0.5 * reachShare(q)) })).sort((a, b) => b.w - a.w).map(q => q.use);
  C.set(ward, out); return out;
}
// the share of the year's days the place (or, with no use, the ward's places on the whole) is paid for
export function keptShare(T, ward, use = null) {
  let s = fundedShare(T, ward);
  const keep = wardRates(T).get(ward)?.keep || 0, mend = mendOf(T, ward);
  if (mend > 0 && keep > 0) s = Math.max(0, s - mend / keep);
  if (use && s < 1) { const us = order(T, ward), n = us.length || 1; let left = s * n, got = s; for (const u of us) { const g = Math.max(0, Math.min(1, left)); if (u === use) { got = g; break; } left -= g; } s = got; }
  return s;
}
const draw = (ward, d) => (Math.imul(((ward | 0) + 1) ^ (d << 10), 2654435761) >>> 0) / 4294967296;
export function keptWhy(T, ward, day, use = null) {
  const d = ((day % YEAR) + YEAR) % YEAR, s = keptShare(T, ward, use), h = draw(ward, d);
  if (h >= s) return mendOf(T, ward) > 0 && h < fundedShare(T, ward) ? 'mend' : 'rate';
  const staff = use ? staffOf(use) : ['guard'];
  if (staff.length && draw(ward + 101, d) < absent(T)) return 'sick';
  if (staff.some(o => RAINED.occ.has(o)) && rainedOff(T, { occ: staff.find(o => RAINED.occ.has(o)) }, d)) return 'rain';
  return null;
}
export const keptOn = (T, ward, day, use = null) => !keptWhy(T, ward, day, use);

// an unkept waste point: the day's rubbish lies, and the ward's street dogs come to it
export function dogsAtWaste(T, day) {
  const plan = T._plan?.plan; if (!plan) return [];
  const out = [], dogs = new Map(); for (const g of strays(T)) dogs.set(g.ward, (dogs.get(g.ward) || 0) + 1);
  for (const L of plan.lots) if (L.founded && L.use === 'waste collection point' && L.era <= T.year && dogs.get(L.ward) && !keptOn(T, L.ward, day, L.use)) out.push({ ward: L.ward, n: dogs.get(L.ward), street: dogStreet(T, L) });
  return out;
}
// whether the ward keeps a place of this use at all (purse.js, reach.js)
export const hasKept = (T, ward, use) => order(T, ward).includes(use);
