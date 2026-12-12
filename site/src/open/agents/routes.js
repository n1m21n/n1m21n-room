import { dm } from '../../pow.js';
// Plan 31 T4, step 3: a driver turns because the place they are going lies that way, not on a dice roll. The road
// network as a graph (junctions and road ends are nodes, road stretches are edges); a driver holds a destination and,
// at each junction, takes the way out with the shortest road distance left (L3: the cheapest option; drivers know
// their own town). Where people drive to is where the town's floor space is: trips are drawn to a lot in proportion
// to its floor area (ITE Trip Generation: trips attracted scale with gross floor area).
//   makeRoutes(roads, junctionsOf, { usable }) -> { nodeAt(k, s), pick(u), toward(dest, k, s, dir, J) }
//   toward -> null (no route) | { arrived } | { turn: false } | { turn: true, dir2 }

const len = R => { if (R.cum) return R.total; let L = 0; for (let m = 1; m < R.pts.length; m++) L += dm.hypot(R.pts[m][0] - R.pts[m - 1][0], R.pts[m][1] - R.pts[m - 1][1]); return L; };
function pointAt(R, s) {
  let acc = 0;
  for (let m = 1; m < R.pts.length; m++) { const [ax, az] = R.pts[m - 1], [bx, bz] = R.pts[m], L = dm.hypot(bx - ax, bz - az); if (acc + L >= s) { const t = (s - acc) / (L || 1); return [ax + (bx - ax) * t, az + (bz - az) * t]; } acc += L; }
  return R.pts.at(-1);
}

export function makeRoutes(roads, junctionsOf, { usable = () => true, lots = [] } = {}) {
  const nodes = [], along = new Map();                                   // along: road k -> [{ s, n }] sorted by s
  const add = (k, s) => { const n = nodes.length, [x, z] = pointAt(roads[k], s); nodes.push({ k, s, x, z, out: [] }); return n; };
  roads.forEach((R, k) => {
    if (!usable(k)) return;
    const L = len(R), ss = [0, L, ...junctionsOf(k).filter(J => usable(J.other)).map(J => J.s)].sort((a, b) => a - b);
    const list = []; for (const s of ss) if (!list.length || s - list.at(-1).s > 1) list.push({ s, n: add(k, s) });
    along.set(k, list);
    for (let i = 1; i < list.length; i++) { const a = list[i - 1], b = list[i], d = b.s - a.s; nodes[a.n].out.push([b.n, d]); nodes[b.n].out.push([a.n, d]); }
  });
  const nodeAt = (k, s) => { const list = along.get(k); if (!list) return -1; let best = -1, bd = Infinity; for (const e of list) { const d = Math.abs(e.s - s); if (d < bd) { bd = d; best = e.n; } } return best; };
  // a junction joins the two roads' nodes at no cost
  roads.forEach((R, k) => { if (!along.has(k)) return; for (const J of junctionsOf(k)) { if (!along.has(J.other)) continue; const a = nodeAt(k, J.s), b = nodeAt(J.other, J.s2); if (a >= 0 && b >= 0 && a !== b) { nodes[a].out.push([b, 0]); nodes[b].out.push([a, 0]); } } });

  // the connected network: the largest set of nodes joined by roads; destinations snap only onto it (a road that does
  // not reach the network cannot be driven to)
  const comp = new Int32Array(nodes.length).fill(-1); let big = -1, bigN = 0;
  for (let s0 = 0, c = 0; s0 < nodes.length; s0++) { if (comp[s0] >= 0) continue; let n = 0; const st = [s0]; comp[s0] = c;
    while (st.length) { const a = st.pop(); n++; for (const [b] of nodes[a].out) if (comp[b] < 0) { comp[b] = c; st.push(b); } }
    if (n > bigN) { bigN = n; big = c; } c++; }
  const joined = n => comp[n] === big;
  // road distance from every node to one destination (Dijkstra, binary heap), kept for the destinations in use
  const cache = new Map();
  function distTo(dest) {
    let D = cache.get(dest); if (D) return D;
    D = new Float64Array(nodes.length).fill(Infinity); D[dest] = 0;
    const h = [[0, dest]], push = e => { h.push(e); let i = h.length - 1; while (i) { const p = (i - 1) >> 1; if (h[p][0] <= h[i][0]) break; [h[p], h[i]] = [h[i], h[p]]; i = p; } };
    const pop = () => { const top = h[0], last = h.pop(); if (h.length) { h[0] = last; let i = 0; for (;;) { const l = 2 * i + 1, r = l + 1; let m = i; if (l < h.length && h[l][0] < h[m][0]) m = l; if (r < h.length && h[r][0] < h[m][0]) m = r; if (m === i) break; [h[m], h[i]] = [h[i], h[m]]; i = m; } } return top; };
    while (h.length) { const [d, n] = pop(); if (d > D[n]) continue; for (const [m, w] of nodes[n].out) if (d + w < D[m]) { D[m] = d + w; push([D[m], m]); } }
    if (cache.size > 256) cache.delete(cache.keys().next().value);
    cache.set(dest, D); return D;
  }
  // destinations: lots by floor area, each snapped to its nearest node
  const W = lots.map(L => Math.max(1, L.w * L.d * (L.floors || 1))), total = W.reduce((a, b) => a + b, 0), snapped = new Map();
  function pick(u) {
    if (!lots.length || !nodes.length) return -1;
    let s = u * total, i = 0; for (; i < W.length - 1; i++) if ((s -= W[i]) <= 0) break;
    if (!snapped.has(i)) { const L = lots[i]; let best = -1, bd = Infinity; for (let n = 0; n < nodes.length; n++) { if (!joined(n)) continue; const d = (nodes[n].x - L.x) ** 2 + (nodes[n].z - L.z) ** 2; if (d < bd) { bd = d; best = n; } } snapped.set(i, best); }
    return snapped.get(i);
  }
  // the way out of junction J (on road k at s, heading dir) that leaves the least road to the destination
  const next = (k, n, dir) => { const list = along.get(k), i = list?.findIndex(e => e.n === n); if (i == null || i < 0) return null; return list[i + dir] || null; };
  function toward(dest, k, s, dir, J) {
    if (dest < 0 || !nodes.length) return null;
    const D = distTo(dest), here = nodeAt(k, J.s); if (here < 0) return null;
    const there = nodeAt(J.other, J.s2);
    if (D[here] < 1 || there === dest) return { arrived: true };
    const cost = (road, n, d) => { const e = next(road, n, d); return e ? Math.abs(e.s - nodes[n].s) + D[e.n] : Infinity; };
    const straight = cost(k, here, dir), turns = there >= 0 ? [1, -1].map(d2 => ({ d2, c: cost(J.other, there, d2) })) : [];
    const best = turns.sort((a, b) => a.c - b.c)[0];
    if (!best || !isFinite(best.c) && !isFinite(straight)) return null;
    return best && best.c < straight ? { turn: true, dir2: best.d2 } : { turn: false, dir2: best?.d2 ?? 1 };
  }
  return { nodes, nodeAt, pick, toward, distTo, joined: bigN };
}
