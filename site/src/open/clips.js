// The clip library (plan 22 R2): moves that happen over time, as data. A clip is a table of keys; adding an animation
// is a row here, not code. rig.js plays the pose, main.js moves him along the path, IK puts the hands where the world is.
//
//   CLIPS[id] = { dur, hands: [t0, t1] | null, keys: [{ t, pose, r, f, dn, land }] }
//     t     0..1 through the clip (the clip's dur is in seconds, main.js may stretch it by the height climbed)
//     pose  bone -> [x, y, z] euler on the rest pose (+x swings a limb forward). A name without L/R is both sides,
//           with y and z mirrored for the right; a bone left out is at rest
//     r     hips up (+) or down (-) in metres
//     f     where he is along the way: 0 the start, 0.5 at the wall, 1 the end (on top, or landed on the far side)
//     dn    his feet in metres under the top of what he climbs (never under where he started); 9 = still on the ground
//     land  0..1: from that height down to the ground he lands on (a vault's far side)
//   A key without f / dn / land keeps the last one's.
//   hands: while t is in [t0, t1] his hands are on the edge (IK), blended on and off over `blend` of the clip (0.06).
//
// sample(id, t) -> { pose: [[bone, x, y, z]], r, f, dn, land, hands: 0..1 }
export const CLIPS = {
  // up onto a ledge 0.45 to 2.1 m: crouch at the wall, hands on the edge, hang, pull, knee over, stand
  climb: {
    dur: 1.25, hands: [0.16, 0.68], blend: 0.12,
    keys: [
      { t: 0, f: 0, dn: 9, r: 0, pose: {} },
      { t: 0.14, f: 0.5, dn: 9, r: -0.14, pose: { thigh: [0.45, 0, 0.05], shin: [-0.8], foot: [0.3], spine: [-0.1], neck: [-0.45], head: [-0.2], upperarm: [2.5, 0, 0.1], forearm: [0.3] } },
      { t: 0.32, dn: 1.95, r: 0, pose: { thighL: [0.55, 0, 0.05], shinL: [-1.1], thighR: [0.15], shinR: [-0.5], foot: [0.4], spine: [-0.05], neck: [-0.4], head: [-0.15], upperarm: [2.9], forearm: [0.15] } },
      { t: 0.5, dn: 1.12, r: 0, pose: { thighL: [0.45, 0, 0.05], shinL: [-1.3], thighR: [0.2], shinR: [-0.9], foot: [0.3], spine: [0.2], chest: [0.1], neck: [-0.4], head: [-0.1], upperarm: [1.6], forearm: [1.2] } },
      { t: 0.66, f: 0.62, dn: 0.95, r: 0, pose: { thighL: [0.45, 0, 0.08], shinL: [-1.3], thighR: [0.15], shinR: [-0.8], foot: [0.2], spine: [0.5], chest: [0.15], neck: [-0.55], upperarm: [0.6], forearm: [0.3] } },
      { t: 0.88, f: 0.8, dn: 0, r: -0.32, pose: { thighL: [1.5, 0, 0.06], shinL: [-1.9], thighR: [0.5], shinR: [-1.1], foot: [0.25], spine: [0.45], chest: [0.15], neck: [-0.3], upperarm: [0.3, 0, 0.1], forearm: [0.5] } },
      { t: 1, f: 1, dn: 0, r: 0, pose: {} },
    ],
  },
  // over a wall 0.45 to 1.3 m high and thin: plant a hand on top, tuck the knees, swing over, land, step out
  vault: {
    dur: 1.0, hands: [0.22, 0.4],
    keys: [
      { t: 0, f: 0, dn: 9, land: 0, r: 0, pose: {} },
      { t: 0.22, f: 0.5, dn: 9, r: -0.12, pose: { thighL: [0.3], shinL: [-0.7], thighR: [-0.1], shinR: [-0.4], spine: [0.4], chest: [0.1], upperarmL: [1.3, 0, 0.15], forearmL: [0.1], upperarmR: [-0.2, 0, -0.8], forearmR: [0.4] } },
      { t: 0.38, f: 0.52, dn: 0.66, r: 0, pose: { hips: [0, 0.3, 0.1], thigh: [1.6, 0, 0.12], shin: [-2.1], foot: [0.3], spine: [0.55], chest: [0.15], neck: [-0.3], upperarmL: [0.9, 0, 0.1], forearmL: [0.1], upperarmR: [-0.2, 0, -1.1], forearmR: [0.3] } },
      { t: 0.54, f: 0.76, dn: 0.6, r: 0, pose: { hips: [0, 0.35, 0.15], thigh: [1.5, 0, 0.15], shin: [-1.9], foot: [0.3], spine: [0.45], chest: [0.15], neck: [-0.3], upperarmL: [0.8, 0, 0.1], forearmL: [0.1], upperarmR: [-0.1, 0, -1.0], forearmR: [0.3] } },
      { t: 0.68, f: 0.9, dn: 0.6, land: 0.5, r: 0, pose: { hips: [0, 0.15, 0.05], thigh: [0.9, 0, 0.08], shin: [-1.1], spine: [0.3], upperarm: [0.7, 0, 0.35], forearm: [0.4] } },
      { t: 0.82, f: 1, land: 1, r: -0.22, pose: { thighL: [0.9], shinL: [-1.5], thighR: [0.5], shinR: [-1.2], foot: [0.3], spine: [0.3], upperarm: [0.4, 0, 0.3], forearm: [0.6] } },
      { t: 1, f: 1, land: 1, r: 0, pose: {} },
    ],
  },
  // a landing from a fall over about a metre: knees take it, arms forward, then up again
  land: {
    dur: 0.5, hands: null,
    keys: [
      { t: 0, r: -0.05, pose: { thigh: [0.3], shin: [-0.4], spine: [0.1], upperarm: [0.5, 0, 0.3] } },
      { t: 0.22, r: -0.34, pose: { thigh: [1.0], shin: [-1.7], foot: [0.45], spine: [0.4], chest: [0.1], neck: [-0.25], upperarm: [0.8, 0, 0.35], forearm: [0.5] } },
      { t: 0.5, r: -0.26, pose: { thigh: [0.8], shin: [-1.4], foot: [0.35], spine: [0.3], upperarm: [0.6, 0, 0.3], forearm: [0.5] } },
      { t: 1, r: 0, pose: {} },
    ],
  },
};

const SIDES = ['L', 'R'], SIDED = /^(thigh|shin|foot|upperarm|forearm|hand)$/;
// one key's pose as [bone, x, y, z] rows (both sides spelled out)
const expand = (pose) => {
  const out = new Map();
  for (const [k, v] of Object.entries(pose)) {
    const [x = 0, y = 0, z = 0] = v;
    if (SIDED.test(k)) { out.set(k + 'L', [x, y, z]); if (!out.has(k + 'R') || !pose[k + 'R']) out.set(k + 'R', [x, -y, -z]); }
    else out.set(k, [x, y, z]);
  }
  for (const [k, v] of Object.entries(pose)) if (/[LR]$/.test(k) && SIDED.test(k.slice(0, -1))) out.set(k, [v[0] || 0, v[1] || 0, v[2] || 0]);
  return out;
};
// the clips as played: every key's pose expanded, f / dn / land / r carried forward
const BUILT = {};
for (const [id, c] of Object.entries(CLIPS)) {
  let f = 0, dn = 9, land = 0, r = 0;
  BUILT[id] = { ...c, keys: c.keys.map(k => { f = k.f ?? f; dn = k.dn ?? dn; land = k.land ?? land; r = k.r ?? r; return { t: k.t, f, dn, land, r, pose: expand(k.pose) }; }) };
}
const sm = x => x * x * (3 - 2 * x), lerp = (a, b, k) => a + (b - a) * k;
export function sample(id, t) {
  const c = BUILT[id], K = c.keys; t = Math.max(0, Math.min(1, t));
  let i = 0; while (i < K.length - 2 && t > K[i + 1].t) i++;
  const a = K[i], b = K[i + 1], k = sm(Math.max(0, Math.min(1, (t - a.t) / ((b.t - a.t) || 1))));
  const pose = [], names = new Set([...a.pose.keys(), ...b.pose.keys()]);
  for (const n of names) { const p = a.pose.get(n) || [0, 0, 0], q = b.pose.get(n) || [0, 0, 0]; pose.push([n, lerp(p[0], q[0], k), lerp(p[1], q[1], k), lerp(p[2], q[2], k)]); }
  // dn 9 means "on the ground": the height path is blended in the caller (it knows where the ground and the top are)
  let hands = 0;
  if (c.hands) { const [h0, h1] = c.hands, e = c.blend ?? 0.06; hands = t < h0 - e || t > h1 + e ? 0 : t < h0 ? sm((t - h0 + e) / e) : t > h1 ? 1 - sm((t - h1) / e) : 1; }
  return { pose, r: lerp(a.r, b.r, k), f: lerp(a.f, b.f, k), dnA: a.dn, dnB: b.dn, k, land: lerp(a.land, b.land, k), hands };
}
export const clipDur = id => CLIPS[id].dur;

// The use clips (plan 22 R2): what he does at a use point (use.js VERBS), over time. Same pose rows as above (euler on the
// base pose, scaled by the blend in and out), plus where each hand goes: L / R are offsets in metres from the verb's
// contact in the point's frame (+z toward the thing, y up), carried forward like f / dn. hands: [t0, t1] the window the
// hands hold their contacts (blended over 0.08 of the clip); loop: [t0, t1] a held use (until he walks off) plays the
// part in the window again and again; dur in seconds (a timed verb's own length).
export const USE_CLIPS = {
  read:  { dur: 3.0, loop: [0.3, 1], hands: [0.08, 1], keys: [
    { t: 0, pose: {} }, { t: 0.3, pose: { spine: [0.04], neck: [0.18], head: [0.15] }, L: [0, 0, 0], R: [0, 0, 0] },
    { t: 0.65, pose: { spine: [0.04], neck: [0.2], head: [0.12, 0.08] }, L: [0, 0.01, 0], R: [0, 0.01, 0] },
    { t: 1, pose: { spine: [0.04], neck: [0.18], head: [0.15] }, L: [0, 0, 0], R: [0, 0, 0] } ] },
  buy:   { dur: 3.0, loop: [0.3, 1], hands: [0.1, 1], keys: [
    { t: 0, pose: {} }, { t: 0.3, pose: { neck: [0.08], head: [0.06] }, L: [0, 0, 0], R: [0, 0, 0] },
    { t: 0.6, pose: { neck: [0.1], head: [0.1, -0.06] }, R: [0, 0.02, 0.04] }, { t: 1, pose: { neck: [0.08], head: [0.06] }, R: [0, 0, 0] } ] },
  pay:   { dur: 2.2, hands: [0.12, 0.85], keys: [
    { t: 0, pose: {} }, { t: 0.25, pose: { neck: [0.08], head: [0.06] }, L: [0, 0, 0], R: [0, 0, 0] },
    { t: 0.5, pose: { neck: [0.1], head: [0.04] }, R: [0.05, 0.02, 0.05] }, { t: 0.78, pose: { neck: [0.08], head: [0.06] }, R: [0, 0, 0] }, { t: 1, pose: {} } ] },
  post:  { dur: 1.8, hands: [0.15, 0.8], keys: [
    { t: 0, pose: {} }, { t: 0.3, pose: { neck: [0.08] }, R: [0, 0.03, -0.05] }, { t: 0.55, pose: { neck: [0.1], spine: [0.04] }, R: [0, 0, 0.06] },
    { t: 0.75, pose: { neck: [0.06] }, R: [0, 0, 0] }, { t: 1, pose: {} } ] },
  pray:  { dur: 6.0, hands: [0.1, 0.9], keys: [
    { t: 0, pose: {} }, { t: 0.15, pose: { neck: [0.25], head: [0.2] }, L: [0, 0, 0], R: [0, 0, 0] },
    { t: 0.85, pose: { neck: [0.28], head: [0.22] }, L: [0, -0.01, 0], R: [0, -0.01, 0] }, { t: 1, pose: {} } ] },
  wash:  { dur: 4.0, hands: [0.1, 0.9], keys: [
    { t: 0, pose: {} }, { t: 0.2, pose: { neck: [0.15], spine: [0.08] }, L: [0, 0, 0], R: [0, 0, 0] },
    { t: 0.32, L: [0.03, 0, 0.01], R: [-0.01, 0.01, 0] }, { t: 0.44, L: [-0.01, 0.01, 0], R: [-0.03, 0, 0.01] },
    { t: 0.56, L: [0.03, 0, 0.01], R: [-0.01, 0.01, 0] }, { t: 0.68, L: [-0.01, 0.01, 0], R: [-0.03, 0, 0.01] },
    { t: 0.85, pose: { neck: [0.15], spine: [0.08] }, L: [0, 0, 0], R: [0, 0, 0] }, { t: 1, pose: {} } ] },
  watch: { dur: 6.0, loop: [0.2, 1], hands: null, keys: [
    { t: 0, pose: {} }, { t: 0.2, pose: { head: [-0.12] } }, { t: 0.6, pose: { head: [-0.12, 0.05] } }, { t: 1, pose: { head: [-0.12] } } ] },
  work:  { dur: 3.0, loop: [0.3, 1], hands: [0.1, 1], keys: [
    { t: 0, pose: {} }, { t: 0.3, pose: { neck: [0.18], head: [0.15] }, L: [0, 0, 0], R: [0, 0, 0] },
    { t: 0.5, R: [0.02, 0.015, 0.02] }, { t: 0.7, L: [-0.02, 0.01, 0.01], R: [0, 0, 0] }, { t: 1, pose: { neck: [0.18], head: [0.15] }, L: [0, 0, 0] } ] },
  ring:  { dur: 1.2, hands: [0.18, 0.8], keys: [
    { t: 0, pose: {} }, { t: 0.32, pose: { neck: [0.06] }, R: [0, 0.03, 0] }, { t: 0.42, R: [0, -0.02, 0] }, { t: 0.52, R: [0, 0.02, 0] },
    { t: 0.62, R: [0, -0.02, 0] }, { t: 0.74, R: [0, 0.03, 0] }, { t: 1, pose: {} } ] },
  call:  { dur: 8.0, hands: [0.08, 0.92], keys: [
    { t: 0, pose: {} }, { t: 0.1, pose: { head: [0, 0, 0.12] }, R: [0, 0, 0] }, { t: 0.5, pose: { head: [0.05, 0.1, 0.12] } },
    { t: 0.9, pose: { head: [0, 0, 0.12] } }, { t: 1, pose: {} } ] },
  open:  { dur: 1.6, hands: [0.15, 0.75], keys: [
    { t: 0, pose: {} }, { t: 0.32, pose: { spine: [0.06] }, R: [0, 0, 0] }, { t: 0.62, pose: { spine: [-0.04] }, R: [0.1, 0, -0.2] },
    { t: 0.75, R: [0.12, 0, -0.24] }, { t: 1, pose: {} } ] },
};
const BUILT_USE = {};
for (const [id, c] of Object.entries(USE_CLIPS)) {
  let L = null, R = null;
  BUILT_USE[id] = { ...c, keys: c.keys.map(k => { L = k.L ?? L; R = k.R ?? R; return { t: k.t, L, R, pose: k.pose ? expand(k.pose) : null }; }) };
  // a key without a pose keeps the last one's
  let last = new Map(); for (const k of BUILT_USE[id].keys) { k.pose = k.pose || last; last = k.pose; }
}
// sampleUse(id, sec) -> { pose: [[bone, x, y, z]], L, R ([x, y, z] or null), hands: 0..1, t: 0..1, end: bool }
const lerp3 = (a, b, k) => a && b ? [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)] : (a || b);
export function sampleUse(id, sec) {
  const c = BUILT_USE[id]; if (!c) return null;
  let t = sec / c.dur, end = false;
  if (c.loop) { const [a, b] = c.loop; if (t > b) t = a + ((t - b) % (b - a)); } else if (t >= 1) { t = 1; end = true; }
  const K = c.keys; let i = 0; while (i < K.length - 2 && t > K[i + 1].t) i++;
  const A = K[i], B = K[i + 1], k = sm(Math.max(0, Math.min(1, (t - A.t) / ((B.t - A.t) || 1))));
  const pose = [], names = new Set([...A.pose.keys(), ...B.pose.keys()]);
  for (const n of names) { const p = A.pose.get(n) || [0, 0, 0], q = B.pose.get(n) || [0, 0, 0]; pose.push([n, lerp(p[0], q[0], k), lerp(p[1], q[1], k), lerp(p[2], q[2], k)]); }
  let hands = 0;
  if (c.hands) { const [h0, h1] = c.hands, e = 0.08; hands = t < h0 - e || t > h1 + e ? 0 : t < h0 ? sm((t - h0 + e) / e) : t > h1 ? 1 - sm((t - h1) / e) : 1; if (c.loop && t >= c.loop[0]) hands = 1; }
  return { pose, L: lerp3(A.L, B.L, k), R: lerp3(A.R, B.R, k), hands, t, end };
}
