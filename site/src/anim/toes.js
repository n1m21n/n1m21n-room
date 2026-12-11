// A toe bone, added at load time (the shipped rig stops at the foot). Boot, sole and lace verts ahead of the ball of the foot
// are moved from the foot bone to a new child bone, so the forefoot can bend when the heel lifts.
import * as THREE from 'three';

const BALL = { y: 0.035, z: 0.095 };          // ball of the foot, model space (ankle origin is z -0.015, y 0.115)
const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

export function addToes(scene) {
  scene.updateMatrixWorld(true);
  const skins = []; scene.traverse(o => { if (o.isSkinnedMesh) skins.push(o); });
  if (!skins.length) return;
  const sk = skins[0].skeleton, v = new THREE.Vector3();
  for (const side of ['L', 'R']) {
    const foot = sk.bones.find(b => b.name === 'foot' + side);
    if (!foot || sk.bones.some(b => b.name === 'toe' + side)) continue;
    const toe = new THREE.Bone(); toe.name = 'toe' + side;
    const fw = foot.getWorldPosition(new THREE.Vector3());
    toe.position.copy(foot.worldToLocal(new THREE.Vector3(fw.x, BALL.y, BALL.z)));
    foot.add(toe); toe.updateMatrixWorld(true);
    const inv = foot.getWorldQuaternion(new THREE.Quaternion()).invert();    // the rig's bone axes are Blender's (y along the bone): keep model-space x and z as seen from the foot frame
    toe.userData.axis = new THREE.Vector3(1, 0, 0).applyQuaternion(inv);
    foot.userData.fwd = new THREE.Vector3(0, 0, 1).applyQuaternion(inv);
    const ti = sk.bones.length; sk.bones.push(toe); sk.boneInverses.push(toe.matrixWorld.clone().invert());
    const fi = sk.bones.indexOf(foot);
    for (const m of skins) {
      if (m.skeleton !== sk) continue;
      const si = m.geometry.attributes.skinIndex, sw = m.geometry.attributes.skinWeight, p = m.geometry.attributes.position;
      for (let i = 0; i < p.count; i++) {
        let k = -1; for (let j = 0; j < 4; j++) if (si.getComponent(i, j) === fi && sw.getComponent(i, j) > 0) k = j;
        if (k < 0) continue;
        v.fromBufferAttribute(p, i).applyMatrix4(m.matrixWorld);
        if (Math.abs(v.x - fw.x) > 0.12) continue;                 // the other foot's verts in a merged mesh
        const t = ss(BALL.z - 0.03, BALL.z + 0.045, v.z); if (t <= 0) continue;
        const w = sw.getComponent(i, k); let f = -1;
        for (let j = 0; j < 4; j++) if (sw.getComponent(i, j) === 0) { f = j; break; }
        if (f < 0) { let lo = 9; for (let j = 0; j < 4; j++) if (j !== k && sw.getComponent(i, j) < lo) { lo = sw.getComponent(i, j); f = j; } }
        sw.setComponent(i, k, w * (1 - t)); si.setComponent(i, f, ti); sw.setComponent(i, f, (sw.getComponent(i, f) || 0) * (f === k ? 0 : 1) + w * t);
      }
      si.needsUpdate = sw.needsUpdate = true;
    }
  }
  sk.boneMatrices = new Float32Array(sk.bones.length * 16);
  if (sk.boneTexture) { sk.boneTexture.dispose(); sk.boneTexture = null; }
}

// keep the forefoot flat on the floor while the heel is up, and let it hang a little in the air
const _q = new THREE.Quaternion(), _v = new THREE.Vector3(), _fq = new THREE.Quaternion();
export function toePass(bones, k = 1) {
  for (const s of ['L', 'R']) {
    const foot = bones['foot' + s], toe = bones['toe' + s]; if (!foot || !toe || !toe.userData.axis) continue;
    foot.updateWorldMatrix(true, false);
    foot.getWorldQuaternion(_fq);
    _v.copy(foot.userData.fwd).applyQuaternion(_fq);              // forward of the foot, in the world
    const down = Math.asin(Math.max(-1, Math.min(1, -_v.y)));     // + = toes pitched down (heel up)
    const bend = Math.max(-0.75, Math.min(0.15, -down * 0.9 * k)); // counter it, flat on the floor; a touch of curl in the air
    toe.quaternion.copy(toe.userData.rest).multiply(_q.setFromAxisAngle(toe.userData.axis, bend));
  }
}
