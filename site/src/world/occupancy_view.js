// S5 view (world/occupancy.js draws nothing): what a live building's people look like.
//   makeHouseCrowd(house)  the seated audience: every seat's puppet (torso, head, hands, legs) merged into a few meshes,
//                          one per colour. update(sat) rewrites the index so only the sat seats draw (drawRange = the
//                          count); the ink hull shares the index (smoothHull keeps vertex order). 570 seats, 6 draw calls
//                          plus their hulls, no per-seat objects
//   makeWalkers(body)      tier 0/1 bodies for the live agents: a crowd.js person per agent, built at most one a frame,
//                          a capsule until it is ready. The nearest 12 animate every frame (tier 0), the rest every 3rd
// Both work in the building's own frame: add .group to the building and pass local coordinates.
import * as THREE from 'three';
import { tmat } from './parts.js';
import { addInk, hullGeometry } from '../look.js';
import { LOOK, REACT } from '../crowd.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const h32 = (...a) => { let h = 2166136261 >>> 0; for (const c of a.join('|')) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };
const SHIRTS = ['#C8553D', '#2E86AB', '#F2C14E', '#5C946E', '#EDE6D6', '#7B4B94'];
const SKIN = ['#8D5A3B', '#B07A52'], DARK = '#2B2A33';

// one seated puppet in the seat's frame (seat floor at y 0, facing +z), 3 builds: per part kind one geometry, and its
// welded ink hull (same vertex order), made once. A seat stamps the template turned and moved: no welding per seat
const TPL = new Map();
function template(k) {
  if (TPL.has(k)) return TPL.get(k);
  const B = (w, h, d, x, y, z, rx = 0) => { const g = new THREE.BoxGeometry(w, h, d); if (rx) g.rotateX(rx); return g.translate(x, y, z); };
  const sh = 0.36 + k * 0.03, kinds = {
    shirt: [B(sh, 0.5, 0.22, 0, 0.73, -0.06), B(0.1, 0.32, 0.1, -sh / 2 - 0.02, 0.66, 0.0, -0.5), B(0.1, 0.32, 0.1, sh / 2 + 0.02, 0.66, 0.0, -0.5)],   // torso on the seat (top 0.45), arms to the lap
    skin: [new THREE.SphereGeometry(0.11, 8, 6).translate(0, 1.13, -0.02), B(0.08, 0.06, 0.12, -0.1, 0.5, 0.22), B(0.08, 0.06, 0.12, 0.1, 0.5, 0.22)],   // head, hands on the knees
    legs: [B(0.32, 0.13, 0.42, 0, 0.47, 0.13), B(0.3, 0.42, 0.12, 0, 0.23, 0.32)],                                          // thighs, shins
  }, out = {};
  for (const [kind, gs] of Object.entries(kinds)) {
    const g = mergeGeometries(gs.map(q => { q.deleteAttribute('uv'); return q; }));
    const hull = hullGeometry(g);
    out[kind] = { P: g.attributes.position.array, N: g.attributes.normal.array, I: g.index.array, HN: hull.attributes.normal.array };
    gs.forEach(q => q.dispose());
  }
  TPL.set(k, out); return out;
}

export function makeHouseCrowd(house, { seed = 1, ink = 0.008 } = {}) {
  const group = new THREE.Group(); group.name = 'occupancy:house';
  const keyOf = (i, part) => part === 'shirt' ? 'shirt' + (h32(seed, 'shirt', i) % SHIRTS.length) : part === 'skin' ? 'skin' + (h32(seed, 'skin', i) % SKIN.length) : 'legs';
  const colOf = k => k.startsWith('shirt') ? SHIRTS[+k.slice(5)] : k.startsWith('skin') ? SKIN[+k.slice(4)] : DARK;
  // pass 1: sizes per bucket; pass 2: stamp
  const plan = house.map((s, i) => { const v = h32(seed, 'build', i) % 3; return { v, keys: { shirt: keyOf(i, 'shirt'), skin: keyOf(i, 'skin'), legs: 'legs' } }; });
  const buckets = new Map();
  plan.forEach(({ v, keys }) => { const T = template(v); for (const [kind, k] of Object.entries(keys)) { let b = buckets.get(k); if (!b) buckets.set(k, b = { nv: 0, ni: 0 }); b.nv += T[kind].P.length / 3; b.ni += T[kind].I.length; } });
  for (const b of buckets.values()) Object.assign(b, { P: new Float32Array(b.nv * 3), N: new Float32Array(b.nv * 3), HN: new Float32Array(b.nv * 3), I: new Uint32Array(b.ni), v: 0, i: 0, first: new Int32Array(house.length).fill(-1), count: new Int32Array(house.length) });
  house.forEach(([x, y, z, face = 0], si) => {
    const c = Math.cos(face), sn = Math.sin(face), { v, keys } = plan[si], T = template(v);
    for (const [kind, k] of Object.entries(keys)) {
      const t = T[kind], b = buckets.get(k), base = b.v;
      for (let j = 0; j < t.P.length; j += 3) {
        const o = (b.v + j / 3) * 3, px = t.P[j], pz = t.P[j + 2];
        b.P[o] = x + c * px + sn * pz; b.P[o + 1] = y + t.P[j + 1]; b.P[o + 2] = z - sn * px + c * pz;
        for (const [src, dst] of [[t.N, b.N], [t.HN, b.HN]]) { const nx = src[j], nz = src[j + 2]; dst[o] = c * nx + sn * nz; dst[o + 1] = src[j + 1]; dst[o + 2] = -sn * nx + c * nz; }
      }
      b.first[si] = b.i;
      for (let j = 0; j < t.I.length; j++) b.I[b.i + j] = base + t.I[j];
      b.i += t.I.length; b.count[si] = t.I.length; b.v += t.P.length / 3;
    }
  });
  const parts = [];
  for (const [k, b] of buckets) {
    const geo = new THREE.BufferGeometry(), pos = new THREE.BufferAttribute(b.P, 3);
    geo.setAttribute('position', pos); geo.setAttribute('normal', new THREE.BufferAttribute(b.N, 3));
    geo.setIndex(new THREE.BufferAttribute(new Uint32Array(b.I.length), 1));
    const mesh = new THREE.Mesh(geo, tmat(colOf(k), { mat: k.startsWith('skin') ? 'skin' : 'fabric' }));
    let hull = null;
    if (ink) {
      const hg = new THREE.BufferGeometry(); hg.setAttribute('position', pos); hg.setAttribute('normal', new THREE.BufferAttribute(b.HN, 3)); hg.setIndex(geo.index);   // one index serves both
      addInk(mesh, ink, { hull: hg }); hull = mesh.children[0]; hull.frustumCulled = false; hg.setDrawRange(0, 0);
    }
    geo.setDrawRange(0, 0); mesh.frustumCulled = false;
    group.add(mesh); parts.push({ mesh, hull, full: b.I, first: b.first, count: b.count });
  }
  let last = null, drawn = 0;
  return {
    group, parts,
    get drawn() { return drawn; },
    // sat: Uint8Array, 1 = someone in seat i. Rewrites only when it changed
    update(sat) {
      if (last && last.length === sat.length) { let same = true; for (let i = 0; i < sat.length; i++) if (last[i] !== sat[i]) { same = false; break; } if (same) return false; }
      last = sat.slice(); drawn = 0; for (let i = 0; i < sat.length; i++) drawn += sat[i];
      for (const p of parts) {
        const out = p.mesh.geometry.index.array; let n = 0;
        for (let i = 0; i < sat.length; i++) if (sat[i] && p.first[i] >= 0) { out.set(p.full.subarray(p.first[i], p.first[i] + p.count[i]), n); n += p.count[i]; }
        p.mesh.geometry.index.addUpdateRange?.(0, n); p.mesh.geometry.index.needsUpdate = true; p.mesh.geometry.setDrawRange(0, n); p.hull?.geometry.setDrawRange(0, n);
      }
      return true;
    },
    dispose() { for (const p of parts) { p.mesh.geometry.dispose(); p.hull?.geometry.dispose(); } },
  };
}

// Work r2: everyone at the same post dresses alike, in the town's own colour for it (seeded): the same cut, a striped
// top, dark trousers, none of the beads and bands the town wears off duty
const UNIFORM = ['#2E3BDB', '#1F7A5C', '#E8263F', '#F29A2E', '#3B2BB0', '#2AA198', '#C0568E', '#F4F1E8'];
export const uniformOf = (seed, role) => {
  const top = UNIFORM[h32(seed, 'uniform', role) % UNIFORM.length], accent = top === '#F4F1E8' ? '#3B2BB0' : '#F4F1E8';
  return { dress: 'tunic', top, pattern: 'stripe', clothes: { accent, third: top, pants: '#232A8F', pantsPat: null, flare: false, headband: null, beads: null, flower: null } };
};

// walkers: one body per live agent. body(seed, o) -> crowd.js person (or null while the crowd base loads)
export function makeWalkers({ body = null, seed = 1, near = 12 } = {}) {
  const group = new THREE.Group(); group.name = 'occupancy:walkers';
  const pool = new Map(), capGeo = new THREE.CapsuleGeometry(0.2, 1.1, 3, 8).translate(0, 0.75, 0);
  const capMat = tmat('#8C8577');
  let frame = 0, lastMe = null;
  const STYLE = { staff: 'everyday', clerk: 'everyday', usher: 'everyday', performer: 'party', watchman: 'everyday' };
  function bodyFor(a) {
    let e = pool.get(a.id);
    if (!e) { e = { g: new THREE.Group(), p: null, cap: new THREE.Mesh(capGeo, capMat), ph: h32(seed, a.id) % 100 / 16, built: false }; e.g.add(e.cap); group.add(e.g); pool.set(a.id, e); }
    return e;
  }
  return {
    group, pool,
    // agents, uses: live.agents and live.uses; eye: local position of the camera (nearest animate every frame); dt seconds
    // me: where he stands, local (null: not inside) and in the world, so the people near him look up as he passes
    update(agents, uses, eye, dt, me = null) {
      frame++;
      const pace = me && lastMe && dt > 0 ? Math.hypot(me.x - lastMe.x, me.z - lastMe.z) / dt : 0; lastMe = me && { x: me.x, z: me.z };
      const seen = new Set(); let builds = 0;
      const order = agents.filter(a => a.state !== 'out').map(a => [a, (a.x - eye.x) ** 2 + (a.z - eye.z) ** 2]).sort((u, v) => u[1] - v[1]);
      order.forEach(([a], rank) => {
        seen.add(a.id);
        const e = bodyFor(a);
        if (!e.built && body && builds < 1) {                       // one body a frame
          const fem = h32(seed, 'fem', a.mind ?? a.id) & 1;
          const post = a.role !== 'visitor' && a.role !== 'audience' && a.role !== 'performer';
          const p = body(h32(seed, 'look', a.mind ?? a.id), { style: STYLE[a.role] || 'everyday', carry: 'none', fem: !!fem, ...(post ? uniformOf(seed, a.role) : null) });
          if (p) { e.p = p; e.g.add(p.g); e.g.remove(e.cap); e.built = true; builds++; }
        }
        const tier0 = rank < near;
        e.g.position.set(a.x, a.y || 0, a.z); e.g.rotation.y = a.face || 0;
        if (!e.p || (!tier0 && (frame + rank) % 3)) return;
        const step = tier0 ? dt : dt * 3;
        if (a.state === 'walk') { e.ph += step / 0.7 * Math.PI; e.p.walk(e.ph, 1); }
        else if (a.state === 'use' && ['sit', 'watch'].includes(uses[a.use]?.kind)) { e.p.sit(0.45); e.p.sitIdle?.(performance.now() / 1000 + e.ph); }
        else if (a.state === 'use' && uses[a.use]?.kind === 'work' && e.p.work) e.p.work(performance.now() / 1000 + e.ph, uses[a.use].h ?? 0.9, uses[a.use].seat || 0);
        else e.p.idle(performance.now() / 1000 + e.ph);
        e.p.blink?.(step);
        if (me && e.p.flinch) {                                     // he runs past or brushes them: they start
          const d = Math.hypot(a.x - me.x, a.z - me.z);
          if (pace > REACT.moving && (d < REACT.brush || (d < REACT.near && pace > REACT.speed)) && !(e.fl > -REACT.rest)) { e.fl = REACT.len; e.fs = Math.sign(Math.sin(Math.atan2(me.x - a.x, me.z - a.z) - (a.face || 0))); }
          if (e.fl > -REACT.rest) e.fl -= step;
          if (e.fl > 0) { const u = REACT.len - e.fl, k = u < REACT.rise ? u / REACT.rise : (e.fl / (REACT.len - REACT.rise)) ** 2; e.p.flinch(k, e.fs); }
        }
        if (me && e.p.look) { const near = Math.hypot(a.x - me.x, a.z - me.z) < LOOK.near; if (near || e.p._lw > 0) e.p.look(me.wx, me.wz, step, near); }
      });
      for (const [id, e] of pool) if (!seen.has(id)) { group.remove(e.g); e.p?.g.userData.free?.(); pool.delete(id); }   // their own face and clothes leave the card too
    },
    dispose() { for (const e of pool.values()) { group.remove(e.g); e.p?.g.userData.free?.(); } pool.clear(); capGeo.dispose(); },
  };
}
