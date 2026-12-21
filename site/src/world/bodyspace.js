// Collision (research/open-world/systems/collision.md): one body space for every mover in the world. Each frame every
// system writes its bodies in (street walkers and riders from townlife, the cars, the dogs, him); one pass then holds
// them apart: two that overlap are parted along the line between them, each by the other's share of their two masses
// (a dog gives way to a man, a man to a car, nobody to a parked lorry), and anything still inside a wall or a solid is
// pushed out sideways. A pair that has just met is a contact: its closing speed picks the band (contact.js), and the
// systems that own the two bodies play the reaction (a glance and a half-step, a stumble, a fall).
// Pure: no scene. A body is { sys, id, kind, x, z, r | (hl, hw, ry), m, vx, vz, fixed, y, ref }.
import { massOf, repairBill } from '../open/contact.js';
import { spend } from '../open/agents/purse.js';
import { ANSUR } from '../body.js';
import { TIE } from '../social/graph.js';
import { pairBond } from '../social/bonds.js';

// collision <- shared: people who share a household (or are kin) stand and walk nearer each other than strangers do (proxemics: the
// personal zone shrinks with the tie). kin(a, b) names the tie ('household', 'spouse', 'parent'...), its TIE strength (shared mind, graph.js)
// takes this share off the gap they keep [S: a shape, the share]
export const PROX = { share: 0.35 };
// the tie two street people keep: a bond (wed, courting) or one home; the nearest kind wins
export const tieBetween = (T, p, q) => pairBond(T, p, q) || (p && q && p.hh != null && p.hh === q.hh ? 'household' : null);
const closeness = (kin, a, b) => { const t = kin ? kin(a, b) : null; return t ? PROX.share * (TIE[t] ?? 0) : 0; };

// collision <- body: a person's circle is half their shoulder breadth (bideltoid, ANSUR II, in the body model),
// so a broad man and a slight woman do not take the same room on a street (a body-measure reference; the 0.25 m it replaces was the mean)
// 35 collision -> money: a street person struck by a vehicle hard (hit or crash) has their own household pay to put right what
// the knock broke (glasses, a bag, a coat: contact.js repairBill), from its purse, what it cannot pay it owes (purse.js spend)
export function knockBill(T, band, victim, u = 0.5) {
  const p = victim && T.people[victim.pid ?? victim.n?.pid]; if (!p || p.hh == null) return 0;
  const bill = repairBill(T, band, u); return bill > 0 ? spend(T, T.hh?.get(p.hh), bill) : 0;
}
export const shoulderR = fem => ANSUR.bideltoid[fem ? 2 : 0] / 200;

// m: a body's own mass for the share; fixed bodies (a car that is not being shoved, him on his own two feet in his own
// collision code) take none of the push [S: PART]
export const PART = { cell: 2, rounds: 2, slop: 0.01 };

const key = (i, j) => i * 73856093 ^ j * 19349663;

// how far a circle (x, z, r) sinks into a box body (centre, half length hl along its facing ry, half width hw); the
// push out along the box's nearer face, or null
function intoBox(x, z, r, b) {
  const s = Math.sin(b.ry), c = Math.cos(b.ry), dx = x - b.x, dz = z - b.z;
  const u = dx * s + dz * c, v = dx * c - dz * s;                 // u along its length, v across
  const cu = Math.max(-b.hl, Math.min(b.hl, u)), cv = Math.max(-b.hw, Math.min(b.hw, v));
  let nu = u - cu, nv = v - cv, d = Math.hypot(nu, nv), depth;
  if (d > 1e-6) { if (d >= r) return null; depth = r - d; nu /= d; nv /= d; }
  else {                                                          // centre inside the box: out through the nearer face
    const fu = b.hl - Math.abs(u), fv = b.hw - Math.abs(v);
    if (fu < fv) { nu = Math.sign(u) || 1; nv = 0; depth = fu + r; } else { nu = 0; nv = Math.sign(v) || 1; depth = fv + r; }
  }
  return { nx: nu * s + nv * c, nz: nu * c - nv * s, depth };       // back to the world frame
}

// bodies: the frame's list. solidOut(b, out) -> true and out.{x,z} the push out of walls, if b is inside one.
// seen: the pairs in touch last frame (a Set the caller keeps), so a contact is reported once, when it starts.
// Returns { moves: Map(body -> {dx, dz}), contacts: [{ a, b, close, nx, nz }], parted, walled }.
export function part(bodies, { solidOut = null, seen = null, kin = null } = {}) {
  const grid = new Map(), moves = new Map(), contacts = [], now = new Set(); let parted = 0, walled = 0;
  const reach = b => b.hl ? Math.hypot(b.hl, b.hw) : b.r;
  for (const b of bodies) { b.m ??= massOf(b.kind); b._dx = 0; b._dz = 0;
    const R = reach(b), i0 = Math.floor((b.x - R) / PART.cell), i1 = Math.floor((b.x + R) / PART.cell), j0 = Math.floor((b.z - R) / PART.cell), j1 = Math.floor((b.z + R) / PART.cell);
    for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) { const k = key(i, j); let L = grid.get(k); if (!L) grid.set(k, L = []); L.push(b); } }
  const share = (a, b) => a.fixed && b.fixed ? [0, 0] : a.fixed ? [0, 1] : b.fixed ? [1, 0] : [b.m / (a.m + b.m), a.m / (a.m + b.m)];
  for (let round = 0; round < PART.rounds; round++) {
    const done = new Set();
    for (const L of grid.values()) for (let p = 0; p < L.length; p++) for (let q = p + 1; q < L.length; q++) {
      const a = L[p], b = L[q]; if (a === b || (a.ride != null && a.ride === b.id) || (b.ride != null && b.ride === a.id)) continue;
      if (a.hl && b.hl) continue;                                 // vehicle with vehicle: the lanes' own rule (townlife occupied)
      const pk = a.uid < b.uid ? a.uid + ':' + b.uid : b.uid + ':' + a.uid; if (done.has(pk)) continue; done.add(pk);
      let nx, nz, depth;
      if (a.hl || b.hl) { const [bx, c, sg] = a.hl ? [a, b, -1] : [b, a, 1]; const h = intoBox(c.x, c.z, c.r, bx); if (!h) continue; nx = h.nx * sg; nz = h.nz * sg; depth = h.depth; }
      else { const dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz), need = (a.r + b.r) * (1 - closeness(kin, a, b)); if (d >= need) continue;
        if (d > 1e-6) { nx = dx / d; nz = dz / d; } else { nx = 1; nz = 0; } depth = need - d; }
      // n points from a to b
      if (round === 0) { now.add(pk); if (!seen?.has(pk)) contacts.push({ a, b, close: Math.max(0, (a.vx || 0) * nx + (a.vz || 0) * nz - (b.vx || 0) * nx - (b.vz || 0) * nz), nx, nz }); }
      if (depth <= PART.slop) continue;
      const [sa, sb] = share(a, b), d2 = depth - PART.slop;
      a.x -= nx * d2 * sa; a.z -= nz * d2 * sa; a._dx -= nx * d2 * sa; a._dz -= nz * d2 * sa;
      b.x += nx * d2 * sb; b.z += nz * d2 * sb; b._dx += nx * d2 * sb; b._dz += nz * d2 * sb; parted++;
    }
  }
  if (solidOut) { const o = { x: 0, z: 0 }; for (const b of bodies) if (!b.hl && !b.fixed && solidOut(b, o)) { b.x += o.x; b.z += o.z; b._dx += o.x; b._dz += o.z; walled++; } }
  for (const b of bodies) if (b._dx || b._dz) moves.set(b, { dx: b._dx, dz: b._dz });
  if (seen) { seen.clear(); for (const k of now) seen.add(k); }
  return { moves, contacts, parted, walled };
}

// Anticipation (Karamouzas, Skinner & Guy 2014, "Universal power law governing pedestrian interactions": people steer
// by the time to collision, not the distance): each walker reads, for every body near it, when they would be closest
// at their speeds now and how near; one that would come within two bodies (and a margin) inside the look ahead is
// steered off, harder the sooner and the deeper. Only the sideways part (the pace along is the walker's own), at most
// a share of its own speed: a sidestep begun early, not a shove after. A vehicle is three circles along its length.
// same(a, b): pairs another system already steers (two on one street: pedestrians.js). Returns Map(body -> {dx, dz}).
// [S: SEE]
export const SEE = { ahead: 2, range: 5, margin: 0.12, k: 0.7 };
export function avoid(bodies, dt, same = () => false) {
  const moves = new Map();
  for (const a of bodies) {
    if (a.fixed || a.hl) continue;
    const sa = Math.hypot(a.vx || 0, a.vz || 0); if (sa < 0.2) continue;
    const hx = a.vx / sa, hz = a.vz / sa; let s = 0;
    for (const b of bodies) {
      if (b === a || (a.ride != null && a.ride === b.id) || (b.ride != null && b.ride === a.id) || same(a, b)) continue;
      if (Math.abs(b.x - a.x) > SEE.range + (b.hl || 0) || Math.abs(b.z - a.z) > SEE.range + (b.hl || 0)) continue;
      const pts = b.hl ? [-1, 0, 1].map(u => { const o = u * Math.max(0, b.hl - b.hw); return [b.x + Math.sin(b.ry) * o, b.z + Math.cos(b.ry) * o, b.hw]; }) : [[b.x, b.z, b.r]];
      for (const [bx, bz, br] of pts) {
        const px = bx - a.x, pz = bz - a.z, vx = (a.vx || 0) - (b.vx || 0), vz = (a.vz || 0) - (b.vz || 0), vv = vx * vx + vz * vz;
        if (vv < 1e-4) continue;
        const t = (px * vx + pz * vz) / vv; if (t <= 0 || t > SEE.ahead) continue;
        const ox = vx * t - px, oz = vz * t - pz, d = Math.hypot(ox, oz), need = a.r + br + SEE.margin;   // a less b when closest
        if (d >= need) continue;
        const side = d > 1e-3 ? (ox * -hz + oz * hx) / d : (a.id ?? 0) % 2 ? 1 : -1;   // dead ahead: their own side
        s += (side >= 0 ? 1 : -1) * (1 - d / need) * (1 - t / SEE.ahead);
      }
    }
    const step = Math.max(-1, Math.min(1, s)) * SEE.k * sa * dt;
    if (Math.abs(step) > 1e-4) moves.set(a, { dx: -hz * step, dz: hx * step });
  }
  return moves;
}

