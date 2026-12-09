// Plan 25 · contact: one model for every touch (research/open-world/25-contact.md). Every moving thing is a body with a
// kind, a mass, a shape and a velocity; when two touch, the closing speed along the contact normal and the mass share
// give one impulse, and the response comes from a band picked by the closing speed, not from the pair.
// Pure functions: no scene, no state (main.js and townlife.js own the bodies).
import { STRAY } from './agents/strays.js';
import { rainOn } from '../world/sky.js';
import { ANSUR } from '../body.js';

// kg: real kerb weights (a kei car 800, a saloon 1250, an SUV 1900; a scooter 110 + rider; a person 70)
export const MASS = {
  person: 70, bicycle: 90, cycle: 90, scooter: 180, motorbike: 230, moped: 160,
  kei: 820, hatch: 1050, sedan: 1250, taxi: 1250, wagon: 1350, coupe: 1350, suv: 1900, pickup: 2000, van: 1800,
  auto: 520, pedicab: 150, tempo: 1600, lorry: 9000, tanker: 11000, tractor: 2600, bus: 11000, car: 1250,
};
// 34 W14 (physics -> animals): a town dog weighs what the strays file says a street dog weighs (read on use: that file
// imports this one)
export const massOf = kind => kind === 'dog' ? STRAY.kg : MASS[kind] ?? 1250;
// 35 A (physics -> body): a town person's own weight in a knock, from their sex's stature in the body model (body.js,
// ANSUR II) at a body-mass index in the middle of the WHO normal range (18.5-25: BMI 22); a child by the height reached
// for their age (a shape: growth taken as straight from about 75 cm at one to the grown height at 18)
export const BMI = 22;
export function personKg(p, year) {
  if (!p) return MASS.person;
  const grown = ANSUR.stature[p.sex === 'f' ? 2 : 0] / 100, age = year != null && p.born != null ? year - p.born : 30;
  const h = age >= 18 ? grown : 0.75 + (grown - 0.75) * Math.max(0, age - 1) / 17;
  return BMI * h * h;
}
// 35 A (media -> physics): the day's knocks the town took, kept by day (main.js logs each blow on a person; the paper
// prints yesterday's: paper.js). Only the bands from a hit up: a person put down or a crash
export function knocked(T, band, day) {
  if (band !== 'hit' && band !== 'crash') return;
  const K = (T._knocks ||= new Map()), k = K.get(day) || { down: 0, crash: 0 };
  if (band === 'crash') k.crash++; else k.down++; K.set(day, k);
  if (K.size > 8) K.delete(K.keys().next().value);
}
export const knocksOn = (T, day) => T._knocks?.get(day) || null;
// 34 W14 (physics -> nature): a wet road holds a tyre or a sliding body at about 0.6 of its dry grip (dry asphalt
// 0.7-0.8, wet 0.4-0.5: Wallman and Astrom 2001, VTI friction review). Any rain wets it; a downpour floods it a little more.
export const GRIP = { wet: 0.6, flood: 0.5 };
// wet: how wet the road is, 0 dry to 1 under water (main.js WET: it wets in minutes and dries over hours)
export const gripFor = wet => 1 - (1 - (wet > 0.8 ? GRIP.flood : GRIP.wet)) * Math.min(1, 4 * wet);
export const gripOn = (seed, year, doy) => gripFor(rainOn(seed, year, doy));

// the band by closing speed (m/s): brush, bump, hit, crash (plan 25 §2)
export const BANDS = [['brush', 1], ['bump', 4], ['hit', 10], ['crash', Infinity]];
export const band = v => BANDS.find(([, top]) => v < top)[0];
// two people (plan 25 C2): bodies give, so the bands sit higher: a walk into someone is a brush (under 3 m/s), a run
// a bump (3-7), a sprint into someone running at you, or a shove, puts one down (7-12), past that a crash
export const PEOPLE = [['brush', 3], ['bump', 7], ['hit', 12], ['crash', Infinity]];
export const bandPeople = v => PEOPLE.find(([, top]) => v < top)[0];

// two bodies along one normal (1-D): velocities along it before (v1, v2: positive = toward +normal), masses, restitution.
// Returns the velocities along the normal after; momentum is kept, the closing speed comes back times e.
export function impulse1D(m1, v1, m2, v2, e = 0.2) {
  const P = m1 * v1 + m2 * v2, M = m1 + m2;
  return [(P - m2 * e * (v1 - v2)) / M, (P - m1 * e * (v2 - v1)) / M];
}

// a body hits a fixed solid (wall, building, tree): only the mover's normal speed changes
export const intoFixed = (vn, e = 0.2) => -vn * e;
