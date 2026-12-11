// The town's prices hold together on their own terms (social/prices.js), over five seeds:
//   book    each town has its own prices; a plain worker's year feeds and keeps more than one head; the food part of
//           the floor is food; a longer learnt trade pays more; letting a home pays at least what the bank would
//   trade   every kind of shop, at its usual takings, pays its rent and a keeper
//   town    a year of the history: the homes spend at least the floor, nearly all of them; the richest tenth spend more
//           a head than the poorest tenth; homes in debt stay the exception
//   node tests/money-prices.mjs
globalThis.document = { createElement: () => ({ getContext: () => new Proxy({}, { get: () => () => ({}) }), style: {} }) }; globalThis.location = { search: '' };
const { makeTown, stepYear, isHere } = await import('../src/social/town.js');
const K = await import('../src/social/kit.js');
const fails = [], books = new Set();
const need = (ok, what) => { if (!ok) fails.push(what); };
for (const seed of ['n1m21n', 'a', 'b', 'c', 'd']) {
  const T = makeTown({ seed }), spent = new Map();
  T.onPay = (f, t, a, why) => { if ((why === 'spend in town' || why === 'spend outside') && f && T.hh.get(f.id) === f) spent.set(f.id, (spent.get(f.id) || 0) + a); };
  stepYear(T);
  const pay = K.PAY_DAY * K.WORK_DAYS, mid = k => (K.OCCUPATIONS[k].inc[0] + K.OCCUPATIONS[k].inc[1]) / 2;
  books.add(`${K.LIVING.floor}/${K.FOOD}/${K.HOME['1bhk'].price}/${K.LOAN.rate}`);
  need(pay > 3 * K.LIVING.floor, `${seed}: a year of plain work ${pay} does not keep three heads at ${K.LIVING.floor}`);
  need(K.FOOD_SHARE > 0.4 && K.FOOD_SHARE < 0.9 && K.FOOD >= K.FOOD_SHARE * K.LIVING.floor, `${seed}: food ${K.FOOD}, share ${K.FOOD_SHARE.toFixed(2)} of the floor`);
  need(mid('doctor') > mid('teacher') && mid('teacher') > mid('mechanic') && mid('mechanic') > mid('labourer'), `${seed}: pay does not rise with learning`);
  for (const [k, h] of Object.entries(K.HOME)) need(h.rent / h.price >= K.LOAN.rate, `${seed}: letting a ${k} pays under the bank`);
  for (const [k, b] of Object.entries(K.BUSINESSES)) need(b.rev * b.margin >= (b.site ? K.SITE_RENT + pay : pay / 2), `${seed}: a ${k} cannot keep its keeper`);
  const homes = [];
  for (const h of T.hh.values()) {
    const ms = [...h.members].map(i => T.people[i]).filter(isHere); if (!ms.length || !spent.has(h.id)) continue;
    const floor = ms.reduce((s, p) => s + K.LIVING.floor * (T.year - p.born < 18 ? K.LIVING.child : 1), 0);
    homes.push({ head: spent.get(h.id) / ms.length, met: spent.get(h.id) >= floor * 0.99, debt: h.money < 0 });
  }
  homes.sort((a, b) => a.head - b.head);
  const n = homes.length, tenth = a => a.reduce((s, h) => s + h.head, 0) / a.length, k = Math.max(1, n / 10 | 0);
  const met = homes.filter(h => h.met).length / n, debt = homes.filter(h => h.debt).length / n;
  const low = tenth(homes.slice(0, k)), high = tenth(homes.slice(-k));
  need(met > 0.95, `${seed}: only ${(100 * met).toFixed(0)}% of homes meet the floor`);
  need(high > 1.5 * low, `${seed}: the richest tenth spend ${high.toFixed(0)} a head, the poorest ${low.toFixed(0)}`);
  need(debt < 0.2, `${seed}: ${(100 * debt).toFixed(0)}% of homes in debt`);
  console.log(`${seed.padEnd(7)} floor ${K.LIVING.floor} tha, food ${K.FOOD}, plain pay ${pay} · ${n} homes: ${(100 * met).toFixed(0)}% meet the floor, spend a head ${low.toFixed(0)} to ${high.toFixed(0)}, ${(100 * debt).toFixed(0)}% in debt`);
}
need(books.size === 5, `five seeds gave ${books.size} price books`);
console.log(fails.length ? `FAIL ${fails.length}:\n  ${fails.join('\n  ')}` : 'PASS money prices: every town prices its own work, and its homes live on it');
process.exitCode = fails.length ? 1 : 0;
