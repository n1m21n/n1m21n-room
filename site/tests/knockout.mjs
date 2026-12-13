// 35 C, rule 4 (34-direction.md §6): the knock-out test. Shut the town's busiest grocer (the one most homes walk to)
// and measure how far it spreads: which systems change, and by how much. A system that does not move when it should
// is a missing link; one that moves when it should not is a hidden one.
//   homes    the homes that walked there now walk somewhere else, further (space)
//   dogs     its dogs move with the scraps to the grocers those homes now use (animals)
//   boards   the other grocers' boards count the homes that came to them (media)
//   paper    the shop's shutting is printed (media, markets)
//   node tests/knockout.mjs [seed]     prints the spread; exit 1 if a system that must move does not
const ctx = new Proxy({}, { get: (t, k) => typeof k === 'string' && /^[a-z]/.test(k) ? (t[k] ??= function () { return { addColorStop() {}, width: 10, data: new Uint8ClampedArray(4) }; }) : undefined });
globalThis.document = { createElement: () => ({ width: 0, height: 0, getContext: () => ctx, style: {} }) };
globalThis.location = { search: '' };
const { makeTownPlan, unfound } = await import('../src/world/townplan.js');
const { FOUNDED, BOOTHS } = await import('../src/world/founded.js');
const { toSeed } = await import('../src/world/seed.js');
const { makeTown } = await import('../src/social/town.js');
const { gameOnPlan } = await import('../src/open/agents/game.js');
const { nearestPlace } = await import('../src/open/agents/reach.js');
const { strays } = await import('../src/open/agents/strays.js');
const { boardLines } = await import('../src/world/priceboard.js');
const { notice, edition } = await import('../src/open/agents/paper.js');
const { SELL } = await import('../src/open/agents/found.js');
const seed = process.argv[2] || 'n1m21n', world = toSeed(seed), P = makeTownPlan(world, { founded: FOUNDED[world >>> 0] }); P.booths = BOOTHS[world >>> 0] || [];
const T = makeTown({ seed });
if (!gameOnPlan(T, P, world)) { console.log('no households file'); process.exit(1); }
const W = T._plan, lots = W.plan.lots, homes = lots.filter(L => L.people > 0 && L.era <= T.year && L.use !== SELL.use);
const look = () => {
  const to = new Map(), m = new Map(); for (const L of homes) { const g = nearestPlace(T, SELL.use, L); to.set(L, g?.lot || null); }
  const dogs = new Map(); for (const d of strays(T)) dogs.set(d.site, (dogs.get(d.site) || 0) + 1);
  const boards = new Map(); for (const s of new Set(to.values())) if (s) boards.set(s, +boardLines(T, s).find(l => / shops? here$/.test(l[1]))[1].split(' ')[0]);   // the homes line (the board has gained price lines above it)
  return { to, dogs, boards, n: strays(T).length };
};
const pct = (a, q) => { const s = [...a].sort((x, y) => x - y); return s.length ? s[Math.floor(q * (s.length - 1))] : 0; };
const before = look();
const use = new Map(); for (const s of before.to.values()) if (s) use.set(s, (use.get(s) || 0) + 1);
const [shut, nHomes] = [...use].sort((a, b) => b[1] - a[1])[0];
console.log(`shut: the ${SELL.use} on lot ${lots.indexOf(shut)} (ward ${shut.ward}), walked to by ${nHomes} of ${homes.length} home lots, ${before.dogs.get(shut) || 0} dogs`);
const walkM = (L, s) => { const g = nearestPlace(T, SELL.use, L); return g && g.lot === s ? Math.hypot(g.x - L.x, g.z - L.z) : null; };
const was = new Map(); for (const [L, s] of before.to) if (s === shut) was.set(L, Math.hypot(shut.x - L.x, shut.z - L.z));
unfound(shut); (W.plan.founded ||= []).push({ close: true, lot: lots.indexOf(shut), year: T.year }); notice(W.plan, { close: true, lot: lots.indexOf(shut), year: T.year, use: SELL.use, ward: shut.ward });
W.strays = null; W.boards = null;
const after = look(), fails = [];
// space: where those homes go now, and how much further (straight line from home to shop, before and after)
const moved = new Map(), further = [];
for (const [L, d0] of was) { const s = after.to.get(L); if (!s) continue; moved.set(s, (moved.get(s) || 0) + 1); further.push(Math.hypot(s.x - L.x, s.z - L.z) - d0); }
console.log(`space: ${was.size} home lots now walk to ${moved.size} other grocers; further by p10 ${pct(further, 0.1).toFixed(0)} m, median ${pct(further, 0.5).toFixed(0)} m, p90 ${pct(further, 0.9).toFixed(0)} m`);
if (!moved.size) fails.push('space: no home found another grocer');
// animals: dogs at the shut site go, the receiving sites gain
const gain = [...moved.keys()].map(s => (after.dogs.get(s) || 0) - (before.dogs.get(s) || 0));
console.log(`animals: ${after.dogs.get(shut) || 0} dogs left at the shut site (was ${before.dogs.get(shut) || 0}); town ${before.n} → ${after.n}; receiving sites gained ${gain.reduce((a, b) => a + b, 0)} (per site p10 ${pct(gain, 0.1)}, median ${pct(gain, 0.5)}, p90 ${pct(gain, 0.9)})`);
if (after.dogs.get(shut)) fails.push('animals: dogs still keep to a shut grocer');
if ((before.dogs.get(shut) || 0) > 1 && !(gain.reduce((a, b) => a + b, 0) > 0)) fails.push('animals: the dogs did not follow the scraps');
// media: boards and paper
const bgain = [...moved.keys()].map(s => (after.boards.get(s) || 0) - (before.boards.get(s) || 0));
console.log(`media: the receiving boards count ${bgain.reduce((a, b) => a + b, 0)} more homes (per board median ${pct(bgain, 0.5)}, max ${pct(bgain, 1)})`);
const ed = edition(T, 100).map(l => l[1]).join(' · '); console.log(`media: paper reads "${ed.slice(0, 160)}"`);
if (!(bgain.reduce((a, b) => a + b, 0) > 0)) fails.push('media: no board counted the homes that moved');
if (!/shut/.test(ed)) fails.push('media: the paper did not print the shutting');
console.log(`not reached (open links): purses (food costs the same anywhere: no price by shop), sick days (no walk-to-shop strain), mood (no worry from a longer walk)`);
console.log(fails.length ? `FAIL\n  ${fails.join('\n  ')}` : 'PASS'); process.exit(fails.length ? 1 : 0);
