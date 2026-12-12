import { dm } from '../pow.js';
// Order step 17 (plan 26 D5, weather): the town's one sky. Whether it rains on a day of the year, and how hard, from
// the society's own wet season (society/params.js climate: a dry base chance and a wet-season bump) and one draw on
// (seed, year, day). The agents weigh it before they go out (together.js) and the game shows it (main.js liveRain),
// so a wet day in the sim is a wet street on screen, and an umbrella seen there is one its owner bought in the sim.
import { P } from '../society/params.js';
import { makeRng, hashSeed } from '../sim/rng.js';

const C = P.climate, bump = doy => dm.exp(-0.5 * ((doy - C.wetDoy) / C.wetWidth) ** 2);
// 0 = dry, else how hard it rains that day (0.25 a drizzle .. 1 a downpour), the same law as society.js climate()
export function rainOn(seed, year, doy) {
  const r = makeRng(hashSeed('sky', seed, year, doy)), b = bump(doy), wet = C.wetBase + (C.wetPeak - C.wetBase) * b;
  return r.next() < wet ? Math.min(1, 0.25 + 0.75 * dm.pow(r.next(), 1.6) * (1 + 0.6 * b)) : 0;
}
