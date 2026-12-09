// START_HERE step 17 (plan 26 D5, weather): one sky for the sim and the game, rain the agents weigh, umbrellas they buy.
// Node only (the play gate play/states.mjs needs a browser: ask the owner first).
//   sky       the game's rain (main.js liveRain) and the agents' rain are one function (sky.js rainOn)
//   walkers   people out on wet days against dry days, in the game's town (together.js outOn, sitsOutOn) and on its
//             streets at noon (social/day.js crowdAt): plan 26 asks for 40% fewer walkers in rain
//   umbrellas umbrellaOn only on a wet day, only for someone out, only for someone who owns one; plan 26 asks that at
//             least 60% of walkers out in rain have one up
//   body      the crowd kit draws an umbrella for a person carrying one
//   node tests/rain.mjs      exit 1 on any failure
import { readFileSync } from 'node:fs';
const ctx = new Proxy({}, { get: (t, k) => typeof k === 'string' && /^[a-z]/.test(k) ? (t[k] ??= function () { return { addColorStop() {}, width: 10, data: new Uint8ClampedArray(4) }; }) : undefined });
globalThis.document = { createElement: () => ({ width: 0, height: 0, getContext: () => ctx, style: {} }) };
globalThis.location = { search: '' };
const { makeTownPlan } = await import('../src/world/townplan.js');
const { FOUNDED, BOOTHS } = await import('../src/world/founded.js');
const { toSeed } = await import('../src/world/seed.js');
const { makeTown, isHere } = await import('../src/social/town.js');
const { gameOnPlan } = await import('../src/open/agents/game.js');
const { crowdAt } = await import('../src/social/day.js');
const { townRest, outOn, sitsOutOn, umbrellaOn, umbrellaOf } = await import('../src/open/agents/together.js');
const { rainOn } = await import('../src/world/sky.js');
const { genPerson } = await import('../src/crowd.js');

const fails = [];
const seed = 'n1m21n', world = toSeed(seed), P = makeTownPlan(world, { founded: FOUNDED[world >>> 0] }); P.booths = BOOTHS[world >>> 0] || [];
const T = makeTown({ seed });
if (!gameOnPlan(T, P, world)) { console.log('no households file'); process.exit(1); }
townRest(T);

// ---- one sky
const main = readFileSync(new URL('../src/open/main.js', import.meta.url), 'utf8');
if (!/rainOn\(TOWN\.seed, TOWN\.year, day % 365\)/.test(main)) fails.push('main.js liveRain does not read sky.js rainOn');
const wetDays = []; for (let d = 0; d < 365; d++) if (rainOn(T.seed, T.year, d)) wetDays.push(d);
console.log(`sky: ${wetDays.length} wet days of 365 in ${T.year}`);
if (wetDays.length < 20 || wetDays.length > 200) fails.push(`wet days ${wetDays.length}: not a town's year`);

// ---- the year, person by person
const adults = T.people.filter(p => isHere(p) && T.year - p.born >= 15);
const tally = { wet: [0, 0], dry: [0, 0] }; let umbOut = 0, outWet = 0, bad = 0;
for (let d = 0; d < 365; d++) { const w = rainOn(T.seed, T.year, d) > 0, k = w ? 'wet' : 'dry';
  for (const p of adults) { const o = outOn(T, p.id, d), s = sitsOutOn(T, p.id, d), u = umbrellaOn(T, p.id, d); if (o == null) continue;
    tally[k][0] += o || s ? 1 : 0; tally[k][1]++;
    if (w && (o || s)) { outWet++; umbOut += !!u; }
    if (u && (!w || !(o || s))) bad++; } }
const wo = tally.wet[0] / tally.wet[1], dz = tally.dry[0] / tally.dry[1];
console.log(`out (a place or their street): ${(100 * wo).toFixed(1)}% on wet days, ${(100 * dz).toFixed(1)}% on dry (${(100 * (wo / dz - 1)).toFixed(0)}%; plan 26: -40%)`);
console.log(`under an umbrella: ${(100 * umbOut / Math.max(1, outWet)).toFixed(0)}% of those out in rain (plan 26: 60%); ${adults.filter(p => umbrellaOf(T, p.id)).length} of ${adults.length} adults own one`);
if (bad) fails.push(`${bad} umbrella-days on a dry day or with nobody out`);
if (!(wo < dz)) fails.push('no fewer people out in rain than on a dry day');
if (wo / dz > 0.6) console.log('  short of plan 26 (-40%): reported, not tuned');
if (umbOut / Math.max(1, outWet) < 0.6) console.log('  short of plan 26 (60% umbrellas): reported, not tuned');

// ---- the game's streets at noon, a wet week day against a dry one
const near = (d, want) => { for (let k = 0; k < 365; k++) { const x = (d + k) % 365; if ((rainOn(T.seed, T.year, x) > 0) === want && x % 7 < 5) return x; } return null; };
const dW = near(180, true), dD = near(dW ?? 180, false);
if (dW != null && dD != null) {
  const on = d => crowdAt(T, d, 12.125).street, cw = on(dW), cd = on(dD), up = cw.filter(q => umbrellaOn(T, q.id, dW)).length;
  console.log(`streets at noon: ${cd.length} people on dry day ${dD}, ${cw.length} on wet day ${dW} (${(100 * (cw.length / Math.max(1, cd.length) - 1)).toFixed(0)}%), ${up} with an umbrella up`);
  if (cw.length > cd.length) console.log('  (one day pair: the year above is the measure)');
}

// ---- the body
const g = genPerson(7, { style: 'everyday', carry: 'umbrella' });
if (g.carry !== 'umbrella') fails.push('crowd kit dropped the umbrella');
const crowdSrc = readFileSync(new URL('../src/crowd.js', import.meta.url), 'utf8');
if (!/P\.carry === 'umbrella'/.test(crowdSrc)) fails.push('crowd kit draws no umbrella');

console.log(fails.length ? `FAIL\n  ${fails.join('\n  ')}` : 'PASS');
process.exit(fails.length ? 1 : 0);
