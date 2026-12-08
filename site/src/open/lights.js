// Block N (design/materials-light-PLAN.md section 8D): night light sources of the open world, and the nearest 16 sent to
// the toon shader each frame (look.js uLP / uLC / uNL). Sources are data the kits leave behind:
//   o.userData.lights = [{ x, y, z, kind, n? }]   points local to o (baked streets, buildings)
//   o.userData.light  = kind                       o itself is the light (the old alley's live bulbs)
// Colours from colour temperature: sodium ~2000 K, LED ~4000 K, tube ~6500 K, incandescent bulbs ~2400 K.
import * as THREE from 'three';
import { shared } from '../look.js';
import { LIGHT_GATES } from './hoursfx.js';

// col: light colour; I: strength at the 2 m core; reach: metres to zero; cone: cos of a street head's pool edge (0 = all round)
export const KINDS = {
  sodium: { col: '#FFB870', I: 4.2, reach: 13, cone: 0.66 },   // plan 26 D2: #FF9A3C went deep red in linear light (red streaks); amber as photographed
  led:    { col: '#FFE2C4', I: 5.5, reach: 16, cone: 0.64 },
  tube:   { col: '#E6F2FF', I: 1.4, reach: 8, cone: 0 },
  shop:   { col: '#FFD49A', I: 1.7, reach: 7, cone: 0 },
  bulbs:  { col: '#FFB347', I: 0.9, reach: 6, cone: 0 },
  window: { col: '#F7D774', I: 0.6, reach: 7, cone: 0 },
  canopy: { col: '#EAF4FF', I: 2.6, reach: 10, cone: 0 },    // a tube under a stall roof 4-5 m up: brighter, so its pool reaches the floor
  head:   { col: '#FFF1D6', I: 1.6, reach: 7, cone: 0 },     // a car's headlamp pool, 4.5 m ahead of the bumper line
};
const COL = Object.fromEntries(Object.entries(KINDS).map(([k, v]) => [k, new THREE.Color(v.col)]));
export const MAXL = 16;

// every light under root, in world space (root must already sit in the scene where it will stay)
export function lightsOf(root) {
  const out = [], v = new THREE.Vector3();
  if (!root) return out;
  root.updateMatrixWorld(true);
  root.traverse(o => {
    if (o.userData.light && KINDS[o.userData.light]) { v.setFromMatrixPosition(o.matrixWorld); out.push({ x: v.x, y: v.y, z: v.z, kind: o.userData.light, n: 1 }); }
    for (const l of o.userData.lights || []) { if (!KINDS[l.kind]) continue; v.set(l.x, l.y, l.z).applyMatrix4(o.matrixWorld); out.push({ x: v.x, y: v.y, z: v.z, kind: l.kind, n: l.n || 1, gate: l.gate }); }
  });
  return out;
}

// the nearest MAXL lights to the eye, strongest first in the array order the shader walks. A light fades out as it nears
// the distance of the first one left out, so none pops when the set changes. on: 0 by day .. 1 at night
const cand = [];
export function pickLights(sources, eye, on, R = 50) {
  const LP = shared.uLP.value, LC = shared.uLC.value;
  cand.length = 0;
  if (on > 0.001) for (const list of sources) for (const l of list) {
    if (l.gate && LIGHT_GATES.get(l.gate) === false) continue;            // S4: a lamp whose part of the building is shut
    const d = Math.hypot(l.x - eye.x, l.z - eye.z);
    if (d < R + KINDS[l.kind].reach) cand.push({ l, d });
  }
  cand.sort((a, b) => a.d - b.d);
  const cut = cand.length > MAXL ? cand[MAXL].d : R + 15, n = Math.min(MAXL, cand.length);
  for (let i = 0; i < n; i++) {
    const { l, d } = cand[i], k = KINDS[l.kind], f = on * (1 - THREE.MathUtils.smoothstep(d, cut * 0.7, cut));
    const I = k.I * (l.kind === 'window' ? Math.sqrt(l.n) : 1) * f;
    LP[i].set(l.x, l.y, l.z, f > 0 ? k.reach : 0);
    LC[i].set(COL[l.kind].r * I, COL[l.kind].g * I, COL[l.kind].b * I, k.cone);
  }
  shared.uNL.value = n;
  return n;
}
