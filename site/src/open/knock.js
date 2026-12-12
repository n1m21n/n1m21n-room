// Plan 25 C4 · knock props: the street things a car (or a ride) can knock over. A bin tips at a bump and flies at a hit;
// a parked two-wheeler goes over on its side and slides. They fall in the push, slide on the ground with friction,
// bounce off walls, settle, and come back where they stood at the next chunk load (research/open-world/25-contact.md).
//
// Each chunk's standing ones are one bake (as the parked cars are), rebuilt when one is knocked; a knocked one is a live
// body in the scene, solid again (its own S3 key) once it settles. Pure motion: main.js owns the car and the impulse.
import * as THREE from 'three';
import { impulse1D, band as bandOf } from './contact.js';

const G = 9.8, _q = new THREE.Quaternion(), _y = new THREE.Quaternion(), _ax = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
// per kind: mass (kg), circle radius, height, how far it falls (rad), friction. How high it rests is not guessed: the
// lowest points of its own mesh, turned as it lies, sit on the floor under each of them (support below)
export const KNOCK = {
  bin: { m: 15, r: 0.26, h: 0.9, fall: Math.PI / 2, mu: 0.45 },
  two: { m: 120, r: 0.42, h: 1.1, fall: 1.38, mu: 0.75 },
};

export const CARRY = { most: 25, hand: 0.55, up: 0.35, throw: 7, lob: 2.5 };   // kg he lifts; held this far ahead and above the hip; a throw's m/s ahead and up
// 35 physics r3 (Seeds): a knock's spin is drawn from the thing and the blow, not the clock: the same knock turns the same way
export function draw(id, vx, vz) {
  let h = 2166136261; const k = `${id}:${Math.round(vx * 100)}:${Math.round(vz * 100)}`;
  for (let i = 0; i < k.length; i++) h = Math.imul(h ^ k.charCodeAt(i), 16777619);
  h = Math.imul(h ^ (h >>> 15), 2246822519); return ((h ^ (h >>> 13)) >>> 0) / 2 ** 32;
}
export function makeKnock({ scene, S3, bake, floorAt, car, makeTwo, onKnock, onSettle, grip = () => 1 }) {   // onSettle(b): it lies still (marks.js laidDown)   // grip: the road's share of dry grip (contact.js gripFor)
  const knocked = new Set(), live = [], here = new Map();   // here: the chunks whose standing ones are out (key -> chunk)
  let wake = 0;

  // the circles a body (or a standing thing) takes on the ground, world
  function circles(b) {
    const k = KNOCK[b.type], s = Math.sin(b.ang || 0), o = b.obj ? b.obj.position : b;
    if (b.type === 'bin') return [[o.x + b.dx * k.h * 0.45 * s, o.z + b.dz * k.h * 0.45 * s, k.r]];
    const fx = Math.sin(b.ry), fz = Math.cos(b.ry), sx = o.x + b.dx * 0.35 * s, sz = o.z + b.dz * 0.35 * s;
    return [[sx + fx * 0.55, sz + fz * 0.55, k.r], [sx - fx * 0.55, sz - fz * 0.55, k.r]];
  }
  // the standing ones of a chunk: bins from the town's knock list, the two-wheelers from its parked list
  function chunkIn(c, parkedTwo) {
    const items = [], src = new THREE.Group();
    src.position.copy(c.g.position);
    for (const o of c.g.userData.knock || []) {
      const id = c.p.key + ':' + o.userData.knock.id; src.add(o);
      items.push({ id, type: 'bin', kind: 'bin', o, x: c.g.position.x + o.position.x, z: c.g.position.z + o.position.z, y: o.position.y, ry: o.rotation.y, dx: 0, dz: 0 });
    }
    for (const v of parkedTwo) if (knocked.has(v.id) && !live.some(q => q.id === v.id)) knocked.delete(v.id);   // left over from a chunk gone at a lower detail
    for (const v of parkedTwo) items.push({ id: v.id, type: 'two', kind: v.plan.kind, v, x: v.x, z: v.z, ry: v.ry, dx: 0, dz: 0 });
    c.kn = { items, src, baked: null }; here.set(c.p.key, c);
    bakeChunk(c);
  }
  function bakeChunk(c) {
    const K = c.kn; if (!K) return;
    if (K.baked) { scene.remove(K.baked); K.baked.traverse(m => m.geometry?.dispose()); K.baked = null; }
    S3.remove(c.p.key + ':knock');
    const g = new THREE.Group(); g.position.copy(K.src.position);
    for (const it of K.items) if (it.type === 'bin' && !knocked.has(it.id)) g.add(it.o.clone());
    if (!g.children.length) return;
    K.baked = bake(g); K.baked.position.copy(g.position); scene.add(K.baked); K.baked.updateMatrixWorld(true); S3.add(c.p.key + ':knock', K.baked);
  }
  // he leaves the chunk (keep: it is only rebuilt, a relight, so what lies stays)
  // (a relight to a lower detail keeps them too: no items then, so what was knocked is cleared by chunk key at the end)
  function chunkOut(c, keep) {
    const K = c.kn, key = c.p.key;
    if (here.get(key) === c) here.delete(key);
    if (K) { if (K.baked) { scene.remove(K.baked); K.baked.traverse(m => m.geometry?.dispose()); } S3.remove(key + ':knock'); c.kn = null; }
    if (keep) return;
    for (const id of [...knocked]) if (id.startsWith(key + ':') || live.some(b => b.id === id && b.chunk === key)) knocked.delete(id);
    for (let i = live.length - 1; i >= 0; i--) if (live[i].chunk === key) { drop(live[i]); live.splice(i, 1); }
    K?.src.traverse(m => m.geometry?.dispose());
  }
  function drop(b) { scene.remove(b.obj); S3.remove('knock:' + b.id); if (b.type === 'bin') b.obj.traverse(m => m.geometry?.dispose()); }

  // knock a standing one: it leaves the bake and becomes a live body with velocity (vx, vz) and the band
  function knock(c, it, vx, vz, band, makeTwo) {
    knocked.add(it.id);
    let obj;
    if (it.type === 'bin') { obj = it.o.clone(); obj.position.set(it.x, it.y, it.z); }
    else obj = it.obj || makeTwo(it.v);                                   // it.obj: one that was ridden (C6), its own mesh
    obj.rotation.set(0, 0, 0); scene.add(obj); obj.updateMatrixWorld(true);
    const hc = it.type === 'bin' && HULLS.get(it.o), pts = hc ? hc[0] : hull(obj), cells = hc ? hc[1] : shell(pts);   // D0: a bin's hull is in its own frame: once per bin
    if (it.type === 'bin' && !hc) HULLS.set(it.o, [pts, cells]);
    const sp = Math.hypot(vx, vz) || 1, b = { id: it.id, type: it.type, kind: it.kind, obj, chunk: c.p.key, vx, vz, vy: 0, ry: it.ry, spin: 0,
      ang: it.type === 'two' ? 0.12 : 0, w: 0, y: obj.position.y, settled: false, t: 0, pts, cells, x0: it.x, z0: it.z, band };
    if (it.type === 'bin') { b.dx = vx / sp; b.dz = vz / sp; }
    else { const rx = Math.cos(it.ry), rz = -Math.sin(it.ry), s = Math.sign(vx * rx + vz * rz) || 1; b.dx = rx * s; b.dz = rz * s; }   // a bike goes over to the side it was pushed
    if (band === 'hit' || band === 'crash') { b.vy = Math.min(it.type === 'bin' ? 4.5 : 2.5, sp * (it.type === 'bin' ? 0.3 : 0.15)); b.spin = (draw(it.id, vx, vz) - 0.5) * Math.min(8, sp); }
    b.w = it.type === 'bin' ? 1.5 + sp * 0.4 : 0.8 + sp * 0.2;
    pose(b); live.push(b); wake++;
    if (c.kn && it.type === 'bin') dirty.add(c);                         // D0: rebaked once at the frame's step, not once a bin (a row goes over in one frame)
    return b;
  }
  function pose(b) {
    const k = KNOCK[b.type];
    _ax.set(b.dz, 0, -b.dx); if (_ax.lengthSq() < 1e-6) _ax.set(1, 0, 0);
    _q.setFromAxisAngle(_ax.normalize(), b.ang); _y.setFromAxisAngle(UP, b.ry);
    b.obj.quaternion.copy(_q).multiply(_y);
  }
  // its mesh's points in its own frame (every vertex, thinned to about 1500): what touches the ground as it turns
  const HULLS = new WeakMap(), dirty = new Set();
  const flush = () => { for (const c of dirty) if (c.kn) bakeChunk(c); dirty.clear(); };   // a knocked bin leaves its chunk's bake before anything rests on it
  const _v = new THREE.Vector3(), _w = new THREE.Vector3();
  const OUT = [];                                                                 // 26 ways out of a box: faces, edges, corners
  for (const x of [-1, 0, 1]) for (const y of [-1, 0, 1]) for (const z of [-1, 0, 1]) if (x || y || z) { const l = Math.hypot(x, y, z); OUT.push([x / l, y / l, z / l]); }
  function hull(obj) {
    const inv = new THREE.Matrix4().copy(obj.matrixWorld).invert(), m = new THREE.Matrix4(), all = [];
    obj.traverse(o => { if (!o.isMesh || !o.geometry?.attributes.position) return; m.multiplyMatrices(inv, o.matrixWorld); const P = o.geometry.attributes.position;
      for (let i = 0; i < P.count; i++) { _v.fromBufferAttribute(P, i).applyMatrix4(m); all.push(_v.x, _v.y, _v.z); } });
    const n = all.length / 3, step = Math.max(1, Math.floor(n / 1500)), out = [];
    for (let i = 0; i < n; i += step) out.push(all[i * 3], all[i * 3 + 1], all[i * 3 + 2]);
    for (const [dx, dy, dz] of OUT) {                                             // and the farthest point each way, whatever the
      let at = 0, far = -Infinity;                                                // thinning: a bar end or a peg is what it lies on
      for (let i = 0; i < n; i++) { const d = all[i * 3] * dx + all[i * 3 + 1] * dy + all[i * 3 + 2] * dz; if (d > far) { far = d; at = i; } }
      out.push(all[at * 3], all[at * 3 + 1], all[at * 3 + 2]);
    }
    return new Float32Array(out);
  }
  // the pivot height that rests it: under every 10 cm patch of its footprint, its lowest point as it is turned now on the
  // floor under that patch, so a kerb edge or a step under one end holds it up, not only the ground under its lowest point
  const _cell = new Map(), CORNERS = [[-0.05, -0.05], [0.05, -0.05], [-0.05, 0.05], [0.05, 0.05]];
  function support(b) {
    const P = b.pts, q = b.obj.quaternion, o = b.obj.position; _cell.clear();
    for (let i = 0; i < P.length; i += 3) {
      _w.set(P[i], P[i + 1], P[i + 2]).applyQuaternion(q);
      const key = Math.round(_w.x * 10) * 4096 + Math.round(_w.z * 10), c = _cell.get(key);
      if (!c) _cell.set(key, [_w.x, _w.y, _w.z]); else if (_w.y < c[1]) { c[0] = _w.x; c[1] = _w.y; c[2] = _w.z; }
    }
    let y = -Infinity;
    for (const [lx, ly, lz] of _cell.values()) {                       // the floor's highest over the whole patch: a kerb's edge inside it holds it up
      const cx = o.x + Math.round(lx * 10) / 10, cz = o.z + Math.round(lz * 10) / 10, top = b.y + ly + 0.6;
      let f = floorAt(o.x + lx, o.z + lz, top);
      for (const [ex, ez] of CORNERS) f = Math.max(f, floorAt(cx + ex, cz + ez, top));
      y = Math.max(y, f - ly);
    }
    return y;
  }
  // its shape for walls: the mesh's points gathered into 6 cm cells, each a ball at the middle of its points just big
  // enough to hold them all (x, y, z, r), so a ball clear of a box means every vertex in it is clear too
  function shell(P) {
    const m = new Map();
    for (let i = 0; i < P.length; i += 3) {
      const key = `${Math.floor(P[i] / 0.06)},${Math.floor(P[i + 1] / 0.06)},${Math.floor(P[i + 2] / 0.06)}`;
      (m.get(key) || m.set(key, []).get(key)).push(i);
    }
    const out = [];
    for (const ids of m.values()) {
      let x = 0, y = 0, z = 0; for (const i of ids) { x += P[i]; y += P[i + 1]; z += P[i + 2]; } x /= ids.length; y /= ids.length; z /= ids.length;
      let r = 0.01; for (const i of ids) r = Math.max(r, Math.hypot(P[i] - x, P[i + 1] - y, P[i + 2] - z));
      out.push(x, y, z, r);
    }
    return Float32Array.from(out);
  }
  // every cell out of every box it is in, the shortest way out in 3D (a wall's face, a kerb's side, a step's top, a car's
  // bonnet it tips onto): the deepest cell moves the whole body, four times over. Into a wall the speed comes back times
  // 0.3; out of a top it stops falling (onTop). Returns whether a top holds it
  const _c = new THREE.Vector3(), _o = { x: 0, y: 0, z: 0 }, _f = { x: 0, y: 0, z: 0 };
  function resolve(b) {
    const C = b.cells, q = b.obj.quaternion, o = b.obj.position; let onTop = false;
    for (let it = 0; it < 4; it++) {
      o.y = b.y; let bx = 0, by = 0, bz = 0, bd = 0;
      for (let i = 0; i < C.length; i += 4) {
        _c.set(C[i], C[i + 1], C[i + 2]).applyQuaternion(q).add(o);
        if (b.from) { _f.x = b.from.x; _f.y = _c.y; _f.z = b.from.z; }
        if (!S3.push(_c, C[i + 3], _o, null, b.from ? _f : null)) continue;
        const d = Math.hypot(_o.x, _o.y, _o.z); if (d <= bd) continue;
        bd = d; bx = _o.x; by = _o.y; bz = _o.z;
      }
      if (bd < 0.002) break;
      o.x += bx * 1.02; o.z += bz * 1.02; b.y += by * 1.02; o.y = b.y;
      const h = Math.hypot(bx, bz);
      if (h > 1e-6) { const nx = bx / h, nz = bz / h, vn = b.vx * nx + b.vz * nz; if (vn < 0 && h > Math.abs(by) * 0.5) { b.vx -= 1.3 * vn * nx; b.vz -= 1.3 * vn * nz; } }
      if (by > 0) { onTop = true; if (b.vy < 0) b.vy = 0; } else if (by < 0 && b.vy > 0) b.vy = 0;
    }
    return onTop;
  }
  // a body woken again (the car met it): it leaves S3 until it settles again
  function rouse(b) { if (b.settled) { b.settled = false; S3.remove('knock:' + b.id); } }
  // a body that slides into a standing one: by mass along the line between them, as the car does (1 m/s or more: it goes
  // over; slower, it stands and its bake stops the body)
  function chain(b) {
    const m1 = KNOCK[b.type].m, mine = circles(b);
    for (const c of here.values()) for (const it of c.kn.items) {
      if (knocked.has(it.id) || it.id === b.id) continue;
      for (const [ix, iz, ir] of circles(it)) {
        const m = mine.find(([x, z, r]) => (x - ix) ** 2 + (z - iz) ** 2 < (r + ir) ** 2); if (!m) continue;
        const d = Math.hypot(ix - m[0], iz - m[1]) || 1, nx = (ix - m[0]) / d, nz = (iz - m[1]) / d, v1 = b.vx * nx + b.vz * nz;
        if (v1 < 1) break;
        const m2 = KNOCK[it.type].m, [a1, a2] = impulse1D(m1, v1, m2, 0, 0.2);
        const k = knock(c, it, nx * a2, nz * a2, bandOf(v1), makeTwo);
        b.vx += nx * (a1 - v1); b.vz += nz * (a1 - v1);
        onKnock?.(c, it, k, v1, m1, m2, a1, a2);
        break;
      }
    }
  }
  // one frame of every awake body: fall, tip, slide, walls, settle
  const _p = { x: 0, z: 0 };
  function step(dt) {
    flush();
    for (const b of live) {
      if (b.settled || b.carried) continue;
      const k = KNOCK[b.type], o = b.obj.position; b.t += dt;
      if (b.ang < k.fall) { b.w += G * 1.6 * Math.sin(b.ang + 0.15) * dt; b.ang = Math.min(k.fall, b.ang + b.w * dt); }   // tips like a stick about its base
      b.ry += b.spin * dt; b.spin *= Math.max(0, 1 - dt * 2);
      const n = Math.max(1, Math.ceil(Math.hypot(b.vx, b.vz) * dt / 0.1));
      for (let s = 0; s < n; s++) {
        b.from ||= { x: o.x, z: o.z }; b.from.x = o.x; b.from.z = o.z;         // the side of any panel it is on
        o.x += b.vx * dt / n; o.z += b.vz * dt / n;
        chain(b); if (dirty.size) flush();                                                        // a standing one in its way goes over too (a row of parked bikes)
        pose(b); resolve(b);                                             // a wall, a pole, a shutter, a kerb's side: its own shape out of them
        for (const [cx, cz, r] of circles(b)) {                         // his car (a bounce off a wall back at it): out, and no faster into it than it goes
          const q = car?.(cx, cz, r); if (!q) continue;
          const [nx, nz, d, vc] = q; o.x += nx * (d + 0.01); o.z += nz * (d + 0.01);
          const vn = b.vx * nx + b.vz * nz; if (vn < vc) { b.vx += (vc - vn) * nx; b.vz += (vc - vn) * nz; }
        }
      }
      pose(b); const fl = support(b);
      b.vy -= G * dt; b.y += b.vy * dt;
      let ground = b.y <= fl + 0.001;
      if (ground) { b.y = fl; b.vy = b.vy < -1.5 ? -b.vy * 0.25 : 0; }
      const onTop = resolve(b);                                          // as it lies now: out of every box (a top it tips onto, a roof over it)
      ground ||= onTop;
      if (b.y < fl - 0.003) { const f2 = support(b); if (b.y < f2 - 0.003) { b.y = f2; o.y = f2; ground = true; } }   // a box over it pushes it down at most to the floor where it is now, never into it
      if (ground || b.ang > 0.6) {                                       // on the ground: friction (a body lying slides, one tipping drags)
        const v = Math.hypot(b.vx, b.vz), dv = k.mu * grip() * G * dt * (ground ? 1 : 0.4);
        if (v <= dv) b.vx = b.vz = 0; else { b.vx *= 1 - dv / v; b.vz *= 1 - dv / v; }
      }
      o.y = b.y;
      if (ground && b.ang >= k.fall && Math.hypot(b.vx, b.vz) < 0.03) { settle(b); onSettle?.(b); }   // still: solid again, to him and the car's walls
    }
  }
  // out of every box where it stands now (the car just pushed it)
  function fit(b) { pose(b); resolve(b); }
  function settle(b) {
    b.settled = true; b.vx = b.vz = b.vy = 0; b.spin = 0; b.obj.updateMatrixWorld(true);
    const w = new THREE.Group(); w.add(b.obj.clone()); const B = bake(w); S3.add('knock:' + b.id, B); B.traverse(m => m.geometry?.dispose());
  }
  // 35 physics round 2: one the street remembers lying (marks.js) is laid down as it was when its chunk comes in, still
  function layDown(c, it, m) {
    const b = knock(c, it, 0, 0, 'brush', makeTwo), o = b.obj.position;
    o.x = m.x; o.z = m.z; b.ry = m.ry; b.dx = m.dx; b.dz = m.dz; b.ang = KNOCK[b.type].fall; pose(b);
    b.y = support(b); o.y = b.y; resolve(b); settle(b); return b;
  }
  // stand one back up: it leaves the live bodies and stands where it was (a bin goes back into its chunk's bake)
  function right(b) {
    const i = live.indexOf(b); if (i < 0) return false;
    live.splice(i, 1); drop(b); knocked.delete(b.id); wake++;
    const c = here.get(b.chunk); if (c?.kn && b.type === 'bin') dirty.add(c);
    return true;
  }
  // 35 physics round 3 (Interaction): a bin is light enough to lift (CARRY.most kg); held upright at his hands, set down
  // standing, or thrown: a live body again with his throw's velocity, tipping as it lands
  function lift(b) {
    if (!b || b.carried || KNOCK[b.type].m > CARRY.most) return false;
    b.carried = true; b.settled = false; S3.remove('knock:' + b.id); b.ang = 0; b.vx = b.vz = b.vy = 0; b.spin = 0; pose(b); return true;
  }
  function hold(b, x, y, z, ry) { const o = b.obj.position; o.set(x, y, z); b.y = y; b.ry = ry; b.ang = 0; pose(b); b.obj.updateMatrixWorld(true); }
  function toss(b, vx, vz, vy = 0) {
    if (!b?.carried) return null;
    b.carried = false; const sp = Math.hypot(vx, vz);
    if (sp < 0.2) {                                                       // set down: it stands where he put it
      const i = live.indexOf(b); if (i >= 0) live.splice(i, 1); drop(b); knocked.delete(b.id); wake++;
      const c = here.get(b.chunk), it = c?.kn?.items.find(q => q.id === b.id);
      if (it) { it.x = b.obj.position.x; it.z = b.obj.position.z; it.o.position.set(it.x - c.g.position.x, it.y, it.z - c.g.position.z); it.ry = b.ry; it.o.rotation.y = b.ry; dirty.add(c); }
      return 'down';
    }
    b.vx = vx; b.vz = vz; b.vy = vy; b.dx = vx / sp; b.dz = vz / sp; b.ang = 0.25; b.w = 1.5 + sp * 0.4; b.band = bandOf(sp); b.spin = (draw(b.id, vx, vz) - 0.5) * 3; wake++;
    return 'thrown';
  }
  return { lift, hold, toss, layDown, right, fit, floorAt, knocked, live, chunkIn, chunkOut, bakeChunk, knock, step, circles, rouse, KNOCK, get wake() { return wake; } };
}
