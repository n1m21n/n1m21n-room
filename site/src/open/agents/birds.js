import { dm, pw } from '../../pow.js';
// 35 Nature (life): the town's street birds (research/open-world/systems/nature.md). Until now they were only heard.
// They live off the same scraps as the dogs (strays.js): what falls on the walk in front of the grocers the town's people
// founded. How many a grocer keeps is the food that falls there over the energy one bird burns in a day, so a busy
// grocer on a street of full purses has a flock and a quiet one a few. Their day is the dogs' law (laws.js cost):
// hunger built over the hours since they last ate, against being out in the sun's heat and the rain; they feed only by
// day and only while the grocer is open; at night, and while it pours, they sit up in the trees (the 3D side finds the
// tree: main.js birdsNear). Each bird has its own nerve, so a flock does not come down as one.
// Fright: a bird takes off when what comes at it would reach it in less time than it keeps in hand (WARY.s, its nerve,
// less when hungry): a walker is let nearer than a runner, a car on the walk sends them up from far off.
//   birds(T)                       -> [{ id, site, ward, x, z, nerve }]   each with its grocer and its spot on the walk
//   birdAt(T, b, doy, hour)        -> { x, z, act: 'feed' | 'rest' | 'shelter' | 'roost', hunger }
//   flushAt(b, hunger, speed)      -> m: how near a body at that closing speed (m/s) comes before the bird flies
import { cost } from './laws.js';
import { strays } from './strays.js';
import { rainOn } from '../../world/sky.js';
import { sunrise, sunset, Y0 } from '../../world/events.js';
import { spansOn } from '../../world/hours.js';
import { KCAL } from '../../social/econ/goods.js';
import { frontWalk, STAND_ALONG, WALK, KERB } from '../../world/frontage.js';

// a street bird of the pigeon and crow kind: 250-400 g
export const BIRD = { g: 300 };
// energy a free-living bird burns in a day (Nagy 1987, field metabolic rate across birds): kJ = 10.5 x grams^0.681
export const FMR = { a: 10.5, b: 0.681, kJ: 4.184 };
// the share of a grocer's food that falls where birds can take it (spilt grain, split bags, trimmings swept out) [est]
export const SPILL = 0.005;
// fright: the seconds of warning a bird keeps against a body coming at it, at least a walker's speed; its nerve spreads
// that either side; a hungry bird keeps up to half as much (checked afterwards against urban flight distances: a walker
// at 1.4 m/s puts them up at about 5.6 m, against 5.9 m measured for urban birds, Diaz et al. 2024 / PMC11461048)
export const WARY = { s: 4, walk: 1.4, nerve: 0.5, hungry: 0.5 };
// a bird is fully hungry after this many hours awake without food [est: small birds feed in bouts through the day]
export const FAST = 12;
// where a flock pecks: along the grocer's walk either side of its door, up to `along` m past the gate stand, across the
// walk's middle
export const PECK = { along: 4, into: [0.15, 0.85] };
const hash = (...a) => { let h = 2166136261; for (const v of a) h = Math.imul(h ^ (v | 0), 16777619); return (h >>> 0) / 4294967296; };
const birdKcal = () => FMR.a * pw(BIRD.g, FMR.b) / FMR.kJ;

export function birds(T) {
  const W = T._plan; if (!W) return [];
  if (W.birds?.year === T.year) return W.birds.list;
  strays(T);
  const S = W.strays, list = [];
  if (S?.sites) S.sites.forEach((s, i) => {
    // the food a grocer's people eat in a day (an adult's week of energy over seven days, a head), the share of it spilt
    const want = S.fed[i] * KCAL.adult / 7 * SPILL / birdKcal(), n = Math.floor(want) + (hash(s.x, s.z, T.year, 9) < want % 1 ? 1 : 0);
    for (let k = 0; k < n; k++) {
      const side = hash(s.x, s.z, k, 11) < 0.5 ? -1 : 1, into = (WALK - KERB) * (PECK.into[0] + (PECK.into[1] - PECK.into[0]) * hash(s.x, s.z, k, 12));
      const w = frontWalk(W.plan.roads, s, { along: side * (STAND_ALONG + PECK.along * hash(s.x, s.z, k, 13)), into });
      const a = 2 * Math.PI * hash(s.x, s.z, k, 14), rr = 2 + 3 * hash(s.x, s.z, k, 15);
      list.push({ id: list.length, site: s, ward: s.ward, x: w ? w.x : s.x + rr * dm.cos(a), z: w ? w.z : s.z + rr * dm.sin(a), nerve: 1 + WARY.nerve * (2 * hash(s.x, s.z, k, 16) - 1) });
    }
  });
  W.birds = { year: T.year, list };
  return list;
}

// how hot it is out in the open: the sun's height through the day (as the dogs feel it, strays.js)
const sunUp = (doy, h) => { const r = sunrise(doy), s = sunset(doy); return h <= r || h >= s ? 0 : dm.sin(Math.PI * (h - r) / (s - r)); };

export function birdAt(T, b, doy, hour) {
  const year = T.year ?? Y0, r = sunrise(doy), s = sunset(doy);
  if (hour < r || hour >= s) return { x: b.x, z: b.z, act: 'roost', hunger: 1 };
  const open = (() => { try { return spansOn(b.site.use, year, doy).spans; } catch { return []; } })(), wet = rainOn(T.seed, year, doy);
  // from first light: it wakes hungry from the night and eats in bouts while there is food and going hungry weighs more
  // than the heat and the wet (the same law the dogs choose by)
  let since = FAST, act = 'rest';
  for (let h = Math.floor(r); h <= Math.floor(hour); h++) {
    const food = open.some(([a, c]) => h + 0.5 > a && h + 0.5 < c), hunger = Math.min(1, since / FAST), out = Math.min(1, sunUp(doy, h + 0.5) + wet);
    if (food && hunger > 0 && cost(hunger) * b.nerve >= cost(out)) { act = 'feed'; since = 0; } else { act = wet > 0 ? 'shelter' : 'rest'; since++; }
  }
  return { x: b.x, z: b.z, act, hunger: Math.min(1, since / FAST) };
}

export const flushAt = (b, hunger, speed) => Math.max(speed, WARY.walk) * WARY.s * b.nerve * (1 - WARY.hungry * hunger);
