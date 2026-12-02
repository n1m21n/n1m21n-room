// Secondary motion: the hair locks and the tee hem lag and settle (overlap / follow-through).
// Each chain is one bone (tools/build_man.py: hair on the head, hem on the hips). Its tail is a point mass on a damped
// spring, driven by the tail's own acceleration: a steady walk leaves it still, a start, stop, turn or nod sets it swinging.
// Runs after every pose (player.update), so acts and the walk both get it for free.
import * as THREE from 'three';

const CHAINS = [
  // len: bone length (m); f: spring frequency (Hz); z: damping ratio; max: largest swing (rad); drag: lean back per m/s
  { bone: 'hair', len: 0.18, f: 3.2, z: 0.32, max: 0.22, drag: 0.0045, gain: 0.8 },
  { bone: 'hem', len: 0.22, f: 2.6, z: 0.35, max: 0.2, drag: 0.004, gain: 0.8 },
];
const MAX_ACC = 30;                                 // m/s^2: a teleport (sit, stand, portal) must not fling the hair

export function makeSecondary(man) {
  const P = new THREE.Vector3(), T = new THREE.Vector3(), Y = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3();
  const pq = new THREE.Quaternion(), pqi = new THREE.Quaternion(), d = new THREE.Quaternion();
  const chains = CHAINS.filter(c => man.bones[c.bone]).map(c => ({
    ...c, b: man.bones[c.bone], o: new THREE.Vector3(), ov: new THREE.Vector3(),
    prevT: null, vel: new THREE.Vector3(), acc: new THREE.Vector3(), tmp: new THREE.Vector3(),
  }));
  return function update(dt) {
    if (!(dt > 0)) return;
    dt = Math.min(dt, 1 / 20);
    for (const ch of chains) {
      const B = ch.b;
      B.quaternion.copy(B.userData.rest);
      B.updateMatrixWorld(true);
      B.getWorldPosition(P);
      Y.set(0, 1, 0).transformDirection(B.matrixWorld);
      T.copy(P).addScaledVector(Y, ch.len);
      if (!ch.prevT) { ch.prevT = T.clone(); continue; }
      ch.tmp.subVectors(T, ch.prevT).divideScalar(dt);                       // tail velocity
      a.subVectors(ch.tmp, ch.vel).divideScalar(dt).clampLength(0, MAX_ACC);
      ch.acc.lerp(a, 1 - Math.exp(-dt * 25));                                  // footfall spikes smoothed: a run bounces, never buzzes
      ch.vel.copy(ch.tmp); ch.prevT.copy(T);
      if (ch.tmp.length() > 8) { ch.o.set(0, 0, 0); ch.ov.set(0, 0, 0); continue; }   // jumped: reset, no swing
      // x'' = -w^2 (x - drag) - 2 z w x' - a_tail   (x: offset of the lagging tail from the posed tail)
      const w = 2 * Math.PI * ch.f;
      a.copy(ch.vel).multiplyScalar(-ch.drag);                                // air drag: trails a little at speed
      b.subVectors(ch.o, a).multiplyScalar(-w * w).addScaledVector(ch.ov, -2 * ch.z * w).addScaledVector(ch.acc, -ch.gain);
      ch.ov.addScaledVector(b, dt);
      ch.o.addScaledVector(ch.ov, dt);
      ch.o.addScaledVector(Y, -ch.o.dot(Y));                                   // swing only, no stretch
      ch.o.clampLength(0, ch.len * Math.sin(ch.max));
      // aim the bone from P at the lagged tail: world delta -> bone-local
      a.copy(Y);
      b.copy(Y).multiplyScalar(ch.len).add(ch.o).normalize();
      d.setFromUnitVectors(a, b);
      B.parent.getWorldQuaternion(pq); pqi.copy(pq).invert();
      B.quaternion.copy(pqi).multiply(d).multiply(pq).multiply(B.userData.rest);
      B.updateMatrixWorld(true);
    }
  };
}
