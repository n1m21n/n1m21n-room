// The horizon layer (plan 21, A3): the whole world past the chunk ring as a few merged meshes, built once at boot
// from the plans. Town massing (every lot at its floors, era colour, a parapet band, flat roof), tree masses (the jungle,
// the parks, clumps in the fields), zone-coloured ground over the hills, and a far sea. Nothing disappears: a chunk's
// cell of the horizon dissolves out (screen-door) only once that chunk is built, and comes straight back when it goes.
//
// horizonData() is plain data (tests/horizon-probe.mjs checks it in node); makeHorizon() turns it into one mesh per
// 1 km tile on one small shader (the world's air and haze from look.js's shared uniforms, kept to a silhouette).
//
//   every vertex: position, normal, colour, info = (chunk i, chunk j, kind)
//   kind 0 ground / sea (the mask cell comes from the fragment's own position), 1 wall (windows), 2 roof / parapet,
//   3 tree; for kinds 1-3 (i, j) is the chunk the thing stands in, so a building goes as a whole
import { rng, childSeed } from './seed.js';

export const HZ = { tile: 1400, cell: 20, floor: 3.1, mask: 128, fadeIn: 0.6, ext: { x: [-2600, 2600], z: [-2700, 0] } };
const ERA_WALL = ['#D9B79A', '#E2C9A8', '#E8DCC4', '#D6D2C6', '#E4E1D8', '#EDEBE4'];
const GROUP_WALL = { education: '#E8E0C8', health: '#F1ECE4', safety: '#D9DEE6', civic: '#E2DED4', utility: '#B9AE9C', market: '#E8D6B0', culture: '#E9DCC8', transport: '#C9C4BA' };
const GROUP_FLOORS = { education: 2, health: 3, safety: 2, civic: 2, utility: 1.4, market: 1.5, culture: 2, transport: 1.4 };
const FIELDS = ['#A9C27A', '#93B464', '#C2C27A', '#B7A66A', '#9FBE72'];

const hex = h => { const c = parseInt(h.slice(1), 16); return [((c >> 16) & 255) / 255, ((c >> 8) & 255) / 255, (c & 255) / 255]; };
const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const mul = (a, f) => [a[0] * f, a[1] * f, a[2] * f];

// one tile's buffers, grown as plain arrays
function tileBuf() { return { pos: [], nor: [], col: [], info: [], idx: [], n: 0 }; }
function quad(B, p, nrm, c, inf) {           // p: four [x, y, z] corners, counter-clockwise seen from the front
  const o = B.n; for (const v of p) { B.pos.push(v[0], v[1], v[2]); B.nor.push(nrm[0], nrm[1], nrm[2]); B.col.push(c[0], c[1], c[2]); B.info.push(inf[0], inf[1], inf[2]); }
  B.idx.push(o, o + 1, o + 2, o, o + 2, o + 3); B.n += 4;
}
function tri(B, a, b, c, col, inf) {
  const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
  let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
  const o = B.n; for (const v of [a, b, c]) { B.pos.push(v[0], v[1], v[2]); B.nor.push(nx, ny, nz); B.col.push(col[0], col[1], col[2]); B.info.push(inf[0], inf[1], inf[2]); }
  B.idx.push(o, o + 1, o + 2); B.n += 3;
}

// a box standing on y0: its four walls (kind 1) up to the parapet band, the band and the flat roof (kind 2). ry turns it
// as three's rotation.y does: local (u, v) -> world (x + u cos + v sin, z - u sin + v cos)
function block(B, x, z, w, d, h, ry, y0, wall, roof, cell, band = 0.35) {
  const c = Math.cos(ry), s = Math.sin(ry), P = (u, v, y) => [x + u * c + v * s, y, z - u * s + v * c];
  const hu = w / 2, hv = d / 2, top = y0 + h, mid = Math.max(y0, top - band), bandC = mul(wall, 0.72);
  const corners = [[-hu, -hv], [hu, -hv], [hu, hv], [-hu, hv]];
  for (let k = 0; k < 4; k++) {
    const [u0, v0] = corners[k], [u1, v1] = corners[(k + 1) % 4], nu = v1 - v0, nv = -(u1 - u0), l = Math.hypot(nu, nv);
    // outward normal of edge (u0,v0)->(u1,v1) going round counter-clockwise in (u, v) is (dv, -du) / l
    const n = [(nu * c + nv * s) / l, 0, (-nu * s + nv * c) / l];
    const a = P(u0, v0, y0), b = P(u1, v1, y0), bm = P(u1, v1, mid), am = P(u0, v0, mid), bt = P(u1, v1, top), at = P(u0, v0, top);
    quad(B, [b, a, am, bm], n, wall, [cell[0], cell[1], 1]);
    if (band) quad(B, [bm, am, at, bt], n, bandC, [cell[0], cell[1], 2]);
  }
  quad(B, [P(-hu, hv, top), P(hu, hv, top), P(hu, -hv, top), P(-hu, -hv, top)], [0, 1, 0], roof, [cell[0], cell[1], 2]);
}

// a tree mass: a squashed pentagonal bipyramid, lit flat per face (10 faces)
function treeMass(B, x, y, z, r, h, col, cell, turn) {
  const ring = []; for (let k = 0; k < 5; k++) { const a = turn + k * Math.PI * 2 / 5; ring.push([x + Math.cos(a) * r, y + h * 0.45, z + Math.sin(a) * r]); }
  const top = [x, y + h, z], bot = [x, y + h * 0.08, z], dark = mul(col, 0.78);
  for (let k = 0; k < 5; k++) { const a = ring[k], b = ring[(k + 1) % 5]; tri(B, a, top, b, col, [cell[0], cell[1], 3]); tri(B, a, b, bot, dark, [cell[0], cell[1], 3]); }
}

// opt: { PX, PZ, zoneOf(i, j), height(x, z, zone), shoreZ, seaY, world, low }
export function horizonData(T, opt) {
  const { PX, PZ, zoneOf, height, shoreZ, seaY, world = 1, low = false } = opt;
  const ci = x => Math.round(x / PX), cj = z => Math.round(z / PZ), tiles = new Map(), stats = { lots: 0, facilities: 0, sheds: 0, trees: 0, ground: 0 };
  const tileOf = (x, z) => { const k = Math.floor(x / HZ.tile) + ',' + Math.floor(z / HZ.tile); let B = tiles.get(k); if (!B) tiles.set(k, B = tileBuf()); return B; };
  const X = HZ.ext.x, Z = [HZ.ext.z[0] + T.dz, shoreZ + 40];                 // the drawn land: the town's centre is at (0, T.dz)
  const zoneAt = (x, z) => zoneOf(ci(x), cj(z));

  // 1. the town: every lot, then the facilities (parks stay open ground under trees)
  for (const L of T.plan.lots) {
    if (!L.floors || L.open) continue;
    const x = L.x, z = L.z + T.dz, h = L.floors * HZ.floor, w = Math.max(2, L.w - 0.4), d = Math.max(2, L.d - 1.2), wall = hex(L.group ? '#E9D9B4' : ERA_WALL[L.band] || '#E4E1D8');
    block(tileOf(x, z), x, z, w, d, h, -L.a, 0, wall, mul(hex('#9E978A'), 0.95), [ci(x), cj(z)]); stats.lots++;
  }
  const parks = [];
  for (const f of T.plan.facilities) for (const q of f.pieces || [f]) {
    const x = q.x, z = q.z + T.dz, cell = [ci(x), cj(z)], B = tileOf(x, z);
    if (f.group === 'play') { parks.push({ x, z, w: q.w, d: q.d, a: q.a || 0 }); continue; }
    stats.facilities++;
    const wall = hex(GROUP_WALL[f.group] || '#E2DED4');
    if (f.name === 'town hall') { block(B, x, z, Math.min(q.w, 46), Math.min(q.d, 40), 14, -(q.a || 0), 0, wall, hex('#A39C8E'), cell, 0.6); continue; }
    if (q.w * q.d > 3000) {                                                           // a yard: a grid of sheds, tin roofs, gaps between
      const c = Math.cos(-(q.a || 0)), s = Math.sin(-(q.a || 0)), r = rng(childSeed(world, `hzshed${Math.round(x)},${Math.round(z)}`));
      for (let u = -q.w / 2 + 16; u < q.w / 2 - 12; u += 34) for (let v = -q.d / 2 + 12; v < q.d / 2 - 8; v += 26) {
        if (r.chance(0.25)) continue;
        const sx = x + u * c + v * s, sz = z - u * s + v * c;
        block(tileOf(sx, sz), sx, sz, r.range(18, 26), r.range(12, 18), r.range(5.5, 8.5), -(q.a || 0), 0, hex('#BDB6A8'), hex(r.pick(['#8E9AA3', '#9AA6A8', '#A0705A'])), [ci(sx), cj(sz)], 0); stats.sheds++;
      }
      continue;
    }
    block(B, x, z, Math.max(3, q.w - 2), Math.max(3, q.d - 2), (GROUP_FLOORS[f.group] || 2) * HZ.floor, -(q.a || 0), 0, wall, hex('#A39C8E'), cell);
  }

  // 2. tree masses: parks round their edges, the jungle thick, the fields in clumps
  const tree = (x, z, r, h, col, turn) => { const zn = zoneAt(x, z); if (zn === 'sea' || zn === 'beach') return; treeMass(tileOf(x, z), x, height(x, z, zn) - 0.3, z, r, h, col, [ci(x), cj(z)], turn); stats.trees++; };
  const GREENS = ['#4F7F45', '#5B8A4A', '#46753F', '#6A944E'].map(hex);
  for (const p of parks) {
    const r = rng(childSeed(world, `hzpark${Math.round(p.x)},${Math.round(p.z)}`)), c = Math.cos(-p.a), s = Math.sin(-p.a), step = low ? 18 : 11;
    for (const [hu, hv] of [[p.w / 2 - 3, p.d / 2 - 3]]) {
      const edge = (u, v) => tree(p.x + u * c + v * s, p.z - u * s + v * c, r.range(3, 4.8), r.range(7, 11), r.pick(GREENS), r.f() * 6);
      for (let u = -hu; u <= hu; u += step) { edge(u, -hv); edge(u, hv); }
      for (let v = -hv + step; v < hv; v += step) { edge(-hu, v); edge(hu, v); }
    }
  }
  const JG = ['#2F5E3B', '#3A6B40', '#2B5235', '#46784A'].map(hex), sp = low ? 32 : 23;
  for (let z = Z[0]; z < Z[1]; z += sp) for (let x = X[0]; x < X[1]; x += sp) {
    const zn = zoneAt(x, z); if (zn !== 'jungle' && zn !== 'country') continue;
    const r = rng(childSeed(world, `hzt${Math.round(x)},${Math.round(z)}`));
    if (zn === 'jungle') { if (r.chance(0.12)) continue; tree(x + r.range(-7, 7), z + r.range(-7, 7), r.range(8, 12.5), r.range(13, 22), r.pick(JG), r.f() * 6); continue; }   // big crowns: a canopy, not single trees
    // the fields: a clump on about one cell in twelve, three to six trees round a point, and lines along some field edges
    if (r.chance(low ? 0.05 : 0.1)) { const n = r.int(3, 6); for (let k = 0; k < n; k++) tree(x + r.range(-9, 9), z + r.range(-9, 9), r.range(3.5, 6), r.range(7, 12), r.pick(GREENS), r.f() * 6); }
  }

  // 3. the ground: a 20 m lattice per tile, coloured by zone (town dust, fields in patches, jungle floor, sand, the
  // channels), at the same heights the chunks build (towngen ground, the country and jungle swells and the hills)
  const N = HZ.cell, gcol = (x, z, y, zn) => {
    if (zn === 'town') return y < -0.3 ? hex('#5C8C98') : mul(hex('#CBC2A9'), 0.96 + 0.08 * Math.sin(x * 0.05) * Math.cos(z * 0.043));
    if (zn === 'beach') return hex('#E6D29A');
    if (zn === 'jungle') return mix(hex('#355F3E'), hex('#4F7A4C'), Math.min(1, y / 90));
    const fi = (Math.floor(x / 70) * 7 + Math.floor(z / 55) * 13) % FIELDS.length, f = FIELDS[fi < 0 ? fi + FIELDS.length : fi];
    return mix(hex(f), hex('#6F9258'), Math.min(1, y / 70));                      // the hills go darker green as they rise
  };
  for (let tx = Math.floor(X[0] / HZ.tile); tx * HZ.tile < X[1]; tx++) for (let tz = Math.floor(Z[0] / HZ.tile); tz * HZ.tile < Z[1]; tz++) {
    const x0 = Math.max(X[0], tx * HZ.tile), x1 = Math.min(X[1], (tx + 1) * HZ.tile), z0 = Math.max(Z[0], tz * HZ.tile), z1 = Math.min(Z[1], (tz + 1) * HZ.tile);
    if (x1 <= x0 || z1 <= z0) continue;
    const nx = Math.round((x1 - x0) / N) + 1, nz = Math.round((z1 - z0) / N) + 1, B = tileOf((x0 + x1) / 2, (z0 + z1) / 2), o = B.n;
    const Y = new Float32Array(nx * nz);
    for (let b = 0; b < nz; b++) for (let a = 0; a < nx; a++) { const x = x0 + (x1 - x0) * a / (nx - 1), z = z0 + (z1 - z0) * b / (nz - 1); Y[b * nx + a] = height(x, z, zoneAt(x, z)); }
    for (let b = 0; b < nz; b++) for (let a = 0; a < nx; a++) {
      const x = x0 + (x1 - x0) * a / (nx - 1), z = z0 + (z1 - z0) * b / (nz - 1), y = Y[b * nx + a];
      const yl = Y[b * nx + Math.max(0, a - 1)], yr = Y[b * nx + Math.min(nx - 1, a + 1)], yu = Y[Math.max(0, b - 1) * nx + a], yd = Y[Math.min(nz - 1, b + 1) * nx + a];
      const dx = (yr - yl) / ((Math.min(nx - 1, a + 1) - Math.max(0, a - 1)) * N || 1), dzv = (yd - yu) / ((Math.min(nz - 1, b + 1) - Math.max(0, b - 1)) * N || 1), l = Math.hypot(dx, 1, dzv);
      const c = gcol(x, z, y, zoneAt(x, z));
      B.pos.push(x, y - 0.08, z); B.nor.push(-dx / l, 1 / l, -dzv / l); B.col.push(c[0], c[1], c[2]); B.info.push(0, 0, 0);
    }
    for (let b = 0; b < nz - 1; b++) for (let a = 0; a < nx - 1; a++) { const k = o + b * nx + a; B.idx.push(k, k + nx, k + 1, k + 1, k + nx, k + nx + 1); }
    B.n += nx * nz; stats.ground += nx * nz;
  }

  // 4. the far sea: flat, under the moving near sea (nature.js makeSea), out past the far plane
  const sea = hex('#2B62A0');
  const SB = tileBuf(); tiles.set('sea', SB);
  for (let x = -4000; x < 4000; x += 1000) for (let z = shoreZ + 60; z < shoreZ + 2600; z += 1000)
    quad(SB, [[x, seaY - 0.25, z + 1000], [x + 1000, seaY - 0.25, z + 1000], [x + 1000, seaY - 0.25, z], [x, seaY - 0.25, z]], [0, 1, 0], sea, [0, 0, 0]);

  let verts = 0, tris = 0; for (const B of tiles.values()) { verts += B.n; tris += B.idx.length / 3; }
  return { tiles, stats: { ...stats, tiles: tiles.size, verts, tris } };
}

// the mask: one texel per chunk (i + 64, j + 64). 0 = the horizon draws there; 1 = a chunk is built, the horizon is gone.
// Rising values ease in over HZ.fadeIn seconds (the chunk dissolves in over its massing); a chunk dropped is 0 at once
export function makeMask(size = HZ.mask) {
  const data = new Uint8Array(size * size), val = new Float32Array(size * size), live = new Set(), H = size / 2;
  const at = (i, j) => { const a = i + H, b = j + H; return a < 0 || b < 0 || a >= size || b >= size ? -1 : b * size + a; };
  // built: iterable of [i, j]; returns true when the texture needs an upload
  function sync(built, dt) {
    const want = new Set(); for (const [i, j] of built) { const k = at(i, j); if (k >= 0) want.add(k); }
    let dirty = false;
    for (const k of live) if (!want.has(k)) { val[k] = 0; data[k] = 0; live.delete(k); dirty = true; }
    for (const k of want) { live.add(k); if (val[k] < 1) { val[k] = Math.min(1, val[k] + dt / HZ.fadeIn); data[k] = Math.round(val[k] * 255); dirty = true; } }
    return dirty;
  }
  return { data, size, sync, value: (i, j) => { const k = at(i, j); return k < 0 ? 0 : val[k]; } };
}

export function makeHorizon(THREE, shared, data, { PX, PZ }) {
  const mask = makeMask(), tex = new THREE.DataTexture(mask.data, mask.size, mask.size, THREE.RedFormat, THREE.UnsignedByteType);
  tex.minFilter = tex.magFilter = THREE.NearestFilter; tex.needsUpdate = true;
  const u = k => shared[k] || { value: k === 'uSun' ? new THREE.Vector3(0.3, 0.8, 0.3) : k.endsWith('Col') || k === 'uAirSun' ? new THREE.Color() : 0 };
  const uniforms = { uMask: { value: tex }, uCell: { value: new THREE.Vector2(PX, PZ) } };
  for (const k of ['uHaze', 'uHazeNear', 'uHazeFar', 'uCam', 'uAir', 'uAirKeep', 'uAirY', 'uAirSun', 'uHazeCol', 'uSun', 'uNight']) uniforms[k] = u(k);
  if (!shared.uAir) uniforms.uAir = { value: new THREE.Vector4() };
  const mat = new THREE.ShaderMaterial({ uniforms,
    vertexShader: `attribute vec3 aInfo; varying vec3 vW; varying vec3 vN; varying vec3 vC; varying vec3 vI;
      void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vN = normal; vC = color; vI = aInfo; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `uniform sampler2D uMask; uniform vec2 uCell; uniform float uHaze, uHazeNear, uHazeFar, uAirKeep, uAirY, uNight; uniform vec3 uCam, uAirSun, uHazeCol, uSun; uniform vec4 uAir;
      varying vec3 vW; varying vec3 vN; varying vec3 vC; varying vec3 vI;
      float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
      void main(){
        vec2 cell = vI.z < 0.5 ? floor(vW.xz / uCell + 0.5) : floor(vI.xy + 0.5);
        ivec2 t = ivec2(cell) + ivec2(${HZ.mask / 2});
        if (t.x >= 0 && t.y >= 0 && t.x < ${HZ.mask} && t.y < ${HZ.mask}) { float m = texelFetch(uMask, t, 0).r; if (m > 0.0 && m >= h(gl_FragCoord.xy) * 0.999) discard; }
        vec3 n = normalize(vN), c = vC;
        float lit = 0.6 + 0.4 * max(0.0, dot(n, normalize(uSun)));
        float win = 0.0;
        if (vI.z > 0.5 && vI.z < 1.5) {                                     // walls: a band of windows on every floor
          float fy = fract(vW.y / ${HZ.floor.toFixed(2)}), bay = fract((vW.x + vW.z) / 2.4);
          win = step(0.38, fy) * step(fy, 0.78) * step(bay, 0.55);
          c *= 1.0 - 0.28 * win;
        }
        c *= lit * mix(1.0, 0.32, uNight);
        // the air (look.js air()), the far wall pushed out to the far plane, and a silhouette always kept
        vec3 v = vW - uCam; float d = length(v), dy = v.y, k = uAir.z, h0 = uCam.y - uAirY;
        float fog = uAir.y * exp(-k * h0) * (abs(k * dy) > 1e-3 ? (1.0 - exp(-k * dy)) / (k * dy) : 1.0) * d;
        vec3 T = exp(-(d * uAir.x * vec3(0.5, 0.72, 1.0) + fog) * uAir.w);
        float s = max(dot(v / max(d, 1e-3), normalize(uSun)), 0.0);
        vec3 inC = uHazeCol + uAirSun * (pow(s, 24.0) * 0.35 + pow(s, 6.0) * 0.12);
        float wall = uHaze * smoothstep(uHazeNear, uHazeFar, d);
        vec3 Tt = max(T * (1.0 - wall), vec3(uAirKeep * 0.75));
        vec3 o = c * Tt + mix(inC, uHazeCol, wall) * (1.0 - Tt);
        // after dark some windows are lit, and a lit window shows through the haze
        if (win > 0.0 && uNight > 0.05) { vec2 id = floor(vec2((vW.x + vW.z) / 2.4, vW.y / ${HZ.floor.toFixed(2)})) + cell * 31.0; o = mix(o, vec3(1.0, 0.8, 0.45), step(0.62, h(id)) * uNight * 0.85); }
        gl_FragColor = vec4(o, 1.0);
      }`,
    vertexColors: true });
  const group = new THREE.Group(); group.name = 'horizon';
  for (const [key, B] of data.tiles) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(B.pos), 3));
    g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(B.nor), 3));
    g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(B.col), 3));
    g.setAttribute('aInfo', new THREE.BufferAttribute(new Float32Array(B.info), 3));
    g.setIndex(new THREE.BufferAttribute(B.n > 65535 ? new Uint32Array(B.idx) : new Uint16Array(B.idx), 1));
    g.computeBoundingSphere(); g.computeBoundingBox();
    const m = new THREE.Mesh(g, mat); m.name = 'horizon:' + key; m.matrixAutoUpdate = false; group.add(m);
  }
  // chunks: the map of built chunks (main.js), each { p: { i, j } }; call every frame
  function sync(chunks, dt) {
    const built = []; for (const c of chunks.values()) built.push([c.p.i, c.p.j]);
    if (mask.sync(built, dt)) tex.needsUpdate = true;
  }
  return { group, sync, mask, material: mat, meshes: group.children };
}
