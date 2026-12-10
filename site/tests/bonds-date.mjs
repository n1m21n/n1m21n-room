// Bonds r2: a date is one evening for two. Over a week, every outing marked `with` a partner: the partner's own day has
// it too, marked back, at the same place and overlapping hours. Node only.   node tests/bonds-date.mjs
const ctx = new Proxy({}, { get: (t, k) => typeof k === 'string' && /^[a-z]/.test(k) ? (t[k] ??= function () { return { addColorStop() {}, width: 10, data: new Uint8ClampedArray(4) }; }) : undefined });
globalThis.document = { createElement: () => ({ width: 0, height: 0, getContext: () => ctx, style: {} }) };
globalThis.location = { search: '' };
const { makeTownPlan } = await import('../src/world/townplan.js');
const { FOUNDED, BOOTHS } = await import('../src/world/founded.js');
const { toSeed } = await import('../src/world/seed.js');
const { makeTown, isHere } = await import('../src/social/town.js');
const { gameOnPlan } = await import('../src/open/agents/game.js');
const { dayOf } = await import('../src/social/day.js');
const { townRest } = await import('../src/open/agents/together.js');
const { talkOf } = await import('../src/social/talk.js');
const seed = 'n1m21n', world = toSeed(seed), P = makeTownPlan(world, { founded: FOUNDED[world >>> 0] }); P.booths = BOOTHS[world >>> 0] || [];
const T = makeTown({ seed });
if (!gameOnPlan(T, P, world)) { console.log('no households file'); process.exit(1); }
townRest(T);
let walks = 0, venues = 0, both = 0, n = 0; const where = {}; let sample = null;
for (let day = 180; day < 187; day++) for (const p of T.people.filter(isHere)) for (const s of dayOf(T, p, day)) {
  if (s.with == null || /^(to |coming home)/.test(s.act)) continue;
  const walk = /^out (courting|together)$/.test(s.act); walk ? walks++ : venues++; n++;
  if (!walk) where[s.act] = (where[s.act] || 0) + 1;
  const o = dayOf(T, T.people[s.with], day).find(q => q.with === p.id && q.act === s.act && q.t0 < s.t1 && q.t1 > s.t0);
  if (o) { both++; if (!walk && !sample) sample = talkOf(T, p, day, (s.t0 + s.t1) / 2)?.line; }
}
console.log(JSON.stringify({ walks, venues, bothThere: both, of: n, where, sample }));
const bad = !venues || both / n < 0.8;
console.log(bad ? 'FAIL' : 'PASS'); process.exit(bad ? 1 : 0);
