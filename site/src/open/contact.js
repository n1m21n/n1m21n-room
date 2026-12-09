// Plan 25 · contact: one model for every touch (research/open-world/25-contact.md). Every moving thing is a body with a
// kind, a mass, a shape and a velocity; when two touch, the closing speed along the contact normal and the mass share
// give one impulse, and the response comes from a band picked by the closing speed, not from the pair.
// Pure functions: no scene, no state (main.js and townlife.js own the bodies).
import { STRAY } from './agents/strays.js';
import { rainOn } from '../world/sky.js';

// kg: real kerb weights (a kei car 800, a saloon 1250, an SUV 1900; a scooter 110 + rider; a person 70)
export const MASS = {
  person: 70, bicycle: 90, cycle: 90, scooter: 180, motorbike: 230, moped: 160,
  kei: 820, hatch: 1050, sedan: 1250, taxi: 1250, wagon: 1350, coupe: 1350, suv: 1900, pickup: 2000, van: 1800,
  auto: 520, pedicab: 150, tempo: 1600, lorry: 9000, tanker: 11000, tractor: 2600, bus: 11000, car: 1250,
};
// 34 W14 (physics -> animals): a town dog weighs what the strays file says a street dog weighs (read on use: that file
// imports this one)
export const massOf = kind => kind === 'dog' ? STRAY.kg : MASS[kind] ?? 1250;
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
