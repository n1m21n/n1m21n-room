// S2 · use points (research/open-world/19-building-programme.md §5). Furniture says how it is used; this file finds those
// declarations, says whether the player may use one now (and why not), words the prompt for keyboard, mouse and touch,
// and plays the pose while he uses it.
//
// The contract (shared by every Wave 1 session): an Object3D carries
//   userData.use = [{ kind, face, room?, staffOnly?, queue?, needs?, x?, y?, z?, h?, label? }]
//     kind       one of the 13 verbs in VERBS
//     face       yaw (radians) he faces while using it, in the object's frame (0 = the object's +z)
//     room       the room id it belongs to (S1's rooms), for occupancy and sound
//     staffOnly  only the facility's staff may use it (the clerk's side of a counter, a back office door)
//     queue      id of the queue this point is the front of (queue.js): the player joins the line instead of walking up
//     needs      a document id (or a list) he must carry: 'letter' to post, 'prescription' at the chemist (items.js DOCS)
//     x, y, z    where his feet go, in the object's frame (default its origin); h: the contact height (a counter top)
//   and the facility it belongs to is found on the nearest ancestor with userData.facility = { id, type }.
//
// Pieces:
//   VERBS                               the 12 verbs: prompt words, the acts.js pose it is drawn from, hand contacts
//   collectUse(root)                    every use point under root, in world space: [{ obj, kind, pos, yaw, ... }]
//   pickUse(points, pos, yaw, r)        the one he would use from here (nearest in reach, ones in front first)
//   checkUse(p, ctx)                    { ok } or { ok: false, why: 'staff' | 'closed' | 'full' | 'item', say }
//   promptFor(p, check, ctx)            [[key, text]] for ui.prompt (touch draws them as 48 px buttons)
//   makeUser({ R, hero, bones, man, S3 })  plays a use: start(p) (probes the thing, picks where he stands: active.at),
//                                       tick(dt), stop(); palms on the thing's real surfaces (CONTACT, palmTo)
//   mountUse()                          the mouse form of the prompt: its keys become clickable (CSS only)
import * as THREE from 'three';
import { DOCS } from './items.js';
import { sampleUse } from './clips.js';
import { palmTo, wristFor } from '../acts.js';
import { stateAt as stubState, hoursFor as stubHours } from './hours_stub.js';
import { stateAt as s4At, nextChange as s4Next, simMinOf } from '../world/hours.js';

// S4's hours (world/hours.js) in S2's terms: S2 counts minutes from day 0 (a Monday), S4 from 1966 on its own calendar.
// The year is the town's (setUseYear); a type S4 doesn't know falls back to the stand-in
let useYear = 1990;
export function setUseYear(y) { if (y) useYear = y; }
const toS4 = t => { const d = Math.floor(t / 1440); return simMinOf(useYear, ((d % 365) + 365) % 365, (t - d * 1440) / 60); };
const fac = f => typeof f === 'string' ? f : f.type ? { ...f, name: f.type } : f;
export function realState(f, t) { try { return s4At(fac(f), toS4(t)); } catch { return stubState(f, t); } }
function reopens(f, t) {   // 'opens 10:00' / 'opens tomorrow 10:00' / 'closed today', from S4's next change
  let m; try { m = s4Next(fac(f), toS4(t)); } catch { return null; }
  if (m == null) return 'closed today';
  const at = t + m, sameDay = Math.floor(at / 1440) === Math.floor(t / 1440);
  return sameDay ? `opens ${hhmm(at % 1440)}` : Math.floor(at / 1440) === Math.floor(t / 1440) + 1 ? `opens tomorrow ${hhmm(at % 1440)}` : 'closed today';
}

// what each verb says on the prompt, the pose it borrows from acts.js (the room's act table: the same shapes, played on
// the open world's rig), where the hands go in the point's frame (+z toward the thing, y up from the floor; null = free),
// and how long one use lasts (null: until he gets up or walks off)
export const VERBS = {
  sit:   { say: 'sit down', act: 'stool', secs: null, hands: null },
  lie:   { say: 'lie down', act: 'bed', secs: null, hands: null },
  read:  { say: 'read', act: 'read', secs: null, hands: { L: [0.11, 1.12, 0.3], R: [-0.11, 1.12, 0.3] } },
  buy:   { say: 'buy', act: 'water', secs: null, hands: { L: [0.16, 'h', 0.36], R: [-0.14, 'h', 0.42] } },
  pay:   { say: 'pay', act: 'water', secs: 2.2, hands: { L: [0.18, 'h', 0.34], R: [-0.08, 'h+0.04', 0.42] } },
  post:  { say: 'post a letter', act: 'pin', secs: 1.8, hands: { L: null, R: [0, 'h', 0.34] } },
  pray:  { say: 'pray', act: 'think', secs: 6, hands: { L: [0.025, 1.3, 0.24], R: [-0.025, 1.3, 0.24] } },
  wash:  { say: 'wash your hands', act: 'wash', secs: 4, hands: { L: [0.08, 'h', 0.34], R: [-0.08, 'h', 0.34] } },
  watch: { say: 'watch', act: 'tv', secs: null, hands: null },
  work:  { say: 'work here', act: 'desk', secs: null, hands: { L: [0.2, 'h', 0.34], R: [-0.2, 'h', 0.34] } },
  ring:  { say: 'ring the bell', act: 'door', secs: 1.2, hands: { L: null, R: [-0.05, 'h', 0.36] } },
  call:  { say: 'make a call', act: 'phone', secs: 8, hands: { L: null, R: [-0.1, 1.62, 0.06] } },
  open:  { say: 'open it', act: 'pin', secs: 1.6, hands: { L: null, R: [-0.1, 1.05, 0.44] } },   // plan 21 B1: a wardrobe, a fridge
};
export const VERB_IDS = Object.keys(VERBS);
const H0 = { buy: 0.95, pay: 0.95, post: 1.05, wash: 0.85, work: 0.9, ring: 1.0 };   // contact heights when a point gives none (m)

// ------------------------------------------------------------------------------------------------ finding points
const _v = new THREE.Vector3(), _q = new THREE.Quaternion(), _e = new THREE.Euler();
export function facilityOf(o) { for (let p = o; p; p = p.parent) if (p.userData?.facility) return p.userData.facility; return null; }
export function collectUse(root) {
  const out = [];
  root.updateWorldMatrix(true, true);
  root.traverse(o => {
    const list = o.userData?.use; if (!Array.isArray(list)) return;
    o.getWorldQuaternion(_q); const oy = _e.setFromQuaternion(_q, 'YXZ').y, fac = facilityOf(o);
    list.forEach((u, i) => {
      if (!VERBS[u.kind]) return;                                // an unknown verb is skipped, never guessed
      const pos = o.localToWorld(_v.set(u.x || 0, u.y || 0, u.z || 0)).clone();
      out.push({ ...u, obj: o, i, pos, yaw: oy + (u.face || 0), facility: u.facility || fac, h: u.h ?? H0[u.kind] ?? 1, who: null });
    });
  });
  return out;
}
// the one he would use: in reach, the nearest, a point in front of him counting as nearer than one behind
export function pickUse(points, pos, yaw, r = 1.3) {
  let best = null, bd = Infinity;
  const fx = Math.sin(yaw), fz = Math.cos(yaw);
  for (const p of points) {
    const dx = p.pos.x - pos.x, dz = p.pos.z - pos.z, d = Math.hypot(dx, dz); if (d > r || Math.abs(p.pos.y - pos.y) > 1.2) continue;
    const front = d > 0.01 ? (dx * fx + dz * fz) / d : 1, score = d * (1.4 - 0.4 * front);
    if (score < bd) { bd = score; best = p; }
  }
  return best;
}

// ------------------------------------------------------------------------------------------------ may he use it?
const hhmm = m => `${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
const needList = p => (p.needs ? (Array.isArray(p.needs) ? p.needs : [p.needs]) : []);
// ctx: { who, staff, simMin, have(id) -> n, queues: { id: queue }, stateAt?, hoursFor? }
// Refusals in the order a person meets them: the door is staff only, the place is shut, there is no room, he lacks a paper.
export function checkUse(p, ctx = {}) {
  const who = ctx.who ?? 'hero', stateAt = ctx.stateAt || realState, hoursFor = ctx.hoursFor || stubHours;
  if (p.staffOnly && !ctx.staff) return { ok: false, why: 'staff', short: 'staff only', say: p.refuse || 'Sorry, staff only back here.' };
  if (p.facility && ctx.simMin != null) {
    const st = stateAt(p.facility, ctx.simMin);
    if (!st.open) {
      const h = hoursFor(p.facility.type || p.facility), wd = Math.floor(ctx.simMin / 1440) % 7, m = ctx.simMin % 1440;
      const later = (!ctx.stateAt && reopens(p.facility, ctx.simMin)) || (h.days[wd] && m < h.open ? `opens ${hhmm(h.open)}` : h.days[(wd + 1) % 7] ? `opens tomorrow ${hhmm(h.open)}` : 'closed today');
      return { ok: false, why: 'closed', short: `closed · ${later}`, say: `We're closed. ${later[0].toUpperCase()}${later.slice(1)}.` };
    }
  }
  const q = p.queue && ctx.queues?.[p.queue];
  if (q) { if (q.placeOf(who) < 0 && q.full) return { ok: false, why: 'full', short: 'the line is full', say: 'The line is full. Come back a little later.' }; }
  else if (p.who && p.who !== who) return { ok: false, why: 'full', short: 'taken', say: VERBS[p.kind].act === 'stool' || p.kind === 'sit' ? 'Someone is sitting there.' : 'Someone is using it.' };
  const miss = needList(p).filter(id => !(ctx.have?.(id) > 0));
  if (miss.length) { const w = miss.map(id => DOCS[id]?.label || id).join(' and '); return { ok: false, why: 'item', short: `needs a ${w}`, say: `You need a ${w} for that.`, missing: miss }; }
  return { ok: true };
}

// the prompt: what E does here. A refusal still shows, with its reason, so a press (or a tap) always answers.
// In a line: his place, and leave. At the front of a line: the verb itself.
export function promptFor(p, check, ctx = {}) {
  if (!p) return [];
  const v = VERBS[p.kind], label = p.label || v.say;
  if (!check.ok) return [['E', `${label} · ${check.short}`]];
  const q = p.queue && ctx.queues?.[p.queue];
  if (q) {
    const at = q.placeOf(ctx.who ?? 'hero');
    if (at < 0) return [['E', `join the line${q.length ? ` (${q.length} ahead)` : ''}`]];
    if (at > 0) return [['Q', `leave the line · ${ordinal(at + 1)} in line`]];
    return [['E', label], ['Q', 'leave the line']];
  }
  return [['E', label]];
}
export const ordinal = n => n + (n % 100 >= 11 && n % 100 <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th');

// ------------------------------------------------------------------------------------------------ playing a use
// The legs stay where the caller put them (standing, or seated by main.js's own sit); this lays the arms on: each hand to
// its contact in the point's frame by the rig's 2-bone IK (R.grip), blended in over 0.35 s, plus a head and back from the
// verb's act. tick() returns 'done' when a timed use ends.
const sm = t => { t = Math.min(1, Math.max(0, t)); return t * t * (3 - 2 * t); };
// Hands on real things (plan 22 R2, after the owner saw fingers inside a counter): at start the point's thing is probed in
// the box world (solids3d.js) — its face straight ahead and its top just past the edge — and he stands where people
// stand at a counter (belly a hand off the face, back upright: shop-counter photos, 2026-12-07). Each hand then puts its
// PALM (not the wrist) on the surface, turned flat with the fingers forward and a little in, the arm by 2-bone IK with
// the elbow out and back; the back bends only as far as the reach needs.
//   top    palms flat on the top, `past` m beyond the edge            [lateral, past]
//   above  palms down `up` m over the top (a basin, a tap)             [lateral, past, up]
//   face   hand upright, fingers to the face, `back` m off it          [lateral, y (from the top, or the floor: at), back]
// The clip's offsets only lift a hand off a top or draw it back from a face, never into the thing.
export const CONTACT = {
  buy:  { mode: 'top', L: [0.17, 0.07], R: [-0.17, 0.09] },
  pay:  { mode: 'top', L: [0.19, 0.06], R: [-0.08, 0.1] },
  work: { mode: 'top', L: [0.2, 0.08], R: [-0.2, 0.08] },
  ring: { mode: 'top', L: null, R: [-0.07, 0.1] },
  wash: { mode: 'above', L: [0.07, 0.1, 0.1], R: [-0.07, 0.1, 0.1] },
  post: { mode: 'face', L: null, R: [-0.05, -0.08, 0.1] },
  open: { mode: 'face', L: null, R: [-0.14, 1.05, 0.07], at: true, grip: 'hold' },
};
const STAND = { top: 0.26, above: 0.26, face: 0.34 }, LIFT = 0.003;
const FLAT = { f: [0.04, 0.04], t: [0.12, 0.05] };
// the thing in front of point p: { face (m from p.pos along its yaw), top (y), y0 (his floor) } or null
export function probeThing(S3, p) {
  if (!S3) return null;
  const fx = Math.sin(p.yaw), fz = Math.cos(p.yaw), y0 = p.pos.y || 0;
  const ahead = hy => { const h = S3.ray({ x: p.pos.x - fx * 0.3, y: y0 + hy, z: p.pos.z - fz * 0.3 }, { x: fx, y: 0, z: fz }, 1.8);
    return h && h.n[0] * fx + h.n[2] * fz < -0.6 ? h.t - 0.3 : null; };
  let face = null; for (const hy of [0.75, 0.55, 1.0]) { const t = ahead(hy); if (t != null && (face == null || t < face)) face = t; }
  if (face == null) return null;
  const q = S3.down(p.pos.x + fx * (face + 0.08), p.pos.z + fz * (face + 0.08), y0 + 2.4, y0 + 0.3);
  const top = q && q.n[1] > 0.7 ? q.y : null;
  if (top != null && top - y0 < 1.4) { const e = ahead(top - y0 - 0.03); if (e != null) face = e; }   // the top's own edge (an overhang)
  return { face, top: top ?? y0 + (p.h || 1), y0 };
}
export function makeUser({ R, hero, bones = null, man = null, S3 = null }) {
  let cur = null;
  const tL = new THREE.Vector3(), tR = new THREE.Vector3(), cur3 = new THREE.Vector3();
  const toWorld = (p, xyz, out) => {
    const y = typeof xyz[1] === 'string' ? p.h + (xyz[1].includes('+') ? +xyz[1].split('+')[1] : 0) + (p.pos.y || 0) : xyz[1] + (p.pos.y || 0);
    const c = Math.cos(p.yaw), s = Math.sin(p.yaw);
    return out.set(p.pos.x + xyz[0] * c + xyz[2] * s, y, p.pos.z - xyz[0] * s + xyz[2] * c);
  };
  const UP = new THREE.Vector3(0, 1, 0), P = new THREE.Vector3(), F = new THREE.Vector3(), N = new THREE.Vector3(), sh = new THREE.Vector3(), pole = new THREE.Vector3();
  // his toe tips: the foot-skinned vertices lowest in the bind pose and furthest from the ankle (found once), skinned live
  let TOES = null;
  function findToes() {
    TOES = { L: [], R: [] }; if (!man?.root) return;
    const bv = new THREE.Vector3(), bw = new THREE.Vector3(), M = new THREE.Matrix4();
    man.root.traverse(m => { if (!m.isSkinnedMesh) return;
      const sk = m.skeleton, pos = m.geometry.attributes.position, si = m.geometry.attributes.skinIndex, sw = m.geometry.attributes.skinWeight;
      for (const sd of ['L', 'R']) {
        const bi = sk.bones.indexOf(bones['foot' + sd]); if (bi < 0) continue;
        M.copy(sk.boneInverses[bi]).invert(); const ank = new THREE.Vector3().setFromMatrixPosition(M);   // the ankle in bind space
        const cand = [];
        for (let j = 0; j < pos.count; j++) {
          let best = 0, bb = -1; for (let q = 0; q < 4; q++) { const w = sw.getComponent(j, q); if (w > best) { best = w; bb = si.getComponent(j, q); } }
          if (bb !== bi) continue; bv.fromBufferAttribute(pos, j).applyMatrix4(m.bindMatrix); cand.push([j, bv.y, bw.subVectors(bv, ank).setY(0).length()]);
        }
        if (!cand.length) continue; const y0 = Math.min(...cand.map(c => c[1]));
        cand.filter(c => c[1] < y0 + 0.05).sort((a, b) => b[2] - a[2]).slice(0, 3).forEach(c => TOES[sd].push([m, c[0]]));
      }
    });
  }
  const _tw = new THREE.Vector3();
  function toeAhead(sd, fx, fz, o) {
    if (!TOES) findToes(); let d = -Infinity;
    for (const [m, j] of TOES[sd]) { m.getVertexPosition(j, _tw).applyMatrix4(m.matrixWorld); d = Math.max(d, (_tw.x - o.x) * fx + (_tw.z - o.z) * fz); }
    return d;
  }
  const arm = sd => bones['upperarm' + sd].getWorldPosition(_v).distanceTo(bones['forearm' + sd].getWorldPosition(cur3)) + cur3.distanceTo(bones['hand' + sd].getWorldPosition(_v));
  // the contact hands: palm frames from the probe, the back bent to reach, each hand by palmTo
  function placeHands(c, S, w) {
    const C = CONTACT[c.p.kind], G = c.geo, yw = c.p.yaw, fw = new THREE.Vector3(Math.sin(yw), 0, Math.cos(yw)), lf = new THREE.Vector3(Math.cos(yw), 0, -Math.sin(yw));
    const o = c.p.pos, want = [];
    for (const sd of ['L', 'R']) {
      const q = C[sd]; if (!q) continue;
      const off = S?.[sd] || [0, 0, 0], lat = q[0] + off[0], inw = lf.clone().multiplyScalar(lat > 0 ? -1 : 1);
      let y, z;
      if (C.mode === 'face') { y = (C.at ? G.y0 : G.top) + q[1] + off[1]; z = G.face - q[2] + Math.min(0, off[2]); F.copy(fw); N.copy(inw); }
      else {
        y = G.top + (C.mode === 'above' ? q[2] : LIFT) + Math.max(0, off[1]); z = G.face + Math.max(0.04, q[1] + off[2]);
        F.copy(fw).addScaledVector(inw, 0.3).normalize(); N.set(0, -1, 0); if (C.mode === 'above') N.addScaledVector(inw, 0.35).normalize();
      }
      P.set(o.x + lf.x * lat + fw.x * z, y, o.z + lf.z * lat + fw.z * z);
      const wr = wristFor(P, F, N, c['t' + sd] || (c['t' + sd] = new THREE.Vector3()));
      // on the way in and out the hand arcs: up and over the edge onto a top, back and in to a face (no fingers through it)
      const arc = Math.sin(Math.PI * Math.min(1, w)) * (w < 1 ? 1 : 0);
      // and it comes from (and goes back to) his side of the edge, so a hand still turning never hangs over the top
      const away = Math.max(0, 1 - w);
      if (C.mode === 'face') P.addScaledVector(fw, -0.1 * arc - 0.15 * away); else { P.y += 0.17 * arc; P.addScaledVector(fw, -0.36 * away); }
      want.push({ sd, P: P.clone(), F: F.clone(), N: N.clone(), wr: wristFor(P, F, N), out: lf.clone().multiplyScalar(sd === 'L' ? 1 : -1) });
    }
    // bend the back only while a wrist is past 0.92 of the arm (continuous in the targets, so no pops)
    let bent = 0;
    for (let i = 0; i < 3 && bent < 0.45; i++) {
      hero.updateWorldMatrix(true, true);
      let far = 0;
      for (const h of want) { bones['hand' + h.sd].getWorldPosition(cur3); const t = cur3.lerp(h.wr, w); far = Math.max(far, bones['upperarm' + h.sd].getWorldPosition(sh).distanceTo(t) - arm(h.sd) * 0.92); }
      if (far <= 0.002) break;
      const da = Math.min(0.45 - bent, far / 0.42); R.more('spine', da * 0.65); R.more('chest', da * 0.35); bent += da;
    }
    hero.updateWorldMatrix(true, true);
    for (const h of want) {
      bones['upperarm' + h.sd].getWorldPosition(sh);
      pole.copy(sh).addScaledVector(h.out, C.mode === 'face' ? 0.3 : 0.4).addScaledVector(h.F.clone().setY(0).normalize(), -0.3).addScaledVector(UP, C.mode === 'face' ? -0.4 : -0.2);
      palmTo(man, h.sd, h.P, h.F, h.N, pole, C.grip || FLAT, w, sm(w / 0.55));   // the hand turns flat before it lands
    }
  }
  return {
    get active() { return cur; },
    start(p) {
      cur = { p, t: 0, out: 0 };
      // where he stands: probed off the thing's face for a contact verb, else the point itself
      const C = CONTACT[p.kind], G = C && man ? probeThing(S3, p) : null;
      // a thing as tall as his head (a wardrobe): his head and hair need 44 cm (they reach ~40 cm past his toes' line when
      // he glances aside), and a door needs room to swing
      if (G) { cur.geo = G; const st = G.top - G.y0 > 1.45 ? Math.max(STAND[C.mode], 0.44) : STAND[C.mode], d = Math.max(-0.5, Math.min(0.6, G.face - st)); cur.at = { x: p.pos.x + Math.sin(p.yaw) * d, z: p.pos.z + Math.cos(p.yaw) * d }; }
      else cur.at = { x: p.pos.x, z: p.pos.z };
      if (typeof dispatchEvent === 'function' && typeof CustomEvent === 'function') dispatchEvent(new CustomEvent('world:use', { detail: { verb: p.kind, x: p.pos?.x, y: p.pos?.y, z: p.pos?.z } }));   // S6 plays its foley
      return true;
    },
    stop() { if (cur) cur.out = cur.out || 0.001; },
    // dt seconds; call after the base pose (stand / walk / seated) is laid down. The verb's clip (clips.js USE_CLIPS) gives
    // the head and back over time and where each hand sits against its contact; k blends the whole use in and out.
    tick(dt) {
      if (!cur) return null;
      const c = cur, v = VERBS[c.p.kind]; c.t += dt;
      const S = sampleUse(c.p.kind, c.t);
      if (((S && S.end) || (!S && v.secs && c.t >= v.secs)) && !c.out) c.out = 0.001;
      if (c.out) c.out += dt;
      const k = sm(c.t / 0.35) * (1 - sm(c.out / 0.3));
      if (c.out >= 0.3) { cur = null; return 'done'; }
      if (!R) return null;
      // toes off the thing's face: a foot the stand pose sets too far forward comes back (2-bone IK), walking in and
      // standing alike, so nothing slides once he is there
      // at a counter or a door he stands up straight (the reference photos: back within ~10 degrees): a slouch the base
      // pose carries (a tired mood) is taken out by k, then the reach below bends him only as far as it needs
      // (it starts as he walks up, so he arrives straight: ku ramps per frame, not on the use's clock)
      c.ku = Math.min(1, (c.ku || 0) + 0.07); const ku = sm(c.ku) * (1 - sm(c.out / 0.3));
      if (c.geo) for (const [n, up] of [['spine', 0.04], ['chest', 0.02]]) {
        const b = bones?.[n]; if (!b?.userData?.rest) continue;
        _q.copy(b.userData.rest).invert().multiply(b.quaternion); const x = _e.setFromQuaternion(_q, 'XYZ').x;
        if (x > up) R.more(n, -(x - up) * ku);
      }
      // and he looks at what he is using: the idle look-around (head yaw) is taken out the same way
      if (c.geo && bones?.head?.userData?.rest) { const b = bones.head; _q.copy(b.userData.rest).invert().multiply(b.quaternion); const y = _e.setFromQuaternion(_q, 'YXZ').y; R.more('head', 0, -y * ku, 0); }
      if (c.geo && bones?.footL) {
        const yw = c.p.yaw, fx = Math.sin(yw), fz = Math.cos(yw), lim = c.geo.face - 0.02;   // toe tips 2 cm off the face
        for (const sd of ['L', 'R']) for (let i = 0; i < 2; i++) {
          hero.updateWorldMatrix(true, true);
          const d = toeAhead(sd, fx, fz, c.p.pos); if (d <= lim) break;
          const a = bones['foot' + sd].getWorldPosition(new THREE.Vector3()); a.x -= fx * (d - lim); a.z -= fz * (d - lim); R.footTo(sd, a);
        }
      }
      if (S) for (const [n, x, y, z] of S.pose) R.more(n, x * k, y * k, z * k);
      c.w = 0;
      if (!v.hands || !hero) return null;
      const w = k * (S ? S.hands : 1); c.w = w;
      hero.updateWorldMatrix(true, true);
      if (c.geo) { placeHands(c, S, w); return null; }
      // free hands (read, pray, call) or no thing found: from where the base pose left them toward the contact, by w
      const from = (sd, out) => { const hb = bones?.['hand' + sd]; return hb ? hb.getWorldPosition(out) : out.copy(c.p.pos).setY(c.p.pos.y + 0.9); };
      const co = Math.cos(c.p.yaw), si = Math.sin(c.p.yaw);
      const at = (xyz, off, out) => { toWorld(c.p, xyz, out); if (off) out.add(_v.set(off[0] * co + off[2] * si, off[1], -off[0] * si + off[2] * co)); return out; };
      let L = null, Rr = null;
      if (v.hands.L) { from('L', cur3); c.tL = at(v.hands.L, S?.L, c.tL || new THREE.Vector3()); L = tL.copy(cur3).lerp(c.tL, w); }
      if (v.hands.R) {
        c.tR = c.tR || new THREE.Vector3();
        // the phone goes to his ear: the head, a hand's width to his right
        if (c.p.kind === 'call' && bones?.head) { bones.head.getWorldPosition(c.tR); c.tR.add(_v.set(co * -0.11, 0.02, -si * -0.11)); }
        else at(v.hands.R, S?.R, c.tR);
        from('R', cur3); Rr = tR.copy(cur3).lerp(c.tR, w);
      }
      R.grip(L, Rr, 14);
      return null;
    },
    // how far each hand is from its contact now (m), and the hands' weight: for the gate. Call after the pose is drawn.
    gap() {
      const c = cur; if (!c || !bones) return null;
      hero?.updateWorldMatrix(true, true);
      let g = 0; for (const sd of ['L', 'R']) { const t = c['t' + sd], hb = bones['hand' + sd]; if (t && hb && VERBS[c.p.kind].hands?.[sd]) g = Math.max(g, hb.getWorldPosition(cur3).distanceTo(t)); }
      return { gap: g, w: c.w || 0, t: c.t };
    },
    // where the hands go for point p (world), for a pose sheet or a test: { L, R }
    contacts(p) { const v = VERBS[p.kind]; return v.hands ? { L: v.hands.L && toWorld(p, v.hands.L, new THREE.Vector3()), R: v.hands.R && toWorld(p, v.hands.R, new THREE.Vector3()) } : null; },
  };
}

// ------------------------------------------------------------------------------------------------ the mouse form
// ui.js draws the desktop prompt as <span>s with a key; mountUse makes each one clickable (the touch form is ui.js's own
// 48 px buttons). Also the evidence the gate reads: describeUse(points) -> one row per use point.
let mounted = false;
export function mountUse({ year } = {}) {
  setUseYear(year);
  if (mounted || typeof document === 'undefined') return; mounted = true;
  const st = document.createElement('style');
  // on a phone the prompt rises over the stick and the moves button (a refusal's words are longer than "go in")
  st.textContent = '.prompt.on [data-code]{pointer-events:auto;cursor:pointer}.prompt.on span[data-code]:hover kbd{background:var(--paper)}' +
    '@media (max-width:640px){body.touch .prompt{bottom:calc(var(--edge) + env(safe-area-inset-bottom) + 148px)}body.touch .prompt button{white-space:normal;text-align:center}}';
  document.head.append(st);
}
// pillar evidence: what tests/gate.mjs can measure from a building's declarations (pillars 4 and 17)
export function describeUse(points) {
  return points.map(p => ({
    kind: p.kind, verb: !!VERBS[p.kind], pose: VERBS[p.kind]?.act || null, contact: !!VERBS[p.kind]?.hands || p.kind === 'sit' || p.kind === 'lie' || p.kind === 'watch',
    queue: p.queue || null, staffOnly: !!p.staffOnly, needs: needList(p), room: p.room ?? null, facility: p.facility?.type || null,
    forms: ['key', 'mouse', 'touch'],
  }));
}
