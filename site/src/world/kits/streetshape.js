import { dm } from '../../pow.js';
// Street shape: the imperfections of a real street, from one seed. A street is planned straight (x along, z across) and
// this maps every straight-plan point onto the real ground:
//   centre line  a gentle bend, an S, or a kink, plus slow wander; zero at both ends so it meets the cross roads
//   kerb lines   each kerb wanders on its own, so the carriageway is never one width
//   grade        a hump or a dip along the street (whole cross-section, buildings sit on it with a plinth)
//   rise         now and then the carriageway alone climbs onto a retaining wall, the walks stay low
// Displacement fades to nothing at the chunk's back edge (span), so neighbouring chunks still meet.
// [ref] research/open-world/design/refs/streets.md: grades <= 6-8% on commercial frontage; kerb <= 0.15 m (IRC 103).
import { rng, childSeed } from '../seed.js';

const sstep = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

export function planShape(seed, { L = 60, road = 7, kind = 'main', span = 26 } = {}) {
  const r = rng(childSeed(seed, 'shape'));
  const form = r.weighted(kind === 'alley' ? { bend: 2, s: 1.5, kink: 2 } : { straight: 1.2, bend: 2, s: 1.4, kink: 1.1 });
  const big = kind === 'main' ? 3.2 : 2.2;
  const A = (form === 'straight' ? r.range(0.15, 0.5) : r.range(0.9, big)) * (r.chance(0.5) ? 1 : -1);
  const wave = n => Array.from({ length: n }, () => ({ a: r.range(0.04, 0.14), k: 2 * Math.PI / r.range(7, 22), p: r.range(0, 6.3) }));
  const sh = {
    L, road, span, form, A, t0: r.range(0.3, 0.7),
    wander: Array.from({ length: 2 }, () => ({ a: r.range(0.1, 0.3), k: 2 * Math.PI / r.range(14, 30), p: r.range(0, 6.3) })),
    kerbN: wave(2), kerbS: wave(2),
    grade: r.chance(kind === 'alley' ? 0.8 : 0.65) ? { A: r.range(0.2, kind === 'alley' ? 0.9 : 0.75) * (r.chance(0.6) ? 1 : -1), c: r.range(-0.2, 0.2) * L, w: r.range(0.35, 0.5) * L } : null,
    rise: null,
  };
  // plan 10 B1: every street runs straight (the old bends stay drawn above so seeds keep their other draws);
  // only the kerbs keep a few cm of hand-laid wobble
  sh.form = 'straight'; sh.A = 0; for (const w of sh.wander) w.a = 0; for (const w of [...sh.kerbN, ...sh.kerbS]) w.a *= 0.3;
  if (kind === 'main' && r.chance(0.16)) {                          // a raised carriageway: ramps no steeper than 6 %
    const A2 = r.range(0.7, 1.25), ramp = A2 / 0.055, half = L / 2 - 5;
    const plateau = Math.max(3, 2 * (half - ramp) - 2), c = r.range(-1, 1) * Math.max(0, half - ramp - plateau / 2);
    sh.rise = { A: A2, c, plateau, ramp };
  }
  return sh;
}

const env = (sh, x) => sstep(sh.L / 2, sh.L / 2 - 6, Math.abs(x));             // 1 inside, 0 at the street's ends
export const fadeZ = (sh, z) => 1 - sstep(sh.span - 5, sh.span - 0.5, Math.abs(z));
const waves = (w, x) => w.reduce((s, q) => s + q.a * dm.sin(q.k * x + q.p), 0);

// the centre line's sideways offset at x
export function offAt(sh, x) {
  const t = (x + sh.L / 2) / sh.L;
  let o = 0;
  if (sh.form === 'straight') o = sh.A * dm.sin(Math.PI * t);
  else if (sh.form === 'bend') o = sh.A * dm.sin(Math.PI * t);
  else if (sh.form === 's') o = sh.A * 0.75 * dm.sin(2 * Math.PI * t);
  else o = sh.A * (t < sh.t0 ? t / sh.t0 : (1 - t) / (1 - sh.t0));
  return (o + waves(sh.wander, x)) * env(sh, x);
}
// sideways displacement of a straight-plan point: the centre line, plus each kerb's own wander near that kerb
export function dispAt(sh, x, z) {
  const e = env(sh, x), wN = waves(sh.kerbN, x) * e, wS = waves(sh.kerbS, x) * e, h = sh.road / 2;
  const kerb = Math.abs(z) <= h ? wN + (wS - wN) * (z + h) / (2 * h) : (z < 0 ? wN : wS) * (1 - sstep(h + 0.3, h + 2.5, Math.abs(z)));
  return offAt(sh, x) * fadeZ(sh, z) + kerb;
}
export function gradeAt(sh, x) {
  const g = sh.grade; if (!g) return 0;
  const u = (x - g.c) / g.w; return Math.abs(u) >= 1 ? 0 : g.A * (0.5 + 0.5 * dm.cos(Math.PI * u)) * env(sh, x);
}
export function riseAt(sh, x) {
  const R = sh.rise; if (!R) return 0;
  const d = Math.abs(x - R.c) - R.plateau / 2; return d <= 0 ? R.A : R.A * (1 - sstep(0, R.ramp, d));
}
// height added to the surface at a straight-plan point (road points also get the rise)
export function liftAt(sh, x, z) {
  const f = fadeZ(sh, z); return (gradeAt(sh, x) + (Math.abs(z) < sh.road / 2 ? riseAt(sh, x) : 0)) * f;
}
export function headingAt(sh, x, z = 0) { const e = 0.5; return -dm.atan2(dispAt(sh, x + e, z) - dispAt(sh, x - e, z), 2 * e); }
// a straight-plan point on the real ground: { x, z, y (lift), ry (turn to add) }
export function mapPt(sh, x, z) { return { x, z: z + dispAt(sh, x, z), y: liftAt(sh, x, z), ry: headingAt(sh, x, z) }; }
// back from the real ground to the straight plan (two fixed-point steps; displacement is gentle)
export function unmapZ(sh, x, zw) { let z = zw; for (let k = 0; k < 3; k++) z = zw - dispAt(sh, x, z); return z; }

// bend every vertex of a baked group (positions in the street's frame) onto the real ground. layer 'road' lifts by the rise
export function warpGroup(sh, grp, layer = 'walk') {
  grp.traverse(o => {
    if (!o.isMesh) return;
    const p = o.geometry.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), z = p.getZ(i), f = fadeZ(sh, z);
      p.setXYZ(i, x, p.getY(i) + (gradeAt(sh, x) + (layer === 'road' ? riseAt(sh, x) : 0)) * f, z + dispAt(sh, x, z));
    }
    p.needsUpdate = true; o.geometry.computeBoundingSphere(); o.geometry.computeBoundingBox();
  });
  return grp;
}
