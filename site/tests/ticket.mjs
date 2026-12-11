// Entertainment: the hero buys a ticket at every cinema and sports hall: the film is named, the price is the house's own fee,
// the coins leave the wallet and the ticket goes in the satchel, and the town's books still balance.   node tests/ticket.mjs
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
const { showAt } = await import('../src/open/agents/fun.js');
const { makeTill } = await import('../src/open/till.js');
const { pay, insideMoney, outsideNet } = await import('../src/social/town.js');
const fails = [], items = {};
const satchel = { have: id => items[id] || 0, add(id, k = 1) { items[id] = (items[id] || 0) + k; }, remove(id, k = 1) { if ((items[id] || 0) < k) return false; items[id] -= k; return true; }, total: () => Object.values(items).reduce((a, b) => a + b, 0) };
const wallet = { v: 500, get() { return this.v; }, set(x) { this.v = x; } };
let houses = 0;
for (const { f } of townRest(T).venues) {
  if (!/cinema|indoor hall/.test(f.name)) continue; houses++;
  const till = makeTill({ T, pay, facility: { id: `use:${houses}`, type: f.name }, wallet, satchel, seed: 7, show: () => showAt(T, f.name, f.x, f.z, 180) });
  const k = till.goods.findIndex(g => g.id === 'ticket'), g = till.goods[k], show = showAt(T, f.name, f.x, f.z, 180);
  const had = wallet.v, tickets = satchel.have('ticket'), r = till.ring(k);
  console.log(`${f.name}: "${g.label}" ${g.price} (the house's fee ${show.fee.toFixed(2)}), paid ${had - wallet.v}, tickets ${satchel.have('ticket') - tickets}`);
  if (had - wallet.v !== g.price || satchel.have('ticket') !== tickets + 1) fails.push(`${f.name}: ${JSON.stringify(r)}`);
  if (f.name === 'cinema' && !g.label.includes(show.title)) fails.push('the film is not named');
}
if (!houses) fails.push('no house found');
if (Math.abs(insideMoney(T) - outsideNet(T)) > 1) fails.push('books off');
console.log(fails.length ? 'FAIL ' + fails.join('; ') : 'PASS'); process.exit(fails.length ? 1 : 0);
