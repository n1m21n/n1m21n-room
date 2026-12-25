// Locomotion: planted-foot gait for the puppet (walk, run, start, stop, turn on the spot, idle weight shift).
//
// What a studio locomotion layer does, scaled to this rig:
//  - the gait clock runs on DISTANCE walked (steps per second grows with speed), so the cadence always matches the
//    ground speed and the feet cannot skate;
//  - a foot in stance is LOCKED in the world; a foot in swing flies from where it lifted to where the body will be
//    when it lands (predicted from the velocity), so the stride length is always the speed's own;
//  - each foot rolls: heel strike (toe up, pivot at the heel), flat, then heel lift (pivot at the toe), and in swing it
//    peels off the floor toe first and clears it on an arc;
//  - the legs are solved by analytic two-bone IK (acts.js ik2) onto those foot targets, and the PELVIS HEIGHT is
//    solved from the legs' reach (so it dips at double support and rises over the planted foot, the knees stay soft);
//  - pelvis yaw / roll, the chest counter-twist, lateral sway over the stance foot, banking into a turn and the head's
//    stabilisation all come from the feet's actual positions, not from a parallel sine;
//  - stopped, a foot steps in when the body has turned or drifted away from it (turn on the spot), and the weight
//    shifts slowly from one leg to the other (contrapposto) instead of a statue's dead stand.
// All deltas are applied in the body's own frame (+z forward, +y up, +x his left), whatever the bones' own axes are.
import * as THREE from 'three';
import { ik2 } from './acts.js';

const Q = THREE.Quaternion, V3 = THREE.Vector3;
const HEEL = [-0.07, -0.111], TIP = [0.19, -0.105];        // (z, y) of the heel and of the toe tip, from the ankle
const HIP_W = 0.1;                                          // ankle half-width of a neutral stance
const D_WALK = 0.6, D_RUN = 0.38;                          // stance share of the cycle
const G = 9.81, STRIDE_K = 2.3, STRIDE_P = 0.3, RISER = 0.04;
const STAND_AHEAD = 0.1;   // m: standing, a foot further than this in front of the hips steps back (squaring up at a counter)            // Alexander 1976: stride / leg = 2.3 (v^2 / g leg)^0.3
const sstep = x => x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x);
const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
const lerpAng = (a, b, t) => a + wrap(b - a) * t;

// where the ankle is when the foot (flat ankle A0, facing yaw) is rolled by phi (toe up +) about a pivot (heel or tip)
function rolled(A0, yaw, phi, out) {
  const P = phi >= 0 ? HEEL : TIP, c = Math.cos(phi), s = Math.sin(phi);
  const dz = P[0] - (P[0] * c - P[1] * s), dy = P[1] - (P[1] * c + P[0] * s);
  return out.set(A0.x + Math.sin(yaw) * dz, A0.y + dy, A0.z + Math.cos(yaw) * dz);
}
// foot roll through a stance (x: 0 heel strike .. 1 toe-off): heel pivot, flat, then heel lift about the toe
function stancePhi(x, run) {
  const hs = 0.28 * (1 - sstep(x / 0.16));
  const lift = (0.5 + 0.2 * run) * sstep((x - 0.6) / 0.4);
  return hs - lift;
}

// opts.place(root, x, y, z, heading): put the body there in the world. The default is for a body that hangs from the scene;
// a body inside a moving group (the open world's hero) passes its own. c.floor is the ground under him (0 in the room).
export function makeLoco(man, opts = {}) {
  const B = man.bones, root = man.root;
  const place = opts.place || ((r, x, y, z, heading) => { r.position.set(x, y, z); r.rotation.set(0, heading, 0); });
  // opts.ground(x, z, y): the floor under a point near height y (steps, kerbs, slopes), or null. With it each foot lands
  // on its own floor, whole on one tread, and stays there while the body moves over it; without it the feet go with c.floor
  const ground = opts.ground || null;
  const Rr = {}, Rrinv = {};                                 // each bone's rest orientation in the body frame
  let L = { thigh: 0.41, shin: 0.405 }, hipY = 0.93, ankleY = 0.115, hipX = 0.088, footRest = new Q();
  function calibrate() {
    const keep = {}, kr = root.rotation.clone(), kp = root.position.clone();
    for (const [n, b] of Object.entries(B)) { keep[n] = b.quaternion.clone(); b.quaternion.copy(b.userData.rest); }
    root.rotation.set(0, 0, 0); root.position.set(0, 0, 0); root.updateMatrixWorld(true);
    const rq = root.getWorldQuaternion(new Q()).invert(), w = new Q();
    for (const [n, b] of Object.entries(B)) { Rr[n] = rq.clone().multiply(b.getWorldQuaternion(w)); Rrinv[n] = Rr[n].clone().invert(); }
    const o = root.getWorldPosition(new V3()), p = n => B[n].getWorldPosition(new V3()).sub(o).applyQuaternion(rq);   // measured from the body's own origin
    L = { thigh: p('thighL').distanceTo(p('shinL')), shin: p('shinL').distanceTo(p('footL')) };
    hipY = p('thighL').y; hipX = p('thighL').x; ankleY = p('footL').y; footRest = Rr.footL.clone();
    for (const [n, b] of Object.entries(B)) b.quaternion.copy(keep[n]);
    root.rotation.copy(kr); root.position.copy(kp); root.updateMatrixWorld(true);
  }
  calibrate();
  const reach = (L.thigh + L.shin) * 0.995;

  // a rotation in the body frame (euler xyz, radians; +x pitches him forward, +y turns him to his left, +z rolls him to
  // his right) laid on a bone's rest pose, then an optional bone-local euler on top (posture.js deltas)
  const qa = new Q(), qb = new Q(), eu = new THREE.Euler();
  function rot(name, x, y, z, local) {
    const b = B[name]; if (!b) return;
    qa.setFromEuler(eu.set(x, y, z));
    b.quaternion.copy(b.userData.rest);
    if (local) b.quaternion.multiply(qb.setFromEuler(eu.set(local[0], local[1], local[2])));
    b.quaternion.multiply(qb.copy(Rrinv[name]).multiply(qa).multiply(Rr[name]));
  }

  const mkFoot = side => ({ side, A0: new V3(), yaw: 0, st: 'stance', ank: new V3(), phi: 0, from: { ank: new V3(), yaw: 0, phi: 0 }, step: null, s: 0, fwd: 0 });
  const feet = [mkFoot(1), mkFoot(-1)];                       // left (+x), right (-x)
  const S = { phase: 0, moving: false, valid: false, boot: 0, lastSp: 0, yawPrev: 0, yawRate: 0, y: -0.01, roll: 0, shiftA: 0, shiftT: 3, shiftSide: 0, shiftNext: 4, sway: 0, floor: 0, sFoot: 0, drop: 0, vx: 0, vz: 0, px: 0, pz: 0 };
  const f = new V3(), l = new V3(), tmp = new V3(), land = new V3(), hipW = [new V3(), new V3()], pole = new V3(), tgt = new V3();
  const qy = new Q(), qx = new Q(), qf = new Q(), pq = new Q();
  const Y = new V3(0, 1, 0), X = new V3(1, 0, 0);

  // the foot's floor: heel, ball and toe each probed; where they differ (a riser under the foot) the foot slides back or
  // on, whichever is shorter, until it stands whole on one tread (people put the whole foot on a tread going up)
  const FOOT_AT = [-0.06, 0.1, 0.17], FIT_MAX = 0.16, FIT_DS = 0.02;
  const fy = (x, z, hx, hz, y) => { let m = -Infinity, lo = Infinity; for (const a of FOOT_AT) { const g = ground(x + hx * a, z + hz * a, y); if (g == null) return null; m = Math.max(m, g); lo = Math.min(lo, g); } return [m, lo]; };
  function fitFoot(p, yaw, near) {
    const hx = Math.sin(yaw), hz = Math.cos(yaw), y0 = near;
    for (let d = 0; d <= FIT_MAX; d += FIT_DS) for (const sg of d ? [-1, 1] : [1]) {
      const x = p.x + hx * d * sg, z = p.z + hz * d * sg, r = fy(x, z, hx, hz, y0);
      if (!r) return;
      if (r[0] - r[1] <= RISER) { p.x = x; p.z = z; p.y = r[0] + ankleY; return; }
    }
    const r = fy(p.x, p.z, hx, hz, y0); if (r) p.y = r[0] + ankleY;   // no flat spot near: on the highest of the three
  }

  function reset(c) {                                         // feet where a neutral stance puts them (after a sit, a teleport)
    f.set(Math.sin(c.heading), 0, Math.cos(c.heading)); l.set(Math.cos(c.heading), 0, -Math.sin(c.heading));
    for (const ft of feet) {
      ft.A0.set(c.x + l.x * ft.side * HIP_W, (c.floor || 0) + ankleY, c.z + l.z * ft.side * HIP_W); ft.ank.copy(ft.A0);
      ft.yaw = c.heading; ft.phi = 0; ft.st = 'stance'; ft.step = null; ft.s = 0;
    }
    Object.assign(S, { valid: true, moving: false, floor: c.floor || 0, px: c.x, pz: c.z, vx: 0, vz: 0, yawPrev: c.heading, yawRate: 0, boot: 0 });
  }

  // take over standing where the feet already are (a graph hand-over from a mocap gait): both feet planted at `at` = [{x, z}, {x, z}]
  function adopt(c, at) {
    reset(c);
    feet.forEach((ft, k) => { ft.A0.set(at[k].x, (c.floor || 0) + ankleY, at[k].z); ft.ank.copy(ft.A0); });
  }

  // c: { x, z, heading, speed, run (0..1), gait, dt, t, a (walk share 0..1), post: posture deltas | null }
  function update(c) {
    const dt = Math.min(c.dt, 1 / 15);
    if (!S.valid || Math.hypot(c.x - S.px, c.z - S.pz) > 0.8) reset(c);
    const sp = c.speed, run = c.run, floor = c.floor || 0;
    if (floor !== S.floor) {                                   // a step up or down under him: the whole gait moves with it
      const d = floor - S.floor; S.floor = floor;
      if (!ground) for (const ft of feet) { ft.A0.y += d; ft.ank.y += d; if (ft.from.ank) ft.from.ank.y += d; if (ft.step) { ft.step.from.y += d; ft.step.to.y += d; } }
    }
    f.set(Math.sin(c.heading), 0, Math.cos(c.heading)); l.set(Math.cos(c.heading), 0, -Math.sin(c.heading));
    S.vx = damp(S.vx, (c.x - S.px) / Math.max(dt, 1e-3), 14, dt); S.vz = damp(S.vz, (c.z - S.pz) / Math.max(dt, 1e-3), 14, dt);
    S.px = c.x; S.pz = c.z;
    S.yawRate = damp(S.yawRate, wrap(c.heading - S.yawPrev) / Math.max(dt, 1e-3), 10, dt); S.yawPrev = c.heading;

    // --- gait clock: distance-driven; starts with the rear foot, finishes the swing in the air on a stop
    const D = D_WALK + (D_RUN - D_WALK) * run;
    const wasMoving = S.moving;
    S.moving = sp > (wasMoving ? 0.1 : 0.22);
    // steps per second from his own legs (dynamic similarity, Alexander 1976): a stride is STRIDE_K leg lengths times the
    // Froude number v^2/(g leg) to the STRIDE_P, so a long-legged man takes longer, slower steps than a child at one speed
    const legH = hipY, fr = Math.max(sp, 0.18) ** 2 / (G * legH);
    const sps = Math.max(sp, 0.18) / (0.5 * STRIDE_K * legH * fr ** STRIDE_P);
    const u0 = ph => ((ph / (2 * Math.PI)) % 1 + 1) % 1;
    const uOf = (k, ph = S.phase) => (u0(ph) + (k ? 0.5 : 0)) % 1;
    if (S.moving && !wasMoving) {                              // a start: the rear foot lifts first
      const rear = feet[0].A0.clone().sub(feet[1].A0).dot(f) < 0 ? 0 : 1;
      S.phase = 2 * Math.PI * (rear === 0 ? D - 1e-3 : (D + 0.5 - 1e-3) % 1); S.boot = 0;   // just short of the lift, so it fires this frame
      for (const ft of feet) { ft.step = null; ft.s = 0; }
    }
    let rate = 0;
    if (S.moving) { rate = Math.PI * sps * (S.boot < 0.5 ? 1.6 : 1); S.boot += rate * dt / (2 * Math.PI); }
    else if (!(uOf(0) < D && uOf(1) < D)) rate = Math.PI * 1.25 * 1.4;        // not both down yet: land the swing foot
    const uPrev = [uOf(0), uOf(1)];
    S.phase += rate * dt; if (S.phase > 1e4) S.phase -= 1e4;
    const stepLen = Math.max(sp, 0.18) / sps, a = Math.min(D * stepLen, 0.42);  // half the stance sweep: touch-down is this far ahead of the hips

    // --- feet
    for (let k = 0; k < 2; k++) {
      const ft = feet[k], u = uOf(k);
      if (rate > 0 || ft.st === 'swing' && !ft.step) {
        if (ft.st === 'stance' && uPrev[k] < D && u >= D) {   // lift
          ft.st = 'swing'; ft.from.ank.copy(ft.ank); ft.from.yaw = ft.yaw; ft.from.phi = ft.phi; ft.step = null;
        } else if (ft.st === 'swing' && !ft.step && u < D && uPrev[k] >= D) {   // touch down where the landing was aimed
          ft.st = 'stance'; ft.A0.copy(ft.land || ft.A0); ft.yaw = ft.landYaw ?? ft.yaw; S.downs = (S.downs || 0) + 1;
        }
      }
      if (ft.st === 'swing' && !ft.step) {
        const s = Math.min(1, Math.max(0, (u - D) / (1 - D))), left = (1 - s) * (1 - D) / Math.max(rate / (2 * Math.PI), 0.4);
        ft.land ||= new V3();
        const lead = S.moving ? a * (0.6 + 0.4 * Math.min(1, sp / 1.2)) : 0;   // stopping: the last step closes beside the other, under the hips
        ft.land.set(c.x + S.vx * left + f.x * lead + l.x * ft.side * HIP_W, floor + ankleY, c.z + S.vz * left + f.z * lead + l.z * ft.side * HIP_W);
        ft.landYaw = c.heading + ft.side * 0.07;
        if (ground) fitFoot(ft.land, ft.landYaw, floor);
        const e = 1 - (1 - s) * (1 - s), phiL = 0.28;
        rolled(ft.land, ft.landYaw, phiL, land);                // the ankle as the heel strikes
        ft.ank.lerpVectors(ft.from.ank, land, e);
        const dy = land.y - ft.from.ank.y;                      // up a step the foot rises early, down one it drops late: clear of the nosing
        if (Math.abs(dy) > RISER) ft.ank.y = ft.from.ank.y + dy * (dy > 0 ? 1 - (1 - s) ** 3 : s ** 3);
        ft.ank.y += (0.05 + 0.1 * run + 0.03 * Math.min(1, sp)) * Math.sin(Math.PI * Math.pow(s, 0.8));
        ft.yaw = lerpAng(ft.from.yaw, ft.landYaw, e);
        ft.phi = ft.from.phi + (phiL - ft.from.phi) * (1 - (1 - s) ** 3);
        ft.s = s;
      } else if (ft.st === 'stance') {
        if (!ft.step) { const x = Math.min(1, u / D); ft.phi = S.moving || rate > 0 ? stancePhi(x, run) : damp(ft.phi, 0, 14, dt); ft.s = 0; }
        rolled(ft.A0, ft.yaw, ft.phi, ft.ank);
      }
    }
    // --- on the spot: a foot the body has turned or drifted away from steps in (turn in place)
    if (!S.moving && rate === 0) {
      const busy = feet.some(ft => ft.step);
      for (const ft of feet) {
        if (ft.step) {
          const s = ft.step; s.t += dt; const x = Math.min(1, s.t / s.dur), e = x * x * (3 - 2 * x);
          ft.ank.lerpVectors(s.from, s.to, e); ft.ank.y += 0.055 * Math.sin(Math.PI * x);
          ft.yaw = lerpAng(s.fromYaw, s.toYaw, e); ft.phi = -0.2 * Math.sin(Math.PI * x) * (1 - x);
          if (x >= 1) { S.downs = (S.downs || 0) + 1; ft.step = null; ft.st = 'stance'; ft.A0.copy(s.to); ft.yaw = s.toYaw; ft.phi = 0; }
        }
      }
      if (!busy) for (const ft of feet) {
        const want = tmp.set(c.x + l.x * ft.side * HIP_W, floor + ankleY, c.z + l.z * ft.side * HIP_W);
        if (ground) { const fx = want.x, fz = want.z; fitFoot(want, c.heading + ft.side * 0.07, floor); want.x = fx; want.z = fz; }   // standing: only its height (no sliding a standing foot)
        const err = Math.hypot(want.x - ft.A0.x, want.z - ft.A0.z), yawErr = Math.abs(wrap(c.heading + ft.side * 0.07 - ft.yaw));
        const ahead = (ft.A0.x - want.x) * f.x + (ft.A0.z - want.z) * f.z;   // a foot left a stride out in front when he stopped draws back under him
        const other = feet[1 - feet.indexOf(ft)];
        if ((err > 0.16 || ahead > STAND_AHEAD || yawErr > 0.4) && !other.step) {
          ft.step = { t: 0, dur: 0.22 + Math.min(err, 0.6) * 0.3, from: ft.ank.clone(), to: want.clone(), fromYaw: ft.yaw, toYaw: c.heading + ft.side * 0.07 };
          ft.st = 'swing'; break;
        }
      }
    }
    for (const ft of feet) {                                   // pushed along by a wall / a door: a foot the body has left far behind is dragged in
      if (ft.st !== 'stance' || ft.step) continue;
      const dx = ft.A0.x - c.x, dz = ft.A0.z - c.z, dd = Math.hypot(dx, dz);
      if (dd > 0.62) { const k = 0.62 / dd; ft.A0.x = c.x + dx * k; ft.A0.z = c.z + dz * k; rolled(ft.A0, ft.yaw, ft.phi, ft.ank); }
    }
    for (const ft of feet) ft.fwd = (ft.ank.x - c.x) * f.x + (ft.ank.z - c.z) * f.z;

    // --- the body from the feet
    const fwdL = feet[0].fwd, fwdR = feet[1].fwd, aRef = 0.5;
    const sFoot = THREE.MathUtils.clamp((fwdL - fwdR) / (2 * aRef), -1.2, 1.2) * Math.min(1, (S.moving ? 1 : 0.35));
    S.sFoot = damp(S.sFoot, sFoot, 30, dt);
    const amt = Math.min(sp / 1.7, 1), walkA = amt;
    const sw = k => feet[k].st === 'swing' ? Math.sin(Math.PI * (feet[k].step ? Math.min(1, feet[k].step.t / feet[k].step.dur) : feet[k].s)) : 0;
    const dropT = -(sw(0) - sw(1)) * 0.05 * walkA;              // the pelvis falls on the swing side (about +z: left hip x>0 drops when roll < 0)
    S.roll = damp(S.roll, dropT, 18, dt);
    const yawP = -S.sFoot * 0.1 * walkA * (1 + 0.5 * run);      // the pelvis turns so the forward leg's hip leads
    // lateral sway of the pelvis over the planted foot, and the idle weight shift
    const uL = uOf(0);
    let sway = S.moving ? 0.028 * Math.cos(2 * Math.PI * (uL - D / 2)) * Math.min(1, sp / 1.0) : 0;
    S.shiftT -= dt;
    if (!S.moving && rate === 0) {
      S.shiftNext -= dt;
      if (S.shiftNext <= 0) { S.shiftSide = [-1, 0, 1][Math.floor(Math.random() * 3)]; S.shiftNext = 4 + Math.random() * 7; }
    } else { S.shiftSide = 0; S.shiftNext = 2 + Math.random() * 3; }
    S.shiftA = damp(S.shiftA, S.shiftSide, 1.3, dt);            // -1: weight on his right leg, +1: on his left
    sway += S.shiftA * 0.032;
    S.sway = damp(S.sway, sway, 25, dt);
    const lean = c.lean || 0, post = c.post;
    const bank = THREE.MathUtils.clamp(-S.yawRate * sp * 0.012, -0.14, 0.14) * (c.bank ?? 1);   // into the curve
    const shiftRoll = S.shiftA * 0.045 * (1 - walkA);          // hip rises over the loaded leg
    const lfw = Math.min(1, walkA * 1.4);

    // pelvis and spine, all in the body frame
    const pit = 0.025 + run * 0.12 + lean;                      // forward lean
    rot('hips', pit * 0.5 + (post ? post.hips[0] : 0) * 0, yawP, S.roll + shiftRoll + bank * 0.4, post ? post.hips.map(v => v * (1 - lfw)) : null);
    rot('spine', pit * 0.6 + (c.breath || 0), -yawP * 0.95 + (0), -S.roll * 0.6 - shiftRoll * 0.7 + bank * 0.35, post ? post.spine.map(v => v * (1 - lfw * 0.5)) : null);
    rot('chest', pit * 0.3 - (c.breath || 0), -yawP * 1.05, -S.roll * 0.4 - shiftRoll * 0.3 + bank * 0.25, post ? post.chest.map(v => v * (1 - lfw * 0.5)) : null);
    rot('neck', -pit * 0.5 - run * 0.05, yawP * 0.3, -bank * 0.4, post ? post.neck.map(v => v * (1 - lfw * 0.5)) : null);
    const hy = Math.sin(c.t * 0.37) * 0.08 * (1 - lfw) + yawP * 0.7;
    rot('head', -pit * 0.3 - lean * 0.7 + Math.sin(c.t * 0.7) * 0.02 * (1 - lfw), hy, -bank * 0.5 - S.roll * 0.1, post ? post.head.map(v => v * (1 - lfw)) : null);

    // pelvis position: sway sideways, then the height the legs can reach
    const bx = c.x + l.x * S.sway, bz = c.z + l.z * S.sway;
    place(root, bx, floor, bz, c.heading);
    for (const k of ['thighL', 'thighR', 'shinL', 'shinR', 'footL', 'footR']) B[k].quaternion.copy(B[k].userData.rest);
    root.updateMatrixWorld(true);
    let ymax = -0.008;
    for (let k = 0; k < 2; k++) {
      B[k ? 'thighR' : 'thighL'].getWorldPosition(hipW[k]);
      const ft = feet[k], dh = Math.hypot(ft.ank.x - hipW[k].x, ft.ank.z - hipW[k].z);
      const v = Math.sqrt(Math.max(1e-4, reach * reach - dh * dh));
      ymax = Math.min(ymax, ft.ank.y + v - hipW[k].y);          // hips at y=0: how far the hip joint can rise before the leg is straight
    }
    const crouch = 0.012 + (post?.hips ? 0 : 0) + (S.moving ? 0.008 + run * 0.03 : 0);
    S.y = damp(S.y, Math.max(-0.2, ymax - crouch * (S.moving ? 0 : 1)), S.moving ? 40 : 12, dt);
    place(root, bx, floor + S.y, bz, c.heading);
    root.updateMatrixWorld(true);

    // legs: two-bone IK onto the feet, the foot rolled to its pitch
    for (let k = 0; k < 2; k++) {
      const ft = feet[k], side = ft.side, th = B[k ? 'thighR' : 'thighL'], sh = B[k ? 'shinR' : 'shinL'], fo = B[k ? 'footR' : 'footL'];
      th.getWorldPosition(hipW[k]);
      const kdir = tmp.set(Math.sin(ft.yaw) * 0.6 + f.x * 0.4, 0, Math.cos(ft.yaw) * 0.6 + f.z * 0.4).normalize();
      pole.copy(hipW[k]).addScaledVector(kdir, 1).addScaledVector(l, side * 0.06).addScaledVector(Y, 0.15);
      ik2(th, sh, fo, tgt.copy(ft.ank), pole);
      qy.setFromAxisAngle(Y, ft.yaw); qx.setFromAxisAngle(X, -ft.phi);
      qf.copy(qy).multiply(qx).multiply(footRest);
      fo.parent.getWorldQuaternion(pq).invert();
      fo.quaternion.copy(pq.multiply(qf));
      fo.updateMatrixWorld(true);
    }
    return { downs: S.downs || 0, sFoot: S.sFoot, moving: S.moving, amt, run, roll: S.roll, shift: S.shiftA };
  }
  // standing square: no foot further in front of the hips than a standing step brings back (a use waits for it)
  const squared = () => feet.every(ft => (ft.A0.x - S.px) * Math.sin(S.yawPrev) + (ft.A0.z - S.pz) * Math.cos(S.yawPrev) <= STAND_AHEAD);
  // one step's length at a speed on the flat, from his own legs (the same rule as the gait clock above)
  const stepLen = v => { const u = Math.max(v, 0.18); return 0.5 * STRIDE_K * hipY * (u * u / (G * hipY)) ** STRIDE_P; };
  return { update, reset, adopt, invalidate() { S.valid = false; }, state: S, feet, squared, stepLen };
}
