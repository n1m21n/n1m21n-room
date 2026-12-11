// Speed. Three recomposes every object's matrix every frame, moved or not: in a town of tens of thousands of parts that
// was about a seventh of the frame (tests/play/profile.mjs). Here an object keeps the position, turn and scale its
// matrix was made from, and the matrix (and with it everything under it) is redone only when one of them has changed,
// or the object has been put under a parent again.
import * as THREE from 'three';
import { CULL } from './cull.js';

const P = THREE.Object3D.prototype, compose = P.updateMatrix, add = P.add, remove = P.remove;
P.updateMatrix = function () {
  const p = this.position, q = this.quaternion, s = this.scale;
  let k = this._still;
  if (k === undefined) k = this._still = [NaN, 0, 0, 0, 0, 0, 0, 0, 0, 0];
  else if (k[0] === p.x && k[1] === p.y && k[2] === p.z && k[3] === q.x && k[4] === q.y && k[5] === q.z && k[6] === q.w && k[7] === s.x && k[8] === s.y && k[9] === s.z) return;
  k[0] = p.x; k[1] = p.y; k[2] = p.z; k[3] = q.x; k[4] = q.y; k[5] = q.z; k[6] = q.w; k[7] = s.x; k[8] = s.y; k[9] = s.z;
  compose.call(this);
};
// a thing put under a parent (again) stands somewhere new even if its own numbers are the same
const stir = list => { for (const o of list) if (o?.isObject3D) { o.matrixWorldNeedsUpdate = true; if (o._still) o._still[0] = NaN; } };
P.add = function (...o) { stir(o); return add.apply(this, o); };
P.remove = function (...o) { stir(o); return remove.apply(this, o); };

// A person or vehicle that is not shown is not moved either: in the once-a-frame walk (and only there; a part that asks
// for its own matrices still gets them) it is passed over, and marked so it is redone whole the next time it shows.
const world = P.updateMatrixWorld;
let walking = false;
P.updateMatrixWorld = function (force) {
  if (walking && !this.visible && (this.userData.reach || this.userData.crowd) && !CULL.off) { this.matrixWorldNeedsUpdate = true; return; }
  world.call(this, force);
};
export function updateShown(scene) { walking = true; try { scene.updateMatrixWorld(); } finally { walking = false; } }
