// Plan 21 B2: kit A counters take and pay money through the town's books, checked in node (no browser, no game).
//   lists    every kit A type (world/kits/public.js) has a priced list at its counter (open/till.js FEES)
//   errands  with 60 coins he spends and earns in the kit A buildings: a stamp and an hour sorting mail (post office), the
//            electricity bill (utility offices), a token then the doctor (health centre), the medicine on the slip (a
//            chemist), a trunk call (telephone exchange), a fine (court), a morning's survey (municipal council); each sale
//            moves his wallet by its price, gives and takes its papers, and adds its ledger row
//   books    the town's inside money still equals its outside accounts after every sale (social/town.js)
//   prices   the price level follows the town's mean wage: the same counter asks more after the wages rise
//   node tests/kita-till.mjs        exit 1 on any failure
const { makeTown, pay, insideMoney, outsideNet } = await import('../src/social/town.js');
const { FEES, makeTill, priceLevel } = await import('../src/open/till.js');
const { PUBLIC } = await import('../src/world/kits/public.js');

const fails = [], fail = m => fails.push(m), out = [];
for (const name of Object.keys(PUBLIC)) if (!FEES[name]?.length) fail(`${name}: no list at its counter`);
out.push(`lists: ${Object.keys(PUBLIC).filter(n => FEES[n]?.length).length} of ${Object.keys(PUBLIC).length} kit A types`);

const t0 = performance.now(), T = makeTown({ seed: 'n1m21n' });
out.push(`town: ${T.people.length} people, ${Math.round(performance.now() - t0)} ms`);
const off = () => Math.abs(insideMoney(T) - outsideNet(T));
if (off() > 1) fail(`books off before he spends: ${insideMoney(T) - outsideNet(T)}`);
const wallet = { v: 60, get() { return this.v; }, set(x) { this.v = x; } }, items = {};
const satchel = { have: id => items[id] || 0, add(id, k = 1) { items[id] = (items[id] || 0) + k; }, remove(id, k = 1) { if ((items[id] || 0) < k) return false; items[id] -= k; return true; }, total: () => Object.values(items).reduce((a, b) => a + b, 0) };
const tills = {}, till = type => tills[type] ||= makeTill({ T, pay, facility: { id: 'k:' + type, type }, wallet, satchel, seed: 7 });
const errands = [['post office', 'stamp'], ['post office', 'sort'], ['utility offices', 'power'], ['health centre', 'opd'], ['health centre', 'see'],
  ['chemist', 'medicine'], ['telephone exchange', 'trunk'], ['court and sub-jail', 'fine'], ['municipal council', 'survey']];
const where = new Set(); let spent = 0, earned = 0;
for (const [type, id] of errands) {
  const tl = till(type), k = tl.goods.findIndex(g => g.id === id), g = tl.goods[k];
  if (k < 0) { fail(`${type}: no ${id}`); continue; }
  const w0 = wallet.v, f0 = T.flow[g.why] || 0, r = tl.ring(k);
  if (!r.ok) { fail(`${type} ${id}: refused (${r.say})`); continue; }
  if (wallet.v !== w0 - g.price) fail(`${type} ${id}: wallet ${w0} -> ${wallet.v}, price ${g.price}`);
  if (g.price && (T.flow[g.why] || 0) - f0 !== Math.abs(g.price)) fail(`${type} ${id}: ledger row "${g.why}" moved ${(T.flow[g.why] || 0) - f0}`);
  if (off() > 1) fail(`${type} ${id}: books off by ${insideMoney(T) - outsideNet(T)}`);
  for (const d of g.gives) if (!satchel.have(d) && !g.takes.includes(d)) fail(`${type} ${id}: no ${d} in the satchel`);
  if (g.price > 0) spent += g.price; else earned -= g.price;
  where.add(type);
  out.push(`  ${type.padEnd(20)} ${g.label.padEnd(36)} ${g.price > 0 ? '-' + g.price : '+' + -g.price}  wallet ${wallet.v}  "${r.say}"`);
}
if (where.size < 5) fail(`spent or earned in ${where.size} buildings (wants 5)`);
if (!earned) fail('he earned nothing');
out.push(`errands: ${where.size} buildings, spent ${spent}, earned ${earned}, satchel ${JSON.stringify(items)}, books off by ${insideMoney(T) - outsideNet(T)}`);

// prices follow wages: raise every wage 30% and ask the post office again
const base = till('post office').goods.find(g => g.id === 'register').price, l0 = priceLevel(T);
for (const p of T.people) p.inc *= 1.3;
const fresh = makeTill({ T, pay, facility: { id: 'k:post office', type: 'post office' }, wallet, satchel, seed: 7 });
const after = fresh.goods.find(g => g.id === 'register').price, l1 = priceLevel(T);
out.push(`prices: level ${l0} -> ${l1} after a 30% wage rise; registering a letter ${base} -> ${after}`);
if (!(l1 > l0) || !(after > base)) fail('prices did not move with wages');
if (till('post office').goods.find(g => g.id === 'register').price !== after) fail('an open till kept the old price');

console.log(out.join('\n'));
if (fails.length) { console.log(`\nFAIL ${fails.length}:\n  ` + fails.join('\n  ')); process.exit(1); }
console.log('PASS');
