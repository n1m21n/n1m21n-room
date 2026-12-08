// Mind to body (plan 28): the person at the wheel shapes the driving. No special code per mood: the mind hands the body
// a few numbers. person: mind_lite's PersonState (traits E A N O C, mood valence arousal stress) plus trip { late 0..1,
// km, car, money }. A late, wound-up, low-agreeable driver goes faster, keeps less gap, honks sooner and pushes into
// shared space; a calm, careful one does the opposite. Same seed, same driver.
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
  return { d, rush: r, push: cl(0.7 * r + 0.3 * (1 - A)), honk: 7 - 5 * r * (1 - 0.5 * A), pass: 9 - 5 * r };
}
// does he drive at all? walk under a km unless late or tired; no car or no fuel money walks; a bad enough day stays in
export function chooseMode(person, trip = {}) {
  const M = person.mood || {}, e = person.motives?.energy ?? 0.7, km = trip.km ?? 1;
  if ((M.valence ?? 0.6) < 0.15 && (M.stress ?? 0.2) > 0.8 && !(trip.must)) return 'stay';
  if (!trip.car || (trip.money ?? 1) < 0.05) return km > 6 ? 'stay' : 'walk';
  const walkCost = km * (1.2 - e) + (trip.late || 0) * km * 1.5, driveCost = 0.6 + 0.1 * km;
  return walkCost < driveCost ? 'walk' : 'drive';
}
