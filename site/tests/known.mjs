// 35 B, rule 7 (34-direction.md §6): nobody sees the whole map. Checks on the plan town that what each household knows
// (open/agents/known.js) is partial, comes from where it says, and changes what people do:
//   partial   no household knows every clinic; the median knows fewer than half
//   sourced   every known place is walked (within NEAR), told (a tied household walks past it), read (own ward, takes the
//             paper) or asked (and then it is the only one)
//   matters   some households go to a clinic that is not the nearest on the map (they do not know the nearer one)
//   grows     the told places come only from ties: with ties emptied, no place is told
//   node tests/known.mjs [seed]     exit 1 on any failure
const ctx = new Proxy({}, { get: (t, k) => typeof k === 'string' && /^[a-z]/.test(k) ? (t[k] ??= function () { return { addColorStop() {}, width: 10, data: new Uint8ClampedArray(4) }; }) : undefined });
globalThis.document = { createElement: () => ({ width: 0, height: 0, getContext: () => ctx, style: {} }) };
globalThis.location = { search: '' };
const { makeTownPlan } = await import('../src/world/townplan.js');
const { FOUNDED, BOOTHS } = await import('../src/world/founded.js');
const { toSeed } = await import('../src/world/seed.js');
const { makeTown, isHere } = await import('../src/social/town.js');
const { gameOnPlan } = await import('../src/open/agents/game.js');
const K = await import('../src/open/agents/known.js');
const R = await import('../src/open/agents/reach.js');
const seed = process.argv[2] || 'n1m21n', world = toSeed(seed), P = makeTownPlan(world, { founded: FOUNDED[world >>> 0] }); P.booths = BOOTHS[world >>> 0] || [];
const T = makeTown({ seed });
if (!gameOnPlan(T, P, world)) { console.log('no households file'); process.exit(1); }
const fails = [], use = 'clinic', all = R.placesNow(T, use).length;
const reps = [...T.hh.values()].map(h => [...h.members].map(i => T.people[i]).find(isHere)).filter(p => p && R.homeOf(T, p));
let full = 0, bad = 0, notNear = 0, extra = []; const sizes = [], how = {};
for (const p of reps) {
  const L = K.knownPlaces(T, use, p); sizes.push(L.length); if (L.length >= all) full++;
  for (const k of L) { how[k.how] = (how[k.how] || 0) + 1;
    if (k.how === 'walked' && k.m > K.NEAR.m + 1) bad++;
    if (k.how === 'asked' && L.length !== 1) bad++; }
  const n = R.nearestPlace(T, use, R.homeOf(T, p)), k = L[0];
  if (k && n && k.place !== n) { notNear++; extra.push(k.m - R.walkHours(R.homeOf(T, p), n) * R.WALK * 3600); }
}
sizes.sort((a, b) => a - b); extra.sort((a, b) => a - b);
const med = sizes[sizes.length >> 1];
console.log(`${use}s ${all}, households ${reps.length}: knows median ${med} (p90 ${sizes[sizes.length * 0.9 | 0]}), all of them ${full}; how ${JSON.stringify(how)}`);
console.log(`not at the nearest on the map: ${notNear} households, a median ${extra[extra.length >> 1]?.toFixed(0)} m further`);
if (full) fails.push(`${full} households know every ${use}`);
if (med >= all / 2) fails.push(`median knows ${med} of ${all}`);
if (bad) fails.push(`${bad} known places break their source rule`);
if (!notNear) fails.push('everyone still goes to the nearest: the map changes nothing');
// grows: empty every tie and ask again (a new year's cache)
T._plan.known = null; const G = new Map(); T.year += 1; T._plan.known = { year: T.year, sig: (T._plan.plan.founded || []).length, by: new Map(), G };
const told = reps.reduce((s, p) => s + K.knownPlaces(T, use, p).filter(k => k.how === 'told').length, 0);
console.log(`with no ties: ${told} places told`);
if (told) fails.push(`${told} places told with no ties`);
console.log(fails.length ? 'FAIL\n  ' + fails.join('\n  ') : 'PASS'); process.exit(fails.length ? 1 : 0);
