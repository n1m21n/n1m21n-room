// Collision maths for him and his rides (moved out of main.js 2026-12-08 so tests/lab can run it in node, no browser).
// push a circle out of every box; returns true if it hit something
export function collide(pos, r, solids) {
  let hit = false;
  for (let it = 0; it < 2; it++) for (const s of solids) {
    if (s.o) { if (collideTurned(pos, r, s.o)) hit = true; continue; }
    const cx = Math.max(s[0], Math.min(pos.x, s[2])), cz = Math.max(s[1], Math.min(pos.z, s[3]));
    const dx = pos.x - cx, dz = pos.z - cz, d2 = dx * dx + dz * dz;
    if (d2 >= r * r) continue;
    hit = true;
    if (d2 > 1e-8) { const d = Math.sqrt(d2), k = (r - d) / d; pos.x += dx * k; pos.z += dz * k; }
    else {                                                // centre inside the box: out the nearest side
      const o = [pos.x - s[0], s[2] - pos.x, pos.z - s[1], s[3] - pos.z], m = Math.min(...o), w = o.indexOf(m);
      if (w === 0) pos.x = s[0] - r; else if (w === 1) pos.x = s[2] + r; else if (w === 2) pos.z = s[1] - r; else pos.z = s[3] + r;
    }
  }
  return hit;
}

// plan 25: box A (centre, heading, half width, half length) out of turned box b ({ x, z, ry, wid, len }) along the
// axis of least overlap (separating axes), a hair past touching; null when apart
export function boxPush(ax, az, ah, aw, al, b) {
  const bw = b.wid / 2, bl = b.len / 2, dx = ax - b.x, dz = az - b.z;
  let best = Infinity, nx = 0, nz = 0;
  for (const h of [ah, b.ry]) for (const [ux, uz] of [[Math.cos(h), -Math.sin(h)], [Math.sin(h), Math.cos(h)]]) {
    const ea = aw * Math.abs(Math.cos(ah) * ux - Math.sin(ah) * uz) + al * Math.abs(Math.sin(ah) * ux + Math.cos(ah) * uz);
    const eb = bw * Math.abs(Math.cos(b.ry) * ux - Math.sin(b.ry) * uz) + bl * Math.abs(Math.sin(b.ry) * ux + Math.cos(b.ry) * uz);
    const d = dx * ux + dz * uz, o = ea + eb - Math.abs(d);
    if (o <= 0) return null;
    if (o < best) { best = o; const sg = d >= 0 ? 1 : -1; nx = ux * sg; nz = uz * sg; }
  }
  return [nx * (best + 0.01), nz * (best + 0.01)];
}
// a circle against a turned box [x, z, sin, cos, half width, half length]: work in the box's frame, push out, turn back
export function collideTurned(pos, r, [ox, oz, sn, cs, hu, hw]) {
  const dx = pos.x - ox, dz = pos.z - oz, u = dx * cs - dz * sn, w = dx * sn + dz * cs;
  let du = u - Math.max(-hu, Math.min(u, hu)), dw = w - Math.max(-hw, Math.min(w, hw));
  const d2 = du * du + dw * dw;
  if (d2 >= r * r) return false;
  if (d2 > 1e-8) { const d = Math.sqrt(d2), k = (r - d) / d; du *= k; dw *= k; }
  else {                                                // centre inside: out the nearest side
    const o = [u + hu, hu - u, w + hw, hw - w], i = o.indexOf(Math.min(...o));
    du = i === 0 ? -(o[0] + r) : i === 1 ? o[1] + r : 0; dw = i === 2 ? -(o[2] + r) : i === 3 ? o[3] + r : 0;
  }
  pos.x += du * cs + dw * sn; pos.z += -du * sn + dw * cs;
  return true;
}

