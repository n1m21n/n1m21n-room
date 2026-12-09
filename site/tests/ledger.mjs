// 35 C, rule 3 (34-direction.md §6): the council's books. Money in = money out + money held, ward by ward.
// The sim's households are a sample of the plan's people (the plan's lots hold the whole town; gameOnPlan seats a
// household file on them), so each household's rate stands for its ward's share: in = collected x (ward's people /
// ward's people in the sim). Out is what the kept places cost on the days the rate paid for (keep x fundedShare).
//   due     collected + owed, scaled to the ward, is the ward's keep (nothing lost, nothing made)
//   held    in - out is what the council kept back; it must be ~0 (it spends what came in, no more)
//   funded  a ward's staffed share follows what came in against the keep, not against the sample
//   node tests/ledger.mjs [seed]     exit 1 on any failure
const ctx = new Proxy({}, { get: (t, k) => typeof k === 'string' && /^[a-z]/.test(k) ? (t[k] ??= function () { return { addColorStop() {}, width: 10, data: new Uint8ClampedArray(4) }; }) : undefined });
globalThis.document = { createElement: () => ({ width: 0, height: 0, getContext: () => ctx, style: {} }) };
globalThis.location = { search: '' };
const { makeTownPlan } = await import('../src/world/townplan.js');
const { FOUNDED, BOOTHS } = await import('../src/world/founded.js');
const { toSeed } = await import('../src/world/seed.js');
const { makeTown, isHere } = await import('../src/social/town.js');
const { gameOnPlan } = await import('../src/open/agents/game.js');
const { townRest } = await import('../src/open/agents/together.js');
const { wardRates, fundedShare, wardOfHH } = await import('../src/open/agents/council.js');
const TOL = 0.02;                                      // tool: two per cent of the keep, for float sums over a year
const seed = process.argv[2] || 'n1m21n', world = toSeed(seed), P = makeTownPlan(world, { founded: FOUNDED[world >>> 0] }); P.booths = BOOTHS[world >>> 0] || [];
const T = makeTown({ seed });
if (!gameOnPlan(T, P, world)) { console.log('no households file'); process.exit(1); }
const R = wardRates(T), C = townRest(T).council, fails = [];
const simPop = new Map();
for (const [id, H] of T._plan.E.H) { const w = H.lot?.ward; if (w == null) continue; const n = [...(T.hh.get(id)?.members || [])].filter(i => isHere(T.people[i])).length; simPop.set(w, (simPop.get(w) || 0) + n); }
let tin = 0, tout = 0;
for (const [w, r] of R) {
  const c = C.wards.get(w) || { collected: 0, owed: 0 }, k = simPop.get(w) ? r.pop / simPop.get(w) : 0;
  const due = (c.collected + c.owed) * k, inn = c.collected * k, out = r.keep * fundedShare(T, w), held = inn - out;
  tin += inn; tout += out;
  console.log(`ward ${w}: keep ${Math.round(r.keep)} · sim holds 1 in ${k.toFixed(0)} of its ${Math.round(r.pop)} people · due ${Math.round(due)} · in ${Math.round(inn)} · out ${Math.round(out)} · held ${Math.round(held)}`);
  if (!k) { fails.push(`ward ${w}: keeps places but no household of the sim lives there to pay`); continue; }
  if (Math.abs(due - r.keep) > TOL * r.keep) fails.push(`ward ${w}: rate due ${Math.round(due)} is not the keep ${Math.round(r.keep)}`);
  if (Math.abs(held) > TOL * r.keep) fails.push(`ward ${w}: held ${Math.round(held)}: the council spends ${held > 0 ? 'less' : 'more'} than came in`);
}
console.log(`town: in ${Math.round(tin)} = out ${Math.round(tout)} + held ${Math.round(tin - tout)}`);
console.log(fails.length ? `FAIL\n  ${fails.join('\n  ')}` : 'PASS'); process.exit(fails.length ? 1 : 0);
