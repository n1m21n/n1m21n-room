// A townsperson on a two-wheeler near him pulls to the kerb, swings off, leaves it parked, walks across the pavement to
// the street's front for their errand, walks back, swings on and rides away: riders were only ever spawned mounted, so
// nobody was seen getting on or off, or leaving a parked bike. The leg over is the hero's (main.js swingPose) on the
// rider's own body. One at a time; the bike stays a car of its lane, so the rest of the traffic treats it as a stopped
// one (queues or goes round).
import * as THREE from 'three';

const SWING = 1.0, BESIDE = 0.5;        // [S: shapes] seconds for a leg over; how far beside the bike's middle they stand
const EVERY = 20;                       // [S: town] seconds between two such stops near him
const NEAR = [8, 35];                   // [S: shapes] metres from him a stop starts at: seen, and not on top of him
const KERB = 0.95;                      // [S: shapes] metres from the road's edge to the bike's middle: room to stand beside it
const DRIFT = 0.8;                      // metres the lane's middle must be in from that spot, else there is nowhere to pull to
const STAND = [3, 6];                   // [S: town] seconds stood by it with no pavement to cross
const TURN = 0.8;                       // [S: shapes] seconds to turn from the bike to the kerb once off
const ERRAND = [6, 14];                 // [S: town] seconds at the street's front on their errand
const PACE = 1.1;                       // [S: shapes] m/s across the pavement (a short, unhurried walk)
const FRONT = 0.45;                     // [S: shapes] metres short of the walk's front edge they stop at (the doorstep)

const _ease = x => x * x * (3 - 2 * x), _seg = (k, a, b) => _ease(THREE.MathUtils.clamp((k - a) / (b - a), 0, 1));

export function makeKerbStop({ lanesOf, inBox, seated, stats, walk = null }) {   // walk: { w, y } the pavement's width and its kerb height
  let now = null, wait = 8;
  const clock = { t: 0 };

  // may this rider stop here: the kerb lane, a clear run to a free spot, nothing about to happen on the way
  function spot(T, c, cars) {
    if (!c.two || !c.rider || !c.pts) return null;
    const no = w => ((stats.kerbNo ??= {})[w] = (stats.kerbNo[w] || 0) + 1, null);   // the gate reports why none fitted
    if (c.hit || c.held > 0 || c.v > 14) return no('moving');
    const R = T.R, lanes = lanesOf(R), li = +c.lane.split(':')[1];
    if (R.kind === 'lane' || li !== lanes.length - 1) return no('lane');
    const side = -c.dir, to = side * (R.w / 2 - KERB), pass = to - c.lat, from = c.pass || 0;   // pass: sideways from the lane's middle
    if ((pass - from) * side < DRIFT) return no('drift');
    const run = c.v * c.v / 4 + 8, x = c.x + c.dir * run;                                   // a firm, not sharp, brake (2 m/s2) plus room to drift over
    if (x < T.lo + 6 || x > T.hi - 6) return no('end');
    if (c.next && !c.next.straight && (c.next.a - x) * c.dir < 8) return no('turn');
    for (const q of T.stops || []) { const d = (q.s - c.x) * c.dir; if (q.dir === c.dir && d > -6 && d < run + 25) return no('signal'); }
    for (let i = 1; i <= 6; i++) if (inBox(T, { x: c.x + c.dir * run * i / 6, lat: c.lat, pass: from + (pass - from) * _seg(i / 6, 0, 0.7), len: c.len, wid: (c.wid || 0.8) + 2 * BESIDE })) return no('box' + i);
    for (const o of cars) if (o !== c && o.dir === c.dir && (o.x - c.x) * c.dir > 0 && (o.x - x) * c.dir < o.len + 3 && Math.abs(o.lat + (o.pass || 0) - to) < 2) return no('car');
    return { x, run, pass, from };
  }

  function start(T, c, p) {
    now = { T, c, phase: 'pull', t: 0, x0: c.x, run: p.run, x: p.x, pass: p.pass, from: p.from, stand: STAND[0] + (c.rider.P.h * 37 % 1) * (STAND[1] - STAND[0]) };
    c.halt = now; stats.halts = (stats.halts || 0) + 1;
  }

  // once a frame: end a stop whose bike left, or look for one. any: a test asks for one now, at any distance
  function pick(dt, live, hero, any = false) {
    clock.t += dt;
    if (now && (!now.c.rider || now.c.down || !now.T.cars.includes(now.c) || live.get(now.T.k) !== now.T)) end();
    if (now) return false;
    if (!any && (wait -= dt) > 0) return false;
    wait = 1;                                                                  // none fits now: look again in a second
    for (const T of live.values()) {
      if (T.short) continue;
      for (const c of T.cars) {
        if (!c.m) continue;
        const d = Math.hypot(c.m.position.x - hero.x, c.m.position.z - hero.z);
        if (!any && (d < NEAR[0] || d > NEAR[1])) continue;
        const p = spot(T, c, T.cars); if (!p) continue;
        start(T, c, p); wait = EVERY; return true;
      }
    }
    return false;
  }

  function end() { const c = now.c; c.halt = null; c.passTo = 0; c.passX = null; if (c.rider) { c.rider.root.position.set(0, 0, 0); sit(c); } now = null; }

  // back on the seat exactly as the traffic poses them
  function sit(c) {
    const rd = c.rider, M = c.pts;
    rd.g.position.set(M.seat?.[0] || 0, 0, M.seat?.[2] || 0); rd.g.rotation.set(0, 0, 0);
    seated(c);
  }

  // before the lane's step: it brakes to its spot
  function obstacles(T, c, list) { if (c.halt?.phase === 'pull') list.push({ x: c.halt.x + c.dir * (c.len / 2 + 2), w: 0, stop: true, why: 'halt', own: c }); }

  // where they stand, in the bike's frame: traffic keeps left, so the kerb is on the rider's left (+x)
  const beside = c => ({ x: (c.pts.seat?.[0] || 0) + BESIDE, z: (c.pts.seat?.[2] || 0) - 0.05 });

  // the leg over at k (0 standing beside it .. 1 seated), the same curve as the hero's
  function swing(c, k) {
    const rd = c.rider, M = c.pts, B = rd.bones, names = Object.keys(B), A = beside(c);
    rd.root.position.set(0, 0, 0); sit(c);
    const sat = names.map(n => B[n].quaternion.clone()), root = rd.root.position.clone(), at = rd.g.position.clone();
    rd.walk(0, 0); rd.root.position.z = 0;
    const move = _seg(k, 0.3, 0.85), sitting = _seg(k, 0.55, 1), arms = _seg(k, 0, 0.35), standY = rd.root.position.y;
    names.forEach((n, i) => B[n].quaternion.slerp(sat[i], /arm|hand|shoulder|idx|mid|rng|pky|thb/.test(n) ? arms : sitting));
    rd.g.position.set(A.x + (at.x - A.x) * move, 0, A.z + (at.z - A.z) * move);
    rd.root.position.set(0, standY + (root.y - standY) * sitting, root.z * sitting);
    const lean = 0.45 * Math.sin(Math.PI * _seg(k, 0, 1));                     // leaning over the bars as the leg goes over behind
    rd.more('spine', lean); rd.more('chest', lean * 0.5); rd.more('neck', -lean * 0.9);
    const pegs = M.pedals || (M.pegs ? [[M.ride === 'scooter' ? 0.12 : 0.2, M.pegs[1], M.pegs[2]], [M.ride === 'scooter' ? -0.12 : -0.2, M.pegs[1], M.pegs[2]]] : null);
    if (!pegs) return;
    const sx = M.seat?.[0] || 0, sy = (M.seat?.[1] ?? 0.8) - (c.drop || 0), sz = M.seat?.[2] || 0;
    const stand = new THREE.Vector3(A.x + 0.1, 0, A.z), from = new THREE.Vector3(A.x - 0.1, 0, A.z);   // on the +x side the right leg is the near one: it goes over
    const over = new THREE.Vector3(sx, sy + 0.3, sz - 0.6), u = _seg(k, 0.12, 0.82), end = new THREE.Vector3(...pegs[1]);                    // pegs: [0] +x, [1] -x
    const mid = over.multiplyScalar(2).addScaledVector(from, -0.5).addScaledVector(end, -0.5);   // a curve through the point over the tail
    const moved = from.multiplyScalar((1 - u) * (1 - u)).addScaledVector(mid, 2 * u * (1 - u)).addScaledVector(end, u * u);
    stand.lerp(new THREE.Vector3(...pegs[0]), _seg(k, 0.75, 1));
    c.m.updateWorldMatrix(true, true);
    c.m.localToWorld(stand); c.m.localToWorld(moved);
    rd.grip(null, [stand, moved], c.m, false);                                 // grip takes [left, right]
  }

  // stood beside it: turned to the kerb, weight shifting
  function standing(c, t, left) {
    const rd = c.rider, A = beside(c);
    rd.root.position.set(0, 0, 0); rd.idle(clock.t, 'hang');
    rd.g.position.set(A.x, 0, A.z); rd.g.rotation.set(0, Math.PI / 2 * _seg(Math.min(t, left), 0, 0.6), 0);
  }

  // the errand: the way from beside the bike, over the kerb, to the doorstep at the walk's front (bike frame, +x the kerb)
  // and back. The kerb line is where the road's edge is from the bike's middle now
  function across(c, H) {
    const A = beside(c), edge = (H.T.R.w / 2 - Math.abs(c.lat + (c.pass || 0))) + (c.pts.seat?.[0] || 0);
    return { A, edge, to: walk ? edge + walk.w - FRONT : A.x };
  }
  // on the way at x (bike frame), facing out (+1) or back (-1): a stride on the road, a step up at the kerb
  function walking(c, H, x, dirn) {
    const rd = c.rider, W = across(c, H), up = walk ? walk.y * _seg(x, W.edge - 0.12, W.edge + 0.12) : 0;
    H.ph = (H.ph || 0) + 1 / 30 * (2.4 + PACE * 3);
    rd.root.position.set(0, 0, 0); rd.walk(H.ph, Math.min(1, PACE * 1.5)); rd.ease?.(1 / 30);
    rd.g.position.set(x, up, W.A.z); rd.g.rotation.set(0, dirn * Math.PI / 2, 0);
  }
  function there(c, H, t) {
    const rd = c.rider, W = across(c, H);
    rd.root.position.set(0, 0, 0); rd.idle(clock.t, 'hang');
    rd.g.position.set(W.to, walk ? walk.y : 0, W.A.z); rd.g.rotation.set(0, Math.PI / 2, 0);
  }

  // after the lane's step, for each of its cars: hold the one stopping and pose them
  function hold(c, dt) {
    const H = c.halt; if (!H) return;
    if (H !== now) { c.halt = null; return; }
    if (c.hit) return end();                                                   // knocked: the knock takes over
    c.held = 0;
    if (H.phase === 'pull') {
      const done = THREE.MathUtils.clamp((c.x - H.x0) * c.dir / (H.run * 0.8), 0, 1);
      c.pass = c.passTo = H.from + (H.pass - H.from) * _ease(done); c.passX = null; H.t += dt;
      if (c.v < 0.2 && H.t > 0.5) { if (done < 0.6) return end(); H.pass = c.pass; H.phase = 'off'; H.t = 0; c.v = 0; }
      else if (H.t > 12) return end();                                          // held short of it: rides on
      return;
    }
    c.why = { k: 'halt' };
    if (H.phase === 'go') {
      H.t += dt; c.pass = c.passTo = H.pass * (1 - _ease(Math.min(1, H.t / 2))); c.passX = null;
      if (H.t >= 2) { c.pass = 0; c.passTo = null; c.halt = null; now = null; }
      return;
    }
    c.v = 0; c.x = c.px; c.pass = c.passTo = H.pass; c.passX = null;
    H.t += dt;
    if (H.phase === 'off') { swing(c, 1 - Math.min(1, H.t / SWING)); if (H.t >= SWING) { H.phase = 'stand'; H.t = 0; } }
    else if (H.phase === 'stand') {
      const W = across(c, H), far = W.to - W.A.x;
      if (walk && far > 0.5) { standing(c, H.t, TURN); if (H.t >= TURN) { H.phase = 'out'; H.t = 0; H.far = far; H.stay = ERRAND[0] + (c.rider.P.h * 53 % 1) * (ERRAND[1] - ERRAND[0]); } }
      else { standing(c, H.t, H.stand - H.t); if (H.t >= H.stand) { H.phase = 'on'; H.t = 0; } }
    }
    else if (H.phase === 'out') { const W = across(c, H), k = Math.min(1, H.t * PACE / H.far); walking(c, H, W.A.x + H.far * k, 1); if (k >= 1) { H.phase = 'there'; H.t = 0; } }
    else if (H.phase === 'there') { there(c, H, H.t); if (H.t >= H.stay) { H.phase = 'back'; H.t = 0; } }
    else if (H.phase === 'back') { const W = across(c, H), k = Math.min(1, H.t * PACE / H.far); walking(c, H, W.A.x + H.far * (1 - k), -1); if (k >= 1) { H.phase = 'turn'; H.t = 0; } }
    else if (H.phase === 'turn') {                                          // back beside it, facing the bike: turn to its bars
      const rd = c.rider, A = beside(c); rd.root.position.set(0, 0, 0); rd.idle(clock.t, 'hang');
      rd.g.position.set(A.x, 0, A.z); rd.g.rotation.set(0, -Math.PI / 2 * (1 - _seg(H.t, 0, TURN)), 0);
      if (H.t >= TURN) { H.phase = 'on'; H.t = 0; } }
    else if (H.phase === 'on') {
      swing(c, Math.min(1, H.t / SWING));
      if (H.t >= SWING) { c.rider.root.position.set(0, 0, 0); sit(c); H.phase = 'wait'; H.t = 0; }
    } else if (H.phase === 'wait') {                                            // a gap behind, then out
      const clear = !H.T.cars.some(o => o !== c && o.dir === c.dir && o.v > 1 && (c.x - o.x) * c.dir > -1 && (c.x - o.x) * c.dir < 9 && Math.abs(o.lat + (o.pass || 0) - c.lat) < 1.8);
      if (clear || H.t > 8) { H.phase = 'go'; H.t = 0; }
    }
  }

  // off the seat: the traffic must not re-pose them on it
  const posed = c => !!c.halt && c.halt.phase !== 'pull' && c.halt.phase !== 'go' && c.halt.phase !== 'wait';
  return { pick, obstacles, hold, posed, now: () => now };
}
