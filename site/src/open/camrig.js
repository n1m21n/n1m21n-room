// One camera for every context (plan 12 step 1, ledger D5.03-D5.11): the street, inside a building, on a vehicle.
// Framing from GTA V on-foot footage (research/open-world/parity/footage.md): he fills ~40% of the frame height, a
// little left of centre (the lens sits over his right shoulder), the lens just above his head looking slightly down.
//
//   preset per context   distance, pitch, shoulder offset and lens width; applied when the context changes, the player
//                        can still drag and zoom after that
//   collision            a lens-sized cast (5 rays) from his head through the shoulder to the lens, against the box world
//                        (solids3d: the street's chunks outside, the room's own boxes inside): pulls in at once, eases
//                        back out over ~0.5 s
//   room                 inside, the lens stays within the room's volume (footprint, floor to ceiling), whatever the
//                        boxes say (glass panes and doorways have none)
//   lift                 pulled in close, the lens rises (up to the ceiling) so it looks over his shoulder, not at his hair
//   near plane           whatever is left (a box the cast slipped past) pushes the lens out
//   glide                on a new context the lens swings behind him (as walking through a door); when the pivot jumps (a door, a floor, getting on or off), the pivot glides there over ~1 s
//                        instead of cutting; a teleport is a cut
//   sprint               running on foot adds a little distance and lens width
//
//   const rig = makeCamRig({ THREE, camera, S3, ground, seaY });   rig.step(cam, dt, { pivot, ctx, run, ride })
//   rig.cut(cam)   the next frame snaps (teleports)
export const CAM = {
  street: { dist: 4.3, pitch: 0.14, side: 0.42, fov: 55 },
  interior: { dist: 2.8, pitch: 0.2, side: 0.34, fov: 60 },
  vehicle: { dist: 0, pitch: 0.24, side: 0, fov: 58 },    // dist: the vehicle's own (live.camDist)
  sprint: { dist: 0.6, fov: 5 },
  R: 0.22,          // lens radius for the cast (near plane 0.1 at fov 60 is a 0.12 x 0.21 box; this covers it)
  MIN: 0.3,         // the closest the lens comes to the pivot (a wall right behind him: closer than this the lens would sit in it)
  OUT: 2.2,         // ease-out rate after a pull-in (1/s: ~0.5 s to settle)
  LIFT: 0.25, LIFT_MAX: 0.45,  // rise per metre pulled in, and the most it rises (the aim rises 60% of it: a level look)
  GLIDE: 1.0,       // seconds for the pivot to glide after a jump
  JUMP: 0.8,        // a pivot move larger than this in one frame is a jump (door, floor, mount)
};
const smooth = t => t * t * (3 - 2 * t);

export function makeCamRig({ THREE, camera, S3, ground, seaY }) {
  const off = new THREE.Vector3(), rt = new THREE.Vector3(), up = new THREE.Vector3(), piv = new THREE.Vector3(), sh = new THREE.Vector3();
  const o = new THREE.Vector3(), d = new THREE.Vector3(), push = { x: 0, y: 0, z: 0 }, last = new THREE.Vector3(), from = new THREE.Vector3();
  let glide = 0, snap = true, ctx0 = null;

  // the first hit along o + d * t (t < far) of the lens-sized cast: the centre ray and four at the lens' edge
  function cast(org, dir, far, r, side, upv) {
    let best = far;
    for (const [a, b] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) {
      o.copy(org).addScaledVector(side, a * r).addScaledVector(upv, b * r);
      const h = S3.ray(o, dir, best); if (h && h.t < best) best = h.t;
    }
    return best;
  }

  // how far o + d * t stays inside the room's volume (x0, z0, x1, z1 on the ground, y0 floor, y1 ceiling)
  function inRoom(org, dir, far, B) {
    let t = far;
    for (const [p, v, lo, hi] of [[org.x, dir.x, B.x0, B.x1], [org.y, dir.y, B.y0, B.y1], [org.z, dir.z, B.z0, B.z1]]) {
      if (v > 1e-6) t = Math.min(t, (hi - p) / v); else if (v < -1e-6) t = Math.min(t, (lo - p) / v);
    }
    return Math.max(0, t);
  }
  // is the straight line from a to b (stopping 0.15 m short of b) blocked by a box
  const los = new THREE.Vector3();
  function blocks(a, b) { los.copy(b).sub(a); const L = los.length(); if (L < 0.3) return false; los.divideScalar(L); const h = S3.ray(a, los, L - 0.15); return !!h; }
  function step(cam, dt, { pivot, ctx, run, ride, heading = 0, room = null }) {
    const P = CAM[ctx] || CAM.street;
    if (ctx !== ctx0) {                                  // a new context: its framing (the player can drag and zoom after)
      cam.want = ctx === 'vehicle' ? ride.camDist : P.dist; cam.pitchWant = P.pitch;
      if (ctx0 !== null) { cam.pitchT = 0; cam.yawWant = ctx === 'vehicle' ? null : heading + Math.PI; }   // through a door: end up behind him
      ctx0 = ctx; cam.ctx = ctx;
    }
    if (cam.pitchT != null && !cam.drag) {               // glide the pitch to the preset over ~1 s
      cam.pitchT += dt; const k = Math.min(1, dt * 3); cam.pitch += (cam.pitchWant - cam.pitch) * k;
      if (cam.yawWant != null) { let dy = cam.yawWant - cam.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); cam.yaw += dy * k; }
      if (cam.pitchT > CAM.GLIDE) cam.pitchT = cam.yawWant = null;
    }
    // the pivot: snaps on a cut, glides on a jump, follows tightly otherwise
    if (snap) { cam.target.copy(pivot); last.copy(pivot); glide = 0; snap = false; cam.hold = Infinity; }
    else if (pivot.distanceTo(last) > CAM.JUMP) { from.copy(cam.target); glide = 1e-6; }
    last.copy(pivot);
    if (glide > 0) { glide += dt; const s = smooth(Math.min(1, glide / CAM.GLIDE)); cam.target.copy(from).lerp(pivot, s); if (glide >= CAM.GLIDE) glide = 0; }
    else cam.target.lerp(pivot, Math.min(1, dt * 12));

    const sprint = run && ctx === 'street' ? 1 : 0;
    cam.sprint = (cam.sprint || 0) + (sprint - (cam.sprint || 0)) * Math.min(1, dt * 2);
    cam.dist += (cam.want + CAM.sprint.dist * cam.sprint - cam.dist) * Math.min(1, dt * 4);
    cam.side = (cam.side ?? P.side) + (P.side - (cam.side ?? P.side)) * Math.min(1, dt * 3);
    const fov = P.fov + CAM.sprint.fov * cam.sprint;
    if (Math.abs(camera.fov - fov) > 0.05) { camera.fov += (fov - camera.fov) * Math.min(1, dt * 3); camera.updateProjectionMatrix(); }

    off.set(Math.sin(cam.yaw) * Math.cos(cam.pitch), Math.sin(cam.pitch), Math.cos(cam.yaw) * Math.cos(cam.pitch));
    rt.set(Math.cos(cam.yaw), 0, -Math.sin(cam.yaw));     // the lens' right (screen right) on the ground plane
    up.crossVectors(rt, off).normalize();                 // square to the view and to rt
    // cast from the glided pivot, or from his head while the glided pivot is inside something (between floors)
    piv.copy(cam.target);
    if (S3.push(piv, 0.05, push)) piv.copy(pivot);
    // shoulder: the lens shifts right; a wall at his side takes the shift in
    let side = cam.side;
    if (side > 0.01) { const t = cast(piv, rt, side + CAM.R, CAM.R * 0.6, up, off); side = Math.max(0, Math.min(side, t - CAM.R)); }
    sh.copy(piv).addScaledVector(rt, side); cam.sideNow = side;
    // the lens: back along off, pulled in by the first hit, easing out again
    let t = cast(sh, off, cam.dist + CAM.R, CAM.R, rt, up);
    // inside, the lens never leaves the room (glass and doorways have no boxes); while the pivot still glides in through
    // the door it is outside the room, and the lens follows it through the doorway instead of cutting inside
    if (room && sh.x > room.x0 && sh.x < room.x1 && sh.z > room.z0 && sh.z < room.z1) t = Math.min(t, inRoom(sh, off, t, room));
    const free = Math.max(CAM.MIN, Math.min(cam.dist, t - CAM.R));
    if (!(free >= cam.hold)) cam.hold = free; else cam.hold += (free - cam.hold) * Math.min(1, dt * CAM.OUT);
    camera.position.copy(sh).addScaledVector(off, cam.hold);
    // pulled in close (a wall behind him, a narrow room): the lens rises over his shoulder instead of filling the frame
    // with his head, up to the ceiling or the first box above
    let aimUp = 0; const lack = Math.max(0, Math.min(cam.dist, cam.want) - cam.hold);
    if (lack > 0.05) {
      let lift = Math.min(CAM.LIFT * lack, CAM.LIFT_MAX); o.set(0, 1, 0);
      const hUp = S3.ray(camera.position, o, lift + CAM.R); if (hUp) lift = Math.min(lift, hUp.t - CAM.R);
      if (room) lift = Math.min(lift, room.y1 - camera.position.y);
      lift = Math.max(0, lift); camera.position.y += lift; aimUp = lift * 0.6;
    }
    // the ground (outside it is the terrain, not boxes) and the sea
    if (ctx !== 'interior') { const gy = ground(camera.position.x, camera.position.z); if (camera.position.y < gy + 0.4) camera.position.y = gy + 0.4; }
    if (camera.position.y < seaY + 0.3) camera.position.y = seaY + 0.3;
    // near plane: anything the cast slipped past pushes the lens out
    for (let k = 0; k < 2 && S3.push(camera.position, 0.14, push); k++) camera.position.set(camera.position.x + push.x, camera.position.y + push.y, camera.position.z + push.z);
    // last word: he must stay in view. The lift (over a lintel) or the near-plane push (through a thin wall) can put the
    // lens behind something; then drop the lift and walk the lens in along its line until his head is in sight
    if (blocks(camera.position, pivot)) {
      aimUp = 0; let k = cam.hold;
      for (; k > CAM.MIN; k -= 0.2) { camera.position.copy(sh).addScaledVector(off, k); if (!blocks(camera.position, pivot)) break; }
      if (k <= CAM.MIN) camera.position.copy(sh).addScaledVector(off, CAM.MIN);
      cam.hold = Math.max(CAM.MIN, k);
    }
    d.copy(sh); d.y += aimUp; camera.lookAt(d);
  }
  return { step, cut() { snap = true; }, get gliding() { return glide > 0; } };
}
