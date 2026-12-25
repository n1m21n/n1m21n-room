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
//   room to look         indoors, standing with a wall at his back (the lens would sit on his head), the lens swings round
//                        to the nearest side that has room; never while he walks (the walk follows the lens) or you drag
//   glide                on a new context the lens swings behind him (as walking through a door); when the pivot jumps
//                        (a door, a floor, getting on or off) the pivot snaps and the drawn lens travels over ~1 s from
//                        where it was, past his old head and his new one (the way he went), to its new place; a teleport
//                        is a cut. ?oldcam: the old pivot glide (for the off/on check)
//   sprint               running on foot adds a little distance and lens width
//
//   const rig = makeCamRig({ THREE, camera, S3, ground, seaY });   rig.step(cam, dt, { pivot, ctx, run, ride })
//   rig.cut(cam)   the next frame snaps (teleports)
export const CAM = {
  street: { dist: 4.3, pitch: 0.14, side: 0.42, fov: 55 },
  // inside the lens stays at his eye line (owner 2026-12-10: a lens over the heads looked down on everyone, shrank them
  // against the shelves and blew his head up): a near-level look, and pulled in it rises at most `top` over his eyes
  interior: { dist: 2.8, pitch: 0.07, side: 0.34, fov: 60, top: 0.15 },
  vehicle: { dist: 0, pitch: 0.24, side: 0, fov: 58 },    // dist: the vehicle's own (live.camDist)
  sprint: { dist: 0.6, fov: 5 },
  R: 0.22,          // lens radius for the cast (near plane 0.1 at fov 60 is a 0.12 x 0.21 box; this covers it)
  MIN: 0.3,         // the closest the lens comes to the pivot (a wall right behind him: closer than this the lens would sit in it)
  IN: 24,           // m/s the lens may come in when something is behind him (a pop of 4 m in one frame is a cut; this is a quick swing in, the near-plane and line-of-sight checks below still keep it out of walls)
  OUT: 2.2,         // ease-out rate after a pull-in (1/s: ~0.5 s to settle)
  LIFT: 0.25, LIFT_MAX: 0.45,  // rise per metre pulled in, and the most it rises (the aim rises 60% of it: a level look)
  CLOSE: 0.9, CLEAR: 1.2,     // a lens nearer than CLOSE is on his head (main.js hides him); it swings to a side with CLEAR behind him
  GLIDE: 1.0,       // seconds for the pivot to glide after a jump
  SWING: 0.3,       // of the glide, the seconds spent swinging onto the line he went along
  JUMP: 0.8,        // a pivot move larger than this in one frame is a jump (door, floor, mount)
};
const smooth = t => t * t * (3 - 2 * t);

export function makeCamRig({ THREE, camera, S3, ground, seaY, oldGlide = false }) {
  const off = new THREE.Vector3(), rt = new THREE.Vector3(), up = new THREE.Vector3(), piv = new THREE.Vector3(), sh = new THREE.Vector3();
  const sv = new THREE.Vector3(), o = new THREE.Vector3(), d = new THREE.Vector3(), push = { x: 0, y: 0, z: 0 }, last = new THREE.Vector3(), from = new THREE.Vector3();
  let glide = 0, snap = true, ctx0 = null;
  // the lens path on a jump: old lens -> old head -> new head -> the lens worked out from the new pivot. The heads are
  // where he was and is, so the line between them is the way he went (through the doorway, onto the saddle): free space
  const way = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()], aim0 = new THREE.Vector3(), lens = new THREE.Vector3(), aim = new THREE.Vector3();
  let path = 0, swing = false;
  function along(pts, s, outv) {                       // the point a share s of the way along a polyline
    let L = 0; for (let i = 1; i < pts.length; i++) L += pts[i].distanceTo(pts[i - 1]);
    let u = s * L; for (let i = 1; i < pts.length; i++) { const l = pts[i].distanceTo(pts[i - 1]); if (u <= l || i === pts.length - 1) return outv.copy(pts[i - 1]).lerp(pts[i], l > 1e-6 ? Math.min(1, u / l) : 1); u -= l; }
    return outv.copy(pts[pts.length - 1]);
  }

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
    const still = !snap && pivot.distanceTo(last) < 0.01;
    // the pivot: snaps on a cut, glides on a jump, follows tightly otherwise
    if (snap) { cam.target.copy(pivot); last.copy(pivot); glide = 0; path = 0; snap = false; cam.hold = Infinity; }
    else if (!oldGlide && Math.abs(pivot.y - last.y) > 1.5 && Math.hypot(pivot.x - last.x, pivot.z - last.z) < 1) { cam.target.copy(pivot); glide = path = 0; cam.hold = Infinity; }   // a floor by key: a cut, as a lift (walking the stairs never jumps)
    else if (pivot.distanceTo(last) > CAM.JUMP) {
      if (oldGlide) { from.copy(cam.target); glide = 1e-6; }
      else {                                              // the pivot snaps; the drawn lens travels the way he went
        // on the line he went along, a step back from where he was: the lens swings onto that line first (from the side
        // a wall would hide him), then follows him through
        way[0].copy(camera.position); way[2].copy(last); way[3].copy(pivot);
        way[1].copy(last).sub(pivot).setY(0).normalize().multiplyScalar(Math.min(1.5, camera.position.distanceTo(last))).add(last); way[1].y = Math.max(last.y, camera.position.y);
        if (S3.ray(last, o.copy(way[1]).sub(last).normalize(), way[1].distanceTo(last))) way[1].copy(last);   // no room behind him: skip it
        swing = blocks(way[0], pivot);                    // only when a wall stands between the lens and where he is now
        if (!swing) way[1].copy(way[0]);
        camera.getWorldDirection(aim0).multiplyScalar(Math.max(0.5, camera.position.distanceTo(last))).add(camera.position);
        cam.target.copy(pivot); cam.hold = Infinity; path = 1e-6;
      }
    }
    last.copy(pivot);
    if (glide > 0) { glide += dt; const s = smooth(Math.min(1, glide / CAM.GLIDE)); cam.target.copy(from).lerp(pivot, s); if (glide >= CAM.GLIDE) glide = 0; }
    else cam.target.lerp(pivot, Math.min(1, dt * 12));

    const sprint = run && ctx === 'street' ? 1 : 0;
    cam.sprint = (cam.sprint || 0) + (sprint - (cam.sprint || 0)) * Math.min(1, dt * 2);
    cam.dist += (cam.want + CAM.sprint.dist * cam.sprint - cam.dist) * Math.min(1, dt * 4);
    const sideGoal = cam.centre ? 0 : P.side;            // a narrow place (an aisle, a corridor): the lens comes in behind him
    cam.side = (cam.side ?? P.side) + (sideGoal - (cam.side ?? P.side)) * Math.min(1, dt * 3);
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
    if (!still || cam.drag || (ctx !== 'interior' && ctx !== 'street')) cam.seek = null;
    else if (cam.seek == null && cam.yawWant == null) {
      const reach = yaw => {                              // the room straight behind him, looking this way
        sv.set(Math.sin(yaw) * Math.cos(cam.pitch), Math.sin(cam.pitch), Math.cos(yaw) * Math.cos(cam.pitch));
        const t = cast(piv, sv, CAM.CLEAR + CAM.R, CAM.R, rt, up);
        return (room && piv.x > room.x0 && piv.x < room.x1 && piv.z > room.z0 && piv.z < room.z1 ? Math.min(t, inRoom(piv, sv, t, room)) : t) - CAM.R;
      };
      if (reach(cam.yaw) < CAM.CLOSE) for (const a of [0.5, -0.5, 1, -1, 1.6, -1.6, 2.4, -2.4, Math.PI]) if (reach(cam.yaw + a) >= CAM.CLEAR) { cam.seek = cam.yaw + a; break; }
    }
    if (cam.seek != null) {
      cam.yaw += (cam.seek - cam.yaw) * Math.min(1, dt * 4); if (Math.abs(cam.seek - cam.yaw) < 0.02) cam.seek = null;
      off.set(Math.sin(cam.yaw) * Math.cos(cam.pitch), Math.sin(cam.pitch), Math.cos(cam.yaw) * Math.cos(cam.pitch));
    }
    // the lens: back along off, pulled in by the first hit, easing out again
    let t = cast(sh, off, cam.dist + CAM.R, CAM.R, rt, up);
    // over the shoulder pulled in hard, but straight behind him there is room: ease the shoulder in (and back out once the
    // shoulder line has room again)
    if (P.side > 0.01) {
      const tc = cast(piv, off, cam.dist + CAM.R, CAM.R, rt, up);
      if (!cam.centre && t < cam.dist && tc > t + 0.4) cam.centre = true;
      else if (cam.centre && t >= Math.min(cam.dist, tc) - 0.05 && side < 0.05) { const ts = cast(sv.copy(piv).addScaledVector(rt, P.side), off, cam.dist + CAM.R, CAM.R, rt, up); if (ts >= tc - 0.2) cam.centre = false; }
    }
    // inside, the lens never leaves the room (glass and doorways have no boxes); while the pivot still glides in through
    // the door it is outside the room, and the lens follows it through the doorway instead of cutting inside
    if (room && sh.x > room.x0 && sh.x < room.x1 && sh.z > room.z0 && sh.z < room.z1) t = Math.min(t, inRoom(sh, off, t, room));
    const free = Math.max(CAM.MIN, Math.min(cam.dist, t - CAM.R));
    const held = cam.hold;                                // last frame's (Infinity on a cut)
    if (!(free >= cam.hold)) cam.hold = cam.hold === Infinity ? free : Math.max(free, cam.hold - CAM.IN * dt); else cam.hold += (free - cam.hold) * Math.min(1, dt * CAM.OUT);
    camera.position.copy(sh).addScaledVector(off, cam.hold);
    const why = cam.why = { t: +t.toFixed(2), hold: +cam.hold.toFixed(2), side: +side.toFixed(2), walked: false, out: 0 };   // for the gate: which step moved the lens
    // pulled in close (a wall behind him, a narrow room): the lens rises over his shoulder instead of filling the frame
    // with his head, up to the ceiling or the first box above
    let aimUp = 0; const lack = Math.max(0, Math.min(cam.dist, cam.want) - cam.hold);
    if (lack > 0.05) {
      let lift = Math.min(CAM.LIFT * lack, CAM.LIFT_MAX); o.set(0, 1, 0);
      const hUp = S3.ray(camera.position, o, lift + CAM.R); if (hUp) lift = Math.min(lift, hUp.t - CAM.R);
      if (room) lift = Math.min(lift, room.y1 - camera.position.y);
      if (P.top != null) lift = Math.min(lift, piv.y + P.top - camera.position.y);   // indoors: never over the heads
      lift = Math.max(0, lift); camera.position.y += lift; aimUp = lift * 0.6;
    }
    // indoors the whole lens (its pitch, the pull-in lift) stays in his eye band: never over the shelf tops and the heads
    if (P.top != null && camera.position.y > piv.y + P.top) { aimUp = Math.max(0, aimUp - (camera.position.y - piv.y - P.top)); camera.position.y = piv.y + P.top; }
    // the ground (outside it is the terrain, not boxes) and the sea
    if (ctx !== 'interior') { const gy = ground(camera.position.x, camera.position.z); if (camera.position.y < gy + 0.4) camera.position.y = gy + 0.4; }
    if (camera.position.y < seaY + 0.3) camera.position.y = seaY + 0.3;
    // near plane: anything the cast slipped past pushes the lens out
    for (let k = 0; k < 2 && S3.push(camera.position, 0.14, push); k++) camera.position.set(camera.position.x + push.x, camera.position.y + push.y, camera.position.z + push.z);
    // last word: he must stay in view. The lift (over a lintel) or the near-plane push (through a thin wall) can put the
    // lens behind something; then drop the lift and walk the lens in along its line until his head is in sight
    if (blocks(camera.position, pivot)) {
      why.walked = true; aimUp = 0; let k = cam.hold;
      for (; k > CAM.MIN; k -= 0.2) { camera.position.copy(sh).addScaledVector(off, k); if (!blocks(camera.position, pivot)) break; }
      // in at the same speed as any pull-in (this was the one step with none: up to 4 m in a frame); a cut goes straight
      cam.hold = Math.max(CAM.MIN, k, held < Infinity ? held - CAM.IN * dt : 0);
      camera.position.copy(sh).addScaledVector(off, cam.hold);
    }
    // the walk-in can leave the lens a hair inside a thin wall or a post: out once more (the near plane would show its inside)
    for (let k = 0; k < 3 && S3.push(camera.position, 0.14, push); why.out += Math.hypot(push.x, push.y, push.z), k++) camera.position.set(camera.position.x + push.x, camera.position.y + push.y, camera.position.z + push.z);
    d.copy(sh); d.y += aimUp;
    if (path > 0) {                                       // on the way: along old lens, old head, new head, this lens
      path += dt; const u = Math.min(1, path / CAM.GLIDE), s = smooth(u), A = swing ? CAM.SWING / CAM.GLIDE : 0;
      lens.copy(camera.position);
      if (A > 0 && u < A) along([way[0], way[1]], smooth(u / A), camera.position);                  // first: onto the line he went along
      else along([way[1], way[2], way[3], lens], smooth((u - A) / (1 - A)), camera.position);   // then through after him
      aim.copy(aim0).lerp(d, s); d.copy(aim);
      if (path >= CAM.GLIDE) { path = 0; camera.position.copy(lens); }
    }
    camera.lookAt(d);
  }
  return { step, cut() { snap = true; }, get gliding() { return glide > 0 || path > 0; } };
}
