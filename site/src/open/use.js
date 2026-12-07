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
//   makeUser({ R, hero, bones })               plays a use: start(p), tick(dt), stop(); the upper body by contact (R.grip)
//   mountUse()                          the mouse form of the prompt: its keys become clickable (CSS only)
import * as THREE from 'three';
import { DOCS } from './items.js';
import { sampleUse } from './clips.js';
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
export function makeUser({ R, hero, bones = null }) {
  let cur = null;
  const tL = new THREE.Vector3(), tR = new THREE.Vector3(), cur3 = new THREE.Vector3();
  const toWorld = (p, xyz, out) => {
    const y = typeof xyz[1] === 'string' ? p.h + (xyz[1].includes('+') ? +xyz[1].split('+')[1] : 0) + (p.pos.y || 0) : xyz[1] + (p.pos.y || 0);
    const c = Math.cos(p.yaw), s = Math.sin(p.yaw);
    return out.set(p.pos.x + xyz[0] * c + xyz[2] * s, y, p.pos.z - xyz[0] * s + xyz[2] * c);
  };
  return {
    get active() { return cur; },
    start(p) {
      cur = { p, t: 0, out: 0 };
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
      if (S) for (const [n, x, y, z] of S.pose) R.more(n, x * k, y * k, z * k);
      c.w = 0;
      if (!v.hands || !hero) return null;
      const w = k * (S ? S.hands : 1); c.w = w;
      // hands: from where the base pose left them toward the contact (plus the clip's offset), by w (no jump in or out)
      hero.updateWorldMatrix(true, true);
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
      R.grip(L, Rr, 14);   // a low counter or a basin: he may bend further than a climb's reach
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
