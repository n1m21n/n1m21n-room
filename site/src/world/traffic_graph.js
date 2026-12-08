// Directed traffic graph, A* routing, mixed-traffic IDM/MOBIL, two-wheeler strip filtering,
// Webster signal phases, Tanner gap-acceptance, and bus Tirachini dwell + headway control.
// Pure JS (no three.js): usable in browser, workers, and Node tests.
import { rng, childSeed } from './seed.js';

export const DEFAULT_ROAD_KINDS = ['spiral', 'radial', 'local', 'cross', 'highway'];

export const ROAD_SPEEDS = {
  highway: 15.0,
  radial: 13.0,
  spiral: 11.0,
  local: 8.5,
  cross: 8.0,
  lane: 7.0,
  alley: 5.5,
};

export const VEHICLE_CLASSES = {
  car: {
    length: 4.2,
    width: 1.8,
    v0: [10.0, 14.0],
    T: [1.1, 1.8],
    a: [1.1, 1.6],
    b: [1.6, 2.2],
    s0: [1.8, 2.5],
    pFilter: 0.05,
    politeness: [0.2, 0.5],
    bSafe: 4.0,
    aTh: 0.1,
  },
  auto: {
    length: 2.7,
    width: 1.35,
    v0: [7.5, 10.5],
    T: [0.9, 1.4],
    a: [1.2, 1.8],
    b: [1.8, 2.5],
    s0: [1.2, 1.8],
    pFilter: 0.25,
    politeness: [0.1, 0.35],
    bSafe: 4.0,
    aTh: 0.08,
  },
  two: {
    length: 1.9,
    width: 0.75,
    v0: [9.0, 13.0],
    T: [0.7, 1.2],
    a: [1.5, 2.2],
    b: [2.0, 3.0],
    s0: [0.8, 1.4],
    pFilter: 0.65,
    politeness: [0.05, 0.25],
    bSafe: 3.5,
    aTh: 0.06,
  },
  bus: {
    length: 10.5,
    width: 2.5,
    v0: [8.5, 11.5],
    T: [1.4, 2.0],
    a: [0.7, 1.1],
    b: [1.3, 1.8],
    s0: [2.2, 3.0],
    pFilter: 0.0,
    politeness: [0.3, 0.6],
    bSafe: 3.5,
    aTh: 0.15,
  },
};

export const HARD_BRAKE_MIN = -9.0;

/**
 * Sample a seeded driver parameter set for a vehicle class.
 */
export function driverOf(seed, cls = 'car', wet = false) {
  const spec = VEHICLE_CLASSES[cls] || VEHICLE_CLASSES.car;
  const r = rng(childSeed(seed, `drv_${cls}`));
  const d = {
    v0: r.range(spec.v0[0], spec.v0[1]),
    T: r.range(spec.T[0], spec.T[1]),
    a: r.range(spec.a[0], spec.a[1]),
    b: r.range(spec.b[0], spec.b[1]),
    s0: r.range(spec.s0[0], spec.s0[1]),
    politeness: r.range(spec.politeness[0], spec.politeness[1]),
    bSafe: spec.bSafe,
    aTh: spec.aTh,
    pFilter: spec.pFilter,
    gapJitter: r.jitter(0.5),
  };
  if (wet) {
    d.v0 *= 0.82;
    d.T *= 1.3;
    d.a *= 0.85;
  }
  return d;
}

/**
 * Clamped Intelligent Driver Model (IDM) acceleration.
 * Net acceleration is clamped to [-9, d.a].
 */
export function idmAccel(d, v, gap, dv, v0Override = null) {
  const v0 = Math.max(0.5, v0Override ?? d.v0);
  const s = Math.max(0.05, gap);
  const ss = d.s0 + Math.max(0, v * d.T + (v * dv) / (2 * Math.sqrt(d.a * d.b)));
  const free = 1 - Math.pow(v / v0, 4);
  const inter = Number.isFinite(gap) ? (ss / s) ** 2 : 0;
  const raw = d.a * (free - inter);
  return Math.max(HARD_BRAKE_MIN, Math.min(raw, d.a));
}

/**
 * Webster (1958) optimal cycle & green split calculation.
 * @param {Array<{y: number, lost: number}>} phases
 */
export function websterPlan(phases) {
  const L = phases.reduce((s, p) => s + p.lost, 0);
  const Y = Math.min(0.88, phases.reduce((s, p) => s + p.y, 0));
  const rawC = Y > 0 ? (1.5 * L + 5) / (1 - Y) : 45;
  const C = Math.max(30, Math.min(120, Math.ceil(rawC / 5) * 5));
  const avail = Math.max(10, C - L);
  const greens = phases.map(p => (Y > 0 ? avail * (p.y / Y) : avail / phases.length));
  return { C, L, Y, greens };
}

/**
 * Tanner-style gap acceptance for unsignalized turns.
 */
export function acceptGap(gapSec, tCritical = 4.5, jitter = 0) {
  return gapSec >= tCritical + jitter;
}

export function tannerCapacity(qMajor, tCritical = 4.5) {
  return qMajor * Math.exp(-qMajor * tCritical);
}

/**
 * Tirachini (2013) bus dwell time model.
 * d = t_door + max(alpha * P_board, beta * P_alight) + gamma * P_board * crowdRatio
 */
export function busDwellTime(alight, board, crowdRatio = 0.25, params = {}) {
  const tDoor = params.tDoor ?? 4.0;
  const alpha = params.alpha ?? 2.7;
  const beta = params.beta ?? 1.8;
  const gamma = params.gamma ?? 0.5;
  const friction = gamma * board * Math.max(0, Math.min(1, crowdRatio));
  return tDoor + Math.max(alpha * board, beta * alight) + friction;
}

// ---------------------------------------------------------------------------
// Geometry & Graph Construction
// ---------------------------------------------------------------------------

function segIntersect(ax, az, bx, bz, cx, cz, dx, dz) {
  const rX = bx - ax, rZ = bz - az;
  const sX = dx - cx, sZ = dz - cz;
  const denom = rX * sZ - rZ * sX;
  if (Math.abs(denom) < 1e-9) return null;
  const qpx = cx - ax, qpz = cz - az;
  const t = (qpx * sZ - qpz * sX) / denom;
  const u = (qpx * rZ - qpz * rX) / denom;
  if (t >= 0 && t <= 1 && u >= 0 && u <= 1) {
    return { t, u, x: ax + t * rX, z: az + t * rZ };
  }
  return null;
}

function projectPointToPolyline(px, pz, pts) {
  let bestD2 = Infinity;
  let bestIdx = 0;
  let bestT = 0;
  let bestX = pts[0][0];
  let bestZ = pts[0][1];
  for (let i = 0; i < pts.length - 1; i++) {
    const ax = pts[i][0], az = pts[i][1];
    const bx = pts[i + 1][0], bz = pts[i + 1][1];
    const dx = bx - ax, dz = bz - az;
    const len2 = dx * dx + dz * dz;
    const t = len2 > 1e-12 ? Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / len2)) : 0;
    const qx = ax + t * dx, qz = az + t * dz;
    const d2 = (px - qx) ** 2 + (pz - qz) ** 2;
    if (d2 < bestD2) {
      bestD2 = d2;
      bestIdx = i;
      bestT = t;
      bestX = qx;
      bestZ = qz;
    }
  }
  return { dist: Math.sqrt(bestD2), segIdx: bestIdx, t: bestT, x: bestX, z: bestZ };
}

function buildCumLen(pts) {
  const cum = new Float64Array(pts.length);
  for (let i = 1; i < pts.length; i++) {
    cum[i] = cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
  }
  return cum;
}

function polylineBBox(pts) {
  let minX = Infinity, minZ = Infinity, maxX = -Infinity, maxZ = -Infinity;
  for (const [x, z] of pts) {
    if (x < minX) minX = x;
    if (z < minZ) minZ = z;
    if (x > maxX) maxX = x;
    if (z > maxZ) maxZ = z;
  }
  return { minX, minZ, maxX, maxZ };
}

function samplePolyline(pts, cumLen, s) {
  const total = cumLen[cumLen.length - 1];
  const clamped = Math.max(0, Math.min(total, s));
  let lo = 0, hi = cumLen.length - 2;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (cumLen[mid] <= clamped) lo = mid;
    else hi = mid - 1;
  }
  const segLen = cumLen[lo + 1] - cumLen[lo];
  const u = segLen > 1e-9 ? (clamped - cumLen[lo]) / segLen : 0;
  const ax = pts[lo][0], az = pts[lo][1];
  const bx = pts[lo + 1][0], bz = pts[lo + 1][1];
  return {
    x: ax + (bx - ax) * u,
    z: az + (bz - az) * u,
    heading: Math.atan2(bz - az, bx - ax),
  };
}

function slicePolyline(pts, cumLen, s0, s1) {
  const out = [];
  const p0 = samplePolyline(pts, cumLen, s0);
  out.push([p0.x, p0.z]);
  for (let i = 1; i < pts.length - 1; i++) {
    if (cumLen[i] > s0 + 0.25 && cumLen[i] < s1 - 0.25) {
      out.push([pts[i][0], pts[i][1]]);
    }
  }
  const p1 = samplePolyline(pts, cumLen, s1);
  out.push([p1.x, p1.z]);
  return out;
}

/**
 * Build a directed multi-lane traffic graph from a townplan.js plan.
 */
export function buildTrafficGraph(plan, opts = {}) {
  const kinds = new Set(opts.kinds || DEFAULT_ROAD_KINDS);
  const mergeRadius = opts.mergeRadius ?? 4.5;
  const snapDist = opts.snapDist ?? 20.0;

  const rawRoads = plan.roads
    .filter(r => kinds.has(r.kind) && r.pts && r.pts.length >= 2)
    .map((r, idx) => ({
      idx,
      kind: r.kind,
      w: r.w || 9,
      pts: r.pts,
      cumLen: buildCumLen(r.pts),
      bbox: polylineBBox(r.pts),
      splits: [], // { s, nodeId }
    }));

  // 1. Collect raw intersection & endpoint split events
  const nodes = [];
  const findOrCreateNode = (x, z) => {
    for (let i = 0; i < nodes.length; i++) {
      const n = nodes[i];
      if (Math.hypot(n.x - x, n.z - z) <= mergeRadius) {
        return n.id;
      }
    }
    const id = nodes.length;
    nodes.push({
      id,
      x,
      z,
      inEdges: [],
      outEdges: [],
      isSignalized: false,
      signal: null,
      roadKinds: new Set(),
    });
    return id;
  };

  // Pairwise polyline intersections
  for (let i = 0; i < rawRoads.length; i++) {
    const A = rawRoads[i];
    for (let j = i + 1; j < rawRoads.length; j++) {
      const B = rawRoads[j];
      if (
        A.bbox.maxX + 1 < B.bbox.minX || B.bbox.maxX + 1 < A.bbox.minX ||
        A.bbox.maxZ + 1 < B.bbox.minZ || B.bbox.maxZ + 1 < A.bbox.minZ
      ) {
        continue;
      }
      for (let ia = 0; ia < A.pts.length - 1; ia++) {
        const ax = A.pts[ia][0], az = A.pts[ia][1];
        const bx = A.pts[ia + 1][0], bz = A.pts[ia + 1][1];
        for (let ib = 0; ib < B.pts.length - 1; ib++) {
          const hit = segIntersect(
            ax, az, bx, bz,
            B.pts[ib][0], B.pts[ib][1], B.pts[ib + 1][0], B.pts[ib + 1][1]
          );
          if (hit) {
            const nid = findOrCreateNode(hit.x, hit.z);
            const sA = A.cumLen[ia] + hit.t * (A.cumLen[ia + 1] - A.cumLen[ia]);
            const sB = B.cumLen[ib] + hit.u * (B.cumLen[ib + 1] - B.cumLen[ib]);
            A.splits.push({ s: sA, nodeId: nid });
            B.splits.push({ s: sB, nodeId: nid });
            nodes[nid].roadKinds.add(A.kind);
            nodes[nid].roadKinds.add(B.kind);
          }
        }
      }
    }
  }

  // Snap endpoints of roads to nearby roads (handles trimmed cross/local/spiral seams)
  for (let i = 0; i < rawRoads.length; i++) {
    const R = rawRoads[i];
    const ends = [
      { s: 0, pt: R.pts[0] },
      { s: R.cumLen[R.cumLen.length - 1], pt: R.pts[R.pts.length - 1] },
    ];
    for (const end of ends) {
      let bestRoad = null;
      let bestProj = null;
      let bestDist = snapDist;
      for (let j = 0; j < rawRoads.length; j++) {
        if (i === j) continue;
        const T = rawRoads[j];
        if (
          end.pt[0] < T.bbox.minX - snapDist || end.pt[0] > T.bbox.maxX + snapDist ||
          end.pt[1] < T.bbox.minZ - snapDist || end.pt[1] > T.bbox.maxZ + snapDist
        ) {
          continue;
        }
        const proj = projectPointToPolyline(end.pt[0], end.pt[1], T.pts);
        if (proj.dist < bestDist) {
          bestDist = proj.dist;
          bestRoad = T;
          bestProj = proj;
        }
      }
      if (bestRoad && bestProj) {
        const nid = findOrCreateNode(bestProj.x, bestProj.z);
        const sT = bestRoad.cumLen[bestProj.segIdx] +
          bestProj.t * (bestRoad.cumLen[bestProj.segIdx + 1] - bestRoad.cumLen[bestProj.segIdx]);
        R.splits.push({ s: end.s, nodeId: nid });
        bestRoad.splits.push({ s: sT, nodeId: nid });
        nodes[nid].roadKinds.add(R.kind);
        nodes[nid].roadKinds.add(bestRoad.kind);
      } else {
        const nid = findOrCreateNode(end.pt[0], end.pt[1]);
        R.splits.push({ s: end.s, nodeId: nid });
        nodes[nid].roadKinds.add(R.kind);
      }
    }
  }

  // 2. Build directed edges between consecutive unique split nodes along each road
  const edges = [];
  const addDirectedEdge = (fromId, toId, pts, kind, width) => {
    if (fromId === toId) return;
    const cumLen = buildCumLen(pts);
    const length = cumLen[cumLen.length - 1];
    if (length < 2.0) return;

    const lanesCount = width >= 12 ? 2 : 1;
    const laneWidth = lanesCount === 2 ? Math.min(3.5, (width - 2) / 4) : Math.min(3.2, (width - 1) / 2);
    const vFree = ROAD_SPEEDS[kind] ?? 10.0;
    const capacity = Math.max(2, Math.floor((length / 6.5) * lanesCount));

    const id = edges.length;
    const edge = {
      id,
      from: fromId,
      to: toId,
      kind,
      width,
      lanesCount,
      laneWidth,
      pts,
      cumLen,
      length,
      vFree,
      capacity,
      signalWait: 0,
      vehicles: [], // active vehicles currently on this edge
      headingStart: Math.atan2(pts[1][1] - pts[0][1], pts[1][0] - pts[0][0]),
      headingEnd: Math.atan2(
        pts[pts.length - 1][1] - pts[pts.length - 2][1],
        pts[pts.length - 1][0] - pts[pts.length - 2][0]
      ),
    };
    edges.push(edge);
    nodes[fromId].outEdges.push(id);
    nodes[toId].inEdges.push(id);
  };

  for (const R of rawRoads) {
    R.splits.sort((a, b) => a.s - b.s);
    const dedup = [];
    for (const sp of R.splits) {
      if (!dedup.length || (sp.nodeId !== dedup[dedup.length - 1].nodeId && sp.s - dedup[dedup.length - 1].s > 1.5)) {
        dedup.push(sp);
      }
    }
    for (let k = 0; k < dedup.length - 1; k++) {
      const a = dedup[k], b = dedup[k + 1];
      const fwdPts = slicePolyline(R.pts, R.cumLen, a.s, b.s);
      // Anchor endpoints to exact node positions for seamless visual & geometric continuity
      fwdPts[0] = [nodes[a.nodeId].x, nodes[a.nodeId].z];
      fwdPts[fwdPts.length - 1] = [nodes[b.nodeId].x, nodes[b.nodeId].z];
      const revPts = fwdPts.slice().reverse();
      addDirectedEdge(a.nodeId, b.nodeId, fwdPts, R.kind, R.w);
      addDirectedEdge(b.nodeId, a.nodeId, revPts, R.kind, R.w);
    }
  }

  // 3. Configure Webster signal plans at major intersections & priority at unsignalized ones
  const rSig = rng(childSeed(plan.seed || 'town', 'traffic_signals'));
  const PRIORITY = { highway: 5, radial: 4, spiral: 3, local: 2, cross: 1 };

  for (const node of nodes) {
    const deg = node.inEdges.length;
    const hasMajor = node.roadKinds.has('spiral') || node.roadKinds.has('radial') || node.roadKinds.has('highway');
    if (deg >= 3 && hasMajor && (node.roadKinds.size >= 2 || deg >= 4)) {
      node.isSignalized = true;
      // Group incoming edges into 2 opposing axis phases by angle mod PI
      const phaseA = new Set();
      const phaseB = new Set();
      const refAngle = edges[node.inEdges[0]].headingEnd;
      for (const eid of node.inEdges) {
        const ang = edges[eid].headingEnd;
        const diff = Math.abs(Math.atan2(Math.sin(ang - refAngle), Math.cos(ang - refAngle)));
        if (diff < Math.PI / 4 || diff > (3 * Math.PI) / 4) phaseA.add(eid);
        else phaseB.add(eid);
      }
      if (phaseB.size === 0 && node.inEdges.length >= 2) {
        // Split evenly if all incoming headings fell in one cone
        const half = Math.ceil(node.inEdges.length / 2);
        phaseA.clear();
        node.inEdges.forEach((eid, idx) => (idx < half ? phaseA : phaseB).add(eid));
      }
      const planW = websterPlan([
        { y: 0.28, lost: 5 },
        { y: 0.22, lost: 5 },
      ]);
      node.signal = {
        C: planW.C,
        amber: 3,
        allRed: 2,
        greens: planW.greens,
        offset: rSig.range(0, planW.C),
        phases: [phaseA, phaseB],
      };
      for (const eid of node.inEdges) {
        edges[eid].signalWait = planW.C * 0.25;
      }
    } else {
      // Unsignalized priority: highest road rank among incoming edges has right-of-way
      let maxPrio = 0;
      for (const eid of node.inEdges) {
        const p = PRIORITY[edges[eid].kind] || 1;
        if (p > maxPrio) maxPrio = p;
      }
      node.maxPriority = maxPrio;
    }
  }

  return {
    seed: plan.seed,
    nodes,
    edges,
    stops: mapStopsToEdges(plan.stops || [], edges),
  };
}

function mapStopsToEdges(stops, edges) {
  const mapped = [];
  for (let i = 0; i < stops.length; i++) {
    const st = stops[i];
    let bestEdge = null;
    let bestProj = null;
    let bestDist = 25;
    for (const e of edges) {
      const proj = projectPointToPolyline(st.x, st.z, e.pts);
      if (proj.dist < bestDist) {
        bestDist = proj.dist;
        bestEdge = e;
        bestProj = proj;
      }
    }
    if (bestEdge && bestProj) {
      const s = bestEdge.cumLen[bestProj.segIdx] +
        bestProj.t * (bestEdge.cumLen[bestProj.segIdx + 1] - bestEdge.cumLen[bestProj.segIdx]);
      mapped.push({
        id: i,
        x: bestProj.x,
        z: bestProj.z,
        edgeId: bestEdge.id,
        s: Math.max(5, Math.min(bestEdge.length - 5, s)),
        lastBusDeparture: -Infinity,
      });
    }
  }
  return mapped;
}

/**
 * Evaluate Webster signal state at node `node` at time `t`.
 */
export function signalPhaseAt(node, t) {
  if (!node.isSignalized || !node.signal) {
    return { activePhase: -1, state: 'unsignalized', isGreen: () => true };
  }
  const sig = node.signal;
  const u = ((t + sig.offset) % sig.C + sig.C) % sig.C;
  let acc = 0;
  for (let i = 0; i < sig.phases.length; i++) {
    const g = sig.greens[i];
    if (u < acc + g) {
      const set = sig.phases[i];
      return { activePhase: i, state: 'green', isGreen: eid => set.has(eid) };
    }
    acc += g;
    if (u < acc + sig.amber) {
      return { activePhase: i, state: 'amber', isGreen: () => false };
    }
    acc += sig.amber;
    if (u < acc + sig.allRed) {
      return { activePhase: i, state: 'all-red', isGreen: () => false };
    }
    acc += sig.allRed;
  }
  return { activePhase: 0, state: 'all-red', isGreen: () => false };
}

/**
 * Find nearest graph node to world coordinate (x, z).
 */
export function nearestNode(graph, x, z) {
  let best = -1;
  let bestD2 = Infinity;
  for (const n of graph.nodes) {
    if (n.outEdges.length === 0 && n.inEdges.length === 0) continue;
    const d2 = (n.x - x) ** 2 + (n.z - z) ** 2;
    if (d2 < bestD2) {
      bestD2 = d2;
      best = n.id;
    }
  }
  return best;
}

/**
 * A* shortest-time route planning on the directed lane graph.
 */
export function planRoute(graph, startNodeId, goalNodeId) {
  if (startNodeId === goalNodeId) return { nodes: [startNodeId], edges: [], length: 0, cost: 0 };
  const { nodes, edges } = graph;
  const goal = nodes[goalNodeId];
  if (!nodes[startNodeId] || !goal) return null;

  const nCount = nodes.length;
  const gScore = new Float64Array(nCount).fill(Infinity);
  const fScore = new Float64Array(nCount).fill(Infinity);
  const cameNode = new Int32Array(nCount).fill(-1);
  const cameEdge = new Int32Array(nCount).fill(-1);
  const closed = new Uint8Array(nCount);

  gScore[startNodeId] = 0;
  fScore[startNodeId] = Math.hypot(nodes[startNodeId].x - goal.x, nodes[startNodeId].z - goal.z) / 15.0;

  // Binary min-heap of [nodeId, f]
  const heap = [[startNodeId, fScore[startNodeId]]];
  const push = item => {
    heap.push(item);
    let idx = heap.length - 1;
    while (idx > 0) {
      const p = (idx - 1) >> 1;
      if (heap[p][1] <= heap[idx][1]) break;
      [heap[p], heap[idx]] = [heap[idx], heap[p]];
      idx = p;
    }
  };
  const pop = () => {
    const top = heap[0];
    const last = heap.pop();
    if (heap.length > 0) {
      heap[0] = last;
      let idx = 0;
      const len = heap.length;
      while (true) {
        let l = idx * 2 + 1, r = idx * 2 + 2, s = idx;
        if (l < len && heap[l][1] < heap[s][1]) s = l;
        if (r < len && heap[r][1] < heap[s][1]) s = r;
        if (s === idx) break;
        [heap[idx], heap[s]] = [heap[s], heap[idx]];
        idx = s;
      }
    }
    return top;
  };

  while (heap.length > 0) {
    const [cur] = pop();
    if (cur === goalNodeId) {
      const rNodes = [cur];
      const rEdges = [];
      let totalLen = 0;
      let u = cur;
      while (cameNode[u] !== -1) {
        const eid = cameEdge[u];
        rEdges.push(eid);
        totalLen += edges[eid].length;
        u = cameNode[u];
        rNodes.push(u);
      }
      rNodes.reverse();
      rEdges.reverse();
      return { nodes: rNodes, edges: rEdges, length: totalLen, cost: gScore[goalNodeId] };
    }
    if (closed[cur]) continue;
    closed[cur] = 1;

    const out = nodes[cur].outEdges;
    for (let i = 0; i < out.length; i++) {
      const eid = out[i];
      const e = edges[eid];
      if (closed[e.to]) continue;
      const load = e.vehicles.length / Math.max(1, e.capacity);
      const vEff = e.vFree * (1 - 0.6 * Math.min(1, load));
      const w = e.length / Math.max(1.0, vEff) + e.signalWait * 0.1;
      const tent = gScore[cur] + w;
      if (tent < gScore[e.to]) {
        cameNode[e.to] = cur;
        cameEdge[e.to] = eid;
        gScore[e.to] = tent;
        const h = Math.hypot(nodes[e.to].x - goal.x, nodes[e.to].z - goal.z) / 15.0;
        fScore[e.to] = tent + h;
        push([e.to, fScore[e.to]]);
      }
    }
  }
  return null;
}

// ---------------------------------------------------------------------------
// Simulation State, Spawning, and Stepping
// ---------------------------------------------------------------------------

/**
 * Create a traffic simulation manager attached to a directed traffic graph.
 */
export function createTrafficSim(graph, opts = {}) {
  for (let i = 0; i < graph.edges.length; i++) graph.edges[i].vehicles.length = 0;
  for (let i = 0; i < graph.stops.length; i++) graph.stops[i].lastBusDeparture = -Infinity;
  return {
    graph,
    t: 0,
    stepCount: 0,
    nextVehId: 1,
    vehicles: [],
    wet: !!opts.wet,
    minAccelObserved: Infinity,
    maxAccelObserved: -Infinity,
    collisions: 0,
    laneChanges: 0,
    filterMoves: 0,
    routesCompleted: 0,
    busStopEvents: [],
    r: rng(childSeed(graph.seed || 'town', 'traffic_sim')),
  };
}

/**
 * Spawn a vehicle on a route (array of edge IDs).
 */
export function spawnVehicle(sim, {
  cls = 'car',
  routeEdges,
  s = 2.0,
  lane = 0,
  v = 0,
  busStops = null,
  scheduledHeadway = 480,
  loopRoute = true,
  seed = null,
} = {}) {
  if (!routeEdges || routeEdges.length === 0) return null;
  const spec = VEHICLE_CLASSES[cls] || VEHICLE_CLASSES.car;
  const id = sim.nextVehId++;
  const edge = sim.graph.edges[routeEdges[0]];
  const clampedLane = Math.max(0, Math.min(edge.lanesCount - 1, lane));
  const drv = driverOf(seed ?? `${sim.graph.seed}_${id}`, cls, sim.wet);
  const veh = {
    id,
    cls,
    length: spec.length,
    width: spec.width,
    d: drv,
    routeEdges: routeEdges.slice(),
    routeIdx: 0,
    edgeId: edge.id,
    lane: clampedLane,
    y: 0, // lateral offset within lane (m)
    s: Math.max(0, Math.min(edge.length - 1, s)),
    v: Math.max(0, Math.min(drv.v0, v)),
    aNet: 0,
    x: 0,
    z: 0,
    heading: edge.headingStart,
    loopRoute,
    busStops: busStops || null, // [{ edgeId, s, stopId }]
    busStopIdx: 0,
    dwellRemaining: 0,
    dwellStopId: -1,
    scheduledHeadway,
    crowdRatio: 0.35,
    onboard: 18,
  };
  updateVehiclePose(sim.graph, veh);
  edge.vehicles.push(veh);
  sim.vehicles.push(veh);
  return veh;
}

function updateVehiclePose(graph, veh) {
  const edge = graph.edges[veh.edgeId];
  const pose = samplePolyline(edge.pts, edge.cumLen, veh.s);
  // Left-hand drive: forward direction sits to the left of the centerline (-normal)
  const laneCenterOffset = -((veh.lane + 0.5) * edge.laneWidth + 0.3) + veh.y;
  const nx = -Math.sin(pose.heading);
  const nz = Math.cos(pose.heading);
  veh.x = pose.x + nx * laneCenterOffset;
  veh.z = pose.z + nz * laneCenterOffset;
  veh.heading = pose.heading;
}

function lateralOverlaps(a, b) {
  return Math.abs(a.y - b.y) < (a.width + b.width) * 0.5 + 0.12;
}

/**
 * Find a clear lateral strip offset for two-wheeler filtering (available gap >= 0.8 m).
 */
export function findTwoWheelerFilterY(veh, edge, sameLaneNeighbors) {
  const halfLane = edge.laneWidth * 0.5;
  const maxReach = halfLane + 0.35;
  const candidates = [0, -0.85, 0.85, -1.35, 1.35, -1.65, 1.65];
  for (const cy of candidates) {
    if (Math.abs(cy) > maxReach) continue;
    let blocked = false;
    let hasFreeStrip = true;
    for (let i = 0; i < sameLaneNeighbors.length; i++) {
      const o = sameLaneNeighbors[i];
      if (o === veh || o.lane !== veh.lane) continue;
      const longDist = Math.abs(o.s - veh.s) - (o.length + veh.length) * 0.5;
      if (longDist < 4.5) {
        const edgeGap = Math.abs(o.y - cy) - (o.width + veh.width) * 0.5;
        if (edgeGap < 0.05) {
          blocked = true;
          break;
        }
        // Available lateral gap on the side of `o` that `cy` is passing on
        const sideAvail = cy >= o.y
          ? (maxReach + veh.width * 0.5) - (o.y + o.width * 0.5)
          : (o.y - o.width * 0.5) - (-maxReach - veh.width * 0.5);
        if (sideAvail < 0.8) {
          hasFreeStrip = false;
          break;
        }
      }
    }
    if (!blocked && hasFreeStrip) {
      return cy;
    }
  }
  return null;
}

function findLeaderAndFollower(veh, edge, lane) {
  let leader = null;
  let leaderGap = Infinity;
  let follower = null;
  let followerGap = Infinity;
  const list = edge.vehicles;
  for (let i = 0; i < list.length; i++) {
    const o = list[i];
    if (o === veh || o.lane !== lane) continue;
    if (lane === veh.lane && !lateralOverlaps(veh, o)) continue;
    if (o.s >= veh.s) {
      const g = o.s - veh.s - (o.length + veh.length) * 0.5;
      if (g < leaderGap) {
        leaderGap = g;
        leader = o;
      }
    } else {
      const g = veh.s - o.s - (o.length + veh.length) * 0.5;
      if (g < followerGap) {
        followerGap = g;
        follower = o;
      }
    }
  }
  return { leader, leaderGap, follower, followerGap };
}

function checkTannerGap(graph, node, incomingEdge, veh) {
  const PRIORITY = { highway: 5, radial: 4, spiral: 3, local: 2, cross: 1 };
  const myPrio = PRIORITY[incomingEdge.kind] || 1;
  if (myPrio >= (node.maxPriority || 1)) return true; // Major stream has right-of-way

  let minArrival = Infinity;
  for (const eid of node.inEdges) {
    if (eid === incomingEdge.id) continue;
    const ce = graph.edges[eid];
    if ((PRIORITY[ce.kind] || 1) <= myPrio) continue;
    for (let i = 0; i < ce.vehicles.length; i++) {
      const o = ce.vehicles[i];
      const distToNode = ce.length - o.s;
      if (distToNode > 0 && distToNode < 65) {
        const tta = distToNode / Math.max(2.0, o.v);
        if (tta < minArrival) minArrival = tta;
      }
    }
  }
  return acceptGap(minArrival, 4.5, veh.d.gapJitter);
}

/**
 * Advance the traffic simulation by `dt` seconds.
 */
export function stepTraffic(sim, dt = 0.05) {
  const { graph, vehicles } = sim;
  const { nodes, edges } = graph;
  sim.t += dt;
  sim.stepCount++;

  // Sort vehicles on each occupied edge (descending or ascending s)
  const touchedEdges = new Set();
  for (let i = 0; i < vehicles.length; i++) touchedEdges.add(vehicles[i].edgeId);
  for (const eid of touchedEdges) {
    const list = edges[eid].vehicles;
    if (list.length > 1) list.sort((a, b) => a.s - b.s);
  }

  // 1. MOBIL lane-changing (staggered every ~0.5 s per vehicle)
  for (let i = 0; i < vehicles.length; i++) {
    const veh = vehicles[i];
    if (veh.dwellRemaining > 0) continue;
    if ((veh.id + sim.stepCount) % 10 !== 0) continue;
    const edge = edges[veh.edgeId];
    if (edge.lanesCount < 2 || veh.s > edge.length - 12 || veh.s < 4) continue;

    const targetLane = 1 - veh.lane;
    const cur = findLeaderAndFollower(veh, edge, veh.lane);
    if (!cur.leader || cur.leaderGap > 28) continue; // no need to change if free ahead

    const nxt = findLeaderAndFollower(veh, edge, targetLane);
    if (nxt.leader && nxt.leaderGap < veh.d.s0 * 0.8) continue;
    if (nxt.follower && nxt.followerGap < veh.d.s0 * 0.8) continue;

    const aEgoNow = idmAccel(veh.d, veh.v, cur.leaderGap, veh.v - cur.leader.v, edge.vFree);
    const aEgoNew = nxt.leader
      ? idmAccel(veh.d, veh.v, nxt.leaderGap, veh.v - nxt.leader.v, edge.vFree)
      : idmAccel(veh.d, veh.v, Infinity, 0, edge.vFree);

    const aFNew = nxt.follower
      ? idmAccel(nxt.follower.d, nxt.follower.v, nxt.followerGap, nxt.follower.v - veh.v, edge.vFree)
      : 0;
    if (nxt.follower && aFNew < -veh.d.bSafe) continue;

    const fNewToLeadGap = nxt.follower && nxt.leader
      ? nxt.leader.s - nxt.follower.s - (nxt.leader.length + nxt.follower.length) * 0.5
      : Infinity;
    const aFNow = nxt.follower
      ? idmAccel(nxt.follower.d, nxt.follower.v, fNewToLeadGap, nxt.follower.v - (nxt.leader ? nxt.leader.v : 0), edge.vFree)
      : 0;

    const fOldToLeadGap = cur.follower && cur.leader
      ? cur.leader.s - cur.follower.s - (cur.leader.length + cur.follower.length) * 0.5
      : Infinity;
    const aOldNew = cur.follower
      ? idmAccel(cur.follower.d, cur.follower.v, fOldToLeadGap, cur.follower.v - (cur.leader ? cur.leader.v : 0), edge.vFree)
      : 0;
    const aOldNow = cur.follower
      ? idmAccel(cur.follower.d, cur.follower.v, cur.followerGap, cur.follower.v - veh.v, edge.vFree)
      : 0;

    const bias = targetLane === 0 ? -0.05 : 0.05; // keep-left bias
    const gain = (aEgoNew - aEgoNow) + veh.d.politeness * ((aFNew - aFNow) + (aOldNew - aOldNow));
    if (gain > veh.d.aTh + bias) {
      veh.lane = targetLane;
      veh.y = 0;
      sim.laneChanges++;
    }
  }

  // 2. Longitudinal IDM + Two-wheeler strip filtering + Signals/Tanner + Bus Dwell
  for (let i = 0; i < vehicles.length; i++) {
    const veh = vehicles[i];
    const edge = edges[veh.edgeId];

    // Bus dwelling at stop
    if (veh.dwellRemaining > 0) {
      veh.dwellRemaining = Math.max(0, veh.dwellRemaining - dt);
      veh.v = 0;
      veh.aNet = 0;
      if (veh.dwellRemaining === 0 && veh.busStops) {
        const stopObj = graph.stops[veh.dwellStopId];
        if (stopObj) stopObj.lastBusDeparture = sim.t;
        veh.busStopIdx = (veh.busStopIdx + 1) % veh.busStops.length;
        veh.dwellStopId = -1;
      }
      continue;
    }

    // Find leader on current edge (same lane & overlapping lateral footprint)
    let gap = Infinity;
    let dv = 0;
    let leader = null;
    for (let j = 0; j < edge.vehicles.length; j++) {
      const o = edge.vehicles[j];
      if (o === veh || o.lane !== veh.lane || o.s <= veh.s) continue;
      if (!lateralOverlaps(veh, o)) continue;
      const g = o.s - veh.s - (o.length + veh.length) * 0.5;
      if (g < gap) {
        gap = g;
        dv = veh.v - o.v;
        leader = o;
      }
    }

    // Two-wheeler lateral strip filtering when blocked by slow/stopped vehicle
    if (veh.cls === 'two' && leader && leader.v < 0.5 * veh.d.v0 && gap < 10) {
      const filterY = findTwoWheelerFilterY(veh, edge, edge.vehicles);
      if (filterY !== null && Math.abs(filterY - veh.y) > 0.05) {
        veh.y += Math.sign(filterY - veh.y) * Math.min(Math.abs(filterY - veh.y), 1.2 * dt);
        sim.filterMoves++;
        // Re-evaluate gap after lateral shift
        gap = Infinity;
        dv = 0;
        leader = null;
        for (let j = 0; j < edge.vehicles.length; j++) {
          const o = edge.vehicles[j];
          if (o === veh || o.lane !== veh.lane || o.s <= veh.s) continue;
          if (!lateralOverlaps(veh, o)) continue;
          const g = o.s - veh.s - (o.length + veh.length) * 0.5;
          if (g < gap) {
            gap = g;
            dv = veh.v - o.v;
            leader = o;
          }
        }
      }
    } else if (veh.cls === 'two' && !leader && Math.abs(veh.y) > 0.02) {
      // Gently return toward lane center when clear
      veh.y -= Math.sign(veh.y) * Math.min(Math.abs(veh.y), 0.4 * dt);
    }

    // Bus stop approach (current edge or next edge)
    if (veh.cls === 'bus' && veh.busStops && veh.busStops.length > 0) {
      const nextStop = veh.busStops[veh.busStopIdx];
      if (nextStop) {
        let stopGap = Infinity;
        const onCurEdge = nextStop.edgeId === veh.edgeId && nextStop.s > veh.s - 1.5;
        if (onCurEdge) {
          stopGap = nextStop.s - veh.s;
        } else {
          const nextIdx = veh.routeIdx + 1 < veh.routeEdges.length ? veh.routeIdx + 1 : (veh.loopRoute ? 0 : -1);
          if (nextIdx !== -1 && veh.routeEdges[nextIdx] === nextStop.edgeId) {
            stopGap = (edge.length - veh.s) + nextStop.s;
          }
        }
        if (stopGap < 35) {
          const idmStopGap = Math.max(0.05, stopGap + veh.d.s0);
          if (idmStopGap < gap) {
            gap = idmStopGap;
            dv = veh.v;
          }
        }
        if (onCurEdge && stopGap <= 1.5 && veh.v < 0.8) {
          const stopObj = graph.stops[nextStop.stopId];
          const actualHeadway = stopObj && Number.isFinite(stopObj.lastBusDeparture)
            ? sim.t - stopObj.lastBusDeparture
            : veh.scheduledHeadway;
          const alight = 2 + (veh.id % 4);
          const board = 3 + ((veh.id + sim.stepCount) % 5);
          let dwell = busDwellTime(alight, board, veh.crowdRatio);
          // Headway holding / anti-bunching rule
          if (actualHeadway < 0.7 * veh.scheduledHeadway) dwell = Math.max(4.0, dwell * 0.5);
          else if (actualHeadway > 1.3 * veh.scheduledHeadway) dwell += Math.min(12.0, (actualHeadway - veh.scheduledHeadway) * 0.05);
          veh.dwellRemaining = dwell;
          veh.dwellStopId = nextStop.stopId;
          veh.v = 0;
          veh.aNet = 0;
          sim.busStopEvents.push({
            busId: veh.id,
            stopId: nextStop.stopId,
            t: sim.t,
            dwell,
            headway: actualHeadway,
          });
          continue;
        }
      }
    }

    // Intersection signal / Tanner gap-acceptance & cross-edge leader lookahead
    const distToEnd = edge.length - veh.s;
    const hasNextEdge = veh.routeIdx + 1 < veh.routeEdges.length || veh.loopRoute;
    if (distToEnd < 32 && hasNextEdge) {
      const toNode = nodes[edge.to];
      let held = false;
      if (toNode.isSignalized) {
        const ph = signalPhaseAt(toNode, sim.t);
        if (!ph.isGreen(edge.id)) held = true;
      } else if (distToEnd < 10 && toNode.inEdges.length >= 3) {
        if (!checkTannerGap(graph, toNode, edge, veh)) held = true;
      }

      if (held) {
        const stopGap = Math.max(0.05, distToEnd - 1.5 - veh.length * 0.5);
        if (stopGap < gap) {
          gap = stopGap;
          dv = veh.v;
        }
      } else {
        // Look ahead onto the next edge so vehicles don't rear-end stopped queues just past a junction
        const nextIdx = veh.routeIdx + 1 < veh.routeEdges.length ? veh.routeIdx + 1 : 0;
        const nextEdge = edges[veh.routeEdges[nextIdx]];
        const targetLane = Math.min(veh.lane, nextEdge.lanesCount - 1);
        for (let j = 0; j < nextEdge.vehicles.length; j++) {
          const o = nextEdge.vehicles[j];
          if (o.lane !== targetLane || !lateralOverlaps(veh, o)) continue;
          const g = distToEnd + o.s - (o.length + veh.length) * 0.5;
          if (g < gap) {
            gap = g;
            dv = veh.v - o.v;
          }
        }
      }
    }

    const vCap = Math.min(veh.d.v0, edge.vFree);
    const aNet = idmAccel(veh.d, veh.v, gap, dv, vCap);
    veh.aNet = aNet;
    if (aNet < sim.minAccelObserved) sim.minAccelObserved = aNet;
    if (aNet > sim.maxAccelObserved) sim.maxAccelObserved = aNet;

    const vPrev = veh.v;
    const vNext = Math.max(0, vPrev + aNet * dt);
    let ds = ((vPrev + vNext) * 0.5) * dt;

    // Physical non-overlap invariant (guarantees zero overlap even under discrete dt)
    if (leader && ds > gap - 0.05) {
      ds = Math.max(0, gap - 0.05);
      veh.v = ds / dt;
    } else {
      veh.v = vNext;
    }
    veh.s += ds;
  }

  // 3. Edge transitions & pose updates
  for (let i = 0; i < vehicles.length; i++) {
    const veh = vehicles[i];
    let edge = edges[veh.edgeId];
    if (veh.s >= edge.length) {
      const overshoot = veh.s - edge.length;
      const oldIdx = edge.vehicles.indexOf(veh);
      if (oldIdx !== -1) edge.vehicles.splice(oldIdx, 1);

      if (veh.routeIdx + 1 < veh.routeEdges.length) {
        veh.routeIdx++;
      } else if (veh.loopRoute) {
        veh.routeIdx = 0;
        sim.routesCompleted++;
      } else {
        veh.s = edge.length - 0.5;
        veh.v = 0;
        edge.vehicles.push(veh);
        updateVehiclePose(graph, veh);
        continue;
      }
      const nextEdge = edges[veh.routeEdges[veh.routeIdx]];
      veh.edgeId = nextEdge.id;
      veh.lane = Math.min(veh.lane, nextEdge.lanesCount - 1);
      veh.s = Math.min(nextEdge.length * 0.5, overshoot);
      nextEdge.vehicles.push(veh);
    }
    updateVehiclePose(graph, veh);
  }
}

/**
 * Count any longitudinal/lateral overlaps within the same edge and lane.
 */
export function countOverlaps(sim) {
  let overlaps = 0;
  for (const edge of sim.graph.edges) {
    const list = edge.vehicles;
    for (let i = 0; i < list.length; i++) {
      for (let j = i + 1; j < list.length; j++) {
        const a = list[i], b = list[j];
        if (a.lane !== b.lane) continue;
        if (!lateralOverlaps(a, b)) continue;
        const dist = Math.abs(a.s - b.s);
        const minSep = (a.length + b.length) * 0.5;
        if (dist < minSep - 1e-3) {
          overlaps++;
        }
      }
    }
  }
  return overlaps;
}
