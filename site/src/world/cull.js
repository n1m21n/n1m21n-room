// Speed. Every pass (the picture, the ink, the sun, the ground contact) walks the whole scene, and three only drops what
// is out of view one mesh at a time. What stands wholly outside the camera is hidden for the pass, so nothing inside it
// is walked at all: a town block that doesn't move (userData.still), and each person or vehicle (userData.reach, metres
// round where it stands; found at the top of the scene or inside the groups marked userData.holds). A person's own meshes
// are never dropped by three (their bounds don't follow the skeleton), so this is the only thing that skips them. On a walker or vehicle some way off, parts too
// small to make out (a few pixels across) are not drawn either, nor, further off still, their ink outlines (under a
// pixel wide there: look.js hullVert holds the line to 1.6 times its width).
import * as THREE from 'three';

const F = new THREE.Frustum(), M = new THREE.Matrix4(), S = new THREE.Sphere(), EYE = new THREE.Vector3();
const AGE = 120, SLACK = 4;                              // passes a block's box or a part list is kept; metres round a block (wind, doors, fades)
const NEAR = 18, SPECK = 0.0015;                         // metres within which every part draws; radius over distance under which a part is a speck (about 3 px across)
const INK_FAR = 45, INK_ONLY = 1 << 1;                   // metres past which a walker's or vehicle's outline is not drawn; the layer mask of an outline hull (look.js INK_LAYER)
export const CULL = { off: false, farInk: false };       // tests/play/profile.mjs switches them to measure them (farInk: draw far outlines too)
let hidden, persp;
function hide(o) { o.visible = false; hidden.push(o); }
// the biggest radius of a mesh and all that hangs on it (hiding it hides them too)
function across(m) {
  let r = 0;
  m.traverse(c => { if (!c.geometry) return; if (!c.geometry.boundingSphere) c.geometry.computeBoundingSphere(); r = Math.max(r, c.geometry.boundingSphere.radius * c.matrixWorld.getMaxScaleOnAxis()); });
  return r;
}
function partsOf(o) {
  const u = o.userData;
  if (!u.parts || --u.partsAge < 0) {
    u.parts = []; u.partsAge = AGE + (o.id % 30);
    o.traverse(m => { if (m.isMesh && !m.isInstancedMesh && m.geometry) u.parts.push(m, across(m)); });
  }
  return u.parts;
}
function walk(list) {
  for (const o of list) {
    if (!o.visible) continue;
    const u = o.userData;
    if (u.still) {
      if (!u.box || --u.boxAge < 0) { u.box = (u.box || new THREE.Box3()).setFromObject(o).expandByScalar(SLACK); u.boxAge = AGE + (o.id % 30); }
      if (!u.box.isEmpty() && !F.intersectsBox(u.box)) hide(o);
    } else if (u.reach) {
      S.center.setFromMatrixPosition(o.matrixWorld); S.radius = u.reach;
      if (!F.intersectsSphere(S)) { hide(o); continue; }
      if (!persp) continue;
      const d = S.center.distanceTo(EYE); if (d < NEAR) continue;
      const parts = partsOf(o);
      const noInk = d > INK_FAR && !CULL.farInk;
      for (let i = 0; i < parts.length; i += 2) if (parts[i].visible && (parts[i + 1] < SPECK * d || (noInk && parts[i].layers.mask === INK_ONLY))) hide(parts[i]);
    } else if (u.holds) walk(o.children);
  }
}
export function hideUnseen(scene, camera, list) {
  if (CULL.off) return list;
  camera.updateMatrixWorld();
  F.setFromProjectionMatrix(M.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
  hidden = list; persp = !!camera.isPerspectiveCamera; EYE.setFromMatrixPosition(camera.matrixWorld);
  walk(scene.children);
  return list;
}
export const showAgain = list => { for (const o of list) o.visible = true; list.length = 0; };
