// The ground of a facility's plot, painted into the chunk's ground texture (no geometry): what the place does with its
// land decides the surface (a school or an office keeps lawn, a depot or a market a hard yard, a works gravel), its own
// seed decides the colour and the paving of the walk from the gate to the door, and a drive carries on from the gate to
// the road, as it must where anyone comes in.
//   groundKind(f)                        'lawn' | 'yard' | 'gravel'
//   paintGrounds(c, to, ppm, g, seed)    g: { f, core, gate: [u, v], s (gate side +1 / -1), reach (m from gate to road, 0 = none) }
//                                        to(u, v) -> canvas [x, y], the plot's own frame
//   walkPlants(g, seed)                  low planting along the walk, where there is lawn: [{ id, u, v, h, seed }]
import { rng } from './seed.js';

export const GROUNDS = {
  lawn: new Set(['education', 'civic', 'health', 'culture']), gravel: new Set(['utility']),
  walk: 4.2, drive: 6, apron: 2.6,          // m: two can pass with a cart between; a lorry's width at the gate; a step out of the door to stand on
  slab: 1.2, brick: 0.45, stripe: 3.2,      // m: a paving slab, a paver, a mower's width
  bush: { gap: 2.4, off: 0.9, h: 0.7 },
};
const PAVE = [['#B9876A', '#8E5F48'], ['#C9C4B6', '#97917F'], ['#A9A8A2', '#75736C'], ['#C7A98A', '#93755A'], ['#8F9AA0', '#646E74']];   // laid face, joint

export const groundKind = f => GROUNDS.lawn.has(f.group) ? 'lawn' : GROUNDS.gravel.has(f.group) ? 'gravel' : 'yard';

export function paintGrounds(c, to, ppm, g, seed) {
  const r = rng(seed), f = g.f, kind = groundKind(f), hw = f.w / 2 - 0.4, hd = f.d / 2 - 0.4;
  const quad = (u0, v0, u1, v1, col) => { c.fillStyle = col; c.beginPath(); for (const [u, v] of [[u0, v0], [u1, v0], [u1, v1], [u0, v1]]) c.lineTo(...to(u, v)); c.closePath(); c.fill(); };
  const line = (u0, v0, u1, v1, w, col) => { c.strokeStyle = col; c.lineWidth = Math.max(1, w * ppm); c.beginPath(); c.moveTo(...to(u0, v0)); c.lineTo(...to(u1, v1)); c.stroke(); };
  const speckle = (n, cols, size) => { for (let k = 0; k < n; k++) { const u = r.range(-hw, hw - size), v = r.range(-hd, hd - size), s = r.range(0.4, 1) * size; quad(u, v, u + s, v + s, r.pick(cols)); } };
  const area = f.w * f.d, [face, joint] = r.pick(PAVE);
  if (kind === 'lawn') {
    const hue = r.range(72, 108), light = r.range(36, 46);
    quad(-hw, -hd, hw, hd, `hsl(${hue},34%,${light}%)`);
    for (let u = -hw, k = 0; u < hw; u += GROUNDS.stripe, k++) if (k % 2) quad(u, -hd, Math.min(hw, u + GROUNDS.stripe), hd, `hsl(${hue},34%,${light + 4}%)`);
    speckle(Math.min(260, area / 9), [`hsl(${hue + 10},30%,${light - 8}%)`, `hsl(${hue - 20},32%,${light + 8}%)`, 'rgba(170,140,95,0.35)'], 1.2);
  } else if (kind === 'yard') {
    quad(-hw, -hd, hw, hd, r.pick(['#A8A49A', '#9C9890', '#B3ADA0', '#93969A']));
    const step = GROUNDS.slab * 3;                                            // poured bays, a joint between each
    for (let u = -hw + step; u < hw; u += step) line(u, -hd, u, hd, 0.08, 'rgba(60,56,50,0.35)');
    for (let v = -hd + step; v < hd; v += step) line(-hw, v, hw, v, 0.08, 'rgba(60,56,50,0.35)');
    speckle(Math.min(160, area / 30), ['rgba(40,36,30,0.18)', 'rgba(255,250,235,0.12)', 'rgba(90,70,40,0.16)'], 2.4);   // oil, patches, dust
  } else {
    quad(-hw, -hd, hw, hd, r.pick(['#A39378', '#9A9284', '#AE9C80']));
    speckle(Math.min(900, area / 3), ['#7E705A', '#C2B59A', '#6E675A', '#B8A888'], 0.35);
  }
  // the paving: laid courses, half a paver over each time
  const paved = (u0, v0, u1, v1) => {
    quad(u0, v0, u1, v1, face);
    const s = ppm >= 3 ? GROUNDS.slab : GROUNDS.slab * 3;
    for (let v = v0 + s, k = 0; v < v1; v += s, k++) line(u0, v, u1, v, 0.05, joint);
    for (let v = v0, k = 0; v < v1; v += s, k++) for (let u = u0 + (k % 2 ? s / 2 : s); u < u1; u += s) line(u, v, u, Math.min(v1, v + s), 0.05, joint);
    for (const u of [u0, u1]) line(u, v0, u, v1, 0.22, '#E4DED0');              // kerb stones
  };
  const [gu] = g.gate, edge = g.s * f.d / 2, front = g.core ? (g.s > 0 ? g.core[3] : g.core[1]) : 0;
  const w = GROUNDS.walk / 2;
  paved(gu - w, Math.min(front, edge), gu + w, Math.max(front, edge));
  if (g.core) {                                                                // a hard strip along the whole front of the building
    const a = front, b = front + g.s * GROUNDS.apron;
    quad(g.core[0], Math.min(a, b), g.core[2], Math.max(a, b), face);
    for (let u = g.core[0] + GROUNDS.slab; u < g.core[2]; u += GROUNDS.slab) line(u, a, u, b, 0.05, joint);
    line(g.core[0], b, g.core[2], b, 0.2, '#E4DED0');
  }
  if (g.reach > 0.5) {                                                          // the drive out to the road, two ruts worn in it
    const d = GROUNDS.drive / 2, end = edge + g.s * g.reach, lo = Math.min(edge, end), hi = Math.max(edge, end);
    quad(gu - d, lo, gu + d, hi, r.pick(['#6F6A66', '#7C746A', '#66646A']));
    for (const s of [-1, 1]) line(gu + s * d * 0.55, lo, gu + s * d * 0.55, hi, 0.5, 'rgba(30,26,24,0.22)');
    for (const s of [-1, 1]) line(gu + s * d, lo, gu + s * d, hi, 0.2, '#D8D2C2');
  }
}

export function walkPlants(g, seed) {
  if (groundKind(g.f) !== 'lawn') return [];
  const r = rng(seed), B = GROUNDS.bush, [gu] = g.gate, edge = g.s * g.f.d / 2, front = g.core ? (g.s > 0 ? g.core[3] : g.core[1]) : 0, out = [];
  const lo = Math.min(front, edge) + 1.6, hi = Math.max(front, edge) - 1.6, flowering = r.chance(0.5);
  for (let v = lo; v < hi; v += B.gap) for (const s of [-1, 1]) out.push({ id: flowering && r.chance(0.4) ? 'grass' : 'bush', u: gu + s * (GROUNDS.walk / 2 + B.off), v, h: B.h * r.range(0.75, 1.2), seed: r.int(1, 1e6) });
  return out;
}
