// S2 + S3 in the open world (wave 2 of research/open-world/19-building-programme.md). use-lab.html proved use points,
// queues and tills on a grey box; this is the same loop for the town: a building registers the object that carries its
// userData.use (a baked shell shares its userData, so the points survive the bake), and main.js asks here first what E
// does, what the prompt says and whether the counter card is open.
//   registerUse(obj)                        a building's use points join the world (dropped again when obj leaves the scene)
//   makeUseWorld({ T, pay, wallet, satchel, say, ui, currency, staff(), simMin(), user?, onSale?(type, good) })
//     uw.prompt(pos, yaw)                   [[key, words]...] for the point here, or null (nothing here: main's own chain)
//     uw.use(pos, yaw)                      E: true if a use point took it
//     uw.leave()                            Q: out of the line, true if he was in one
//     uw.step(dt, pos) -> { x, z, yaw }?    the slot to walk to while he waits in a line (null when free)
//     uw.shopOpen / uw.buy(k) / uw.close()  the counter card (ui.shop), routed from main's onBuy / onClose
// Seats ('sit') stay with main.js's own seats; every other verb is here.
import { localLevel } from './agents/market.js';
import { collectUse, pickUse, checkUse, promptFor, realState } from './use.js';
import { makeQueue, HERO } from './queue.js';
import { makeTill } from './till.js';
import { rng, hash32 } from '../world/seed.js';

const ROOTS = new Set();
export const registerUse = o => { o.userData.useAt = performance.now(); ROOTS.add(o); return o; };
// a group going away for good (a chunk, a ghost that faded out, an inside he left): its use roots go with it. Kept here,
// a root held its whole building and, through its parent, the street around it: every street he drove past stayed in
// memory (play/heap.mjs: the stadium visited twice, 256 MB of arrays the first time and 775 MB the second)
export function forgetUse(g) {
  if (!g) return;
  for (const o of ROOTS) for (let p = o; p; p = p.parent) if (p === g) { ROOTS.delete(o); break; }
}
// [S: a shape] a root not in the scene this long after it was made never will be: a street built and dropped before
// he looked (a stepped build takes well under this)
const UNSEEN_MS = 60000;
const live = o => { for (let p = o; p; p = p.parent) if (p.isScene) return true; return false; };

// what a verb with no counter does when he uses it (the act itself is the pose; this is the line under it)
const SAYS = {
  read: p => `You read ${p.label || 'the notices'}.`,
  watch: p => `You stop and watch ${p.label || 'for a while'}.`,
  work: () => 'You go in to work.',
  ring: () => 'You ring the bell.', call: () => 'You make a call.', pray: () => 'You stand a while.', wash: () => 'You wash your hands.',
};
const CLERKS = { 'town hall tickets': { name: 'Box office clerk', given: 'Clerk' }, 'town hall': { name: 'Office clerk', given: 'Clerk' } };

//   onLarder(p) -> words                    a home's larder (step 15): what the household has in it (main.js)
//   onRadio(p) -> words                     a home's radio set (step 16): on or off, the town's programme (main.js)
//   stockOf(p) -> { get, take } | null      the shelf behind a counter that sells by weight (a founded grocer: main.js)
export function makeUseWorld({ T, pay, wallet, satchel, say, ui, currency, staff = () => false, simMin = () => null, greet = () => null, user = null, onSale = null, stockOf = () => null, showOf = () => null, onNotice = () => null, onLarder = null, onRadio = null, shut = () => null, about = () => null }) {
  let pts = [], key = '', open = null;
  const queues = {}, tills = {};
  // what he owes each grocer, and what each has made from him (till.js slate), saved beside his purse
  const SLATES = 'n1m21n.world.slate.v1';
  let books = {}; try { books = JSON.parse(localStorage.getItem(SLATES) || '{}') || {}; } catch { /* none saved, or no storage */ }
  const keepBooks = () => { try { localStorage.setItem(SLATES, JSON.stringify(books)); } catch { /* private mode */ } };
  function points() {
    const lr = [...ROOTS].filter(live), k = lr.map(o => o.uuid).join();
    if (k !== key) {
      key = k; pts = lr.flatMap(o => collectUse(o)).filter(p => p.kind !== 'sit');
      const now = performance.now();
      for (const o of ROOTS) if (lr.includes(o)) o.userData.useSeen = true; else if (o.userData.useSeen || now - (o.userData.useAt || 0) > UNSEEN_MS) ROOTS.delete(o);   // a floor the interiors runtime freed, or one never shown
      for (const p of pts) if (p.queue && !queues[p.queue]) {
        const b = { x: -Math.sin(p.yaw), z: -Math.cos(p.yaw) };     // the line runs back from the counter, away from where he faces
        queues[p.queue] = makeQueue({ id: p.queue, at: { x: p.pos.x, z: p.pos.z }, dir: b, cap: 6, serve: 4, gap: 0.85, rng: rng(hash32(p.queue)) });
      }
    }
    return pts;
  }
  const ctx = () => ({ who: HERO, staff: staff(), simMin: simMin(), have: id => satchel.have(id) || 0, queues });
  const sameFloor = (p, pos) => Math.abs(pos.y - p.pos.y) < 1.6;
  function nearLine(q, pos) {
    const a = q.slot(0), b = q.slot(Math.max(1, q.length));
    const vx = b.x - a.x, vz = b.z - a.z, L2 = vx * vx + vz * vz || 1, t = Math.max(0, Math.min(1, ((pos.x - a.x) * vx + (pos.z - a.z) * vz) / L2));
    return Math.hypot(pos.x - (a.x + vx * t), pos.z - (a.z + vz * t)) < 1.2;
  }
  function current(pos, yaw) {
    const ps = points().filter(p => sameFloor(p, pos));
    for (const p of ps) if (p.queue) { const q = queues[p.queue]; if (q.placeOf(HERO) >= 0 || nearLine(q, pos)) return p; }
    return pickUse(ps.filter(p => !p.queue), pos, yaw, 1.4);
  }
  // checkUse, plus S4's parts: a counter that belongs to one part of the building (the office) is shut when that part is
  function check(p) {
    const c = checkUse(p, ctx());
    const why = c.ok && shut(p); if (why) return { ok: false, why: 'closed', short: 'closed', say: why };   // 35 politics r1: no clerk paid today
    if (!c.ok || !p.part || simMin() == null) return c;
    let st = null; try { st = realState(p.facility, simMin()); } catch { /* no S4 for it */ }
    return st?.parts && st.parts[p.part] === false ? { ok: false, why: 'closed', short: 'closed', say: `The ${p.part} is shut just now.` } : c;
  }
  function tillOf(p) {
    const type = p.till || p.facility?.type || p.facility;
    return tills[p.lot || type] ||= makeTill({ T, pay, show: () => showOf(p), book: type === 'grocer' ? (books[p.lot || type] ||= {}) : {}, onBook: keepBooks, facility: { id: `use:${p.lot || type}`, type, name: p.name || (type === 'town hall tickets' ? 'Town hall box office' : type === 'town hall' ? 'Town hall office' : type) }, wallet, satchel, seed: hash32(p.lot || type), currency, stock: stockOf(p), local: p.lot && type === 'grocer' ? () => localLevel(T, p.lot) : null });   // 35 Markets r1
  }
  function draw(line) { ui.shop({ ...open.till.card(line, CLERKS[open.till.facility.type] || { name: 'the counter', given: 'Clerk' }), about: about(open.p)?.line }); }
  function openTill(p) {
    open = { p, till: tillOf(p) }; ui.prompt([]); draw(greet(p) || 'Yes? What will it be?');   // 35 A: the counter's day (main.js greet)
    user?.start(p);
  }
  const uw = {
    get shopOpen() { return !!open; },
    get card() { return open ? { ...open.till.card(''), about: about(open.p)?.line } : null; },          // what the counter card shows (tests: the boot strips the HUD cards)
    get points() { return points(); },
    queues,
    inLine() { return Object.values(queues).some(q => q.placeOf(HERO) >= 0); },
    prompt(pos, yaw) {
      if (open) return [];
      const p = current(pos, yaw); if (!p) return null;
      const pr = promptFor(p, check(p), ctx());
      return this.inLine() ? [...pr, ['Q', 'leave the line']] : pr;
    },
    use(pos, yaw) {
      const p = current(pos, yaw); if (!p) return false;
      const c = check(p);
      if (!c.ok) { say(c.say); return true; }
      if (p.queue) {
        const q = queues[p.queue], at = q.placeOf(HERO);
        if (at < 0) { const r = q.join(HERO); say(r.ok ? (r.place ? `You join the line · ${r.place} ahead of you` : 'You walk up to the counter.') : (r.say || 'The line is full.')); return true; }
        if (at > 0) { say('Wait your turn.'); return true; }
        openTill(p); return true;
      }
      if (p.till) { openTill(p); return true; }
      if (p.larder && onLarder) { user?.start(p); say(onLarder(p)); return true; }
      if (p.kind === 'radio' && onRadio) { user?.start(p); say(onRadio(p)); return true; }
      const note = p.kind === 'read' && /notices/.test(p.label || '') ? onNotice(p) : null;
      if (note) { user?.start(p); say(note); return true; }
      user?.start(p); say(p.say ? p.say : p.label && p.label.startsWith(p.kind + ' ') ? `You ${p.label}.` : (SAYS[p.kind] || (() => 'You do it.'))(p));
      return true;
    },
    leave() { for (const q of Object.values(queues)) if (q.placeOf(HERO) >= 0) { q.leave(HERO); say('You step out of the line.'); return true; } return false; },
    openCounter(p) { openTill(p); },                                  // the counter's card for a use point p (E at the counter; tests)
    buy(k) { if (!open) return; const r = open.till.ring(k); draw(r.say); if (r.ok) onSale?.(open.till.facility.type, r.good); return r; },   // onSale: errands.js (plan 21 B6)
    close() {
      if (!open) return; const p = open.p; open = null; ui.shop(null); user?.stop();
      if (p.queue) queues[p.queue].done(HERO);
    },
    step(dt, pos) {
      for (const q of Object.values(queues)) q.step(dt);
      if (open && Math.hypot(pos.x - open.p.pos.x, pos.z - open.p.pos.z) > 1.8) uw.close();
      for (const q of Object.values(queues)) {
        const at = q.placeOf(HERO); if (at < 0) continue;
        const s = q.slot(at);
        if (Math.hypot(pos.x - s.x, pos.z - s.z) > 2.2) { q.leave(HERO); say('You left the line.'); continue; }
        return s;
      }
      return null;
    },
  };
  return uw;
}
