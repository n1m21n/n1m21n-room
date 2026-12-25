// The collision world (plan 11 P1.1): every solid part of the world as a turned box, kept in sets (one per chunk, the
// parked vehicles, the building he is in), each with a 2 m grid over x/z. The ground under the boxes stays the exact
// groundAt (kerbs, slopes, hills); the boxes are what stands on it: steps, plinths, benches, walls, floors, furniture.
// Boxes come from the bake (world/parts.js bakeSteps: out.boxes), so they follow the drawn parts one for one.
//
//   add(key, obj)          every baked group under obj, in world space (obj's matrices as they are now)
//   remove(key)
//   only(key | null)       queries see just that set and the sets named `key:...` (inside a building: its own walls and shopfront glass, not the street's shell)
//   ray(o, d, far)         first box face along a ray: { t, n, flags } or null
//   down(x, z, y0, y1, skip)   the highest box top under (x, z) between y1 and y0 (flags & skip left out): { y, n, flags } or null
//   push(p, r, out)        how far a sphere at p must move to leave every box: out (x, y, z), returns the hit count
//   pushFlat(x, z, y0, y1, r, out)   an upright capsule out of every box, sideways only (the body against walls)
//   seat(x, z, y, r)       the nearest sit spot (chairs, sofas, benches, stools): { x, y, z, yaw } or null
//   count()                boxes held (tests)
import * as THREE from 'three';
import { BOX_N, moveBoxes } from '../world/parts.js';

const CELL = 2, F = 16;     // per box: centre 3, unit axes 9, half sizes 3, flags 1
const PANEL = { half: 0.1, wide: 0.2 };   // m: a box this thin one way and at least this wide the other two is a panel
export function makeSolids() {
  const sets = new Map(); let only = null, stamp = 1, version = 0;   // version: bumps on every add or remove (D0: callers cache against it)
  const cellKey = (i, j) => (i + 32768) * 65536 + (j + 32768);

  function add(key, obj) {
    remove(key); version++;
    obj.updateMatrixWorld(true);
    const raw = [], names = [], seats = [], v = new THREE.Vector3(), d = new THREE.Vector3();
    obj.traverse(o => {
      if (o.boxes?.length) { moveBoxes(raw, o.boxes, o.matrixWorld); if (o.boxNames) names.push(...o.boxNames); }
      if (o.seats) for (let i = 0; i < o.seats.length; i += 5) {
        v.set(o.seats[i], o.seats[i + 1], o.seats[i + 2]).applyMatrix4(o.matrixWorld); d.set(o.seats[i + 3], 0, o.seats[i + 4]).transformDirection(o.matrixWorld);
        seats.push(v.x, v.y, v.z, Math.atan2(d.x, d.z));
      }
    });
    const n = raw.length / BOX_N, b = new Float32Array(n * F), bb = new Float32Array(n * 6), grid = new Map();
    let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity, k = 0, nm = null;
    for (let i = 0; i < n; i++) {
      const s = i * BOX_N, o = k * F;
      b[o] = raw[s]; b[o + 1] = raw[s + 1]; b[o + 2] = raw[s + 2];
      let ex = 0, ey = 0, ez = 0, bad = false;
      for (let a = 0; a < 3; a++) {
        const ax = raw[s + 3 + a * 3], ay = raw[s + 4 + a * 3], az = raw[s + 5 + a * 3], L = Math.hypot(ax, ay, az);
        if (!(L >= 0)) { bad = true; break; }                            // a NaN part: skip it, never poison the grid
        const u = L > 1e-6 ? 1 / L : 0;
        b[o + 3 + a * 3] = ax * u; b[o + 4 + a * 3] = ay * u; b[o + 5 + a * 3] = az * u; b[o + 12 + a] = L;
        ex += Math.abs(ax); ey += Math.abs(ay); ez += Math.abs(az);
      }
      if (bad || !Number.isFinite(b[o] + b[o + 1] + b[o + 2])) continue;
      // a flat piece (a sign, a pane, a sheet) has a zero axis: give it the normal of the other two and 1 cm, else that
      // axis tests nothing and the box acts as a slab as deep as its grid cells (plan 12: it pulled the camera in)
      const zero = [0, 1, 2].filter(a => b[o + 12 + a] <= 1e-6);
      if (zero.length === 3) continue;
      if (zero.length === 2) {                                           // a stick: any two normals square to it
        const a = 3 - zero[0] - zero[1], ux = b[o + 3 + a * 3], uy = b[o + 4 + a * 3], uz = b[o + 5 + a * 3];
        let px = -uy, py = ux, pz = 0; if (Math.abs(uz) > 0.9) { px = 0; py = -uz; pz = uy; }
        const L = Math.hypot(px, py, pz); px /= L; py /= L; pz /= L;
        const z0a = zero[0], z1a = zero[1];
        b[o + 3 + z0a * 3] = px; b[o + 4 + z0a * 3] = py; b[o + 5 + z0a * 3] = pz;
        b[o + 3 + z1a * 3] = uy * pz - uz * py; b[o + 4 + z1a * 3] = uz * px - ux * pz; b[o + 5 + z1a * 3] = ux * py - uy * px;
      } else if (zero.length === 1) {
        const a = zero[0], p = (a + 1) % 3, q = (a + 2) % 3;
        const px = b[o + 3 + p * 3], py = b[o + 4 + p * 3], pz = b[o + 5 + p * 3], qx = b[o + 3 + q * 3], qy = b[o + 4 + q * 3], qz = b[o + 5 + q * 3];
        let nx = py * qz - pz * qy, ny = pz * qx - px * qz, nz = px * qy - py * qx; const L = Math.hypot(nx, ny, nz) || 1;
        b[o + 3 + a * 3] = nx / L; b[o + 4 + a * 3] = ny / L; b[o + 5 + a * 3] = nz / L;
      }
      for (const a of zero) { b[o + 12 + a] = 0.01; ex += 0.01; ey += 0.01; ez += 0.01; }
      b[o + 15] = raw[s + 12]; if (names.length) (nm ||= [])[k] = names[i];
      const q = k * 6; bb[q] = b[o] - ex; bb[q + 1] = b[o + 1] - ey; bb[q + 2] = b[o + 2] - ez; bb[q + 3] = b[o] + ex; bb[q + 4] = b[o + 1] + ey; bb[q + 5] = b[o + 2] + ez;
      x0 = Math.min(x0, bb[q]); z0 = Math.min(z0, bb[q + 2]); x1 = Math.max(x1, bb[q + 3]); z1 = Math.max(z1, bb[q + 5]);
      for (let ci = Math.floor(bb[q] / CELL); ci <= Math.floor(bb[q + 3] / CELL); ci++) for (let cj = Math.floor(bb[q + 2] / CELL); cj <= Math.floor(bb[q + 5] / CELL); cj++) {
        const ck = cellKey(ci, cj); let l = grid.get(ck); if (!l) grid.set(ck, l = []); l.push(k);
      }
      k++;
    }
    sets.set(key, { b, bb, grid, n: k, seen: new Uint32Array(k), x0, z0, x1, z1, names: nm, seats });
  }
  function remove(key) { if (sets.delete(key)) version++; }

  // every box whose bounds meet [x0, x1] x [y0, y1] x [z0, z1]: fn(set, index) (each once)
  function each(x0, y0, z0, x1, y1, z1, fn) {
    stamp++;
    for (const [key, S] of sets) {
      if (only && key !== only && !key.startsWith(only + ':')) continue;   // 'inside' also shows its extras, 'inside:glass'
      if (x1 < S.x0 || x0 > S.x1 || z1 < S.z0 || z0 > S.z1) continue;
      for (let ci = Math.floor(x0 / CELL); ci <= Math.floor(x1 / CELL); ci++) for (let cj = Math.floor(z0 / CELL); cj <= Math.floor(z1 / CELL); cj++) {
        const l = S.grid.get(cellKey(ci, cj)); if (!l) continue;
        for (const i of l) {
          if (S.seen[i] === stamp) continue; S.seen[i] = stamp;
          const q = i * 6, bb = S.bb;
          if (bb[q] > x1 || bb[q + 3] < x0 || bb[q + 1] > y1 || bb[q + 4] < y0 || bb[q + 2] > z1 || bb[q + 5] < z0) continue;
          fn(S.b, i * F, S, i);
        }
      }
    }
  }

  // ray against one box (slabs in its own frame): entry t and the face normal, or -1
  const hitN = [0, 0, 0];
  function rayBox(b, o, ox, oy, oz, dx, dy, dz, far) {
    let t0 = 0, t1 = far, na = -1, ns = 1;
    const px = ox - b[o], py = oy - b[o + 1], pz = oz - b[o + 2];
    for (let a = 0; a < 3; a++) {
      const ux = b[o + 3 + a * 3], uy = b[o + 4 + a * 3], uz = b[o + 5 + a * 3], e = b[o + 12 + a];
      const p = px * ux + py * uy + pz * uz, d = dx * ux + dy * uy + dz * uz;
      if (Math.abs(d) < 1e-9) { if (p < -e || p > e) return -1; continue; }
      let ta = (-e - p) / d, tb = (e - p) / d, s = -1;
      if (ta > tb) { const t = ta; ta = tb; tb = t; s = 1; }
      if (ta > t0) { t0 = ta; na = a; ns = s; }
      if (tb < t1) t1 = tb;
      if (t0 > t1) return -1;
    }
    if (na < 0) return -1;                                   // starts inside: not a hit from outside
    hitN[0] = b[o + 3 + na * 3] * ns; hitN[1] = b[o + 4 + na * 3] * ns; hitN[2] = b[o + 5 + na * 3] * ns;
    return t0;
  }
  function ray(o, d, far, skip = 0) {
    let best = null;
    each(Math.min(o.x, o.x + d.x * far), Math.min(o.y, o.y + d.y * far), Math.min(o.z, o.z + d.z * far), Math.max(o.x, o.x + d.x * far), Math.max(o.y, o.y + d.y * far), Math.max(o.z, o.z + d.z * far), (b, i) => {
      if (b[i + 15] & skip) return;
      const t = rayBox(b, i, o.x, o.y, o.z, d.x, d.y, d.z, best ? best.t : far);
      if (t >= 0 && (!best || t < best.t)) best = { t, n: [hitN[0], hitN[1], hitN[2]], flags: b[i + 15] };
    });
    return best;
  }
  // the highest upward-facing box top under (x, z) between y1 (low) and y0 (high)
  function down(x, z, y0, y1, skip = 0) {
    let best = null;
    each(x, y1, z, x, y0, z, (b, i) => {
      if (b[i + 15] & skip) return;
      const t = rayBox(b, i, x, y0, z, 0, -1, 0, y0 - y1);
      if (t >= 0 && hitN[1] > 0.2 && (!best || y0 - t > best.y)) best = { y: y0 - t, n: [hitN[0], hitN[1], hitN[2]], flags: b[i + 15] };
    });
    return best;
  }
  // a sphere out of every box it is in: the sum of the pushes (each box on its own); each normal (and its depth) goes to fn if given
  // from: where the thing was a moment ago. A thin upright panel (a signboard, a fence sheet) is thinner than one step of
  // a thrown body, so the shortest way out can be the far side; with `from`, a ball in a panel leaves by the side it came
  function push(p, r, out, fn, from) {
    out.x = out.y = out.z = 0; let hits = 0;
    each(p.x - r, p.y - r, p.z - r, p.x + r, p.y + r, p.z + r, (b, i) => {
      const px = p.x - b[i], py = p.y - b[i + 1], pz = p.z - b[i + 2];
      let qx = b[i], qy = b[i + 1], qz = b[i + 2], inside = true, minA = 0, minD = Infinity, minS = 1;
      for (let a = 0; a < 3; a++) {
        const ux = b[i + 3 + a * 3], uy = b[i + 4 + a * 3], uz = b[i + 5 + a * 3], e = b[i + 12 + a];
        const u = px * ux + py * uy + pz * uz, c = Math.max(-e, Math.min(e, u));
        if (u !== c) inside = false;
        const pen = e - Math.abs(u); if (pen < minD) { minD = pen; minA = a; minS = u < 0 ? -1 : 1; }
        qx += ux * c; qy += uy * c; qz += uz * c;
      }
      let nx, ny, nz, depth, back = -1, sg = 1;
      if (from) for (let a = 0; a < 3; a++) {
        const ux = b[i + 3 + a * 3], uy = b[i + 4 + a * 3], uz = b[i + 5 + a * 3], e = b[i + 12 + a];
        if (e > PANEL.half || Math.abs(uy) > 0.7 || b[i + 12 + (a + 1) % 3] < PANEL.wide || b[i + 12 + (a + 2) % 3] < PANEL.wide) continue;
        const was = (from.x - b[i]) * ux + (from.y - b[i + 1]) * uy + (from.z - b[i + 2]) * uz, u = px * ux + py * uy + pz * uz;
        if (Math.abs(was) > e && u * was < 0 && (inside || Math.hypot(p.x - qx, p.y - qy, p.z - qz) < r)) { back = a; sg = was < 0 ? -1 : 1; }
      }
      if (back >= 0) { const ux = b[i + 3 + back * 3], uy = b[i + 4 + back * 3], uz = b[i + 5 + back * 3]; nx = ux * sg; ny = uy * sg; nz = uz * sg; depth = b[i + 12 + back] + r - (px * ux + py * uy + pz * uz) * sg; }
      else if (inside) { nx = b[i + 3 + minA * 3] * minS; ny = b[i + 4 + minA * 3] * minS; nz = b[i + 5 + minA * 3] * minS; depth = minD + r; }
      else { nx = p.x - qx; ny = p.y - qy; nz = p.z - qz; const d = Math.hypot(nx, ny, nz); if (d >= r) return; nx /= d; ny /= d; nz /= d; depth = r - d; }
      if (fn && !fn(nx, ny, nz, b[i + 15], depth)) return;
      out.x += nx * depth; out.y += ny * depth; out.z += nz * depth; hits++;
    });
    return hits;
  }
  // an upright capsule (x, z, from y0 to y1, radius r) out of every box, sideways only: how a body meets walls, counters,
  // car sides, the riser of a step too tall to take. Boxes it overlaps from above or below (a floor, a ceiling) are not
  // pushes; the ground probe and the head check handle those. fn(flags) can skip boxes. Returns the hit count.
  function pushFlat(x, z, y0, y1, r, out, fn) {
    out.x = out.z = 0; let hits = 0;
    each(x - r, y0, z - r, x + r, y1, z + r, (b, i, SS, k) => {
      if (fn && !fn(b[i + 15])) return;
      // a level box is met at the one height nearest its centre; a tilted one (a newspaper stand's sloped board, a
      // leaning plank) may pass him there and cut him higher or lower, so it is tried at five heights through him
      let tilt = false; for (let a = 0; a < 3; a++) { const uy = Math.abs(b[i + 4 + a * 3]); if (uy > 0.02 && uy < 0.98) tilt = true; }
      const ns = tilt ? Math.max(2, Math.ceil((y1 - y0) / (r * 0.5))) + 1 : 1;
      for (let s = 0; s < ns; s++) {
        const py = tilt ? y0 + (y1 - y0) * s / (ns - 1) : Math.max(y0, Math.min(y1, b[i + 1])), px = x - b[i], pyy = py - b[i + 1], pz = z - b[i + 2];
        let qx = b[i], qy = b[i + 1], qz = b[i + 2], inside = true, best = Infinity, bx = 0, bz = 0;
        for (let a = 0; a < 3; a++) {
          const ux = b[i + 3 + a * 3], uy = b[i + 4 + a * 3], uz = b[i + 5 + a * 3], e = b[i + 12 + a];
          const u = px * ux + pyy * uy + pz * uz, c = Math.max(-e, Math.min(e, u));
          if (u !== c) inside = false;
          qx += ux * c; qy += uy * c; qz += uz * c;
          const hz = Math.hypot(ux, uz);
          if (Math.abs(uy) < 0.7 && hz > 1e-6) { const pen = (e - Math.abs(u) + r) / hz; if (pen < best) { best = pen; const sg = u < 0 ? -1 : 1; bx = ux / hz * sg; bz = uz / hz * sg; } }
        }
        let dx, dz, d;
        if (inside) { if (best === Infinity) continue; dx = bx * best; dz = bz * best; }
        else {
          if (tilt) {                                          // a ball of his radius at this height (balls r/2 apart: a capsule)
            const dy = py - qy; dx = x - qx; dz = z - qz; d = Math.hypot(dx, dz);
            const d3 = Math.hypot(d, dy); if (d3 >= r || d < 1e-9) continue;
            const k = (r - d3) / d; dx *= k; dz *= k;
          } else {                                             // level: its nearest point must be level with him, else above or below
            if (Math.abs(py - qy) > 1e-3) continue;
            dx = x - qx; dz = z - qz; d = Math.hypot(dx, dz); if (d >= r || d < 1e-9) continue;
            const k = (r - d) / d; dx *= k; dz *= k;
          }
        }
        out.x += dx; out.z += dz; hits++; if (out.log) out.log.push([b[i], b[i + 1], b[i + 2], b[i + 12], b[i + 13], b[i + 14], tilt ? 'tilt' : 'level', SS.names?.[k] || '?'].map(v => typeof v === 'number' ? +v.toFixed(2) : v).join(',')); break;
      }
    });
    return hits;
  }
  // the nearest sit spot within r of (x, z) whose floor is near y: { x, y (its floor), z, yaw (the way he faces) }
  function seat(x, z, y, r) {
    let best = null, bd = r * r;
    for (const [key, S] of sets) {
      if (only && key !== only && !key.startsWith(only + ':')) continue;   // 'inside' also shows its extras, 'inside:glass'
      const q = S.seats; if (!q.length || x + r < S.x0 || x - r > S.x1 || z + r < S.z0 || z - r > S.z1) continue;
      for (let i = 0; i < q.length; i += 4) { const dd = (q[i] - x) ** 2 + (q[i + 2] - z) ** 2; if (dd < bd && Math.abs(q[i + 1] - y) < 0.6) { bd = dd; best = { x: q[i], y: q[i + 1], z: q[i + 2], yaw: q[i + 3] }; } }
    }
    return best;
  }
  const count = () => { let n = 0; for (const S of sets.values()) n += S.n; return n; };
  return { add, remove, get version() { return version; }, only: k => { only = k; }, each, ray, down, push, pushFlat, seat, count, sets };
}

// the body against the boxes (plan 11 P1.2), shared by main.js and tests/solid-walk.mjs: an upright capsule from a step's
// height to his head, pushed out sideways; low furniture (flag 1) also stops his shins. bodyPush moves p and says if he is
// still in something after three rounds (two boxes that overlap can push against each other); bodyFree is the test.
export const BODY = { STEP_UP: 0.45, R: 0.3, HEAD: 1.75 };
const _bp = { x: 0, z: 0 };
export function bodyPush(S, p, feet) {
  for (let it = 0; it < 3; it++) {
    const n = S.pushFlat(p.x, p.z, feet + BODY.STEP_UP, feet + BODY.HEAD, BODY.R, _bp);
    if (n) { p.x += _bp.x; p.z += _bp.z; }
    const m = S.pushFlat(p.x, p.z, feet + 0.08, feet + BODY.STEP_UP, BODY.R * 0.85, _bp, f => (f & 1) === 1);
    if (m) { p.x += _bp.x; p.z += _bp.z; }
    if (!n && !m) return false;
  }
  return !bodyFree(S, p.x, p.z, feet);
}
// free: nothing inside 80% of his radius (the push leaves him just touching, not overlapping)
export const bodyFree = (S, x, z, feet) => !S.pushFlat(x, z, feet + BODY.STEP_UP, feet + BODY.HEAD, BODY.R * 0.8, _bp);
// a rise is taken only with room for his head: a floor a few cm up under an awning board puts his head in it, and the
// next frame shoves him sideways. up: the floor at (x, z); already in something at his own feet, he is let go on
export const headroom = (S, x, z, feet, up) => up <= feet + 0.005 || bodyFree(S, x, z, up) || !bodyFree(S, x, z, feet);

