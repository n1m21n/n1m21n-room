// The walk bot (S1, research/open-world/19 section 5): from a building's entrance, can a body reach every room it
// declares (solid.userData.rooms) on foot, through the real collision: the same turned boxes the hero walks against
// (open/solids3d.js) and the same body rules as open/main.js (an upright capsule 0.3 m round from a step's height to
// his head, low furniture stops his shins, the floor is the highest walkable box top within a 0.45 m step, he can walk
// off an edge and fall). Headless: no Chrome, so the gate can run it.
//
// It floods the walkable floor on a grid (cell 0.15 m, the hero's own sub-step) from the start, level by level, then
// checks:  reached  every non-outdoor room box has a standing spot in it
//          stuck    a spot he can reach but never leave back to the entrance (a pit, a one-way drop with no way out)
//          falls    a spot inside a room with no box under him (he would stand on the bare ground through the floor)
// and measures every declared door (clear width and height) and flight (rise and going) against the boxes.
//
//   import { walkBot, measureDoors, measureStairs } from './lib/walkbot.mjs'
//   const S = makeSolids(); S.add('b', bakedGroup);   // the building's baked parts, its frame = the world frame
//   walkBot({ solids: S, rooms, start: [x, y, z] })  -> { reached, unreached, stuck, falls, states, ms }
export const BODY = { stepUp: 0.45, r: 0.3, head: 1.75, walkNy: 0.7, shin: 0.85, drop: 0.35 };   // open/main.js STEP_UP, BODY_R, HEAD_Y, WALK_NY
const PROBE = [[0, 0], [0.18, 0], [-0.18, 0], [0, 0.18], [0, -0.18]];
const OUTDOOR = new Set(['square', 'street', 'main_street', 'lane', 'fields']);
const _o = { x: 0, z: 0 };

// the floor he stands on at (x, z) with his feet at `feet`: open/main.js boxFloor + groundAt. { y, box } (box: a box top, not the ground)
export function floorAt(S, x, z, feet, ground = 0, B = BODY) {
  let top = -Infinity;
  for (const [ox, oz] of PROBE) {
    const h = S.down(x + ox, z + oz, feet + B.stepUp, ground - 0.3);
    if (!h || h.n[1] < B.walkNy) continue;
    if ((h.flags & 1) && h.y > feet + 0.06) continue;              // furniture: not stepped onto
    if (h.y > top) top = h.y;
  }
  return top > ground ? { y: top, box: true } : { y: ground, box: top > -Infinity && top >= ground - 1e-3 };
}
// is the body clear standing at (x, z) with feet at y (open/main.js bodyPush finds nothing to push)
export function clear(S, x, z, y, B = BODY) {
  return !S.pushFlat(x, z, y + B.stepUp, y + B.head, B.r, _o) && !S.pushFlat(x, z, y + 0.08, y + B.stepUp, B.r * B.shin, _o, f => (f & 1) === 1);
}

export function walkBot({ solids: S, rooms, start, cell = 0.15, pad = 4, ground = () => 0, maxStates = 600000, B = BODY }) {
  const t0 = performance.now();
  const inner = rooms.filter(r => !OUTDOOR.has(r.space));
  const bx = [Infinity, Infinity, -Infinity, -Infinity];
  for (const r of inner) { bx[0] = Math.min(bx[0], r.box[0]); bx[1] = Math.min(bx[1], r.box[2]); bx[2] = Math.max(bx[2], r.box[3]); bx[3] = Math.max(bx[3], r.box[5]); }
  bx[0] = Math.min(bx[0], start[0]) - pad; bx[1] = Math.min(bx[1], start[2]) - pad; bx[2] = Math.max(bx[2], start[0]) + pad; bx[3] = Math.max(bx[3], start[2]) + pad;
  const NI = Math.ceil((bx[2] - bx[0]) / cell), NJ = Math.ceil((bx[3] - bx[1]) / cell);
  const X = i => bx[0] + (i + 0.5) * cell, Z = j => bx[1] + (j + 0.5) * cell;
  // a state: a cell and a level (feet to 2 cm); id = index into the arrays
  const key = new Map(), sx = [], sz = [], sy = [], si = [], sj = [], onBox = [], edges = [];
  const id = (i, j, y, box) => {
    const k = (i * NJ + j) * 4096 + Math.round((y + 10) * 50); let n = key.get(k);
    if (n == null) { n = sx.length; key.set(k, n); sx.push(X(i)); sz.push(Z(j)); sy.push(y); si.push(i); sj.push(j); onBox.push(box); edges.push([]); }
    return n;
  };
  const i0 = Math.floor((start[0] - bx[0]) / cell), j0 = Math.floor((start[2] - bx[1]) / cell);
  const f0 = floorAt(S, X(i0), Z(j0), start[1], ground(X(i0), Z(j0)), B);
  const s0 = id(i0, j0, f0.y, f0.box), q = [s0], seen = new Set([s0]);
  const blockedStart = !clear(S, X(i0), Z(j0), f0.y, B);
  while (q.length && sx.length < maxStates) {
    const s = q.shift(), y = sy[s];
    for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const i = si[s] + di, j = sj[s] + dj; if (i < 0 || j < 0 || i >= NI || j >= NJ) continue;
      const x = X(i), z = Z(j);
      if (!clear(S, x, z, y, B)) continue;                         // a wall, a riser too tall, a counter: he is pushed back
      const f = floorAt(S, x, z, y, ground(x, z), B);
      if (!clear(S, x, z, f.y, B)) continue;                        // up a step into a gap too low for him
      const n = id(i, j, f.y, f.box);
      edges[s].push(n);
      if (!seen.has(n)) { seen.add(n); q.push(n); }
    }
  }
  // back to the start from everywhere he got to (walked edges reversed)
  const rev = sx.map(() => []); edges.forEach((l, a) => l.forEach(b => rev[b].push(a)));
  const back = new Set([s0]), q2 = [s0];
  while (q2.length) { const s = q2.pop(); for (const a of rev[s]) if (!back.has(a)) { back.add(a); q2.push(a); } }
  const inBox = (b, s) => sx[s] >= b[0] && sx[s] <= b[3] && sz[s] >= b[2] && sz[s] <= b[5] && sy[s] >= b[1] - 0.1 && sy[s] <= b[4];
  const reached = [], unreached = [];
  for (const r of inner) {
    let at = null; for (const s of seen) if (inBox(r.box, s) && back.has(s)) { at = s; break; }
    (at != null ? reached : unreached).push({ space: r.space, box: r.box, at: at != null ? [+sx[at].toFixed(2), +sy[at].toFixed(2), +sz[at].toFixed(2)] : null });
  }
  const stuck = [], falls = [];
  for (const s of seen) {
    if (!back.has(s)) stuck.push([+sx[s].toFixed(2), +sy[s].toFixed(2), +sz[s].toFixed(2)]);
    if (!onBox[s] && inner.some(r => inBox(r.box, s))) falls.push([+sx[s].toFixed(2), +sy[s].toFixed(2), +sz[s].toFixed(2)]);
  }
  const spaces = [...new Set(inner.map(r => r.space))], got = new Set(reached.map(r => r.space));
  return { spaces: spaces.length, spacesReached: spaces.filter(s => got.has(s)).length, unreachedSpaces: spaces.filter(s => !got.has(s)),
    reached, unreached, stuck, falls, states: seen.size, capped: sx.length >= maxStates, blockedStart, ms: Math.round(performance.now() - t0),
    pathTo: space => { const r = reached.find(x => x.space === space); return r?.at; } };
}

// every declared door's clear opening, measured through the collision: width along the door's plane (a thin vertical
// probe from 0.1 m to 1.8 m high must be clear), the least of 5 cuts from 0.3 m before the plane to 0.3 m after it (a
// leaf hooked open just behind the frame narrows it); height straight up from the sill's middle to the first box.
// ok: width within 5 cm; height no lower than declared (5 cm), as glass set above a door head (phys none) is seen,
// not hit, and the declared height is the one the eye reads
export function measureDoors(S, doors, tol = 0.05) {
  return doors.map(d => {
    const [x, y, z] = d.at, [nx, nz] = d.n, tx = -nz, tz = nx;
    let w = Infinity;
    for (const s of [-0.3, -0.15, 0, 0.15, 0.3]) {
      const cx = x + nx * s, cz = z + nz * s, free = u => !S.pushFlat(cx + tx * u, cz + tz * u, y + 0.1, y + Math.min(1.8, d.h - 0.05), 0.005, _o);
      let a = 0, b = 0; if (free(0)) { while (a < 6 && free(-(a + 0.01))) a += 0.01; while (b < 6 && free(b + 0.01)) b += 0.01; }
      w = Math.min(w, a + b);
    }
    const hit = S.ray({ x, y: y + 0.05, z }, { x: 0, y: 1, z: 0 }, 12), h = +((hit ? hit.t : 12) + 0.05).toFixed(2);
    w = +w.toFixed(2);
    return { a: d.a, b: d.b, declared: [d.w, d.h], measured: [w, h], ok: Math.abs(w - d.w) <= tol && h >= d.h - tol };
  });
}
// every declared flight: walk the floor from its foot to its head in 1 cm steps (the highest of 3 probes 6 mm apart,
// so a seam between two treads is not a hole); risers are jumps over 2 cm. rise = the mean jump, going = the mean
// run between jumps. ok: rise within 1 cm, going within 3 cm, the count exact
export function measureStairs(S, stairs, ground = 0) {
  return stairs.map(st => {
    const [x0, y0, z0] = st.at, [x1, , z1] = st.top, L = Math.hypot(x1 - x0, z1 - z0), n = Math.ceil(L / 0.01), jumps = [];
    const ux = (x1 - x0) / L, uz = (z1 - z0) / L;
    let prev = null, feet = y0;
    for (let k = 0; k <= n; k++) {
      const x = x0 + (x1 - x0) * k / n, z = z0 + (z1 - z0) * k / n;
      let y = -Infinity;
      for (const o of [0, -0.006, 0.006]) { const h = S.down(x + ux * o, z + uz * o, feet + 0.45, ground - 0.3); if (h && h.n[1] > 0.7) y = Math.max(y, h.y); }
      y = Math.max(y, ground);
      if (prev != null && Math.abs(y - prev) > 0.02) jumps.push({ at: k * L / n, dy: y - prev });
      prev = y; feet = y;
    }
    const rise = jumps.length ? jumps.reduce((a, j) => a + Math.abs(j.dy), 0) / jumps.length : 0;
    const going = jumps.length > 1 ? (jumps.at(-1).at - jumps[0].at) / (jumps.length - 1) : 0;
    return { name: st.name, declared: [st.n, st.rise, st.going], measured: [jumps.length, +rise.toFixed(3), +going.toFixed(3)],
      ok: jumps.length === st.n && Math.abs(rise - st.rise) <= 0.01 && (st.n < 2 || Math.abs(going - st.going) <= 0.03) };
  });
}
