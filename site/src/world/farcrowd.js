// The far crowd (plan 21, A2): past the live windows (open/townlife.js: real walkers to 50 m, real cars on the roads
// he is near), every road keeps its people and traffic as cheap stand-ins: one instanced figure per walker, one
// instanced block per vehicle, two draw calls for the lot. Nothing is hidden by distance; the haze greys them.
//
// Where they are is a pure function of the road, the density table (roadspec DENSITY) and the time, so it is the same
// every frame and every visit, and tests check it in node:  item i of a road side sits at s = (i + jitter) * spacing,
// moving at its speed, wrapping round the road's length.
import { DENSITY, lanes } from './roadspec.js';
import { rng, childSeed } from './seed.js';

const WALK = 1.8;
export const FAR = { walkNear: 46, carNear: 60, far: 260, maxWalkers: 1400, maxCars: 700 };
// the roads to fill, nearest chunk first, so when the caps bite it is the farthest roads that thin out
export function roadsNear(index, ci, cj, rad) {
  const ks = new Set(), ring = [];
  for (let i = -rad; i <= rad; i++) for (let j = -rad; j <= rad; j++) ring.push([i * i + j * j, i, j]);
  ring.sort((a, b) => a[0] - b[0]);
  for (const [, i, j] of ring) for (const k of index.get((ci + i) + ',' + (cj + j))?.roads || []) ks.add(k);
  return ks;
}

// a road's arc table, kept on it
export function arcOf(R) { if (!R.cum) { const c = [0]; for (let m = 1; m < R.pts.length; m++) c.push(c[m - 1] + Math.hypot(R.pts[m][0] - R.pts[m - 1][0], R.pts[m][1] - R.pts[m - 1][1])); R.cum = c; R.total = c[c.length - 1]; } return R.cum; }
export function pointAt(R, s, out) {
  const c = arcOf(R); s = Math.max(0, Math.min(R.total, s));
  let lo = 1, hi = c.length - 1; while (lo < hi) { const md = (lo + hi) >> 1; if (c[md] < s) lo = md + 1; else hi = md; }
  const [ax, az] = R.pts[lo - 1], [bx, bz] = R.pts[lo], L = (c[lo] - c[lo - 1]) || 1, t = (s - c[lo - 1]) / L;
  out.x = ax + (bx - ax) * t; out.z = az + (bz - az) * t; out.tx = (bx - ax) / L; out.tz = (bz - az) / L; return out;
}

// every stand-in on roads near (hx, hz) at time t: calls walker(x, z, yaw, k) and car(x, z, yaw, two, k) for each one
// at a distance in [near, FAR.far]. skip(k, s, d, isCar) says a road's stretch is live (townlife draws the real ones there).
// twoShare: the two-wheelers' share of the vehicles out now (the households' own, social/travel.js); null: the road's DENSITY split
export function farItems(roads, ks, hx, hz, t, { walker, car, skip = () => false, world = 1, share = 1, twoShare = null } = {}) {
  const p = { x: 0, z: 0, tx: 0, tz: 0 }; let nw = 0, nc = 0;
  for (const k of ks) {
    const R = roads[k], D = DENSITY[R.kind]; if (!D) continue;
    arcOf(R); const L = R.total; if (L < 20) continue;
    const r = rng(childSeed(world, 'far' + k));
    // walkers: each walk side, its own stream, half each way
    if (walker && D.walkers) {
      const n = Math.max(1, Math.round(D.walkers * L / 100 / 2)), sp = L / n;
      for (const side of [1, -1]) for (let i = 0; i < n && nw < FAR.maxWalkers; i++) {
        // two streams a side, one each way, interleaved; each walks at its stream's pace and wanders a little about
        // it (a pace of their own would bunch them up and leave empty stretches as the minutes go by)
        const j = r.f() * 0.5, dir = i % 2 ? -1 : 1, v = 1.25, ph = r.f() * 6.28, lat = side * (R.w / 2 + 0.4 + r.f() * (WALK - 0.6));
        const s = ((i + j) * sp + dir * v * t + 1.5 * Math.sin(t * 0.4 + ph)) % L, sw = s < 0 ? s + L : s;
        pointAt(R, sw, p); const x = p.x - p.tz * lat, z = p.z + p.tx * lat, d = Math.hypot(x - hx, z - hz);
        if (d < FAR.walkNear || d > FAR.far || skip(k, sw, d, false)) continue;
        walker(x, z, Math.atan2(p.tx * dir, p.tz * dir), k); nw++;
      }
    }
    if (car && D.cars + D.two) {
      const ln = lanes(R), per = (D.cars + D.two) / ln.length, n = Math.round(Math.max(1, per * L / 100) * share), sp = L / Math.max(1, n), two = twoShare ?? D.two / (D.cars + D.two);
      for (const dir of [1, -1]) for (const off of ln) for (let i = 0; i < n && nc < FAR.maxCars; i++) {
        const j = r.f() * 0.6, v = 8 + off * 0.3, isTwo = r.f() < two, lat = -dir * off;          // one pace a lane: no bunching
        const s = ((i + j) * sp + dir * v * t) % L, sw = s < 0 ? s + L : s;
        pointAt(R, sw, p); const x = p.x - p.tz * lat, z = p.z + p.tx * lat, d = Math.hypot(x - hx, z - hz);
        if (d < FAR.carNear || d > FAR.far || skip(k, sw, d, true)) continue;
        car(x, z, Math.atan2(p.tx * dir, p.tz * dir), isTwo, k); nc++;
      }
    }
  }
  return { walkers: nw, cars: nc };
}

// the stand-ins drawn: two InstancedMeshes on a small shader of their own (flat two-tone, a key light, the world's
// haze from look.js's shared uniforms, so far figures grey like everything else and never vanish)
const COLS = ['#C0392B', '#2E6DA4', '#E0B03A', '#F2EFE6', '#3B7D4F', '#8E5BA8', '#D96C3D', '#1F2A3A', '#E7C9A0', '#B03A6A'];
const CARCOL = ['#E8E4DA', '#B8B4AC', '#2B2D33', '#A3362E', '#2F5D8C', '#F0C23A', '#3E6B48'];
export function makeFarCrowd(THREE, shared) {
  const vert = `varying vec3 vC; varying vec3 vN; varying vec3 vW; varying float vY;
    void main(){ vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.0); vW = w.xyz; vY = position.y;
      vN = normalize(mat3(modelMatrix * instanceMatrix) * normal); vC = instanceColor; gl_Position = projectionMatrix * viewMatrix * w; }`;
  const frag = (low) => `uniform float uHaze; uniform float uHazeNear; uniform float uHazeFar; uniform vec3 uCam; uniform vec4 uAir; uniform float uAirKeep; uniform vec3 uHazeCol;
    varying vec3 vC; varying vec3 vN; varying vec3 vW; varying float vY;
    void main(){ vec3 c = vC; ${low}
      float l = 0.62 + 0.38 * max(0.0, dot(normalize(vN), normalize(vec3(0.4, 0.8, 0.3))));
      c *= l; float dh = distance(vW, uCam);
      float hz = max(uHaze * smoothstep(uHazeNear, uHazeFar, dh), 1.0 - exp(-dh * uAir.x * 0.85 * uAir.w));
      hz = min(hz, 1.0 - uAirKeep);
      gl_FragColor = vec4(mix(c, uHazeCol, hz), 1.0); }`;
  const U = () => ({ uHaze: shared.uHaze, uHazeNear: shared.uHazeNear, uHazeFar: shared.uHazeFar, uCam: shared.uCam, uAir: shared.uAir, uAirKeep: shared.uAirKeep, uHazeCol: shared.uHazeCol });
  const mat = low => new THREE.ShaderMaterial({ uniforms: U(), vertexShader: vert, fragmentShader: frag(low) });
  // a walker: legs (dark), body (the shirt colour), head (skin): one merged shape, 1.65 m
  const merge = parts => { const out = []; for (const g of parts) out.push(g.index ? g.toNonIndexed() : g); const n = out.reduce((a, g) => a + g.attributes.position.count, 0);
    const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3); let o = 0; for (const g of out) { pos.set(g.attributes.position.array, o * 3); nor.set(g.attributes.normal.array, o * 3); o += g.attributes.position.count; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); return g; };
  const person = merge([new THREE.BoxGeometry(0.3, 0.8, 0.2).translate(0, 0.4, 0), new THREE.CylinderGeometry(0.2, 0.17, 0.62, 6).translate(0, 1.11, 0), new THREE.BoxGeometry(0.2, 0.24, 0.22).translate(0, 1.54, 0)]);
  const vehicle = merge([new THREE.BoxGeometry(1.7, 0.75, 4.0).translate(0, 0.55, 0), new THREE.BoxGeometry(1.5, 0.55, 2.1).translate(0, 1.2, -0.2)]);
  const bike = merge([new THREE.BoxGeometry(0.35, 0.7, 1.8).translate(0, 0.45, 0), new THREE.BoxGeometry(0.4, 0.75, 0.35).translate(0, 1.15, -0.1)]);
  const mk = (geo, n, low) => { const m = new THREE.InstancedMesh(geo, mat(low), n); m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3); m.frustumCulled = false; m.count = 0; return m; };
  // walkers: legs dark below 0.8 m, skin on the head
  const W = mk(person, FAR.maxWalkers, 'if (vY < 0.8) c = vec3(0.16, 0.16, 0.2); else if (vY > 1.42) c = vec3(0.55, 0.38, 0.27);');
  const C = mk(vehicle, FAR.maxCars, 'if (vY > 0.95) c = mix(c, vec3(0.18, 0.22, 0.28), 0.55);');
  const B = mk(bike, FAR.maxCars, 'if (vY > 0.8) c = vec3(0.2, 0.2, 0.24);');
  const group = new THREE.Group(); group.name = 'farcrowd'; group.add(W, C, B);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), v = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1), col = new THREE.Color();
  const put = (M, i, x, y, z, yaw, hex) => { q.setFromAxisAngle(up, yaw); m4.compose(v.set(x, y, z), q, one); M.setMatrixAt(i, m4); col.set(hex); M.instanceColor.setXYZ(i, col.r, col.g, col.b); };
  function fill(roads, ks, hx, hz, t, skip, world, share = 1, twoShare = null) {
    let nw = 0, nc = 0, nb = 0;
    const res = farItems(roads, ks, hx, hz, t, { world, skip, share, twoShare,
      walker: (x, z, yaw, k) => put(W, nw++, x, 0.15, z, yaw, COLS[(k * 7 + nw) % COLS.length]),
      car: (x, z, yaw, two, k) => two ? put(B, nb++, x, 0.02, z, yaw, COLS[(k + nb) % COLS.length]) : put(C, nc++, x, 0.02, z, yaw, CARCOL[(k * 3 + nc) % CARCOL.length]) });
    W.count = nw; C.count = nc; B.count = nb;
    for (const M of [W, C, B]) { M.instanceMatrix.needsUpdate = true; M.instanceColor.needsUpdate = true; }
    return res;
  }
  return { group, fill, meshes: [W, C, B] };
}
