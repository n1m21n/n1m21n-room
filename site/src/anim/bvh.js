// BVH motion capture -> a clip for this puppet (see ../clips/README.md for the clip format).
//
// Pure maths (three.js only, no DOM, no loader), so it runs in node (tools/bvh2clip.mjs) and in the page alike.
//
// How the retarget works:
//  1. Parse the BVH: joint tree with rest OFFSETs, per-frame channels. BVH rest = every joint unrotated, so a joint's
//     world rotation at a frame is just the product of the channel rotations down the tree.
//  2. Work out which way the file faces from the skeleton itself (left leg - right leg, hips -> head), so Y-up / Z-up,
//     facing +z / -z or +x all land in our body frame (+z forward, +y up, +x his left). No flags to get wrong.
//  3. Map joints to our bones by name (CMU, Mixamo, Biped, Unreal-ish aliases; or a --map override).
//  4. The mocap rest pose is rarely ours (T-pose vs arms hanging). For each bone, c = the swing that turns the
//     mocap bone's rest direction (towards its child joint) into ours. The file's local rotation R becomes c_parent * R * c^-1: the same
//     world motion expressed against our rest pose (a file's arm hanging is our arm hanging, whatever the file's rest pose). End bones (hand, foot, head) reuse their parent's c.
//  5. Store each bone's motion relative to its parent (so the parent's own turn never leaks into it), in the body frame, the form the puppet
//     applies (rig.json holds our rest skeleton). Hip translation is scaled by leg length and heading of the first frame
//     is removed, so every clip starts facing +z at the origin.
import * as THREE from 'three';

const Q = THREE.Quaternion, V = THREE.Vector3;
const D2R = Math.PI / 180;

export function parseBVH(text) {
  const tok = text.replace(/\r/g, '').split(/\s+/).filter(Boolean);
  let i = 0; const joints = []; const stack = [];
  const next = () => tok[i++];
  if (next() !== 'HIERARCHY') throw new Error('not a BVH (no HIERARCHY)');
  let cur = null;
  while (i < tok.length) {
    const t = next();
    if (t === 'ROOT' || t === 'JOINT') { const j = { name: next(), parent: cur, offset: [0, 0, 0], channels: [], end: false }; j.index = joints.length; joints.push(j); stack.push(cur); cur = j.index; }
    else if (t === 'End') { next(); const j = { name: joints[cur].name + '_end', parent: cur, offset: [0, 0, 0], channels: [], end: true, index: joints.length }; joints.push(j); stack.push(cur); cur = j.index; }
    else if (t === 'OFFSET') joints[cur].offset = [+next(), +next(), +next()];
    else if (t === 'CHANNELS') { const n = +next(); joints[cur].channels = Array.from({ length: n }, next); }
    else if (t === '}') cur = stack.pop();
    else if (t === 'MOTION') break;
  }
  if (next() !== 'Frames:') throw new Error('BVH: missing Frames:');
  const frames = +next(); if (next() !== 'Frame' || next() !== 'Time:') throw new Error('BVH: missing Frame Time:');
  const dt = +next(), nch = joints.reduce((s, j) => s + j.channels.length, 0);
  const data = new Float64Array(frames * nch);
  for (let k = 0; k < data.length; k++) { const v = +next(); if (!Number.isFinite(v)) throw new Error('BVH: motion data ends early'); data[k] = v; }
  return { joints, frames, dt, nch, data };
}

// ---- name resolution
const norm = s => s.toLowerCase().replace(/^.*[:|]/, '').replace(/^(mixamorig|bip\d*|b_|bn_)/, '').replace(/[^a-z0-9]/g, '');
const SIDE = { L: ['left', 'l'], R: ['right', 'r'] };
const ALIAS = {                                           // our bone -> candidate joint names (normalised), best first
  hips: ['hips', 'pelvis', 'root', 'hip'],
  spine: ['lowerback', 'spine', 'spine0', 'spine1'],
  chest: ['spine2', 'spine1', 'chest', 'upperchest', 'spine3', 'spine'],
  neck: ['neck', 'neck1'],
  head: ['head'],
  shoulder: ['shoulder', 'clavicle', 'collar'],
  upperarm: ['arm', 'upperarm', 'uparm', 'shoulderjoint'],
  forearm: ['forearm', 'lowerarm', 'loarm', 'elbow'],
  hand: ['hand', 'wrist'],
  thigh: ['upleg', 'upperleg', 'thigh', 'hip'],
  shin: ['leg', 'lowerleg', 'calf', 'shin', 'knee'],
  foot: ['foot', 'ankle'],
};
const SIDED = ['shoulder', 'upperarm', 'forearm', 'hand', 'thigh', 'shin', 'foot'];
export const CHILD = { hips: 'spine', spine: 'chest', chest: 'neck', neck: 'head', shoulderL: 'upperarmL', shoulderR: 'upperarmR', upperarmL: 'forearmL', upperarmR: 'forearmR', forearmL: 'handL', forearmR: 'handR', thighL: 'shinL', thighR: 'shinR', shinL: 'footL', shinR: 'footR' };
const INHERIT = { head: 'neck', handL: 'forearmL', handR: 'forearmR', footL: 'shinL', footR: 'shinR' };   // end bones: no child joint to aim at

export function mapJoints(joints, override = {}) {
  const byName = new Map(); for (const j of joints) if (!j.end) byName.set(norm(j.name), j.index);
  const map = {};
  const find = (cands, pre) => { for (const c of cands) for (const p of pre) { const k = byName.get(p + c); if (k !== undefined) return k; } return undefined; };
  for (const [bone, cands] of Object.entries(ALIAS)) {
    if (SIDED.includes(bone)) for (const s of 'LR') { const pre = SIDE[s]; const k = find(cands, pre); if (k !== undefined) map[bone + s] = k; }
    else { const k = find(cands, ['']); if (k !== undefined) map[bone] = k; }
  }
  // "Spine"/"Spine1" style: if spine and chest resolved to one joint, the chest has nothing of its own
  if (map.chest === map.spine) delete map.chest;
  // a collar bone can be named like the upper arm's parent; never let two of our bones share a joint
  const seen = new Map(); for (const [b, k] of Object.entries(map)) { if (seen.has(k)) delete map[b]; else seen.set(k, b); }
  for (const [b, name] of Object.entries(override)) { const k = joints.findIndex(j => j.name === name); if (k < 0) throw new Error(`--map: no joint "${name}"`); map[b] = k; }
  return map;
}

// ---- kinematics
function rotFromChannels(chs, vals) {                       // the first channel listed is the outermost rotation
  const q = new Q(), a = new Q();
  for (let k = 0; k < chs.length; k++) {
    const c = chs[k]; if (!/rotation$/i.test(c)) continue;
    const ax = c[0].toLowerCase(); a.setFromAxisAngle(new V(ax === 'x' ? 1 : 0, ax === 'y' ? 1 : 0, ax === 'z' ? 1 : 0), vals[k] * D2R);
    q.multiply(a);
  }
  return q;
}
function restPositions(joints) {
  const p = joints.map(() => new V());
  for (const j of joints) { const o = new V(...j.offset); p[j.index] = j.parent == null ? o : p[j.parent].clone().add(o); }
  return p;
}
function bodyBasis(joints, map, rest) {                     // BVH axes -> our body frame, read off the skeleton
  const need = ['thighL', 'thighR', 'hips'];
  for (const n of need) if (map[n] === undefined) throw new Error(`retarget: no joint found for ${n} (use --map)`);
  const left = rest[map.thighL].clone().sub(rest[map.thighR]);
  const top = map.head ?? map.neck ?? map.chest ?? map.spine; if (top === undefined) throw new Error('retarget: no spine / neck / head joint');
  const up = rest[top].clone().sub(rest[map.hips]);
  left.addScaledVector(up.clone().normalize(), -left.dot(up.clone().normalize())).normalize();      // level, whatever the hips' tilt
  up.addScaledVector(left, -up.dot(left)).normalize();
  const fwd = new V().crossVectors(left, up).normalize();   // x cross y = z
  const m = new THREE.Matrix4().makeBasis(left, up, fwd).transpose();    // rows = body axes in file coordinates
  return new Q().setFromRotationMatrix(m);
}

// retarget(bvh, rig, { name, fps, map, tags, source, loop }) -> clip
export function retarget(bvh, rig, opt = {}) {
  const { joints, frames, dt, nch, data } = bvh, bones = rig.bones;
  const map = mapJoints(joints, opt.map);
  const rest = restPositions(joints), qM = basisQ();
  function basisQ() { return bodyBasis(joints, map, rest); }
  const qMi = qM.clone().invert();
  const mapped = Object.keys(map);
  const ourPos = n => new V(...bones[n].pos);
  // swing c per mapped bone
  const c = {};
  for (const b of mapped) {
    const ch = CHILD[b]; let cb = ch; while (cb && map[cb] === undefined) cb = CHILD[cb];   // skip unmapped links (no chest -> spine aims at the neck)
    if (!cb) continue;
    const dB = rest[map[cb]].clone().sub(rest[map[b]]).applyQuaternion(qM).normalize();
    const dO = ourPos(cb).sub(ourPos(b)).normalize();
    c[b] = new Q().setFromUnitVectors(dB, dO);
  }
  for (const [end, par] of Object.entries(INHERIT)) if (map[end] !== undefined) c[end] = c[par]?.clone() ?? new Q();
  for (const b of mapped) c[b] ??= new Q();
  // step through the file
  const srcFps = 1 / dt, step = Math.max(1, Math.round(srcFps / (opt.fps || 30))), fps = srcFps / step;
  const n = Math.floor((frames - 1) / step) + 1;
  const offs = []; let o = 0; for (const j of joints) { offs.push(o); o += j.channels.length; }
  const scale = (() => {                                          // metres per file unit: leg length against ours
    const legB = rest[map.thighL].clone().applyQuaternion(qM).y - rest[map.footL].clone().applyQuaternion(qM).y;
    return (ourPos('thighL').y - ourPos('footL').y) / legB;
  })();
  const names = mapped.filter(b => c[b]);
  const anc = {}; for (const b of names) { let p = bones[b].parent; while (p && map[p] === undefined) p = bones[p].parent; anc[b] = p || null; }   // nearest mapped bone above, in OUR tree
  const W = joints.map(() => new Q()), P = joints.map(() => new V());
  const local = {}; for (const b of names) local[b] = [];
  const hipsP = [], footY = [];
  const hips0 = new V();
  let yaw0 = 0, unyaw = new Q();
  for (let f = 0; f < n; f++) {
    const row = data.subarray(f * step * nch, f * step * nch + nch);
    for (const j of joints) {
      const v = row.subarray(offs[j.index], offs[j.index] + j.channels.length);
      const r = j.channels.length ? rotFromChannels(j.channels, v) : new Q();
      const off = new V(...j.offset);
      j.channels.forEach((ch, k) => { const m = /^([xyz])position$/i.exec(ch); if (m) off[m[1].toLowerCase()] = v[k]; });      // position channels are absolute
      if (j.parent == null) { W[j.index].copy(r); P[j.index].copy(off); }
      else { W[j.index].copy(W[j.parent]).multiply(r); P[j.index].copy(P[j.parent]).add(off.applyQuaternion(W[j.parent])); }
    }
    hipsP.push(P[map.hips].clone().applyQuaternion(qM));
    footY.push(Math.min(...['footL', 'footR'].map(k => P[map[k]].clone().applyQuaternion(qM).y)));
    if (f === 0) {                                                // the heading of the first frame comes off the whole clip
      const fw = new V(0, 0, 1).applyQuaternion(qM.clone().multiply(W[map.hips]).multiply(qMi)); yaw0 = Math.atan2(fw.x, fw.z);
      unyaw = new Q().setFromAxisAngle(new V(0, 1, 0), -yaw0); hips0.copy(hipsP[0]);
    }
    // each bone's motion RELATIVE TO ITS PARENT in the file (parent's own turn excluded), carried into our rest frame by c
    for (const b of names) {
      const Rrel = anc[b] ? W[map[anc[b]]].clone().invert().multiply(W[map[b]]) : W[map[b]].clone();
      // our bone's world turn is  R_world * c^-1  (c^-1 swings OUR rest direction onto the file's, so a file's hanging arm lands on our hanging arm,
      // not 80 degrees away from it); relative to the parent that is  c_parent * Rrel * c^-1
      let lq = (anc[b] ? c[anc[b]].clone() : new Q()).multiply(qM.clone().multiply(Rrel).multiply(qMi)).multiply(c[b].clone().invert());
      if (b === 'hips') lq.premultiply(unyaw);
      const prev = local[b][f - 1]; if (prev && prev.dot(lq) < 0) lq.set(-lq.x, -lq.y, -lq.z, -lq.w);
      local[b].push(lq);
    }
  }
  // hip height: against the standing height this skeleton would have with its ankle at the floor. The floor is where the
  // ankles spend their lowest 3% of the clip (a take can start mid-stride or in a T-pose); opt.ground 'first' uses frame 0
  // instead; override with opt.restHipsY, file units). opt.floor: the file's y=0 IS the floor (what
  // tools/video2bvh.py writes), so the hip height is taken as it comes, against our standing hips
  // standing height of the hips above the ankle: the pelvis drop to the thigh joint plus the two leg bones' LENGTHS (a T-pose rest
  // has the legs splayed, so the vertical gap between the rest joints under-reads it by ~8%, and everything would float)
  const rp = k => rest[map[k]].clone().applyQuaternion(qM);
  const standH = rp('hips').y - rp('thighL').y + rp('thighL').distanceTo(rp('shinL')) + rp('shinL').distanceTo(rp('footL'));
  const g0 = opt.ground === 'first' ? footY[0] : [...footY].sort((x, y) => x - y)[Math.floor(footY.length * 0.03)], restHips = (opt.restHipsY ?? (opt.floor ? ourPos('hips').y / scale : g0 + standH));
  const root = [];
  for (const h of hipsP) { const d = h.clone().sub(hips0).applyQuaternion(unyaw).multiplyScalar(scale); root.push(+d.x.toFixed(4), +((h.y - restHips) * scale).toFixed(4), +d.z.toFixed(4)); }
  const outBones = {};
  for (const b of names) if (b === 'hips' || local[b].some(q => Math.abs(q.w) < 0.99999)) outBones[b] = local[b].flatMap(q => [+q.x.toFixed(4), +q.y.toFixed(4), +q.z.toFixed(4), +q.w.toFixed(4)]);
  return {
    v: 1, name: opt.name || 'clip', fps: +fps.toFixed(3), frames: n, loop: !!opt.loop,
    tags: opt.tags || {}, source: opt.source || {}, root, bones: outBones,
    meta: { mapped: Object.fromEntries(Object.entries(map).map(([b, k]) => [b, joints[k].name])), scale: +scale.toFixed(5), yaw0: +yaw0.toFixed(4) },
  };
}
