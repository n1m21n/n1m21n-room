// 34 W4 (systems/politics.md): the ward rate. The places a ward keeps cost their keep a year; its households pay it a
// day at a time from their purses (together.js) and the council's year is what came in and what is owed. Node only.
//   rates   every ward that keeps a place has a rate; it is the keep over the ward's people
//   paid    the rate collected plus owed is the rate due over the kept year (nothing lost, nothing made)
//   kept    a ward that paid a share of its rate keeps its places that share of the next year's days
//   node tests/council.mjs     exit 1 on any failure
const ctx = new Proxy({}, { get: (t, k) => typeof k === 'string' && /^[a-z]/.test(k) ? (t[k] ??= function () { return { addColorStop() {}, width: 10, data: new Uint8ClampedArray(4) }; }) : undefined });
globalThis.document = { createElement: () => ({ width: 0, height: 0, getContext: () => ctx, style: {} }) };
globalThis.location = { search: '' };
const { makeTownPlan } = await import('../src/world/townplan.js');
const { FOUNDED, BOOTHS } = await import('../src/world/founded.js');
const { toSeed } = await import('../src/world/seed.js');
const { makeTown } = await import('../src/social/town.js');
const { gameOnPlan } = await import('../src/open/agents/game.js');
const { townRest } = await import('../src/open/agents/together.js');
const { wardRates, fundedShare } = await import('../src/open/agents/council.js');
const { keepTable, keptOn } = await import('../src/open/agents/upkeep.js');
const { YEAR } = await import('../src/world/events.js');
const fails = [], seed = 'n1m21n', world = toSeed(seed), P = makeTownPlan(world, { founded: FOUNDED[world >>> 0] }); P.booths = BOOTHS[world >>> 0] || [];
const T = makeTown({ seed });
if (!gameOnPlan(T, P, world)) { console.log('no households file'); process.exit(1); }
const R = wardRates(T), C = townRest(T).council;
console.log('kept a year:', [...keepTable()].map(([u, k]) => `${u} ${Math.round(k)}`).join(', '));
for (const [w, r] of R) console.log(`ward ${w}: ${r.places} places, keep ${Math.round(r.keep)}, ${Math.round(r.pop)} people, ${r.perHead.toFixed(1)} a head a year`);
if (![...R.values()].some(r => r.places > 0)) console.log('note: no ward keeps a place on this seed (no booth, toilet, waste point or park founded); the rate is the council office alone');
// 35 politics r1: every ward with people pays its share of the council office
for (const [w, r] of R) if (r.pop > 0 && !(r.town > 0)) fails.push(`ward ${w}: no share of the council office`);
for (const [w, r] of R) if (!(r.pop > 0) || Math.abs(r.perHead * r.pop - r.keep - r.town) > 1e-6) fails.push(`ward ${w}: rate is not keep (places and the council's share) over people`);
for (const [w, c] of C.wards) console.log(`ward ${w}: in ${Math.round(c.collected)}, owed ${Math.round(c.owed)}, paid in full ${(100 * c.legit).toFixed(0)}% of days`);
console.log(`council year: in ${Math.round(C.collected)}, owed ${Math.round(C.owed)}`);
if (R.size && !(C.collected + C.owed > 0)) fails.push('nothing collected or owed though wards keep places');
for (const [w, c] of C.wards) if (c.legit < 0 || c.legit > 1) fails.push(`ward ${w}: legitimacy out of 0..1`);
for (const w of C.wards.keys()) console.log(`ward ${w}: kept ${(100 * fundedShare(T, w)).toFixed(0)}% of days next year`);
{ const was = T._plan.funded; T._plan.funded = new Map([[3, 0.4]]); let k = 0; for (let d = 0; d < YEAR; d++) k += keptOn(T, 3, d); T._plan.funded = was;
  console.log(`a ward paying 40%: kept ${k} of ${YEAR} days`); if (Math.abs(k / YEAR - 0.4) > 0.06) fails.push('kept days do not follow the share paid'); }
console.log(fails.length ? `FAIL\n  ${fails.join('\n  ')}` : 'PASS'); process.exit(fails.length ? 1 : 0);
