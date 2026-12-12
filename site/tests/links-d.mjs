const ctx = new Proxy({}, { get: (t, k) => typeof k === 'string' && /^[a-z]/.test(k) ? (t[k] ??= function () { return { addColorStop() {}, width: 10, data: new Uint8ClampedArray(4) }; }) : undefined });
// links batch 4, 2026-12-12: bonds -> markets, space. A household knows a place a tied household goes to (known.js "told"),
// so who is tied to whom changes where people shop and take the sick.   node tests/links-d.mjs   exit 1 on any failure
const { makeTownPlan } = await import('../src/world/townplan.js');
const { FOUNDED, BOOTHS } = await import('../src/world/founded.js');
const { toSeed } = await import('../src/world/seed.js');
const { makeTown, isHere } = await import('../src/social/town.js');
const { gameOnPlan } = await import('../src/open/agents/game.js');
const K = await import('../src/open/agents/known.js');
const TO = await import('../src/open/agents/together.js');
const CL = await import('../src/open/agents/clinic.js');
const { ties } = await import('../src/social/graph.js');
const seed = 'n1m21n', world = toSeed(seed), P = makeTownPlan(world, { founded: FOUNDED[world >>> 0] }); P.booths = BOOTHS[world >>> 0] || [];
const T = makeTown({ seed }); if (!gameOnPlan(T, P, world)) { console.log('no households file'); process.exit(1); }
TO.townRest(T); CL.townSick(T); T._ties = { year: T.year, G: ties(T) };
const here = T.people.filter(p => isHere(p)), fails = [];
for (const use of ['grocer', 'clinic']) {
  const how = {}; let n = 0;
  for (const p of here.filter((_, i) => i % 3 === 0)) { const k = K.knownPlaces(T, use, p); for (const q of k) { how[q.how] = (how[q.how] || 0) + 1; n++; } }
  const told = how.told || 0;
  console.log(`known ${use.padEnd(7)} ${n} places known: ${Object.entries(how).map(([h, c]) => h + ' ' + c).join(', ')}`);
  if (!(told > 0)) fails.push(use);
}
console.log(fails.length ? `FAIL ${fails.join(', ')}` : 'PASS');
process.exit(fails.length ? 1 : 0);
