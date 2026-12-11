// Contact IK, baked into a clip. A retargeted capture slides its planted feet a little (scale and proportion differ) and
// lets a sole dip under the floor. This finds the frames where a foot is on the ground, pins that foot to one spot for the
// whole contact, lifts any sole that sinks to the floor, and re-solves the leg (two-bone IK on thigh + shin) so the clip itself
// is clean wherever it is played. Offline: bvh2clip runs it after grounding; the result is just keyframes.
import * as THREE from 'three';
const Q = THREE.Quaternion, V = THREE.Vector3;
const SIDES = ['L', 'R'];

export function legFK(c, rig, side, f, out) {          // world positions / rotations of hips, thigh, shin, foot at frame f
  const B = rig.bones, ch = ['hips', 'thigh' + side, 'shin' + side, 'foot' + side];
  const d = n => { const a = c.bones[n]; return a ? new Q(a[f * 4], a[f * 4 + 1], a[f * 4 + 2], a[f * 4 + 3]) : new Q(); };
  const root = new V(c.root?.[f * 3] ?? 0, c.root?.[f * 3 + 1] ?? 0, c.root?.[f * 3 + 2] ?? 0);
  let W = null, P = null;
  for (const n of ch) {
    const par = B[n].parent, dn = d(n);
    if (!par || !W) { W = dn; P = new V(...B[n].pos).add(root); }
    else { P = P.clone().add(new V(...B[n].pos).sub(new V(...B[par].pos)).applyQuaternion(W)); W = W.clone().multiply(dn); }
    out[n] = { P, W };
  }
  return out;
}
const smooth = x => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };

// returns { clip, report }: the clip with thigh/shin/foot bones corrected, and counts for the log
export function pinFeet(c, rig, opt = {}) {
  const rest = rig.bones.footL.pos[1], hTol = opt.height ?? 0.06, vTol = opt.speed ?? 0.9, minLen = opt.minFrames ?? 4, ramp = opt.ramp ?? 3, fps = c.fps;
  const bones = { ...c.bones }; let pinned = 0, lifted = 0;
  for (const side of SIDES) {
    const th = 'thigh' + side, sh = 'shin' + side, ft = 'foot' + side;
    const N = c.frames, fk = [], A = [];
    for (let f = 0; f < N; f++) { fk.push(legFK(c, rig, side, f, {})); A.push(fk[f][ft].P); }
    const h = A.map(a => a.y - rest);
    const spd = A.map((a, f) => { const p = A[Math.max(0, f - 1)], n = A[Math.min(N - 1, f + 1)]; return Math.hypot(n.x - p.x, n.z - p.z) / ((Math.min(N - 1, f + 1) - Math.max(0, f - 1)) / fps || 1); });
    let on = A.map((_, f) => h[f] < hTol && spd[f] < vTol);
    for (let f = 1; f < N - 1; f++) if (!on[f] && on[f - 1] && on[f + 1]) on[f] = true;                       // close one-frame gaps
    const T = new Array(N).fill(null), w = new Array(N).fill(0), wy = new Array(N).fill(0);
    for (let s = 0; s < N;) {
      if (!on[s]) { s++; continue; }
      let e = s; while (e + 1 < N && on[e + 1]) e++;
      if (e - s + 1 >= minLen) {
        const xs = A.slice(s, e + 1).map(a => a.x).sort((a, b) => a - b), zs = A.slice(s, e + 1).map(a => a.z).sort((a, b) => a - b), m = (e - s) >> 1;
        for (let f = s; f <= e; f++) { T[f] = new V(xs[m], rest, zs[m]); w[f] = smooth(Math.min(f - s + 1, e - f + 1) / ramp); }
        for (let f = s; f <= e; f++) wy[f] = h[f] < -0.004 ? 1 : w[f];            // a sunk sole is lifted at once, whatever the ramp
        pinned += e - s + 1;
      }
      s = e + 1;
    }
    for (let f = 0; f < N; f++) if (!T[f] && h[f] < -0.004) { T[f] = new V(A[f].x, rest, A[f].z); w[f] = Math.min(1, -h[f] / 0.01); wy[f] = 1; lifted++; }
    if (!w.some(x => x > 0) && !wy.some(x => x > 0)) continue;
    // solve
    const B = rig.bones, l1 = new V(...B[sh].pos).distanceTo(new V(...B[th].pos)), l2 = new V(...B[ft].pos).distanceTo(new V(...B[sh].pos));
    const nth = Array.from(c.bones[th] || new Array(N * 4).fill(0).map((_, i) => i % 4 === 3 ? 1 : 0)), nsh = Array.from(c.bones[sh] || new Array(N * 4).fill(0).map((_, i) => i % 4 === 3 ? 1 : 0)), nft = Array.from(c.bones[ft] || new Array(N * 4).fill(0).map((_, i) => i % 4 === 3 ? 1 : 0));
    for (let f = 0; f < N; f++) {
      if (!(w[f] > 0 || wy[f] > 0)) continue;
      const k = fk[f], H = k[th].P, K = k[sh].P, An = k[ft].P, Wh = k.hips.W, Wt = k[th].W, Ws = k[sh].W, Wf = k[ft].W;
      const tgt = new V(An.x + (T[f].x - An.x) * w[f], An.y + (T[f].y - An.y) * wy[f], An.z + (T[f].z - An.z) * w[f]);
      const toT = tgt.clone().sub(H); let d = toT.length(); const dir = toT.clone().divideScalar(d || 1);
      d = Math.min(Math.max(d, Math.abs(l1 - l2) + 1e-3), l1 + l2 - 1e-4);
      const a = (l1 * l1 - l2 * l2 + d * d) / (2 * d), hh = Math.sqrt(Math.max(0, l1 * l1 - a * a));
      let perp = K.clone().sub(H); perp.addScaledVector(dir, -perp.dot(dir));
      if (perp.lengthSq() < 1e-6) perp.set(0, 0, 1).applyQuaternion(Wh).addScaledVector(dir, 0);
      perp.normalize();
      const Kn = H.clone().addScaledVector(dir, a).addScaledVector(perp, hh), Tn = H.clone().addScaledVector(dir, d);
      const R1 = new Q().setFromUnitVectors(K.clone().sub(H).normalize(), Kn.clone().sub(H).normalize());
      const Wt2 = R1.clone().multiply(Wt);
      const shinDir = An.clone().sub(K).normalize().applyQuaternion(R1), R2 = new Q().setFromUnitVectors(shinDir, Tn.clone().sub(Kn).normalize());
      const Ws2 = R2.clone().multiply(R1).multiply(Ws);
      const dT = Wh.clone().invert().multiply(Wt2), dS = Wt2.clone().invert().multiply(Ws2), dF = Ws2.clone().invert().multiply(Wf);
      for (const [arr, q] of [[nth, dT], [nsh, dS], [nft, dF]]) { arr[f * 4] = q.x; arr[f * 4 + 1] = q.y; arr[f * 4 + 2] = q.z; arr[f * 4 + 3] = q.w; }
    }
    for (const arr of [nth, nsh, nft]) for (let f = 1; f < N; f++) {            // keep neighbouring quaternions in one hemisphere
      let dot = 0; for (let j = 0; j < 4; j++) dot += arr[f * 4 + j] * arr[(f - 1) * 4 + j];
      if (dot < 0) for (let j = 0; j < 4; j++) arr[f * 4 + j] *= -1;
    }
    bones[th] = nth; bones[sh] = nsh; bones[ft] = nft;
  }
  return { clip: { ...c, bones }, report: { pinned, lifted } };
}

// worst foot wander (m) inside one sustained floor contact (sole within 3 cm and slower than 1 m/s for >= 5 frames, ends trimmed): the same
// measure tools/clip_check.mjs reports, so the importer can verify itself without a browser
export function footSkate(c, rig) {
  const rest = rig.bones.footL.pos[1]; let worst = 0;
  for (const side of SIDES) {
    const A = []; for (let f = 0; f < c.frames; f++) A.push(legFK(c, rig, side, f, {})['foot' + side].P);
    const ok = f => { const p = A[Math.max(0, f - 1)], n = A[Math.min(c.frames - 1, f + 1)]; return A[f].y - rest < 0.03 && Math.hypot(n.x - p.x, n.z - p.z) / ((Math.min(c.frames - 1, f + 1) - Math.max(0, f - 1)) / c.fps) < 1.0; };
    for (let s = 0; s < c.frames;) {
      if (!ok(s)) { s++; continue; }
      let e = s; while (e + 1 < c.frames && ok(e + 1)) e++;
      if (e - s + 1 >= 5) for (let i = s + 1; i < e; i++) for (let j = i + 1; j < e; j++) worst = Math.max(worst, Math.hypot(A[i].x - A[j].x, A[i].z - A[j].z));
      s = e + 1;
    }
  }
  return worst;
}
// pin with the default tolerances, then with looser ones while the clip still skates more than `limit`
export function pinFeetAuto(c, rig, limit = 0.045) {
  let best = pinFeet(c, rig), sk = footSkate(best.clip, rig);
  for (const o of [{ height: 0.08, speed: 1.4, minFrames: 3 }, { height: 0.10, speed: 2.0, minFrames: 3, ramp: 2 }]) {
    if (sk <= limit) break;
    const r = pinFeet(c, rig, o), s2 = footSkate(r.clip, rig); if (s2 < sk) { best = r; sk = s2; }
  }
  best.report.skate = sk; return best;
}
