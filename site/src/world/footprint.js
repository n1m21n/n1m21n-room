// Plan 10 C1: one footprint table and one overlap test for everything planned on a street (buildings, furniture,
// parked vehicles), used by the planners to keep things apart and by tests/overlap.mjs to prove they are.
// A box: { x, z, hx, hz, ry } (centre, half sizes, turn about y; ry 0 = hz runs along z)

// street furniture: half width along the street (x) and half depth across it (z)
export function itemHalf(it) {
  const rad = { lamp: 0.16, tree: it.state === 'empty' || it.state === 'stump' ? 0.2 : it.pit === 'ring' || it.pit === 'guard' ? 0.62 : 0.3, bench: 0.75, bin: 0.25, bollard: 0.15, stall: 1.0, chai: 0.68, chabutra: (it.size || 3.2) / 2 }[it.id] || 0.3;
  return [rad, it.id === 'bench' || it.id === 'stall' || it.id === 'chai' ? 0.45 : rad];
}
export const itemBox = it => { const [hx, hz] = itemHalf(it); return { x: it.x, z: it.z, hx, hz, ry: 0 }; };
export const lotBox = lot => ({ x: lot.x, z: lot.z, hx: lot.w / 2, hz: lot.d / 2, ry: 0 });
// a parked vehicle, in its street's plan frame
export function vehicleBox(plan, x, z, ry) {
  const two = !plan.car, len = two ? (plan.kind === 'motorbike' ? 2.0 : 1.75) : plan.len, wid = two ? 0.65 : plan.W;
  return { x, z, hx: wid / 2, hz: len / 2, ry };
}
const corners = b => { const c = Math.cos(b.ry), s = Math.sin(b.ry); return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([u, v]) => [b.x + u * b.hx * c + v * b.hz * s, b.z - u * b.hx * s + v * b.hz * c]); };
// how deep two boxes overlap (separating axes; <= 0 apart). Stops early once it is under `tol`
export function depth(a, b, tol = 0) {
  const R = a.hx + a.hz + b.hx + b.hz; if (Math.abs(a.x - b.x) > R || Math.abs(a.z - b.z) > R) return -1;
  const A = corners(a), B = corners(b); let d = Infinity;
  for (const box of [A, B]) for (let k = 0; k < 2; k++) {
    const ax = [box[k + 1][0] - box[k][0], box[k + 1][1] - box[k][1]], n = Math.hypot(...ax); ax[0] /= n; ax[1] /= n;
    const pa = A.map(p => p[0] * ax[0] + p[1] * ax[1]), pb = B.map(p => p[0] * ax[0] + p[1] * ax[1]);
    d = Math.min(d, Math.min(Math.max(...pa), Math.max(...pb)) - Math.max(Math.min(...pa), Math.min(...pb)));
    if (d <= tol) return d;
  }
  return d;
}
export const hitsAny = (b, list, tol = 0.02) => list.some(o => depth(b, o, tol) > tol);

// plan 10 C2: the carriageway of a street with traffic. Cars park along one kerb (+z) in a strip PARK deep; each
// direction gets one lane of what is left, and its two-wheelers ride in the same queue, a little toward the kerb
export const PARK = 2.1;
export const parksCars = (st, sz) => st.road >= 6 && sz > 0;
export function laneZ(st, dir, two) { const w = st.road - PARK, c = -PARK / 2 + dir * w / 4; return two ? c + dir * Math.min(0.4, w / 4 - 0.45) : c; }
// the box a walker keeps out of, axis-aligned (x along the street)
export const flatBox = b => { const c = Math.abs(Math.cos(b.ry)), s = Math.abs(Math.sin(b.ry)); return { x: b.x, z: b.z, hx: b.hx * c + b.hz * s, hz: b.hx * s + b.hz * c, ry: 0 }; };
