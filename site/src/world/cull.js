// Speed. Every pass (the picture, the ink, the sun, the ground contact) walks the whole scene, and three only drops what
// is out of view one mesh at a time. A town block that stands wholly outside the camera is hidden for the pass, so
// nothing inside it is walked at all. Only blocks that don't move are marked for it (userData.still).
import * as THREE from 'three';

const F = new THREE.Frustum(), M = new THREE.Matrix4();
const AGE = 120, SLACK = 4;                              // passes a block's box is kept; metres round it (wind, doors, fades)
export function hideUnseen(scene, camera, hidden) {
  camera.updateMatrixWorld();
  F.setFromProjectionMatrix(M.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
  for (const o of scene.children) {
    const u = o.userData; if (!u.still || !o.visible) continue;
    if (!u.box || --u.boxAge < 0) { u.box = (u.box || new THREE.Box3()).setFromObject(o).expandByScalar(SLACK); u.boxAge = AGE + (o.id % 30); }
    if (!u.box.isEmpty() && !F.intersectsBox(u.box)) { o.visible = false; hidden.push(o); }
  }
  return hidden;
}
export const showAgain = hidden => { for (const o of hidden) o.visible = true; hidden.length = 0; };
