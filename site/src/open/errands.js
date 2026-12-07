// Plan 21 B6: errands. Somebody in town asks him for a thing on the phone (J); the errand names the counters it needs in
// order, built from the tills' own lists (till.js FEES), so every step is a sale he makes at a real counter: the till takes
// the money and puts the papers in the satchel, and the errand moves on when the right line is rung (useworld onSale).
// The way: the nearest place of the step's type that is open now (use.js realState), as a name, a distance and a heading.
// Done: the asker pays him back what he spent and a little over, through the town's ledger (social/town.js pay(), row
// 'errands', from the asker to 'ext:visitor', the account his own money counts in), so the books stay whole.
//   makeErrands({ T, pay, places, wallet, satchel, say, simMin, seed })
//     places()            [{ name (type), x, z, id? }]: the buildings that can serve a step
//     offer(pos)          a new errand when none is on: { id, who, ask, steps }, else the current one
//     onSale(type, good)  a till rang good at a counter of this type: the step moves on (returns true if it did)
//     way(pos)            the next step's place: { place, dist, dir, say } or null
//     line()              one line for the HUD, '' when none
//     state               { errand, step, done, paid }
import { rng, childSeed } from '../world/seed.js';
import { FEES } from './till.js';
import { realState } from './use.js';

// each errand: what is asked, then its steps as [counter type, the till line's id]; a step whose counter type is a list
// takes any of them. Every pair must name a line in FEES (tests/errand.mjs checks)
export const ERRANDS = [
  { id: 'letter', ask: 'post a registered letter to my son', steps: [['post office', 'inland'], ['post office', 'stamp'], ['post office', 'register']] },
  { id: 'medicine', ask: 'get my medicine, the doctor has to write the slip first', steps: [['health centre', 'opd'], ['health centre', 'see'], ['health centre', 'medicine']] },
  { id: 'bill', ask: 'pay the electricity bill before they cut us off', steps: [['utility offices', 'power']] },
  { id: 'ration', ask: 'get us a ration card from the taluka office', steps: [['taluka office', 'rationcard']] },
  { id: 'birth', ask: 'collect the baby\'s birth certificate', steps: [['municipal council', 'token'], ['municipal council', 'cert']] },
  { id: 'trunk', ask: 'ring my brother in the city, our line is dead', steps: [['telephone exchange', 'trunk']] },
  { id: 'book', ask: 'borrow a book for my daughter', steps: [['library', 'borrow']] },
  { id: 'fine', ask: 'pay my fine at the court, I can\'t take the day off', steps: [['court and sub-jail', 'fine']] },
  // plan 21 C5: an errand for every kit A type
  { id: 'fever', ask: 'see the doctor at the dispensary for me, I\'ve a fever and can\'t stand in the line', steps: [['dispensary', 'see']] },
  { id: 'ward', ask: 'take an OPD token at the hospital and get the doctor\'s slip filled', steps: [['hospital', 'opd'], ['hospital', 'see'], ['hospital', 'medicine']] },
  { id: 'aunt', ask: 'my aunt is in the nursing home, get a visitor\'s pass and sit with her', steps: [['nursing home', 'visit']] },
  { id: 'dog', ask: 'the street dog bit our pup, get the rabies jab at the vet', steps: [['vet clinic', 'jab']] },
  { id: 'challan', ask: 'pay my scooter challan at the police chowki', steps: [['police outpost', 'fine']] },
  { id: 'verify', ask: 'collect my character certificate from the police station, the job needs it', steps: [['police station', 'verify']] },
  { id: 'gift', ask: 'take a gift to the old age home kitchen for Aai\'s birthday', steps: [['old age home', 'give']] },
  { id: 'children', ask: 'drop a gift at the orphanage for the children', steps: [['orphanage', 'give']] },
  { id: 'bed', ask: 'book a bed at the women\'s hostel, my cousin comes in on the night bus', steps: [["women's hostel", 'room']] },
  { id: 'papers', ask: 'drop my papers at the office block, you need a visitor\'s pass at the desk', steps: [['office block', 'pass']] },
];
const WHO = ['your neighbour', 'the tailor downstairs', 'Amma next door', 'the teacher across the lane', 'your landlord', 'an old friend'];
const DIRS = ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'];
const priceOf = (type, id) => (FEES[type] || []).find(g => g.id === id);

export function makeErrands({ T = null, pay = null, places = () => [], wallet, satchel, say = () => {}, simMin = () => null, seed = 1 }) {
  const r = rng(childSeed(seed >>> 0, 'errands'));
  const S = { errand: null, step: 0, done: 0, paid: 0, spent: 0, who: null, asker: null };
  // he can only be sent where the town has such a place
  const can = e => e.steps.every(([type]) => places().some(p => p.name === type));
  function offer() {
    if (S.errand) return S.errand;
    const list = ERRANDS.filter(can); if (!list.length) { say('Nobody needs anything just now.'); return null; }
    const e = r.pick(list), people = T?.people?.filter(p => p.died == null && p.left == null && p.money > 50) || [];
    Object.assign(S, { errand: e, step: 0, spent: 0, who: r.pick(WHO), asker: people.length ? r.pick(people) : null });
    say(`The phone rings: ${S.who} asks you to ${e.ask}.`);
    return e;
  }
  function onSale(type, good) {
    const e = S.errand; if (!e || !good) return false;
    const [want, id] = e.steps[S.step];
    if (type !== want || good.id !== id) return false;
    S.spent += Math.max(0, good.price || 0); S.step++;
    if (S.step < e.steps.length) { say(`Errand: next, ${label(e.steps[S.step])}.`); return true; }
    // done: paid back with a tip, from the asker's own money when the town knows who that is
    const tip = 2 + Math.round(S.spent * 0.25), back = S.spent + tip;
    if (T && pay && S.asker) pay(T, S.asker, 'ext:visitor', back, 'errands'); else if (T && pay) pay(T, T.pool || 'ext:town', 'ext:visitor', back, 'errands');
    wallet.set(wallet.get() + back);
    say(`Errand done. ${S.who[0].toUpperCase() + S.who.slice(1)} pays you back ${back} (${tip} for your trouble).`);
    S.done++; S.paid += back; S.errand = null; S.step = 0; S.asker = null;
    return true;
  }
  const label = ([type, id]) => `${priceOf(type, id)?.label || id} at the ${type}`;
  function way(pos) {
    const e = S.errand; if (!e) return null;
    const [type] = e.steps[S.step], t = simMin();
    const open = p => { if (t == null) return true; try { return realState({ type, name: type, id: p.id }, t).open !== false; } catch { return true; } };
    const all = places().filter(p => p.name === type), ok = all.filter(open), pool = ok.length ? ok : all;
    if (!pool.length) return null;
    let best = null, bd = Infinity; for (const p of pool) { const d = Math.hypot(p.x - pos.x, p.z - pos.z); if (d < bd) { bd = d; best = p; } }
    const a = Math.atan2(best.x - pos.x, -(best.z - pos.z)), dir = DIRS[((Math.round(a / (Math.PI / 4)) % 8) + 8) % 8];   // north is -z
    const dist = Math.round(bd / 10) * 10;
    // plan 21 C5: a rush on there now (events.js: the money order queue, a camp, visiting hours) says so
    let rush = null; if (t != null && ok.length) try { rush = realState({ type, name: type, id: best.id }, t).events?.find(q => q.kind === 'rush') || null; } catch { /* */ }
    return { place: best, dist: bd, dir, open: ok.length > 0, rush, say: `${label(e.steps[S.step])}: ${dist < 15 ? 'right here' : `${dist} m ${dir}`}${ok.length ? '' : ' (shut now)'}${rush ? ` · ${rush.name} on now` : ''}` };
  }
  return {
    state: S, offer, onSale, way,
    line(pos) { const w = pos && way(pos); return S.errand ? `errand ${S.step + 1}/${S.errand.steps.length}: ${w ? w.say : label(S.errand.steps[S.step])}` : ''; },
    drop() { if (S.errand) say('You tell them you can\'t do it after all.'); S.errand = null; S.step = 0; S.asker = null; },
  };
}
