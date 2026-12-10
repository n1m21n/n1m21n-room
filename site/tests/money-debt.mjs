// 35 money r1 (Edge cases, Society, Life): a household's debt is real and is worked off, not clipped and forgotten.
// The town's history run (social/town.js stepYear), seeded into the game plan, then read:
//   debt      the share of households in debt, and how deep the median one is against its year's bills
//   books     inside money equals the net of every outside account, to the coin (rule 3)
//   spread    household wealth (purse + members) has a skewed spread: Gini, top tenth's share
//   purse     open/agents/purse.js counts debt as a bill to pay this year (need), not as nothing
//   node tests/money-debt.mjs [seed]     exit 1 on any failure
globalThis.document = { createElement: () => ({ getContext: () => new Proxy({}, { get: () => () => ({}) }), style: {} }) };
globalThis.location = { search: '' };
const seed = process.argv[2] || 'n1m21n';
const { makeTown, insideMoney, outsideNet, isHere } = await import('../src/social/town.js');
const { purse } = await import('../src/open/agents/purse.js');
const { LIVING } = await import('../src/social/kit.js');
const fails = [], fail = (k, ok) => { if (!ok) fails.push(k); };
const T = makeTown({ seed });
const H = [...T.hh.values()].filter(h => [...h.members].some(i => isHere(T.people[i])));
const worth = h => h.money + [...h.members].reduce((s, i) => s + Math.max(0, T.people[i].money), 0);
const W = H.map(worth).sort((a, b) => a - b), n = W.length, med = W[n >> 1];
const debt = H.filter(h => worth(h) < 0), deep = H.filter(h => worth(h) < -LIVING.floor * h.members.size);
console.log(`debt     ${debt.length} of ${n} households in debt (${(100 * debt.length / n).toFixed(0)}%), ${deep.length} owe more than a year's floor of living; median worth ${Math.round(med)}, lowest ${Math.round(W[0])}`);
fail('debt: most homes are not in debt', debt.length / n < 0.35);
fail('debt: few owe more than a year of living', deep.length / n < 0.1);
const d = insideMoney(T) - outsideNet(T);
console.log(`books    inside ${Math.round(insideMoney(T))} = outside net ${Math.round(outsideNet(T))} (off by ${Math.round(d)})`);
fail('books', Math.abs(d) < 1);
const P = W.map(v => Math.max(0, v)), tot = P.reduce((s, v) => s + v, 0); let g = 0; P.forEach((v, i) => { g += (2 * (i + 1) - n - 1) * v; });
const gini = g / (n * tot), top = P.slice(Math.floor(n * 0.9)).reduce((s, v) => s + v, 0) / tot;
console.log(`spread   wealth Gini ${gini.toFixed(2)}, top tenth holds ${(100 * top).toFixed(0)}%`);
fail('spread: skewed, not flat, not one family', gini > 0.3 && gini < 0.9 && top < 0.9);
const earning = h => [...h.members].some(i => isHere(T.people[i]) && T.people[i].inc > 0);   // 35 money r3: debt is paid at up to half the home's pay (RBI), so a home with no pay owes but is billed nothing
const hd = debt.find(earning) || debt[0], idle = debt.find(h => !earning(h)); const pu = hd && purse(T, hd), pu0 = hd && (() => { const m = hd.money; hd.money = 0; const r = purse(T, hd); hd.money = m; return r; })();
console.log(`purse    a home ${hd ? Math.round(worth(hd)) : '-'} in debt needs ${pu ? Math.round(pu.need) : '-'} this year, ${pu0 ? Math.round(pu0.need) : '-'} with it cleared`);
fail('purse: debt is a bill', !hd || (pu && pu0 && pu.need > pu0.need));
if (idle) { const q = purse(T, idle); console.log(`purse    a home with no pay ${Math.round(worth(idle))} in debt: shown owing ${q ? Math.round(q.debt) : '-'}, billed ${q ? Math.round(q.parts.debt) : '-'} this year`); fail('purse: a home with no pay still shows its debt', q && q.debt > 0); }
console.log(fails.length ? `FAIL ${fails.length}:\n  ${fails.join('\n  ')}` : 'PASS money debt: debt is the exception, worked off, counted, and the books balance');
process.exit(fails.length ? 1 : 0);
