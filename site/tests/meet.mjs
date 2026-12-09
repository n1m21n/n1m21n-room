// START_HERE step 17 (plan 26 D8, town life, from the belonging want): ties who chose the same ground in the sim meet
// there in the game. Node only.
//   chosen    together.js metOn: on the kept days, who went to which ground (a ward park) to meet their ties
//   walked    social/day.js dayOf walks each of them there in the ground's evening hours ('meeting friends')
//   together  ties who chose the same ground the same day are there at the same time (their stays overlap)
//   inside    the ground counts them for occupancy (game.js agentsIn), so its bodies in 3D are those agents
//   node tests/meet.mjs [--days n]      exit 1 on any failure
const ctx = new Proxy({}, { get: (t, k) => typeof k === 'string' && /^[a-z]/.test(k) ? (t[k] ??= function () { return { addColorStop() {}, width: 10, data: new Uint8ClampedArray(4) }; }) : undefined });
globalThis.document = { createElement: () => ({ width: 0, height: 0, getContext: () => ctx, style: {} }) };
globalThis.location = { search: '' };
const { makeTownPlan } = await import('../src/world/townplan.js');
const { FOUNDED, BOOTHS } = await import('../src/world/founded.js');
const { toSeed } = await import('../src/world/seed.js');
const { makeTown, isHere } = await import('../src/social/town.js');
const { gameOnPlan, agentsIn } = await import('../src/open/agents/game.js');
const { dayOf } = await import('../src/social/day.js');
const { ties } = await import('../src/social/graph.js');
const { townRest, metOn } = await import('../src/open/agents/together.js');

const args = process.argv.slice(2), di = args.indexOf('--days'), DAYS = di >= 0 ? +args[di + 1] : 14;
const fails = [];
const seed = 'n1m21n', world = toSeed(seed), P = makeTownPlan(world, { founded: FOUNDED[world >>> 0] }); P.booths = BOOTHS[world >>> 0] || [];
const T = makeTown({ seed });
if (!gameOnPlan(T, P, world)) { console.log('no households file'); process.exit(1); }
townRest(T);
const G = ties(T), count = agentsIn(T);
let chose = 0, walked = 0, pairs = 0, overlap = 0, counted = 0, checks = 0; const grounds = new Set();
for (let day = 180; day < 180 + DAYS; day++) {
  const stay = new Map();
  for (const p of T.people) { if (!isHere(p)) continue; const g = metOn(T, p.id, day); if (!g) continue; chose++; grounds.add(g);
    const s = dayOf(T, p, day).find(x => x.act === 'meeting friends');
    if (s && s.chunk === g) { walked++; stay.set(p.id, s); } }
  for (const [id, s] of stay) for (const [q] of G.get(id) || []) { if (q <= id || !stay.has(q)) continue; const o = stay.get(q);
    if (o.chunk !== s.chunk) continue; pairs++; if (Math.min(s.t1, o.t1) > Math.max(s.t0, o.t0)) overlap++; }
  // the ground counts who is there (occupancy reads this): at the middle of one meeting per ground
  const one = new Map(); for (const s of stay.values()) if (!one.has(s.chunk)) one.set(s.chunk, s);
  for (const [g, s] of one) { checks++; if (g.lot && count({ src: g.lot, type: g.use }, day * 1440 + 60 * (s.t0 + s.t1) / 2) > 0) counted++; }
}
console.log(`places where ties met: ${chose} person-days over ${DAYS} days at ${grounds.size} places; walked there in the game: ${walked}`);
console.log(`ties at the same place the same day: ${pairs} pairs, ${overlap} there together (${(100 * overlap / Math.max(1, pairs)).toFixed(0)}%)`);
console.log(`places that count them for occupancy: ${counted} of ${checks}`);
if (!chose) fails.push('nobody met a tie at a place on the kept days');
if (walked < chose) fails.push(`${chose - walked} met ties at a place but their day does not take them there`);
if (pairs && overlap / pairs < 0.5) fails.push('ties at one place mostly miss each other');
if (checks && counted < checks) fails.push(`${checks - counted} places do not count the people there`);
console.log(fails.length ? `FAIL\n  ${fails.join('\n  ')}` : 'PASS');
process.exit(fails.length ? 1 : 0);
