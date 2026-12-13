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
import { stale, within } from './stale.js';

export const HOURS_PARTS = new Set();
export const LIGHT_GATES = new Map();          // key -> false hides that light in lights.js pickLights
// a part's own collision boxes (a baked group's o.boxes) come off it here, so the chunk's solids never take them: they
// join the world only while the part is shown (playtest 2026-12-12: the hidden shut leaves of every public building's
// street doors stood solid in the doorway all day, so nobody could walk in; the town hall's show and shut parts too)
export const registerHours = (o, facility, part, by = null) => {
  o.userData.hours = { facility, part, by };
  if (o.boxes?.length) { o.userData.hours.own = { key: `hours:${o.uuid}`, boxes: o.boxes, on: false }; o.boxes = null; }
  HOURS_PARTS.add(o); return o;
};
// a street going: its parts leave the list with it (a part waiting to be seen held the whole street)
export function forgetHours(g) { for (const o of HOURS_PARTS) if (within(o, g)) { HOURS_PARTS.delete(o); locked(o, false); solidWhileShown(o, false); } }
function solidWhileShown(o, want) {
  const S = o.userData.hours.own; if (!S || !SOLIDS || o.userData.hours.lock) return;   // a locked doorway: the lock is its solid
  if (want === S.on) return;
  S.on = want;
  if (want) { o.updateWorldMatrix(true, false); S.obj ??= Object.assign(new THREE.Object3D(), { boxes: S.boxes, matrixAutoUpdate: false }); S.obj.matrix.copy(o.matrixWorld); S.obj.matrixWorld.copy(o.matrixWorld); SOLIDS.add(S.key, S.obj); }
  else SOLIDS.remove(S.key);
}

const typeName = f => typeof f === 'string' ? f : f.type || f.name;
// plan 21 B3: a shut part with userData.hours.lock = { key, boxes, box } locks its doorway while shown: its boxes join the
// world's solids (solids3d.js), never while he stands inside the building's box [x0, z0, x1, z1] (closing time doesn't
// shut him in: the lock waits until he is out)
let SOLIDS = null, HERO = null;
export function hoursSolids(solids, hero) { SOLIDS = solids; HERO = hero; }
const _m = new THREE.Matrix4(), _v = new THREE.Vector3();
function heroIn(o) {
  const L = o.userData.hours.lock, h = L && HERO && HERO(); if (!h) return false;
  _v.set(h.x, 0, h.z).applyMatrix4(_m.copy(o.matrixWorld).invert()); const [x0, z0, x1, z1] = L.box; return _v.x > x0 && _v.x < x1 && _v.z > z0 && _v.z < z1;
}
function locked(o, want) {
  const L = o.userData.hours.lock; if (!L || !SOLIDS) return;
  if (want && heroIn(o)) want = false;
  if (want === !!L.on) return;
  L.on = want;
  if (want) { L.obj ??= Object.assign(new THREE.Object3D(), { boxes: L.boxes, matrixAutoUpdate: false }); L.obj.matrix.copy(o.matrixWorld); SOLIDS.add(L.key, L.obj); }
  else SOLIDS.remove(L.key);
}
// he is inside a place that has shut: its tubes are off, the watchman's lamp is all
export const insideShut = () => { for (const o of HOURS_PARTS) if (o.userData.hours.lock?.inLate) return true; return false; };
let last = null;
// plan 21 C6, night inside: with him inside a building at closing time the staff tell him (hours.js stateAt closing: the
// last 15 minutes), and once it is shut the watchman lets him out (the lock above waits for him); its watch lamp stays
// lit while he is in (LIGHT_GATES '<type>:watch'), kit A's own room lamps carry no gate, so the rooms never go black
export const CLOSING_SAYS = "The staff: \"We're closing in a few minutes, please finish up.\"";
export const LET_OUT_SAYS = 'The watchman unbolts the door for you: "Closed now. Out this way."';
export function mountHours({ scene, now, seed = 'n1m21n', say = null }) {
  const warned = [];
  const cache = new Map();
  let key = '';
  const stateOf = (f, m) => { const k = (f.name || f) + '@' + (f.x | 0) + ',' + (f.z | 0); let s = cache.get(k); if (!s) cache.set(k, s = stateAt(f, m, { seed })); return s; };
  function apply() {
    const { year, day, hour } = now(), m = simMinOf(year, day % 365, hour);
    if ((m / 5 | 0) + '' !== key) { key = (m / 5 | 0) + ''; cache.clear(); }   // states change on the 5-minute
    for (const o of HOURS_PARTS) {
      let t = o; while (t.parent) t = t.parent;
      if (t !== scene) { if (stale(o, o.userData.hours.seen)) { HOURS_PARTS.delete(o); locked(o, false); solidWhileShown(o, false); } continue; }   // its chunk went (or is still building)
      o.userData.hours.seen = true;
      const { facility: f, part, by } = o.userData.hours, s = stateOf(f, m), any = by ? by.some(p => s.parts[p]) : s.open;
      if (part === 'shut') {
        o.visible = !any; locked(o, o.visible);
        const L = o.userData.hours.lock;
        if (L) { const inn = heroIn(o), line = !inn ? null : !any ? LET_OUT_SAYS : s.closing ? CLOSING_SAYS : null;
          if (line && L.said !== line) { L.said = line; warned.push({ key: L.key, line, simMin: m }); say?.(line); }
          if (!inn || any && !s.closing) L.said = null;
          if (inn && !any) LIGHT_GATES.set(`${typeName(f)}:watch`, true), L.inLate = true; else L.inLate = false; }
      }
      else if (part === 'watch') o.visible = s.lights === 'watch';
      else if (part === 'show') o.visible = any;
      else if (part === 'wet') o.visible = s.wet;
      else if (part === 'glow') o.visible = o.visible && s.lights === 'on';
      solidWhileShown(o, o.visible);
      const ty = typeName(f);
      for (const [p, v] of Object.entries(s.parts)) LIGHT_GATES.set(`${ty}:${p}`, v);
      LIGHT_GATES.set(`${ty}:hall`, s.open && !s.parts.school || !!s.parts.office || !!s.parts.show);
      LIGHT_GATES.set(`${ty}:watch`, s.lights === 'watch' || !!o.userData.hours.lock?.inLate);
      last = { type: ty, simMin: m, ...s };
    }
  }
  const prev = scene.onBeforeRender;
  scene.onBeforeRender = function (...a) { apply(); return prev.apply(this, a); };
  const api = { apply, state: () => last, parts: HOURS_PARTS, gates: LIGHT_GATES, warned };
  globalThis.__hours = api;                    // tests: the hall's state as the world sees it
  return api;
}
