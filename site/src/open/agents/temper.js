// Mind to body (plan 28): the person at the wheel shapes the driving. No special code per mood: the mind hands the body
// a few numbers. person: mind_lite's PersonState (traits E A N O C, mood valence arousal stress) plus trip { late 0..1,
// km, car, money }. A late, wound-up, low-agreeable driver goes faster, keeps less gap, honks sooner and pushes into
// shared space; a calm, careful one does the opposite. Same seed, same driver.
import { BANDS } from '../contact.js';
import { MARGIN } from './space.js';
import { joltLine } from './jolt.js';
const cl = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));

export function rushOf(person, trip = {}) {
  const T = person.traits || {}, M = person.mood || {};
  return cl(0.45 * (trip.late || 0) + 0.25 * (M.arousal ?? 0.5) + 0.25 * (M.stress ?? 0.2) + 0.15 * (1 - (T.C ?? 0.5)) - 0.15 * ((M.valence ?? 0.6) - 0.5) - 0.1);
}
// base: an IDM driver (traffic.js driverOf). Returns a new driver plus push (claims), honk and pass waits in seconds
export function driveKnobs(base, person, trip = {}) {
  const r = rushOf(person, trip), A = person.traits?.A ?? 0.5, tired = 1 - (person.motives?.energy ?? 0.7);
  const d = { ...base };
  d.v0 = base.v0 * (0.85 + 0.35 * r - 0.1 * tired);
  d.T = base.T * (1.25 - 0.5 * r + 0.2 * tired);
  d.s0 = base.s0 * (1.2 - 0.45 * r);
  d.a = base.a * (0.85 + 0.4 * r);
  // 34 W11 (mind -> space): the clearance kept round the car in shared space, the space rule's margin widened up to a fifth for a calm,
  // careful driver and narrowed as much for one in a rush (the rush that shortens s0 above). Wider swings gridlock
  // the lab junction (tests/lab/cases/space.mjs: 0.6-1.4x stood cars 102 s)
  const margin = MARGIN * (1.2 - 0.4 * r);
  return { d, rush: r, push: cl(0.7 * r + 0.3 * (1 - A)), honk: 7 - 5 * r * (1 - 0.5 * A), pass: 9 - 5 * r, margin };
}
// does he drive at all? walk under a km unless late or tired; no car or no fuel money walks; a bad enough day stays in
export function chooseMode(person, trip = {}) {
  const M = person.mood || {}, e = person.motives?.energy ?? 0.7, km = trip.km ?? 1;
  if ((M.valence ?? 0.6) < 0.15 && (M.stress ?? 0.2) > 0.8 && !(trip.must)) return 'stay';
  if (!trip.car || (trip.money ?? 1) < 0.05) return km > 6 ? 'stay' : 'walk';
  const walkCost = km * (1.2 - e) + (trip.late || 0) * km * 1.5, driveCost = 0.6 + 0.1 * km;
  return walkCost < driveCost ? 'walk' : 'drive';
}

// 34 W10 · mind <- physics: how a person takes a knock. The harder the contact (its band on contact.js's own scale,
// brush to crash), the more it provokes; low agreeableness and high neuroticism turn provocation into anger (Big Five:
// trait anger and reactive aggression run with low A and high N; Bettencourt et al. 2006, Psychological Bulletin 132,
// meta-analysis of personality and aggression under provocation). A fright they still feel (jolt.js) outweighs anger.
//   takeContact(traits, band, fear) -> 'shrug' | 'complain' | 'shout' | 'shaken'
//   knockLine(traits, j)            -> what they say to him while the knock is fresh (then jolt.js's own lines)
export const ANGER = { complain: 0.15, shout: 0.45 };
export function takeContact(traits = {}, band = 'bump', fear = 0) {
  const i = BANDS.findIndex(([b]) => b === band), level = Math.max(0, i) / (BANDS.length - 1);
  if (fear > 0.5 && level > 0.5) return 'shaken';
  const anger = level * (1.5 - (traits.A ?? 0.5)) * (0.5 + (traits.N ?? 0.5));
  return anger > ANGER.shout ? 'shout' : anger > ANGER.complain ? 'complain' : 'shrug';
}
const LINES = {
  shrug: { low: 'Oh, sorry, my fault.', high: 'I am all right. Go on.' },
  complain: { low: 'Hey! Watch where you are going.', high: 'You knocked me down. Be careful!' },
  shout: { low: 'Are you blind? You walked right into me!', high: 'You flattened me! What is wrong with you?' },
  shaken: { low: 'Give me a moment, that gave me a fright.', high: 'I... I cannot get up yet. That was bad.' },
};
export function knockLine(traits, j) {
  if (!j) return null;
  if (j.since >= 10) return joltLine(j);
  const act = takeContact(traits, j.band, j.fear), hard = j.band !== 'brush' && j.band !== 'bump';
  return LINES[act][hard ? 'high' : 'low'];
}
