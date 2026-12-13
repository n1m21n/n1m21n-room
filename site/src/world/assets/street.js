// Street assets, round 2 of the vet (design/VET.md): lamp, bench, fruit stall and the fruit it sells. Same contract
// as cafe.js: { label, size(s), spec(r, L), make(s, L) }; spec(null, L) is the hero, spec(rng, L) a seeded variant.
// L is the street's look (iron colour, bench wood), shared by one street's furniture.
import * as THREE from 'three';
import { box, cyl, ball, at, geoPart, due } from '../parts.js';
import { rng } from '../seed.js';
import { PAL } from '../../textures.js';
import { rod, tube, lathe, slab, ring, glassOf, fuse, inkFor, letterTex, stripeTex, unitHull } from './kit.js';

const MET = { mat: 'metal', matAxis: 'y' }, WOOD = { mat: 'wood' }, FAB = { mat: 'fabric' };
const H = (r, hero, f) => (r ? f(r) : hero);
const sheet = (geo, color, o) => { const m = geoPart(geo, color, { ...o, own: true }); m.material.side = THREE.DoubleSide; return m; };
const WARM = '#F6E27A';

export const STREET_HERO_LOOK = { iron: '#1F3B33', wood: '#C8853D', woodD: '#6B3A26', concrete: '#B8B2A6' };
export function streetLook(r) {
  if (!r) return STREET_HERO_LOOK;
  return { iron: r.pick(['#1F3B33', '#141026', '#2A2A35', '#3A2F5A', '#5A2A2A']), wood: r.pick(['#C8853D', '#A8673F', '#D49A62', '#8A5A3C']), woodD: '#6B3A26', concrete: r.pick(['#B8B2A6', '#A9A49A', '#C4BEB2']) };
}

// ------------------------------------------------------------------------------------------------ fruit
// Each fruit is a real shape (a lathe or an ellipsoid with its own profile), so a heap reads as apples, not balls.
// FRUIT[k].geo(r) -> geometry sitting on y = 0; .col its colours; .r its radius for packing.
const lat = (pts, seg = 12) => new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(Math.max(0.0004, x), y)), seg);
export const FRUIT = {
  apple: { r: 0.038, col: ['#C8203A', '#E0362F', '#8FBF3A', '#D8452E'], geo: () => lat([[0, 0.006], [0.018, 0.002], [0.034, 0.014], [0.039, 0.036], [0.034, 0.058], [0.02, 0.068], [0.008, 0.062], [0, 0.058]]) },
  orange: { r: 0.04, col: ['#F28A1E', '#F59A2A'], geo: () => new THREE.SphereGeometry(0.04, 12, 9).scale(1, 0.92, 1).translate(0, 0.037, 0) },
  lemon: { r: 0.032, col: ['#F4D84A', '#EBD03A'], geo: () => lat([[0, 0], [0.006, 0.004], [0.024, 0.016], [0.03, 0.04], [0.024, 0.064], [0.006, 0.076], [0, 0.08]], 10).rotateZ(Math.PI / 2).translate(0.04, 0.03, 0) },
  mango: { r: 0.045, col: ['#F2B035', '#E8902A', '#C8C83A'], geo: () => new THREE.SphereGeometry(0.045, 12, 9).scale(1.35, 0.85, 0.95).translate(0, 0.038, 0) },
  melon: { r: 0.12, col: ['#2E7A3A'], map: () => stripeTex('#2E7A3A', '#7FBF5A', 16), geo: () => new THREE.SphereGeometry(0.12, 16, 12).rotateZ(Math.PI / 2).scale(1.3, 0.9, 1).translate(0, 0.105, 0) },
  pepper: { r: 0.035, col: ['#E0362F', '#F4C430', '#3F9A3A'], geo: () => lat([[0, 0.004], [0.022, 0], [0.034, 0.02], [0.036, 0.05], [0.028, 0.072], [0, 0.078]], 8) },
  tomato: { r: 0.033, col: ['#D8302A', '#E8452E'], geo: () => new THREE.SphereGeometry(0.033, 12, 8).scale(1, 0.8, 1).translate(0, 0.026, 0) },
};
// a banana bunch: 5-7 curved fingers from a crown, lying on its back
function bananaBunch(r, f, p = [0, 0, 0], ry = 0) {
  const n = r.int(5, 7), crown = new THREE.Vector3(...p);
  for (let i = 0; i < n; i++) {
    const a = (i - (n - 1) / 2) * 0.16 + ry, len = r.range(0.16, 0.19);
    const dir = new THREE.Vector3(Math.sin(a), 0, Math.cos(a));
    const pts = [0, 0.33, 0.66, 1].map(t => crown.clone().addScaledVector(dir, t * len).add(new THREE.Vector3(0, 0.018 + Math.sin(t * Math.PI) * 0.035 + (i % 2) * 0.012, 0)));
    f.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 8, 0.0165, 6, false));
  }
}
// a grape bunch: a cone of small berries
function grapeBunch(r, f, p = [0, 0, 0]) {
  for (let k = 0; k < 26; k++) { const t = k / 26, rad = 0.045 * (1 - t * 0.75), a = k * 2.4; f.ball(0.012, [p[0] + Math.cos(a) * rad * r.range(0.5, 1), p[1] + 0.012 + r.range(0, 0.02), p[2] + Math.sin(a) * rad + t * 0.1 - 0.04], [1, 1, 1], 7); }
}
// a heap of one fruit filling w x d: a packed bottom layer, a smaller layer on top, a few on the peak
const FGEO = new Map();
export function fruitHeap(kind, w, d, r, layers = 3) { const it = fruitHeapSteps(kind, w, d, r, layers); let x; while (!(x = it.next()).done); return x.value; }
export function* fruitHeapSteps(kind, w, d, r, layers = 3) {   // a layer at a time when the frame's budget is spent (a crate's heap took up to 20 ms)
  const g = new THREE.Group(), F = FRUIT[kind], cols = F.col, fs = cols.map(() => fuse());
  const s = F.r * 2.05, geo = FGEO.get(kind) || FGEO.set(kind, F.geo()).get(kind), hh = { g: unitHull('fruit' + kind, F.geo), s: [1, 1, 1] };   // one shape and one welded hull per kind, shared
  for (let L = 0; L < layers; L++) {
    if (L && due()) yield 'heap';
    const iw = w - L * s, id = d - L * s; if (iw < s * 0.9 || id < s * 0.9) break;
    const nx = Math.max(1, Math.floor(iw / s)), nz = Math.max(1, Math.floor(id / s));
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
      if (j === 0 && i && due()) yield 'heap';                     // a row at a time (a wholesale bed's layer is hundreds of fruit)
      if (L > 0 && r.chance(0.2)) continue;
      const x = -((nx - 1) * s) / 2 + i * s + r.jitter(F.r * 0.15), z = -((nz - 1) * s) / 2 + j * s + r.jitter(F.r * 0.15), y = L * F.r * 1.55;
      fs[r.int(0, cols.length - 1)].add(geo, [x, y, z], [r.range(-0.3, 0.3), r.range(0, 6.3), r.range(-0.3, 0.3)], undefined, hh);
    }
  }
  for (const [i, f] of fs.entries()) { if (!f.count) continue; if (due()) yield 'heap'; g.add(f.mesh(F.map ? '#ffffff' : cols[i], { mat: 'fruit', ink: inkFor(F.r * 2), ...(F.map ? { mat: 'fruit', map: F.map() } : {}) })); }
  return g;
}

// a slatted wooden crate (open top), w x d x h, base on y = 0
function crate(w, d, h, col, o = {}) {
  const f = fuse(), t = 0.012, n = Math.max(2, Math.round(h / 0.07));
  const sh = h / n - 0.012;
  for (let k = 0; k < n; k++) {
    const y = (k + 0.5) * h / n;
    f.box(w, sh, t, [0, y, d / 2 - t / 2]); f.box(w, sh, t, [0, y, -d / 2 + t / 2]);
    f.box(t, sh, d - 2 * t, [w / 2 - t / 2, y, 0]); f.box(t, sh, d - 2 * t, [-w / 2 + t / 2, y, 0]);
  }
  for (const x of [-1, 1]) for (const z of [-1, 1]) f.box(0.03, h, 0.03, [x * (w / 2 - 0.022), h / 2, z * (d / 2 - 0.022)]);   // corner posts
  f.box(w - 0.02, 0.01, d - 0.02, [0, 0.005, 0]);
  const m = f.mesh(col, { ...WOOD, ink: 0.003, ...o });
  return m;
}

// a cart wheel: rim, hub and spokes
function cartWheel(R, col, hubCol) {
  const g = new THREE.Group(), f = fuse();
  f.add(new THREE.TorusGeometry(R - 0.02, 0.022, 6, 28));
  for (let k = 0; k < 10; k++) { const a = k / 10 * Math.PI * 2; f.rod([0, 0, 0], [Math.cos(a) * (R - 0.03), Math.sin(a) * (R - 0.03), 0], 0.009, 0.007, 6); }
  g.add(f.mesh(col, { ...WOOD, ink: 0.003 }));
  const hub = at(cyl(0.05, 0.05, 0.09, hubCol, { ...MET, ink: 0.003 }, 12), 0, 0, 0); hub.rotation.x = Math.PI / 2; g.add(hub);
  g.add(geoPart(new THREE.TorusGeometry(R, 0.013, 6, 28), '#2A2A35', { ...MET, ink: false }));                     // the iron tyre
  return g;
}

export const STREET = {
  // ------------------------------------------------------------------ lamp
  lamp: {
    label: 'street lamp', size: s => s.kind === 'lantern' ? [0.57, 0.57, s.h + 0.62] : s.kind === 'globe' ? [0.46, 0.46, s.h + 0.5] : s.kind === 'swan' ? [0.57, s.arm + 0.53, s.h + 0.0] : [0.36, s.arm + 0.6, s.h + 0.05],
    spec: (r, L) => {
      const kind = H(r, 'lantern', r => r.weighted({ lantern: 3, swan: 2, globe: 2, modern: 3 }));
      return { kind, h: H(r, 3.6, r => kind === 'modern' ? r.range(5.5, 7.5) : kind === 'swan' ? r.range(3.8, 4.6) : r.range(3.2, 4.0)), arm: H(r, 0.9, r => r.range(0.7, 1.3)), col: H(r, L.iron, r => r.chance(0.75) ? L.iron : r.pick(['#141026', '#2E3BDB', '#9AA3B5'])), on: H(r, true, r => r.chance(0.85)) };
    },
    make(s, L) {
      const g = new THREE.Group(), c = s.col, h = s.h, o = { ...MET };
      if (s.kind === 'modern') {                                                                   // a tapered steel mast, slim arm, flat LED head
        g.add(at(slab(0.36, 0.36, 0.03, 0.02, '#9AA3B5', { ...MET, ink: 0.004 }), 0, 0, 0));
        for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) g.add(at(cyl(0.014, 0.014, 0.03, '#5A5466', { mat: 'steel', ink: false }, 6), x * 0.13, 0.045, z * 0.13));   // anchor nuts
        g.add(rod([0, 0, 0], [0, h, 0], 0.075, 0.042, c, { ...o, seg: 14 }));
        g.add(at(box(0.12, 0.3, 0.02, '#9AA3B5', { ...MET, ink: 0.003 }), 0, 0.7, 0.07));        // the access door
        g.add(tube([[0, h - 0.25, 0], [0, h - 0.02, 0.08], [0, h + 0.02, 0.35], [0, h + 0.03, s.arm]], 0.03, c, o));
        const head = at(slab(0.2, 0.6, 0.06, 0.03, c, { ...o, ink: 0.004 }), 0, h - 0.02, s.arm + 0.12); head.rotation.x = -0.08; g.add(head);
        g.add(at(box(0.15, 0.01, 0.5, s.on ? WARM : '#E8E4D8', { mat: 'plastic', ink: false, unlit: s.on }), 0, h - 0.03, s.arm + 0.12));
        return g;
      }
      // the cast base: a fluted turned foot, then the post with two collars
      g.add(lathe([[0.17, 0], [0.17, 0.05], [0.14, 0.07], [0.135, 0.3], [0.15, 0.33], [0.15, 0.36], [0.11, 0.42], [0.085, 0.62], [0.1, 0.66], [0.1, 0.7], [0.06, 0.74], [0.0, 0.74]], c, { ...o, seg: 16, ink: 0.006 }));
      for (let k = 0; k < 8; k++) { const a = k / 8 * Math.PI * 2; g.add(rod([Math.cos(a) * 0.14, 0.08, Math.sin(a) * 0.14], [Math.cos(a) * 0.137, 0.29, Math.sin(a) * 0.137], 0.012, 0.012, c, { ...o, ink: false, seg: 6 })); }   // flutes
      const top = s.kind === 'swan' ? h : h - 0.05;
      g.add(rod([0, 0.7, 0], [0, top, 0], 0.055, 0.04, c, { ...o, seg: 12 }));
      for (const y of [1.2, top - 0.12]) g.add(at(lathe([[0.048, 0], [0.062, 0.02], [0.062, 0.05], [0.045, 0.07]], c, { ...o, seg: 14, ink: 0.003 }), 0, y, 0));
      const lantern = (y0) => {                                                                     // four-sided tapered lantern with a roof
        const lg = new THREE.Group();
        lg.add(at(lathe([[0.03, 0], [0.08, 0.04], [0.11, 0.06], [0.0, 0.06]], c, { ...o, seg: 4, ink: 0.004 }), 0, y0, 0).rotateY(Math.PI / 4));
        const gh = 0.38;
        lg.add(at(glassOf(new THREE.CylinderGeometry(0.19, 0.13, gh, 4, 1, true).rotateY(Math.PI / 4), { tint: s.on ? '#FFF3C4' : '#CFEFF4', opacity: s.on ? 0.55 : 0.3 }), 0, y0 + 0.06 + gh / 2, 0));
        const f = fuse();
        for (let k = 0; k < 4; k++) { const a = Math.PI / 4 + k * Math.PI / 2, ca = Math.cos(a), sa = Math.sin(a); f.rod([ca * 0.13 * 1.0, y0 + 0.06, sa * 0.13], [ca * 0.19, y0 + 0.06 + gh, sa * 0.19], 0.009, 0.009, 5); }
        lg.add(f.mesh(c, { ...o, ink: false }));
        if (s.on) lg.add(at(ball(0.05, WARM, { ink: false, unlit: true }, 1, 1.4, 1), 0, y0 + 0.2, 0));
        lg.add(at(lathe([[0.2, 0], [0.195, 0.025], [0.05, 0.15], [0.03, 0.18], [0.0, 0.18]], c, { ...o, seg: 4, ink: 0.005 }), 0, y0 + 0.06 + gh - 0.005, 0).rotateY(Math.PI / 4));
        lg.add(at(ball(0.03, c, { ...o, ink: 0.003 }), 0, y0 + 0.06 + gh + 0.2, 0));                  // finial
        return lg;
      };
      if (s.kind === 'lantern') g.add(lantern(top - 0.02));
      else if (s.kind === 'globe') {
        g.add(at(lathe([[0.04, 0], [0.12, 0.05], [0.1, 0.08], [0, 0.08]], c, { ...o, seg: 14, ink: 0.004 }), 0, top - 0.02, 0));
        const gl = glassOf(new THREE.SphereGeometry(0.22, 18, 14), { tint: s.on ? '#FFF6D8' : '#EEF4F4', opacity: s.on ? 0.75 : 0.5 }); gl.position.y = top + 0.27; g.add(gl);
        if (s.on) g.add(at(ball(0.07, WARM, { ink: false, unlit: true }), 0, top + 0.25, 0));
        g.add(at(ball(0.025, c, { ...o, ink: 0.003 }), 0, top + 0.5, 0));
      } else {                                                                                       // swan neck: the arm curls out and the lantern hangs
        const reach = s.arm;
        g.add(tube([[0, top - 0.3, 0], [0, top, 0.02], [0, top + 0.18, reach * 0.35], [0, top + 0.12, reach * 0.8], [0, top - 0.02, reach]], 0.028, c, o));
        g.add(tube([[0, top - 0.55, 0.03], [0, top - 0.45, reach * 0.25], [0, top - 0.2, reach * 0.45], [0, top + 0.08, reach * 0.55]], 0.012, c, { ...o, ink: false }));   // the scroll under it
        g.add(lantern(top - 0.62).translateZ(reach));
        g.add(rod([0, top - 0.08, reach], [0, top - 0.02, reach], 0.012, 0.012, c, o));
      }
      return g;
    },
  },
  // ------------------------------------------------------------------ bench
  bench: {
    label: 'bench', size: s => [s.w, s.kind === 'block' ? 0.5 : 0.63, s.kind === 'block' ? 0.45 : 0.86],
    spec: (r, L) => {
      const kind = H(r, 'park', r => r.weighted({ park: 5, block: 1.5, wire: 2 }));
      return { kind, w: H(r, 1.8, r => r.pick([1.5, 1.8, 2.0])), wood: H(r, L.wood, r => r.chance(0.7) ? L.wood : r.pick(['#2E9E5B', '#C8553D', '#2E3BDB', '#D49A62'])), iron: H(r, L.iron, r => r.chance(0.7) ? L.iron : '#141026'), concrete: L.concrete, arms: H(r, true, r => r.chance(0.6)), plaque: H(r, true, r => r.chance(0.3)) };
    },
    make(s, L) {
      const g = new THREE.Group(), w = s.w;
      if (s.kind === 'block') {                                                                    // two board-marked concrete plinths, a hardwood top
        for (const x of [-1, 1]) {
          g.add(at(box(0.36, 0.4, 0.46, s.concrete, { mat: 'plaster', ink: 0.006 }), x * (w / 2 - 0.25), 0.2, 0));
          for (let k = 0; k < 4; k++) g.add(at(box(0.362, 0.004, 0.462, '#8E897F', { mat: 'concrete', ink: false }), x * (w / 2 - 0.25), 0.08 + k * 0.09, 0));   // shutter-board lines
        }
        const f = fuse(); for (let k = 0; k < 5; k++) f.add(slabGeo(w, 0.085, 0.045), [0, 0.4, -0.2 + k * 0.1]);
        g.add(f.mesh(s.wood, { ...WOOD, ink: 0.004 }));
        return g;
      }
      // ends: a cast-iron side frame drawn as bent bars, or a steel wire frame
      const end = (x) => {
        const R = s.kind === 'wire' ? 0.012 : 0.024;
        g.add(tube([[x, 0, 0.24], [x, 0.2, 0.22], [x, 0.4, 0.2], [x, 0.43, 0.05], [x, 0.42, -0.14], [x, 0.5, -0.22], [x, 0.84, -0.3]], R, s.iron, { ...MET, caps: true }));
        g.add(tube([[x, 0, -0.27], [x, 0.2, -0.22], [x, 0.42, -0.16]], R, s.iron, { ...MET, caps: true }));
        if (s.arms) g.add(tube([[x, 0.43, 0.2], [x, 0.6, 0.22], [x, 0.66, 0.12], [x, 0.64, -0.08], [x, 0.62, -0.22]], R * 0.9, s.iron, { ...MET, caps: true }));
        g.add(at(box(0.05, 0.03, 0.12, s.iron, { ...MET, ink: 0.003 }), x, 0.015, 0.24)); g.add(at(box(0.05, 0.03, 0.12, s.iron, { ...MET, ink: 0.003 }), x, 0.015, -0.27));   // feet
      };
      for (const sx of [-1, 1]) end(sx * (w / 2 - 0.12));
      if (s.kind === 'wire') {                                                                     // a steel mesh seat and back
        const f = fuse();
        for (let k = 0; k < 14; k++) f.box(w, 0.008, 0.008, [0, 0.425, 0.19 - k * 0.026]);
        for (let k = 0; k < 10; k++) { const t = k / 9; f.box(w, 0.008, 0.008, [0, 0.47 + t * 0.36, -0.15 - t * 0.14]); }
        for (let x = -w / 2 + 0.1; x <= w / 2 - 0.1; x += 0.06) { f.box(0.006, 0.006, 0.36, [x, 0.42, 0.02]); f.rod([x, 0.46, -0.15], [x, 0.83, -0.29], 0.003, 0.003, 4); }
        g.add(f.mesh(s.iron, { ...MET, ink: false }));
        return g;
      }
      // slats: five on the seat following its curve, three on the back, bolt heads at each end
      const f = fuse(), b = fuse();
      const seat = [[0.19, 0.415], [0.11, 0.432], [0.03, 0.436], [-0.05, 0.432], [-0.13, 0.43]];
      for (const [z, y] of seat) { f.add(slabGeo(w, 0.068, 0.032), [0, y, z]); for (const sx of [-1, 1]) b.cyl(0.008, 0.008, 0.008, [sx * (w / 2 - 0.12), y + 0.034, z]); }
      for (const [t] of [[0.25], [0.55], [0.85]]) {
        const y = 0.5 + t * 0.32, z = -0.22 - t * 0.075;
        f.add(slabGeo(w, 0.085, 0.03), [0, y, z], [Math.PI / 2 - 0.23, 0, 0]);
        for (const sx of [-1, 1]) b.cyl(0.008, 0.008, 0.008, [sx * (w / 2 - 0.12), y, z + 0.018], [Math.PI / 2 - 0.23, 0, 0]);
      }
      g.add(f.mesh(s.wood, { ...WOOD, ink: 0.004 }));
      g.add(b.mesh('#2A2A35', { mat: 'steel', ink: false }));
      if (s.plaque) g.add(at(box(0.16, 0.04, 0.004, '#C9A64A', { ...MET, ink: 0.002 }), 0, 0.7, -0.27).rotateX(-0.23));
      return g;
    },
  },
  // ------------------------------------------------------------------ fruit stall
  stall: {
    label: 'fruit stall', size: s => [s.w + 0.3, s.d + (s.melons ? 1.02 : 0.8), 2.27],
    spec: (r, L) => ({
      w: H(r, 2.0, r => r.range(1.7, 2.3)), d: H(r, 1.05, r => r.range(0.95, 1.15)),
      body: H(r, '#2E7A5A', r => r.pick(['#2E7A5A', '#C8553D', '#2E3BDB', '#8A5A3C', '#E0368F'])), crate: H(r, '#D9B47A', r => r.pick(['#D9B47A', '#C8A06A', '#E2C08E'])),
      canopy: H(r, ['#F2643A', '#FBF8E8'], r => r.pick([['#F2643A', '#FBF8E8'], ['#2E9E5B', '#FBF8E8'], ['#E0368F', '#F6E27A'], ['#2E3BDB', '#FBF8E8'], ['#C8203A', '#FBF8E8']])),
      fruit: H(r, ['apple', 'orange', 'lemon', 'mango', 'tomato', 'pepper'], r => r.shuffle(Object.keys(FRUIT).filter(k => k !== 'melon')).slice(0, 6)),
      melons: H(r, true, r => r.chance(0.6)), bananas: H(r, true, r => r.chance(0.7)), grapes: H(r, true, r => r.chance(0.5)), seed: H(r, 7, r => r.int(1, 999)),
    }),
    make(s, L) { const it = STREET.stall.makeSteps(s, L); let x; while (!(x = it.next()).done); return x.value; },
    *makeSteps(s, L) {                                                // in steps: six crates of fruit were one long frame
      const g = new THREE.Group(), r = rng(s.seed), w = s.w, d = s.d, bed = 0.78;
      // the cart: a box body on a frame, two spoked wheels at the sides, handles out the back
      g.add(at(box(w, 0.32, d, s.body, { mat: 'paint', ink: 0.008 }), 0, bed - 0.16, 0));
      const pf = fuse(); for (let k = 0; k < Math.round(w / 0.14); k++) pf.box(0.012, 0.28, 0.006, [-w / 2 + 0.07 + k * 0.14, bed - 0.16, d / 2 + 0.003]);   // board joints
      g.add(pf.mesh('#141026', { mat: 'steel', ink: false }));
      g.add(at(box(w + 0.04, 0.03, d + 0.04, s.crate, { ...WOOD, ink: 0.004 }), 0, bed + 0.015, 0));
      for (const x of [-1, 1]) g.add(at(cartWheel(0.36, '#8A5A3C', '#2A2A35'), x * (w / 2 + 0.06), 0.36, 0.05, Math.PI / 2));
      for (const x of [-1, 1]) g.add(rod([x * (w / 2 - 0.06), 0, -d / 2 + 0.08], [x * (w / 2 - 0.06), bed - 0.3, -d / 2 + 0.08], 0.025, 0.025, '#2A2A35', MET));   // back legs
      for (const x of [-0.3, 0.3]) g.add(tube([[x * w, bed - 0.12, -d / 2], [x * w, bed - 0.1, -d / 2 - 0.4], [x * w, bed + 0.0, -d / 2 - 0.55]], 0.02, '#8A5A3C', { ...WOOD, caps: true }));
      // crates: a low front row, a raised back row tilted to the buyer
      const fr = s.fruit, cw = (w - 0.08) / 3, cd = d / 2 - 0.04;
      for (let k = 0; k < 6; k++) {
        if (due()) yield 'stall';
        const back = k >= 3, cg = new THREE.Group();
        cg.add(crate(cw - 0.02, cd, 0.14, s.crate));
        const heap = yield* fruitHeapSteps(fr[k], cw - 0.07, cd - 0.05, r.child('h' + k), 3); heap.position.y = 0.06; cg.add(heap);
        cg.position.set(-w / 2 + 0.04 + (k % 3 + 0.5) * cw, bed + 0.03 + (back ? 0.2 : 0), back ? -cd / 2 - 0.02 : cd / 2 + 0.02);
        cg.rotation.x = back ? 0.28 : 0.12;
        g.add(cg);
        const tag = new THREE.Group();                                                              // a chalk price on a stick
        tag.add(at(box(0.1, 0.06, 0.006, '#ffffff', { mat: 'paper', map: letterTex((1 + r.int(1, 8) * 0.5).toFixed(2), '#1E2622', '#F4F0DC', 128, 72), ink: 0.002 }), 0, 0.12, 0));
        tag.add(at(box(0.005, 0.1, 0.005, s.crate, { mat: 'wood', ink: false }), 0, 0.05, 0));
        g.add(at(tag, cg.position.x + cw * 0.3, cg.position.y + 0.08, cg.position.z + (back ? 0.02 : cd / 2 - 0.02)));
      }
      if (s.melons) { const m = fruitHeap('melon', 0.6, 0.3, r.child('m'), 2); g.add(at(m, -w / 2 + 0.4, 0, d / 2 + 0.25)); g.add(at(crate(0.7, 0.4, 0.1, s.crate), -w / 2 + 0.4, 0, d / 2 + 0.25)); }
      if (due()) yield 'stall';
      // canopy: four poles, a striped pitched cover, a scalloped valance front and back
      const top = 2.1;
      for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) g.add(rod([x * (w / 2 - 0.02), bed, z * (d / 2 - 0.02)], [x * (w / 2 - 0.02), top + (z < 0 ? 0.15 : 0), z * (d / 2 - 0.02)], 0.016, 0.016, '#2A2A35', MET));
      const cvW = w + 0.3, cvD = d + 0.5, rise = 0.15;
      const cv = sheet(new THREE.PlaneGeometry(cvW, Math.hypot(cvD, rise), 1, 1), '#ffffff', { map: stripeTex(s.canopy[0], s.canopy[1], 10), ...FAB, ink: 0.005 });
      cv.rotation.x = -Math.PI / 2 + Math.atan2(rise, cvD); cv.position.set(0, top + rise / 2 + 0.02, 0.05); g.add(cv);
      const valance = (z, y) => {
        const shp = new THREE.Shape(), n = 10, vw = cvW, vh = 0.16; shp.moveTo(-vw / 2, 0);
        for (let i = 0; i < n; i++) { const x0 = -vw / 2 + i * vw / n; shp.quadraticCurveTo(x0 + vw / n / 2, -vh * 1.5, x0 + vw / n, 0); }
        shp.lineTo(vw / 2, vh * 0.4); shp.lineTo(-vw / 2, vh * 0.4); shp.closePath();
        const m = sheet(new THREE.ShapeGeometry(shp, 6), s.canopy[0], { ...FAB, ink: 0.004 }); m.position.set(0, y, z); return m;
      };
      g.add(valance(cvD / 2 + 0.05, top - 0.05)); g.add(valance(-cvD / 2 + 0.05, top + rise - 0.05));
      if (due()) yield 'stall';
      // hung from the front bar: banana bunches, a grape bunch, a hanging scale
      g.add(rod([-w / 2, top - 0.04, d / 2 - 0.02], [w / 2, top - 0.04, d / 2 - 0.02], 0.014, 0.014, '#2A2A35', MET));
      if (s.bananas) for (const x of [-0.35, -0.15]) { const f = fuse(); bananaBunch(r, f, [0, 0, 0], 0); const m = f.mesh('#F4D84A', { mat: 'fruit', ink: 0.003 }); m.rotation.x = -1.2; m.position.set(x * w, top - 0.3, d / 2); g.add(m); g.add(rod([x * w, top - 0.04, d / 2], [x * w, top - 0.26, d / 2], 0.003, 0.003, '#6B3A26', { mat: 'fruit', ink: false })); }
      if (s.grapes) { const f = fuse(); grapeBunch(r, f); const m = f.mesh('#6A2A6E', { mat: 'fruit', ink: 0.002 }); m.rotation.x = Math.PI; m.position.set(0.05 * w, top - 0.12, d / 2); g.add(m); }
      if (due()) yield 'stall';
      const sc = new THREE.Group();                                                                  // the scale: dial, rod, pan on three chains
      sc.add(at(cyl(0.08, 0.08, 0.04, '#FBF8E8', { mat: 'metal', ink: 0.003 }, 18), 0, 0, 0).rotateX(Math.PI / 2));
      sc.add(at(ring(0.08, 0.008, '#C8203A', { mat: 'paint', ink: false }), 0, 0, 0.0).rotateX(-Math.PI / 2));
      sc.add(at(lathe([[0, 0], [0.12, 0.03], [0.13, 0.04], [0, 0.01]], '#C9CCD6', { ...MET, ink: 0.003 }), 0, -0.42, 0));
      for (let k = 0; k < 3; k++) { const a = k * 2.09; sc.add(rod([0, -0.1, 0], [Math.cos(a) * 0.12, -0.39, Math.sin(a) * 0.12], 0.002, 0.002, '#9AA3B5', { mat: 'metal', ink: false })); }
      g.add(at(sc, 0.3 * w, top - 0.2, d / 2));
      g.add(rod([0.3 * w, top - 0.04, d / 2], [0.3 * w, top - 0.12, d / 2], 0.004, 0.004, '#9AA3B5', { mat: 'metal', ink: false }));
      // paper bags stacked on the corner
      for (let k = 0; k < 4; k++) g.add(at(box(0.16, 0.004, 0.1, '#D9C3A0', { mat: 'paper', ink: 0.002 }), w / 2 - 0.15, bed + 0.035 + k * 0.006, d / 2 - 0.1, r.range(-0.2, 0.2)));
      return g;
    },
  },
};
// a plain slat geometry: w long, d deep, t thick, centred, top at +t/2 (rounded corners via slab)
function slabGeo(w, d, t) {
  const sh = new THREE.Shape(), x = w / 2, z = d / 2, r = Math.min(0.012, z);
  sh.moveTo(-x + r, -z); sh.lineTo(x - r, -z); sh.quadraticCurveTo(x, -z, x, -z + r); sh.lineTo(x, z - r); sh.quadraticCurveTo(x, z, x - r, z);
  sh.lineTo(-x + r, z); sh.quadraticCurveTo(-x, z, -x, z - r); sh.lineTo(-x, -z + r); sh.quadraticCurveTo(-x, -z, -x + r, -z);
  const b = Math.min(t * 0.3, 0.006);
  return new THREE.ExtrudeGeometry(sh, { depth: t - 2 * b, bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelSegments: 1, curveSegments: 3 }).rotateX(-Math.PI / 2).translate(0, -t / 2 + b, 0);
}

// one seeded street asset, as the world kits use it: kind of thing, its seed source, look overrides, fixed spec fields
export function* streetAssetSteps(k, r, over = {}, fix = {}) { const L = { ...streetLook(r.child('look')), ...over }, a = STREET[k], sp = { ...a.spec(r.child('spec'), L), ...fix }; return a.makeSteps ? yield* a.makeSteps(sp, L) : a.make(sp, L); }
export function streetAsset(k, r, over = {}, fix = {}) { const L = { ...streetLook(r.child('look')), ...over }, a = STREET[k]; return a.make({ ...a.spec(r.child('spec'), L), ...fix }, L); }
