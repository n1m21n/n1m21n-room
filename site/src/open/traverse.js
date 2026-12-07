// What is in front of him to climb or vault (plan 22 R2): probes into the one box world (solids3d.js), forward for the
// wall, down for its top, along the top for how deep it is, past it for the far side. Pure: main.js passes the world in.
//
//   findTraverse(S3, { x, y, z, yaw }, ground(x, z) -> y, free(x, z, feet) -> bool) -> null | {
//     kind: 'climb' | 'vault', h (m over his feet), top (y), edge {x, z} (the wall's top edge in front of him),
//     dir {x, z} (into the wall), side {x, z} (his right), wallD (his centre to the wall), thick (m), end {x, y, z} }
// A ledge 0.45 to 2.1 m: climb onto it if he can stand on top (0.25 m deep or more, head room). A wall 0.45 to 1.3 m that
// is thinner than 0.6 m with free ground behind: vault it. Furniture (flag 1) is not climbed.
export const TRAV = { MIN: 0.45, MAX: 2.1, VAULT_MAX: 1.3, REACH: 0.85, STAND: 0.25 };
const FURN = 1, WALK_NY = 0.7;
export function findTraverse(S3, p, ground, free) {
  const dx = Math.sin(p.yaw), dz = Math.cos(p.yaw);
  // the wall: the nearest face straight ahead at knee, waist and chest height, facing him
  let wall = null;
  for (const hy of [0.35, 0.8, 1.25]) {
    const hit = S3.ray({ x: p.x, y: p.y + hy, z: p.z }, { x: dx, y: 0, z: dz }, TRAV.REACH, FURN);
    if (hit && hit.n[0] * dx + hit.n[2] * dz < -0.6 && (!wall || hit.t < wall.t)) wall = hit;
  }
  if (!wall) return null;
  const ex = p.x + dx * (wall.t + 0.04), ez = p.z + dz * (wall.t + 0.04);
  // its top just past the face; nothing he can reach, or a low step he walks up anyway, is not a climb
  const topAt = (k) => { const q = S3.down(ex + dx * k, ez + dz * k, p.y + TRAV.MAX + 0.3, p.y + 0.1, FURN); return q && q.n[1] >= WALK_NY ? q.y : null; };
  const top = topAt(0.08); if (top == null) return null;
  const h = top - p.y; if (h < TRAV.MIN || h > TRAV.MAX) return null;
  // head room over the edge: no box between the top and a head over it
  if (S3.ray({ x: ex + dx * 0.08, y: top + 0.05, z: ez + dz * 0.08 }, { x: 0, y: 1, z: 0 }, 1.0)) return null;
  // how deep the top runs (the same height within 12 cm)
  let thick = 0.08; for (let k = 0.16; k <= 1.2; k += 0.08) { const t = topAt(k); if (t == null || Math.abs(t - top) > 0.12) break; thick = k; }
  const base = { h, top, edge: { x: ex, z: ez }, dir: { x: dx, z: dz }, side: { x: dz, z: -dx }, wallD: wall.t, thick };
  // vault: thin and low, ground on the far side he can stand on
  if (h <= TRAV.VAULT_MAX && thick < 0.6) {
    const lx = ex + dx * (thick + 0.55), lz = ez + dz * (thick + 0.55), ly = ground(lx, lz);
    if (ly > top - 0.3 - 0 && ly < top + 0.05) { /* the far side is as high as the top: a climb */ }
    else if (ly > p.y - 2.2 && free(lx, lz, ly)) return { kind: 'vault', ...base, end: { x: lx, y: ly, z: lz } };
  }
  // climb: room to stand on top
  if (thick >= TRAV.STAND) {
    const k = Math.min(thick, 0.45), sx = ex + dx * k, sz = ez + dz * k;
    if (free(sx, sz, top)) return { kind: 'climb', ...base, end: { x: sx, y: top, z: sz } };
  }
  return null;
}
