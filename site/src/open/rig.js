// One body controller for him and for everyone in the open world: per-bone euler deltas on the rest pose (+x swings a
// limb forward), the walk / run cycle, and the new moves: dance, box, kick, crawl, wave, ride (bicycle pedalling, bike
// pegs, car seat), swim and sit. Every move is a pure function of a phase, so it loops cleanly and costs nothing.
import * as THREE from 'three';

const e = new THREE.Euler(), q = new THREE.Quaternion();
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _t = new THREE.Vector3(), _f = new THREE.Vector3(), _qw = new THREE.Quaternion(), _qp = new THREE.Quaternion();
// two bones (thigh, shin) turned so the end (foot) reaches t, world space; a few CCD passes, knee kept bending forward
function reach2(b1, b2, end, t) {
  for (let it = 0; it < 16; it++) {
    for (const b of [b2, b1]) {
      b.updateWorldMatrix(true, true);
      b.getWorldPosition(_a); end.getWorldPosition(_f);
      _f.sub(_a); _t.copy(t).sub(_a);
      if (_f.lengthSq() < 1e-8 || _t.lengthSq() < 1e-8) continue;
      _qw.setFromUnitVectors(_f.normalize(), _t.normalize());
      b.parent.getWorldQuaternion(_qp); b.getWorldQuaternion(q);
      b.quaternion.copy(_qp.invert().multiply(_qw.multiply(q)));
    }
    end.getWorldPosition(_f); if (_f.distanceToSquared(t) < 1e-6) break;
  }
  b1.updateWorldMatrix(true, true);
}
// rising from a seat and sitting down, by seat height (m): the time the hips take from the seat to standing (s) and the
// most the trunk leans forward on the way (rad). Measured (Yoshioka, Nagano, Hay, Fukashiro 2014, Biomed Eng Online
// 13:27, 8 young adults, seats 10-60 cm): 2.2 / 2.0 / 2.0 / 1.6 / 1.6 / 1.5 s and 39.1 / 38.6 / 39.1 / 34.6 / 28.6 /
// 22.2 deg. Read between the rows; a kerb or a car seat outside the range takes the nearest row.
const RISE_H = [0.1, 0.2, 0.3, 0.4, 0.5, 0.6], RISE_T = [2.2, 2.0, 2.0, 1.6, 1.6, 1.5], RISE_LEAN = [39.1, 38.6, 39.1, 34.6, 28.6, 22.2];
export function riseOf(h) {
  const x = Math.min(RISE_H.length - 1, Math.max(0, (h - RISE_H[0]) / (RISE_H[1] - RISE_H[0]))), i = Math.min(RISE_H.length - 2, Math.floor(x)), f = x - i;
  return { t: RISE_T[i] + (RISE_T[i + 1] - RISE_T[i]) * f, lean: (RISE_LEAN[i] + (RISE_LEAN[i + 1] - RISE_LEAN[i]) * f) * Math.PI / 180 };
}
export function rig(bones, root, h = 1) {
  let ankle = null;                                        // foot bone height over the ground at rest (measured once)
  const soleOff = {};                                      // the sole under each ankle at rest, in the foot's own frame
  const set = (n, x = 0, y = 0, z = 0) => { const b = bones[n]; if (b) b.quaternion.copy(b.userData.rest).multiply(q.setFromEuler(e.set(x, y, z))); };
  const more = (n, x = 0, y = 0, z = 0) => { const b = bones[n]; if (b) b.quaternion.multiply(q.setFromEuler(e.set(x, y, z))); };
  const rest = () => { for (const b of Object.values(bones)) if (b.userData.rest) b.quaternion.copy(b.userData.rest); root.position.y = 0; };
  const both = (f) => { f('L', 1); f('R', -1); };
  // the foot bone's height over the ground at rest, measured once (the pose is kept)
  const ankleH = () => {
    if (ankle != null) return ankle; const f = bones.footL; if (!f || !root.parent) return 0.1;
    const keep = Object.values(bones).map(b => [b, b.quaternion.clone()]), y = root.position.y;
    rest(); root.updateWorldMatrix(true, true); f.getWorldPosition(_b); root.parent.getWorldPosition(_a); ankle = _b.y - _a.y;
    both(sd => { const ft = bones['foot' + sd]; if (ft) { ft.getWorldPosition(_b); _b.y -= ankle; soleOff[sd] = ft.worldToLocal(_b.clone()); } });
    for (const [b, qq] of keep) b.quaternion.copy(qq); root.position.y = y; root.updateWorldMatrix(true, true); return ankle;
  };
  let lastPoseId = null, blendT = 1;
  const prevQ = {};
  const snap = () => {
    for (const [k, b] of Object.entries(bones)) if (b) (prevQ[k] ||= new THREE.Quaternion()).copy(b.quaternion);
    return prevQ;
  };
  const smooth = (fromQ, poseId, dt) => {
    if (lastPoseId && lastPoseId !== poseId) blendT = 0;
    lastPoseId = poseId;
    if (blendT >= 1) return;
    blendT = Math.min(1, blendT + dt / 0.18);
    const a = blendT * blendT * (3 - 2 * blendT);
    for (const [k, b] of Object.entries(bones)) if (b && fromQ[k]) b.quaternion.slerpQuaternions(fromQ[k], b.quaternion, a);
  };
  const R = {
    set, more, rest, ankleH, snap, smooth,
    // walk (amp <= 1) and run (amp up to 1.8: longer stride, more arm, forward lean)
    walk(ph, amp = 1) {
      const s = Math.sin(ph), c = Math.cos(ph), run = Math.max(0, amp - 1), a = Math.min(1, amp), A = 0.5 * a + 0.25 * run;
      both((sd, sg) => {
        const ss = s * sg;
        set('thigh' + sd, ss * A * 0.9 + run * 0.15);
        set('shin' + sd, -(0.08 + Math.max(0, Math.sin(ph * sg + 1.3)) * (0.5 + run * 0.8)) * a);
        set('foot' + sd, (Math.max(0, -ss) * 0.25 - Math.max(0, ss) ** 3 * 0.22) * a);
        set('upperarm' + sd, -ss * A * 0.8, 0, sg * 0.06);
        set('forearm' + sd, 0.15 + 0.25 * a + run * 0.9 + Math.max(0, -ss) * 0.2 * a);
        set('hand' + sd, -0.1);
      });
      set('hips', 0, s * 0.08 * a, c * 0.05 * a);
      set('spine', 0.04 + run * 0.18, -s * 0.06 * a, 0);
      set('chest', 0.02 + run * 0.06, -s * 0.08 * a, 0);
      set('neck', -run * 0.12); set('head', -run * 0.08, s * 0.1 * a, 0);
      root.position.y = -Math.abs(s) * (0.025 + run * 0.03) * a * h;
    },
    // feet on uneven ground (plan 11 P1.3): after the pose, each foot's own ground (probe(x, z, yFrom) -> y) against the
    // ground under his body (base); the hips drop to the lower foot (up to 0.3 m) and each leg bends to its own ground.
    // Flat ground: nothing changes. Returns the hip drop.
    feet(probe, base, plant = false) {
      const off = {}; let lo = 0; ankleH();
      both(sd => {
        const f = bones['foot' + sd]; if (!f) return;
        f.updateWorldMatrix(true, false); f.getWorldPosition(_b);
        let g = probe(_b.x, _b.z, base + 0.5);
        if (soleOff[sd]) { f.localToWorld(_t.copy(soleOff[sd])); const gs = probe(_t.x, _t.z, base + 0.5); if (gs != null && (g == null || gs > g)) g = gs; }   // the sole over a step's edge: on the step
        off[sd] = THREE.MathUtils.clamp((g ?? base) - base, -0.3, 0.45); lo = Math.min(lo, off[sd]);
      });
      const drop = -lo, ak = ankleH();
      if (drop > 0.005) { root.position.y -= drop; root.updateWorldMatrix(true, true); }
      const want = {};
      both(sd => {
        const t = bones['thigh' + sd], s2 = bones['shin' + sd], f = bones['foot' + sd]; if (!t || !s2 || !f || off[sd] == null) return;
        f.getWorldPosition(_b);
        // the pose's own lift kept, moved onto this foot's ground; and never under it (the walk's hip bounce would sink the planted foot)
        want[sd] = Math.max(_b.y + off[sd] + drop, base + off[sd] + ak); if (Math.abs(want[sd] - _b.y) < 0.005) return;
        _b.y = want[sd]; reach2(t, s2, f, _b);
      });
      // a leg folded as far as it goes (the upper foot on a stair while the hips sit down for the lower one): the hips come up
      // by what it is short, and both legs solve again
      let short = 0; both(sd => { const f = bones['foot' + sd]; if (f && want[sd] != null) { f.getWorldPosition(_b); short = Math.max(short, want[sd] - _b.y); } });
      if (short > 0.008) {
        root.position.y += short; root.updateWorldMatrix(true, true);
        both(sd => { const t = bones['thigh' + sd], s2 = bones['shin' + sd], f = bones['foot' + sd]; if (!t || !s2 || !f || want[sd] == null) return; f.getWorldPosition(_b); _b.y = want[sd]; reach2(t, s2, f, _b); });
      }
      // walk and run: the lower sole stands on its ground (the walk's second half lifted both feet up to 8 cm; poses 2026-12-06)
      if (plant) { let lift = 9; both(sd => { const f = bones['foot' + sd]; if (f && off[sd] != null) { f.getWorldPosition(_b); lift = Math.min(lift, _b.y - ak - (base + off[sd])); } });
        if (lift > 0.004 && lift < 0.5) { root.position.y -= lift; root.updateWorldMatrix(true, true); } }
      return drop - Math.max(0, short);
    },
    // a sampled clip (clips.js sample): every bone from rest, the hips up or down by r metres
    clip(s) {
      rest(); for (const [n, x, y, z] of s.pose) set(n, x, y, z);
      root.position.y = s.r * h;
    },
    // one leg's sole to a world point (2-bone IK); used to keep a foot out of what he climbs
    footTo(sd, t) { const th = bones['thigh' + sd], sh = bones['shin' + sd], f = bones['foot' + sd]; if (th && sh && f) reach2(th, sh, f, t); },
    // in the air: knees up, arms out
    jump(k) {
      both((sd, sg) => { set('thigh' + sd, 0.5 * k + sg * 0.15 * k); set('shin' + sd, -0.9 * k); set('upperarm' + sd, -0.3 * k, 0, sg * 0.5 * k); set('forearm' + sd, 0.4 * k); });
      set('spine', 0.1 * k); root.position.y = 0;
    },
    // bhangra-ish bounce: shoulders up and down, hands over the head on the off beat, knees pumping
    dance(ph, style = 0) {
      const s = Math.sin(ph), b = Math.abs(Math.sin(ph * 0.5)), sw = Math.sin(ph * 0.5);
      if (style === 0) {
        both((sd, sg) => {
          set('upperarm' + sd, -2.4 + sg * 0.2 * s, 0, sg * (0.3 + 0.2 * b)); set('forearm' + sd, 0.6 + 0.3 * b); set('hand' + sd, -0.4, sg * 0.6 * s, 0);
          set('thigh' + sd, Math.max(0, s * sg) * 0.9); set('shin' + sd, -Math.max(0, s * sg) * 1.2); set('foot' + sd, 0);
        });
        set('hips', 0, sw * 0.25, s * 0.08); set('spine', 0.05, -sw * 0.15, 0); set('chest', 0, 0, sw * 0.1);
        set('head', 0.1 * b, sw * 0.2, s * 0.08); root.position.y = -b * 0.06 * h;
      } else {                                                   // side step with snaps
        const st = Math.sin(ph * 0.5);
        both((sd, sg) => {
          set('upperarm' + sd, -0.4 - 0.4 * Math.max(0, st * sg), 0, sg * (0.6 + 0.3 * Math.max(0, -st * sg))); set('forearm' + sd, 1.4 + 0.3 * s);
          set('thigh' + sd, 0.1 * s, 0, sg * 0.18 * Math.max(0, st * sg)); set('shin' + sd, -0.25 - 0.15 * s);
        });
        set('hips', 0, st * 0.3, st * 0.12); set('chest', 0.06, -st * 0.2, -st * 0.1); set('head', 0.12 * Math.abs(s), st * 0.3, 0);
        root.position.y = -Math.abs(s) * 0.05 * h;
      }
    },
    // boxing: guard up, jab with the lead, cross with the rear, bob and weave between
    box(ph) {
      const k = (ph / (Math.PI * 2)) % 2, jab = Math.max(0, Math.sin(Math.min(1, k * 3) * Math.PI)), cross = k > 1 ? Math.max(0, Math.sin(Math.min(1, (k - 1) * 3) * Math.PI)) : 0;
      const bob = Math.sin(ph * 2) * 0.05;
      set('upperarmL', -1.1 - 0.5 * jab, 0.25, 0.35 - 0.35 * jab); set('forearmL', 2.0 - 1.9 * jab); set('handL', 0, 0, 0);
      set('upperarmR', -1.0 - 0.6 * cross, -0.25, -0.4 + 0.4 * cross); set('forearmR', 2.1 - 2.0 * cross); set('handR', 0, 0, 0);
      both((sd, sg) => { set('thigh' + sd, 0.35 + sg * 0.12); set('shin' + sd, -0.6); set('foot' + sd, 0.2); });
      set('hips', 0, -0.35 + 0.35 * cross, 0); set('spine', 0.18, 0.15 * jab - 0.4 * cross, 0); set('chest', 0.1, 0.1 * jab - 0.2 * cross, 0);
      set('neck', -0.15); set('head', -0.1, 0.2, 0); root.position.y = (-0.12 + bob) * h;
    },
    // kick: chamber, snap the right leg out, recoil, set down
    kick(ph) {
      const k = (ph / (Math.PI * 2)) % 1, ch = THREE.MathUtils.smoothstep(k, 0, 0.3) * (1 - THREE.MathUtils.smoothstep(k, 0.7, 1)), ext = Math.max(0, Math.sin(THREE.MathUtils.clamp((k - 0.25) / 0.35, 0, 1) * Math.PI));
      set('thighR', 1.6 * ch); set('shinR', -1.9 * ch + 1.8 * ext); set('footR', 0.6 * ext);
      set('thighL', 0.15 * ch); set('shinL', -0.3 * ch); set('footL', 0.1 * ch);
      set('upperarmL', -0.9, 0.2, 0.5 * ch + 0.2); set('forearmL', 1.8); set('upperarmR', -0.6 + 0.5 * ext, -0.2, -0.6 * ch - 0.2); set('forearmR', 1.6 - 0.6 * ext);
      set('spine', -0.25 * ext, 0, 0); set('chest', -0.1 * ext); set('hips', -0.15 * ext, 0.2 * ch, 0); set('head', 0.2 * ext);
      root.position.y = -0.04 * ch * h;
    },
    // crawl on hands and knees: the body pitched forward 90 degrees, diagonal limbs move together
    crawl(ph, amp = 1) {
      const s = Math.sin(ph) * amp;
      set('hips', 1.45, 0, 0); set('spine', 0.05, s * 0.08, 0); set('chest', 0.0); set('neck', -0.9); set('head', -0.5, s * 0.1, 0);
      both((sd, sg) => {
        const ss = s * sg;
        // hips pitched forward 1.45: a forward swing (+x) brings thighs and arms back down to the floor
        set('thigh' + sd, 1.45 + 0.3 * ss, 0, sg * 0.08); set('shin' + sd, -1.55 + 0.25 * Math.max(0, ss)); set('foot' + sd, 0.5);
        set('upperarm' + sd, 1.4 - 0.3 * ss, 0, sg * 0.12); set('forearm' + sd, 0.1 + Math.max(0, -ss) * 0.35); set('hand' + sd, 0.9);
      });
      root.position.y = -0.52 * h;
    },
    // crawling over uneven ground (plan 11 P1.5): knees and hands are what touch it. The body rises by the deepest one
    // (up a kerb), then each hand reaches its own ground (down the far side). probe(x, z, yFrom) -> y. Returns the lift.
    crawlGround(probe) {
      root.updateWorldMatrix(true, true); let lift = 0; const g = {};
      for (const [k, pad] of [['shinL', 0.03], ['shinR', 0.03], ['handL', 0.03], ['handR', 0.03]]) {
        const b = bones[k]; if (!b) continue; b.getWorldPosition(_b); g[k] = probe(_b.x, _b.z, _b.y + 0.45); lift = Math.max(lift, g[k] + pad - _b.y);
      }
      lift = Math.min(lift, 0.45); if (lift > 0.005) { root.position.y += lift; root.updateWorldMatrix(true, true); }
      // the feet trail behind: a toe that would dig in turns up until the sole clears its ground
      ankleH();
      both(sd => {
        const f = bones['foot' + sd]; if (!f || !soleOff[sd]) return;
        f.getWorldPosition(_b); const ga = probe(_b.x, _b.z, _b.y + 0.45) + 0.05;       // the ankle itself clear first (the leg bends)
        if (_b.y < ga) { _b.y = ga; reach2(bones['thigh' + sd], bones['shin' + sd], f, _b); }
        const sole = () => { f.updateWorldMatrix(true, false); return f.localToWorld(_t.copy(soleOff[sd])); };
        const p = sole(), y0 = p.y, gy = probe(p.x, p.z, y0 + 0.45) + 0.01; if (y0 >= gy) return;
        let d = 0.15; more('foot' + sd, d); if (sole().y < y0) { d = -d; more('foot' + sd, 2 * d); }
        for (let i = 0; i < 10 && sole().y < gy; i++) more('foot' + sd, d);
      });
      both(sd => {
        const u = bones['upperarm' + sd], f = bones['forearm' + sd], hd = bones['hand' + sd]; if (!u || !f || !hd || g['hand' + sd] == null) return;
        hd.getWorldPosition(_b); const want = g['hand' + sd] + 0.03; if (Math.abs(want - _b.y) < 0.01) return; _b.y = want; reach2(u, f, hd, _b);
      });
      return lift;
    },
    // hello: the right arm up, the hand rocking
    wave(ph) {
      set('upperarmR', -2.6, 0, -0.35); set('forearmR', 0.5 + 0.25 * Math.sin(ph * 2)); set('handR', 0, 0, 0.4 * Math.sin(ph * 2));
      set('upperarmL', 0, 0, 0.06); set('forearmL', 0.2); set('head', 0.05, 0.15, 0.1 * Math.sin(ph)); set('chest', 0, 0, -0.05);
    },
    // swim: front crawl, body flat in the water
    swim(ph) {
      const s = Math.sin(ph);
      set('hips', 1.35, 0, 0); set('spine', 0.0, s * 0.15, 0); set('neck', -1.0); set('head', -0.3, s * 0.3, 0);
      both((sd, sg) => {
        const a = ph + (sg > 0 ? 0 : Math.PI);
        // front crawl: overhead (pi) -> pull under the body (pi/2) -> hip (0) -> recover over the back (-pi/2)
        const x = Math.PI - (((a % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2));
        set('upperarm' + sd, x, 0, sg * (0.15 + 0.25 * Math.max(0, -Math.sin(x)))); set('forearm' + sd, 0.2 + 0.6 * Math.max(0, -Math.sin(x)));
        set('thigh' + sd, 0.25 * Math.sin(ph * 3 + (sg > 0 ? 0 : Math.PI))); set('shin' + sd, -0.2); set('foot' + sd, -0.6);
      });
      root.position.y = -0.95 * h;
    },
    // riding: kind = bicycle | scooter | motorbike | car; crank = pedal angle (bicycle), steer in radians
    ride(kind, crank = 0, steer = 0) {
      const AF = globalThis.__oldGrip ? -1 : 1;              // A/B: the old poses had the arms swung back
      if (kind === 'bicycle') {
        both((sd, sg) => {
          const a = crank + (sg > 0 ? 0 : Math.PI), up = Math.sin(a);                         // pedal height
          set('thigh' + sd, 1.0 + 0.45 * up); set('shin' + sd, -0.9 - 0.55 * up * 0.9 - 0.25); set('foot' + sd, 0.1 + 0.2 * Math.cos(a));
          set('upperarm' + sd, AF * 0.95 + sg * steer * 0.4, 0, sg * 0.18); set('forearm' + sd, 0.35); set('hand' + sd, -0.2);
        });
        set('hips', 0.0, 0, 0); set('spine', 0.35, steer * 0.6, 0); set('chest', 0.12); set('neck', -0.3); set('head', -0.15, steer * 0.1, 0);
      } else if (kind === 'car') {
        both((sd, sg) => { set('thigh' + sd, 1.45); set('shin' + sd, -1.1); set('foot' + sd, 0.1); set('upperarm' + sd, AF * 1.0 + sg * steer * 0.5, 0, sg * 0.25); set('forearm' + sd, 0.9); set('hand' + sd, 0); });
        set('spine', -0.05); set('chest', 0); set('neck', 0); set('head', 0, steer * 0.6, 0);
      } else {
        const sc = kind === 'scooter';
        both((sd, sg) => {
          set('thigh' + sd, sc ? 1.35 : 1.15, 0, sg * (sc || globalThis.__oldGrip ? 0.12 : 0.24)); set('shin' + sd, sc ? -1.45 : -1.6); set('foot' + sd, 0.2);
          set('upperarm' + sd, AF * 1.0 + sg * steer * 0.4, 0, sg * 0.3); set('forearm' + sd, 0.5); set('hand' + sd, -0.2);
        });
        set('spine', sc ? 0.05 : 0.3, steer * 0.6, 0); set('chest', sc ? 0 : 0.1); set('neck', sc ? 0 : -0.25); set('head', sc ? 0 : -0.1, steer * 0.1, 0);
      }
      root.position.y = 0;
    },
    // hands on the bars (plan 11 shot 4): world targets for the left and right hand; the back leans forward first while a
    // bar is out of the arm's reach (shoulder to target over 0.95 of the arm), then each arm reaches with the 2-bone IK
    grip(tL, tR, lean = 8, look = false) {   // lean: how many 0.08 rad passes of back he may bend to reach (climbing keeps 8); look: his head stays on the road
      const arm = sd => { const u = bones['upperarm' + sd], f = bones['forearm' + sd], hd = bones['hand' + sd]; if (!u || !f || !hd) return null;
        u.getWorldPosition(_a); f.getWorldPosition(_b); hd.getWorldPosition(_f); return { u, f, hd, L: _a.distanceTo(_b) + _b.distanceTo(_f) }; };
      root.updateWorldMatrix(true, true);
      let bent = 0;
      for (let i = 0; i < lean; i++) {
        let far = 0;
        both(sd => { const a = arm(sd), t = sd === 'L' ? tL : tR; if (!a || !t) return; a.u.getWorldPosition(_a); far = Math.max(far, _a.distanceTo(t) - a.L * 0.95); });
        if (far <= 0) break; more('spine', 0.08); more('chest', 0.04); bent += 0.12; root.updateWorldMatrix(true, true);
      }
      if (look && bent) { more('neck', -bent * 0.6); more('head', -bent * 0.35); root.updateWorldMatrix(true, true); }   // owner 12-08: leaning to the bars, he still looks at the road
      both(sd => { const a = arm(sd), t = sd === 'L' ? tL : tR; if (a && t) reach2(a.u, a.f, a.hd, t); });
    },
    // how far the farther hand target is past a comfortable reach (0.9 of the arm) from its shoulder, in metres; <= 0 in reach
    reachGap(tL, tR) {
      root.updateWorldMatrix(true, true); let far = -Infinity;
      both(sd => { const u = bones['upperarm' + sd], f = bones['forearm' + sd], hd = bones['hand' + sd], t = sd === 'L' ? tL : tR; if (!u || !f || !hd || !t) return;
        u.getWorldPosition(_a); f.getWorldPosition(_b); hd.getWorldPosition(_f); far = Math.max(far, _a.distanceTo(t) - (_a.distanceTo(_b) + _b.distanceTo(_f)) * 0.9); });
      return far;
    },
    // feet on the pegs or pedals: world targets for each sole; the ankle goes that high above it (2-bone IK, knee forward)
    // ankle: the targets are where the ankles go (their own height above is added), not the soles: at the pedals the sole
    // aim rolled each foot onto its edge and put the ankles 6 cm inside the pedals
    plant(tL, tR, ankle = false) {
      const k = ankleH(); root.updateWorldMatrix(true, true);
      both(sd => { const t = sd === 'L' ? tL : tR, th = bones['thigh' + sd], sh = bones['shin' + sd], f = bones['foot' + sd]; if (!t || !th || !sh || !f) return;
        _t.copy(t); _t.y += k; const aim = _t.clone(); reach2(th, sh, f, aim);
        if (soleOff[sd] && !ankle) for (let i = 0; i < 3; i++) {             // the foot is turned: aim the sole (not the ankle) at the target
          f.updateWorldMatrix(true, false); f.localToWorld(_f.copy(soleOff[sd])); _f.subVectors(t, _f); if (_f.lengthSq() < 1e-4) break;
          aim.add(_f); reach2(th, sh, f, aim); } });
    },
    // plan 24 V1: the hips onto a seat top (world y) whatever pose he holds: the root moves so the thigh joint sits 0.1 over it
    perch(top) {
      const t0 = bones.thighL; if (!t0) return;
      root.position.y = 0; root.updateWorldMatrix(true, true); t0.getWorldPosition(_b);
      root.position.y = top + 0.1 - _b.y; root.updateWorldMatrix(true, true);
    },
    // plan 24 V1: recline by a (rad, negative leans back) from the hips, the neck taking most of it back so he still looks ahead
    bend(a) { more('spine', a); more('chest', a * 0.5); more('neck', -a * 0.9); root.updateWorldMatrix(true, true); },
    sit() {
      both((sd) => { set('thigh' + sd, 1.5); set('shin' + sd, -1.45); set('foot' + sd, -0.1); set('upperarm' + sd, -0.2); set('forearm' + sd, 0.6); });
      set('spine', 0.06); set('chest', 0.06); set('neck', -0.05); set('head', -0.04);
    },
    // seated on a real seat (plan 11 P1.5): the sit pose blended in by k (0 standing .. 1 seated), the hips lowered onto
    // the seat top (world y), each foot set on its own ground (probe(x, z, yFrom) -> y): a chair puts them flat, a high
    // platform edge lets them hang, a kerb folds the knees up. Returns the hip height reached.
    seated(top, probe, k = 1) {
      const t0 = bones.thighL, fL = bones.footL; if (!t0 || !fL) { R.sit(); return 0; }
      ankleH();
      both((sd) => { set('thigh' + sd, 1.5 * k); set('shin' + sd, -1.45 * k); set('foot' + sd, -0.1 * k); set('upperarm' + sd, -0.2 * k, 0, 0.06); set('forearm' + sd, 0.15 + 0.45 * k); set('hand' + sd, -0.1); });
      // half way down or up the trunk tips forward to keep the weight over the feet (nobody rises from a seat bolt upright)
      // as far as the measured lean for this seat's height (riseOf): six tenths of it in the lower back, four in the chest
      root.parent.getWorldPosition(_a); const lean = riseOf(top - probe(_a.x, _a.z, top)).lean;
      const tip = Math.sin(Math.PI * THREE.MathUtils.clamp(k, 0, 1));
      set('hips', 0, 0, 0); set('spine', 0.06 * k + 0.6 * lean * tip); set('chest', 0.06 * k + 0.4 * lean * tip); set('neck', -0.05 * k - 0.15 * tip); set('head', -0.04 * k - 0.15 * tip);
      root.position.y = 0; root.updateWorldMatrix(true, true);
      root.parent.getWorldPosition(_a); t0.getWorldPosition(_b);
      const hip = THREE.MathUtils.lerp(_b.y, top + 0.1, k); root.position.y = hip - _b.y; root.updateWorldMatrix(true, true);
      if (k > 0.3) both(sd => {
        const t = bones['thigh' + sd], s2 = bones['shin' + sd], f = bones['foot' + sd]; if (!t || !s2 || !f) return;
        f.getWorldPosition(_b); const g = probe(_b.x, _b.z, _b.y + 0.3); _b.y = THREE.MathUtils.lerp(_b.y, g + ankle, k); reach2(t, s2, f, _b);
      });
      return hip;
    },
  };
  return R;
}

// the moves he can do on foot (keys 1-6) and what they count as in the sim's ledger
export const MOVES = [
  { id: 'dance', key: '1', label: 'dance', act: 'dance' },
  { id: 'dance2', key: '2', label: 'side step', act: 'dance' },
  { id: 'box', key: '3', label: 'shadow box', act: 'boxing' },
  { id: 'kick', key: '4', label: 'kick', act: 'boxing' },
  { id: 'crawl', key: '5', label: 'crawl', act: 'crawl' },
  { id: 'wave', key: '6', label: 'wave', act: 'greet' },
];
