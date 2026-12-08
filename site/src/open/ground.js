// Plan 25 C7: a ride stands on its wheels.
// Each wheel's contact follows the ground under it on a stiff spring, so a kerb is a bump of about a tenth of a second,
// not a step. The frame takes the plane through the wheels: pitch on a slope, roll with one side up a kerb.
// A car's body then pitches and rolls on soft springs from what it feels: the nose down under the brakes, up under the
// throttle, out in a corner. Last, each wheel is put back on its own ground (its own travel, 12 cm at most), so the
// body moves and the tyres stay put. Two-wheelers take the ground pitch only: their roll is the lean.
// The ground under a wheel is the floor (groundAt, or the top of a box such as a pavement, a kerb or a ramp) no higher
// than `clear` over where that wheel is now: the same rule the ride's walls use, so what it may drive over it stands on.
//   const gp = makeGroundPose(THREE, (x, z, from) => floorAt(x, z, from), 0.28); gp.step(ride.live, ride, dt)
export const SUSP = {
  tyre: 25,            // 1/s: how fast a contact follows the ground (a 15 cm kerb is taken in about 0.1 s)
  w: 9, zeta: 0.45,    // the body's spring: about 1.4 Hz, a little under critical (one small overshoot)
  kPitch: 0.0035,      // rad per m/s²: 10 m/s² of braking is 2 degrees of dive
  kRoll: 0.005,        // rad per m/s² of side force: 10 m/s² is just under 3 degrees
  maxPitch: 0.045, maxRoll: 0.05, travel: 0.12,
};

export function makeGroundPose(THREE, ground, clear = 0.28) {
  function setup(L0) {
    const g = L0.g, ws = [];
    for (const w of L0.wheels) {                   // each wheel's hub in the frame, and the node under the frame that carries it
      let n = w.m, top = n, x = 0, y = 0, z = 0;
      while (n && n !== g) { x += n.position.x; y += n.position.y; z += n.position.z; top = n; n = n.parent; }
      ws.push({ top, x, y, z, y0: top.position.y, R: w.R });
    }
    return { ws, h: [], p: 0, pv: 0, r: 0, rv: 0, acc: 0, lastV: 0, lastH: 0, of: null };
  }
  const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));

  function step(L0, ride, dt) {
    const g = L0.g, car = L0.ride === 'car', S = L0.gp ||= setup(L0), ws = S.ws;
    if (S.of !== ride) { S.of = ride; S.h.length = 0; S.lastV = ride.v; S.lastH = ride.h; S.acc = 0; }
    const ch = Math.cos(ride.h), sh = Math.sin(ride.h), k = 1 - Math.exp(-dt * SUSP.tyre);
    let mx = 0, mz = 0, mh = 0;
    for (let i = 0; i < ws.length; i++) {
      const w = ws[i], gy = ground(g.position.x + w.x * ch + w.z * sh, g.position.z - w.x * sh + w.z * ch, (S.h[i] ?? g.position.y) + clear);
      S.h[i] = S.h[i] == null ? gy : S.h[i] + (gy - S.h[i]) * k;
      mx += w.x; mz += w.z; mh += S.h[i];
    }
    const n = ws.length; mx /= n; mz /= n; mh /= n;
    // the plane h = c + a x + b z through the contacts (least squares; exact for two wheels in line or four on a rectangle)
    let sxx = 0, szz = 0, sxh = 0, szh = 0;
    for (let i = 0; i < n; i++) { const dx = ws[i].x - mx, dz = ws[i].z - mz, dh = S.h[i] - mh; sxx += dx * dx; szz += dz * dz; sxh += dx * dh; szh += dz * dh; }
    const a = sxx > 1e-6 ? sxh / sxx : 0, b = szz > 1e-6 ? szh / szz : 0, c = mh - a * mx - b * mz;
    g.position.y = c;
    let rx = -Math.atan(b), rz = Math.atan(a);    // rotation.x > 0 puts the nose down; rotation.z > 0 lifts the +x side
    if (car && dt > 0) {
      const acc = THREE.MathUtils.clamp((ride.v - S.lastV) / dt, -20, 20), yawRate = wrap(ride.h - S.lastH) / dt;
      S.acc += (acc - S.acc) * Math.min(1, dt * 8);
      const pT = THREE.MathUtils.clamp(-S.acc * SUSP.kPitch, -SUSP.maxPitch, SUSP.maxPitch);
      const rT = THREE.MathUtils.clamp(ride.v * yawRate * SUSP.kRoll, -SUSP.maxRoll, SUSP.maxRoll);   // turning toward +x: the -x side goes down
      const w2 = SUSP.w * SUSP.w, d = 2 * SUSP.zeta * SUSP.w;
      S.pv += (w2 * (pT - S.p) - d * S.pv) * dt; S.p += S.pv * dt;
      S.rv += (w2 * (rT - S.r) - d * S.rv) * dt; S.r += S.rv * dt;
      rx += S.p; rz += S.r;
      g.rotation.z = rz;
    }
    g.rotation.x = rx;
    S.lastV = ride.v; S.lastH = ride.h;
    if (!car) return;
    // each wheel back on its own ground: the hub's height under this pose, against its contact plus the radius
    const cx = Math.cos(rx), sx = Math.sin(rx), cz = Math.cos(rz), sz = Math.sin(rz);
    for (let i = 0; i < n; i++) {
      const w = ws[i], y1 = w.x * sz + w.y * cz, hub = c + y1 * cx - w.z * sx;
      const dy = THREE.MathUtils.clamp(S.h[i] + w.R - hub, -SUSP.travel, SUSP.travel);
      w.top.position.y = w.y0 + dy / (cx * cz);
    }
  }
  return { step };
}
