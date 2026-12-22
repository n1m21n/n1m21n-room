// The map's teleport (the room's, in the town): a mark on the map goes to the front of the nearest building. He lands
// outside its door on solid ground, facing it. Pure: the town gives the fronts (towngen.js), main.js gives the ground.

// metres from (x, z) to a footprint turned by a (0 inside it)
export function footDist(b, x, z) {
  const c = Math.cos(b.a), s = Math.sin(b.a), ex = x - b.x, ez = z - b.z, u = c * ex + s * ez, v = -s * ex + c * ez;
  return Math.hypot(Math.max(0, Math.abs(u) - b.w / 2), Math.max(0, Math.abs(v) - b.d / 2));
}

// the building (a facility or a house lot) nearest the mark; a facility wins a tie (a campus holds its own ground)
export function nearestFront(town, x, z) {
  let best = null, bd = Infinity;
  for (const f of town.facilities) { const d = footDist(f, x, z) - 1e-3; if (d < bd) { bd = d; best = f; } }
  let lot = null, ld = bd;
  for (const L of town.lotsAll()) { if (Math.hypot(L.x - x, L.z - z) - Math.hypot(L.w, L.d) / 2 >= ld) continue; const d = footDist({ x: L.x, z: L.z, a: L.a, w: L.w, d: L.d }, x, z); if (d < ld && town.lotFront(L)) { ld = d; lot = L; } }
  return lot ? town.lotFront(lot) : town.facilityFront(best);
}

// the nearest of the facilities of this name to (x, z), its front
export function namedFront(town, name, x, z) {
  let best = null, bd = Infinity;
  for (const f of town.facilities) if (f.name === name) { const d = Math.hypot(f.x - x, f.z - z); if (d < bd) { bd = d; best = f; } }
  return best && town.facilityFront(best);
}

const OUT = 2.4;            // where he stands: a few steps out from the door, the whole front in view
const NEAR = 1;             // never closer than this: outside the doorway, not in it
// the spot he lands on: in front of the door, the nearest free one to OUT m straight out. free(x, z, clear): a body fits
// there on open ground (clear: nothing stands between it and the door). Falls back to any free spot round the door
export function landingSpot(front, free) {
  const [ax, az] = front.at, [ox, oz] = front.o, at = (d, lat) => [ax + ox * d - oz * lat, az + oz * d + ox * lat];
  const spots = [];
  for (let d = NEAR; d <= 14; d += 0.5) for (let lat = -7; lat <= 7; lat += 0.5) spots.push([Math.abs(d - OUT) + Math.abs(lat), d, lat]);
  spots.sort((p, q) => p[0] - q[0]);
  for (const clear of [true, false]) for (const [, d, lat] of spots) { const [x, z] = at(d, lat); if (free(x, z, clear)) return { x, z, d, lat, clear }; }
  for (let r = 1; r <= 60; r += 1) for (let k = 0, n = Math.ceil(r * 6); k < n; k++) { const a = k / n * 2 * Math.PI, x = ax + Math.cos(a) * r, z = az + Math.sin(a) * r;
    if (free(x, z, false)) return { x, z, d: (x - ax) * ox + (z - az) * oz, lat: null, clear: false }; }
  return null;
}
// the heading that looks back at the door from out front (cam.yaw: the camera's ahead is (-sin, -cos))
export const faceDoor = front => Math.atan2(front.o[0], front.o[1]);
