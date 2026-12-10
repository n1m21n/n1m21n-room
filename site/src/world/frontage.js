// 35 physical debt (owner 2026-12-10: "take screenshots in the gameplay to verify we actually build it"): where a place
// puts something out on the street. A grocer's price board, the day's paper at a post office, the council's notices, a
// clinic's bench all stand on the raised walk of the road the place fronts: past the kerb stone, short of the building.
// One rule for all of them (they used to each guess "half the lot's depth and a bit", which put some on the carriageway
// and some in a wall). Pure, in the plan's frame; the walk's size is towngen's (it builds the walk from these).
//   onWalk(roads, x, z, o)  -> { x, z, ry, along, road } the walk spot nearest (x, z); ry faces the road, along runs with it
//   frontWalk(roads, f, o)  -> the same, in front of a lot or facility f { x, z, a, d }: from the middle of whichever of
//                              its two long sides is nearer a road (its front), moved o.along metres down the street
// o: { into (m past the kerb stone, default the walk's middle), along (m down the street) }
import { PAD } from './kits/pads.js';
export const WALK = 1.8, KERB = 0.25, WALK_Y = 0.15;                   // the walk's width, its kerb stone, its height
// a stand at a gate stands beside it, clear of the gate and its post (pads.js), not in the way in
export const STAND_ALONG = PAD.gate / 2 + 1;
const memo = new WeakMap();

function nearestEdge(roads, x, z) {
  let best = null, bd = Infinity;
  for (const R of roads) {
    if (R.kind === 'alley') continue;                                   // an alley has no walk (towngen stage 2)
    const P = R.pts;
    for (let i = 1; i < P.length; i++) {
      const [ax, az] = P[i - 1], [bx, bz] = P[i], ex = bx - ax, ez = bz - az, L2 = ex * ex + ez * ez || 1;
      const t = Math.max(0, Math.min(1, ((x - ax) * ex + (z - az) * ez) / L2)), cx = ax + ex * t, cz = az + ez * t;
      const d = Math.hypot(x - cx, z - cz) - R.w / 2;
      if (d < bd) { bd = d; best = { R, cx, cz, tx: ex, tz: ez, d }; }
    }
  }
  return best;
}

export function onWalk(roads, x, z, { into = (WALK - KERB) / 2, along = 0 } = {}) {
  let M = memo.get(roads); if (!M) memo.set(roads, M = new Map());
  const k = `${Math.round(x * 10)},${Math.round(z * 10)},${into},${along}`; if (M.has(k)) return M.get(k);
  const e = nearestEdge(roads, x, z); if (!e) { M.set(k, null); return null; }
  let dx = x - e.cx, dz = z - e.cz; const n = Math.hypot(dx, dz);
  if (n < 1e-6) { const tl = Math.hypot(e.tx, e.tz) || 1; dx = -e.tz / tl; dz = e.tx / tl; } else { dx /= n; dz /= n; }
  const tl = Math.hypot(e.tx, e.tz) || 1, ux = e.tx / tl, uz = e.tz / tl, out = e.R.w / 2 + KERB + into;
  // moved down the street it may run into a crossing road at a corner: then the other way, then not moved
  let r = null;
  for (const m of along ? [along, -along, 0] : [0]) {
    const x0 = e.cx + dx * out + ux * m, z0 = e.cz + dz * out + uz * m, g = nearestEdge(roads, x0, z0).d;
    r = { x: x0, z: z0, ry: Math.atan2(-dx, -dz), along: Math.atan2(ux, uz), road: e.R, gap: e.d };
    if (g >= KERB && g <= WALK) break;
  }
  M.set(k, r); return r;
}

export function frontWalk(roads, f, o = {}) {
  const a = f.a || 0, nx = -Math.sin(a), nz = Math.cos(a), h = (f.d || 8) / 2;
  let best = null;
  for (const s of [1, -1]) {
    const px = f.x + nx * s * h, pz = f.z + nz * s * h, e = nearestEdge(roads, px, pz);
    if (e && (!best || e.d < best.d)) best = { px, pz, d: e.d };
  }
  return best ? onWalk(roads, best.px, best.pz, o) : null;
}
