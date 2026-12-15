import { dm } from '../pow.js';
// Room layout solver. Pure maths (no three.js) so it can run in tests: given a room size, door, windows and a list of
// furniture requests, it places each item with seeded choices and hard rules:
//   - wall items stand with their back to a wall, never across the door or its swing, tall items never block a window;
//     inside the way in from outside a foyer stays clear (where you stand on arriving)
//   - every item keeps its clear zone (the floor you stand on to use it) free of other furniture
//   - anchored items sit relative to another (coffee table in front of the sofa, nightstands at the bed head ...)
//   - after each placement every item must still be reachable from the door (grid flood fill); if not, try the next
//     candidate, and optional items are dropped rather than ever blocking the room
// Room frame: origin at the floor centre, x across (width W), z deep (depth D). Walls: N (z = -D/2, faces +z),
// E (x = +W/2, faces -x), S (z = +D/2, faces -z), W (x = -W/2, faces +x). Wall position t runs along each wall
// clockwise seen from above: N left->right, E back->front, S right->left, W front->back.

export const CELL = 0.1;
const TRY_FREE = 400;                                    // free-standing spots tried, best first (placeFree)
export const WALLS = ['N', 'E', 'S', 'W'];
// PAST: one person's passage (0.6 m; Neufert, Architects' Data, the width a single walker needs) past an open door leaf
export const PAST = 0.6;
// BODY: a walker's radius on plan (0.22 m: crowd.js's shoulders, the tests' body in _inside-lib.mjs)
export const BODY = 0.22;
// WALKER: the player's own radius (solids3d BODY.R 0.3 m; PAST's 0.6 m passage), asked of the public floors' rooms (35):
// at BODY the planner passed 0.45-0.6 m slots he could not get through, and shut the corridor off from the street door of
// some ground-floor halls (insides.mjs). Homes keep BODY: at WALKER a third of the furnished packs no longer plan
export const WALKER = 0.3;
const FREE = 0, SOLID = 1, KEEP = 2, DOOR = 3;      // DOOR: a doorway's swing, never built on, even overKeep

export const wallLen = (room, w) => (w === 'N' || w === 'S' ? room.W : room.D);
// wall-local (t along, o out from the wall) -> room x, z, plus the rotation that turns a kit's +z front into the room
export function wallToRoom(room, w, t, o) {
  const { W, D } = room;
  if (w === 'N') return { x: -W / 2 + t, z: -D / 2 + o, ry: 0 };
  if (w === 'E') return { x: W / 2 - o, z: -D / 2 + t, ry: -Math.PI / 2 };
  if (w === 'S') return { x: W / 2 - t, z: D / 2 - o, ry: Math.PI };
  return { x: -W / 2 + o, z: D / 2 - t, ry: Math.PI / 2 };
}
// a wall-local rectangle [t0, t1] x [o0, o1] -> room AABB
function wallRect(room, w, t0, t1, o0, o1) {
  const a = wallToRoom(room, w, t0, o0), b = wallToRoom(room, w, t1, o1);
  return [Math.min(a.x, b.x), Math.min(a.z, b.z), Math.max(a.x, b.x), Math.max(a.z, b.z)];
}
// an item-local rectangle (centred item at x, z, ry in quarter turns) -> room AABB
export function itemRect(x, z, ry, lx0, lz0, lx1, lz1) {
  const c = Math.round(dm.cos(ry)), s = Math.round(dm.sin(ry));   // the four corners, without arrays (the planner calls this
  const ax = x + lx0 * c + lz0 * s, bx = x + lx1 * c + lz0 * s, cx = x + lx0 * c + lz1 * s, ex = x + lx1 * c + lz1 * s;   // for every spot it tries)
  const az = z - lx0 * s + lz0 * c, bz = z - lx1 * s + lz0 * c, cz = z - lx0 * s + lz1 * c, ez = z - lx1 * s + lz1 * c;
  return [Math.min(ax, bx, cx, ex), Math.min(az, bz, cz, ez), Math.max(ax, bx, cx, ex), Math.max(az, bz, cz, ez)];
}
export function itemPoint(it, lx, lz) {
  const c = dm.cos(it.ry), s = dm.sin(it.ry);
  return { x: it.x + lx * c + lz * s, z: it.z - lx * s + lz * c };
}

// the leaves of a room's doors as they stand open (build.js buildDoor: hinged at t0, a pair over 1.3 m, nearly square to
// the wall, as deep as the leaf is wide): solid strips the planner and anyone choosing a standing spot must keep off
export function leafRects(room) {
  const out = [];
  for (const op of room.openings || []) if (op.kind === 'door' && op.leaf !== false && !op.shutter) {
    const w = op.t1 - op.t0, lw = w > 1.3 ? w / 2 : w;
    out.push(wallRect(room, op.wall, op.t0, op.t0 + 0.08, 0, lw));
    if (w > 1.3) out.push(wallRect(room, op.wall, op.t1 - 0.08, op.t1, 0, lw));
  }
  return out;
}
// the k-th smallest of a (0-based), as a full ascending sort would put it at a[k], in place and in linear time (a hall's
// 24 000 spot scores were sorted whole for each piece tried: a fifth of a room's planning)
function kthSmallest(a, k) {
  let lo = 0, hi = a.length - 1;
  while (hi > lo) {
    const m = (lo + hi) >> 1;                                   // median of three as the pivot
    if (a[m] < a[lo]) [a[m], a[lo]] = [a[lo], a[m]];
    if (a[hi] < a[lo]) [a[hi], a[lo]] = [a[lo], a[hi]];
    if (a[hi] < a[m]) [a[hi], a[m]] = [a[m], a[hi]];
    const v = a[m]; let i = lo, j = hi;
    while (i <= j) { while (a[i] < v) i++; while (a[j] > v) j--; if (i <= j) { const t = a[i]; a[i] = a[j]; a[j] = t; i++; j--; } }
    if (k <= j) hi = j; else if (k >= i) lo = i; else return a[k];
  }
  return a[k];
}
// a free spot's score that spreads a run of pieces out: its distance from the nearest one already down (capped at
// `cap` m) plus base(x, z). The centres are taken once, as nothing is put down while the spots are scored
export function spreadScore(p, base, cap = 3) {
  const cs = []; for (const i of p.items) if (i.foot) cs.push((i.foot[0] + i.foot[2]) / 2, (i.foot[1] + i.foot[3]) / 2);
  return (x, z) => {                                            // the nearest by its square, then its one true distance
    let b = Infinity, bx = 0, bz = 0;
    for (let k = 0; k < cs.length; k += 2) { const dx = x - cs[k], dz = z - cs[k + 1], d = dx * dx + dz * dz; if (d < b) { b = d; bx = dx; bz = dz; } }
    return (b === Infinity ? cap : Math.min(cap, Math.hypot(bx, bz))) + base(x, z);
  };
}
// the same for one kind of piece (its centres): spread from the tables already down. The list is read once per piece put
// down, not once per spot tried (a mess hall asked it for each of ten thousand spots, filtering every item each time)
export function spreadFrom(p, id, cap, base) {
  let n = -1; const cs = [];
  return (x, z) => {
    if (p.items.length !== n) { n = p.items.length; cs.length = 0; for (const i of p.items) if (i.id === id) cs.push(i.x, i.z); }
    let m = cap; for (let k = 0; k < cs.length; k += 2) m = Math.min(m, Math.hypot(cs[k] - x, cs[k + 1] - z));
    return m + base(x, z);
  };
}
export class Plan {
  constructor(room) {
    this.room = room;
    this.nx = Math.round(room.W / CELL); this.nz = Math.round(room.D / CELL);
    this.g = new Uint8Array(this.nx * this.nz);
    this.items = []; this.hang = { N: [], E: [], S: [], W: [] };
    this.openings = room.openings || [];                          // { wall, t0, t1, y0, y1, kind: 'door'|'window' }
    for (const op of this.openings) if (op.kind === 'door') {     // doorway + swing zone stay clear
      const sw = op.shutter ? 0.7 : op.t1 - op.t0;                // a rolling shutter has no swing: a strip in front of it
      // the leaf stands open into the room, so the way in runs on past its edge: a body's width beyond the swing (PAST)
      this.mark(wallRect(room, op.wall, op.t0 - 0.05, op.t1 + 0.05, 0, sw + (op.shutter ? 0.1 : PAST)), DOOR);
      // the way in from outside: a clear foyer (door + 0.3 m each side, up to 1.8 m deep) where you stand on arriving
      if (op.entrance) this.mark(wallRect(room, op.wall, op.t0 - 0.3, op.t1 + 0.3, 0, Math.min(1.8, (op.wall === 'N' || op.wall === 'S' ? room.D : room.W) * 0.4)), DOOR);
    }
    for (const r of leafRects(room)) this.mark(r, SOLID);         // the open leaf itself
  }
  // the cell range a rectangle covers, inclusive (into one reused array: fits, mark and nearWalked run thousands of times
  // a room, and building a list of cells for each was a fifth of a floor plan's time, half of it the garbage)
  span([x0, z0, x1, z1]) {
    const { W, D } = this.room, e = 1e-6, o = this._span ||= [0, 0, 0, 0];
    o[0] = Math.max(0, Math.floor((x0 + W / 2) / CELL + e)); o[1] = Math.min(this.nx - 1, Math.ceil((x1 + W / 2) / CELL - e) - 1);
    o[2] = Math.max(0, Math.floor((z0 + D / 2) / CELL + e)); o[3] = Math.min(this.nz - 1, Math.ceil((z1 + D / 2) / CELL - e) - 1);
    return o;
  }
  cells(rect) {
    const [i0, i1, j0, j1] = this.span(rect), out = [];
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) out.push(j * this.nx + i);
    return out;
  }
  inside([x0, z0, x1, z1]) { const { W, D } = this.room, e = 0.001; return x0 >= -W / 2 - e && z0 >= -D / 2 - e && x1 <= W / 2 + e && z1 <= D / 2 + e; }
  mark(rect, v) {
    if (v === SOLID) this._fresh = null;
    const [i0, i1, j0, j1] = this.span(rect), g = this.g, nx = this.nx;
    for (let j = j0; j <= j1; j++) for (let k = j * nx + i0, ke = j * nx + i1; k <= ke; k++) if (v === SOLID || g[k] === FREE) g[k] = v;
  }
  // a way through that nothing may be built on (a counter's staff gap): wall-local t0..t1, o0..o1 out from wall w
  keepClear(w, t0, t1, o0, o1) { this.mark(wallRect(this.room, w, t0, t1, o0, o1), DOOR); }
  // can a solid footprint + its clear zone go here?
  // overKeep: the footprint may stand in other items' clear zones (an L counter leg in the run's corner, an armchair
  // pulled up to the coffee table); the reachability check still has the last word
  fits(foot, clear, overKeep = false) {
    if (!this.inside(foot)) return false;
    const g = this.g, nx = this.nx;
    { const [i0, i1, j0, j1] = this.span(foot);
      for (let j = j0; j <= j1; j++) for (let k = j * nx + i0, ke = j * nx + i1; k <= ke; k++) if (overKeep ? g[k] === SOLID || g[k] === DOOR : g[k] !== FREE) return false; }
    if (clear) { if (!this.inside(clear)) return false; const [i0, i1, j0, j1] = this.span(clear);
      for (let j = j0; j <= j1; j++) for (let k = j * nx + i0, ke = j * nx + i1; k <= ke; k++) if (g[k] === SOLID) return false; }
    return true;
  }
  cellAt(x, z) {
    const i = Math.floor((x + this.room.W / 2) / CELL), j = Math.floor((z + this.room.D / 2) / CELL);
    return i < 0 || j < 0 || i >= this.nx || j >= this.nz ? -1 : j * this.nx + i;
  }
  // flood fill over non-solid cells from just inside the door
  reach() {
    const door = this.openings.find(o => o.kind === 'door');
    const seen = new Uint8Array(this.g.length);
    if (!door) { seen.fill(1); return seen; }
    const p = wallToRoom(this.room, door.wall, (door.t0 + door.t1) / 2, 0.15), s = this.cellAt(p.x, p.z);
    if (s < 0 || this.g[s] === SOLID) return seen;
    // a body, not a point, has to get through: a cell is walked only with no solid within BODY of it (a 0.1 m slot between
    // a sofa and a table let the flood through and shut half a living room off from whoever walked in)
    // (counted from a running total of the solids, and walked on a flat queue: the planner asks this after every piece it
    // tries, and a town being built under a moving car spent a tenth of each frame here)
    const { g, nx, nz } = this, rr = Math.round((this.room.body || BODY) / CELL), W1 = nx + 1;
    // sum[(j,i)] = solids in rows < j, columns < i (row 0 and column 0 stay 0); it and the queue are kept for the next ask
    const sum = this._sum?.length === W1 * (nz + 1) ? this._sum : (this._sum = new Int32Array(W1 * (nz + 1)));
    for (let j = 0, k = 0; j < nz; j++) for (let i = 0, row = 0; i < nx; i++, k++) { if (g[k] === SOLID) row++; sum[(j + 1) * W1 + i + 1] = sum[j * W1 + i + 1] + row; }
    // on a public floor a wall counts too: near one the body stands pushed off it, so a slot between a wall and a bench
    // has to be as wide as a gap between two benches
    const pushed = !!this.room.body;
    // which cells a body fits on, worked out row by row from the totals before the walk (the walk asked a closure per
    // cell, four times over: most of a hall's planning time)
    const ok = this._ok?.length === g.length ? this._ok : (this._ok = new Uint8Array(g.length));
    for (let j = 0, k = 0; j < nz; j++) {
      const jj = pushed ? Math.max(rr, Math.min(nz - 1 - rr, j)) : j, b0 = Math.max(0, jj - rr), b1 = Math.min(nz - 1, jj + rr) + 1;
      for (let i = 0; i < nx; i++, k++) {
        const ii = pushed ? Math.max(rr, Math.min(nx - 1 - rr, i)) : i, a0 = Math.max(0, ii - rr), a1 = Math.min(nx - 1, ii + rr) + 1;
        ok[k] = a1 <= a0 || b1 <= b0 || sum[b1 * W1 + a1] - sum[b0 * W1 + a1] - sum[b1 * W1 + a0] + sum[b0 * W1 + a0] === 0 ? 1 : 0;
      }
    }
    // a tight cell is reached (an approach at a counter's edge) but not walked on
    // seen: 1 reached, 2 walked on (commit reads the 2s: a piece put down out of every walker's reach changes nothing)
    const q = this._q?.length === g.length ? this._q : (this._q = new Int32Array(g.length)), N = g.length; let n = 0; q[n++] = s; seen[s] = 2;
    while (n) {
      const k = q[--n], i = k % nx;
      let m = k + 1; if (i + 1 < nx && !seen[m] && g[m] !== SOLID) { if (ok[m]) { seen[m] = 2; q[n++] = m; } else seen[m] = 1; }
      m = k - 1; if (i > 0 && !seen[m] && g[m] !== SOLID) { if (ok[m]) { seen[m] = 2; q[n++] = m; } else seen[m] = 1; }
      m = k + nx; if (m < N && !seen[m] && g[m] !== SOLID) { if (ok[m]) { seen[m] = 2; q[n++] = m; } else seen[m] = 1; }
      m = k - nx; if (k >= nx && !seen[m] && g[m] !== SOLID) { if (ok[m]) { seen[m] = 2; q[n++] = m; } else seen[m] = 1; }
    }
    this._fresh = { g, seen };
    return seen;
  }
  // every placed item's approach cell (middle of its clear zone, or any cell around it) is reachable
  allReachable(seen = this.reach()) {
    const rr = this.room.body ? Math.round(this.room.body / CELL) : 0;
    const ru = Math.max(rr, Math.round(BODY / CELL));             // a use point: a body standing within its own half width of it can use it
    const got = (x, z, rr = ru) => { for (let dj = -rr; dj <= rr; dj++) for (let di = -rr; di <= rr; di++) { if (di * di + dj * dj > rr * rr) continue; const k = this.cellAt(x + di * CELL, z + dj * CELL); if (k >= 0 && seen[k]) return true; } return false; };   // a public walker: within a body of it
    for (const it of this.items) {
      if (!it.approach) continue;
      if (!it.approach.some(([x, z]) => got(x, z))) return false;
    }
    for (const it of this.items) if (it.mustReach && !it.mustReach.every(([x, z]) => got(x, z))) return false;   // every one of these (a counter's staff side)
    for (const o of this.openings) if (o.kind === 'door') {                // every doorway (a unit room can have several)
      const p = wallToRoom(this.room, o.wall, (o.t0 + o.t1) / 2, 0.15), k = this.cellAt(p.x, p.z);
      if (k < 0 || !seen[k]) return false;
    }
    return true;
  }
  // before the flood, which walks the whole room: beside each point the new piece must have reached, is there any floor a
  // walker could get to at all? Most pieces turned down are turned down for that (a chair's back against the wall, a
  // desk's staff side too tight), and it shows in a few cells. true: the flood is sure to turn it down
  noRoomBy(it) {
    const door = this.openings.find(o => o.kind === 'door');
    if (!door || (!it.approach && !it.mustReach)) return false;
    const { g, nx, nz } = this, body = this.room.body, rr = Math.round((body || BODY) / CELL), ru = Math.max(body ? Math.round(body / CELL) : 0, Math.round(BODY / CELL));
    const p = wallToRoom(this.room, door.wall, (door.t0 + door.t1) / 2, 0.15), s = this.cellAt(p.x, p.z);
    // each cell's answer is kept for this call (the points' disks and their four neighbours ask for the same cells
    // over and over): 0 not asked, 1 no, 2 yes
    const memo = this._wk?.length === g.length ? this._wk : (this._wk = new Uint8Array(g.length)), asked = this._wkList ||= []; asked.length = 0;
    const walked = (i, j) => {                                   // as reach(): the way in, or a body's room round the cell
      if (i < 0 || j < 0 || i >= nx || j >= nz) return false;
      const c = j * nx + i; if (memo[c]) return memo[c] === 2;
      let yes = g[c] !== SOLID;
      if (yes && c !== s) {
        if (body) { i = Math.max(rr, Math.min(nx - 1 - rr, i)); j = Math.max(rr, Math.min(nz - 1 - rr, j)); }
        out: for (let b = Math.max(0, j - rr); b <= Math.min(nz - 1, j + rr); b++) for (let a = Math.max(0, i - rr); a <= Math.min(nx - 1, i + rr); a++) if (g[b * nx + a] === SOLID) { yes = false; break out; }
      }
      memo[c] = yes ? 2 : 1; asked.push(c); return yes;
    };
    const open = ([x, z]) => {
      for (let dj = -ru; dj <= ru; dj++) for (let di = -ru; di <= ru; di++) {
        const k = di * di + dj * dj > ru * ru ? -1 : this.cellAt(x + di * CELL, z + dj * CELL);
        if (k < 0 || g[k] === SOLID) continue;
        const i = k % nx, j = (k / nx) | 0;
        if (walked(i, j) || walked(i + 1, j) || walked(i - 1, j) || walked(i, j + 1) || walked(i, j - 1)) return true;
      }
      return false;
    };
    const no = (!!it.approach && !it.approach.some(open)) || (!!it.mustReach && !it.mustReach.every(open));
    for (const c of asked) memo[c] = 0;
    return no;
  }
  snapshot() { return { g: this.g.slice(), n: this.items.length, fresh: this._fresh?.g === this.g ? this._fresh.seen : null }; }
  restore(s) { this.g = s.g; this.items.length = s.n; this._fresh = s.fresh ? { g: s.g, seen: s.fresh } : null; }
  // is any cell a walker stood on within reach of this rectangle (two body widths and a cell: a solid that near changes
  // where a body fits)? No: the walk from the door is the same with it put down
  nearWalked(rect, seen) {
    const e = (2 * Math.round((this.room.body || BODY) / CELL) + 1) * CELL + 1e-6;
    const [i0, i1, j0, j1] = this.span([rect[0] - e, rect[1] - e, rect[2] + e, rect[3] + e]), nx = this.nx;
    for (let j = j0; j <= j1; j++) for (let k = j * nx + i0, ke = j * nx + i1; k <= ke; k++) if (seen[k] === 2) return true;
    return false;
  }

  // try to commit an item; returns it or null. it = { id, x, z, ry, w, d, h, clear, wall?, t?, ... }
  commit(it) {
    const foot = itemRect(it.x, it.z, it.ry, -it.w / 2, -it.d / 2, it.w / 2, it.d / 2);
    const clear = it.clear > 0 ? itemRect(it.x, it.z, it.ry, -it.w / 2, it.d / 2, it.w / 2, it.d / 2 + it.clear) : null;
    if (it.flat) { this.items.push(it); return it; }                // rugs: no footprint
    if (!this.fits(foot, clear, it.overKeep)) return null;
    const snap = this.snapshot(), was = snap.fresh;
    this.mark(foot, SOLID); if (clear) this.mark(clear, KEEP);
    if (clear) { const a = itemPoint(it, 0, it.d / 2 + it.clear * 0.6), b = itemPoint(it, -it.w * 0.35, it.d / 2 + it.clear * 0.6), c = itemPoint(it, it.w * 0.35, it.d / 2 + it.clear * 0.6); it.approach = [[a.x, a.z], [b.x, b.z], [c.x, c.z]]; }
    else if (it.needsReach) { it.approach = [[0, 1], [0, -1], [1, 0], [-1, 0]].map(([u, v]) => { const p = itemPoint(it, u * (it.w / 2 + 0.2), v * (it.d / 2 + 0.2)); return [p.x, p.z]; }); }
    it.foot = foot;
    if (it.reachLocal) it.mustReach = it.reachLocal.map(([u, v]) => { const p = itemPoint(it, u, v); return [p.x, p.z]; });   // points of its own that must stay reached (a chair's back, the librarian's place)
    this.items.push(it);
    const same = was && !this.nearWalked(foot, was) ? was : null;   // out of reach of every walked cell: the last walk still holds
    if (this.noRoomBy(it) || !this.allReachable(same || undefined)) { this.restore(snap); return null; }
    if (same) this._fresh = { g: this.g, seen: same };
    return it;
  }

  // ---------------------------------------------------------------- candidate generators
  // wall spans not covered by the door or by a window whose sill is below the item's top
  wallSpans(w, h) {
    const L = wallLen(this.room, w);
    const blocks = this.openings.filter(o => o.wall === w && (o.kind === 'door' || o.y0 < h + 0.02))
      .map(o => [o.t0 - (o.kind === 'door' ? 0.1 : 0.02), o.t1 + (o.kind === 'door' ? 0.1 : 0.02)]).sort((a, b) => a[0] - b[0]);
    const spans = []; let s = 0.02;
    for (const [a, b] of blocks) { if (a > s) spans.push([s, a]); s = Math.max(s, b); }
    if (s < L - 0.02) spans.push([s, L - 0.02]);
    return spans;
  }
  // try wall positions for an item of width w, depth d; pref(t, wall) scores; returns committed item or null
  placeOnWall(r, it, walls, { corner = false, pref = null, step = 0.1 } = {}) {
    const cands = [];
    for (const w of walls) for (const [a, b] of this.wallSpans(w, it.tall ? 9 : (it.spanH ?? it.h))) {
      if (b - a < it.w) continue;
      const ts = corner ? [a + it.w / 2, b - it.w / 2].filter(t => t - it.w / 2 < 0.05 || wallLen(this.room, w) - (t + it.w / 2) < 0.05)
        : Array.from({ length: Math.floor((b - a - it.w) / step) + 1 }, (_, k) => a + it.w / 2 + k * step);
      for (const t of ts) cands.push({ w, t, score: (pref ? pref(t, w) : 0) + r.f() * 0.6 });
    }
    cands.sort((p, q) => q.score - p.score);
    for (const c of cands) {
      const p = wallToRoom(this.room, c.w, c.t, it.d / 2 + (it.gap || 0));
      const got = this.commit({ ...it, x: p.x, z: p.z, ry: p.ry, wall: c.w, t: c.t });
      if (got) return got;
    }
    return null;
  }
  // free-standing: grid positions, best = most room around it (score fn optional)
  // (only the best 400 are ever tried: a hall's 0.1 m grid is a hundred thousand spots, and making and sorting them all as
  // objects took up to a third of a second in one frame. The same spots, scores and draws, in the same order: the best
  // 400 are cut out by their score, then put in order as a full sort would)
  placeFree(r, it, { score = null, rys = [0, Math.PI / 2] } = {}) {
    const { W, D } = this.room, xs = [], zs = [], nr = rys.length;
    for (let x = -W / 2 + it.w / 2; x <= W / 2 - it.w / 2 + 1e-6; x += 0.1) xs.push(x);
    for (let z = -D / 2 + it.d / 2; z <= D / 2 - it.d / 2 + 1e-6; z += 0.1) zs.push(z);
    const nz = zs.length, n = xs.length * nz * nr, S = new Float64Array(n);
    let k = 0;
    for (const x of xs) for (const z of zs) for (const ry of rys) S[k++] = (score ? score(x, z, ry) : -dm.hypot(x, z)) + r.f() * 0.3;
    const thr = n > TRY_FREE ? kthSmallest(S.slice(), n - TRY_FREE) : -Infinity, top = [];
    for (let i = 0; i < n; i++) if (S[i] >= thr) top.push(i);
    top.sort((a, b) => S[b] - S[a]);
    for (const i of top.slice(0, TRY_FREE)) {
      const ry = rys[i % nr], c = Math.floor(i / nr), got = this.commit({ ...it, x: xs[Math.floor(c / nz)], z: zs[c % nz], ry });
      if (got) return got;
    }
    return null;
  }
  // hung on a wall above the floor (y0..y1): avoid openings, other hung things, and tall floor items in front
  placeHang(r, it, walls, { pref = null } = {}) {
    const cands = [];
    for (const w of walls) {
      const L = wallLen(this.room, w);
      for (let t = it.w / 2 + 0.1; t <= L - it.w / 2 - 0.1 + 1e-6; t += 0.1) cands.push({ w, t, s: (pref ? pref(t, w) : 0) + r.f() * 0.6 });
    }
    cands.sort((a, b) => b.s - a.s);
    const y0 = it.y, y1 = it.y + it.h;
    const seen = it.reachFront ? (this._fresh?.g === this.g ? this._fresh.seen : this.reach()) : null;   // something to be read: the spot in front of it must be walked to (the last walk, if nothing solid has gone down since)
    const walked = (x, z) => { for (let dj = -2; dj <= 2; dj++) for (let di = -2; di <= 2; di++) { if (di * di + dj * dj > 4) continue; const k = this.cellAt(x + di * CELL, z + dj * CELL); if (k >= 0 && seen[k]) return true; } return false; };
    for (const c of cands) {
      const t0 = c.t - it.w / 2, t1 = c.t + it.w / 2;
      const hit = (a0, a1) => a0 < t1 + 0.05 && a1 > t0 - 0.05;
      if (this.openings.some(o => o.wall === c.w && hit(o.t0, o.t1) && o.y0 < y1 && o.y1 > y0)) continue;
      if (this.hang[c.w].some(h => hit(h.t0, h.t1) && h.y0 < y1 + 0.05 && h.y1 > y0 - 0.05)) continue;
      if (this.items.some(f => f.wall === c.w && !f.flat && hit(f.t - f.w / 2, f.t + f.w / 2) && f.h > y0 - 0.05)) continue;
      // nor behind something standing out on the floor (a vehicle, a pump): there is no getting up to it to read
      const front = wallToRoom(this.room, c.w, c.t, 0.55);
      if (this.items.some(f => !f.wall && !f.flat && f.foot && f.h >= 0.9 && front.x > f.foot[0] - 0.2 && front.x < f.foot[2] + 0.2 && front.z > f.foot[1] - 0.2 && front.z < f.foot[3] + 0.2)) continue;
      const at = seen && wallToRoom(this.room, c.w, c.t, it.reachFront);
      if (at && !walked(at.x, at.z)) continue;
      this.hang[c.w].push({ t0, t1, y0, y1 });
      const p = wallToRoom(this.room, c.w, c.t, it.d / 2);
      const got = { ...it, x: p.x, z: p.z, ry: p.ry, wall: c.w, t: c.t, hung: true };
      if (at) got.mustReach = [[at.x, at.z]];                        // and nothing put down later may shut it off
      this.items.push(got); return got;
    }
    return null;
  }
  // how far a wall point is from the door (prefer far for beds, sofas)
  // a slot someone has to stand or walk in (behind a desk off the wall, between two rows of benches): at least g, and
  // wide enough for this room's walker (a public floor's is wider than a home's) with a cell each side
  bodyGap(g) { return Math.max(g, 2 * (this.room.body || BODY) + 2 * CELL); }
  doorDist(w, t) {
    const d = this.openings.find(o => o.kind === 'door'); if (!d) return 0;
    const a = wallToRoom(this.room, w, t, 0), b = wallToRoom(this.room, d.wall, (d.t0 + d.t1) / 2, 0);
    return dm.hypot(a.x - b.x, a.z - b.z);
  }
  under(w, t) { return this.openings.some(o => o.kind === 'window' && o.wall === w && t > o.t0 && t < o.t1); }
}

// openings for a room: one door, 0..n windows, all seeded. kind: 'room' | 'bath' (small high window)
export function makeOpenings(r, room, { door = null, windows = [1, 2], bath = false, tall = false } = {}) {
  const ops = [];
  const dw = r.pick([0.8, 0.85, 0.9]);
  const dwall = door?.wall || r.pick(WALLS), dL = wallLen(room, dwall);
  const dt = door?.t ?? (r.chance(0.6) ? r.pick([0.15 + dw / 2, dL - 0.15 - dw / 2]) : r.range(0.15 + dw / 2, dL - 0.15 - dw / 2));
  ops.push({ kind: 'door', wall: dwall, t0: dt - dw / 2, t1: dt + dw / 2, y0: 0, y1: 2.1 });
  const nwin = r.int(windows[0], windows[1]);
  const others = r.shuffle(WALLS.filter(w => w !== dwall));
  for (let i = 0; i < nwin && i < others.length; i++) {
    const w = others[i], L = wallLen(room, w);
    const ww = bath ? r.range(0.5, 0.8) : Math.min(L - 0.8, r.pick([0.9, 1.2, 1.5, 1.8]));
    if (ww < 0.5) continue;
    const t = r.range(0.4 + ww / 2, L - 0.4 - ww / 2);
    // tall: a public room (3.2 m and up) has the tall windows of its age, sill about 1 m, head about half a metre under
    // the ceiling; a home's stop at 2.4. The same draws either way, so the home rooms keep their seeds.
    const y0 = bath ? (tall ? Math.max(1.55, room.H - 1.3) : 1.55) : tall ? r.pick([0.9, 1.0, 1.0, 1.05]) : r.pick([0.9, 0.9, 1.0, 0.6]);
    const y1 = bath ? (tall ? room.H - 0.45 : 2.1) : tall ? Math.min(room.H - 0.45, y0 + r.pick([1.7, 1.9, 2.1])) : Math.min(2.4, y0 + r.pick([1.2, 1.4, 1.5]));
    ops.push({ kind: 'window', wall: w, t0: t - ww / 2, t1: t + ww / 2, y0, y1 });
  }
  return ops;
}
