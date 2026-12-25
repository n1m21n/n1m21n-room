// Activities: what the man does at a station (sit and type, sleep, think at the window, play keys / guitar, read,
// work the TV remote, sit on a bench). Each act is a function of the seconds since it started -> a pose spec:
//   y      root height offset (seated hips sink onto the seat)
//   lie    lie on his back (root tipped onto the mattress)
//   turn   heading offset from the spot's heading (radians)
//   fk     bone -> [x, y, z] euler delta on the rest pose (spine, head, thighs ...)
//   ik     hand / foot -> [x, y, z] contact point, man-local metres (he faces +z, his left is +x, floor y = 0)
//   pole   optional elbow / knee hint per limb, man-local offset from the limb root
//   hand   handL / handR -> [fingers, palm] directions (man-local). With it, the ik point is where the PALM touches
//          (keys, belly, book cover, cheek): the wrist is backed off by the hand's size and the hand is turned to match.
//   follow handL / handR -> bone: the ik point and hand directions are given relative to that bone (in his rest frame)
//          and move with it (palm on his own cheek follows the head as it turns)
//   grip   handL / handR -> a hand shape from GRIPS (fingers curl toward the palm; default 'relax')
// IK puts hands and feet ON things (keys, neck, book, chin, floor) so limbs don't sink into furniture.
import * as THREE from 'three';
import { mood } from './routine.js';
import { songPos, track, lastOnset } from './instruments/engine.js';
import { applyClip, clipAct, get as getClip, index as CLIPS } from './anim/clips.js';
import { SAX_HANDS, FLUTE_HANDS, FLUTE_AT, DM } from './instruments/props.js';

const e = new THREE.Euler(), q = new THREE.Quaternion(), qa = new THREE.Quaternion(), qp = new THREE.Quaternion();
const A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3(), T = new THREE.Vector3(), P = new THREE.Vector3();
const d1 = new THREE.Vector3(), d2 = new THREE.Vector3(), Y = new THREE.Vector3();
const LIMB = { handL: ['upperarmL', 'forearmL'], handR: ['upperarmR', 'forearmR'], footL: ['thighL', 'shinL'], footR: ['thighR', 'shinR'] };
const POLE = {                                                     // default elbows down + back + out, knees forward
  handL: [0.35, -0.6, -0.35], handR: [-0.35, -0.6, -0.35], footL: [0.05, 0.2, 1], footR: [-0.05, 0.2, 1],
};

// rotate a bone (in world space) so its world direction `from` turns into `to`
function aim(bone, from, to) {
  qa.setFromUnitVectors(from, to);
  bone.getWorldQuaternion(q).premultiply(qa);
  bone.parent.getWorldQuaternion(qp).invert();
  bone.quaternion.copy(qp.multiply(q));
  bone.updateMatrixWorld(true);
}

// analytic two-bone IK: root bone `up`, middle `mid`, effector `end` reaches world point `target`, bending toward `pole`
export function ik2(up, mid, end, target, pole) {
  up.getWorldPosition(A); mid.getWorldPosition(B); end.getWorldPosition(C);
  const a = A.distanceTo(B), b = B.distanceTo(C);
  T.subVectors(target, A); let d = T.length(); T.normalize();
  d = THREE.MathUtils.clamp(d, Math.abs(a - b) + 1e-3, a + b - 1e-3);
  const cosA = THREE.MathUtils.clamp((a * a + d * d - b * b) / (2 * a * d), -1, 1), sinA = Math.sqrt(1 - cosA * cosA);
  Y.subVectors(pole, A); Y.addScaledVector(T, -Y.dot(T));
  if (Y.lengthSq() < 1e-8) Y.set(0, -1, 0); Y.normalize();
  P.copy(A).addScaledVector(T, a * cosA).addScaledVector(Y, a * sinA);         // where the elbow / knee goes
  aim(up, d1.subVectors(B, A).normalize(), d2.subVectors(P, A).normalize());
  mid.getWorldPosition(B); end.getWorldPosition(C);
  aim(mid, d1.subVectors(C, B).normalize(), d2.subVectors(T.multiplyScalar(d).add(A), B).normalize());
}

// the hand mesh (measured from man.glb, root-local, rest pose): fingers hang -y, palm faces the thigh, thumb forward
const PALM_C = 0.126, PALM_T = 0.032;                 // wrist -> palm centre along the fingers; centre -> palm surface
const REST = { handL: { F: [0, -1, 0], N: [-1, 0, 0] }, handR: { F: [0, -1, 0], N: [1, 0, 0] } };
const Fv = new THREE.Vector3(), Nv = new THREE.Vector3(), Xv = new THREE.Vector3(), m1 = new THREE.Matrix4(), m2 = new THREE.Matrix4(), rq = new THREE.Quaternion();
let calib = null;                                      // per hand: fingers / palm axes in the hand bone's own frame
function calibrate(man) {
  const r = man.root, keep = r.rotation.clone(), y = r.position.y;      // Euler, not quaternion: a re-decomposed quaternion can come back with a stray z flip
  for (const b of Object.values(man.bones)) b.quaternion.copy(b.userData.rest);
  r.rotation.set(0, 0, 0); r.updateMatrixWorld(true);
  calib = { rest: {} };
  for (const [n, b] of Object.entries(man.bones)) calib.rest[n] = b.getWorldQuaternion(new THREE.Quaternion());   // root = identity
  for (const h of ['handL', 'handR']) {
    const inv = man.bones[h].getWorldQuaternion(new THREE.Quaternion()).invert();
    calib[h] = { F: new THREE.Vector3(...REST[h].F).applyQuaternion(inv), N: new THREE.Vector3(...REST[h].N).applyQuaternion(inv) };
  }
  r.rotation.copy(keep); r.position.y = y; r.updateMatrixWorld(true);
}
function basis(F, N, m) {                              // orthonormal frame [F, N', F x N']
  Nv.copy(N).addScaledVector(F, -N.dot(F)).normalize(); Xv.crossVectors(F, Nv);
  return m.makeBasis(F, Nv, Xv);
}
// turn a hand bone so its fingers point along F and its palm faces N (both world, unit)
function orientHand(bone, c, F, N) {
  basis(F.clone(), N, m1); basis(c.F.clone().normalize(), c.N, m2);
  rq.setFromRotationMatrix(m1.multiply(m2.transpose()));
  bone.parent.getWorldQuaternion(qp).invert();
  bone.quaternion.copy(qp.multiply(rq)); bone.updateMatrixWorld(true);
}

// plan 22 R2 (the open world's use verbs): the palm's surface on world point P, fingers along F, the palm facing N (world,
// unit), the arm by 2-bone IK with the elbow toward pole, the fingers in grip. w blends from the pose already laid (0..1).
// Returns the wrist target. calibrateHands(man) once at load, with him standing at rest (it resets the pose).
export function calibrateHands(man) {   // leaves his pose as it found it
  if (calib) return; const keep = Object.values(man.bones).map(b => b.quaternion.clone());
  calibrate(man); Object.values(man.bones).forEach((b, i) => b.quaternion.copy(keep[i])); man.root.updateMatrixWorld(true);
}
export const wristFor = (P, F, N, out = new THREE.Vector3()) => out.copy(P).addScaledVector(N, -PALM_T).addScaledVector(F, -PALM_C);
const _w0 = new THREE.Vector3(), _q0 = new THREE.Quaternion();
export function palmTo(man, sd, P, F, N, pole, grip = 'flat', w = 1, wo = w) {   // wo: the hand's turn and grip weight (may lead w)
  if (!calib) calibrate(man);
  const B = man.bones, hd = B['hand' + sd];
  const wrist = P.clone().addScaledVector(N, -PALM_T).addScaledVector(F, -PALM_C);
  if (w <= 0.001) return wrist;
  hd.getWorldPosition(_w0); const tgt = _w0.clone().lerp(wrist, w);
  ik2(B['upperarm' + sd], B['forearm' + sd], hd, tgt, pole);
  _q0.copy(hd.quaternion); orientHand(hd, calib['hand' + sd], F, N); hd.quaternion.slerpQuaternions(_q0, hd.quaternion.clone(), wo);
  const G = typeof grip === 'string' ? GRIPS[grip] : grip;
  if (B.idx1L && G) { resetFingers(B, sd); shapeHand(B, sd, { f: [G.f[0] * wo, G.f[1] * wo], t: [G.t[0] * wo, G.t[1] * wo] }); }
  return wrist;
}
// ik2 finds where the elbow and wrist go but leaves the upper arm's roll to chance. This rolls it (the elbow stays put)
// until the elbow is a plain hinge about the forearm's own x, bending the way arms bend, so the hand's turn on it is true.
const _hu = new THREE.Vector3(), _hd0 = new THREE.Vector3(), _hd = new THREE.Vector3(), _hn = new THREE.Vector3(), _hw = new THREE.Vector3(), _hr = new THREE.Quaternion();
export function hingeElbow(man, sd) {
  const u = man.bones['upperarm' + sd], f = man.bones['forearm' + sd], h = man.bones['hand' + sd]; if (!u || !f || !h) return;
  _hu.copy(f.position).normalize();                                            // the upper arm's line, in its own frame
  _hd0.copy(h.position).normalize().applyQuaternion(f.userData.rest);
  _hd.copy(h.position).normalize().applyQuaternion(f.quaternion);
  _hn.crossVectors(_hd0, _hd); if (_hn.lengthSq() < 1e-4) return;              // a straight arm has no hinge to set
  _hw.set(1, 0, 0).applyQuaternion(f.userData.rest).addScaledVector(_hu, -_hw.dot(_hu)).normalize(); _hn.addScaledVector(_hu, -_hn.dot(_hu)).normalize();
  const turn = Math.atan2(_hd0.copy(_hw).cross(_hn).dot(_hu), _hw.dot(_hn));
  u.quaternion.multiply(_hr.setFromAxisAngle(_hu, turn)); _hd.applyQuaternion(_hr.invert());
  _hd0.copy(h.position).normalize().applyQuaternion(f.userData.rest);
  f.quaternion.setFromUnitVectors(_hd0, _hd).multiply(f.userData.rest); u.updateMatrixWorld(true);
}
// half of the hand's turn about the forearm's own line goes into the forearm (the man has no twist bones: a hand turned
// palm-down on a forearm that did not roll wrings the wrist). The hand stays where and how it is.
const _tw = new THREE.Quaternion(), _ta = new THREE.Vector3(), _half = new THREE.Quaternion();
export function shareTwist(man, sd, share = 0.5) {
  const f = man.bones['forearm' + sd], h = man.bones['hand' + sd]; if (!f || !h) return;
  _tw.copy(h.quaternion).multiply(h.userData.rest.clone().invert());          // the hand's turn from rest, in the forearm's frame
  _ta.copy(h.position).normalize();
  const d = _tw.x * _ta.x + _tw.y * _ta.y + _tw.z * _ta.z;
  // the turn's angle, read about the way that arm can go (a left hand turns in one way, a right the other): read the short
  // way round, a hand near half a turn would flip the forearm from one side to the other between two frames
  let a = 2 * Math.atan2(d, _tw.w); if (a > Math.PI) a -= 2 * Math.PI; if (a < -Math.PI) a += 2 * Math.PI;
  _half.setFromAxisAngle(_ta, a * share);
  f.quaternion.multiply(_half); h.quaternion.premultiply(_half.invert()); f.updateMatrixWorld(true);
}
// a hand's palm in man-local space: centre, fingers direction F, palm normal N (props are placed against it)
export function palmFrame(man, h) {
  if (!calib) calibrate(man);
  const b = man.bones[h], wq = b.getWorldQuaternion(new THREE.Quaternion()), rq = man.root.getWorldQuaternion(new THREE.Quaternion()).invert();
  const F = calib[h].F.clone().applyQuaternion(wq).applyQuaternion(rq).normalize();
  const N = calib[h].N.clone().applyQuaternion(wq).applyQuaternion(rq).normalize();
  const pos = man.root.worldToLocal(b.getWorldPosition(new THREE.Vector3())).addScaledVector(F, PALM_C);
  return { pos, F, N, PALM_T };
}

// hand shapes: [knuckle curl, middle curl] for the four fingers, then the thumb (radians toward the palm)
export const GRIPS = {
  flat:  { f: [0.05, 0.05], t: [0, 0] },
  relax: { f: [0.3, 0.35], t: [0.1, 0.15] },
  type:  { f: [0.55, 0.6], t: [0.2, 0.2] },               // curved fingers, tips down on the keys
  cup:   { f: [0.2, 0.25], t: [0.15, 0.1] },
  hold:  { f: [1.2, 1.1], t: [0.5, 0.4] },                // wrapped round a remote / book spine / guitar neck
  fist:  { f: [1.5, 1.6], t: [0.7, 0.6] },
  pick:  { f: [0.85, 0.75], t: [0.55, 0.3] },             // a plectrum between thumb and the side of the curled index
};
const FING = ['idx', 'mid', 'rng', 'pky'];
export function shapeHand(Bn, side, g) {                          // curl is local z: +z curls the right hand in, -z the left
  const sg = side === 'L' ? -1 : 1, G = typeof g === 'string' ? GRIPS[g] : g;
  FING.forEach((f, i) => {
    const fan = (i - 1.5) * 0.04;                          // little spread so the fingers fan, not stack
    Bn[f + '1' + side].rotateZ(sg * (G.fa?.[i] ?? G.f[0]) * (1 + i * 0.06)).rotateX(fan); Bn[f + '2' + side].rotateZ(sg * (G.fb?.[i] ?? G.f[1]));
  });
  Bn['thb1' + side].rotateZ(sg * G.t[0]); Bn['thb2' + side].rotateZ(sg * G.t[1]);
}
// per-finger timing: a hand changing grip does not close as one block. Each finger eases to its target with its own time constant
// (index first, little finger trailing, thumb in between), so a fist rolls shut and a hand opens from the thumb side. Needs spec.dt and a
// spec.tick that changes once per frame (applyAct may run several times in a frame); without them the hand snaps, as before.
const HAND = new WeakMap(), FTAU = [0.05, 0.065, 0.085, 0.11], TTAU = 0.07;
function handShape(Bn, side, g, spec) {
  const G = typeof g === 'string' ? GRIPS[g] : g, key = HAND.get(Bn) || (HAND.set(Bn, {}), HAND.get(Bn)), st = key[side];
  if (!spec.dt || spec.tick === undefined || !st) { key[side] = { tick: spec.tick, fa: FING.map(() => G.f[0]), fb: FING.map(() => G.f[1]), t: [...G.t] }; return G; }
  if (st.tick !== spec.tick) {
    st.tick = spec.tick; const k = i => 1 - Math.exp(-Math.min(spec.dt, 0.1) / FTAU[i]), kt = 1 - Math.exp(-Math.min(spec.dt, 0.1) / TTAU);
    FING.forEach((_, i) => { st.fa[i] += (G.f[0] - st.fa[i]) * k(i); st.fb[i] += (G.f[1] - st.fb[i]) * k(i); });
    st.t[0] += (G.t[0] - st.t[0]) * kt; st.t[1] += (G.t[1] - st.t[1]) * kt;
  }
  return { f: G.f, fa: st.fa, fb: st.fb, t: st.t };
}
function resetFingers(Bn, side) { for (const f of [...FING, 'thb']) for (const i of '123') Bn[f + i + side]?.quaternion.copy(Bn[f + i + side].userData.rest); }
export function relaxHands(Bn, g = 'relax') { if (!Bn.idx1L) return; HAND.delete(Bn); for (const sd of 'LR') { resetFingers(Bn, sd); shapeHand(Bn, sd, g); } }

// extra finger curl on top of whatever grip is set (emotion: tension curls, tremor flickers)
export function curlFingers(Bn, amt) {
  if (!amt || !Bn.idx1L) return;
  for (const sd of 'LR') for (const k of ['idx1', 'mid1', 'rng1', 'pky1', 'idx2', 'mid2', 'rng2', 'pky2', 'idx3', 'mid3', 'rng3', 'pky3']) Bn[k + sd]?.quaternion.multiply(q.setFromEuler(e.set(amt * (k.endsWith('2') ? 1.2 : k.endsWith('3') ? 0.9 : 1), 0, 0)));
}

// apply a spec to the man (root already placed at the spot); returns the spec
// shoulder (clavicle) lift: the higher the hand goes above the shoulder line, the more the shoulder rolls up
// (up to ~0.4 rad at arms overhead), so a raised arm takes the tee's shoulder with it instead of pivoting out of it
const SH = new THREE.Vector3(), SD = new THREE.Vector3(), SAX = new THREE.Vector3(), sq = new THREE.Quaternion();
export function shrug(Bn, sd, target, rootQ, extra = 0) {
  const b = Bn['shoulder' + sd]; if (!b) return;
  Bn['upperarm' + sd].getWorldPosition(SH);
  SD.subVectors(target, SH).applyQuaternion(sq.copy(rootQ).invert()).normalize();   // man-local direction to the hand
  const elev = Math.acos(THREE.MathUtils.clamp(-SD.y, -1, 1));                       // 0 = hanging down, pi = straight up
  const k = ease((elev - 1.2) / 1.6) * 0.32 + extra;
  if (k <= 0) return;
  SAX.set(0, 0, sd === 'L' ? 1 : -1).applyQuaternion(rootQ);
  b.getWorldQuaternion(q).premultiply(sq.setFromAxisAngle(SAX, k));
  b.parent.getWorldQuaternion(qp).invert();
  b.quaternion.copy(qp.multiply(q)); b.updateMatrixWorld(true);
}
const SOFT_KNEE = 0.09;                                              // radians of thigh flexion for a standing act (about 5 degrees at the knee)
export function applyAct(man, spec) {
  if (!calib) calibrate(man);
  const Bn = man.bones;
  for (const b of Object.values(Bn)) b.quaternion.copy(b.userData.rest);
  const cl = spec.clip && getClip(spec.clip.name);                    // a clip from src/clips/ lays its deltas first; fk / ik / grip still go on top
  const cr = cl ? applyClip(man, cl, spec.clip.t, { weight: spec.clip.weight ?? 1, bones: spec.clip.bones, root: false }) : null;
  // soft knees: a standing act that says nothing about its legs gets a slight give (locked straight knees read as a statue). Thigh
  // forward k, shin back 2k, foot forward k keeps the shank vertical and the foot flat; the hips sink 1.55 (1 - cos k) (measured on this rig) to stay on the floor
  const legs = ['thighL', 'thighR', 'shinL', 'shinR', 'footL', 'footR'], knee = spec.knee ?? (spec.lie || cr || spec.ik?.footL || spec.ik?.footR || legs.some(n => spec.fk?.[n]) ? 0 : SOFT_KNEE);
  const yy = (spec.y || 0) + (cr && spec.clip.root !== false ? cr.y : 0) - 1.55 * (1 - Math.cos(knee));
  for (const [n, b] of Object.entries(Bn)) { const v = spec.fk?.[n]; if (v) b.quaternion.multiply(q.setFromEuler(e.set(v[0], v[1], v[2]))); }
  if (knee) for (const sd of ['L', 'R']) { Bn['thigh' + sd].quaternion.multiply(q.setFromEuler(e.set(knee, 0, 0))); Bn['shin' + sd].quaternion.multiply(q.setFromEuler(e.set(-2 * knee, 0, 0))); Bn['foot' + sd].quaternion.multiply(q.setFromEuler(e.set(knee, 0, 0))); }
  if (spec.layers) spec.layers.apply(man, 0, spec.layerWeight ?? 1);   // breathing + mood posture (src/anim/layers.js), under fk / ik
  for (const sd of ['L', 'R']) if (Bn.idx1L) shapeHand(Bn, sd, handShape(Bn, sd, spec.grip?.['hand' + sd] || 'relax', spec));
  curlFingers(Bn, spec.fingers);
  man.root.position.y = yy;
  man.root.updateMatrixWorld(true);
  const tw = new THREE.Vector3(), pw = new THREE.Vector3(), rootQ = man.root.getWorldQuaternion(new THREE.Quaternion());
  for (const [eff, xyz] of Object.entries(spec.ik || {})) {
    const [u, m] = LIMB[eff], hd = spec.hand?.[eff];
    const fb = spec.follow?.[eff], fq = new THREE.Quaternion();
    if (fb) {                                                     // delta of that bone since rest, in man-local terms
      fq.copy(rootQ).invert().multiply(Bn[fb].getWorldQuaternion(qp)).multiply(qa.copy(calib.rest[fb]).invert());
      Bn[fb].getWorldPosition(pw); man.root.worldToLocal(pw);
      tw.set(...xyz).applyQuaternion(fq).add(pw);
    } else if (typeof xyz === 'function') tw.set(...xyz(n => { Bn[n].getWorldPosition(pw); return man.root.worldToLocal(pw).toArray(); }));   // contact on his own body (knee, elbow, chin)
    else { tw.set(...xyz); if (!spec.lie) tw.y -= yy; }  // standing / seated targets are heights off the floor
    let F, N;
    if (hd) {                                                     // palm contact -> wrist
      F = new THREE.Vector3(...hd[0]).normalize(); N = new THREE.Vector3(...hd[1]).normalize();
      if (fb) { F.applyQuaternion(fq); N.applyQuaternion(fq); }
      tw.addScaledVector(N, -PALM_T).addScaledVector(F, -PALM_C);
      F.applyQuaternion(rootQ); N.applyQuaternion(rootQ);
    }
    man.root.localToWorld(tw);
    Bn[u].getWorldPosition(pw); man.root.worldToLocal(pw);
    pw.add(new THREE.Vector3(...(spec.pole?.[eff] || POLE[eff]))); man.root.localToWorld(pw);
    if (eff[0] === 'h') shrug(Bn, eff[4], tw, rootQ);              // a hand going up lifts the shoulder first (no wings)
    ik2(Bn[u], Bn[m], Bn[eff], tw, pw);
    if (hd) orientHand(Bn[eff], calib[eff], F, N);
  }
  return spec;
}

const S = Math.sin, ease = x => x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x);
const lerp3 = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
const add = (a, b) => a.map((v, i) => v + b[i]);

// seated legs: thighs forward, feet planted on the floor in front (foot bone sits 0.115 above the sole)
const sitLegs = (fz = 0.45, fy = 0.115, spread = 0.13) => ({ footL: [spread, fy, fz], footR: [-spread, fy, fz] });
const SIT_FK = { thighL: [1.45, 0, 0.05], thighR: [1.45, 0, -0.05] };
// palm on top of the thigh just behind the knee, fingers over the kneecap
const onKnee = (side, sx) => B => add(B('shin' + side), [sx, 0.108, -0.07]);
const KNEE_HAND = [[0, -0.3, 1], [0, -1, 0]];
// palm-down typing hand: fingers forward and a little down, so the fingertips (not the palm) meet the keys
const TYPE = s => [[-0.15 * s, -0.35, 1], [0, -1, 0]];
const KEYS = s => [[-0.1 * s, -0.1, 1], [0, -1, 0]];     // keyboard: palm near level, the wrist not perched above it

// palm contact = a point the palm surface touches (see applyAct); thighs are 0.075 thick, the torso front is z 0.11,
// the head is 0.24 wide at the chin (y 1.48) and 0.34 at the cheeks
// faces from the design sheet (r11_expr): neutral, calm (groove), curious, uneasy, delighted, alarm, dazed, given up,
// plus sleep (calm, eyes shut). Morning and night acts wear how he feels: dazed while groggy, given up when tired.
const worn = f => { const m = mood(); return m === 'groggy' ? 'dazed' : m === 'tired' ? 'given_up' : f; };
const now = (t, rate, at) => S(t * rate) > at;                  // a beat that comes round now and then

export const ACTS = {
  // desk chair: seat top 0.485, keyboard top 0.745 spanning z 0.30-0.46 in front of him
  desk: (u, t, sp) => {
    const tt = sp?.tt ?? t * (sp?.tempo || 1.0), tap = s => Math.max(0, S(tt * 13 + s)) ** 3 * 0.012;   // tt: act clock integrated at his tempo, so a tempo change never jumps the hands
    return {
      y: -0.34, face: mood() === 'tired' ? 'given_up' : now(t, 0.21, 0.93) ? 'uneasy' : now(t, 0.37, 0.6) ? 'curious' : 'neutral',
      fk: { ...SIT_FK, spine: [0.12, 0, 0], chest: [0.04, 0, 0], neck: [0.06, 0, 0], head: [0.1, S(t * 0.6) * 0.06, 0] },
      ik: {
        ...sitLegs(0.42),
        handL: [0.11 + S(tt * 2.1) * 0.02, 0.778 + tap(0), 0.37 + S(tt * 1.3) * 0.01],
        handR: [-0.11 + S(tt * 1.7 + 1) * 0.025, 0.778 + tap(2.1), 0.37 + S(tt * 1.1) * 0.01],
      },
      hand: { handL: TYPE(1), handR: TYPE(-1) },
      pole: { handL: [0.4, -0.5, -0.2], handR: [-0.4, -0.5, -0.2] },
    };
  },
  // bar stool (seat top 0.69): balls of the feet on the ring (top 0.292), hands on the knees
  stool: (u, t) => ({
    y: -0.12, face: 'calm',
    fk: { thighL: [1.3, 0, 0.08], thighR: [1.3, 0, -0.08], spine: [0.04 + S(t * 1.6) * 0.01, 0, 0], head: [0, S(t * 0.4) * 0.15, 0] },
    ik: { ...sitLegs(0.09, 0.445, 0.09), handL: onKnee('L', 0.005), handR: onKnee('R', -0.005) },
    hand: { handL: KNEE_HAND, handR: KNEE_HAND },
    pole: { handL: [0.5, -0.3, -0.3], handR: [-0.5, -0.3, -0.3] },
  }),
  // bed: on his back (man-local +z is up), head on the pillow, hands stacked on the belly, breathing
  bed: (u, t) => ({
    // back on the mattress (top 0.5), upper back propped a touch so the head rests ON the pillow (top 0.62), not in it
    y: 0.63, lie: true, face: 'sleep',
    fk: { spine: [0.12, 0, 0], chest: [0.07 + S(t * 1.1) * 0.02, 0, 0], neck: [0.5, 0, 0], head: [0.4, 0.25, 0], footL: [-0.6, 0.3, 0], footR: [-0.6, -0.3, 0], thighL: [0, 0, 0.04], thighR: [0, 0, -0.04] },
    ik: { handL: [0.05, 0.99, 0.124 + S(t * 1.1) * 0.004], handR: [-0.04, 1.1, 0.124 + S(t * 1.1) * 0.004] },
    hand: { handL: [[-1, 0.1, 0], [0, 0, -1]], handR: [[1, -0.1, 0], [0, 0, -1]] },
    pole: { handL: [0.6, 0, -0.4], handR: [-0.6, 0, -0.4] },
  }),
  // window: chin on the right fist at the jaw (follows the head), left hand cupping under the right
  // forearm near the elbow, looking up at the sky
  think: (u, t) => ({
    face: now(t, 0.15, -0.2) ? 'curious' : 'calm',
    fk: { hips: [0, 0, 0.03], spine: [-0.02, 0, 0], neck: [-0.05, 0, 0], head: [-0.08, 0.15 + S(t * 0.3) * 0.06, 0.1] },
    ik: { handR: [-0.135, 0.015, 0.1], handL: B => add(lerp3(B('forearmR'), B('handR'), 0.1), [0, -0.05, 0.03]) },
    follow: { handR: 'head' },
    hand: { handR: [[0.05, 0.85, -0.5], [1, 0, 0.1]], handL: [[-1, 0, -0.5], [0, 1, 0]] },
    grip: { handR: 'cup', handL: 'cup' },
    pole: { handR: [0.05, -0.6, 0.8], handL: [0.5, -0.6, 0.2] },
  }),
  // standing at the keyboard: keys top 1.032 spanning z 0.35-0.53. With a piece (sp.song, the note engine) each hand sits
  // over the pitches it is playing (low on his left), presses on each onset and lifts as it glides to the next chord;
  // without one, chords move up and down on his tempo clock
  keys: (u, t, sp) => {
    const tt = sp?.tt ?? t * (sp?.tempo || 1.0);
    let L, R, hl = 0, hr = 0, look = S(tt * 0.8) * 0.1;
    const pos = sp?.song ? songPos(sp.song, tt) : -1, tl = pos >= 0 && track(sp.song, pos, 'L'), tr = pos >= 0 && track(sp.song, pos, 'R');
    if (tl || tr) {
      const X = n => Math.max(-0.4, Math.min(0.42, (66 - n) * 0.015));                     // 61 keys over ~0.9 m, F#4 in front of him
      const at = (k, side) => { if (!k) return [side * 0.15, 0]; const x = X(k.n1) + (X(k.n2) - X(k.n1)) * k.k, press = k.ago < 0.12 ? (1 - k.ago / 0.12) * (0.004 + 0.008 * k.v) : 0; return [x, press - S(Math.PI * k.k) * Math.min(0.02, k.gap * 0.06)]; };
      [L, hl] = at(tl, 1); [R, hr] = at(tr, -1);
      if (L - R < 0.13) { const m = (L + R) / 2; L = m + 0.065; R = m - 0.065; }             // hands never overlap
      look = (L + R) * 0.35;
    } else {
      const ch = Math.floor(tt * 1.6), p0 = [0, 0.06, -0.04, 0.1][ch % 4], hit = s => Math.max(0, S(tt * 10 + s)) ** 4 * 0.01;
      L = 0.15 + p0; R = -0.15 + p0 * 0.5; hl = hit(0); hr = hit(1.8);
    }
    return {
      face: now(t, 0.33, 0.7) ? 'delighted' : 'calm',
      fk: { spine: [0.1, 0, 0], chest: [0.04, 0, 0], neck: [0.1, 0, 0], head: [0.18, look, S(tt * 1.6) * 0.04] },
      ik: { handL: [L, 1.078 - hl, 0.43], handR: [R, 1.078 - hr, 0.43] },
      hand: { handL: KEYS(1), handR: KEYS(-1) },      // ref: pianist from above, palms level, fingers arched onto the keys
      pole: { handL: [0.45, -0.4, -0.3], handR: [-0.45, -0.4, -0.3] },
    };
  },
  // guitar on: strumming hand hangs over the top of the lower bout in front of the strings, fretting hand
  // behind the neck (fingers up past it, never through it)
  guitar: (u, t, sp) => {
    const tt = sp?.tt ?? t * (sp?.tempo || 1.0);
    let s = 0.64 + Math.floor(tt * 0.8) % 3 * 0.06, x = S(tt * 9) * 0.012 - 0.02, out = 0.086;   // no piece yet: the old idle strum
    const pos = sp?.song ? songPos(sp.song, tt) : -1;
    const ch = pos >= 0 && track(sp.song, pos, 'S'), last = pos >= 0 && lastOnset(sp.song, pos, 'S');
    if (ch) {                                                     // fretting hand moves up the neck with the chord
      const F = n => 0.77 - Math.max(0, Math.min(1, (n - 50) / 20)) * 0.13;
      s = F(ch.n1) + (F(ch.n2) - F(ch.n1)) * ch.k;
    }
    if (last) {                                                   // strumming arm: a steady down-up pendulum on the eighths (body +x is
      const e = sp.song.beat / 2, ph = last.ago / e + 0.3 + (last.o.u ? 1 : 0);   // toward the floor), through the strings on each stroke
      x = -0.065 * Math.cos(Math.PI * ph);
      out = 0.092 + Math.max(0, x) * 0.5 + (last.ago > e * 1.05 ? 0.022 : 0);   // the forearm rides out over the bout at the bottom            // a missed stroke swings just clear of the strings
    }
    return {
      face: now(t, 0.29, 0.7) ? 'delighted' : 'calm',
      fk: { neck: [0.12, 0, 0], head: [0.22, 0.35, 0.05], hips: [0, S(tt * 2) * 0.03, 0] },
      ik: { handR: guitarAt(-0.03 + x, 0.13 + x * 0.25, out + 0.03), handL: guitarAt(0.02, s, -0.022) },
      // strumming hand (ref: players from the front): loose fist round the pick, back of the hand out to us, the wrist
      // leading - fingers trail up on the down stroke and down on the up stroke
      hand: { handR: [[0.3 - x * 2.5, -0.9, 0.02], [0, 0.3, -1]], handL: [GUP, [0, 0, 1]] },
      grip: { handR: 'pick', handL: 'hold' },
      pole: { handR: [-0.65, 0.1, 0.1], handL: [0.18, -0.7, 0.1] },          // strumming forearm over the bout's edge
    };
  },
  // sax (alto, ref: a standing player, sax hung in front of the right hip): lips on the mouthpiece, left hand on the upper
  // stack, right on the lower, elbows out and relaxed; fingers press on each note, the chest fills before a phrase and he
  // leans into long notes. The sax hangs from his frame (props.js SAX_AT), so his head stays square to it
  sax: (u, t, sp) => windAct(u, t, sp, SAX_HANDS, SAX_HAND, { handL: [0.5, -0.45, 0.1], handR: [-0.55, -0.5, -0.1] }),
  // flute (ref: a standing flautist): out to his right, lip plate under the lower lip, left hand near the head joint with
  // the palm toward him, right hand further out with the fingers over the top; head turned a touch to the right
  flute: (u, t, sp) => windAct(u, t, sp, FLUTE_HANDS, FLUTE_HAND, { handL: [0.25, -0.75, -0.2], handR: [-0.6, -0.6, -0.1] }),
  // drum machine on a crate (ref: finger drummer at an MPC): standing, leaning in a little, fingers hover over the pads and
  // drop onto each one as it plays (left hand: kick, snare, clap, low tom; right: hats, high tom, bell)
  drums: (u, t, sp) => {
    const tt = sp?.tt ?? t * (sp?.tempo || 1.0), pos = sp?.song ? songPos(sp.song, tt) : -1;
    const pad = (lanes, side) => {
      const x = pos >= 0 && track(sp.song, pos, lanes, o => DM.pads[o.n][0]), z = x && track(sp.song, pos, lanes, o => DM.pads[o.n][1]);
      if (!x) { const k = lanes[Math.floor(tt * 2 + (side > 0 ? 0 : 1)) % 2], hit = Math.max(0, S(tt * 7.5 + side)) ** 6; return [DM.pads[k][0], DM.top + 0.03 - hit * 0.02, DM.pads[k][1] - 0.05]; }
      const lift = S(Math.PI * x.k) * Math.min(0.03, x.gap * 0.1), press = x.ago < 0.09 ? 1 - x.ago / 0.09 : 0;
      return [x.n1 + (x.n2 - x.n1) * x.k, DM.top + 0.026 - press * 0.016 + lift, z.n1 + (z.n2 - z.n1) * z.k - 0.05];
    };
    const L = pad(DM.left, 1), R = pad(DM.right, -1), gap = L[0] - R[0];
    if (gap < 0.18) { L[0] += (0.18 - gap) / 2; R[0] -= (0.18 - gap) / 2; }   // inner pads at once: hands side by side, never through each other
    const bob = pos >= 0 && sp.song.beat ? Math.max(0, S(Math.PI * 2 * pos / sp.song.beat)) ** 2 * 0.03 : 0;
    return {
      face: now(t, 0.31, 0.6) ? 'delighted' : 'calm',
      fk: { spine: [0.2, 0, 0], chest: [0.1, 0, 0], neck: [0.1 + bob, 0, 0], head: [0.3 + bob, (L[0] + R[0]) * 0.5, 0], thighL: [0.06, 0, 0], thighR: [0.06, 0, 0] },
      ik: { handL: L, handR: R },
      hand: { handL: [[0.12, -0.25, 1], [0, -1, 0]], handR: [[-0.12, -0.25, 1], [0, -1, 0]] },   // fingers forward and a touch out: two hands side by side, not converging
      pole: { handL: [0.5, -0.4, -0.3], handR: [-0.5, -0.4, -0.3] },
    };
  },
  // reading (ref: standing reader in a library aisle): book open at the waist, a forearm's length out, tipped so the
  // pages face up at his eyes; each hand cradles the lower outer corner from behind (palm on the back cover, fingers
  // toward the spine), elbows hanging by his sides, head bowed well down. Reach a spine first, turn round, flip pages.
  read: (u0, t) => {
    const u = u0 * 0.6;                                     // slower: reach ~1.2 s, turn round by ~2.5 s
    const k = ease((u - 0.15) / 0.6), back = ease((u - 0.9) / 0.5), turn = ease((u - 0.9) / 0.7);
    const reach = [-0.17, 1.52, 0.4], reachH = [[0, 1, 0.1], [0, 0, 1]];     // palm on a spine at the shelf front
    const rest = { handL: [0.22, 0.86, 0.02], handR: [-0.22, 0.86, 0.02] }, restH = { handL: [[0, -1, 0], [-1, 0, 0]], handR: [[0, -1, 0], [1, 0, 0]] };
    const hold = { handL: bookAt(1, 0.085, -0.05, 0.007), handR: bookAt(-1, 0.085, -0.05, 0.007) };   // behind the covers
    const page = Math.max(0, S((u - 2) * 1.2)) ** 6;                          // right hand flips a page now and then
    const flip = bookAt(-1, 0.07, 0.02, -0.009);
    const handR = u < 0.9 ? lerp3(rest.handR, reach, k) : lerp3(reach, lerp3(hold.handR, flip, page), back);
    const handL = lerp3(rest.handL, hold.handL, back);
    const hR = u < 0.9 ? mixH(restH.handR, reachH, k) : mixH(reachH, mixH(BOOK_H(-1), BOOK_P(-1), page), back);
    const hL = mixH(restH.handL, BOOK_H(1), back);
    return {
      face: page > 0.3 ? 'curious' : worn('calm') === 'given_up' ? 'given_up' : 'calm', turn: Math.PI * turn,
      fk: { spine: [0.06 * back, 0, 0], neck: [0.28 * back, 0, 0], head: [0.42 * back, S(t * 0.5) * 0.03 * back, 0] },
      ik: { handR, handL }, hand: { handR: hR, handL: hL }, book: u < 0.9 ? (k > 0.95 ? 'hand' : 'shelf') : 'open',
      grip: { handL: back > 0.5 ? 'flat' : 'relax', handR: back > 0.5 && page < 0.5 ? 'flat' : 'relax' },
      pole: { handL: [0.25, -0.8, -0.25], handR: [-0.25, -0.8, -0.25] },
    };
  },
  // TV: remote gripped in the right hand (thumb up), pointed at the set; button presses bob the wrist
  tv: (u, t, spot) => {
    const press = Math.max(0, 1 - (performance.now() - (spot.pressed || 0)) / 180);
    const up = ease(u / 0.6);
    return {
      // lounging in the bean bag (seat dent 0.35): leant back, knees up, left hand on the knee, remote raised at the set
      y: -0.5, face: now(t, 0.13, 0.985) ? 'alarm' : now(t, 0.23, 0.8) ? 'delighted' : 'curious',
      fk: { thighL: [1.25, 0, 0.12], thighR: [1.25, 0, -0.12], spine: [-0.22, 0, 0], chest: [-0.06, 0, 0], neck: [0.14, 0, 0], head: [0.12, S(t * 0.3) * 0.05, 0] },
      ik: { ...sitLegs(0.58, 0.13, 0.16), handL: onKnee('L', 0.01), handR: lerp3([-0.2, 0.5, 0.12], [-0.08, 0.72 - press * 0.02, 0.42], up) },
      hand: { handL: KNEE_HAND, handR: mixH([[0, -1, 0], [1, 0, 0]], [[0, 0.1, 1], [1, 0, 0]], up) },
      pole: { handL: [0.5, -0.2, -0.4], handR: [-0.35, -0.7, -0.1] },
    };
  },
  // pinboard (face 0.44 in front): right palm flat on the board, tracing the timeline
  pin: (u, t) => ({
    face: 'curious',
    fk: { neck: [-0.05, 0, 0], head: [-0.06, S(t * 0.5) * 0.12, 0] },
    ik: { handR: [-0.04 + S(t * 0.4) * 0.06, 1.42 + S(t * 0.7) * 0.03, 0.418] },
    hand: { handR: [[0, 1, 0], [0, 0, 1]] },
    pole: { handR: [-0.45, -0.5, -0.1] },
  }),
  // gallery bench (top 0.42): hands on the knees, looking at the wall
  bench: (u, t) => ({
    y: -0.43, face: now(t, 0.12, 0.5) ? 'curious' : 'calm',
    fk: { ...SIT_FK, spine: [-0.04 + S(t * 1.6) * 0.01, 0, 0], neck: [-0.04, 0, 0], head: [-0.06, S(t * 0.25) * 0.25, 0] },
    ik: { ...sitLegs(0.46, 0.123), handL: onKnee('L', 0.005), handR: onKnee('R', -0.005) },
    hand: { handL: KNEE_HAND, handR: KNEE_HAND },
    pole: { handL: [0.5, -0.2, -0.4], handR: [-0.5, -0.2, -0.4] },
  }),
  // wardrobe (rail 0.68 ahead at 1.7, tees hanging to 1.0): runs a hand along the hangers, then turns round to show the
  // look (arms out, ta-da); every change of clothes (spot.twirlAt, performance.now ms) spins him once on the spot
  wardrobe: (u, t, spot) => {
    const browse = 1 - ease((u - 1.4) / 0.8), now = performance.now();
    const spin = spot.twirlAt ? ease((now - spot.twirlAt) / 850) : 1;
    const slide = S(t * 1.3) * 0.12;
    const bob = S(t * 2.2) * 0.015, hipsL = [0.235, 0.93 + bob, 0.0], hipsR = [-0.235, 0.93 - bob, 0.0];   // ta-da: hands on the hips (the tee's side is ~0.15 out), elbows wide
    const restL = [0.22, 0.86, 0.02];
    const reach = [-0.05 + slide, 1.36, 0.44];
    const hipH = s => [[s * 0.1, -1, 0.35], [-s, 0, 0]];                    // fingers down and forward round the hip, palm in
    const pose = 1 - browse;
    return {
      face: pose > 0.5 || spin < 1 ? 'delighted' : 'curious', turn: Math.PI * pose + (spin < 1 ? Math.PI * 2 * spin : 0),
      fk: { spine: [0.02 * browse, 0, 0], neck: [-0.08 * browse, 0, 0], head: [-0.1 * browse + 0.04 * pose, (S(t * 0.7) * 0.15) * browse + S(t * 0.5) * 0.08 * pose, 0.06 * pose], hips: [0, 0, 0.04 * pose] },
      ik: { handR: lerp3(reach, hipsR, ease(pose * 1.4 - 0.2)), handL: lerp3(restL, hipsL, ease(pose * 1.4 - 0.2)) },
      hand: { handR: mixH([[0.1, 0.4, 1], [1, 0, 0]], hipH(-1), ease(pose * 1.4 - 0.2)), handL: mixH([[0, -1, 0], [-1, 0, 0]], hipH(1), ease(pose * 1.4 - 0.2)) },
      grip: { handR: 'relax', handL: 'relax' },
      pole: { handR: lerp3([-0.4, -0.6, -0.2], [-0.9, -0.05, -0.6], pose), handL: lerp3([0.35, -0.6, -0.35], [0.9, -0.05, -0.6], pose) },
    };
  },
  // pushing a gallery door: the door (doors.js) knows where its plate is as it swings, so it builds the pose
  door: (u, t, sp) => sp.pose(sp, u),

  // bathroom basin (rim 0.86, bowl centre 0.47 ahead): bends over, scoops water and splashes his face, eyes shut, three
  // times; then straightens up, hands on the rim, and has a look at himself in the mirror
  wash: (u, t) => {
    const end = WASH.start + WASH.n * WASH.P, washing = u < end;
    const c = washing ? Math.max(0, u - WASH.start) % WASH.P / WASH.P : 0;
    const k = c < 0.3 ? 0 : c < 0.5 ? ease((c - 0.3) / 0.2) : c < 0.78 ? 1 : 1 - ease((c - 0.78) / 0.22);   // 0 cupped in the bowl .. 1 at his face
    const bend = ease(u / 0.6) * (1 - ease((u - end) / 0.8)), up = 1 - bend, rub = S(t * 9) * 0.01 * k;
    const hand = s => B => lerp3(lerp3([s * 0.06, 0.87, 0.47], add(B('head'), [s * 0.05, WASH.y + rub, WASH.face]), k), [s * 0.24, 0.875, 0.36], up);
    const dir = s => mixH(mixH([[-s * 0.15, 0.1, 1], [0, 1, 0]], [[-s * 0.15, 1, 0.1], [-s * 0.25, 0, -1]], k), [[0, 0, 1], [0, -1, 0]], up);
    return {
      face: washing ? (k > 0.5 ? 'sleep' : u < WASH.start + WASH.P ? worn('calm') : 'calm') : u < end + 2.5 ? 'curious' : mood() === 'tired' ? 'calm' : 'delighted', tap: washing,
      fk: { spine: [0.42 * bend, 0, 0], chest: [0.1 * bend, 0, 0], neck: [0.12 * bend - 0.06 * up, 0, 0], head: [(0.12 + 0.12 * k) * bend - 0.06 * up, S(t * 0.6) * 0.12 * up, S(t * 0.4) * 0.06 * up] },
      ik: { handL: hand(1), handR: hand(-1) }, hand: { handL: dir(1), handR: dir(-1) },
      grip: { handL: k > 0.3 && bend > 0.5 ? 'cup' : 'flat', handR: k > 0.3 && bend > 0.5 ? 'cup' : 'flat' },
      pole: { handL: [0.45, -0.5, -0.15], handR: [-0.45, -0.5, -0.15] },
    };
  },
  // the loo, standing (the camera keeps behind him): hands in front, head tipped back, looking about, whistling
  loo: (u, t) => ({
    face: worn('calm'),
    fk: { neck: [-0.08, 0, 0], head: [-0.2 + S(t * 0.6) * 0.04, S(t * 0.45) * 0.35, S(t * 0.3) * 0.05], hips: [0, S(t * 0.9) * 0.02, 0] },
    ik: { handL: [0.07, 0.97, 0.2], handR: [-0.07, 0.97, 0.2] },
    hand: { handL: [[-0.5, -0.6, 0.6], [-0.4, 0, -1]], handR: [[0.5, -0.6, 0.6], [0.4, 0, -1]] },
    pole: { handL: [0.4, -0.6, -0.3], handR: [-0.4, -0.6, -0.3] },
  }),
  // shower, behind the curtain (only his feet show under it): face up into the water, scrubbing his hair, swaying
  shower: (u, t) => {
    const k = ease((u - 0.8) / 0.8), sc = S(t * 7) * 0.02;
    const hand = s => B => lerp3([s * 0.25, 0.86, 0.03], add(B('head'), [s * (SHOWER.hx + Math.abs(sc)), SHOWER.hy + sc * s, SHOWER.hz]), k);
    const dir = s => mixH([[0, -1, 0], [-s, 0, 0]], [[0, 1, 0.15], [-s, -0.15, 0]], k);
    return {
      face: u < 1.2 ? 'alarm' : 'delighted',                 // the first of the water is cold
      fk: { spine: [-0.04 * k, 0, 0], neck: [-0.12 * k, 0, 0], head: [-0.22 * k, S(t * 0.8) * 0.15, S(t * 1.6) * 0.05], hips: [0, S(t * 1.8) * 0.06, 0] },
      ik: { handL: hand(1), handR: hand(-1) }, hand: { handL: dir(1), handR: dir(-1) },
      grip: { handL: 'cup', handR: 'cup' },
      pole: { handL: [0.6, 0.1, -0.2], handR: [-0.6, 0.1, -0.2] },
    };
  },
  // kitchen: leans on the counter while the kettle boils, pours a mug, puts the kettle back, then stands there sipping
  tea: (u, t) => {
    const P = teaProps(u), rest = s => [s * 0.25, 0.905, 0.43], restH = [[0, 0, 1], [0, -1, 0]];
    const toK = ease((u - TEA.boil) / 0.8), toM = ease((u - 7.0) / 0.4);
    const handR = u < 7 ? lerp3(rest(-1), P.grip, toK) : lerp3(P.grip, P.palm, toM);
    const hR = u < 7 ? mixH(restH, [[0, 0, 1], [0, -1, 0]], toK) : mixH([[0, 0, 1], [0, -1, 0]], [[0, 0.15, 1], [1, 0, 0]], toM);
    const lean = 1 - ease((u - 7.2) / 0.8);
    return {
      face: u < TEA.boil ? worn('curious') : u > 8 ? (P.sip > 0.5 ? 'sleep' : 'delighted') : 'calm', pour: P.pouring,
      fk: { spine: [0.08 * lean, 0, 0], neck: [0.1 * lean + 0.12 * P.sip, 0, 0], head: [0.15 * lean - 0.1 * P.sip, (u < TEA.boil ? 0.2 : S(t * 0.5) * 0.08) * lean, 0] },
      ik: { handL: lerp3(rest(1), [0.2, 0.95, 0.22], 1 - lean), handR },
      hand: { handL: mixH(restH, [[0, -1, 0.3], [-1, 0, 0]], 1 - lean), handR: hR },
      grip: { handL: lean > 0.5 ? 'flat' : 'relax', handR: u > TEA.boil + 0.6 ? 'hold' : 'flat' },
      pole: { handL: [0.45, -0.5, -0.2], handR: [-0.45, -0.5, -0.2] },
    };
  },
  // fridge (French doors): pulls both handles, the doors swing wide, he leans in for a juice and stands holding it
  fridge: (u, t) => {
    const a = fridgeDoor(u), hold = 1 - ease((u - 0.9) / 0.3);        // lets go before they swing on: they'd carry the handles into his chest
    const grab = ease((u - 1.9) / 0.7), out = ease((u - 2.9) / 0.7), reach = grab * (1 - out);   // reaches in once the doors are wide
    const H = s => fridgeHandle(s, Math.min(a, 0.55));
    const P = fridgeProps(u);
    const handR = lerp3(lerp3(lerp3([-0.22, 0.86, 0.02], H(-1), ease(u / 0.35)), [-0.22, 0.86, 0.02], 1 - hold), P.palm, grab);
    const handL = lerp3(lerp3([0.22, 0.86, 0.02], H(1), ease(u / 0.35)), [0.22, 0.86, 0.02], 1 - hold);
    const grabH = [[0, 0.2, 1], [1, 0, 0]], handleH = s => [[0, 1, 0], [-s, 0, 0]], restH = s => [[0, -1, 0], [-s, 0, 0]];
    return {
      face: u < 2.9 ? 'curious' : 'delighted',
      fk: { spine: [0.28 * reach, 0, 0], neck: [0.1 * reach, 0, 0], head: [0.15 * reach + 0.1 * out, S(t * 0.6) * 0.1 * out, 0] },
      ik: { handL, handR },
      hand: { handL: mixH(mixH(restH(1), handleH(1), ease(u / 0.35)), restH(1), 1 - hold), handR: mixH(mixH(mixH(restH(-1), handleH(-1), ease(u / 0.35)), restH(-1), 1 - hold), grabH, grab) },
      grip: { handL: hold > 0.5 && u > 0.2 ? 'hold' : 'relax', handR: (hold > 0.5 && u > 0.2) || u > 2.5 ? 'hold' : 'relax' },
      pole: { handL: [0.45, -0.5, -0.3], handR: [-0.45, -0.5, -0.3] },
    };
  },
  // basin, morning and night: takes his toothbrush off the glass shelf, brushes (left hand on the rim, watching himself
  // in the mirror), bends to spit with the tap running, puts it back and checks his smile
  brush: (u, t) => {
    const { pick, scrub, spit, back } = BRUSH, carry = ease((u - pick) / 0.8), down = ease((u - spit) / 0.6) * (1 - ease((u - back) / 0.5));
    const home = ease((u - back - 0.4) / 0.8), held = u > pick && u < back + 0.9;
    const bend = 0.12 * carry * (1 - home) + 0.3 * down, pitch = 0.08 + bend * 0.6;
    const atMouth = B => add(mouth(B, pitch), [S(t * 14) * 0.018 + S(t * 0.7) * 0.025, S(t * 14 + 1) * 0.006, 0]);
    const tip = B => lerp3(lerp3(lerp3(BRUSH.shelf, atMouth(B), carry), BRUSH.rinse, down), BRUSH.shelf, home);
    const F = lerp3(lerp3(lerp3(BRUSH.upF, BRUSH.mouthF, carry), BRUSH.rinseF, down), BRUSH.upF, home);
    const reachK = ease(u / pick) * (1 - ease((u - back - 1.0) / 0.6));
    const H = heldAt([0, 0, 0], F, BRUSH.N, TOOLS.brush.reach);
    const handR = B => lerp3([-0.24, 0.875, 0.36], add(tip(B), H.at), reachK);
    return {
      face: down > 0.5 ? 'sleep' : u > back + 1.4 ? 'delighted' : u > pick ? 'calm' : worn('curious'), tap: down > 0.6, brush: held,
      fk: { spine: [0.1 * carry * (1 - home) + 0.38 * down, 0, 0], chest: [0.04 * carry + 0.1 * down, 0, 0], neck: [0.04 + 0.12 * down, 0, 0], head: [0.04 + 0.1 * down - 0.06 * home, S(t * 0.5) * 0.06 * (1 - down), 0] },
      ik: { handL: [0.24, 0.875, 0.36], handR },
      hand: { handL: [[0, 0, 1], [0, -1, 0]], handR: mixH([[0, -1, 0], [1, 0, 0]], H.hand, reachK) },
      grip: { handL: 'flat', handR: held ? 'hold' : 'relax' },
      pole: { handL: [0.45, -0.5, -0.15], handR: [-0.55, -0.4, -0.1] },
    };
  },
  // hob (the ring on his left): a pan of something, left hand on its handle giving it the odd shake, stirring with a
  // wooden spatula and peering in
  cook: (u, t) => {
    const P = cookProps(u, t), k = ease(u / 0.8), H = heldAt(P.tip, COOK.F, COOK.N, TOOLS.spatula.reach);
    return {
      face: P.shake > 0.8 ? 'alarm' : P.shake > 0.2 ? 'delighted' : 'curious',     // it spits when he shakes it
      fk: { spine: [0.2 * k, 0, 0], chest: [0.05 * k, 0, 0], neck: [0.1 * k, 0, 0], head: [0.16 * k, 0.15 * k + S(t * 0.4) * 0.1, 0] },
      ik: { handL: lerp3([0.25, 0.905, 0.43], P.handle, k), handR: lerp3([-0.25, 0.905, 0.43], H.at, k) },
      hand: { handL: mixH([[0, 0, 1], [0, -1, 0]], COOK.handleH, k), handR: mixH([[0, 0, 1], [0, -1, 0]], H.hand, k) },
      grip: { handL: k > 0.6 ? 'hold' : 'flat', handR: k > 0.6 ? 'hold' : 'flat' },
      pole: { handL: [0.5, -0.4, -0.3], handR: [-0.5, -0.5, -0.2] },
    };
  },
  // kitchen table, on the chair: left hand by the bowl, spoons it up, leans in to meet it, chews looking about
  eat: (u, t) => {
    const { y, P } = EAT, c = u < 0.8 ? 0 : (u - 0.8) % P / P;
    const k = c < 0.2 ? 0 : c < 0.42 ? ease((c - 0.2) / 0.22) : c < 0.55 ? 1 : c < 0.75 ? 1 - ease((c - 0.55) / 0.2) : 0;
    const chew = c > 0.55 ? S((c - 0.55) * 40) * 0.04 : 0, pitch = 0.16 + 0.1 * k;
    const bowl = [EAT.bowl[0] + Math.cos(c * 30) * 0.03 * (c < 0.2), EAT.bowl[1] + 0.02 - y, EAT.bowl[2] + Math.sin(c * 30) * 0.02 * (c < 0.2)];
    const tip = B => lerp3(bowl, add(mouth(B, pitch), [0, -0.005, 0.01]), k);
    const hand = mixH(EAT.bowlH, EAT.mouthH, k), H = heldAt([0, 0, 0], hand[0], hand[1], TOOLS.spoon.reach);
    const settle = ease(u / 0.6);
    return {
      y, face: k > 0.8 ? 'delighted' : worn('calm'), spoon: c,
      fk: { ...SIT_FK, spine: [0.12 + 0.06 * k, 0, 0], chest: [0.02, 0, 0], neck: [0.02 + 0.04 * k + chew, 0, 0], head: [0.02 + chew, (1 - k) * S(t * 0.35) * 0.2, 0] },
      ik: { ...sitLegs(0.34, 0.142), handL: EAT.left, handR: B => lerp3(onKnee('R', -0.005)(B), add(tip(B), H.at), settle) },
      hand: { handL: [[0.2, 0, 1], [0, -1, 0]], handR: mixH(KNEE_HAND, H.hand, settle) },
      grip: { handL: 'flat', handR: settle > 0.5 ? 'hold' : 'relax' },
      pole: { handL: [0.5, -0.3, -0.3], handR: [-0.62, -0.25, 0.18] },
    };
  },
  // phone (side table by the bean bag, top PHONE.table): picks it up off the table and talks with it at his right ear,
  // the left hand talking too; answering, it rings on the table first (sp.ring) and he looks round at it
  phone: (u, t, sp) => {
    const p0 = sp?.ring ? PHONE.ring : 0.2, grab = ease((u - p0) / 0.5), lift = ease((u - p0 - 0.6) / 0.7);
    const bend = grab * (1 - lift), talk = lift > 0.9, g = talk ? Math.max(0, S(t * 0.7)) ** 2 : 0;
    const ear = B => add(B('head'), PHONE.ear);
    return {
      face: u < p0 ? 'curious' : talk ? (now(t, 0.23, 0.55) ? 'delighted' : now(t, 0.31, 0.2) ? 'curious' : 'calm') : 'calm', phone: grab > 0.6, ringing: !!sp?.ring && u < p0 + 0.4,
      fk: { hips: [0, talk ? S(t * 0.21) * 0.22 : 0, 0], spine: [0.32 * bend, 0, 0], neck: [0.1 * bend, 0, 0], head: [0.2 * bend + (u < p0 ? 0.25 : 0), u < p0 ? -0.35 : talk ? 0.12 + S(t * 0.4) * 0.1 : 0, talk ? -0.12 : 0] },
      ik: { handR: B => lerp3(lerp3([-0.24, 0.88, 0.05], PHONE.on, grab), ear(B), lift), handL: lerp3([0.24, 0.88, 0.05], [0.2, 1.02 + 0.1 * g, 0.3], g) },
      hand: { handR: mixH(mixH([[0, -1, 0], [1, 0, 0]], [[0, -0.2, 1], [0, -1, 0]], grab), PHONE.earH, lift), handL: mixH([[0, -1, 0], [-1, 0, 0]], [[0.3, 0.2, 1], [0, 1, 0]], g) },
      grip: { handR: grab > 0.6 ? 'hold' : 'relax', handL: g > 0.5 ? 'flat' : 'relax' },
      pole: { handR: [-0.3, -0.7, -0.05], handL: [0.45, -0.5, -0.2] },
    };
  },
  // the monstera: lifts the watering can off its little stool (on his right), waters the pot in two places, tipping it
  // forward (fingers rock back) so the spout dips; spec.pour runs the water while the spout is down
  water: (u, t) => {
    const grab = ease(u / 0.6), up = ease((u - 0.8) / 0.7), c = u < 1.8 ? 0 : ((u - 1.8) % WATER.P) / WATER.P;
    const tip = u < 1.8 ? 0 : c < 0.15 ? ease(c / 0.15) : c < 0.6 ? 1 : c < 0.75 ? 1 - ease((c - 0.6) / 0.15) : 0;
    const side = Math.floor(Math.max(0, u - 1.8) / WATER.P) % 2 ? 0.07 : -0.07;
    const carry = lerp3(lerp3([-0.25, 0.88, 0.1], WATER.stool, grab), lerp3([-0.24, 0.9, 0.3], [-0.12 + side, WATER.y, WATER.z], ease((u - 1.2) / 0.6)), up);
    return {
      face: tip > 0.5 ? 'delighted' : 'calm', can: grab > 0.6, pour: tip > 0.6,
      fk: { spine: [0.42 * grab * (1 - up) + 0.14 * up, 0, -0.08 * grab * (1 - up)], neck: [0.1, 0, 0], head: [0.2 + 0.1 * up, -0.1 * grab * (1 - up) + side * 0.6, 0] },
      ik: { handR: carry, handL: lerp3([0.24, 0.88, 0.05], [0.15, 0.95, 0.25], up) },
      hand: { handR: mixH(mixH([[0, -1, 0], [1, 0, 0]], WATER.carryH, grab), WATER.pourH, tip), handL: mixH([[0, -1, 0], [-1, 0, 0]], [[0, -0.3, 1], [-1, 0, 0]], up) },
      grip: { handR: grab > 0.5 ? 'hold' : 'relax' },
      pole: { handR: [-0.55, -0.4, -0.25], handL: [0.45, -0.5, -0.2] },
    };
  },
  // the easel: brush strokes on the canvas (EASEL.canvas in front of him), palette on the left hand for the colour
  // stages, a dip into the paint now and then; review: steps back in himself, hand on his chin, palette down
  paint: (u, t, sp) => {
    const stage = sp?.stage || 'refine', pal = stage !== 'sketch', k = ease(u / 0.8);
    if (stage === 'review') return {
      y: -0.12,
      face: now(t, 0.2, 0.3) ? 'curious' : 'calm', palette: true,
      fk: { spine: [-0.06, 0, 0], neck: [-0.04, 0, 0], head: [-0.05, S(t * 0.3) * 0.12, 0.08 + S(t * 0.21) * 0.05], thighL: [1.3, 0, 0.08], thighR: [1.3, 0, -0.08] },
      ik: { ...sitLegs(0.09, 0.445, 0.09), handR: [-0.03, -0.1, 0.13], handL: lerp3([0.24, 0.88, 0.05], [0.26, 0.95, 0.12], k) },
      follow: { handR: 'head' },
      hand: { handR: [[0.1, 1, 0.3], [0, 0.4, -1]], handL: [[0.2, 0, 1], [0, 1, 0]] },
      grip: { handR: 'cup', handL: 'flat' },
      pole: { handR: [0.1, -0.6, 0.5], handL: [0.45, -0.5, -0.2] },
    };
    const { canvas: C } = EASEL, cyc = (t % EASEL.dipEvery) / EASEL.dipEvery, dip = pal ? (cyc > 0.82 ? Math.sin((cyc - 0.82) / 0.18 * Math.PI) : 0) : 0;
    const rate = stage === 'sketch' ? 1.6 : stage === 'render' ? 0.7 : 1, lift = Math.max(0, S(t * 2.2 * rate)) ** 6 * 0.035;
    const ty = C.y + S(t * 0.5 * rate + 1) * C.h * 0.24, tx = S(t * 0.83 * rate) * C.w * 0.34 + S(t * 2.9 * rate) * 0.03;
    const onC = [tx, ty, C.z + (ty - C.y) * C.tilt - lift];
    const tipAt = lerp3(onC, EASEL.dab, dip), F = lerp3(EASEL.F, EASEL.dabF, dip);
    const H = heldAt(tipAt, F, EASEL.N, TOOLS.paint.reach);
    return {
      y: -0.12,
      face: dip > 0.5 ? 'curious' : now(t, 0.17, 0.75) ? 'delighted' : 'calm', paint: k > 0.5, palette: pal,
      fk: { thighL: [1.3, 0, 0.08], thighR: [1.3, 0, -0.08], spine: [0.05 + 0.06 * dip, 0, 0], neck: [0.04, 0, 0], head: [0.06 + (ty - C.y) * -0.3 + 0.2 * dip, tx * -0.6 + 0.25 * dip, 0] },
      ik: { ...sitLegs(0.09, 0.445, 0.09), handR: lerp3([-0.24, 0.88, 0.05], H.at, k), handL: pal ? lerp3([0.24, 0.88, 0.05], EASEL.palette, k) : [0.22, 0.88, 0.04] },
      hand: { handR: mixH([[0, -1, 0], [1, 0, 0]], H.hand, k), handL: pal ? mixH([[0, -1, 0], [-1, 0, 0]], EASEL.paletteH, k) : [[0, -1, 0], [-1, 0, 0]] },
      grip: { handR: k > 0.5 ? 'hold' : 'relax', handL: pal ? 'flat' : 'relax' },
      pole: { handR: [-0.55, -0.45, 0.15], handL: [0.5, -0.5, -0.2] },
    };
  },
  // writing a letter at the desk: left hand holds the sheet down, the pen runs along the lines, a pause to think
  write: (u, t) => {
    const think = now(t, 0.19, 0.8), line = Math.floor(t / 4) % 6, along = (t % 4) / 4;
    const tip = think ? [-0.02, 0.86, 0.3] : [0.06 - along * 0.14 + S(t * 19) * 0.004, WRITE.y + Math.max(0, S(t * 7)) * 0.004, WRITE.z + 0.035 - line * 0.013];
    const H = heldAt(tip, think ? [0.1, 0.8, 0.3] : WRITE.F, WRITE.N, TOOLS.pen.reach);
    return {
      y: -0.34, face: think ? 'curious' : 'calm', pen: true,
      fk: { ...SIT_FK, spine: [0.16, 0, 0], chest: [0.05, 0, 0], neck: [0.1, 0, 0], head: [think ? -0.05 : 0.22, think ? 0.2 : 0, 0] },
      ik: { ...sitLegs(0.42), handL: [0.13, WRITE.y + 0.04, WRITE.z], handR: H.at },
      hand: { handL: [[-0.2, 0, 1], [0, -1, 0]], handR: H.hand },
      grip: { handL: 'flat', handR: 'hold' },
      pole: { handL: [0.4, -0.5, -0.2], handR: [-0.45, -0.5, -0.2] },
    };
  },
  // the door: someone's come; a wave, then hands relaxed, listening, nodding
  greet: (u, t) => {
    const w = ease(u / 0.5) * (1 - ease((u - 3.2) / 0.6));
    return {
      face: u < 4 ? 'delighted' : now(t, 0.3, 0.4) ? 'delighted' : 'curious',
      fk: { head: [-0.05 + (u > 4 ? Math.max(0, S(t * 1.4)) * 0.12 : 0), 0, 0] },
      ik: { handR: lerp3([-0.24, 0.88, 0.05], [-0.32 + S(t * 9) * 0.07 * w, 1.62, 0.18], w) },
      hand: { handR: mixH([[0, -1, 0], [1, 0, 0]], [[0, 1, 0.1], [0, 0, 1]], w) },
      grip: { handR: w > 0.5 ? 'flat' : 'relax' },
      pole: { handR: [-0.6, -0.4, -0.2] },
    };
  },
  // gallery bench, worn out: slumped, chin down, asleep sitting up
  nap: (u, t) => ({
    y: -0.43, face: u < 1.5 ? 'given_up' : 'sleep',
    fk: { ...SIT_FK, spine: [0.22 + S(t * 1.1) * 0.01, 0, 0], chest: [0.06, 0, 0], neck: [0.3, 0, 0], head: [0.32, 0.15, 0.2] },
    ik: { ...sitLegs(0.46, 0.123), handL: onKnee('L', 0.005), handR: onKnee('R', -0.005) },
    hand: { handL: KNEE_HAND, handR: KNEE_HAND },
    pole: { handL: [0.5, -0.2, -0.4], handR: [-0.5, -0.2, -0.4] },
  }),
  // little things, done where he stands (micro acts in a routine): yawn, stretch, sigh, fidget, sip, glance, stumble
  yawn: (u, t) => {
    const k = ease(u / 0.6) * (1 - ease((u - 3) / 0.6));
    return {
      face: k > 0.5 ? 'dazed' : 'calm',
      fk: { spine: [-0.06 * k, 0, 0], neck: [-0.15 * k, 0, 0], head: [-0.25 * k, 0, 0] },
      ik: { handR: B => lerp3([-0.24, 0.88, 0.05], add(B('head'), [0, 0.0, 0.2]), k) },
      hand: { handR: mixH([[0, -1, 0], [1, 0, 0]], [[0.4, 1, 0], [0, 0, -1]], k) },
      grip: { handR: 'cup' }, pole: { handR: [-0.5, -0.5, 0] },
    };
  },
  stretch: (u, t) => {
    const k = ease(u / 1.0) * (1 - ease((u - 4) / 0.8)), sw = S(t * 0.9) * 0.12 * k;
    return {
      face: k > 0.5 ? 'sleep' : 'calm',
      fk: { spine: [-0.08 * k, 0, sw], chest: [-0.05 * k, 0, sw * 0.5], head: [-0.15 * k, 0, 0] },
      ik: { handL: lerp3([0.24, 0.88, 0.05], [0.07, 1.98, 0.02], k), handR: lerp3([-0.24, 0.88, 0.05], [-0.07, 1.98, 0.02], k) },
      hand: { handL: mixH([[0, -1, 0], [-1, 0, 0]], [[0, 1, 0], [-1, 0, 0]], k), handR: mixH([[0, -1, 0], [1, 0, 0]], [[0, 1, 0], [1, 0, 0]], k) },
      grip: { handL: 'flat', handR: 'flat' }, pole: { handL: [0.5, 0.2, -0.2], handR: [-0.5, 0.2, -0.2] },
    };
  },
  sigh: (u, t) => {
    const k = ease((u % 6) / 1.2) * (1 - ease(((u % 6) - 2.4) / 1.5));
    return { face: 'given_up', fk: { spine: [0.08 + 0.08 * k, 0, 0], chest: [0.06 * k, 0, 0], neck: [0.12 * k, 0, 0], head: [0.1 + 0.15 * k, S(t * 0.3) * 0.1, 0], upperarmL: [0, 0, -0.04 * k], upperarmR: [0, 0, 0.04 * k] } };
  },
  fidget: (u, t) => {
    const r = S(t * 6) * 0.025, k = ease(u / 0.6);
    return {
      face: now(t, 0.4, 0.3) ? 'uneasy' : 'calm',
      fk: { hips: [0, S(t * 0.8) * 0.12, S(t * 0.5) * 0.04], head: [0.08, S(t * 1.3) * 0.25, 0] },
      ik: { handL: lerp3([0.24, 0.88, 0.05], [0.035, 1.02 + r, 0.24], k), handR: lerp3([-0.24, 0.88, 0.05], [-0.035, 1.02 - r, 0.24], k) },
      hand: { handL: [[-0.3, 0.2, 1], [-1, 0, 0]], handR: [[0.3, 0.2, 1], [1, 0, 0]] },
      grip: { handL: 'cup', handR: 'cup' }, pole: { handL: [0.4, -0.6, -0.2], handR: [-0.4, -0.6, -0.2] },
    };
  },
  sip: (u, t) => {
    const k = ease(u / 0.6), s = u > 1.2 ? Math.max(0, S((u - 1.2) * 1.1)) ** 4 : 0, pitch = 0.05 - 0.15 * s;
    return {
      face: s > 0.5 ? 'sleep' : 'calm', mug: true,
      fk: { neck: [-0.08 * s, 0, 0], head: [0.05 - 0.12 * s, S(t * 0.4) * 0.1 * (1 - s), 0] },
      ik: { handR: B => lerp3([-0.24, 0.88, 0.05], lerp3([-0.12, 1.12, 0.3], add(mouth(B, pitch), [-0.05, -0.03, 0.06]), s), k) },
      hand: { handR: mixH([[0, -1, 0], [1, 0, 0]], [[0, 0.15, 1], [1, 0, 0]], k) },
      grip: { handR: 'hold' }, pole: { handR: [-0.45, -0.6, -0.2] },
    };
  },
  glance: (u, t) => ({
    face: now(t, 0.5, 0.2) ? 'curious' : 'calm',
    fk: { hips: [0, S(t * 0.35) * 0.2, 0], neck: [0, S(t * 0.6) * 0.2, 0], head: [-0.05 + S(t * 0.8) * 0.06, S(t * 0.6 + 1) * 0.45, 0] },
  }),
  stumble: (u, t) => {
    const k = u < 0.25 ? ease(u / 0.25) : 1 - ease((u - 0.25) / 1.2);
    return {
      face: u < 1.6 ? 'alarm' : 'uneasy',
      fk: { spine: [0.35 * k, 0, 0.1 * k], chest: [0.1 * k, 0, 0], head: [-0.2 * k, 0, 0] },
      ik: { handL: lerp3([0.24, 0.88, 0.05], [0.45, 1.2, 0.35], k), handR: lerp3([-0.24, 0.88, 0.05], [-0.45, 1.15, 0.4], k) },
      hand: { handL: [[0.3, 0.2, 1], [0, -1, 0]], handR: [[-0.3, 0.2, 1], [0, -1, 0]] },
      grip: { handL: 'flat', handR: 'flat' }, pole: { handL: [0.6, -0.3, -0.2], handR: [-0.6, -0.3, -0.2] },
    };
  },
};
function mixH(a, b, k) { return [lerp3(a[0], b[0], k), lerp3(a[1], b[1], k)]; }
// phone: lies on the table PHONE.on (spot frame); at his ear the palm faces his cheek, fingers up and back, the
// phone between them (props.js holds it HELD off the palm)
export const PHONE = { ring: 1.6, table: 0.72, on: [0, 0.73, 0.37], ear: [-0.19, 0.03, 0.04], earH: [[0.05, 0.85, -0.45], [1, 0, 0.1]] };
// watering can: on a stool at WATER.stool (its handle grip), carried at the side, poured over the pot ahead
export const WATER = { P: 4.5, stool: [-0.32, 0.64, 0.24], y: 0.98, z: 0.42, carryH: [[0, -1, 0], [1, 0, 0]], pourH: [[0, -0.75, -0.65], [1, 0, 0]] };
// easel: canvas centre EASEL.canvas (w x h, its top leaning back `tilt` m per m), palette on the left palm, brush in the right
export const EASEL = {
  canvas: { y: 1.32, z: 0.64, w: 0.6, h: 0.74, tilt: 0.1 }, dipEvery: 9, dab: [0.14, 1.08, 0.42], dabF: [0.4, -0.5, 0.8],
  F: [-0.1, 0.25, 1], N: [0.35, -0.92, -0.15], palette: [0.27, 1.0, 0.3], paletteH: [[-0.2, 0, 1], [0, 1, 0]],
};
// desk writing: the sheet lies in front of him on the desk (chair frame), top surface WRITE.y
export const WRITE = { y: 0.724, z: 0.26, F: [0.15, -0.55, 0.8], N: [0.55, -0.8, 0] };   // sheet on the desk's near edge, short of the keyboard

// ---- things he holds (toothbrush, spatula, spoon): a stick lying along his fingers, its axis HELD off the palm. `reach`
// is how far its working end (tip) is past the palm centre; annex.js builds each to the same numbers
export const HELD = 0.012;
export const TOOLS = { brush: { reach: 0.12, back: 0.07 }, spatula: { reach: 0.22, back: 0.08 }, spoon: { reach: 0.13, back: 0.05 }, paint: { reach: 0.2, back: 0.1 }, pen: { reach: 0.1, back: 0.04 } };
const nrm = v => { const l = Math.hypot(...v); return v.map(x => x / l); };
// fingers F, palm N (N is squared up to F, as applyAct does) -> the palm contact, relative to the tip, and the hand spec
export function heldAt(tip, F, N, reach) {
  F = nrm(F); const d = F[0] * N[0] + F[1] * N[1] + F[2] * N[2]; N = nrm(N.map((n, i) => n - d * F[i]));
  return { at: tip.map((v, i) => v - F[i] * reach - N[i] * HELD), hand: [F, N] };
}
// his lips: from the head bone with his head upright, turned by how far he's bowed (pitch, the head's whole tilt)
export const MOUTH = [0, 0.06, 0.17];
const mouth = (B, pitch) => { const [x, y, z] = MOUTH, c = Math.cos(pitch), s = Math.sin(pitch); return add(B('head'), [x, y * c - z * s, y * s + z * c]); };
// toothbrush: stands in the mug on the glass shelf over the basin (wash frame), bristles up
export const BRUSH = { pick: 1.0, spit: 13, back: 15, shelf: [-0.155, 1.34, 0.66], rinse: [-0.1, 0.98, 0.42], upF: [0, 1, 0.05], mouthF: [0.5, 0.15, -1], rinseF: [0.2, -0.6, 0.8], N: [0, 1, 0] };
// the pan sits on the ring on his left (tea frame), its handle turned ry toward him (out to his left he can't reach it)
export const COOK = { pan: [0.13, 0.932, 0.63], r: 0.11, handle: 0.17, ry: Math.PI / 4, F: [0.3, -0.85, 0.45], N: [1, 0.3, 0], handleH: [[0.45, -0.7, 0.45], [0, -1, 0]] };
export function cookProps(u, t) {
  const shake = Math.max(0, S(t * 0.9)) ** 12, dy = Math.max(0, S(t * 18)) * 0.018 * shake;
  const w = t * 3.2, [px, py, pz] = COOK.pan;
  const h = COOK.r + 0.11;                                            // grip: two thirds along the handle
  return { shake, dy, tip: [px + Math.cos(w) * 0.05, py + 0.015 + dy, pz + Math.sin(w) * 0.04], handle: [px + Math.cos(COOK.ry) * h, py + 0.03 + dy, pz - Math.sin(COOK.ry) * h], w };
}
// kitchen chair (seat top 0.47) at the table (top 0.85, edge 0.28 ahead): his bowl just ahead and to his left
export const EAT = { y: -0.38, P: 4.2, bowl: [0.04, 0.88, 0.46], left: [0.2, 0.885, 0.36], bowlH: [[0.25, -0.8, 0.55], [1, 0, 0]], mouthH: [[0.85, 0.28, -0.28], [0.0, 0.72, -0.68]] };

// guitar held on the body: lower bout centre, neck toward his left and up 25 deg, face out (+z). Body: lower bout r 0.23,
// 0.074 deep each side; neck 0.07 wide x 0.04 deep from 0.37 to 1.07 along it
export const GUITAR_AT = { pos: [-0.08, 1.02, 0.27], rotZ: -1.13 };
export function guitarAt(x, along, out) {                  // a point on the guitar (body-local: neck = +y, front = +z) in man-local
  const c = Math.cos(GUITAR_AT.rotZ), s = Math.sin(GUITAR_AT.rotZ), [px, py, pz] = GUITAR_AT.pos;
  return [px + x * c - along * s, py + x * s + along * c, pz + out];
}
// fretting fingers: across the neck, pointing up (wrapping over it from behind)
const GUP = [-Math.cos(GUITAR_AT.rotZ), -Math.sin(GUITAR_AT.rotZ), 0];       // neck runs (-sin, cos); this is it turned +90 deg
// hands on the winds: [fingers, palm] per hand. Sax: both hands wrap round the body from his side, fingers onto the
// front keys. Flute: left palm toward him under the tube, right hand behind it with the fingers over the top
const SAX_HAND = { handL: [[-0.85, -0.35, -0.2], [-0.25, 0, -1]], handR: [[0.35, -0.2, 0.9], [1, 0, 0]] };
const FLUTE_HAND = { handL: [[0.1, 0.7, 0.7], [0, 0.4, 0.9]], handR: [[0.1, 0.55, 0.83], [0, -0.85, 0.5]] };
// a wind player: breathing between phrases, fingers pressing on each note, a slow lean with the line
function windAct(u, t, sp, HANDS, HAND, pole) {
  const tt = sp?.tt ?? t * (sp?.tempo || 1.0), pos = sp?.song ? songPos(sp.song, tt) : -1;
  const m = pos >= 0 && track(sp.song, pos, 'R');
  const press = m ? (m.ago < 0.1 ? 1 - m.ago / 0.1 : 0) * (0.5 + 0.5 * m.v) : Math.max(0, S(tt * 6)) ** 6;
  const breath = m ? (m.gap > 0.6 && m.k > 0 ? S(Math.PI * m.k) : 0) : Math.max(0, S(tt * 0.9)) ** 4;   // a breath in the gap before a phrase
  const lean = S(tt * 0.45) * 0.02, step = m ? (m.n1 + (m.n2 - m.n1) * m.k - 70) / 400 : 0;     // high notes: hands creep up the keys a hair
  const at = (p, k) => [p[0], p[1] - press * 0.006 * k + step * 0.3, p[2]];
  return {
    face: breath > 0.5 ? 'calm' : now(t, 0.27, 0.75) ? 'delighted' : 'calm',
    fk: { spine: [0.02 + lean, 0, 0], chest: [-0.02 - breath * 0.04, 0, 0], neck: [0.02, 0, 0], head: [0.03, 0, 0] },
    ik: { handL: at(HANDS.handL, 1), handR: at(HANDS.handR, -1) },
    hand: HAND, grip: { handL: 'cup', handR: 'cup' }, pole,
  };
}

// the open book (reading.js): waist high (elbows at 90 deg put his hands at ~1.17), top edge tipped away 0.75 rad so
// the pages face up at his eyes, halves opened 0.38 rad toward him.
// side +1 = his left half (front cover), -1 = right half. x/y on the half, out = along the half's outward normal
export const BOOK = { pos: [0, 1.17, 0.31], tilt: 0.75, open: 0.38 };
function bookV(side, v) {                                   // half-local vector -> man-local
  const th = BOOK.open * side, [x, y, z] = v;
  const x1 = x * Math.cos(th) + z * Math.sin(th), z1 = -x * Math.sin(th) + z * Math.cos(th);
  const c = Math.cos(BOOK.tilt), s = Math.sin(BOOK.tilt);
  return [x1, y * c - z1 * s, y * s + z1 * c];
}
function bookAt(side, x, y, out) { return add(BOOK.pos, bookV(side, [side * x, y, out])); }
const BOOK_H = side => [bookV(side, [-side * 0.75, 0.66, 0]), bookV(side, [0, 0, -1])];   // fingers in toward the spine, palm on the back cover
const BOOK_P = side => [bookV(side, [0, 1, 0]), bookV(side, [0, 0, 1])];     // palm onto the page from his side

// ---- annex props, in the spot's frame (man-local: he faces +z, his left is +x). annex.js places the meshes from the
// same numbers, so hands and things meet
export const WASH = { start: 0.5, n: 3, P: 2.4, face: 0.33, y: 0.1 };   // palms on his face: head bone + (y, face) with his head bowed over the basin       // splashes; palms this far in front of the head bone
export const SHOWER = { hx: 0.2, hy: 0.17, hz: -0.03 };   // palms on the sides of his head (r ~0.17 round its centre, ~0.17 over the head bone)                          // hands on the hair: out to the side, up from the head bone
// counter front edge z 0.35, top 0.9; kettle base on the hob (top 0.92), handle top G above it; mug (r 0.045, 0.1 tall)
export const TEA = { boil: 3, K: [-0.12, 0.92, 0.5], G: 0.21, M: [0.12, 0.9, 0.42], spout: [0.14, 0.12] };
export function teaProps(u) {
  const { K, G, M, spout } = TEA;
  const lift = ease((u - 3.8) / 0.6) * (1 - ease((u - 6.4) / 0.6)), tilt = 0.8 * ease((u - 4.5) / 0.5) * (1 - ease((u - 5.9) / 0.5));
  const over = [M[0] - 0.03, 1.21, M[2]];                            // tilted 0.8 rad, the spout tip is right over the mug
  const grip = lerp3([K[0], K[1] + G, K[2]], over, lift);
  const base = [grip[0] - G * Math.sin(tilt), grip[1] - G * Math.cos(tilt), grip[2]];
  const tip = [base[0] + spout[0] * Math.cos(tilt) + spout[1] * Math.sin(tilt), base[1] - spout[0] * Math.sin(tilt) + spout[1] * Math.cos(tilt), base[2]];
  const take = ease((u - 7.4) / 0.6), sip = u > 8.6 ? Math.max(0, S((u - 8.6) * 1.3)) ** 4 : 0;
  const onTable = [M[0], M[1] + 0.05, M[2]];
  const mug = lerp3(onTable, lerp3([0, 1.17, 0.3], [0, 1.36, 0.22], sip), take);
  return { grip, tilt, base, tip, mug, palm: add(mug, [-0.05, 0, 0]), sip, pouring: tilt > 0.5, full: u > 5.4 };
}
// fridge: front face 0.42 ahead, 0.7 wide, French doors hinged at x +-0.35 (leaf centre plane z 0.395)
export const FRIDGE = { front: 0.46, w: 0.7, h: 1.6, depth: 0.62, bottle: [-0.1, 1.02, 0.62] };
// he pulls the doors a little way (hands on the handles), lets go, and they swing on wide once his hands are clear
export const fridgeDoor = u => 0.55 * ease((u - 0.35) / 0.5) + 1.1 * ease((u - 1.25) / 0.7);
export function fridgeHandle(s, a) {                               // s +1 his left door, -1 his right; a = open angle
  const d = [-s * Math.cos(a), -Math.sin(a)], n = [-s * d[1], s * d[0]];
  const z0 = FRIDGE.front - 0.025;                                  // the doors' hinge line
  return [s * 0.35 + 0.3 * d[0] + 0.058 * n[0], 1.0, z0 + 0.3 * d[1] + 0.058 * n[1]];
}
export function fridgeProps(u) {
  const out = ease((u - 2.9) / 0.7), c = lerp3(FRIDGE.bottle, [-0.08, 1.15 + S(u * 1.1) * 0.01 * out, 0.3], out);
  return { a: fridgeDoor(u), bottle: c, palm: add(c, [-0.04, 0, 0]), held: u > 2.6 };
}
// shared with beats.js (the short beats layered over a long act)
export const actKit = { S, ease, lerp3, add, mixH, mouth, onKnee, KNEE_HAND };
// every clip tagged category "act" is an act of its own (src/clips/*.json): adding the file is adding the act
for (const [name, c] of Object.entries(CLIPS)) if (c.tags.category === 'act' && !ACTS[name]) ACTS[name] = clipAct(name);
