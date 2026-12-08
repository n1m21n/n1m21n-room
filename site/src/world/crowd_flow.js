// Pure algorithmic crowd steering, spatial hash, ORCA + anisotropic Social Force,
// spiral-town walk-graph + Dijkstra flow-field builder, and 3-tier LOD / Weidmann aggregate flow.
// Zero three.js dependencies so it runs in Node tests, Web Workers, and the browser.

// ---------------------------------------------------------------------------
// Constants (calibrated per research/open-world/03-crowds.md)
// ---------------------------------------------------------------------------
export const CROWD_DEFAULTS = {
  cellSize: 3.0,          // 2-4 m spatial hash cell size
  radius: 0.3,            // pedestrian body radius (m)
  maxSpeed: 1.8,          // max speed (m/s)
  desiredSpeed: 1.34,     // mean adult desired speed (m/s)
  tau: 2.0,               // ORCA time horizon (s)
  neighborDist: 4.0,      // ORCA neighbor search radius (m)
  maxNeighbors: 10,       // max ORCA half-plane constraints per agent
  sfLambda: 0.2,          // Social Force anisotropy (react more to agents ahead)
  sfA: 25.0,              // Social Force A/m (2000 N / 80 kg = 25 m/s^2)
  sfB: 0.08,              // Social Force range (m, Helbing & Molnar 1995)
  sfDist: 3.0,            // Social Force neighbor cutoff (m)
  sfWeight: 0.15,         // blend weight of SF acceleration into ORCA vPref
  lodFullDist: 40,        // Tier 0: ORCA + SF (m)
  lodReducedDist: 120,    // Tier 1: flow-field steering (m); >= 120 m is Tier 2 aggregate
};

// Weidmann (1993) fundamental diagram constants
export const WEIDMANN = {
  V0: 1.34,               // free-flow walking speed (m/s)
  RHO_MAX: 5.4,           // jam density (ped/m^2)
  GAMMA: 1.9,             // shape parameter (m^2/ped)
};

/**
 * Weidmann fundamental diagram: v(rho) = V0 * (1 - exp(-GAMMA * (1/rho - 1/RHO_MAX))).
 * Returns walking speed in m/s for a given density rho (pedestrians / m^2).
 */
export function weidmannSpeed(rho, v0 = WEIDMANN.V0) {
  if (rho <= 1e-3) return v0;
  if (rho >= WEIDMANN.RHO_MAX) return 0;
  return v0 * Math.max(0, 1 - Math.exp(-WEIDMANN.GAMMA * (1 / rho - 1 / WEIDMANN.RHO_MAX)));
}

/**
 * 3-tier crowd LOD classification based on distance (m) from the camera/player.
 * 0 = 'full' (0-40 m), 1 = 'reduced' (40-120 m), 2 = 'aggregate' (120+ m).
 */
export function classifyCrowdLOD(dist, fullDist = CROWD_DEFAULTS.lodFullDist, reducedDist = CROWD_DEFAULTS.lodReducedDist) {
  if (dist < fullDist) return 0;
  if (dist < reducedDist) return 1;
  return 2;
}

// ---------------------------------------------------------------------------
// 2D Spatial Hash Grid (2-4 m cells, zero-allocation Int32Array linked-list)
// ---------------------------------------------------------------------------
export class SpatialHash2D {
  /**
   * @param {number} cellSize Cell width in metres (recommended 2-4 m).
   * @param {number} tableSize Power-of-two hash table size.
   */
  constructor(cellSize = CROWD_DEFAULTS.cellSize, tableSize = 2048) {
    this.cellSize = cellSize;
    this.invCell = 1 / cellSize;
    this.tableSize = tableSize;
    this.mask = tableSize - 1;
    this.buckets = new Int32Array(tableSize);
    this.next = new Int32Array(256);
    this.posX = new Float32Array(256);
    this.posZ = new Float32Array(256);
    this.count = 0;
  }

  _ensureCapacity(n) {
    if (n <= this.next.length) return;
    let cap = this.next.length;
    while (cap < n) cap *= 2;
    this.next = new Int32Array(cap);
    this.posX = new Float32Array(cap);
    this.posZ = new Float32Array(cap);
  }

  _hash(ix, iz) {
    return ((ix * 73856093) ^ (iz * 19349663)) & this.mask;
  }

  /**
   * Rebuild the spatial hash from an array of agents `{ x, z }` (or `y` if `z` is absent).
   */
  build(agents) {
    const n = agents.length;
    this._ensureCapacity(n);
    this.buckets.fill(-1);
    this.count = n;
    const inv = this.invCell;
    for (let i = 0; i < n; i++) {
      const a = agents[i];
      const x = a.x;
      const z = a.z !== undefined ? a.z : a.y;
      this.posX[i] = x;
      this.posZ[i] = z;
      const h = this._hash(Math.floor(x * inv), Math.floor(z * inv));
      this.next[i] = this.buckets[h];
      this.buckets[h] = i;
    }
  }

  /**
   * Query all agent indices within `radius` of `(x, z)`, excluding `excludeIdx`.
   * Writes indices into `out` and returns `out.length`.
   */
  query(x, z, radius, excludeIdx = -1, out = []) {
    out.length = 0;
    const inv = this.invCell;
    const minX = Math.floor((x - radius) * inv);
    const maxX = Math.floor((x + radius) * inv);
    const minZ = Math.floor((z - radius) * inv);
    const maxZ = Math.floor((z + radius) * inv);
    const r2 = radius * radius;
    const { buckets, next, posX, posZ } = this;

    for (let iz = minZ; iz <= maxZ; iz++) {
      for (let ix = minX; ix <= maxX; ix++) {
        let idx = buckets[this._hash(ix, iz)];
        while (idx !== -1) {
          if (idx !== excludeIdx) {
            const dx = posX[idx] - x;
            const dz = posZ[idx] - z;
            if (dx * dx + dz * dz <= r2) out.push(idx);
          }
          idx = next[idx];
        }
      }
    }
    return out.length;
  }
}

// ---------------------------------------------------------------------------
// 2D ORCA + 3-Phase Linear Program (RVO2 formulation, Apache 2.0 derivative)
// ---------------------------------------------------------------------------
const EPS = 1e-6;

function det(ax, az, bx, bz) {
  return ax * bz - az * bx;
}

// Solve 1D LP on line `lines[lineNo]` subject to circle |v| <= radius and prior lines 0..lineNo-1.
function linearProgram1(lines, lineNo, radius, optX, optZ, directionOpt, result) {
  const line = lines[lineNo];
  const dotProduct = line.px * line.dx + line.pz * line.dz;
  const discriminant = dotProduct * dotProduct + radius * radius - (line.px * line.px + line.pz * line.pz);
  if (discriminant < 0) return false;

  const sqrtDisc = Math.sqrt(discriminant);
  let tLeft = -dotProduct - sqrtDisc;
  let tRight = -dotProduct + sqrtDisc;

  for (let i = 0; i < lineNo; i++) {
    const li = lines[i];
    const denom = det(line.dx, line.dz, li.dx, li.dz);
    const numer = det(li.dx, li.dz, line.px - li.px, line.pz - li.pz);
    if (Math.abs(denom) <= EPS) {
      if (numer < 0) return false;
      continue;
    }
    const t = numer / denom;
    if (denom >= 0) tRight = Math.min(tRight, t);
    else tLeft = Math.max(tLeft, t);
    if (tLeft > tRight) return false;
  }

  let t;
  if (directionOpt) {
    t = (optX * line.dx + optZ * line.dz > 0) ? tRight : tLeft;
  } else {
    t = line.dx * (optX - line.px) + line.dz * (optZ - line.pz);
    if (t < tLeft) t = tLeft;
    else if (t > tRight) t = tRight;
  }

  result.x = line.px + t * line.dx;
  result.z = line.pz + t * line.dz;
  return true;
}

// Solve 2D LP over `lines` within circle |v| <= radius, closest to `(optX, optZ)`.
function linearProgram2(lines, radius, optX, optZ, directionOpt, result) {
  if (directionOpt) {
    result.x = optX * radius;
    result.z = optZ * radius;
  } else {
    const optLenSq = optX * optX + optZ * optZ;
    if (optLenSq > radius * radius) {
      const k = radius / Math.sqrt(optLenSq);
      result.x = optX * k;
      result.z = optZ * k;
    } else {
      result.x = optX;
      result.z = optZ;
    }
  }

  for (let i = 0; i < lines.length; i++) {
    const li = lines[i];
    if (det(li.dx, li.dz, li.px - result.x, li.pz - result.z) > 0) {
      const tempX = result.x;
      const tempZ = result.z;
      if (!linearProgram1(lines, i, radius, optX, optZ, directionOpt, result)) {
        result.x = tempX;
        result.z = tempZ;
        return i;
      }
    }
  }
  return lines.length;
}

// Fallback 2D LP when constraints are infeasible: minimize maximum violation.
function linearProgram3(lines, numObstLines, beginLine, radius, result, projLines) {
  let distance = 0;
  for (let i = beginLine; i < lines.length; i++) {
    const li = lines[i];
    if (det(li.dx, li.dz, li.px - result.x, li.pz - result.z) > distance) {
      projLines.length = 0;
      for (let j = 0; j < numObstLines; j++) projLines.push(lines[j]);

      for (let j = numObstLines; j < i; j++) {
        const lj = lines[j];
        const determinant = det(li.dx, li.dz, lj.dx, lj.dz);
        let px, pz;
        if (Math.abs(determinant) <= EPS) {
          if (li.dx * lj.dx + li.dz * lj.dz > 0) continue;
          px = 0.5 * (li.px + lj.px);
          pz = 0.5 * (li.pz + lj.pz);
        } else {
          const k = det(lj.dx, lj.dz, li.px - lj.px, li.pz - lj.pz) / determinant;
          px = li.px + k * li.dx;
          pz = li.pz + k * li.dz;
        }
        let dx = lj.dx - li.dx;
        let dz = lj.dz - li.dz;
        const len = Math.hypot(dx, dz) || 1;
        projLines.push({ px, pz, dx: dx / len, dz: dz / len });
      }

      const tempX = result.x;
      const tempZ = result.z;
      if (linearProgram2(projLines, radius, -li.dz, li.dx, true, result) < projLines.length) {
        result.x = tempX;
        result.z = tempZ;
      }
      distance = det(li.dx, li.dz, li.px - result.x, li.pz - result.z);
    }
  }
}

/**
 * Compute one step of ORCA + Anisotropic Social Force for `agents`.
 * Each agent: `{ x, z, vx, vz, r?, vMax?, vPrefX, vPrefZ }` (also accepts `y`/`vy`/`vPrefY` aliases,
 * normalized internally to `x, z, vx, vz`).
 * Updates `vx, vz, x, z` in place (and mirrors `y, vy` if present).
 *
 * @param {Array<Object>} agents
 * @param {Object} [opts]
 * @returns {Array<Object>} agents
 */
export function stepCrowdORCA(agents, opts = {}) {
  const n = agents.length;
  if (n === 0) return agents;

  const dt = opts.dt ?? 1 / 60;
  const tau = opts.tau ?? CROWD_DEFAULTS.tau;
  const neighborDist = opts.neighborDist ?? CROWD_DEFAULTS.neighborDist;
  const maxNeighbors = opts.maxNeighbors ?? CROWD_DEFAULTS.maxNeighbors;
  const defaultR = opts.radius ?? CROWD_DEFAULTS.radius;
  const defaultVMax = opts.maxSpeed ?? CROWD_DEFAULTS.maxSpeed;
  const sfLambda = opts.sfLambda ?? CROWD_DEFAULTS.sfLambda;
  const sfA = opts.sfA ?? CROWD_DEFAULTS.sfA;
  const sfB = opts.sfB ?? CROWD_DEFAULTS.sfB;
  const sfDist = opts.sfDist ?? CROWD_DEFAULTS.sfDist;
  const sfWeight = opts.sfWeight ?? CROWD_DEFAULTS.sfWeight;
  const hash = opts.hash ?? new SpatialHash2D(opts.cellSize ?? CROWD_DEFAULTS.cellSize);

  hash.build(agents);

  const invTau = 1 / tau;
  const invDt = 1 / dt;
  const sfDistSq = sfDist * sfDist;

  // Scratch buffers to avoid per-frame GC
  const neighborIdx = [];
  const neighborDistSq = [];
  const lines = [];
  const projLines = [];
  const newVx = new Float32Array(n);
  const newVz = new Float32Array(n);
  const lpResult = { x: 0, z: 0 };

  for (let i = 0; i < n; i++) {
    const a = agents[i];
    const ax = a.x;
    const az = a.z !== undefined ? a.z : a.y;
    const avx = a.vx;
    const avz = a.vz !== undefined ? a.vz : a.vy;
    const ar = a.r ?? defaultR;
    const vMax = a.vMax ?? defaultVMax;
    const prefX = a.vPrefX ?? a.vPref?.x ?? 0;
    const prefZ = a.vPrefZ ?? a.vPref?.z ?? a.vPref?.y ?? 0;

    // Desired direction for anisotropic Social Force
    const prefLen = Math.hypot(prefX, prefZ);
    const dirX = prefLen > 1e-5 ? prefX / prefLen : 0;
    const dirZ = prefLen > 1e-5 ? prefZ / prefLen : 0;

    hash.query(ax, az, neighborDist, i, neighborIdx);

    // Compute distances and keep up to maxNeighbors closest
    const m = neighborIdx.length;
    neighborDistSq.length = m;
    for (let k = 0; k < m; k++) {
      const b = agents[neighborIdx[k]];
      const bz = b.z !== undefined ? b.z : b.y;
      const dx = b.x - ax;
      const dz = bz - az;
      neighborDistSq[k] = dx * dx + dz * dz;
    }

    // Partial selection sort for closest maxNeighbors
    const limit = Math.min(m, maxNeighbors);
    for (let k = 0; k < limit; k++) {
      let best = k;
      for (let j = k + 1; j < m; j++) {
        if (neighborDistSq[j] < neighborDistSq[best]) best = j;
      }
      if (best !== k) {
        const ti = neighborIdx[k]; neighborIdx[k] = neighborIdx[best]; neighborIdx[best] = ti;
        const td = neighborDistSq[k]; neighborDistSq[k] = neighborDistSq[best]; neighborDistSq[best] = td;
      }
    }

    // 1. Anisotropic Social Force repulsion (soft personal space)
    let sfX = 0;
    let sfZ = 0;
    for (let k = 0; k < m; k++) {
      const d2 = neighborDistSq[k];
      if (d2 > sfDistSq) continue;
      const b = agents[neighborIdx[k]];
      const bz = b.z !== undefined ? b.z : b.y;
      const rx = ax - b.x;
      const rz = az - bz;
      const d = Math.sqrt(d2) || 1e-6;
      const nx = rx / d;
      const nz = rz / d;
      const rSum = ar + (b.r ?? defaultR);
      // phi: angle between agent's desired direction and direction toward neighbor (-nx, -nz)
      const cosPhi = prefLen > 1e-5 ? (dirX * -nx + dirZ * -nz) : 0;
      const aniso = sfLambda + (1 - sfLambda) * 0.5 * (1 + cosPhi);
      const mag = sfA * Math.exp((rSum - d) / sfB) * aniso;
      sfX += mag * nx;
      sfZ += mag * nz;
    }

    // Blend SF into preferred velocity, clamped to vMax
    let optX = prefX + sfWeight * sfX * dt * 10;
    let optZ = prefZ + sfWeight * sfZ * dt * 10;
    const optLen = Math.hypot(optX, optZ);
    if (optLen > vMax) {
      optX *= vMax / optLen;
      optZ *= vMax / optLen;
    }

    // 2. ORCA half-planes
    lines.length = 0;
    for (let k = 0; k < limit; k++) {
      const b = agents[neighborIdx[k]];
      const bz = b.z !== undefined ? b.z : b.y;
      const bvx = b.vx;
      const bvz = b.vz !== undefined ? b.vz : b.vy;
      const br = b.r ?? defaultR;

      const px = b.x - ax;
      const pz = bz - az;
      const vrx = avx - bvx;
      const vrz = avz - bvz;
      const distSq = px * px + pz * pz;
      const combinedR = ar + br;
      const combinedRSq = combinedR * combinedR;

      let ux, uz, nx, nz;

      if (distSq > combinedRSq) {
        const wx = vrx - invTau * px;
        const wz = vrz - invTau * pz;
        const wLenSq = wx * wx + wz * wz;
        const dotP = wx * px + wz * pz;

        if (dotP < 0 && dotP * dotP > combinedRSq * wLenSq) {
          // Project on cut-off circle
          const wLen = Math.sqrt(wLenSq) || 1e-9;
          const unitWX = wx / wLen;
          const unitWZ = wz / wLen;
          nx = unitWX;
          nz = unitWZ;
          const uMag = combinedR * invTau - wLen;
          ux = uMag * unitWX;
          uz = uMag * unitWZ;
        } else {
          // Project on legs
          const leg = Math.sqrt(distSq - combinedRSq);
          let dirLX, dirLZ;
          if (det(px, pz, wx, wz) > 0) {
            dirLX = (px * leg - pz * combinedR) / distSq;
            dirLZ = (px * combinedR + pz * leg) / distSq;
            nx = dirLZ;
            nz = -dirLX;
          } else {
            dirLX = -(px * leg + pz * combinedR) / distSq;
            dirLZ = -(-px * combinedR + pz * leg) / distSq;
            nx = -dirLZ;
            nz = dirLX;
          }
          const dotV = vrx * dirLX + vrz * dirLZ;
          ux = dotV * dirLX - vrx;
          uz = dotV * dirLZ - vrz;
        }
      } else {
        // Already overlapping: resolve over one time step
        const wx = vrx - invDt * px;
        const wz = vrz - invDt * pz;
        const wLen = Math.hypot(wx, wz) || 1e-9;
        const unitWX = wx / wLen;
        const unitWZ = wz / wLen;
        nx = unitWX;
        nz = unitWZ;
        const uMag = combinedR * invDt - wLen;
        ux = uMag * unitWX;
        uz = uMag * unitWZ;
      }

      // Allowed half-plane: (v - (vA + 0.5*u)) . n >= 0, tangent direction = (nz, -nx)
      lines.push({
        px: avx + 0.5 * ux,
        pz: avz + 0.5 * uz,
        dx: nz,
        dz: -nx,
      });
    }

    // 3. Solve 2D LP
    const lineFail = linearProgram2(lines, vMax, optX, optZ, false, lpResult);
    if (lineFail < lines.length) {
      linearProgram3(lines, 0, lineFail, vMax, lpResult, projLines);
    }

    newVx[i] = lpResult.x;
    newVz[i] = lpResult.z;
  }

  // Integrate positions
  for (let i = 0; i < n; i++) {
    const a = agents[i];
    const vx = newVx[i];
    const vz = newVz[i];
    a.vx = vx;
    if (a.vz !== undefined) a.vz = vz;
    else if (a.vy !== undefined) a.vy = vz;
    a.x += vx * dt;
    if (a.z !== undefined) a.z += vz * dt;
    else if (a.y !== undefined) a.y += vz * dt;
  }

  return agents;
}

// ---------------------------------------------------------------------------
// Spiral Town Walk-Graph & Dijkstra Flow-Field Builder
// ---------------------------------------------------------------------------

/**
 * Build a connected pedestrian walk-graph from `townplan.js`'s `makeTownPlan()` output.
 * Resamples roads (including 2-point radials and cross streets) and merges nearby nodes
 * at intersections so outer wards connect continuously to the core, markets, and bus stops.
 *
 * @param {Object} plan Output of `makeTownPlan(seed)`
 * @param {Object} [opts]
 * @returns {Object} Walk-graph `{ nodes, edges, adj, nodeHash, findNearestNode, stops, facilities }`
 */
export function buildWalkGraph(plan, opts = {}) {
  const step = opts.nodeSpacing ?? 22;
  const snapRadius = opts.snapRadius ?? 15;
  const includeHighway = opts.includeHighway ?? false;

  const nodes = [];
  const edges = [];
  const ends = [];
  const adj = [];
  const nodeHash = new SpatialHash2D(snapRadius);
  const scratch = [];

  // Grid-bucketed node merging: rebuild incrementally via a simple cell map for O(1) snap
  const cellMap = new Map();
  const invSnap = 1 / snapRadius;
  const snapSq = snapRadius * snapRadius;

  function getOrAddNode(x, z, kind, ward) {
    const cx = Math.floor(x * invSnap);
    const cz = Math.floor(z * invSnap);
    let best = -1;
    let bestD2 = snapSq;

    for (let dz = -1; dz <= 1; dz++) {
      for (let dx = -1; dx <= 1; dx++) {
        const key = `${cx + dx},${cz + dz}`;
        const bucket = cellMap.get(key);
        if (!bucket) continue;
        for (let i = 0; i < bucket.length; i++) {
          const idx = bucket[i];
          const nd = nodes[idx];
          const d2 = (nd.x - x) ** 2 + (nd.z - z) ** 2;
          if (d2 < bestD2) {
            bestD2 = d2;
            best = idx;
          }
        }
      }
    }
    if (best !== -1) return best;

    const id = nodes.length;
    nodes.push({ id, x, z, kind, ward });
    adj.push([]);
    const key = `${cx},${cz}`;
    let bucket = cellMap.get(key);
    if (!bucket) { bucket = []; cellMap.set(key, bucket); }
    bucket.push(id);
    return id;
  }

  const edgeSet = new Set();
  function addEdge(u, v, width, kind) {
    if (u === v) return;
    const a = u < v ? u : v;
    const b = u < v ? v : u;
    const key = a * 1000000 + b;
    if (edgeSet.has(key)) return;
    edgeSet.add(key);

    const nu = nodes[u];
    const nv = nodes[v];
    const len = Math.hypot(nv.x - nu.x, nv.z - nu.z);
    const id = edges.length;
    edges.push({ id, u, v, len, width, kind });
    adj[u].push({ to: v, len, edgeId: id });
    adj[v].push({ to: u, len, edgeId: id });
  }

  for (const R of plan.roads) {
    if (!includeHighway && R.kind === 'highway') continue;
    const pts = R.pts;
    if (!pts || pts.length < 2) continue;

    let prevNode = getOrAddNode(pts[0][0], pts[0][1], R.kind, 0);
    ends.push(prevNode);
    let accum = 0;

    for (let i = 1; i < pts.length; i++) {
      const [ax, az] = pts[i - 1];
      const [bx, bz] = pts[i];
      const segLen = Math.hypot(bx - ax, bz - az);
      if (segLen < 1e-3) continue;

      let d = step - accum;
      while (d <= segLen) {
        const t = d / segLen;
        const nx = ax + (bx - ax) * t;
        const nz = az + (bz - az) * t;
        const curr = getOrAddNode(nx, nz, R.kind, 0);
        addEdge(prevNode, curr, R.w, R.kind);
        prevNode = curr;
        d += step;
      }
      accum = segLen - (d - step);
    }

    const last = pts[pts.length - 1];
    const endNode = getOrAddNode(last[0], last[1], R.kind, 0);
    addEdge(prevNode, endNode, R.w, R.kind);
    ends.push(endNode);
  }

  // Build spatial hash over all graph nodes for O(1) nearest-node lookup
  nodeHash.build(nodes);

  // A street drawn up to another stops short of its kerb (the plan keeps its cells off the other road), so its end
  // meets that road without sharing a node. Join each end that sits apart from the network to the nearest node of
  // another piece within the widest street's width: one walks off the end of a lane onto the road it runs into.
  const reach = Math.max(0, ...plan.roads.map(R => R.w || 0));
  const comp = new Int32Array(nodes.length).fill(-1);
  for (let s0 = 0, c = 0; s0 < nodes.length; s0++) { if (comp[s0] >= 0) continue; const st = [s0]; comp[s0] = c;
    while (st.length) { const u = st.pop(); for (const e of adj[u]) if (comp[e.to] < 0) { comp[e.to] = c; st.push(e.to); } } c++; }
  for (const e of ends) {
    nodeHash.query(nodes[e].x, nodes[e].z, reach, -1, scratch);
    let best = -1, bd = Infinity;
    for (const i of scratch) { if (comp[i] === comp[e]) continue; const d = Math.hypot(nodes[i].x - nodes[e].x, nodes[i].z - nodes[e].z); if (d <= reach && d < bd) { bd = d; best = i; } }
    if (best >= 0) { addEdge(e, best, 2, 'join'); const from = comp[e], to = comp[best]; for (let i = 0; i < comp.length; i++) if (comp[i] === from) comp[i] = to; }
  }

  function findNearestNode(x, z, maxRadius = 150) {
    let r = 25;
    while (r <= maxRadius) {
      nodeHash.query(x, z, r, -1, scratch);
      if (scratch.length > 0) {
        let best = scratch[0];
        let bestD2 = Infinity;
        for (let i = 0; i < scratch.length; i++) {
          const idx = scratch[i];
          const nd = nodes[idx];
          const d2 = (nd.x - x) ** 2 + (nd.z - z) ** 2;
          if (d2 < bestD2) { bestD2 = d2; best = idx; }
        }
        return best;
      }
      r *= 2;
    }
    // Linear fallback if outside maxRadius
    let best = -1;
    let bestD2 = Infinity;
    for (let i = 0; i < nodes.length; i++) {
      const d2 = (nodes[i].x - x) ** 2 + (nodes[i].z - z) ** 2;
      if (d2 < bestD2) { bestD2 = d2; best = i; }
    }
    return best;
  }

  const stopNodes = (plan.stops || []).map(s => findNearestNode(s.x, s.z));
  const facilityNodes = (plan.facilities || []).map(f => ({
    name: f.name,
    group: f.group,
    x: f.x,
    z: f.z,
    ward: f.ward,
    node: findNearestNode(f.x, f.z),
  }));
  const marketNodes = [
    ...facilityNodes.filter(f => f.group === 'market').map(f => f.node),
    ...(plan.lots || []).filter(l => l.group === 'market' || l.use === 'grocer').map(l => findNearestNode(l.x, l.z)),
  ];

  return {
    nodes,
    edges,
    adj,
    nodeHash,
    findNearestNode,
    stopNodes: [...new Set(stopNodes.filter(n => n >= 0))],
    marketNodes: [...new Set(marketNodes.filter(n => n >= 0))],
    facilityNodes,
  };
}

/**
 * Multi-source Dijkstra flow-field builder on a walk-graph.
 * Returns O(1) lookup arrays `{ dist, next, dirX, dirZ, reachable }`.
 */
export function buildFlowField(graph, goalNodes) {
  const n = graph.nodes.length;
  const dist = new Float32Array(n);
  dist.fill(Infinity);
  const next = new Int32Array(n);
  next.fill(-1);
  const dirX = new Float32Array(n);
  const dirZ = new Float32Array(n);

  // Binary min-heap storing [node, dist] in parallel typed arrays
  const heapNode = new Int32Array(n * 2 + 16);
  const heapDist = new Float32Array(n * 2 + 16);
  let heapSize = 0;

  function push(node, d) {
    let i = heapSize++;
    heapNode[i] = node;
    heapDist[i] = d;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (heapDist[p] <= heapDist[i]) break;
      const tn = heapNode[p]; heapNode[p] = heapNode[i]; heapNode[i] = tn;
      const td = heapDist[p]; heapDist[p] = heapDist[i]; heapDist[i] = td;
      i = p;
    }
  }

  function pop() {
    const top = heapNode[0];
    const d = heapDist[0];
    heapSize--;
    if (heapSize > 0) {
      heapNode[0] = heapNode[heapSize];
      heapDist[0] = heapDist[heapSize];
      let i = 0;
      while (true) {
        let best = i;
        const l = i * 2 + 1;
        const r = l + 1;
        if (l < heapSize && heapDist[l] < heapDist[best]) best = l;
        if (r < heapSize && heapDist[r] < heapDist[best]) best = r;
        if (best === i) break;
        const tn = heapNode[i]; heapNode[i] = heapNode[best]; heapNode[best] = tn;
        const td = heapDist[i]; heapDist[i] = heapDist[best]; heapDist[best] = td;
        i = best;
      }
    }
    return [top, d];
  }

  for (const g of goalNodes) {
    if (g >= 0 && g < n && dist[g] > 0) {
      dist[g] = 0;
      next[g] = g;
      push(g, 0);
    }
  }

  const adj = graph.adj;
  while (heapSize > 0) {
    const [u, du] = pop();
    if (du > dist[u]) continue;
    const nbrs = adj[u];
    for (let i = 0; i < nbrs.length; i++) {
      const e = nbrs[i];
      const nd = du + e.len;
      if (nd < dist[e.to]) {
        dist[e.to] = nd;
        next[e.to] = u;
        push(e.to, nd);
      }
    }
  }

  let reachable = 0;
  for (let i = 0; i < n; i++) {
    if (dist[i] < Infinity) reachable++;
    const nxt = next[i];
    if (nxt >= 0 && nxt !== i) {
      const dx = graph.nodes[nxt].x - graph.nodes[i].x;
      const dz = graph.nodes[nxt].z - graph.nodes[i].z;
      const len = Math.hypot(dx, dz) || 1;
      dirX[i] = dx / len;
      dirZ[i] = dz / len;
    }
  }

  return { dist, next, dirX, dirZ, reachable };
}

/**
 * Sample a precomputed flow field at world position `(x, z)`.
 */
export function sampleFlowField(graph, field, x, z) {
  const node = graph.findNearestNode(x, z);
  if (node < 0 || field.dist[node] === Infinity) {
    return { node: -1, nextNode: -1, dist: Infinity, dx: 0, dz: 0 };
  }
  const nextNode = field.next[node];
  // Steer toward the next node from the agent's exact position (smoother than grid-quantized dir)
  const target = graph.nodes[nextNode];
  const dx = target.x - x;
  const dz = target.z - z;
  const len = Math.hypot(dx, dz);
  return {
    node,
    nextNode,
    dist: field.dist[node],
    dx: len > 1e-5 ? dx / len : field.dirX[node],
    dz: len > 1e-5 ? dz / len : field.dirZ[node],
  };
}

// ---------------------------------------------------------------------------
// Tier 2 Aggregate Flow (Weidmann density-speed conservation on graph edges)
// ---------------------------------------------------------------------------

/**
 * Advance aggregate pedestrian counts on graph edges using Weidmann speed v(rho).
 * `edgeCounts` is a Float32Array of length `graph.edges.length`.
 */
export function stepAggregateEdges(graph, edgeCounts, field, dt) {
  const edges = graph.edges;
  const delta = new Float32Array(edges.length);

  for (let i = 0; i < edges.length; i++) {
    const count = edgeCounts[i];
    if (count <= 0.001) continue;
    const e = edges[i];
    const area = Math.max(1, e.len * (e.width || 6));
    const rho = count / area;
    const speed = weidmannSpeed(rho);
    const outFrac = Math.min(1, (speed * dt) / Math.max(1, e.len));
    const outflow = count * outFrac;

    // Move outflow toward the downstream node according to the flow field
    const downstream = field.dist[e.u] <= field.dist[e.v] ? e.u : e.v;
    const nextNode = field.next[downstream];
    if (nextNode >= 0 && nextNode !== downstream) {
      const nbrs = graph.adj[downstream];
      const nextEdge = nbrs.find(nb => nb.to === nextNode);
      if (nextEdge) {
        delta[i] -= outflow;
        delta[nextEdge.edgeId] += outflow;
      }
    }
  }

  for (let i = 0; i < edges.length; i++) {
    edgeCounts[i] = Math.max(0, edgeCounts[i] + delta[i]);
  }
  return edgeCounts;
}
