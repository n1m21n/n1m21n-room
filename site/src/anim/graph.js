// State graph for the puppet: idle / loco (walk <-> run blend space) / sit / interact, with authored cross-fades, root motion and
// foot lock, so a start, a stop, a speed change, a sit or a gesture never pops and never skates.
//
//   const g = makeGraph(man, { loco });            // loco = makeLoco(man): idle weight shift and turn on the spot
//   await g.load();                                // the four gait cycles (src/clips, cycle_*)
//   g.goal({ speed: 1.4, heading });               // every frame (speed m/s, heading rad)
//   g.go('sit', { spec: t => ({ clip: { name: 'sit_high_stool', t }, ...seatPatch(0.45) }) });  g.go('idle'); g.go('interact', { spec })
//   const s = g.update(dt, t);                     // writes bones + root; returns { x, z, heading, speed, state, from, w }
//
// Locomotion is a 1-D blend space over speed (the cycles share phase 0 = left plant, so they cross-fade by phase), played at the
// rate that makes the planted foot move at the ground speed. Between states: a per-edge cross-fade (EDGES), poses blended bone by
// bone, then foot lock (a foot that is planted in the blend stays where it landed, the legs solved by two-bone IK).
import * as THREE from 'three';
import { ensure, applyClip, sampleRoot } from './clips.js';
import { legFK } from './contact.js';
import { ik2, applyAct } from '../acts.js';
import rig from './rig.json';

const V3 = THREE.Vector3, Q = THREE.Quaternion;
export const CYCLES = ['cycle_walk_slow', 'cycle_walk', 'cycle_walk_brisk', 'cycle_run'];
// legal edges and their cross-fade seconds; anything else is routed through idle
export const EDGES = {
  'idle>loco': 0.25, 'loco>idle': 0.35, 'idle>sit': 0.8, 'sit>idle': 0.8, 'idle>interact': 0.4, 'interact>idle': 0.4, 'interact>loco': 0.3, 'loco>interact': 0.3,
};
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), sm = x => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
const BS_RATE = 4.5;
const ACC = 3.2, DEC = 4.5, TURN = 3.6;                        // m/s^2 up, m/s^2 down, rad/s

export function makeGraph(man, { loco = null, external = false } = {}) {
  const B = man.bones, root = man.root, names = Object.keys(B), cyc = [];
  const P = { x: 0, z: 0, heading: 0, speed: 0, u: 0 };
  let bs = 0;
  const want = { speed: 0, heading: 0 }, extra = { lean: 0, breath: 0, post: null };
  let state = 'idle', from = null, w = 1, dur = 0.25, spec = null, specFrom = null, tAct = 0, tFrom = 0;
  const snap = () => ({ q: names.map(() => new Q()), y: 0, contact: [1, 1] }), SA = snap(), SB = snap(), SC = snap();
  const tq2 = new Q(), eu = new THREE.Euler(), lockers = [0, 1].map(() => ({ pos: new V3(), wl: 0, held: false, state: 0 }));
  const LEG = 0.815, restAnkle = rig.bones.footL.pos[1], tmp = new V3(), tq = new Q(), pq = new Q(), pole = new V3(), hip = new V3(), cur = new V3();

  function prep(clip) {                                         // per-frame foot contact flags + cycle numbers
    const N = clip.frames, fk = [0, 1].map(k => Array.from({ length: N }, (_, f) => legFK(clip, rig, k ? 'R' : 'L', f, {})[k ? 'footR' : 'footL'].P));
    const spd = (k, f) => { const a = fk[k][(f + N - 1) % N], b = fk[k][(f + 1) % N]; return Math.hypot(b.x - a.x, b.z - a.z) * clip.fps / 2; };
    const flag = [0, 1].map(k => Float32Array.from({ length: N }, (_, f) => fk[k][f].y - restAnkle < 0.07 && spd(k, f) < 1.8 ? 1 : 0));
    const rel = Array.from({ length: N }, (_, f) => fk[0][f].z - (clip.root[f * 3 + 2] + 0.0));   // left ankle ahead of the hips (body +z)
    let uUnder = 0, best = 9; for (let f = 0; f < N; f++) if (flag[0][f] && Math.abs(rel[f]) < best && rel[f] <= (rel[(f + 1) % N] + 1e-9) === false) { best = Math.abs(rel[f]); uUnder = f / N; }
    const cy = clip.meta.cycle; return { uUnder, clip, flag, dist: Math.hypot(cy.travel[0], cy.travel[1]), period: cy.period, v: Math.hypot(cy.travel[0], cy.travel[1]) / cy.period };
  }
  async function load() { for (const n of CYCLES) cyc.push(prep(await ensure(n))); }

  function grab(S) { names.forEach((n, i) => S.q[i].copy(B[n].quaternion)); S.y = root.position.y; }
  // ---- node evaluation: write the bones, copy them into S
  function evalProc(S, dt, t) {
    if (!loco) { for (const b of Object.values(B)) b.quaternion.copy(b.userData.rest); root.position.y = 0; S.contact = [1, 1]; grab(S); return; }
    loco.update({ x: P.x, z: P.z, heading: P.heading, speed: 0, run: 0, dt, t, lean: extra.lean, breath: extra.breath ?? Math.sin(t * 1.6) * 0.02, post: extra.post });
    for (const [sd, sg] of [['L', 1], ['R', -1]]) {                // arms hang relaxed (loco.js writes the legs and trunk only)
      for (const [n, x, y, z] of [['upperarm', 0, 0, sg * 0.04 + (extra.post?.['upperarm' + sd]?.[2] || 0)], ['forearm', 0.15, 0, 0], ['hand', -0.1, 0, 0], ['shoulder', 0, 0, 0]]) {
        const b = B[n + sd]; if (b) b.quaternion.copy(b.userData.rest).multiply(tq2.setFromEuler(eu.set(x, y, z)));
      }
    }
    S.contact = loco.feet.map(f => f.st === 'stance' ? 1 : 0); grab(S);
  }
  function evalLoco(S) {
    const v = bs; let i = 0; while (i < cyc.length - 2 && v > cyc[i + 1].v) i++;
    const a = cyc[i], b = cyc[Math.min(i + 1, cyc.length - 1)], k = a === b ? 0 : clamp((v - a.v) / (b.v - a.v), 0, 1);
    for (const bn of Object.values(B)) bn.quaternion.copy(bn.userData.rest);
    root.position.y = 0;
    applyClip(man, a.clip, P.u * a.period, { weight: 1, root: false });
    if (k > 0) applyClip(man, b.clip, P.u * b.period, { weight: k, root: false });
    const ya = sampleRoot(a.clip, P.u * a.period).y, yb = sampleRoot(b.clip, P.u * b.period).y; root.position.y = ya + (yb - ya) * k;
    const fl = (c, kk) => c.flag[kk][Math.floor(P.u * c.clip.frames) % c.clip.frames];
    S.contact = [0, 1].map(kk => fl(a, kk) * (1 - k) + (k > 0 ? fl(b, kk) * k : 0)); grab(S);
  }
  function evalAct(S, sp, t) {
    const s = sp(); applyAct(man, s); S.own = !!(s.ik && (s.ik.footL || s.ik.footR)); S.contact = [1, 1]; grab(S);
  }
  const evalState = (name, S, dt, t, sp) => name === 'loco' ? evalLoco(S) : name === 'idle' ? evalProc(S, dt, t) : evalAct(S, sp, t);

  function setBones(Sa, Sb, k) { names.forEach((n, i) => { B[n].quaternion.copy(Sa.q[i]); if (k > 0) B[n].quaternion.slerp(Sb.q[i], k); }); root.position.y = Sa.y + (Sb.y - Sa.y) * k; }

  function footLock(S, dt, enabled) {                          // S.contact: blended planted-ness per foot
    root.updateMatrixWorld(true);
    const info = [0, 1].map(k => {
      const L = lockers[k], th = B[k ? 'thighR' : 'thighL'], fo = B[k ? 'footR' : 'footL'], c = S.contact[k];
      fo.getWorldPosition(cur); th.getWorldPosition(hip);
      if (!L.held && c > 0.6) { L.held = true; L.pos.copy(cur); L.pos.y = cur.y < restAnkle + 0.04 ? restAnkle : cur.y; }
      else if (L.held && c < 0.35) L.held = false;
      const dh = Math.hypot(L.pos.x - hip.x, L.pos.z - hip.z);
      if (L.held && dh > 0.6) L.held = false;                 // the body has left it too far behind: let it go (it steps)
      if (!enabled && L.wl < 0.01 && !L.step) L.held = false;   // not locking: forget the old spot, latch where the foot is when locking resumes
      if (!L.held && c > 0.6) { L.held = true; L.pos.copy(cur); L.pos.y = cur.y < restAnkle + 0.04 ? restAnkle : cur.y; }
      const goal = enabled && L.held ? 1 : 0;
      if (!goal && L.wl > 0.5) {                               // released: if the pose wants the foot elsewhere it takes a real step (lifted arc), it does not drag
        const d = Math.hypot(L.pos.x - cur.x, L.pos.z - cur.z);
        if (d > 0.05 && !(state === "loco" && !from)) { L.step = { from: new V3().lerpVectors(cur, L.pos, L.wl), s: 0, T: clamp(0.22 + 0.6 * d, 0.28, 0.65), h: clamp(0.05 + 0.12 * d, 0.06, 0.13) }; L.wl = 0; }
      }
      L.wl += (goal - L.wl) * (1 - Math.exp(-dt / (goal ? 0.04 : 0.12)));
      return { L, cur: cur.clone(), hip: hip.clone(), dh };
    });
    for (let k = 0; k < 2; k++) {
      const { L } = info[k], th = B[k ? 'thighR' : 'thighL'], sh = B[k ? 'shinR' : 'shinL'], fo = B[k ? 'footR' : 'footL'];
      if (L.wl < 0.005 && !L.step) { fo.getWorldPosition(cur); if (cur.y > restAnkle - 0.02 || !(from || w < 1)) continue; }   // free foot: only the floor clamp below
      fo.getWorldPosition(cur); th.getWorldPosition(hip); fo.getWorldQuaternion(tq);
      if (L.step) {
        const st = L.step; st.s += dt / st.T; const e = sm(st.s);
        tmp.lerpVectors(st.from, cur, e); tmp.y += st.h * Math.sin(Math.PI * clamp(st.s, 0, 1));
        if (st.s >= 1) L.step = null;
      } else tmp.lerpVectors(cur, L.pos, L.wl);
      if (L.wl < 0.005 && !L.step) tmp.copy(cur);
      if (tmp.y < restAnkle - 0.02) tmp.y = restAnkle - 0.02;   // never drive a foot through the floor
      pole.copy(hip).add(cur.set(Math.sin(P.heading), 0.15, Math.cos(P.heading)));
      ik2(th, sh, fo, tmp, pole);
      fo.parent.getWorldQuaternion(pq).invert(); fo.quaternion.copy(pq.multiply(tq)); fo.updateMatrixWorld(true);
    }
  }

  function go(to, o = {}) {
    if (to === 'sit' || to === 'interact') { if (state !== 'idle' && !(state === 'loco' && to === 'interact')) { pending = { to, o }; return go('idle'); } }
    if (to === state && !o.spec) return;
    const key = state + '>' + to, d = EDGES[key]; if (d === undefined) { pending = { to, o }; return state === 'idle' ? null : go('idle'); }
    if (to === 'loco' && state !== 'interact') bs = P.speed;
    if (to === 'loco' && cyc.length && P.speed < 0.3) P.u = cyc[1].uUnder;
    if (to === 'idle' && state === 'loco' && loco?.adopt) {       // the idle starts with the feet where the gait left them: no slide back to a neutral stance
      root.updateMatrixWorld(true);
      loco.adopt({ x: P.x, z: P.z, heading: P.heading }, ['footL', 'footR'].map(n => B[n].getWorldPosition(cur.clone())));
    }
    specFrom = spec; tFrom = tAct; from = state; state = to; spec = o.spec || null; dur = o.fade ?? d; w = 0; tAct = 0;
  }
  let pending = null;

  function update(dt, t) {
    dt = Math.min(dt, 0.05);
    // root motion: speed with limited acceleration, heading with a limited turn rate; sit / interact hold the spot
    if (external) { P.x = want.x; P.z = want.z; P.heading = want.heading; P.speed = want.speed; }
    const moving = state === 'loco' || (from === 'loco' && w < 1);
    if (!external) {
      const sTarget = state === 'loco' ? want.speed : 0, a = sTarget > P.speed ? ACC : DEC;
      P.speed = moving || P.speed > 0 ? P.speed + clamp(sTarget - P.speed, -a * dt, a * dt) : 0;
      if (state === 'idle' || state === 'loco') P.heading += clamp(wrap(want.heading - P.heading), -TURN * dt, TURN * dt);
      P.x += Math.sin(P.heading) * P.speed * dt; P.z += Math.cos(P.heading) * P.speed * dt;
    }
    bs += clamp(P.speed - bs, -BS_RATE * dt, BS_RATE * dt);   // the blend-space coordinate follows the speed at a bounded rate (a keyboard release drops speed in a few frames)
    if (P.speed > 0.01 && cyc.length) {                        // gait phase advances with the distance one cycle covers at this blend
      let i = 0; while (i < cyc.length - 2 && bs > cyc[i + 1].v) i++;
      const a0 = cyc[i], b0 = cyc[Math.min(i + 1, cyc.length - 1)], k = a0 === b0 ? 0 : clamp((bs - a0.v) / (b0.v - a0.v), 0, 1);
      P.u = (P.u + P.speed * dt / (a0.dist * (1 - k) + b0.dist * k)) % 1;
    }
    root.position.set(P.x, 0, P.z); root.rotation.set(0, P.heading, 0); root.updateMatrixWorld(true);
    if (!from && pending && state === 'idle') { const p = pending; pending = null; go(p.to, p.o); }   // queued edge (routed through idle): start it before this frame is evaluated
    tAct += dt;
    // evaluate the live state(s)
    w = dur > 0 ? Math.min(1, w + dt / dur) : 1;
    if (from && w < 1) {
      tFrom += dt; evalState(from, SA, dt, t, specFrom && (() => specFrom(tFrom)));
      root.position.set(P.x, 0, P.z); root.rotation.set(0, P.heading, 0); root.updateMatrixWorld(true);
      evalState(state, SB, dt, t, spec && (() => spec(tAct)));
      const k = sm(w); setBones(SA, SB, k); SC.contact = [0, 1].map(i => SA.contact[i] * (1 - k) + SB.contact[i] * k);
    } else {
      if (from && w >= 1) from = null;
      evalState(state, SC, dt, t, spec && (() => spec(tAct)));
    }
    root.position.x = P.x; root.position.z = P.z; root.rotation.set(0, P.heading, 0); root.updateMatrixWorld(true);
    footLock(SC, dt, !(w >= 1 && !from && (state === "idle" || (state !== "loco" && SC.own) || (state === "loco" && P.speed > 2.3))));
    return { x: P.x, z: P.z, heading: P.heading, speed: P.speed, state, from, w };
  }
  return { load, go, extra, get busy() { return !!from; }, get ready() { return cyc.length === CYCLES.length; },
    resync() { bs = 0; from = null; state = 'idle'; w = 1; spec = null; pending = null; P.u = 0; for (const L of lockers) { L.held = false; L.wl = 0; L.step = null; } if (loco) loco.invalidate(); }, goal(o) { Object.assign(want, o); }, update, P, get state() { return state; }, cycles: cyc, reset(x, z, h) { P.x = x; P.z = z; P.heading = h; want.heading = h; P.speed = 0; if (loco) loco.invalidate(); } };
}
