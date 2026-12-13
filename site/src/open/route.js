// Plan 22 R4: the way from one point to another over the town's road graph (the same roads traffic drives, towngen.js
// junctions). A node is a station on a road: its two ends, its junctions, and where the start and goal meet it. Edges run
// along a road between neighbouring stations, and across a junction to the other road. A* with the straight line as the
// guess.
//   makeRouter(town) -> { route(ax, az, bx, bz) -> { pts: [[x, z], ...], len } | null, nearest(x, z) -> { k, s, d } | null }
// pts start where he stands and end at the goal, through the nearest road points on either end.
const SKIP = new Set();                               // alleys too: he walks; some lanes join the rest only through one

export function makeRouter(town) {
  const roads = town.roads, ok = k => !SKIP.has(roads[k].kind) && roads[k].pts.length >= 2;
  const cumOf = R => R.__cum ||= R.pts.reduce((a, p, m) => (a.push(m ? a[m - 1] + Math.hypot(p[0] - R.pts[m - 1][0], p[1] - R.pts[m - 1][1]) : 0), a), []);
  const total = R => { const c = cumOf(R); return c[c.length - 1]; };
  function along(R, s) {
    const c = cumOf(R), P = R.pts; s = Math.max(0, Math.min(c[c.length - 1], s));
    let m = 1; while (m < c.length - 1 && c[m] < s) m++;
    const L = c[m] - c[m - 1] || 1, t = (s - c[m - 1]) / L;
    return [P[m - 1][0] + (P[m][0] - P[m - 1][0]) * t, P[m - 1][1] + (P[m][1] - P[m - 1][1]) * t];
  }
  function project(R, x, z) {
    const c = cumOf(R), P = R.pts; let best = Infinity, s = 0;
    for (let m = 1; m < P.length; m++) {
      const [ax, az] = P[m - 1], [bx, bz] = P[m], dx = bx - ax, dz = bz - az, L2 = dx * dx + dz * dz || 1;
      const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / L2)), d = Math.hypot(x - ax - dx * t, z - az - dz * t);
      if (d < best) { best = d; s = c[m - 1] + t * Math.sqrt(L2); }
    }
    return { s, d: best };
  }
  // the nearest drivable road point, looking out ring by ring over the town's cell index
  function nearest(x, z) {
    const ci = town.ci(x), cj = town.cj(z); let best = null;
    for (let r = 0; r <= 6; r++) {
      for (let i = ci - r; i <= ci + r; i++) for (let j = cj - r; j <= cj + r; j++) {
        if (Math.max(Math.abs(i - ci), Math.abs(j - cj)) !== r) continue;
        const e = town.index.get(i + ',' + j); if (!e) continue;
        for (const k of e.roads) { if (!ok(k) || !inMain(k)) continue; const p = project(roads[k], x, z); if (!best || p.d < best.d) best = { k, s: p.s, d: p.d }; }
      }
      if (best && best.d < r * 40) break;                                    // nothing in a further ring can be nearer
    }
    return best;
  }
  // the links between roads, both ways, for the whole network at the first route asked for (once): where two centre lines
  // cross, and where a road's end stops on or near another road (a lane ending at a main road's kerb). towngen's own
  // junctions (traffic's) are a subset of these: they ask for the centre line inside the other carriageway.
  let links = null;
  function allLinks() {
    links = new Map(); const seen = new Set();
    const push = (k, s, q, s2) => { const id = k + ':' + q + ':' + Math.round(s / 3); if (seen.has(id)) return; seen.add(id); const a = links.get(k); const v = { s, other: q, s2 }; if (a) a.push(v); else links.set(k, [v]); };
    const link = (k, s, q, s2) => { push(k, s, q, s2); push(q, s2, k, s); };
    const G = 40, grid = new Map(), segs = [];
    roads.forEach((R, k) => { if (!ok(k)) return; const c = cumOf(R);
      for (let m = 1; m < R.pts.length; m++) { const [ax, az] = R.pts[m - 1], [bx, bz] = R.pts[m], id = segs.length; segs.push({ k, ax, az, bx, bz, s0: c[m - 1], L: c[m] - c[m - 1] });
        for (let i = Math.floor(Math.min(ax, bx) / G); i <= Math.floor(Math.max(ax, bx) / G); i++) for (let j = Math.floor(Math.min(az, bz) / G); j <= Math.floor(Math.max(az, bz) / G); j++) { const key = i + ',' + j; const a = grid.get(key); if (a) a.push(id); else grid.set(key, [id]); } } });
    // crossings
    for (const ids of grid.values()) for (let x = 0; x < ids.length; x++) for (let y = x + 1; y < ids.length; y++) {
      const A = segs[ids[x]], B = segs[ids[y]]; if (A.k === B.k) continue;
      const rx = A.bx - A.ax, rz = A.bz - A.az, sx = B.bx - B.ax, sz = B.bz - B.az, den = rx * sz - rz * sx; if (Math.abs(den) < 1e-9) continue;
      const qx = B.ax - A.ax, qz = B.az - A.az, t = (qx * sz - qz * sx) / den, u = (qx * rz - qz * rx) / den;
      if (t >= 0 && t <= 1 && u >= 0 && u <= 1) link(A.k, A.s0 + t * A.L, B.k, B.s0 + u * B.L);
    }
    // ends that stop on or near another road
    roads.forEach((R, k) => { if (!ok(k)) return; const tot = total(R);
      for (const [end, [x, z]] of [[0, R.pts[0]], [tot, R.pts[R.pts.length - 1]]]) {
        const cand = new Set(grid.get(Math.floor(x / G) + ',' + Math.floor(z / G)) || []); let best = null;
        for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const id of grid.get((Math.floor(x / G) + i) + ',' + (Math.floor(z / G) + j)) || []) cand.add(id);
        for (const id of cand) { const S = segs[id]; if (S.k === k) continue; const dx = S.bx - S.ax, dz = S.bz - S.az, L2 = dx * dx + dz * dz || 1, t = Math.max(0, Math.min(1, ((x - S.ax) * dx + (z - S.az) * dz) / L2)), d = Math.hypot(x - S.ax - dx * t, z - S.az - dz * t);
          if (d < roads[S.k].w / 2 + Math.max(4, R.w) && (!best || d < best.d)) best = { d, q: S.k, s2: S.s0 + t * S.L }; }
        if (best) link(k, end, best.q, best.s2);
      }
    });
  }
  const juncs = k => (links || allLinks(), links.get(k) || []);
  // the one connected network: a few plan lanes float clear of every other road (tests/route-net.mjs lists them); a way
  // never starts or ends on one of those, it walks over to the nearest road that goes somewhere
  let main = null;
  const inMain = k => { if (!main) { let best = null; const done = new Set();
    roads.forEach((R, k) => { if (!ok(k) || done.has(k)) return; const seen = new Set([k]), st = [k]; while (st.length) for (const J of juncs(st.pop())) if (!seen.has(J.other)) { seen.add(J.other); st.push(J.other); }
      for (const q of seen) done.add(q); if (!best || seen.size > best.size) best = seen; });
    main = best || new Set(); } return main.has(k); };
  const linkCount = () => (links || allLinks(), [...links.values()].reduce((n, a) => n + a.length, 0));
  // the stations of road k: its ends, its junctions, and any extra (start, goal, a junction's landing from another road)
  function stations(k, extra) {
    const R = roads[k], out = [0, total(R), ...juncs(k).map(J => J.s), ...(extra.get(k) || [])];
    return [...new Set(out.map(s => Math.round(s * 10) / 10))].sort((a, b) => a - b);
  }

  function route(ax, az, bx, bz) {
    const A = nearest(ax, az), B = nearest(bx, bz); if (!A || !B) return null;
    // already on the goal's own last leg (a big lot whose middle is far from its road): straight on, not back to the road
    const crow = Math.hypot(bx - ax, bz - az); if (crow <= B.d) return { pts: [[ax, az], [bx, bz]], len: crow };
    const goal = along(roads[B.k], B.s), extra = new Map(), add = (k, s) => { const a = extra.get(k) || []; a.push(s); extra.set(k, a); };
    add(A.k, A.s); add(B.k, B.s);
    const key = (k, s) => k + ':' + (Math.round(s * 10) / 10), hGuess = (k, s) => { const [x, z] = along(roads[k], s); return Math.hypot(x - goal[0], z - goal[1]); };
    const open = [{ k: A.k, s: A.s, g: 0, f: hGuess(A.k, A.s) }], from = new Map(), cost = new Map([[key(A.k, A.s), 0]]);
    let end = null, n = 0;
    while (open.length && n++ < 20000) {
      let bi = 0; for (let i = 1; i < open.length; i++) if (open[i].f < open[bi].f) bi = i;
      const cur = open.splice(bi, 1)[0], ck = key(cur.k, cur.s);
      if (cur.g > (cost.get(ck) ?? Infinity)) continue;
      if (cur.k === B.k && Math.abs(cur.s - B.s) < 0.15) { end = cur; break; }
      const st = stations(cur.k, extra), i0 = st.findIndex(s => s >= cur.s - 0.05), nb = [];
      if (i0 > 0) nb.push({ k: cur.k, s: st[i0 - 1], w: cur.s - st[i0 - 1] });
      const up = st.find(s => s > cur.s + 0.05); if (up !== undefined) nb.push({ k: cur.k, s: up, w: up - cur.s });
      for (const J of juncs(cur.k)) if (Math.abs(J.s - cur.s) < 0.6) { add(J.other, J.s2); nb.push({ k: J.other, s: J.s2, w: 0.5 }); }
      for (const q of nb) {
        const g = cur.g + q.w, qk = key(q.k, q.s);
        if (g < (cost.get(qk) ?? Infinity)) { cost.set(qk, g); from.set(qk, ck); open.push({ k: q.k, s: q.s, g, f: g + hGuess(q.k, q.s) }); }
      }
    }
    if (!end) return null;
    // walk back, then draw each leg along its road
    const chain = []; for (let k = key(end.k, end.s); k; k = from.get(k)) { const [rk, s] = k.split(':'); chain.unshift({ k: +rk, s: +s }); }
    const pts = [[ax, az]];
    for (let i = 0; i < chain.length; i++) {
      const a = chain[i], b = chain[i + 1];
      if (!b || b.k !== a.k) { pts.push(along(roads[a.k], a.s)); continue; }
      const dir = Math.sign(b.s - a.s) || 1;
      for (let s = a.s; dir > 0 ? s < b.s : s > b.s; s += dir * 4) pts.push(along(roads[a.k], s));
    }
    pts.push([bx, bz]);
    let len = 0; for (let i = 1; i < pts.length; i++) len += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    return { pts, len };
  }
  // islands: how many roads one search can reach from road k (tests: the network is one piece)
  function reach(k) { const seen = new Set([k]), st = [k]; while (st.length) for (const J of juncs(st.pop())) if (!seen.has(J.other)) { seen.add(J.other); st.push(J.other); } return seen.size; }
  return { route, nearest, linkCount, reach, inMain, drivable: () => roads.filter((R, k) => ok(k)).length };
}

// how far along a route he still has to go, from the point of it nearest him (and how far off it he is)
export function remaining(pts, x, z) {
  let best = Infinity, bi = 1, bt = 0;
  for (let i = 1; i < pts.length; i++) {
    const [ax, az] = pts[i - 1], [bx, bz] = pts[i], dx = bx - ax, dz = bz - az, L2 = dx * dx + dz * dz || 1;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / L2)), d = Math.hypot(x - ax - dx * t, z - az - dz * t);
    if (d < best) { best = d; bi = i; bt = t; }
  }
  const [ax, az] = pts[bi - 1], [bx, bz] = pts[bi]; let left = Math.hypot(bx - ax, bz - az) * (1 - bt);
  for (let i = bi + 1; i < pts.length; i++) left += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
  // the point ~12 m ahead along it: where the on-screen arrow points (it follows the road, not the crow's line)
  let need = 12, ahead = pts[pts.length - 1], cx = ax + (bx - ax) * bt, cz = az + (bz - az) * bt;
  for (let i = bi; i < pts.length; i++) { const [px, pz] = pts[i], L = Math.hypot(px - cx, pz - cz); if (L >= need) { ahead = [cx + (px - cx) * need / L, cz + (pz - cz) * need / L]; break; } need -= L; cx = px; cz = pz; }
  return { left, off: best, ahead };
}
