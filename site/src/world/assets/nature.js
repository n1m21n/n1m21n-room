// Nature assets, round 2 of the vet (design/VET.md): rocks, boats, fields. Same contract as cafe.js / street.js.
// Fields are big (up to ~20 x 30 m), so they are a few fused meshes, never one mesh per plant.
import * as THREE from 'three';
import { box, cyl, ball, at, geoPart, canvasTex } from '../parts.js';
import { rng } from '../seed.js';
import { rod, tube, lathe, fuse, inkFor } from './kit.js';

const H = (r, hero, f) => (r ? f(r) : hero);
const sheet = (geo, color, o) => { const m = geoPart(geo, color, { ...o, own: true }); m.material.side = THREE.DoubleSide; return m; };
export const natureLook = () => ({});

// ------------------------------------------------------------------------------------------------ rock
// a faceted boulder: a subdivided icosahedron pushed about by seeded noise, flattened, flat-shaded facets
function boulderGeo(r, R, flat = 0.6) {
  let g = new THREE.IcosahedronGeometry(R, 1); g = g.toNonIndexed();
  const p = g.attributes.position, off = new Map(), v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i); const k = v.toArray().map(x => x.toFixed(3)).join();
    if (!off.has(k)) off.set(k, r.range(0.72, 1.12));
    v.multiplyScalar(off.get(k)); v.y = v.y * flat; if (v.y < -R * 0.15) v.y = -R * 0.15 + (v.y + R * 0.15) * 0.2;   // a flat-ish bottom sunk in the ground
    p.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals();                                       // non-indexed: one normal per face = facets
  g.translate(0, R * 0.15 * flat, 0);
  return g;
}
const STONE = [['#8C8577', '#6E6A60'], ['#A39E93', '#7F7A70'], ['#6E6A78', '#4F4B5A'], ['#B0A18A', '#8A7C66'], ['#7A7F86', '#5A5F66']];

// ------------------------------------------------------------------------------------------------ boat hull
// A lofted hull: stations along the length, each a U section from keel to gunwale. Stern transom at -z, bow at +z.
// half-beam and sheer vary along the length; returns { outer, inner, sheer(side) -> points along the gunwale }.
function hullGeo(Lh, B, Dh, bowRise, sternW) {
  const NS = 22, NU = 12, outer = [], inner = [], idx = [];
  const beam = t => t < 0.42 ? B * (sternW + (1 - sternW) * Math.sin(t / 0.42 * Math.PI / 2)) : B * Math.pow(Math.max(0, 1 - ((t - 0.42) / 0.58) ** 2), 0.62);
  const sheer = t => Dh + bowRise * Math.pow(Math.max(0, (t - 0.55) / 0.45), 2) + 0.06 * Math.pow(Math.max(0, (0.3 - t) / 0.3), 2);
  const keel = t => 0.04 + 0.12 * Math.pow(Math.max(0, (t - 0.7) / 0.3), 2);      // the keel line lifts toward the bow
  const pt = (t, u, th = 0) => {
    const b = Math.max(0.002, beam(t) - th), s = sheer(t), k = keel(t) + th;
    const y = s - (s - k) * Math.pow(Math.max(0, 1 - Math.abs(u) ** 2.2), 0.75);
    return [b * u, y, (t - 0.5) * Lh];
  };
  for (let i = 0; i <= NS; i++) for (let j = 0; j <= NU; j++) { const t = i / NS, u = -1 + 2 * j / NU; outer.push(...pt(t, u)); inner.push(...pt(t, u, 0.035)); }
  for (let i = 0; i < NS; i++) for (let j = 0; j < NU; j++) { const a = i * (NU + 1) + j, b = a + NU + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
  const mk = (arr, flip) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(arr, 3)); g.setIndex(flip ? idx.slice().reverse() : idx); g.computeVertexNormals(); return g; };
  // the transom: a flat board closing the stern
  const tr = new THREE.Shape(); for (let j = 0; j <= NU; j++) { const [x, y] = pt(0, -1 + 2 * j / NU); j ? tr.lineTo(x, y) : tr.moveTo(x, y); }
  const transom = new THREE.ShapeGeometry(tr).translate(0, 0, -Lh / 2);
  const rail = side => Array.from({ length: NS + 1 }, (_, i) => new THREE.Vector3(...pt(i / NS, side)));
  return { outer: mk(outer, false), inner: mk(inner, true), transom, rail, pt, beam, sheer };
}

// ------------------------------------------------------------------------------------------------ field textures
const CROPTEX = new Map();
function cropTex(kind) {
  if (CROPTEX.has(kind)) return CROPTEX.get(kind);
  const C = { wheat: ['#8A6A2E', '#D9B45A', '#F0D27A'], green: ['#2E6A34', '#5E9E44', '#8FC860'], stubble: ['#8A6A3E', '#C9A24A', '#E0C070'] }[kind];
  const t = canvasTex(256, 256, (g, w, h) => {
    const gr = g.createLinearGradient(0, h, 0, 0); gr.addColorStop(0, C[0]); gr.addColorStop(0.55, C[1]); gr.addColorStop(1, C[2]);
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(40,30,10,0.25)'; g.lineWidth = 1.5;
    for (let x = 0; x < w; x += 9) { g.beginPath(); g.moveTo(x, h); g.lineTo(x + 3, h * 0.2); g.stroke(); }
    if (kind === 'wheat') { g.fillStyle = 'rgba(120,80,20,0.5)'; for (let x = 4; x < w; x += 9) for (let y = 8; y < h * 0.3; y += 7) g.fillRect(x + (y % 14 ? 2 : -1), y, 3, 4); }
  });
  t.flipY = false; CROPTEX.set(kind, t); return t;
}
// a row of standing crop: one sheet with a jagged top (stalk tips), running along z, base on y = 0
function fringeGeo(len, hLo, hHi, step, r, wave = null) {
  const top = [];                                            // the jagged outline, left to right
  for (let x = 0; x <= len; x += step) { const m = wave ? wave(x) : 1; top.push(x, r.range(hLo, hHi) * 0.82 * m, Math.min(len, x + step / 2), r.range(hLo, hHi) * m); }
  top.push(len, 0);
  // a strip of quads from the base to the outline: no polygon triangulation (that took tens of ms a field)
  const n = top.length / 2, pos = new Float32Array(n * 6), nor = new Float32Array(n * 6), uv = new Float32Array(n * 4), idx = [];
  for (let i = 0; i < n; i++) {
    const x = top[i * 2], y = top[i * 2 + 1];
    pos.set([x, 0, 0, x, y, 0], i * 6); nor.set([0, 0, 1, 0, 0, 1], i * 6); uv.set([x * 0.7, 1, x * 0.7, 1 - y / (hHi * 1.05)], i * 4);
    if (i) { const k = i * 2; idx.push(k - 2, k, k + 1, k - 2, k + 1, k - 1); }
  }
  const g = new THREE.BufferGeometry(); g.setIndex(idx);
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return g.rotateY(-Math.PI / 2).translate(0, 0, -len / 2);
}
// soil ridges across the field: a soft surface with a bump per row; rows wobble a little along z and the soil heaves, so it reads as earth, not planks
function ridgesGeo(w, d, rows, amp, r) {
  const nx = rows * 6, nz = Math.max(8, Math.round(d * 3)), g = new THREE.PlaneGeometry(w, d, nx, nz).rotateX(-Math.PI / 2), p = g.attributes.position;
  const ph = [r.range(0, 6), r.range(0, 6), r.range(0, 6)], wob = r.range(0.03, 0.07);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i), edge = Math.abs(x) > w / 2 - 1e-4;
    const xs = edge ? x : x + Math.sin(z * 0.9 + ph[0]) * wob;
    const u = (xs + w / 2) / w * rows, bump = 0.5 - 0.5 * Math.cos(u * Math.PI * 2);
    const heave = 0.025 * Math.sin(x * 1.3 + ph[1]) * Math.sin(z * 1.1 + ph[2]);
    p.setXYZ(i, xs, 0.05 + amp * bump * r.range(0.8, 1.1) + heave, z);
  }
  g.computeVertexNormals(); return g;
}
export const NATURE = {
  // ------------------------------------------------------------------ rock
  rock: {
    label: 'rocks', size: s => [s.size * 2.6, s.size * 2.2, s.size * 0.85],
    spec: (r) => ({ size: H(r, 1.0, r => r.range(0.5, 1.6)), stone: H(r, 0, r => r.int(0, STONE.length - 1)), n: H(r, 3, r => r.int(0, 4)), lichen: H(r, true, r => r.chance(0.6)), seed: H(r, 4, r => r.int(1, 999)) }),
    make(s) {
      const g = new THREE.Group(), r = rng(s.seed), [c, c2] = STONE[s.stone], S = s.size;
      g.add(geoPart(boulderGeo(r, S, 0.75), c, { ink: inkFor(S), mat: 'plaster', matAmt: 0.5 }));
      const small = fuse(), pebbles = fuse(), lichen = fuse();
      for (let k = 0; k < s.n; k++) { const a = r.range(0, 6.3), d = S * r.range(0.95, 1.2), R = S * r.range(0.25, 0.5); small.add(boulderGeo(r, R, 0.7), [Math.cos(a) * d, 0, Math.sin(a) * d * 0.8], [0, r.range(0, 6), 0]); }
      for (let k = 0; k < 9; k++) { const a = r.range(0, 6.3), d = S * r.range(1.0, 1.35); pebbles.add(new THREE.IcosahedronGeometry(S * r.range(0.04, 0.08), 0), [Math.cos(a) * d, S * 0.02, Math.sin(a) * d * 0.85], [r.f(), r.f(), r.f()], [1, 0.6, 1]); }
      if (small.count) g.add(small.mesh(c2, { ink: inkFor(S * 0.3), mat: 'plaster', matAmt: 0.5 }));
      g.add(pebbles.mesh(c2, { mat: 'stone', ink: false }));
      if (s.lichen) {                                                            // lichen / moss patches on the top facets
        for (let k = 0; k < 7; k++) { const a = r.range(0, 6.3), d = S * r.range(0, 0.45); lichen.add(new THREE.CircleGeometry(S * r.range(0.07, 0.15), 7).rotateX(-Math.PI / 2), [Math.cos(a) * d, S * 0.66 + 0.005, Math.sin(a) * d], [r.range(-0.3, 0.3), 0, r.range(-0.3, 0.3)]); }
        g.add(lichen.mesh(r.pick(['#9FBF5A', '#C8C86A', '#7FA050']), { mat: 'leaf', ink: false }));
      }
      // facets are random, so fit the finished cluster to its promised footprint and height
      const b = new THREE.Box3().setFromObject(g), sz = b.getSize(new THREE.Vector3()), [W, D, Hh] = NATURE.rock.size(s);
      g.scale.set(W / sz.x, Hh / sz.y, D / sz.z); g.position.set(-(b.min.x + b.max.x) / 2 * W / sz.x, -b.min.y * Hh / sz.y, -(b.min.z + b.max.z) / 2 * D / sz.z);
      const w = new THREE.Group(); w.add(g); return w;
    },
  },
  // ------------------------------------------------------------------ boat
  boat: {
    label: 'boat', size: s => [s.B * 2 + 0.07, s.L + (s.kind === 'motor' ? 1.46 : 0.78), s.kind === 'motor' ? Math.max(s.D + s.rise + 0.045, s.D + 0.52) : s.D + s.rise + 0.045],
    spec: (r) => {
      const kind = H(r, 'row', r => r.weighted({ row: 3, motor: 2 }));
      return { kind, L: H(r, 4.2, r => r.range(3.4, 5.4)), B: H(r, 0.72, r => r.range(0.62, 0.85)), D: H(r, 0.62, r => r.range(0.55, 0.7)), rise: H(r, 0.25, r => r.range(0.12, 0.35)),
        hull: H(r, '#2E3BDB', r => r.pick(['#2E3BDB', '#E8263F', '#3FC1B0', '#F4D35E', '#FBF8E8', '#1F7A5C', '#F2643A'])), inside: H(r, '#D9B47A', r => r.pick(['#D9B47A', '#C8A06A', '#FBF8E8', '#9AC4D8'])),
        stripe: H(r, '#FBF8E8', r => r.pick(['#FBF8E8', '#E8263F', '#F4D35E', '#141026'])), bottom: H(r, '#8A2A2A', r => r.pick(['#8A2A2A', '#141026', '#2A5A4A'])), seed: H(r, 2, r => r.int(1, 999)) };
    },
    make(s) {
      const g = new THREE.Group(), h = hullGeo(s.L, s.B, s.D, s.rise, 0.62), r = rng(s.seed);
      g.add(sheet(h.outer, s.hull, { mat: 'paint', ink: 0.01 }));
      g.add(sheet(h.inner, s.inside, { mat: 'wood', ink: false }));
      g.add(sheet(h.transom, s.hull, { mat: 'paint', ink: 0.006 }));
      // antifouling below the waterline: the outer hull again, clipped low, a hair bigger
      const af = h.outer.clone(), p = af.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i); if (y > 0.2) p.setY(i, 0.2); p.setX(i, p.getX(i) * 1.012); } af.computeVertexNormals();
      g.add(sheet(af, s.bottom, { mat: 'paint', ink: false }));
      for (const side of [-1, 1]) {
        const rail = h.rail(side);
        g.add(tube(rail.map(v => v.clone().add(new THREE.Vector3(side * 0.012, 0.012, 0))), 0.022, s.stripe === '#141026' ? '#FBF8E8' : s.stripe, { mat: 'wood', ink: 0.004 }));   // gunwale
        g.add(tube(rail.map(v => v.clone().add(new THREE.Vector3(side * 0.006, -0.09, 0))), 0.012, s.stripe, { mat: 'paint', ink: false }));                                                 // painted stripe
      }
      g.add(tube([[0, 0.02, -s.L / 2], [0, 0.0, 0], [0, 0.06, s.L * 0.4], [0, h.sheer(1) + 0.02, s.L / 2 + 0.02]], 0.022, s.bottom, { mat: 'paint', ink: 0.004 }));   // keel and stem
      // thwarts (seats) and floorboards
      const seats = fuse(), floor = fuse();
      for (const t of [0.18, 0.48, 0.74]) { const b = h.beam(t) - 0.03, y = h.sheer(t) - 0.17; seats.box(b * 2 - 0.04, 0.03, 0.2, [0, y, (t - 0.5) * s.L]); }
      for (let k = -2; k <= 2; k++) floor.box(0.08, 0.02, s.L * 0.6, [k * 0.11, 0.1, -s.L * 0.05]);
      g.add(seats.mesh(s.inside === '#FBF8E8' ? '#C8A06A' : '#FBF8E8', { mat: 'wood', ink: 0.003 }));
      g.add(floor.mesh('#A8784A', { mat: 'wood', ink: false }));
      g.add(at(geoPart(new THREE.TorusGeometry(0.035, 0.008, 6, 12), '#9AA3B5', { mat: 'metal', ink: false }), 0, h.sheer(1) - 0.05, s.L / 2 + 0.02));   // bow ring
      // a mooring rope from the bow ring, coiled on the sand
      g.add(tube([[0, h.sheer(1) - 0.05, s.L / 2 + 0.03], [0.1, 0.4, s.L / 2 + 0.35], [0.25, 0.03, s.L / 2 + 0.7], [0.55, 0.02, s.L / 2 + 0.75]], 0.012, '#C8A06A', { mat: 'wood', ink: false }));
      if (s.kind === 'row') {                                                       // two oars resting across the thwarts
        for (const side of [-1, 1]) {
          const a = [side * 0.25, h.sheer(0.4) - 0.1, -s.L * 0.35], b = [side * 0.32, h.sheer(0.6) - 0.08, s.L * 0.3];
          g.add(rod(a, b, 0.018, 0.018, '#D9B47A', { mat: 'wood', ink: 0.003 }));
          const bl = at(box(0.13, 0.012, 0.5, '#D9B47A', { mat: 'wood', ink: 0.003 }), b[0] + side * 0.01, b[1] + 0.01, b[2] + 0.25); g.add(bl);
          g.add(at(box(0.135, 0.014, 0.12, s.hull, { mat: 'paint', ink: false }), b[0] + side * 0.01, b[1] + 0.012, b[2] + 0.44));    // painted blade tip
          g.add(at(cyl(0.012, 0.012, 0.1, '#5A5466', { mat: 'metal', ink: false }, 6), side * (h.beam(0.45) + 0.0), h.sheer(0.45) + 0.05, (0.45 - 0.5) * s.L));   // rowlock
        }
      } else {                                                                      // an outboard on the transom, a fuel can
        const ob = new THREE.Group();
        ob.add(at(box(0.3, 0.3, 0.4, '#141026', { mat: 'plastic', ink: 0.005 }), 0, 0.2, -0.12));
        ob.add(at(box(0.31, 0.04, 0.41, '#E8263F', { mat: 'plastic', ink: false }), 0, 0.2, -0.12));
        ob.add(at(box(0.08, 0.65, 0.12, '#2A2A35', { mat: 'metal', ink: 0.003 }), 0, -0.3, -0.12));
        ob.add(rod([0, 0.15, 0.05], [0, 0.22, 0.55], 0.015, 0.015, '#2A2A35', { mat: 'wood', ink: false }));                   // tiller
        ob.rotation.x = 1.1;                                                     // tilted up, as it sits on a beached boat
        g.add(at(ob, 0, h.sheer(0) + 0.0, -s.L / 2 - 0.05));
        g.add(at(box(0.25, 0.3, 0.18, '#E8263F', { mat: 'plastic', ink: 0.004 }), 0.15, 0.26, -s.L * 0.3));
      }
      // tipped a little on the sand
      g.rotation.z = r.range(-0.06, 0.06);
      return g;
    },
  },
  // ------------------------------------------------------------------ field
  field: {
    label: 'field', size: s => [s.w + 1.0, s.d + 1.0, { wheat: 1.12, green: 0.5, cabbage: 0.42, fallow: 0.42, stubble: 1.33 }[s.crop]],
    spec: (r) => ({ crop: H(r, 'wheat', r => r.pick(['wheat', 'green', 'cabbage', 'fallow', 'stubble'])), w: H(r, 6, r => r.range(4, 8)), d: H(r, 5, r => r.range(4, 7)), soil: H(r, '#7A5E3E', r => r.pick(['#7A5E3E', '#6B4E34', '#8A6A46'])), seed: H(r, 9, r => r.int(1, 999)) }),
    make(s) {
      const g = new THREE.Group(), r = rng(s.seed), { w, d } = s, crop = s.crop;
      const pitch = crop === 'cabbage' ? 0.7 : crop === 'fallow' ? 0.5 : 0.38, rows = Math.max(2, Math.floor(w / pitch));
      // the grass margin: a flat ragged-edged turf, not a slab
      const turf = new THREE.Shape(), W2 = w / 2 + 0.5, D2 = d / 2 + 0.5, per = [];
      for (let k = 0; k < 48; k++) { const t = k / 48, side = Math.floor(t * 4), f = t * 4 - side, q = r.range(-0.18, 0.12);
        per.push(side === 0 ? [-W2 + f * 2 * W2, -D2 - q] : side === 1 ? [W2 + q, -D2 + f * 2 * D2] : side === 2 ? [W2 - f * 2 * W2, D2 + q] : [-W2 - q, D2 - f * 2 * D2]); }
      turf.moveTo(...per[0]); for (const v of per.slice(1)) turf.lineTo(...v); turf.closePath();
      g.add(at(sheet(new THREE.ShapeGeometry(turf).rotateX(-Math.PI / 2), '#6FA050', { mat: 'leaf', ink: false }), 0, 0.02, 0));
      g.add(at(geoPart(ridgesGeo(w, d, rows, crop === 'fallow' ? 0.12 : 0.08, r), s.soil, { mat: 'plaster', ink: 0.006 }), 0, 0.0, 0));
      const margin = fuse(), flw = fuse();                                                                          // margin grass in clumps, with gaps, and a few wildflowers
      for (let k = 0; k < 4; k++) { const len = k < 2 ? w + 0.8 : d + 0.8;
        for (let a = 0; a < len - 0.3;) { const run = r.range(0.4, 1.4); if (r.chance(0.7)) { const geo = fringeGeo(Math.min(run, len - a), 0.08, r.range(0.18, 0.32), 0.07, r); const c = a + run / 2 - len / 2;
            if (k < 2) margin.add(geo.rotateY(Math.PI / 2), [c, 0.03, (k ? 1 : -1) * (d / 2 + r.range(0.2, 0.4))]); else margin.add(geo, [(k === 3 ? 1 : -1) * (w / 2 + r.range(0.2, 0.4)), 0.03, c]); }
          a += run + r.range(0.05, 0.4); } }
      g.add(sheet(margin.geometry(), '#ffffff', { map: cropTex('green'), mat: 'leaf', ink: false }));
      for (let k = 0; k < 24; k++) { const e = r.int(0, 3), t = r.range(-0.5, 0.5); flw.ball(0.035, e < 2 ? [t * w, r.range(0.25, 0.38), (e ? 1 : -1) * (d / 2 + 0.3)] : [(e === 3 ? 1 : -1) * (w / 2 + 0.3), r.range(0.25, 0.38), t * d], [1, 0.7, 1], 6); }
      g.add(flw.mesh(r.pick(['#E8263F', '#F4D35E', '#FBF8E8', '#B8B5F0']), { ink: false, unlit: true }));
      const xs = k => -w / 2 + (k + 0.5) * w / rows;
      if (crop === 'wheat' || crop === 'green' || crop === 'stubble') {
        const [lo, hi] = { wheat: [0.68, 0.9], green: [0.25, 0.38], stubble: [0.06, 0.11] }[crop];
        const A = fuse(), B = fuse();
        const head = crop === 'stubble' ? 0.2 : 0.7, L = d - head * 2, tram = r.int(5, 7), ph = r.range(0, 6);     // a bare headland at each end; tramline gaps every few rows
        for (let k = 0; k < rows; k++) {
          if (crop !== 'stubble' && k % tram === tram - 1) continue;
          const edgeM = k === 0 || k === rows - 1 ? 0.78 : 1, rowM = edgeM * r.range(0.9, 1.05);
          const wave = x => rowM * (1 + 0.12 * Math.sin(x * 0.8 + k * 0.5 + ph)) * Math.min(1, 0.55 + Math.min(x, L - x) * 1.5);   // rolling top, shorter at the row ends
          (k % 2 ? A : B).add(fringeGeo(L, lo, hi, Math.max(crop === 'wheat' ? 0.05 : 0.06, d / 120), r, wave), [xs(k) - 0.05, 0.1, 0]);
          (k % 2 ? B : A).add(fringeGeo(L, lo * 0.9, hi * 0.95, Math.max(0.06, d / 120), r, wave), [xs(k) + 0.05, 0.1, 0]);
        }
        const tex = cropTex(crop); g.userData.sway = hi; g.userData.swayK = crop === 'stubble' ? 0 : 1.8;   // plan 13 wind: the crop leans and waves (parts.js swayAttr)
        g.add(sheet(A.geometry(), '#ffffff', { map: tex, mat: 'leaf', ink: false }));   // no outline: on blades this thin the ink hull showed as black shards at eye level (2026-12-07)
        g.add(sheet(B.geometry(), '#ffffff', { map: tex, mat: 'leaf', ink: false, shade: 0.7 }));
        if (crop === 'stubble') {                                                    // round hay bales
          const bales = fuse(), ends = fuse();
          const R = 0.6, spots = [];                                                // bales sit on the stubble, spread apart
          for (let k = 0, n = Math.max(1, Math.round(w * d / 14)), tries = 0; k < n && tries < 60; tries++) {
            const x = r.range(-w / 2 + 0.8, w / 2 - 0.8), z = r.range(-d / 2 + 0.8, d / 2 - 0.8);
            if (spots.some(([a, b]) => Math.hypot(a - x, b - z) < 1.8)) continue; spots.push([x, z]); k++;
            const ry = r.range(0, 6.3), y = R + 0.1;
            bales.add(new THREE.CylinderGeometry(R, R, 1.2, 18).rotateZ(Math.PI / 2), [x, y, z], [0, ry, 0]);
            for (const sd of [-1, 1]) ends.add(new THREE.CircleGeometry(R * 0.85, 16).rotateY(sd * Math.PI / 2).translate(sd * 0.605, 0, 0), [x, y, z], [0, ry, 0]);
          }
          g.add(bales.mesh('#D9B45A', { mat: 'fabric', ink: 0.006 }));
          g.add(ends.mesh('#C9A24A', { mat: 'fabric', matScale: 4, ink: false }));
        }
      } else if (crop === 'cabbage') {                                               // rosettes on the ridge tops: outer leaves and a pale heart
        const leaves = fuse(), hearts = fuse(), leaf = new THREE.SphereGeometry(0.2, 8, 5, 0, Math.PI * 2, 0, Math.PI / 2), heart = new THREE.SphereGeometry(0.11, 7, 6);   // one shape each, placed many times
        for (let k = 0; k < rows; k++) for (let z = -d / 2 + 0.3; z < d / 2 - 0.2; z += 0.45) {
          const x = xs(k) + r.jitter(0.04), zz = z + r.jitter(0.05);
          leaves.add(leaf, [x, 0.14, zz], [0, r.range(0, 6), 0], [1, 0.55, 1]);
          hearts.add(heart, [x, 0.2, zz], [0, 0, 0], [1, 0.85, 1]);
        }
        g.add(leaves.mesh('#3F8A4A', { mat: 'leaf', ink: 0.004 }));
        g.add(hearts.mesh('#A8D47A', { mat: 'leaf', ink: 0.003 }));
      } else {                                                                       // fallow: clods on the turned soil
        const clods = fuse(), clod = new THREE.IcosahedronGeometry(1, 0);
        for (let k = 0; k < rows * 10; k++) { const R = r.range(0.05, 0.11); clods.add(clod, [r.range(-w / 2, w / 2), 0.17, r.range(-d / 2, d / 2)], [r.f(), r.f(), r.f()], [R, R * 0.6, R]); }
        g.add(clods.mesh(s.soil, { mat: 'plaster', ink: 0.003 }));
      }
      return g;
    },
  },
};
export function natureAsset(k, r, fix = {}) { const a = NATURE[k]; return a.make({ ...a.spec(r.child('spec'), {}), ...fix }, {}); }
