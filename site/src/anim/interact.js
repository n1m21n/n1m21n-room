// Runtime interaction through IK: a hand on a prop, a body on a seat, whatever clip or act is playing underneath.
// Each helper returns a spec patch for acts.js applyAct (ik / y / pole / grip), so it composes with a clip:
//   applyAct(man, { clip: { name: 'drink_soda', t }, ...join(holdPatch(man, 'R', () => cup.getWorldPosition(v)), seatPatch(0.485)) })
// Targets are re-read every frame, so a prop that moves (picked up, carried, swinging) keeps its hand on it.
import * as THREE from 'three';

export const HIP_ABOVE_SEAT = 0.135;          // hips joint above the seat surface when sitting (matches the desk act: seat 0.485, y -0.34)
const HIPS_REST_Y = 0.96;
const tmp = new THREE.Vector3();

// hand 'L' | 'R' -> wrist on a world point (a Vector3, or a function returning one); grip = a hand shape from acts.js GRIPS
export function holdPatch(man, hand, world, { grip = 'cup', pole = null } = {}) {
  const k = 'hand' + hand, get = typeof world === 'function' ? world : () => world;
  return {
    ik: { [k]: () => man.root.worldToLocal(tmp.copy(get())).toArray() },
    grip: { [k]: grip },
    ...(pole ? { pole: { [k]: pole } } : {}),
  };
}

// sit on a seat whose top is `seatTop` metres above the floor: hips onto the seat, feet planted flat in front of him
export function seatPatch(seatTop, { fz = 0.42, spread = 0.13, floor = 0 } = {}) {
  return {
    y: seatTop + HIP_ABOVE_SEAT - HIPS_REST_Y,
    ik: { footL: [spread, 0.115 + floor, fz], footR: [-spread, 0.115 + floor, fz] },
  };
}

// merge patches (ik, grip, pole, fk merge by key; y adds)
export function join(...ps) {
  const o = {};
  for (const p of ps) for (const [k, v] of Object.entries(p)) o[k] = k === 'y' ? (o.y || 0) + v : (v && typeof v === 'object' && !Array.isArray(v) && !(typeof v === 'function')) ? { ...o[k], ...v } : v;
  return o;
}

// stick a prop to a hand: call after applyAct. offset is in the hand bone's frame (metres)
export function carry(man, prop, hand, offset = [0, -0.1, 0]) {
  const b = man.bones['hand' + hand]; if (!b) return;
  b.updateWorldMatrix(true, false);
  prop.position.set(...offset).applyMatrix4(b.matrixWorld);
  b.getWorldQuaternion(prop.quaternion);
}
