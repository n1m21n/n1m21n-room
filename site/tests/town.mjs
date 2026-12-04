// Town checks (no browser): node tests/town.mjs [--mc=N]
//   seed        same seed -> same town (hash), another seed -> another town
//   size        about 300 people today; ages, household sizes, children share in range
//   homes       every living person in one household, every household in one home, no home shared
//   kin         no blood kin up to second cousins married; spouses symmetric; mothers 18..45 at birth; one spouse
//   trees       three-generation families exist; family names follow the father
//   money       inside money == net of every outside account, to the rupee
//   graph       clusters and social scores for everyone; families sit inside clusters
//   mc          N seeds: distributions and quirk flags (collapse, runaway money, no marriages, empty shops)
import { makeTown, alive, ageOf, insideMoney, outsideNet } from '../src/social/town.js';
import { marriageBlocked, blood } from '../src/social/kin.js';
import { ties, clusters, scores } from '../src/social/graph.js';
import { profile } from '../src/social/profile.js';
import { hash32 } from '../src/world/seed.js';

let fails = 0, passes = 0;
const ok = (c, m) => { if (c) passes++; else { fails++; console.log('FAIL', m); } };
const MC = +(process.argv.find(a => a.startsWith('--mc='))?.split('=')[1] ?? 12);
const fp = T => hash32(JSON.stringify(T.people.map(p => [p.given, p.family, p.born, p.died, p.left, p.spouse, p.hh, p.money, p.occ])));

function check(T, tag) {
  const P = alive(T), pre = `[${tag}]`;
  // size
  ok(P.length >= 250 && P.length <= 350, `${pre} population ${P.length}`);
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
