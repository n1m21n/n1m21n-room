// Plan 25 C6 · a body thrown: off a two-wheeler in a hit or a crash, or down from a height. One motion for him and for a
// town rider (research/open-world/25-contact.md): it flies with what it had (over the bars, up a little), stops against
// a wall rather than going through it, lands, slides on with friction, lies, and gets up. Pure motion: the caller poses
// the rig with `down` (0 standing, 1 flat) and puts the group where `pos`, `yaw` and `pitch` say.
//
// The lying body is a line from the feet (the group's origin) toward the head, `len` long. It only lies where that line
// is clear of every solid: the head goes with the push unless a solid is there, then turned off it to a side (as a
// walker's fall, pedestrians.js); and it slides only while it stays clear.
const G = 9.8, TURNS = [0, 0.6, -0.6, Math.PI / 2, -Math.PI / 2, 2.2, -2.2, Math.PI];

// o: { x, y, z, vx, vz, vy, yaw, band, len, floorAt(x, z, fromY), wall(x, z, y, r, out, y1) -> bool (moved out in out;
//      body high from y, or y to y1 when given),
//      free(x, z) -> bool (a body point there, low, is clear) }
export function throwBody(o) {
  const lieT = o.band === 'crash' ? 3.8 : o.band === 'fall' ? 1.4 : 2.4, upT = 1.1, len = o.len || 1.6;
  const b = { phase: 'fly', t: 0, x: o.x, y: o.y, z: o.z, vx: o.vx, vz: o.vz, vy: o.vy || 0, yaw: o.yaw, pitch: 0, down: 0, dir: 1, ux: 0, uz: 1, spin: 0, landed: null, hitWall: 0 };
  const _o = { x: 0, z: 0 };
  // the lying line from (x, z) along (ux, uz) is clear
  const clear = (x, z, ux, uz) => [0.15, 0.5, 0.85, 1.2, len - 0.1].every(u => o.free(x + ux * u, z + uz * u));
  function pick() {                                   // which way the head goes: with the push, else off what is there
    const sp = Math.hypot(b.vx, b.vz), p0 = sp > 0.3 ? Math.atan2(b.vx, b.vz) : b.yaw;
    let h = TURNS.map(d => p0 + d).find(a => clear(b.x, b.z, Math.sin(a), Math.cos(a)));
    if (h == null) { h = p0; b.boxed = true; }
    b.ux = Math.sin(h); b.uz = Math.cos(h);
    const fwd = Math.sin(b.yaw) * b.ux + Math.cos(b.yaw) * b.uz > 0;   // face down if the head goes the way he faced, else on the back
    b.dir = fwd ? 1 : -1; b.yaw = fwd ? h : h + Math.PI;
  }
  function slideTo(dt) {                              // along the ground, out of walls, never into a lie that is not clear
    const nx = b.x + b.vx * dt, nz = b.z + b.vz * dt;
    if (b.phase !== 'fly' && !clear(nx, nz, b.ux, b.uz)) { b.vx = b.vz = 0; return; }
    b.x = nx; b.z = nz;
    if (o.wall(b.x, b.z, b.y, 0.28, _o)) {
      b.x += _o.x; b.z += _o.z; const d = Math.hypot(_o.x, _o.z) || 1, nX = _o.x / d, nZ = _o.z / d, vn = b.vx * nX + b.vz * nZ;
      if (vn < 0) { b.vx -= 1.25 * vn * nX; b.vz -= 1.25 * vn * nZ; b.hitWall++; }   // stops against it, a little back
    }
  }
  function bodyOut() {                                // in the air the whole line meets walls, not only the feet: over the bars, head first
    const sp = Math.sin(b.pitch) * b.dir, cp = Math.cos(b.pitch), fx = Math.sin(b.yaw), fz = Math.cos(b.yaw);
    let mx = 0, mz = 0;
    for (const u of [0.3, 0.6, 0.9, 1.2, len - 0.1]) {                          // shoulders and arms wide: 0.34 round the line
      const px = b.x + mx + fx * u * sp, pz = b.z + mz + fz * u * sp, py = b.y + u * cp;
      if (o.wall(px, pz, py - 0.25, 0.34, _o, py + 0.25)) { mx += _o.x; mz += _o.z; }
    }
    if (!mx && !mz) return;
    b.x += mx; b.z += mz; const d = Math.hypot(mx, mz), nX = mx / d, nZ = mz / d, vn = b.vx * nX + b.vz * nZ;
    if (vn < 0) { b.vx -= 1.3 * vn * nX; b.vz -= 1.3 * vn * nZ; b.hitWall++; }      // off the wall, a little back
  }
  // down on something: the floor under the feet, or (the caller's lift) a body part held up by a top it came down on
  b.land = (y = b.y) => {
    if (b.phase !== 'fly') return;
    b.landed = { t: b.t, v: -b.vy }; b.y = y; b.vy = 0; b.phase = 'slide'; b.t = 0;
    const k = 0.55; b.vx *= k; b.vz *= k;                                                // the ground takes most of it
    pick(); b.pitch = Math.PI / 2; b.down = 1;
  };
  b.step = dt => {
    b.t += dt;
    if (b.phase === 'fly') {
      slideTo(dt); b.vy -= G * dt; b.y += b.vy * dt;
      b.pitch = Math.min(1, b.t / 0.45) * Math.PI / 2; b.down = Math.min(1, b.t / 0.35);   // over: head first, then flat
      bodyOut();
      const fl = o.floorAt(b.x, b.z, b.y + 0.5);
      if (b.y <= fl && b.vy < 0) b.land(fl);
      return b;
    }
    b.y = o.floorAt(b.x, b.z, b.y + 0.5);
    if (b.phase === 'slide') {
      slideTo(dt); const sp = Math.hypot(b.vx, b.vz), f = sp > 1e-3 ? Math.max(0, sp - 0.65 * (o.grip?.() ?? 1) * G * dt) / sp : 0; b.vx *= f; b.vz *= f;
      if (sp < 0.05 || b.t > 3) { b.vx = b.vz = 0; b.phase = 'lie'; b.t = 0; }
    } else if (b.phase === 'lie') { if (b.t >= lieT) { b.phase = 'up'; b.t = 0; } }
    else if (b.phase === 'up') {
      const k = Math.min(1, b.t / upT), e = k * k * (3 - 2 * k); b.down = 1 - e; b.pitch = (1 - e) * Math.PI / 2;
      if (k >= 1) { b.phase = 'done'; b.down = 0; b.pitch = 0; }
    }
    return b;
  };
  return b;
}

// the lowest point of an object's meshes, world y (every `step`th vertex, skinned ones as posed): what rests it
export function lowest(root, step = 6, THREE) {
  const v = new THREE.Vector3(); let lo = Infinity;
  root.updateWorldMatrix(true, false); root.updateMatrixWorld(true);   // updateMatrixWorld: a skinned mesh refreshes its bindMatrixInverse only there
  root.traverse(m => {
    if (!m.isMesh || !m.visible || !m.geometry?.attributes.position) return;
    const P = m.geometry.attributes.position;
    for (let i = 0; i < P.count; i += step) { if (m.isSkinnedMesh) m.getVertexPosition(i, v); else v.fromBufferAttribute(P, i); v.applyMatrix4(m.matrixWorld); if (v.y < lo) lo = v.y; }
  });
  return lo;
}

// how far to lift a lying body so none of its vertices is under the floor under it: its points in 20 cm cells, the
// lowest of each cell against the floor there (a kerb under the head holds the head up). Measured on the posed mesh.
// inside(x, y, z), when given: a floor over a vertex counts only if the vertex is in it (not one under an awning's slab)
export function restLift(root, floorAt, THREE, step = 5, inside = null) {
  const v = new THREE.Vector3(), cells = new Map();
  root.updateWorldMatrix(true, false); root.updateMatrixWorld(true);   // updateMatrixWorld: a skinned mesh refreshes its bindMatrixInverse only there
  root.traverse(m => {
    if (!m.isMesh || !m.visible || !m.geometry?.attributes.position) return;
    const P = m.geometry.attributes.position;
    for (let i = 0; i < P.count; i += step) {
      if (m.isSkinnedMesh) m.getVertexPosition(i, v); else v.fromBufferAttribute(P, i); v.applyMatrix4(m.matrixWorld);
      const k = Math.round(v.x * 5) * 65536 + Math.round(v.z * 5), c = cells.get(k);
      if (!c) cells.set(k, [v.x, v.y, v.z]); else if (v.y < c[1]) { c[0] = v.x; c[1] = v.y; c[2] = v.z; }
    }
  });
  let lift = -Infinity;
  for (const [x, y, z] of cells.values()) { const f = floorAt(x, z, y + 0.6); if (f > y + 0.005 && inside && !inside(x, y, z)) continue; lift = Math.max(lift, f - y); }
  return lift === -Infinity ? 0 : lift;
}

// out of every solid by its posed bones (every bone, as drawn): the arms and the head reach past the body's line, so
// the whole body moves by the deepest bone's shortest way out (sideways off a wall, down from under an awning, up off a
// step), up to six times, and its speed into that solid comes back. kit.out3(x, y, z, r, out) -> bool, out { x, y, z }
const _bw = { x: 0, y: 0, z: 0 }, _bf = { x: 0, z: 0 };
export function wallOut(root, b, kit, THREE, r = 0.07) {
  const v = new THREE.Vector3(), bones = []; root.traverse(o => { if (o.isBone) bones.push(o); });
  let moved = 0;
  for (let it = 0; it < 6; it++) {
    root.updateWorldMatrix(true, false); root.updateMatrixWorld(true);
    let bx = 0, by = 0, bz = 0, bd = 0;
    for (const o of bones) {
      o.getWorldPosition(v); const top = /^(head|hair)/.test(o.name);           // the head bone is at the skull's base: the crown is up from it
      if (top) { const u = new THREE.Vector3(0, 0.1, 0).applyQuaternion(o.getWorldQuaternion(new THREE.Quaternion())); v.add(u); }
      if (!kit.out3(v.x, v.y, v.z, top ? 0.17 : r, _bw)) continue;
      if (_bw.y < -0.001 && !(b.phase === 'fly' && b.vy > 0)) {               // down only while rising into it (an awning); else down is the floor: off it sideways
        if (!kit.wall(v.x, v.z, v.y - 0.03, top ? 0.17 : r, _bf, v.y + 0.03)) continue; _bw.x = _bf.x; _bw.y = 0; _bw.z = _bf.z; }
      const d = Math.hypot(_bw.x, _bw.y, _bw.z); if (d > bd) { bd = d; bx = _bw.x; by = _bw.y; bz = _bw.z; }
    }
    if (bd < 0.003) break;
    root.position.x += bx * 1.05; root.position.y += by * 1.05; root.position.z += bz * 1.05; b.x += bx * 1.05; b.z += bz * 1.05; b.y += by * 1.05; moved++;
    const h = Math.hypot(bx, bz);
    if (h > 1e-6) { const nx = bx / h, nz = bz / h, vn = b.vx * nx + b.vz * nz; if (vn < 0) { b.vx -= 1.3 * vn * nx; b.vz -= 1.3 * vn * nz; b.hitWall++; } }
    if (by < 0 && b.vy > 0) b.vy = 0;                                            // under something: it stops the rise
  }
  return moved;
}

// a thrown body put where it lies this frame: out of every solid by its bones and over the floor by its vertices, the
// two in turn until both hold (an arm pushed off a wall may go under a kerb's top, a lift may put a knee into a bench).
// In the air a lift means it came down on something: it lands
// out of every solid by its posed vertices too (hair, a sole, a hand reach past their bones): sideways, by the deepest
// vertex in a box, a few times. Returns how far it moved
const _vw = { x: 0, z: 0 };
function vertsOut(root, b, kit, THREE, step) {
  const v = new THREE.Vector3(); let moved = 0;
  for (let it = 0; it < 3; it++) {
    root.updateWorldMatrix(true, false); root.updateMatrixWorld(true);
    let bx = 0, bz = 0, bd = 0;
    root.traverse(m => {
      if (!m.isMesh || !m.visible || !m.geometry?.attributes.position) return;
      const P = m.geometry.attributes.position;
      for (let i = 0; i < P.count; i += step) {
        if (m.isSkinnedMesh) m.getVertexPosition(i, v); else v.fromBufferAttribute(P, i); v.applyMatrix4(m.matrixWorld);
        if (!kit.inside(v.x, v.y, v.z) || !kit.wall(v.x, v.z, v.y - 0.01, 0.01, _vw, v.y + 0.01)) continue;
        const d = Math.hypot(_vw.x, _vw.z); if (d > bd) { bd = d; bx = _vw.x; bz = _vw.z; }
      }
    });
    if (bd < 0.004 || bd > 0.25) break;                                          // deeper than a hand's width: not a touch, the bones' business
    root.position.x += bx * 1.05; root.position.z += bz * 1.05; b.x += bx * 1.05; b.z += bz * 1.05; moved += bd;
  }
  return moved;
}
export function placeBody(root, b, kit, THREE) {                  // kit.step: every how many vertices (3: him)
  for (let k = 0; k < 5; k++) {
    const moved = wallOut(root, b, kit, THREE) + vertsOut(root, b, kit, THREE, (kit.step || 3) * 2);
    const lift = restLift(root, kit.floorAt, THREE, kit.step || 3, kit.inside);
    if (lift > 0.002) { root.position.y += lift; if (b.phase === 'fly') { b.y += lift; if (b.vy < 0) b.land(); } }
    else if (!moved) break;
  }
}
