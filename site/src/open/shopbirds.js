// 35 nature (life): the street birds of the grocers, on screen (the sim: agents/birds.js). The open grounds' birds are
// skylife.js; these are the town's other flocks, the ones that live off the scraps in front of its grocers, and there are
// far more of them, so they are drawn as one set of instanced shapes (five draws for every bird in sight).
// Each bird does what its hour says (birdAt): down on the shop walk pecking while it feeds, up in the nearest tree
// otherwise (the trees the town's blocks grew: towngen.js perches, the pads' trees), and off over the roofs where no tree
// stands near. It takes off when he comes at it faster than its nerve allows (flushAt) and keeps off a while before it
// comes back down. They come down and go up one by one, each a moment after the last.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { birds, birdAt, flushAt } from './agents/birds.js';
import { plantMeta } from '../world/plantinst.js';

// sight: m round him a flock is drawn; most: birds drawn at once; fly: m/s; lag: s a bird may wait before it follows its
// hour (each its own share); calm: s it stays up after a fright, by its nerve; perchR: how far from its walk it looks for
// a tree; away: how far off it flies where there is none, rise: how high; look: s between looks for who is in sight
export const SHOPBIRD = { sight: 45, most: 240, fly: 8, lag: 8, calm: 10, perchR: 30, away: 45, rise: 16, look: 1 };
const COATS = ['#8C8F98', '#6E7280', '#2B2A30', '#9A9CA8', '#7A5A40'];
const TREE_SP = new Set(['broadleaf', 'conifer', 'emergent', 'rainCanopy']);
const hash = (...a) => { let h = 2166136261; for (const v of a) h = Math.imul(h ^ (v | 0), 16777619); return (h >>> 0) / 4294967296; };

// the same small bird as the grounds' (skylife.js): body, head and tail as one shape, the beak, two wings
const BODY = mergeGeometries([
  new THREE.SphereGeometry(0.07, 8, 6).scale(0.85, 0.8, 1.5).translate(0, 0.08, 0),
  new THREE.SphereGeometry(0.045, 8, 6).translate(0, 0.15, 0.09),
  new THREE.BoxGeometry(0.05, 0.012, 0.11).translate(0, 0.09, -0.14),
], false);
const BEAK = new THREE.ConeGeometry(0.014, 0.05, 5).rotateX(Math.PI / 2).translate(0, 0.145, 0.15);
const wingGeo = side => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0.07, 0, 0, -0.07, side * 0.2, 0, -0.04], 3)); g.computeVertexNormals(); return g; };

// T(): the town; floor(x, z): the ground (the walk) in the world's frame; trees(): the loaded blocks' groups; dz: the
// plan's frame to the world's (world z = plan z + dz)
export function makeShopBirds({ T, floor, trees, dz = 0 }) {
  const group = new THREE.Group(); group.userData.holds = true;
  const inst = (geo, mat) => { const m = new THREE.InstancedMesh(geo, mat, SHOPBIRD.most); m.count = 0; m.frustumCulled = false; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); group.add(m); return m; };
  const body = inst(BODY, new THREE.MeshBasicMaterial({ color: '#ffffff' })), beak = inst(BEAK, new THREE.MeshBasicMaterial({ color: '#D9A13B' }));
  const wmat = new THREE.MeshBasicMaterial({ color: '#ffffff', side: THREE.DoubleSide }), wingL = inst(wingGeo(-1), wmat), wingR = inst(wingGeo(1), wmat);
  const cols = COATS.map(c => new THREE.Color(c)), on = new Map(), grids = new WeakMap(), perchCache = new Map();
  let t = 0, look = 0, hq = null;

  function round(list, x, z) {
    let G = grids.get(list);
    if (!G) { G = new Map(); for (const b of list) { const k = `${Math.floor(b.x / SHOPBIRD.sight)},${Math.floor(b.z / SHOPBIRD.sight)}`; (G.get(k) || G.set(k, []).get(k)).push(b); } grids.set(list, G); }
    const out = [], cx = Math.floor(x / SHOPBIRD.sight), cz = Math.floor(z / SHOPBIRD.sight);
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const b of G.get(`${cx + i},${cz + j}`) || []) if (Math.abs(b.x - x) < SHOPBIRD.sight && Math.abs(b.z - z) < SHOPBIRD.sight) out.push(b);
    return out.sort((a, b) => (a.x - x) ** 2 + (a.z - z) ** 2 - (b.x - x) ** 2 - (b.z - z) ** 2).slice(0, SHOPBIRD.most);
  }
  // the trees round a grocer's walk, world frame: [x, top, z, crown radius], nearest first; looked for again while none
  // has streamed in yet
  function perchesOf(site, wx, wz) {
    const c = perchCache.get(site); if (c && (c.list.length || t < c.t)) return c.list;
    const list = [];
    for (const g of trees()) {
      if (!g || Math.abs(g.position.x - wx) > 80 || Math.abs(g.position.z - wz) > 80) continue;
      for (const [x, h, z, r] of g.userData.perches || []) list.push([g.position.x + x, h, g.position.z + z, r]);
      for (const q of g.userData.plants || []) if (TREE_SP.has(q.sp) && q.h > 3) list.push([g.position.x + q.x, q.h, g.position.z + q.z, plantMeta(q.sp, q.v).r * q.s]);
    }
    const near = list.filter(p => Math.hypot(p[0] - wx, p[2] - wz) < SHOPBIRD.perchR).sort((a, b) => Math.hypot(a[0] - wx, a[2] - wz) - Math.hypot(b[0] - wx, b[2] - wz)).slice(0, 4);
    perchCache.set(site, { list: near, t: t + 5 });
    return near;
  }
  function spotOf(q, want) {
    const b = q.b, wx = b.x, wz = b.z + dz;
    if (want === 'ground') return { x: wx, y: floor(wx, wz), z: wz, mode: 'ground' };
    const P = perchesOf(b.site, wx, wz);
    if (P.length) { const [x, h, z, r] = P[b.id % P.length], a = 2 * Math.PI * hash(b.id, 3), rr = r * (0.35 + 0.4 * hash(b.id, 4)), px = x + Math.cos(a) * rr, pz = z + Math.sin(a) * rr;
      return { x: px, y: floor(x, z) + h * (0.78 + 0.12 * hash(b.id, 5)), z: pz, mode: 'perch' }; }
    const a = 2 * Math.PI * hash(b.id, 6);
    return { x: wx + Math.cos(a) * SHOPBIRD.away, y: floor(wx, wz) + SHOPBIRD.rise, z: wz + Math.sin(a) * SHOPBIRD.away, mode: 'away' };
  }
  function launch(q, want) {
    const to = spotOf(q, want), from = q.mode === 'away' ? spotOf(q, 'away') : { x: q.x, y: q.y, z: q.z };
    q.from = from; q.to = to; q.p = 0; q.len = Math.max(0.5, Math.hypot(to.x - from.x, to.y - from.y, to.z - from.z)); q.mode = 'fly'; q.yaw = Math.atan2(to.x - from.x, to.z - from.z);
  }

  const M = new THREE.Matrix4(), W = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = new THREE.Vector3(), S = new THREE.Vector3(1, 1, 1);
  // him: { x, z (world), speed }; doy, hour: the game's day and hour
  function tick(dt, { x, z, speed = 0, doy, hour }) {
    const town = T(); if (!town?._plan) return;
    t += dt;
    if ((look -= dt) <= 0) {
      look = SHOPBIRD.look; const seen = new Set();
      for (const b of round(birds(town), x, z - dz)) {
        seen.add(b.id); if (on.has(b.id)) continue;
        const a = birdAt(town, b, doy, hour), q = { b, act: a.act, hunger: a.hunger, wait: 0, calm: 0, seed: hash(b.id, 1), ph: hash(b.id, 2) * 6.28 };
        const s = spotOf(q, a.act === 'feed' ? 'ground' : 'perch'); Object.assign(q, { x: s.x, y: s.y, z: s.z, mode: s.mode, yaw: q.seed * 6.28 });
        on.set(b.id, q);
      }
      for (const id of [...on.keys()]) if (!seen.has(id)) on.delete(id);
    }
    const h4 = Math.floor(hour * 4);
    if (h4 !== hq) { hq = h4; for (const q of on.values()) { const a = birdAt(town, q.b, doy, hour); q.act = a.act; q.hunger = a.hunger; } }
    let n = 0;
    for (const q of on.values()) {
      const want = q.act === 'feed' && t > q.calm ? 'ground' : 'perch';
      const d = Math.hypot(q.x - x, q.z - z);
      if ((q.mode === 'ground' || (q.mode === 'fly' && q.to.mode === 'ground')) && d < flushAt(q.b, q.hunger, Math.abs(speed))) {
        q.calm = t + SHOPBIRD.calm * q.b.nerve; launch(q, 'perch');                                  // up, now
      } else if (q.mode !== 'fly' && (want === 'ground') !== (q.mode === 'ground')) {
        if (!q.wait) q.wait = t + SHOPBIRD.lag * hash(q.b.id, Math.floor(t / 30), 7);               // each in its own moment
        if (t >= q.wait) { q.wait = 0; launch(q, want); }
      } else q.wait = 0;
      let flap = 0, pitch = 0;
      if (q.mode === 'fly') {
        q.p = Math.min(1, q.p + SHOPBIRD.fly * dt / q.len); const k = q.p, A = q.from, B = q.to;
        q.x = A.x + (B.x - A.x) * k; q.y = A.y + (B.y - A.y) * k + Math.sin(k * Math.PI) * Math.min(1.5, q.len * 0.12); q.z = A.z + (B.z - A.z) * k;
        flap = Math.sin(t * 30 + q.ph * 9) * 0.9;
        if (k >= 1) q.mode = B.mode;
      } else if (q.mode === 'ground') {
        pitch = Math.max(0, Math.sin(t * 5 + q.ph * 20)) * 0.5;                                      // pecking
        if (hash(q.b.id, Math.floor(t * 2)) < dt * 0.8) q.yaw += (hash(q.b.id, Math.floor(t * 7), 9) - 0.5) * 2.5;
      }
      if (q.mode === 'away' || n >= SHOPBIRD.most) continue;
      E.set(pitch, q.yaw, 0, 'YXZ'); Q.setFromEuler(E); P.set(q.x, q.y, q.z); M.compose(P, Q, S);
      body.setMatrixAt(n, M); beak.setMatrixAt(n, M);
      const c = cols[Math.floor(q.seed * 97) % cols.length]; body.setColorAt(n, c);
      const fold = q.mode === 'fly' ? flap : 1.35;
      W.makeRotationZ(-fold).setPosition(-0.04, 0.11, 0); wingL.setMatrixAt(n, W.premultiply(M)); wingL.setColorAt(n, c);
      W.makeRotationZ(fold).setPosition(0.04, 0.11, 0); wingR.setMatrixAt(n, W.premultiply(M)); wingR.setColorAt(n, c);
      n++;
    }
    for (const m of [body, beak, wingL, wingR]) { m.count = n; m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; }
  }
  return {
    group, tick,
    get count() { return body.count; },
    get list() { return [...on.values()].map(q => ({ id: q.b.id, x: q.x, y: q.y, z: q.z, mode: q.mode, act: q.act })); },
  };
}
