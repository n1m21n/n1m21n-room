// Mind to body (plan 28): the person at the wheel shapes the driving. No special code per mood: the mind hands the body
// a few numbers. person: mind_lite's PersonState (traits E A N O C, mood valence arousal stress) plus trip { late 0..1,
// km, car, money }. A late, wound-up, low-agreeable driver goes faster, keeps less gap, honks sooner and pushes into
// shared space; a calm, careful one does the opposite. Same seed, same driver.
import { BANDS } from '../contact.js';
import { MARGIN } from './space.js';
import { joltLine } from './jolt.js';
import { purse, gap, FOOD_SHARE } from './purse.js';
import { news } from './paper.js';
import { paperOn } from './together.js';
import { strays } from './strays.js';
import { homeOf, nearestPlace } from './reach.js';
import { SELL } from './found.js';
import { keepOf, keptWhy } from './upkeep.js';
import { owesRate, rateDue } from './council.js';
import { ROOMS, roomsOf } from '../../world/fabric.js';
import { swing } from '../../settings.js';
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
  // 35 A (mind -> play): how far a temper runs from the town's middle follows the mind slider (settings.js)
  const anger = swing('mind', level * (1.5 - (traits.A ?? 0.5)) * (0.5 + (traits.N ?? 0.5)), level);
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

// 35 A (mind -> money): what the household's year does to the mind of each in it (mind_lite econ hooks, which nothing
// fed before). Stress is the share of the year's need it is short (purse.js gap); hunger starts only once the other
// spending is cut away, since food is the last thing a short household gives up (Engel's law: the food share rises as
// means fall), so the food goes short by what the gap takes past the rest of the spending.
export function econOf(T, h) {
  const P = h && purse(T, h); if (!P) return null;
  const g = gap(P.have, P.need);
  return { stress: g, hunger: Math.max(0, (g - (1 - FOOD_SHARE)) / FOOD_SHARE), cold: 0 };
}

// 35 A (mind -> media): what someone who had the paper this morning (together.js paperOn) takes to heart from it
// (paper.js news): their own ward named for falling short on its rate, a shop of their ward shut this year, or people
// knocked down in the street yesterday. Read on the person card as a worry (main.js); null for a non-reader
export function newsOf(T, p, day) {
  if (!p || !paperOn(T, p.id, day)) return null;
  const N = news(T, day), ward = T._plan?.E.H.get(p.hh)?.lot?.ward; if (!N) return null;
  if (N.rates && N.rates.ward === ward) return `the paper says our ward paid ${Math.round(N.rates.rates * 100)}% of its rates`;
  const shut = N.shops.find(n => n.close && n.ward === ward); if (shut) return `the paper says the ${shut.use} in our ward shut`;
  if (N.knocks?.down) return `${N.knocks.down} knocked down in the street, the paper says`;
  return null;
}

// 35 A (mind -> animals): the dogs a person sees at their own grocer when they shop (strays.js keeps them to the grocer
// the homes walk to); read on the person card after their worries (main.js). null where none lie up there
export function dogsSeen(T, p) {
  const home = homeOf(T, p), g = home && nearestPlace(T, SELL.use, home); if (!g) return null;
  const n = strays(T).filter(d => d.site === g.lot).length;
  return n ? `${n} dog${n > 1 ? 's' : ''} lie up by the ${SELL.use} we use` : null;
}

// 35 A (mind -> municipal): a kept place of their own ward (a park, a toilet, a booth) left shut today because the ward's
// rate fell short last year (upkeep.js keptOn); read on the person card among their worries (main.js)
export function shutSeen(T, p, day) {
  const ward = T._plan?.E.H.get(p.hh)?.lot?.ward; if (ward == null) return null;
  const plan = T._plan.plan, L = plan.lots.find(L => L.ward === ward && L.era <= T.year && keepOf(L.use) > 0);
  const use = L?.use || ((plan.booths || []).some(b => b.ward === ward && b.year <= T.year) ? 'booth' : null);
  const why = use && keptWhy(T, ward, day, use); if (!why) return null;
  const cause = { sick: 'its hand is off sick', rain: 'its hand is rained off', mend: 'the money went on mending the street', rate: 'the rate fell short' }[why];
  return use === 'booth' ? `the street phone in our ward is cut off today: ${cause}` : `the ${use} in our ward is shut today: ${cause}`;
}

// 35 A (mind -> politics): a household behind on its ward rate (council.js owesRate, carried from the years it could not
// pay) carries it as a worry: how many months of rate it owes (or only that it is behind, under a month). On the person card (main.js), after their own concerns
export function owedSeen(T, p) {
  const h = T.hh?.get(p.hh), owed = h ? owesRate(T, h.id) : 0; if (!(owed > 0)) return null;
  const n = [...h.members].filter(i => T.people[i] && T.people[i].died == null && T.people[i].left == null).length || 1;
  const month = rateDue(T, h.id, n) * 30; if (!(month > 0)) return 'we are behind on the ward rate';
  const m = Math.round(owed / month);
  return m >= 1 ? `we owe the ward ${m} month${m > 1 ? 's' : ''} of rate` : 'we are behind on the ward rate';
}

// 35 A (mind -> buildings): a household packed into its flat worries about it. Rooms from the flat's floor area by the
// band it was built in (world/fabric.js roomsOf): ROOMS.share of it is living rooms (the rest kitchen, bath, stair) of at
// least ROOMS.m2 each (the building code's least habitable room). Over ROOMS.over to a room they feel it: a felt mark,
// below UN-Habitat's more-than-three (severe), which no household of this town reaches (the most is six in a two-room core flat).
export { ROOMS, roomsOf };                                            // the rooms themselves are world/fabric.js's
export function crowdSeen(T, p) {
  const h = T.hh?.get(p.hh); if (!h) return null;
  const rooms = roomsOf(T, h); if (!rooms) return null;
  const n = [...h.members].filter(i => T.people[i] && T.people[i].died == null && T.people[i].left == null).length;
  return n / rooms > ROOMS.over ? `${n} of us in ${rooms === 1 ? 'one room' : rooms + ' rooms'}` : null;
}
