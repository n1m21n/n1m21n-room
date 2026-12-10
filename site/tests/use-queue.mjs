// S2 + S3 logic, headless: queues (join, full, serve, next, leave), the four refusals (staff only, closed, full, wrong
// item), use points found from userData.use, and the till (a stamp bought through the town ledger lands in the satchel).
//   node tests/use-queue.mjs        exit 1 on any failure
import * as THREE from 'three';
import { makeQueue, HERO, NEXT_LINES } from '../src/open/queue.js';
import { VERBS, VERB_IDS, collectUse, pickUse, checkUse, promptFor, describeUse, makeUser } from '../src/open/use.js';
import { makeTill, FEES, priceList, describeTill } from '../src/open/till.js';
import { DOCS, DOC_IDS, ITEM_IDS, makeItem } from '../src/open/items.js';
import { stateAt, hoursFor } from '../src/open/hours_stub.js';
import { pay, insideMoney, outsideNet } from '../src/social/town.js';
import { rng } from '../src/world/seed.js';

let fails = 0, n = 0;
const ok = (c, msg) => { n++; if (!c) { fails++; console.log('FAIL ' + msg); } else console.log('ok   ' + msg); };
const MON = 0, at = (d, h, m = 0) => d * 1440 + h * 60 + m;

// ---- verbs and documents
ok(VERB_IDS.length === 13 && ['sit', 'lie', 'read', 'buy', 'pay', 'post', 'pray', 'wash', 'watch', 'work', 'ring', 'call', 'open'].every(v => VERBS[v]), 'the 13 verbs are declared');
ok(VERB_IDS.every(v => VERBS[v].act && VERBS[v].say), 'every verb has a pose (acts.js) and prompt words');
ok(['ticket', 'stamp', 'letter', 'receipt', 'book', 'prescription', 'ration_card', 'token', 'certificate'].every(d => DOCS[d]), 'the 9 documents exist');
ok(DOC_IDS.every(id => { const it = makeItem(id); return it.group.children.length > 0 && it.def === DOCS[id]; }), 'every document has a model');
ok(ITEM_IDS.length === 5 && !ITEM_IDS.some(id => DOCS[id]), 'food list unchanged (F never eats a stamp)');

// ---- the queue
{
  const q = makeQueue({ at: { x: 0, z: 1 }, dir: { x: 0, z: 1 }, cap: 3, serve: 2, rng: rng(7) });
  ok(q.join('a').place === 0 && q.join('b').place === 1, 'join: places 0, 1');
  ok(q.join(HERO).place === 2, 'hero joins third');
  const full = q.join('c'); ok(!full.ok && full.why === 'full', 'a fourth is refused: full');
  ok(!q.join(HERO).ok && q.join(HERO).why === 'already', 'joining twice is refused');
  const s2 = q.slot(2); ok(Math.abs(s2.z - (1 + 1.6)) < 1e-9 && Math.cos(s2.yaw) < -0.999999, 'slot 2 is 1.6 m back, facing the counter');
  q.events();
  let ev = q.step(1.0); ok(!ev.length && q.front === 'a', 'a still being served after 1 s');
  ev = q.step(1.1); const nx = ev.find(e => e.type === 'next');
  ok(ev.some(e => e.type === 'served' && e.who === 'a') && nx && nx.who === 'b' && NEXT_LINES.includes(nx.line), 'after 2 s: a served, clerk says next to b');
  ok(q.placeOf(HERO) === 1, 'hero stepped up to 2nd');
  q.step(2.1); ok(q.front === HERO, 'b served, hero at the counter');
  ev = q.step(30); ok(q.front === HERO && !ev.some(e => e.type === 'served'), 'the hero is never timed out at the counter');
  q.join('d'); q.events();
  ok(q.done(HERO) && q.front === 'd' && q.events().some(e => e.type === 'next' && e.who === 'd'), 'hero done: clerk says next to d');
  q.join(HERO); q.events(); ok(q.leave(HERO) && q.placeOf(HERO) < 0, 'leaving the line');
  ok(!q.done('nobody'), 'done by someone not at the front does nothing');
  const q2 = makeQueue({ rng: rng(7) }), q3 = makeQueue({ rng: rng(7) });
  for (const x of [q2, q3]) { x.join('a'); x.join('b'); x.step(5); }
  ok(JSON.stringify(q2.events()) === JSON.stringify(q3.events()), 'same seed, same clerk lines');
}

// ---- use points from userData.use, and the refusals
const room = new THREE.Group(); room.userData.facility = { id: 'po1', type: 'post office' };
const counter = new THREE.Object3D(); counter.position.set(0, 0, -1); counter.userData.use = [{ kind: 'buy', face: Math.PI, z: 0.9, queue: 'po1/c1', h: 0.95 }];
const back = new THREE.Object3D(); back.position.set(2, 0, -2); back.userData.use = [{ kind: 'work', face: Math.PI, staffOnly: true }];
const box = new THREE.Object3D(); box.position.set(-3, 0, 0); box.rotation.y = Math.PI / 2; box.userData.use = [{ kind: 'post', face: 0, z: 0.4, needs: ['letter', 'stamp'] }];
const bench = new THREE.Object3D(); bench.position.set(3, 0, 2); bench.userData.use = [{ kind: 'sit', face: 0 }, { kind: 'bogus' }];
room.add(counter, back, box, bench);
const P = collectUse(room);
ok(P.length === 4, 'four use points found, the unknown verb skipped');
ok(P.every(p => p.facility?.type === 'post office'), 'each knows its facility');
const pBuy = P.find(p => p.kind === 'buy'), pWork = P.find(p => p.kind === 'work'), pPost = P.find(p => p.kind === 'post'), pSit = P.find(p => p.kind === 'sit');
ok(Math.abs(pBuy.pos.z - -0.1) < 1e-6, 'feet point in world space (counter z -1 + 0.9)');
ok(Math.abs(pPost.pos.x - (-3 + 0.4)) < 1e-6 && Math.abs(pPost.yaw - Math.PI / 2) < 1e-6, 'rotated postbox: point and facing turned with it');
ok(pickUse(P, new THREE.Vector3(0, 0, 0.3), Math.PI) === pBuy, 'pick: the counter in front of him');
ok(pickUse(P, new THREE.Vector3(10, 0, 10), 0) === null, 'pick: nothing out of reach');
const q = makeQueue({ id: 'po1/c1', at: pBuy.pos, dir: { x: 0, z: 1 }, cap: 2, rng: rng(1) });
const bag = {}; const have = id => bag[id] || 0;
const ctx = { who: HERO, simMin: at(MON, 11), have, queues: { 'po1/c1': q } };
ok(checkUse(pBuy, ctx).ok, 'open on a Monday at 11:00');
let r = checkUse(pWork, ctx); ok(!r.ok && r.why === 'staff', 'refusal: staff only');
ok(checkUse(pWork, { ...ctx, staff: true }).ok, 'staff may use it');
r = checkUse(pBuy, { ...ctx, simMin: at(MON, 8, 30) }); ok(!r.ok && r.why === 'closed' && /opens \d\d:\d\d/.test(r.short), `refusal: closed (${r.short})`);
r = checkUse(pBuy, { ...ctx, simMin: at(6, 11) }); ok(!r.ok && r.why === 'closed', `closed on Sunday (${r.short})`);
r = checkUse(pBuy, { ...ctx, simMin: at(MON, 18) }); ok(!r.ok && /tomorrow/.test(r.short), `after hours: ${r.short}`);
q.join('x'); q.join('y'); r = checkUse(pBuy, ctx); ok(!r.ok && r.why === 'full', 'refusal: the line is full');
q.leave('y'); ok(checkUse(pBuy, ctx).ok, 'room again after one leaves');
pSit.who = 'someone'; r = checkUse(pSit, ctx); ok(!r.ok && r.why === 'full' && /sitting/.test(r.say), 'refusal: seat taken'); pSit.who = null;
r = checkUse(pPost, ctx); ok(!r.ok && r.why === 'item' && r.missing.length === 2, `refusal: wrong item (${r.say})`);
bag.letter = 1; r = checkUse(pPost, ctx); ok(!r.ok && r.missing.join() === 'stamp', 'still needs the stamp');
bag.stamp = 1; ok(checkUse(pPost, ctx).ok, 'letter and stamp: may post');
ok(checkUse(pBuy, { ...ctx, stateAt, hoursFor, simMin: at(MON, 3) }).why === 'closed', 'the S4 signature can be passed in');
// prompts
ok(promptFor(pBuy, checkUse(pBuy, ctx), ctx)[0][1].startsWith('join the line (1 ahead)'), 'prompt: join the line (1 ahead)');
q.join(HERO); ok(promptFor(pBuy, checkUse(pBuy, ctx), ctx)[0][0] === 'Q', 'prompt in line: leave, with his place');
q.done('x'); ok(promptFor(pBuy, checkUse(pBuy, ctx), ctx)[0][1] === 'buy', 'prompt at the front: buy');
ok(promptFor(pWork, checkUse(pWork, ctx), ctx)[0][1] === 'work here · staff only', 'a refusal still has a prompt (no dead tap)');
// pose contacts: hands land on the counter top in front of him
{
  const u = makeUser({ R: null, hero: null }), c = u.contacts(pBuy);
  ok(Math.abs(c.R.y - 0.95) < 1e-6 && c.R.z < pBuy.pos.z, 'buy: right hand on the counter top, in front');
  u.start(pPost); let done = null; for (let i = 0; i < 100 && !done; i++) done = u.tick(0.05); ok(done === 'done', 'a timed use (post) ends by itself');
}
const D = describeUse(P); ok(D.length === 4 && D.every(d => d.verb && d.pose && d.forms.length === 3), 'gate evidence: every point has a verb, a pose and 3 input forms');

// ---- the till: buy a stamp through the ledger
{
  const T = { ext: {}, flow: {}, pool: { money: 0 }, people: [], hh: new Map(), biz: [] };
  const wallet = { v: 20, get() { return this.v; }, set(x) { this.v = x; } };
  const items = {}; const satchel = { have: id => items[id] || 0, add(id, k = 1) { items[id] = (items[id] || 0) + k; }, remove(id, k = 1) { if ((items[id] || 0) < k) return false; items[id] -= k; return true; }, total: () => Object.values(items).reduce((a, b) => a + b, 0) };
  const till = makeTill({ T, pay, facility: { id: 'po1', type: 'post office' }, wallet, satchel, seed: 1 });
  const k = till.goods.findIndex(g => g.id === 'stamp'), price = till.goods[k].price;
  const in0 = insideMoney(T), out0 = outsideNet(T);
  const s = till.ring(k);
  ok(s.ok && satchel.have('stamp') === 1 && satchel.have('receipt') === 1, `bought a stamp (${price}): stamp and receipt in the satchel`);
  ok(wallet.v === 20 - price && T.pool.money === price && T.flow.post === price, 'money moved: wallet down, town pool up, ledger flow "post"');
  ok(insideMoney(T) - in0 === price && outsideNet(T) - out0 === price, 'ledger whole: inside up by exactly what the outside paid in (the café till\'s convention)');
  const reg = till.goods.findIndex(g => g.id === 'register');
  r = till.quote(reg); ok(!r.ok && r.why === 'item' && r.missing.includes('letter'), 'register needs a letter: wrong item');
  till.ring(till.goods.findIndex(g => g.id === 'inland'));
  ok(till.ring(reg).ok && !satchel.have('letter') && !satchel.have('stamp'), 'registered: letter and stamp taken');
  wallet.v = 0; r = till.quote(k); ok(!r.ok && r.why === 'money', 'short of money: refused');
  ok(till.card('Next!').items.length === till.goods.length, 'the counter shows in the shop card');
  const free = makeTill({ T, pay, facility: { id: 'lib', type: 'library' }, wallet, satchel });
  ok(free.ring(0).ok && satchel.have('book') === 1 && T.flow.library === undefined, 'library: a book for free, no ledger row');
  const chem = makeTill({ T, pay, facility: { id: 'ch', type: 'chemist' }, wallet: { get: () => 50, set() {} }, satchel });
  ok(chem.quote(0).why === 'item', 'chemist without a prescription: wrong item');
}
ok(Object.keys(FEES).every(t => priceList(t, 3).every(g => (g.price >= 0 || g.why === 'wages') && g.gives.every(d => DOCS[d]) && g.needs.every(d => DOCS[d]))), 'every fee table names real documents (a negative price only as a wage)');
ok(JSON.stringify(priceList('post office', 9)) === JSON.stringify(priceList('post office', 9)), 'prices are seeded');
ok(describeTill('post office').length === 5, 'gate evidence: the post office till lists 5 lines with flows (3 goods, the morning paper (35 media r1), an hour sorting mail)');
ok(stateAt('hospital', at(6, 3)).open && !stateAt('post office', at(6, 11)).open, 'hours stub: hospital always, post office shut Sunday');

console.log(`\n${n - fails}/${n} passed`);
process.exit(fails ? 1 : 0);
