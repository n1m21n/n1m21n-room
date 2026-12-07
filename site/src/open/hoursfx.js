// S4 in the world (research/open-world/19-building-programme.md section 5): what a building shows by its hours.
// Kits return state parts ({ part, g, by }); towngen bakes them and registers them here with the plan facility they
// belong to; each frame (just before the scene draws) every registered part is shown or hidden from world/hours.js
// stateAt, and the lamps a kit gated ({ gate: 'town hall:school' } on a userData.lights entry) are switched with it.
//   shut   shown while closed (or, given by, while none of those parts of the building is open)
//   watch  shown while it is shut for the night (lights 'watch'): the watchman, his lamp
//   show   shown while any `by` part is open (show night bulbs)
//   wet    shown in the monsoon
//   glow   the night panes (towngen NIGHT_GLOWS): kept dark while its lights are not on
// Light gates are global by key ('<type>:<part>'), one building of a type per gate key (the town hall is one).
//   mountHours({ scene, now: () => ({ year, day, hour }), seed })   one call from open/main.js
import * as THREE from 'three';
import { stateAt, simMinOf } from '../world/hours.js';

export const HOURS_PARTS = new Set();
export const LIGHT_GATES = new Map();          // key -> false hides that light in lights.js pickLights
export const registerHours = (o, facility, part, by = null) => { o.userData.hours = { facility, part, by }; HOURS_PARTS.add(o); return o; };

const typeName = f => typeof f === 'string' ? f : f.type || f.name;
// plan 21 B3: a shut part with userData.hours.lock = { key, boxes, box } locks its doorway while shown: its boxes join the
// world's solids (solids3d.js), never while he stands inside the building's box [x0, z0, x1, z1] (closing time doesn't
// shut him in: the lock waits until he is out)
let SOLIDS = null, HERO = null;
export function hoursSolids(solids, hero) { SOLIDS = solids; HERO = hero; }
const _m = new THREE.Matrix4(), _v = new THREE.Vector3();
function locked(o, want) {
  const L = o.userData.hours.lock; if (!L || !SOLIDS) return;
  if (want && HERO) { const h = HERO(); if (h) { _v.set(h.x, 0, h.z).applyMatrix4(_m.copy(o.matrixWorld).invert()); const [x0, z0, x1, z1] = L.box; if (_v.x > x0 && _v.x < x1 && _v.z > z0 && _v.z < z1) want = false; } }
  if (want === !!L.on) return;
  L.on = want;
  if (want) { L.obj ??= Object.assign(new THREE.Object3D(), { boxes: L.boxes, matrixAutoUpdate: false }); L.obj.matrix.copy(o.matrixWorld); SOLIDS.add(L.key, L.obj); }
  else SOLIDS.remove(L.key);
}
let last = null;
export function mountHours({ scene, now, seed = 'n1m21n' }) {
  const cache = new Map();
  let key = '';
  const stateOf = (f, m) => { const k = (f.name || f) + '@' + (f.x | 0) + ',' + (f.z | 0); let s = cache.get(k); if (!s) cache.set(k, s = stateAt(f, m, { seed })); return s; };
  function apply() {
    const { year, day, hour } = now(), m = simMinOf(year, day % 365, hour);
    if ((m / 5 | 0) + '' !== key) { key = (m / 5 | 0) + ''; cache.clear(); }   // states change on the 5-minute
    for (const o of HOURS_PARTS) {
      let t = o; while (t.parent) t = t.parent;
      if (t !== scene) { if (o.userData.hours.seen) { HOURS_PARTS.delete(o); locked(o, false); } continue; }   // its chunk went (or is still building)
      o.userData.hours.seen = true;
      const { facility: f, part, by } = o.userData.hours, s = stateOf(f, m), any = by ? by.some(p => s.parts[p]) : s.open;
      if (part === 'shut') { o.visible = !any; locked(o, o.visible); }
      else if (part === 'watch') o.visible = s.lights === 'watch';
      else if (part === 'show') o.visible = any;
      else if (part === 'wet') o.visible = s.wet;
      else if (part === 'glow') o.visible = o.visible && s.lights === 'on';
      const ty = typeName(f);
      for (const [p, v] of Object.entries(s.parts)) LIGHT_GATES.set(`${ty}:${p}`, v);
      LIGHT_GATES.set(`${ty}:hall`, s.open && !s.parts.school || !!s.parts.office || !!s.parts.show);
      LIGHT_GATES.set(`${ty}:watch`, s.lights === 'watch');
      last = { type: ty, simMin: m, ...s };
    }
  }
  const prev = scene.onBeforeRender;
  scene.onBeforeRender = function (...a) { apply(); return prev.apply(this, a); };
  const api = { apply, state: () => last, parts: HOURS_PARTS, gates: LIGHT_GATES };
  globalThis.__hours = api;                    // tests: the hall's state as the world sees it
  return api;
}
