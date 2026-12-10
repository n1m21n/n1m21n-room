// S6 + S7 in the open world: one mount (main.js) for how rooms sound and what they say.
//   - finds each building that declares rooms (userData.rooms) in the live chunks, once, and hangs its signs on it
//     (src/world/signs.js: door labels, exits)
//   - finds the room he is in, and runs its tone's crowd and the foley (src/world/roomtone.js); the room tone bed
//     itself plays from audio.js (places.json space_<kind>, by the room's kind)
//   - 'world:use' events ({ verb, x, y, z }) play that verb's foley where it happened (S2's use points fire them)
//   - the map shows the building's floor plan while he is inside one (a button flips to the town map)
// window.__roomsense (tests): tick(dt), report(), foley(verb, p), setCrowd(n | fn), plans.
import { makeRoomTone } from './roomtone.js';
import { signsFor, planOf, roomAt, floorPlan } from './signs.js';

// audio: makeAudio(); ui: makeUI(); chunks: main.js's Map of live chunks ({ g }); hero(): his position; yaw(): heading
// sites(): the streamed insides' groups (world/interiors.js SITES live floors: kit A floors, founded shops), scanned like a chunk's
export function mountRoomSense({ audio, ui, chunks, hero, yaw = () => null, sites = () => [] }) {
  const tone = makeRoomTone(audio), seen = new WeakSet(), plans = [];
  let cur = null, room = null, mode = 'plan', scanT = 0, last = performance.now();
  // the buildings with rooms in a chunk, once per chunk group
  const add = o => {
    if (!o.userData.rooms?.length || o.userData._signed) return;
    o.userData._signed = true; delete o.userData._plan;
    const s = signsFor(o); if (s.children.length) o.add(s);
    plans.push(planOf(o));
  };
  function scan() {
    for (const i in plans) if (!plans[i].o.parent) plans[i] = null;
    for (let i = plans.length - 1; i >= 0; i--) if (!plans[i]) plans.splice(i, 1);
    for (const c of chunks.values()) {
      if (!c.g || seen.has(c.g)) continue; seen.add(c.g);
      if (!c.rooms?.length) continue;                                     // roomsOf found none: nothing to walk
      c.g.traverse(add);
    }
    for (const g of sites()) if (!seen.has(g)) { seen.add(g); g.traverse(add); }
  }
  function where(p) {
    for (const pl of plans) { const r = roomAt(pl, p); if (r) return [pl, r]; }
    return [null, null];
  }
  // the map: his building's plan while inside, else the town (the button flips it)
  const card = document.querySelector('.card.map'), cv = card?.querySelector('canvas'), head = card?.querySelector('.mhead');
  let flip = null;
  if (head) {
    flip = document.createElement('button'); flip.className = 'mplan pill'; flip.type = 'button'; flip.hidden = true;
    flip.style.cssText = 'min-width:44px;min-height:44px;margin-right:6px;';   // pillar 17: a 44 pt touch target
    flip.onclick = () => { mode = mode === 'plan' ? 'town' : 'plan'; flip.textContent = mode === 'plan' ? 'town map' : 'floor plan'; ui.drawMap(); };
    flip.textContent = 'town map'; head.insertBefore(flip, head.querySelector('.x'));
  }
  const drawTown = ui.drawMap.bind(ui);
  ui.drawMap = () => {
    if (flip) flip.hidden = !cur;
    if (!cur || mode !== 'plan' || !cv || card.hidden) return drawTown();
    const w = floorPlan(cv.getContext('2d'), cv.width, cv.height, cur, hero(), yaw());
    card.querySelector('.mwhere').textContent = w;
  };

  addEventListener('world:use', e => { const d = e.detail || {}; tone.foley(d.verb, d.x != null ? { x: d.x, y: d.y, z: d.z } : null); });

  function frame(t) {
    const dt = Math.min(0.1, (t - last) / 1000); last = t;
    if ((scanT -= dt) < 0) { scanT = 1; scan(); }
    const p = hero();
    if (p) { [cur, room] = where(p); tone.tick(dt, room); }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  const api = {
    get plans() { return plans; }, get room() { return room; }, get building() { return cur?.B?.name?.en || null; },
    tick: (dt = 0.1) => { scan(); const p = hero(); if (p) { [cur, room] = where(p); tone.tick(dt, room); } return api.report(); },   // a manual-stepped frame (tests: ?manual=1 runs no rAF)
    foley: (verb, p) => tone.foley(verb, p),
    setCrowd: v => tone.setCrowdSource(v == null ? null : typeof v === 'function' ? v : () => v),
    setCrowdSource: fn => tone.setCrowdSource(fn),
    report: () => ({ building: cur?.B?.name?.en || null, room: room ? { space: room.space, kind: room.kind } : null, plans: plans.length, signs: plans.map(pl => pl.o.getObjectByName('signs')?.userData.count), tone: tone.report(), map: mode }),
  };
  window.__roomsense = api;
  return api;
}
