// 35 politics r2 (Society): who pays the rate, who falls behind and who is let off, by what the home earns. On the plan
// town, the purses of the rest-day year (together.js restDays, the same run townRest keeps). Node only, exit 1 on failure.
//   behind   the poorest fifth of homes by pay a head leaves more of its rate unpaid than the richest fifth, and more of
//            it for want of the cash (the rest is put off: council.js willOf, the same for rich and poor)
//   relief   the homes the general body lets off (council.js RELIEF) are poorer than the town: most in the poorest half
//   burden   a flat rate a head takes a bigger share of a poor home's pay than a rich one's (a property tax is regressive
//            on income for the same reason: shelter is a bigger share of a small budget)
//   node tests/politics-society.mjs
const { makeTownPlan } = await import('../src/world/townplan.js');
const { FOUNDED, BOOTHS } = await import('../src/world/founded.js');
const { toSeed } = await import('../src/world/seed.js');
const { makeTown, isHere } = await import('../src/social/town.js');
const { gameOnPlan } = await import('../src/open/agents/game.js');
const TG = await import('../src/open/agents/together.js');
const C = await import('../src/open/agents/council.js');
const { YEAR } = await import('../src/world/events.js');
const fails = [], seed = 'n1m21n', world = toSeed(seed);
const P = makeTownPlan(world, { founded: FOUNDED[world >>> 0] }); P.booths = BOOTHS[world >>> 0] || [];
const T = makeTown({ seed });
if (!gameOnPlan(T, P, world)) { console.log('no households file'); process.exit(1); }
const R = TG.restDays(T, { years: 5, from: -4 * YEAR, keep: YEAR }), Y = C.councilYear(T, R);
const rows = [];
for (const [id, p] of R.purses || []) {
  if (!p.rate || !p.days) continue; const h = T.hh.get(id); if (!h) continue;
  const ms = [...h.members].map(i => T.people[i]).filter(isHere); if (!ms.length) continue;
  const pay = ms.reduce((s, q) => s + (q.inc || 0), 0) / ms.length;
  rows.push({ id, pay, behind: p.owes / Math.max(1e-9, p.paid + p.owes), short: p.shortDays / p.days, off: p.putOff / p.days, deep: p.shortDays > C.RELIEF.deep * p.days, burden: pay > 0 ? p.rate * YEAR / ms.length / pay : Infinity });
}
rows.sort((a, b) => a.pay - b.pay);
const n = rows.length, q = k => rows.slice(Math.floor(k * n / 5), Math.floor((k + 1) * n / 5));
const mean = (a, f) => a.length ? a.reduce((t, r) => t + f(r), 0) / a.length : 0, share = (a, f) => a.length ? a.filter(f).length / a.length : 0, med = a => { const b = a.filter(Number.isFinite).sort((x, y) => x - y); return b.length ? b[b.length >> 1] : 0; };
console.log(`homes    ${n} on the rate; ${Y.relieved ? [...Y.relieved.values()].reduce((s, k) => s + k, 0) : 0} let off, ${Math.round(Y.relief || 0)} written off`);
for (let k = 0; k < 5; k++) { const a = q(k); console.log(`fifth ${k + 1}  pay a head ${Math.round(med(a.map(r => r.pay)))}: unpaid ${(100 * mean(a, r => r.behind)).toFixed(0)}% (could not ${(100 * mean(a, r => r.short)).toFixed(0)}%, put off ${(100 * mean(a, r => r.off)).toFixed(0)}% of days), let off ${(100 * share(a, r => r.deep)).toFixed(1)}%, rate ${(100 * med(a.map(r => r.burden))).toFixed(2)}% of pay`); }
const lo = q(0), hi = q(4), deep = rows.filter(r => r.deep), poorHalf = deep.filter(r => rows.indexOf(r) < n / 2).length;
if (!(mean(lo, r => r.behind) > mean(hi, r => r.behind))) fails.push('the poorest fifth leaves no more of its rate unpaid than the richest');
if (!(mean(lo, r => r.short) > mean(hi, r => r.short))) fails.push('the poorest fifth is not short of the cash more often than the richest');
if (deep.length && !(poorHalf / deep.length > 0.5)) fails.push(`only ${poorHalf} of ${deep.length} homes let off are in the poorer half`);
if (!(med(lo.map(r => r.burden)) > med(hi.map(r => r.burden)))) fails.push('the rate is not a bigger share of a poor home\'s pay');
console.log(fails.length ? `FAIL\n  ${fails.join('\n  ')}` : 'PASS politics society: the poor fall behind more, are the ones let off, and the flat rate weighs on them more');
process.exit(fails.length ? 1 : 0);
