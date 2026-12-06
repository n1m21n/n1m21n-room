// Plan 13 step 1: bounce light. A grid of light probes around him, traced against the box world (solids3d), so shade
// beside a sunlit wall takes its warm bounce, corners and enclosed spots go darker, and a room is lit by what comes in
// through its windows. The toon shader reads each probe as a gain against open ground at the same hour (1 = as today).
//
//   grid        32 x 8 x 32 probes, toroidal (a world cell lands on texel cell mod 32, RepeatWrapping), so moving only
//               bakes the new edge. Street: 2 m apart, baked within 24 m of him. Room: 0.5 m apart (wider for a big
//               room), only inside the room's volume
//   one probe   26 fixed rays (the cube's faces, edges, corners) out to 10 m: a box hit is lit by the sun (a second ray
//               toward the sun) and the sky, times the part's colour (parts.js boxRGB); a miss is sky above, sunlit
//               ground below. Kept as L1 (luminance: mean + direction) and the mean's colour
//   valid       a probe inside a box, under the ground, or closed in on every side (inside a building's shell seen from
//               the street) is not used: textures hold value x valid, the shader divides by the filtered valid
//   budget      ~1.5 ms a frame: new cells nearest first, then a round-robin refresh (sun moving, chunks arriving)
//
//   const pr = makeProbes({ THREE, S3, ground, shared });   pr.update(focus, room, sunDir, budgetMs)   pr.flush() (tests)
import { boxRGB } from '../world/parts.js';

const N = 32, NY = 8, FAR = 10, SUNK = 4, R_OUT = 24;   // SUNK: sun over sky, from the drawn lit-over-shade ratio (2-6, plan 13 baseline)
const GROUND_ALB = [0.46, 0.42, 0.37];
const DIRS = [];
for (let x = -1; x <= 1; x++) for (let y = -1; y <= 1; y++) for (let z = -1; z <= 1; z++) if (x || y || z) { const L = Math.hypot(x, y, z); DIRS.push([x / L, y / L, z / L]); }
const LUM = [0.2126, 0.7152, 0.0722];

export function makeProbes({ THREE, S3, ground, shared }) {
  const n3 = N * NY * N;
  const A = new Uint16Array(n3 * 4), B = new Uint16Array(n3 * 4), key = new Float64Array(n3).fill(NaN), low = new Uint8Array(n3);
  const mk = data => { const t = new THREE.Data3DTexture(data, N, NY, N); t.format = THREE.RGBAFormat; t.type = THREE.HalfFloatType;
    t.minFilter = t.magFilter = THREE.LinearFilter; t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping; t.unpackAlignment = 1; t.needsUpdate = true; return t; };
  // texel layout: x fastest, then y, then z (Data3DTexture: width N, height NY, depth N)
  const texA = mk(A), texB = mk(B);
  shared.uPrA.value = texA; shared.uPrB.value = texB;   // the rest of the uPr* uniforms live in look.js shared (every toon material has them)
  const h = THREE.DataUtils.toHalfFloat;
  let sp = 2, mode = '', ox = 0, oy = 0, oz = 0, cx = 0, cy = 0, cz = 0, R = R_OUT, room = null, order = [], scan = 0, ref = 0, passes = 0, dirty = false, stale = false, seenN = -1;
  const seen = [0, 0, 0, 0, 0, 0]; let lastMs = 0;
  const sun = new THREE.Vector3(0, 1, 0), sunCol = [1, 1, 1], sky = [0.6, 0.75, 1], v = new THREE.Vector3(), d = new THREE.Vector3(), push = { x: 0, y: 0, z: 0 }, col = [0, 0, 0];

  // what a ray that leaves the world sees: sky above, the sunlit ground below (no boxes on it: vis 1)
  function skyL(dy, out) { const k = 0.75 + 0.25 * Math.max(0, dy); out[0] = sky[0] * k; out[1] = sky[1] * k; out[2] = sky[2] * k; return out; }
  function groundL(vis, out) { const s = SUNK * Math.max(0, sun.y) * vis; for (let c = 0; c < 3; c++) out[c] = GROUND_ALB[c] * (sunCol[c] * s + sky[c] * 0.5); return out; }
  const L = [0, 0, 0];
  // one probe at (x, y, z): returns false if it can't be used
  const acc = [0, 0, 0, 0, 0, 0];
  function trace(x, y, z, open) {
    v.set(x, y, z);
    if (S3.push(v, 0.08, push)) { v.x += push.x; v.y += push.y; v.z += push.z; if (Math.hypot(push.x, push.y, push.z) > sp * 0.5 || S3.push(v, 0.04, push)) return false; }
    const gy = ground(v.x, v.z); if (open && v.y < gy + 0.15) return false;
    acc.fill(0); let esc = 0, lx = 0, ly = 0, lz = 0;
    for (const D of DIRS) {
      d.set(D[0], D[1], D[2]);
      const hit = S3.ray(v, d, FAR);
      if (hit) {
        const hx = v.x + d.x * hit.t + hit.n[0] * 0.03, hy = v.y + d.y * hit.t + hit.n[1] * 0.03, hz = v.z + d.z * hit.t + hit.n[2] * 0.03;
        const nl = hit.n[0] * sun.x + hit.n[1] * sun.y + hit.n[2] * sun.z;
        let s = 0; if (nl > 0 && sun.y > 0) { _o.x = hx; _o.y = hy; _o.z = hz; s = S3.ray(_o, sun, 25) ? 0 : nl * SUNK; }
        boxRGB(hit.flags, col); const amb = 0.5 * (0.55 + 0.45 * hit.n[1]);
        for (let c = 0; c < 3; c++) L[c] = col[c] * 0.85 * (sunCol[c] * s + sky[c] * amb);
      } else if (open && D[1] < -0.1 && v.y - gy < FAR * -D[1]) {        // the ground, inside the reach
        const t = (v.y - gy) / -D[1]; _o.x = v.x + D[0] * t; _o.y = gy + 0.05; _o.z = v.z + D[2] * t;
        groundL(S3.ray(_o, sun, 25) ? 0 : 1, L); esc++;
      } else { if (D[1] < -0.1) groundL(open ? 1 : 0.8, L); else skyL(D[1], L); esc++; }
      acc[0] += L[0]; acc[1] += L[1]; acc[2] += L[2];
      const l = L[0] * LUM[0] + L[1] * LUM[1] + L[2] * LUM[2]; lx += l * D[0]; ly += l * D[1]; lz += l * D[2];
    }
    if (open && esc === 0) return false;                  // shut in (a shell seen from the street): leave it to its neighbours
    const k = 1 / DIRS.length; acc[0] *= k; acc[1] *= k; acc[2] *= k;
    acc[3] = 3 * lx * k; acc[4] = 3 * ly * k; acc[5] = 3 * lz * k;
    return true;
  }
  const _o = new THREE.Vector3();
  // open ground at this hour, the reference the shader divides by
  function reference() {
    let r = 0, g = 0, b = 0, lx = 0, ly = 0, lz = 0;
    for (const D of DIRS) { if (D[1] < -0.1) groundL(1, L); else skyL(D[1], L);
      r += L[0]; g += L[1]; b += L[2]; const l = L[0] * LUM[0] + L[1] * LUM[1] + L[2] * LUM[2]; lx += l * D[0]; ly += l * D[1]; lz += l * D[2]; }
    const k = 1 / DIRS.length, m = (r * LUM[0] + g * LUM[1] + b * LUM[2]) * k || 1;
    shared.uPrRef.value.set(m, 3 * lx * k, 3 * ly * k, 3 * lz * k);
    shared.uPrRefT.value.set(r * k / m, g * k / m, b * k / m);
  }
  const mod = (a, n) => ((a % n) + n) % n;
  function store(t, ok) {
    const i = t * 4;
    if (!ok) { A[i] = A[i + 1] = A[i + 2] = A[i + 3] = B[i] = B[i + 1] = B[i + 2] = B[i + 3] = 0; }
    else { const m = acc[0] * LUM[0] + acc[1] * LUM[1] + acc[2] * LUM[2] || 1e-4;
      A[i] = h(m); A[i + 1] = h(acc[3]); A[i + 2] = h(acc[4]); A[i + 3] = h(acc[5]);
      B[i] = h(acc[0] / m); B[i + 1] = h(acc[1] / m); B[i + 2] = h(acc[2] / m); B[i + 3] = h(1); }
    dirty = true;
  }
  // the window's cells nearest first, as offsets from its corner (i, j, k) with their distance to the centre
  function makeOrder() {
    order = [];
    for (let k = 0; k < N; k++) for (let j = 0; j < NY; j++) for (let i = 0; i < N; i++) {
      const px = (ox + i + 0.5) * sp, py = (oy + j + 0.5) * sp, pz = (oz + k + 0.5) * sp;
      if (room) { if (px < room.x0 - 0.2 || px > room.x1 + 0.2 || pz < room.z0 - 0.2 || pz > room.z1 + 0.2 || py < room.y0 - 0.4 || py > room.y1 + 0.4) continue; }
      else if (Math.hypot(px - cx, pz - cz) > R) continue;
      order.push([i, j, k, Math.hypot(px - cx, (py - cy) * 2, pz - cz)]);
    }
    order.sort((a, b) => a[3] - b[3]); scan = 0;
  }
  function bakeAt(e) {
    const ci = ox + e[0], cj = oy + e[1], ck = oz + e[2], t = mod(ci, N) + mod(cj, NY) * N + mod(ck, N) * N * NY;
    const kk = (ci * 4096 + cj) * 4096 + ck;
    const x = (ci + 0.5) * sp, y = (cj + 0.5) * sp, z = (ck + 0.5) * sp, ok = trace(x, y, z, !room);
    store(t, ok); key[t] = kk; low[t] = room || y - ground(x, z) < 4 ? 1 : 0;   // the mean is taken where he and the ground are
  }
  function needs(e) { const ci = ox + e[0], cj = oy + e[1], ck = oz + e[2]; return key[mod(ci, N) + mod(cj, NY) * N + mod(ck, N) * N * NY] !== (ci * 4096 + cj) * 4096 + ck; }
  function clearAll() { A.fill(0); B.fill(0); key.fill(NaN); dirty = true; }

  // where the window sits: street around him (re-centred every 4 cells), the room around the room
  function place(focus, rm) {
    const m = rm ? 'room' : 'street';
    let nsp = 2, nx, ny, nz;
    if (rm) { nsp = Math.max(0.5, Math.max(rm.x1 - rm.x0, rm.z1 - rm.z0) / (N - 2)); }
    if (m !== mode || nsp !== sp || (rm && (!room || rm.x0 !== room.x0 || rm.z0 !== room.z0 || rm.y0 !== room.y0))) {
      mode = m; sp = nsp; room = rm ? { ...rm } : null; clearAll(); ox = NaN; roomM = 0;
    }
    if (room) { cx = (room.x0 + room.x1) / 2; cy = (room.y0 + room.y1) / 2; cz = (room.z0 + room.z1) / 2; R = Math.hypot(room.x1 - room.x0, room.z1 - room.z0) / 2 + 0.5;
      nx = Math.floor(cx / sp) - N / 2; ny = Math.floor((room.y0 - 0.3) / sp); nz = Math.floor(cz / sp) - N / 2; }
    else { const fx = Math.floor(focus.x / sp / 4) * 4, fz = Math.floor(focus.z / sp / 4) * 4; nx = fx - N / 2; nz = fz - N / 2; ny = Math.floor((focus.y - 3) / sp / 2) * 2;
      cx = (fx + 0.5) * sp; cz = (fz + 0.5) * sp; cy = focus.y + 4; R = R_OUT; }
    if (nx !== ox || ny !== oy || nz !== oz) { ox = nx; oy = ny; oz = nz; makeOrder(); }
    shared.uPrP.value.set(sp, 1 / (sp * N), 1 / (sp * NY), shared.uPrP.value.w);
    shared.uPrC.value.set(cx, cy, cz, room ? 1e4 : R);
    shared.uPrY.value.set(room ? room.y0 - 0.6 : (oy + 0.5) * sp, room ? room.y1 + 0.6 : (oy + NY - 0.5) * sp);
  }
  function setLight(sunDir, sc, sk) {
    sun.copy(sunDir); sunCol[0] = sc.r; sunCol[1] = sc.g; sunCol[2] = sc.b; sky[0] = sk.r; sky[1] = sk.g; sky[2] = sk.b; reference();
  }
  function upload() { if (dirty) { texA.needsUpdate = texB.needsUpdate = true; dirty = false; } }
  // the gain is against the baked volume's own mean, not open ground: how bright a street or a room is overall stays as
  // today (the eye adapts); the light moves inside it, brighter beside lit walls, darker in corners and under cover
  let roomM = 0;
  function roomRef() {
    if (dirty) { let sum = 0, w = 0; for (let t = 0; t < n3; t++) if (B[t * 4 + 3] && low[t]) { sum += THREE.DataUtils.fromHalfFloat(A[t * 4]); w++; } roomM = w > 8 ? sum / w : 0; }
    if (roomM > 0) { const r = shared.uPrRef.value; r.multiplyScalar(roomM / r.x); }
  }
  return {
    update(focus, rm, sunDir, sc, sk, on, budget = 1.5) {
      setLight(sunDir, sc, sk); shared.uPrP.value.w = on; if (on <= 0) return;
      place(focus, rm);
      // a refresh pass only when the light or the world changed: the sun ~1 degree, the sky's colour, boxes come or go
      const nb = S3.count(), sg = [sun.x, sun.y, sun.z, sky[0], sky[1], sky[2]];
      if (!stale && (nb !== seenN || sg.some((x, i) => Math.abs(x - seen[i]) > 0.015))) { stale = true; ref = 0; seenN = nb; for (let i = 0; i < 6; i++) seen[i] = sg[i]; }
      const t0 = performance.now();
      while (performance.now() - t0 < budget) {
        if (scan < order.length) { const e = order[scan++]; if (needs(e)) bakeAt(e); continue; }
        if (!order.length || !stale) break;
        bakeAt(order[ref]); if (++ref >= order.length) { ref = 0; passes++; stale = false; }
      }
      roomRef(); upload(); lastMs = performance.now() - t0;
    },
    flush(focus, rm, sunDir, sc, sk) {                     // tests: the whole window now
      shared.uPrP.value.w = 1; setLight(sunDir, sc, sk); place(focus, rm);
      for (const e of order) bakeAt(e); scan = order.length; ref = 0; passes++; stale = false; seenN = S3.count(); seen.splice(0, 6, sun.x, sun.y, sun.z, sky[0], sky[1], sky[2]); roomRef(); upload();
    },
    get stats() { return { mode, sp, cells: order.length, scan, passes, stale, ref, ms: lastMs, sun: [sun.x, sun.y, sun.z] }; },
  };
}
