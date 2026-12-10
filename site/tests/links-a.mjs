// 35 A, links batch 2026-12-10. Each new link between systems does something measurable on the plan town:
//   body -> nature    clinic.js: falling ill follows the rain (more onsets in the week after rain, same yearly total)
//   society -> money  day.js: a household short of money goes out less on rest days (purse.js gap)
//   space -> body     reach.js walkHoursOf: the old walk slower (gait.js), so their walk to the clinic takes longer
//   mind -> politics  temper.js owedSeen: a household behind on its ward rate worries about it (person card)
//   node tests/links-a.mjs [seed]     exit 1 on any failure
const ctx = new Proxy({}, { get: (t, k) => typeof k === 'string' && /^[a-z]/.test(k) ? (t[k] ??= function () { return { addColorStop() {}, width: 10, data: new Uint8ClampedArray(4) }; }) : undefined });
globalThis.document = { createElement: () => ({ width: 0, height: 0, getContext: () => ctx, style: {} }) };
globalThis.location = { search: '' };
const { makeTownPlan } = await import('../src/world/townplan.js');
const { FOUNDED, BOOTHS } = await import('../src/world/founded.js');
const { toSeed } = await import('../src/world/seed.js');
const { makeTown, isHere, ageOf, householdOf } = await import('../src/social/town.js');
const { gameOnPlan } = await import('../src/open/agents/game.js');
const CL = await import('../src/open/agents/clinic.js');
const D = await import('../src/social/day.js');
const R = await import('../src/open/agents/reach.js');
const PU = await import('../src/open/agents/purse.js');
const TE = await import('../src/open/agents/temper.js');
const TO = await import('../src/open/agents/together.js');
const { rainOn } = await import('../src/world/sky.js');
const seed = process.argv[2] || 'n1m21n', world = toSeed(seed), P = makeTownPlan(world, { founded: FOUNDED[world >>> 0] }); P.booths = BOOTHS[world >>> 0] || [];
const T = makeTown({ seed });
if (!gameOnPlan(T, P, world)) { console.log('no households file'); process.exit(1); }
const fails = [];
TO.townRest(T);
// body -> nature: onsets per person-day after rain against dry spells; total episodes against a run with no rain effect
const onsets = S => { const after = new Float64Array(2), days = new Float64Array(2), w = CL.wetWeight(T);
  for (const k of S.at.values()) for (let d = 0; d < 365; d++) { const g = w[d] > w.reduce((a, b) => Math.min(a, b), 9) + 1e-9 ? 1 : 0; days[g]++; if (k[d] & 1 && (d === 0 || !(k[d - 1] & 1))) after[g]++; }
  return [after[0] / days[0], after[1] / days[1]]; };
const S1 = CL.townSick(T), [dry, wet] = onsets(S1), ep1 = S1.episodes;
const rr0 = CL.RAIN_SICK.rr; CL.RAIN_SICK.rr = 1; delete T._sick; delete T._wetW; const ep0 = CL.townSick(T).episodes;
CL.RAIN_SICK.rr = rr0; delete T._sick; delete T._wetW; CL.townSick(T);
console.log(`rain     onsets per 1000 person-days: ${(dry * 1e3).toFixed(2)} dry, ${(wet * 1e3).toFixed(2)} after rain (x${(wet / dry).toFixed(2)}); episodes ${ep1} vs ${ep0} with no rain effect`);
if (!(wet / dry > 1.15) || Math.abs(ep1 - ep0) / ep0 > 0.05) fails.push('rain');
// society -> money: outings by the household's gap, over a year of rest days
const hs = [...T.hh.values()].filter(h => [...h.members].some(i => isHere(T.people[i])));
const grp = [[0, 0], [0, 0]];
for (const h of hs) { const Pu = PU.purse(T, h); if (!Pu) continue; const g = PU.gap(Pu.have, Pu.need) > 0.2 ? 1 : 0;
  for (let d = 0; d < 365; d++) { const o = D.outingOf(T, h, d, false); grp[g][1]++; if (o) grp[g][0]++; } }
const ok0 = grp[0][0] / grp[0][1], ok1 = grp[1][0] / grp[1][1];
console.log(`outings  per household-day: ${(ok0 * 100).toFixed(2)}% with enough, ${(ok1 * 100).toFixed(2)}% short by over a fifth (${grp[1][1] / 365 | 0} households)`);
if (!(grp[1][1] > 0 && ok1 < ok0)) fails.push('outings');
// space -> body: hours per km to the clinic, 30s against 70s
const pace = [[0, 0], [0, 0]];
for (const p of T.people) { if (!isHere(p)) continue; const a = ageOf(T, p), g = a >= 30 && a < 40 ? 0 : a >= 70 ? 1 : -1; if (g < 0) continue;
  const c = CL.clinicOf(T, p), home = R.homeOf(T, p); if (!c || !home) continue;
  const h0 = R.walkHours(home, c), h1 = R.walkHoursOf(T, p, home, c); if (!h0) continue; pace[g][0] += h1 / h0; pace[g][1]++; }
const p30 = pace[0][0] / pace[0][1], p70 = pace[1][0] / pace[1][1];
console.log(`gait     clinic walk over the town-mean walk: ${p30.toFixed(2)} in their 30s, ${p70.toFixed(2)} at 70+ (${pace[1][1]} people)`);
if (!(p70 > p30 * 1.05)) fails.push('gait');
// mind -> politics: the worry line matches the debt
let owing = 0, lines = 0, wrong = 0, ex = null;
for (const h of hs) { const o = (T._rest?.council?.debts?.get(h.id) || 0) > 0; if (o) owing++;
  const p = [...h.members].map(i => T.people[i]).find(isHere); const L = p && TE.owedSeen(T, p); if (L) { lines++; ex ??= L; if (!o) wrong++; } }
console.log(`owed     ${owing} households owe rate, ${lines} carry the worry (e.g. "${ex}"), ${wrong} without a debt`);
// no household owes on this seed: plant a debt (two months' rate, at least 100) on one and read its line, then take it away
let planted = null;
if (!owing) { const D2 = T._rest.council.debts, h = hs.find(h => (TE.owedSeen(T, [...h.members].map(i => T.people[i]).find(isHere)) == null));
  const C2 = await import('../src/open/agents/council.js'), n = [...h.members].filter(i => isHere(T.people[i])).length;
  D2.set(h.id, Math.max(100, C2.rateDue(T, h.id, n) * 60)); planted = TE.owedSeen(T, [...h.members].map(i => T.people[i]).find(isHere)); D2.delete(h.id);
  console.log(`owed     planted a debt on one household: "${planted}"`); }
if (owing ? (!lines || wrong) : (wrong || !planted)) fails.push('owed');
console.log(fails.length ? 'FAIL ' + fails.join(', ') : 'PASS'); process.exit(fails.length ? 1 : 0);
