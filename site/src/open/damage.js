// Plan 25 C5 · damage: what a hit leaves on a car (research/open-world/25-contact.md). The body is pushed in where it
// was struck (a dent, its vertices moved along the blow, kept while the car lives), a lamp on that corner goes out, a
// hard front hit cracks the windscreen, a crash smokes from under the bonnet and stalls the engine.
// Depth comes from the closing speed the body itself took (the solid's share of the blow by mass, how hard it is):
// 2 cm a metre per second past 1 m/s, to 40 cm. Every vertex of every part over the struck spot moves the same way by
// where it is, so the ink hull and the panels move together and nothing opens a seam.
import * as THREE from 'three';

const DEPTH = c => Math.min(0.4, 0.02 * Math.max(0, c - 1));            // metres, from the closing speed taken
const REACH = c => Math.min(0.85, 0.28 + 0.035 * c);                    // the dent's radius
const hash = (x, y, z) => { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s); };

// the panels a dent may move: the body, its glass and lamps (and the driver's door), never the wheels, the cabin inside or a rider
function panels(root, skip = null) {
  const out = [];
  root.traverse(o => {
    if (!o.isMesh || !o.geometry?.attributes?.position) return;
    for (let p = o; p && p !== root; p = p.parent) if (p === skip || p.userData.wheel || p.name === 'crank' || p.userData.cabin || p.userData.person || p.name === 'smoke') return;
    out.push(o);
  });
  return out;
}

// one blow on a car. root: the car's group (+z forward, metres, origin on the ground at its middle); n: the blow's
// direction in the world (from what it hit into the car, flat); close: the closing speed it took (m/s); o.at: the
// contact point in the world if known, else the edge of the car's box toward the blow; o.y: the height struck; o.skip:
// a body riding in it (he sits inside the car's group: never dented).
// Returns { at (car frame), n (car frame), depth, moved } or null under 1 m/s.
export function dent(root, n, close, o = {}) {
  const depth = DEPTH(close); if (depth <= 0.002) return null;
  root.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(root.matrixWorld).invert(), q = new THREE.Quaternion().copy(root.quaternion).invert();
  const nl = new THREE.Vector3(n.x, 0, n.z).normalize().applyQuaternion(q); nl.y = 0; nl.normalize();
  const D = root.userData.damage ||= { dents: [], total: 0, lamps: new Set(), cracked: false, smoke: 0, box: null };
  if (!D.box) {                                          // the body's box in its own frame, once (before any dent)
    const b = new THREE.Box3(); for (const m of panels(root, o.skip)) { m.geometry.computeBoundingBox(); const bb = m.geometry.boundingBox.clone().applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, m.matrixWorld)); b.union(bb); }
    D.box = { hw: Math.max(-b.min.x, b.max.x), hl: Math.max(-b.min.z, b.max.z), zc: (b.min.z + b.max.z) / 2, y0: b.min.y, y1: b.max.y };
  }
  const B = D.box, at = new THREE.Vector3();
  if (o.at) { at.copy(o.at).applyMatrix4(inv); at.x = THREE.MathUtils.clamp(at.x, -B.hw, B.hw); at.z = THREE.MathUtils.clamp(at.z, B.zc - B.hl, B.zc + B.hl); }
  else { const dx = -nl.x, dz = -nl.z, s = Math.min(B.hw / Math.max(1e-6, Math.abs(dx)), B.hl / Math.max(1e-6, Math.abs(dz))); at.set(dx * s, 0, B.zc + dz * s); }
  // onto the skin: the struck point sits on the box face the blow comes through
  if (Math.abs(nl.z) >= Math.abs(nl.x)) at.z = B.zc - Math.sign(nl.z) * B.hl; else at.x = -Math.sign(nl.x) * B.hw;
  at.y = o.y ?? THREE.MathUtils.clamp(B.y0 + 0.35 * (B.y1 - B.y0), 0.35, 0.75);
  const R = REACH(close), R2 = R * R, M = new THREE.Matrix4(), Mi = new THREE.Matrix4(), v = new THREE.Vector3(), w = new THREE.Vector3();
  { // the box's point onto the skin: the nearest vertex of the body to it (a rounded corner sits inside its box)
    let best = Infinity, bx = at.x, bz = at.z;
    for (const m of panels(root, o.skip)) { M.multiplyMatrices(inv, m.matrixWorld); const P = m.geometry.attributes.position;
      for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i).applyMatrix4(M); const e = (v.x - at.x) ** 2 + (v.z - at.z) ** 2 + ((v.y - at.y) * 1.4) ** 2; if (e < best) { best = e; bx = v.x; bz = v.z; } } }
    at.x = bx; at.z = bz;
  }
  let moved = 0;
  for (const m of panels(root, o.skip)) {
    if (!m.userData.ownGeo) { m.geometry = m.geometry.clone(); m.userData.ownGeo = true; }   // a car's own copy: never a shared shape
    M.multiplyMatrices(inv, m.matrixWorld); Mi.copy(M).invert();
    const g = m.geometry, P = g.attributes.position, N = g.attributes.normal, A = P.array, hit = new Set();
    const nm = nl.clone().transformDirection(Mi);        // the blow in the part's own frame (unit)
    for (let i = 0; i < P.count; i++) {
      v.fromBufferAttribute(P, i).applyMatrix4(M);
      const dx = v.x - at.x, dy = (v.y - at.y) * 1.4, dz = v.z - at.z, r2 = dx * dx + dy * dy + dz * dz;
      if (r2 >= R2) continue;
      const f = (1 - r2 / R2) ** 2, j = 0.75 + 0.5 * hash(Math.round(v.x * 40), Math.round(v.y * 40), Math.round(v.z * 40));   // crumple: the same jitter for every vertex at one spot
      // how far in this vertex lies along the blow (the far side of the bonnet moves less than the bumper's face)
      const into = (v.x - at.x) * nl.x + (v.z - at.z) * nl.z, fall = THREE.MathUtils.clamp(1 - into / (R * 1.2), 0, 1);
      const d = depth * f * j * fall; if (d < 1e-4) continue;
      A[i * 3] += nm.x * d; A[i * 3 + 1] += nm.y * d; A[i * 3 + 2] += nm.z * d;
      moved = Math.max(moved, d); hit.add(i / 3 | 0);
    }
    if (!hit.size) continue;
    P.needsUpdate = true;
    if (N && !g.index) {                                 // the struck triangles take their own face normal: a creased look
      const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
      for (const t of hit) { a.fromBufferAttribute(P, t * 3); b.fromBufferAttribute(P, t * 3 + 1); c.fromBufferAttribute(P, t * 3 + 2);
        w.subVectors(c, b).cross(a.sub(b)).normalize(); for (let s = 0; s < 3; s++) N.setXYZ(t * 3 + s, w.x, w.y, w.z); }
      N.needsUpdate = true;
    }
    g.computeBoundingSphere(); g.computeBoundingBox();
  }
  const rec = { at: at.clone(), n: nl.clone(), depth, moved, close, t: performance.now() };
  D.dents.push(rec); D.total += moved;
  return rec;
}

// a lamp out: the lamp's triangles on that corner move into a dark, unlit mesh (the cover is broken, the bulb dead)
let DEAD = null;
export function lampOut(root, front, sx) {
  const D = root.userData.damage ||= { dents: [], total: 0, lamps: new Set(), cracked: false, smoke: 0, box: null };
  const key = (front ? 'f' : 'r') + (sx > 0 ? 'L' : 'R'); if (D.lamps.has(key)) return false;
  const lamp = root.getObjectByName(front ? 'car lamps' : 'car tails'); if (!lamp) return false;
  const g = lamp.geometry, P = g.attributes.position; if (g.index) return false;
  const keep = [], gone = [], keepN = [], goneN = [], N = g.attributes.normal;
  for (let t = 0; t < P.count; t += 3) {
    const x = (P.getX(t) + P.getX(t + 1) + P.getX(t + 2)) / 3, z = (P.getZ(t) + P.getZ(t + 1) + P.getZ(t + 2)) / 3, y = (P.getY(t) + P.getY(t + 1) + P.getY(t + 2)) / 3;
    const out = x * sx > 0.05 && (front ? z > 0 : z < 0) && y < 1.3;
    for (let s = 0; s < 3; s++) { (out ? gone : keep).push(P.getX(t + s), P.getY(t + s), P.getZ(t + s)); if (N) (out ? goneN : keepN).push(N.getX(t + s), N.getY(t + s), N.getZ(t + s)); }
  }
  if (!gone.length) return false;
  const mk = (a, nn) => { const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(a, 3)); if (nn.length) q.setAttribute('normal', new THREE.Float32BufferAttribute(nn, 3)); else q.computeVertexNormals(); return q; };
  lamp.geometry = mk(keep, keepN); lamp.userData.ownGeo = true;
  DEAD ||= new THREE.MeshBasicMaterial({ color: '#2A2531' });
  const dead = new THREE.Mesh(mk(gone, goneN), DEAD); dead.name = 'lamp out'; dead.userData.lamp = key; lamp.parent.add(dead);
  dead.position.copy(lamp.position); dead.quaternion.copy(lamp.quaternion);
  D.lamps.add(key); return true;
}

// the windscreen cracked: a drawn star of cracks from where the blow came, on the same faint tint
export function crack(root, u = 0.5) {
  const D = root.userData.damage ||= { dents: [], total: 0, lamps: new Set(), cracked: false, smoke: 0, box: null };
  const s = root.getObjectByName('car screen'); if (!s || D.cracked) return false;
  const g = s.geometry.clone(), P = g.attributes.position; g.computeBoundingBox(); const bb = g.boundingBox;
  const uv = new Float32Array(P.count * 2);
  for (let i = 0; i < P.count; i++) { uv[i * 2] = (P.getX(i) - bb.min.x) / Math.max(1e-3, bb.max.x - bb.min.x); uv[i * 2 + 1] = (P.getY(i) - bb.min.y) / Math.max(1e-3, bb.max.y - bb.min.y); }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); s.geometry = g;
  const cv = document.createElement('canvas'); cv.width = 512; cv.height = 256; const c = cv.getContext('2d');
  c.fillStyle = 'rgba(157,182,214,0.2)'; c.fillRect(0, 0, 512, 256);
  const cx = 512 * THREE.MathUtils.clamp(u, 0.15, 0.85), cy = 256 * 0.45; let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  c.strokeStyle = 'rgba(244,246,255,0.9)'; c.lineCap = 'round';
  for (let k = 0; k < 14; k++) {                         // the rays, each a broken line that thins out
    let a = k / 14 * Math.PI * 2 + rnd() * 0.3, x = cx, y = cy, L = 60 + rnd() * 220; c.lineWidth = 2.2;
    c.beginPath(); c.moveTo(x, y);
    for (let d = 0; d < L; d += 18) { a += (rnd() - 0.5) * 0.5; x += Math.cos(a) * 18; y += Math.sin(a) * 18 * 0.6; c.lineTo(x, y); }
    c.stroke();
  }
  for (const r of [14, 30, 52]) { c.lineWidth = 1.4; c.beginPath(); for (let k = 0; k <= 20; k++) { const a = k / 20 * Math.PI * 2, rr = r * (0.8 + rnd() * 0.4); c[k ? 'lineTo' : 'moveTo'](cx + Math.cos(a) * rr, cy + Math.sin(a) * rr * 0.6); } c.stroke(); }   // the rings round the strike
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
  s.material = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, side: THREE.DoubleSide });
  D.cracked = true; return true;
}

// smoke from under the bonnet: a few soft puffs that rise, spread and fade, for as long as the car is in the scene
let PUFF = null;
const puffTex = () => PUFF ||= (() => { const cv = document.createElement('canvas'); cv.width = cv.height = 64; const c = cv.getContext('2d'), gr = c.createRadialGradient(32, 32, 2, 32, 32, 31);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.6, 'rgba(255,255,255,0.45)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = gr; c.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t; })();
export function makeSmoke(scene) {
  const cars = new Set();
  let seed = 1;                                          // its own numbers: the world's shared random stream is left as it was
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const start = (root, level = 1) => { const D = root.userData.damage; if (!D) return; D.smoke = Math.max(D.smoke, level); if (!D.puffs) { D.puffs = []; D.acc = 0; } cars.add(root); };
  const _p = new THREE.Vector3();
  const update = dt => {
    for (const root of cars) {
      const D = root.userData.damage;
      if (!root.parent) { for (const p of D.puffs) p.s.removeFromParent(); D.puffs.length = 0; cars.delete(root); continue; }   // the car is gone: so is its smoke
      D.acc += dt * (3 + 5 * D.smoke);
      while (D.acc > 1 && D.puffs.length < 26) {
        D.acc -= 1; const B = D.box, front = B ? B.zc + B.hl * 0.62 : 1.4, top = B ? B.y0 + (B.y1 - B.y0) * 0.55 : 0.9;
        root.localToWorld(_p.set((rnd() - 0.5) * 0.5, top, front - rnd() * 0.4));
        const m = new THREE.SpriteMaterial({ map: puffTex(), color: D.smoke > 1.5 ? '#55505C' : '#C9C5CF', transparent: true, depthWrite: false, opacity: 0 });
        const s = new THREE.Sprite(m); s.position.copy(_p); s.scale.setScalar(0.3); s.name = 'smoke'; scene.add(s);
        D.puffs.push({ s, age: 0, life: 1.6 + rnd() * 1.2, vx: (rnd() - 0.5) * 0.3, vz: (rnd() - 0.5) * 0.3 });
      }
      D.acc = Math.min(D.acc, 1);
      for (let i = D.puffs.length - 1; i >= 0; i--) {
        const p = D.puffs[i]; p.age += dt; const u = p.age / p.life;
        if (u >= 1) { p.s.removeFromParent(); p.s.material.dispose(); D.puffs.splice(i, 1); continue; }
        p.s.position.x += p.vx * dt; p.s.position.z += p.vz * dt; p.s.position.y += (0.6 + 0.5 * u) * dt;
        p.s.scale.setScalar(0.3 + 1.4 * u); p.s.material.opacity = 0.8 * Math.min(1, u * 6) * (1 - u) ** 1.2;
      }
    }
  };
  return { start, update, cars };
}
