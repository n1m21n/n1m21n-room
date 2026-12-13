// The open ground behind a last-rites building (a program row with `ground`): the cemetery's graves in rows on either
// side of a middle walk, the cremation ground's open pyre platforms under tin canopies with the wood store and the
// mourners' benches. The building (kit A) stands at the road front; this fills the pad behind it.
// Built in the building's frame: x along the pad's width, z along its depth, +z to the road. `gap` keeps the front
// (the building and its forecourt) clear.
//   groundKit({ kind: 'graves' | 'pyres', w, d, seed, gap })  -> THREE.Group (solid parts; bake it); use points on
//   empty Object3Ds in group.userData.uses (sit, pray), for the caller to register
// Sizes: a grave plot 1.0 x 2.2 m on a 1.4 m pitch, rows 3.2 m apart with a 1 m path between (a council's burial
// layout); a pyre platform's own size (furniture_faith.js) under a 4.2 m canopy, 7 m apart.
import * as THREE from 'three';
import { box, cyl, at, due } from '../parts.js';
import { rng } from '../seed.js';
import { FURN } from './furniture.js';
import './furniture_public.js';                          // bench_steel
import './furniture_faith.js';                           // pyre_platform, wood_stack

const PLOT_W = 1.0, PLOT_L = 2.2, PITCH = 1.4, ROW = 3.2, WALK = 3.0, EDGE = 2.5, ROWS_MAX = 12, PER_SIDE_MAX = 14;
const CANOPY = 4.2, PYRE_GAP = 7, PYRES_MAX = 4;
const STONE = ['#B8B2A6', '#A7A196', '#C9C3B5', '#8E8A82', '#D6D0C2'], CONC = { mat: 'concrete', ink: 0.008 }, SOFT = { mat: 'plaster', ink: false };
const BLOOM = ['#E8B530', '#E07A2A', '#F2F0E6', '#C8402E', '#D86AA0'];

// one sized piece from the furniture kit, built about its own origin (+z its front)
function piece(id, r, over = {}) {
  const k = FURN[id], s = k.size, span = v => Array.isArray(v) ? r.range(v[0], v[1]) : v;
  const sz = { w: span(s.w), d: span(s.d), h: span(s.h), ...over };
  return { g: k.make(r, sz, {}), s: sz, use: k.use ? k.use(sz) : [] };
}
// use points of a piece placed at (x, z) turned ry, as empty objects the caller registers
function usesOf(out, P, x, z, ry) {
  for (const u of P.use) {
    const c = Math.cos(ry), s = Math.sin(ry), o = new THREE.Object3D();
    o.position.set(x + (u.x || 0) * c + (u.z || 0) * s, u.y || 0, z - (u.x || 0) * s + (u.z || 0) * c);
    o.userData.use = [{ ...u, x: 0, z: 0, face: (u.face || 0) + ry }]; out.push(o);
  }
}

function grave(g, r, x, z) {
  const age = r.f(), col = r.pick(STONE), kerb = 0.12;
  if (r.chance(0.8)) {                                                          // a kerbed plot, gravel or earth inside
    for (const sx of [-1, 1]) g.add(at(box(kerb, 0.18, PLOT_L, col, CONC), x + sx * (PLOT_W / 2 - kerb / 2), 0.09, z));
    g.add(at(box(PLOT_W, 0.18, kerb, col, CONC), x, 0.09, z + PLOT_L / 2 - kerb / 2));
    g.add(at(box(PLOT_W - 2 * kerb, 0.1, PLOT_L - kerb, age > 0.6 ? '#8C7A5E' : '#A99C86', SOFT), x, 0.05, z + kerb / 2));
  } else g.add(at(box(PLOT_W * 0.9, 0.22, PLOT_L * 0.85, '#7A6A4E', SOFT), x, 0.11, z));   // a bare mound
  const hh = r.range(0.55, 0.95), hw = r.range(0.45, 0.7);                       // the headstone at the far (-z) end
  const st = at(box(hw, hh, 0.09, age > 0.7 ? '#8A857C' : col, { mat: 'stone', ink: 0.006 }), x, hh / 2 + 0.05, z - PLOT_L / 2 + 0.05);
  if (age > 0.85) st.rotation.z = r.range(-0.08, 0.08);                          // an old one leaning
  g.add(st);
  g.add(at(box(hw + 0.12, 0.1, 0.3, col, CONC), x, 0.05, z - PLOT_L / 2 + 0.08));
  if (r.chance(0.35)) for (let i = 0; i < r.int(2, 5); i++) g.add(at(box(0.09, 0.07, 0.09, r.pick(BLOOM), { mat: 'fabric', ink: false }), x + r.range(-0.2, 0.2), 0.22, z - PLOT_L / 2 + 0.35 + r.range(0, 0.15)));
}

function* graves(g, r, w, d, gap, uses) {
  const zb0 = -d / 2 + EDGE + PLOT_L / 2, zf = d / 2 - gap - PLOT_L / 2;        // the rows fit between the back edge and the front
  const n = Math.min(ROWS_MAX, Math.floor((zf - zb0) / ROW) + 1), z0 = (zb0 + zf) / 2 - (n - 1) * ROW / 2;   // centred in that depth
  const side = Math.min(PER_SIDE_MAX, Math.floor((w / 2 - WALK / 2 - EDGE) / PITCH));
  if (n < 1 || side < 1) return 0;
  let k = 0;
  for (let i = 0; i < n; i++) {
    const z = z0 + i * ROW;
    for (const sx of [-1, 1]) for (let j = 0; j < side; j++) {
      if (r.chance(0.12)) continue;                                              // a free plot here and there
      grave(g, r, sx * (WALK / 2 + PITCH / 2 + j * PITCH), z); k++;
      if (j % 4 === 3 && due()) yield 'ground';
    }
    if (due()) yield 'ground';
  }
  const zb = z0 - PLOT_L / 2 - 0.2, ze = z0 + (n - 1) * ROW + PLOT_L / 2;
  g.add(at(box(WALK - 0.6, 0.04, ze - zb + 2, '#CFC6B2', { mat: 'concrete', ink: false }), 0, 0.02, (zb + ze) / 2 + 1));   // the middle walk
  for (let i = 0; i < n; i += 3) {                                                // benches along the walk, facing in
    for (const sx of [-1, 1]) { const P = piece('bench_steel', r), ry = sx < 0 ? Math.PI / 2 : -Math.PI / 2, x = sx * (WALK / 2 - 0.35), z = z0 + i * ROW + ROW / 2;
      P.g.position.set(x, 0, z); P.g.rotation.y = ry; g.add(P.g); usesOf(uses, P, x, z, ry); }
  }
  // a mourner's stand at the head of each row's first plots, facing the stone
  for (let i = 0; i < n; i++) for (const sx of [-1, 1]) {
    const o = new THREE.Object3D(); o.position.set(sx * (WALK / 2 + PITCH / 2), 0, z0 + i * ROW + PLOT_L / 2 + 0.45);
    o.userData.use = [{ kind: 'pray', x: 0, z: 0, face: Math.PI, label: 'stand at the grave' }]; uses.push(o);
  }
  return k;
}

function* pyres(g, r, w, d, gap, uses) {
  const room = d - gap - EDGE, n = Math.max(1, Math.min(PYRES_MAX, Math.floor((w - 2 * EDGE) / PYRE_GAP)));
  if (room < 9) return 0;
  const z = -d / 2 + EDGE + room / 2 - 2, tin = '#8E969E', post = '#5E636A';   // the row of pyres a little behind the middle of the free depth, the benches before it
  for (let i = 0; i < n; i++) {
    const x = (i - (n - 1) / 2) * PYRE_GAP, P = piece('pyre_platform', r);
    P.g.position.set(x, 0, z); g.add(P.g); usesOf(uses, P, x, z, 0);
    const cw = P.s.w + 2.2, cd = P.s.d + 2.4;                                     // the canopy: four posts and a tin sheet, open all round
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.add(at(box(0.12, CANOPY, 0.12, post, { mat: 'metal', ink: 0.006 }), x + sx * cw / 2, CANOPY / 2, z + sz * cd / 2));
    const rf = at(box(cw + 0.6, 0.06, cd + 0.6, tin, { mat: 'metal', ink: 0.006 }), x, CANOPY + 0.1, z); rf.rotation.x = 0.06; g.add(rf);
    g.add(at(box(cw - 0.4, 0.05, cd - 0.4, '#5A5550', SOFT), x, 0.025, z));       // the ash-dark floor under it
    if (due()) yield 'ground';
  }
  { const P = piece('wood_stack', r, { w: 2.2, h: 1.4 }), x = -w / 2 + EDGE + 1.2, zz = z + 5; P.g.position.set(x, 0, zz); P.g.rotation.y = Math.PI / 2; g.add(P.g); }   // the wood store
  for (let i = 0; i < n; i++) { const P = piece('bench_steel', r), x = (i - (n - 1) / 2) * PYRE_GAP, zz = z + 4.2; P.g.position.set(x, 0, zz); P.g.rotation.y = Math.PI; g.add(P.g); usesOf(uses, P, x, zz, Math.PI); }
  g.add(at(cyl(0.05, 0.05, 0.9, '#6E737A', { mat: 'metal', ink: 0.004 }), w / 2 - EDGE - 0.5, 0.45, z + 3));    // the water tap
  return n;
}

export function* groundKitSteps({ kind, w, d, seed = 1, gap = 20 }) {
  const g = new THREE.Group(), r = rng(seed), uses = [];
  const n = kind === 'graves' ? yield* graves(g, r, w, d, gap, uses) : kind === 'pyres' ? yield* pyres(g, r, w, d, gap, uses) : 0;
  g.userData.count = n; g.userData.uses = uses;
  return g;
}
export function groundKit(o) { const it = groundKitSteps(o); let x; do x = it.next(); while (!x.done); return x.value; }
