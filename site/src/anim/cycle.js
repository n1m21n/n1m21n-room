// Turn a capture of someone walking / running into a seamless gait cycle: left-foot plant to the next left-foot plant,
// the pair of plants whose poses agree best, with the last frames of the loop made to flow into the first (overlap blend
// with the frames the capture really had after the cycle). The cycle starts ON the left plant, so every cycle shares one phase 0
// and two cycles of different speed can be cross-faded by phase.
// meta.cycle = { travel: [dx, dz] (metres the body covers per cycle, body frame), plantFrames: [], period }
import * as THREE from 'three';
import { legFK } from './contact.js';
const Q = THREE.Quaternion;
const sm = x => x * x * (3 - 2 * x);

export function leftPlants(c, rig) {
  const N = c.frames, fk = Array.from({ length: N }, (_, f) => legFK(c, rig, 'L', f, {}).footL.P), rest = rig.bones.footL.pos[1];
  const spd = f => { const a = fk[Math.max(0, f - 1)], b = fk[Math.min(N - 1, f + 1)]; return Math.hypot(b.x - a.x, b.z - a.z) * c.fps / (Math.min(N - 1, f + 1) - Math.max(0, f - 1)); };
  const planted = f => fk[f].y - rest < 0.07 && spd(f) < 1.8;
  const out = []; for (let f = 1; f < N; f++) if (planted(f) && !planted(f - 1)) out.push(f);
  return out;
}

const poseDist = (c, i, j) => {
  let s = 0, n = 0;
  for (const a of Object.values(c.bones)) { const q = new Q(a[i * 4], a[i * 4 + 1], a[i * 4 + 2], a[i * 4 + 3]).normalize(), p = new Q(a[j * 4], a[j * 4 + 1], a[j * 4 + 2], a[j * 4 + 3]).normalize(); s += q.angleTo(p) ** 2; n++; }
  return Math.sqrt(s / n) + 3 * Math.abs((c.root?.[i * 3 + 1] ?? 0) - (c.root?.[j * 3 + 1] ?? 0));
};

export function findCycle(c, rig, { minSec = 0.5, maxSec = 1.8, skipSec = 0.15, overlap = 6, minSpeed = 0, maxSpeed = 99 } = {}) {
  const P = leftPlants(c, rig), N = c.frames, fps = c.fps; let best = null;
  for (let a = 0; a < P.length; a++) for (let b = a + 1; b < P.length; b++) {
    const i = P[a], j = P[b], T = (j - i) / fps;
    if (T < minSec) continue; if (T > maxSec) break;
    if (i < skipSec * fps || j >= N) continue;
    const v = Math.hypot(c.root[j * 3] - c.root[i * 3], c.root[j * 3 + 2] - c.root[i * 3 + 2]) / T; if (v < minSpeed || v > maxSpeed) continue;
    const e = poseDist(c, i, j) + 0.5 * poseDist(c, i + 1, j + 1);
    if (!best || e < best.e) best = { i, j, e };
  }
  if (!best) return null;
  const { i, j } = best, n = j - i, K = Math.min(overlap, n >> 1), tail = j + K >= N, bones = {}, qa = new Q(), qb = new Q();
  // seam: with real frames after the cycle (j + K < N) the loop START is blended from them; at the end of a short take the loop END is blended onto the start pose instead
  const get = (a, f, q) => q.set(a[f * 4], a[f * 4 + 1], a[f * 4 + 2], a[f * 4 + 3]).normalize();
  for (const [name, a] of Object.entries(c.bones)) {
    const o = new Array(n * 4);
    for (let f = 0; f < n; f++) {
      get(a, i + f, qa);
      if (!tail && f < K) { get(a, j + f, qb); if (qa.dot(qb) < 0) { qb.x *= -1; qb.y *= -1; qb.z *= -1; qb.w *= -1; } qa.copy(qb).slerp(qa, sm(f / K)); }
      if (tail && f >= n - K) { get(a, i, qb); if (qa.dot(qb) < 0) { qb.x *= -1; qb.y *= -1; qb.z *= -1; qb.w *= -1; } qa.slerp(qb, sm((f - (n - K) + 1) / (K + 1))); }
      o[f * 4] = +qa.x.toFixed(4); o[f * 4 + 1] = +qa.y.toFixed(4); o[f * 4 + 2] = +qa.z.toFixed(4); o[f * 4 + 3] = +qa.w.toFixed(4);
    }
    bones[name] = o;
  }
  const r = c.root, root = new Array(n * 3);
  for (let f = 0; f < n; f++) {
    for (const k of [0, 2]) {
      const a0 = r[(i + f) * 3 + k] - r[i * 3 + k];
      root[f * 3 + k] = +(!tail && f < K ? (r[(j + f) * 3 + k] - r[j * 3 + k]) + (a0 - (r[(j + f) * 3 + k] - r[j * 3 + k])) * sm(f / K) : a0).toFixed(3);
    }
    const ya = r[(i + f) * 3 + 1], yb = !tail && f < K ? r[(j + f) * 3 + 1] : ya, w = !tail && f < K ? sm(f / K) : 1;
    let y = yb + (ya - yb) * w; if (tail && f >= n - K) y = ya + (r[i * 3 + 1] - ya) * sm((f - (n - K) + 1) / (K + 1));
    root[f * 3 + 1] = +y.toFixed(3);
  }
  const travel = [r[j * 3] - r[i * 3], r[j * 3 + 2] - r[i * 3 + 2]].map(v => +v.toFixed(3));
  return { ...c, frames: n, loop: true, bones, root, meta: { ...(c.meta || {}), cycle: { travel, period: +(n / fps).toFixed(3), err: +best.e.toFixed(4), from: i, to: j } } };
}
