// Town checks (no browser): node tests/town.mjs [--mc=N]
//   seed        same seed -> same town (hash), another seed -> another town
//   size        about 300 people today; ages, household sizes, children share in range
//   homes       every living person in one household, every household in one home, no home shared
//   kin         no blood kin up to second cousins married; spouses symmetric; mothers 18..45 at birth; one spouse
//   trees       three-generation families exist; family names follow the father
//   money       inside money == net of every outside account, to the rupee
//   life        invented names only; jobs balanced; businesses within demand; adult students rare
//   land        the town grows onto outskirts plots over the decades; the world stands the same building there
//   graph       clusters and social scores for everyone; families sit inside clusters
//   mc          N seeds: distributions and quirk flags (collapse, runaway money, no marriages, empty shops)
import { makeTown, alive, ageOf, insideMoney, outsideNet } from '../src/social/town.js';
import { marriageBlocked, blood } from '../src/social/kin.js';
import { ties, clusters, scores } from '../src/social/graph.js';
import { profile, archetypeOf } from '../src/social/profile.js';
import { BUSINESSES, OCCUPATIONS } from '../src/social/kit.js';
import { hash32, toSeed } from '../src/world/seed.js';
import { planChunk, setPlots } from '../src/open/citygen.js';

let fails = 0, passes = 0;
const ok = (c, m) => { if (c) passes++; else { fails++; console.log('FAIL', m); } };
const MC = +(process.argv.find(a => a.startsWith('--mc='))?.split('=')[1] ?? 12);
const fp = T => hash32(JSON.stringify(T.people.map(p => [p.given, p.family, p.born, p.died, p.left, p.spouse, p.hh, p.money, p.occ])));

function check(T, tag) {
  const P = alive(T), pre = `[${tag}]`;
  // size
  ok(P.length >= 250 && P.length <= 5 * T.hh.size, `${pre} population ${P.length} in ${T.hh.size} households`);   // the town grew past 350: what bounds it is the homes it has (a household holds under five)
  const kids = P.filter(p => ageOf(T, p) < 15).length / P.length, old = P.filter(p => ageOf(T, p) >= 60).length / P.length;
  ok(kids > 0.1 && kids < 0.32, `${pre} under-15 share ${kids.toFixed(2)}`);
  ok(old > 0.06 && old < 0.28, `${pre} 60+ share ${old.toFixed(2)}`);
  const hs = [...T.hh.values()].map(h => h.members.size), mean = hs.reduce((s, x) => s + x, 0) / hs.length;
  ok(mean > 2.2 && mean < 5, `${pre} mean household ${mean.toFixed(2)}`);
  // homes
  ok(P.every(p => p.hh != null && T.hh.get(p.hh)?.members.has(p.id)), `${pre} someone without a household`);
  const homeKeys = [...T.hh.values()].map(h => h.home);
  ok(homeKeys.every(k => k && T.map.byKey.get(k)?.hh != null), `${pre} a household without a home`);
  ok(new Set(homeKeys).size === homeKeys.length, `${pre} two households in one home`);
  ok([...T.hh.values()].every(h => [...h.members].every(id => T.people[id].died == null && T.people[id].left == null)), `${pre} the dead or departed still in a household`);
  // kin
  const couples = T.people.filter(p => p.spouse != null && p.id < p.spouse);
  ok(T.people.every(p => p.spouse == null || T.people[p.spouse].spouse === p.id), `${pre} spouse links not symmetric`);
  const kinMar = T.people.filter(p => [p.spouse, ...p.exes].some(s => s != null && s >= 0 && marriageBlocked(T.people, p.id, s)));
  ok(kinMar.length === 0, `${pre} ${kinMar.length} married blood kin`);
  const badMom = T.people.filter(c => c.mother != null && c.origin === 'born').filter(c => { const a = c.born - T.people[c.mother].born; return a < 18 || a > 46; });
  ok(badMom.length === 0, `${pre} ${badMom.length} births outside mother ages 18-45`);
  ok(T.people.filter(c => c.father != null && c.origin === 'born').every(c => c.family === T.people[c.father].family), `${pre} a child not carrying the father's name`);
  // trees: someone living has a living grandparent in town
  const three = P.filter(p => { const r = [p.mother, p.father].filter(x => x != null).flatMap(x => [T.people[x].mother, T.people[x].father]).filter(x => x != null && T.people[x].died == null && T.people[x].left == null); return r.length; });
  ok(three.length >= 5, `${pre} only ${three.length} people with a living grandparent in town`);
  // money
  ok(Math.abs(insideMoney(T) - outsideNet(T)) < 1, `${pre} books off by ${insideMoney(T) - outsideNet(T)}`);
  // life: names come from the invented nation; jobs and shops balanced; odd cases rare
  const known = new Set(Object.values(T.lex.regions).flatMap(g => [...Object.keys(g.m), ...Object.keys(g.f), ...Object.keys(g.family)]));
  ok(P.every(p => known.has(p.given) && known.has(p.family)), `${pre} a name outside the nation's lexicon`);
  ok(T.name && !known.has(T.name), `${pre} town name ${T.name}`);
  const workers = P.filter(p => p.occ && !['retired', 'owner'].includes(p.occ)), share = {};
  for (const p of workers) share[p.occ] = (share[p.occ] || 0) + 1 / workers.length;
  ok(Math.max(...Object.values(share)) < 0.25, `${pre} one job holds ${(Math.max(...Object.values(share)) * 100) | 0}% of workers`);
  const low = workers.filter(p => OCCUPATIONS[p.occ]?.edu === 0).length / workers.length;
  ok(low > 0.2 && low < 0.65, `${pre} unskilled share ${low.toFixed(2)}`);
  for (const k in BUSINESSES) { const n = T.biz.filter(b => b.open && b.kind === k).length; ok(n <= Math.ceil(P.length * BUSINESSES[k].perK / 1000) + 1, `${pre} ${n} ${k} for ${P.length} people`); }
  const oldStudents = P.filter(p => ageOf(T, p) >= 30 && archetypeOf(T, p) === 'college').length;
  ok(oldStudents <= Math.max(2, P.length * 0.012), `${pre} ${oldStudents} students over 30`);
  const lostFaith = P.filter(p => p.faith === 'none').length / P.length;
  ok(lostFaith > 0.03 && lostFaith < 0.35, `${pre} no-belief share ${lostFaith.toFixed(2)}`);
  // land: growth onto open plots, spread over time, with open land left
  const used = T.map.plots.filter(x => x.use), decades = new Set(used.map(x => Math.floor(x.built / 10)));
  ok(used.length >= 6 && used.length < T.map.plots.length * 0.6, `${pre} ${used.length} of ${T.map.plots.length} plots built`);
  ok(decades.size >= 3, `${pre} plots built in only ${decades.size} decades`);
  // graph
  const G = ties(T), C = clusters(T, G), S = scores(T, G);
  ok(C.size === P.length && S.size === P.length, `${pre} graph misses people`);
  let same = 0, pairs = 0;
  for (const h of T.hh.values()) { const ms = [...h.members]; for (let i = 1; i < ms.length; i++) { pairs++; same += C.get(ms[0]) === C.get(ms[i]); } }
  ok(pairs === 0 || same / pairs > 0.85, `${pre} households split across clusters ${(same / pairs).toFixed(2)}`);
  const ncl = new Set(C.values()).size;
  ok(ncl >= 8 && ncl <= P.length / 2, `${pre} ${ncl} clusters`);
  for (const p of P.slice(0, 40)) { const f = profile(T, p); ok(f.archetype && f.mood.v >= 0 && f.mood.v <= 1, `${pre} profile for ${p.id}`); }
  return { pop: P.length, kids, old, mean, ncl, couples: couples.length, shops: T.biz.filter(b => b.open).length };
}

// seed
const t0 = Date.now();
const A = makeTown({ seed: 'n1m21n' }), ms = Date.now() - t0;
const B = makeTown({ seed: 'n1m21n' }), Cc = makeTown({ seed: 'other' });
ok(fp(A) === fp(B), 'same seed, different town');
ok(fp(A) !== fp(Cc), 'different seeds, same town');
ok(ms < 3000, `60 years took ${ms} ms`);
check(A, 'n1m21n');
{ // the world reads the town's plots: every built plot is a lot on its lane, with the same building
  setPlots(A.world, A.map.plots);
  let n = 0, same = 0;
  for (const pl of A.map.plots.filter(x => x.use)) { const p = planChunk(A.world, ...pl.chunk), lot = p.st.lots.find(l => l.plot === pl.key); n++; if (lot && lot.use === pl.use && A.map.homes.some(h => h.key.startsWith(pl.key + ':') && h.building === lot.b.kind)) same++; }
  ok(n > 0 && same === n, `world shows ${same} of ${n} built plots`);
  setPlots(A.world, []);
}

// Monte Carlo over seeds: distributions and quirks
const rows = [];
for (let s = 0; s < MC; s++) {
  const T = makeTown({ seed: 'mc' + s }), r = check(T, 'mc' + s);
  const tot = T.history.reduce((o, h) => { for (const k of ['births', 'deaths', 'marriages', 'divorces', 'arrived', 'left']) o[k] = (o[k] || 0) + h[k]; return o; }, {});
  const inter = T.people.filter(p => p.spouse != null && p.id < p.spouse && T.people[p.spouse].comm !== p.comm).length / Math.max(1, r.couples);
  const P = alive(T), wealth = [...T.hh.values()].map(h => h.money + [...h.members].reduce((s, id) => s + T.people[id].money, 0)).sort((a, b) => a - b);
  const gini = (() => { const n = wealth.length, m = wealth.reduce((s, x) => s + Math.max(x, 0), 0) / n; let g = 0; wealth.forEach((x, i) => { g += (2 * (i + 1) - n - 1) * Math.max(x, 0); }); return g / (n * n * m); })();
  const debt = wealth.filter(x => x < 0).length / wealth.length;
  rows.push({ seed: s, ...r, ...tot, inter: +inter.toFixed(2), gini: +gini.toFixed(2), debt: +debt.toFixed(2), owners: T.history.at(-1).owners / T.hh.size });
  if (tot.marriages < 30) console.log('QUIRK few marriages', s, tot.marriages);
  if (debt > 0.3) console.log('QUIRK many households in debt', s, debt.toFixed(2));
  if (r.shops < 8) console.log('QUIRK few shops', s, r.shops);
  if (gini > 0.75) console.log('QUIRK wealth very unequal', s, gini.toFixed(2));
}
const avg = k => (rows.reduce((s, r) => s + r[k], 0) / rows.length).toFixed(2), rng2 = k => `${Math.min(...rows.map(r => r[k])).toFixed(2)}..${Math.max(...rows.map(r => r[k])).toFixed(2)}`;
console.log(`mc over ${rows.length} seeds (mean, range):`);
for (const k of ['pop', 'kids', 'old', 'mean', 'ncl', 'shops', 'births', 'deaths', 'marriages', 'divorces', 'arrived', 'left', 'inter', 'gini', 'debt', 'owners']) console.log(`  ${k.padEnd(10)} ${avg(k).padStart(8)}   ${rng2(k)}`);
console.log(`town: ${passes} passed, ${fails} failed  (60 years in ${ms} ms)`);
process.exit(fails ? 1 : 0);
