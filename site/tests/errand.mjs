// Plan 21 B6: one errand loop end to end, checked in node (no browser, no game).
//   The phone (errands.js) asks him for a thing; the way names the nearest open place of each step's type in the real
//   spiral town (towngen's facilities); he "walks" there and buys the step's line at that counter through the use world's
//   till (useworld.js makeUseWorld().buy, the same call the shop card's keys make), which tells the errand (onSale).
//   pass: every errand names real till lines; for every errand the town can serve: each step's way is a real place, each
//   sale moves the wallet by its price and puts its papers in the satchel, the errand finishes, he is paid back more than
//   he spent, and the town's books balance after every step (social/town.js).
//   node tests/errand.mjs        exit 1 on any failure
const ctx = new Proxy({}, { get: (t, k) => typeof k === 'string' && /^[a-z]/.test(k) ? (t[k] ??= function () { return { addColorStop() {}, width: 10, data: new Uint8ClampedArray(4) }; }) : undefined, set: () => true });
globalThis.document = { createElement: () => ({ width: 0, height: 0, getContext: () => ctx, style: {} }) };
globalThis.location = { search: '' };
const C = await import('../src/open/citygen.js');
const { makeTownWorld } = await import('../src/open/towngen.js');
const { makeTown, pay, insideMoney, outsideNet } = await import('../src/social/town.js');
const { makeUseWorld } = await import('../src/open/useworld.js');
const { makeErrands, ERRANDS } = await import('../src/open/errands.js');
const { FEES } = await import('../src/open/till.js');
const { setUseYear } = await import('../src/open/use.js');
const { toSeed } = await import('../src/world/seed.js');

const fails = [], fail = m => fails.push(m), out = [];
for (const e of ERRANDS) for (const [type, id] of e.steps) if (!(FEES[type] || []).some(g => g.id === id)) fail(`${e.id}: ${type} has no line "${id}"`);
const world = toSeed('n1m21n'), W = makeTownWorld(world, { PX: C.PX, PZ: C.PZ, beachZ0: C.BEACH_Z0, farMat: c => c }); C.setTownWorld(W);
const places = [...new Map([...W.index.values()].flatMap(e => e.fac.map(q => q.whole || q)).map(f => [f, { name: f.name, x: f.x, z: f.z, id: f.id }])).values()];
const T = makeTown({ seed: 'n1m21n' }); setUseYear(T.year || 1990);
const H = { money: 80, pos: { x: 0, z: 0 } }, items = {}, said = [];
const wallet = { get: () => H.money, set: v => { H.money = v; } };
const satchel = { have: id => items[id] || 0, add(id, k = 1) { items[id] = (items[id] || 0) + k; }, remove(id, k = 1) { if ((items[id] || 0) < k) return false; items[id] -= k; return true; }, total: () => Object.values(items).reduce((a, b) => a + b, 0) };
const ui = { shop() {}, prompt() {} };
const t11 = 2 * 1440 + 11 * 60;                                        // a Wednesday, 11:00 in use.js's week
let ERR; const UW = makeUseWorld({ T, pay, wallet, satchel, say: t => said.push(t), ui, currency: { one: 'coin', many: 'coins' }, simMin: () => t11, onSale: (type, g) => ERR.onSale(type, g) });
ERR = makeErrands({ T, pay, places: () => places, wallet, satchel, say: t => said.push(t), simMin: () => t11, seed: world });
const books = () => Math.abs(insideMoney(T) - outsideNet(T)) < 1;
if (!books()) fail('books off before');

// run every errand the town can serve, by forcing the pick
let served = 0, walked = 0;
for (const e of ERRANDS) {
  if (!e.steps.every(([type]) => places.some(p => p.name === type))) { out.push(`${e.id.padEnd(9)} the town has no ${e.steps.find(([t]) => !places.some(p => p.name === t))[0]}`); continue; }
  ERR.drop(); ERR.state.errand = null; const r0 = ERR.offer(H.pos); if (!r0) { fail('no errand offered'); break; }
  Object.assign(ERR.state, { errand: e, step: 0, spent: 0 });                  // this one, whichever the phone picked
  const w0 = H.money, log = []; let ok = true;
  for (let s = 0; s < e.steps.length && ok; s++) {
    const way = ERR.way(H.pos); if (!way?.place) { fail(`${e.id}: no way for step ${s + 1}`); ok = false; break; }
    walked += way.dist; H.pos = { x: way.place.x, z: way.place.z };
    const [type, id] = e.steps[s];
    if (way.place.name !== type) fail(`${e.id}: the way led to a ${way.place.name}, wanted ${type}`);
    // at the counter: the use world opens the till of the place's type (as E at a counter point does), he presses the line's key
    UW.openCounter({ kind: 'buy', till: type, facility: { id: way.place.id, type, name: type } });
    const k = FEES[type].findIndex(g => g.id === id), m0 = H.money, r = UW.buy(k); UW.close?.();
    if (!r?.ok) { fail(`${e.id}: ${type} refused ${id}: ${r?.say}`); ok = false; break; }
    if (ERR.state.errand && H.money !== m0 - r.paid) fail(`${e.id}: wallet ${m0} -> ${H.money} for ${r.paid}`);
    if (!books()) fail(`${e.id}: books off after ${id}`);
    log.push(`${id} ${r.paid}`);
  }
  if (!ok) continue;
  if (ERR.state.errand) { fail(`${e.id}: still on after its last step (step ${ERR.state.step})`); continue; }
  served++;
  out.push(`${e.id.padEnd(9)} ${log.join(', ').padEnd(40)} wallet ${w0} -> ${H.money}  ${said[said.length - 1]}`);
  if (H.money <= w0) fail(`${e.id}: not paid back (${w0} -> ${H.money})`);
}
out.push(`served ${served} of ${ERRANDS.length} errands, walked ${Math.round(walked)} m, books ${books() ? 'balance' : 'OFF'}, satchel ${JSON.stringify(items)}, ledger errands ${T.flow.errands}`);
if (served < 5) fail(`only ${served} errands ran end to end`);
console.log(out.join('\n'));
if (fails.length) { console.log(`\nFAIL ${fails.length}:\n  ` + fails.join('\n  ')); process.exit(1); }
console.log('PASS');
