import { dm } from '../../pow.js';
// Shared space (plan 28, owner 2026-12-08: "these things should have happened automatically"). One rule for every
// moving body, car, bike or walker: each tick a body claims the space it will sweep over the next few seconds, in turn,
// and stops short of space someone before it already claimed. No per-case yield rules: junctions, merges, turns,
// zebras, doorways all fall out of it.
//   agent  { id, x, z, v, want, acc, hl, hw, at(d) -> { x, z, h, box }, group?, push?, wait?, yields? }
//          at(d): its pose d metres on along its own route; box: that pose is in a shared area (a junction, a zebra)
//          group: bodies in one group skip each other (one lane: car following does that); push 0..1 its temper
//   tick(agents, dt) -> Map id -> room: metres it may go before it must stand (Infinity: clear)
// Order: in a box first (never strand one there), then the longer it waited, the pushier, the one already rolling.
// A body never plans to stop inside a box it is not already in: it waits at the edge till the way across is clear.
// A slow or held body also holds the space it stands in for the whole horizon: it may stop any moment.
// ln (plan 33 step 14c): a pose on its own lane. One group skips another only where both are on their lane (the lane's
// own following keeps them apart there, side by side too); a way off the lane (a turn) claims against its own lane's
// bodies as well. An agent with no ln poses at all (lnAll) skips its group everywhere, as before (lnUse).
// reserve (opt-in, plan 30 step 0): a way across a box is held for its whole crossing, not only for its moment. A body
// not yet in the box never goes in across a way another claimed through it, whenever that one will pass: speeds through
// a turn are never planned exactly, and two crossing ways both in one box stand in each other's way for ever.

export function obb(ax, az, ah, al, aw, bx, bz, bh, bl, bw) {   // boxes overlap? centre, heading, half length, half width
  return obbSC(ax, az, dm.sin(ah), dm.cos(ah), al, aw, bx, bz, dm.sin(bh), dm.cos(bh), bl, bw);
}
// the same test with each heading's sine and cosine already worked out (a plan's poses carry theirs: tick asks this of
// every pose against every claim near it, and the turns were most of its time)
function obbSC(ax, az, as, ac, al, aw, bx, bz, bs, bc, bl, bw) {
  const dx = bx - ax, dz = bz - az;
  for (let k = 0; k < 4; k++) {
    const ux = k === 0 ? as : k === 1 ? ac : k === 2 ? bs : bc, uz = k === 0 ? ac : k === 1 ? -as : k === 2 ? bc : -bs;
    const ra = al * Math.abs(ux * as + uz * ac) + aw * Math.abs(ux * ac - uz * as);
    const rb = bl * Math.abs(ux * bs + uz * bc) + bw * Math.abs(ux * bc - uz * bs);
    if (Math.abs(dx * ux + dz * uz) > ra + rb) return false;
  }
  return true;
}
// how deep two boxes sit in each other (0: apart), for tests
export function depth(a, b) {
  const dx = b.x - a.x, dz = b.z - a.z, A = [dm.sin(a.h), dm.cos(a.h)], B = [dm.sin(b.h), dm.cos(b.h)];
  let least = Infinity;
  for (const [ux, uz] of [A, [A[1], -A[0]], B, [B[1], -B[0]]]) {
    const ra = a.hl * Math.abs(ux * A[0] + uz * A[1]) + a.hw * Math.abs(ux * A[1] - uz * A[0]);
    const rb = b.hl * Math.abs(ux * B[0] + uz * B[1]) + b.hw * Math.abs(ux * B[1] - uz * B[0]);
    least = Math.min(least, ra + rb - Math.abs(dx * ux + dz * uz)); if (least <= 0) return 0;
  }
  return least;
}

// gap: [lit] HCM 2010 Exhibit 19-10 critical headway for a major-street turn across oncoming traffic, 4.1 s (passenger
// car): a reserved way held by one not yet in the box holds an entering body only if that one gets there within the
// gap or before it is through; one already in the box holds its way across, whenever it will pass
export const MARGIN = 0.25;                                            // m kept clear round each body's box
export function makeSpace({ horizon = 3, step = 0.25, tau = 0.8, margin = MARGIN, reserve = false, gap = 4.1 } = {}) {
  const stats = { ticks: 0, held: 0 }, waited = new Map(), by = new Map();          // seconds each body has been held by others: turns come round
  function plan(a) {
    const out = [], vmax = Math.max(a.want, a.v), acc = a.acc ?? 1.5;
    let d = 0, v = Math.max(a.v, 0.5), t = 0;
    for (let k = 0; k < 200; k++, t += step) {
      const p = a.at(d); out.push({ t, d, x: p.x, z: p.z, h: p.h, hs: dm.sin(p.h), hc: dm.cos(p.h), box: !!p.box, ln: !!p.ln });
      if (t >= horizon && !p.box) break;                                // past the horizon, but never end a plan mid-box
      v = Math.min(vmax, v + acc * step); d += Math.max(v, 1) * step;
    }
    return out;
  }
  function tick(agents, dt = 0) {
    stats.ticks++;
    const room = new Map(), P = new Map(), held = [], claims = []; by.clear();
    const lnUse = new Set();                                             // agents that mark their lane poses (ln)
    for (const a of agents) { const s = plan(a); P.set(a.id, s); if (s.some(p => p.ln)) lnUse.add(a.id); }
    const inBox = a => P.get(a.id)[0].box;
    const score = a => (inBox(a) ? 100 : 0) + (waited.get(a.id) || 0) + (a.wait || 0) + 2 * (a.push || 0) + (a.v > 1 ? 2 : 0);
    // yields: one whose next move turns across others' way gives way to them before the box ([lit] Vienna Convention on
    // Road Traffic 1968 art. 18: a driver turning across oncoming traffic gives way to it); planned after them, it goes on
    // a gap (above) or as a sneaker (townlife)
    const yields = a => !inBox(a) && !!a.yields;
    const order = [...agents].sort((a, b) => yields(a) - yields(b) || score(b) - score(a) || (a.id < b.id ? -1 : 1));
    // claims in a grid of G-metre cells (plan 29 step 3.2): a pose looks only at the cells its box can reach. The same
    // first hit as a scan of every claim (the lowest index), so who waits on whom is unchanged
    const NONE = [], G = 8, grid = new Map(), cell = (i, j) => i * 73856093 ^ j * 19349663;
    // the bodies not planned yet, where they stand, in a grid of their own: the first of them in the agents' order that
    // a pose meets (the same one a scan of them all in that order finds)
    const now = new Map(), nowGrid = new Map();
    agents.forEach((a, n) => { const s = P.get(a.id)[0], c = { id: a.id, group: a.group, x: s.x, z: s.z, h: s.h, hs: s.hs, hc: s.hc, hl: a.hl, hw: a.hw, ln: s.ln, n }, r = c.hl + c.hw;
      now.set(a.id, c);
      for (let i = Math.floor((c.x - r) / G); i <= Math.floor((c.x + r) / G); i++) for (let j = Math.floor((c.z - r) / G); j <= Math.floor((c.z + r) / G); j++) {
        const k = cell(i, j), b = nowGrid.get(k); if (b) b.push(c); else nowGrid.set(k, [c]); } });
    const claim = c => {
      c.i = claims.length; claims.push(c); const r = c.hl + c.hw;
      for (let i = Math.floor((c.x - r) / G); i <= Math.floor((c.x + r) / G); i++) for (let j = Math.floor((c.z - r) / G); j <= Math.floor((c.z + r) / G); j++) {
        const k = cell(i, j), b = grid.get(k); if (b) b.push(c); else grid.set(k, [c]);
      }
    };
    // skip(c, s): a claim it already stands in holds it only where going on takes it deeper in (it is no worse off moving
    // out of one than standing in it; else a body that stopped into another's stand holds that one, and both stand)
    const hits = (a, s, out, skip = null) => {
      const m = a.margin ?? margin, L = a.hl + m, W = a.hw + m, r = L + W; let best = null;   // 34 W11: a body may keep its own clearance (its temper)
      for (let i = Math.floor((s.x - r) / G); i <= Math.floor((s.x + r) / G); i++) for (let j = Math.floor((s.z - r) / G); j <= Math.floor((s.z + r) / G); j++) for (const c of grid.get(cell(i, j)) || NONE) {
        if (best && c.i >= best.i) continue;
        if (c.id === a.id || (a.group != null && c.group === a.group && (!lnUse.has(a.id) || (s.ln && c.ln)))) continue;
        if (c.t != null && Math.abs(c.t - s.t) > tau && !(reserve && out && s.box && c.box && (c.inb || c.t < Math.max(gap, s.t + tau)))) continue;
        if (Math.abs(c.x - s.x) > L + c.hl + c.hw + W || Math.abs(c.z - s.z) > L + c.hl + c.hw + W) continue;
        if (obbSC(s.x, s.z, s.hs, s.hc, L, W, c.x, c.z, c.hs, c.hc, c.hl, c.hw) && !skip?.(c, s, L, W)) best = c;
      }
      if (best) return best;
      for (let i = Math.floor((s.x - r) / G); i <= Math.floor((s.x + r) / G); i++) for (let j = Math.floor((s.z - r) / G); j <= Math.floor((s.z + r) / G); j++) for (const c of nowGrid.get(cell(i, j)) || NONE) {
        if (c.gone || (best && c.n >= best.n)) continue;                   // bodies not planned yet: where they stand
        if (c.id === a.id || (a.group != null && c.group === a.group && (!lnUse.has(a.id) || (s.ln && c.ln)))) continue;
        if (Math.abs(c.x - s.x) > L + c.hl + c.hw + W || Math.abs(c.z - s.z) > L + c.hl + c.hw + W) continue;
        if (obbSC(s.x, s.z, s.hs, s.hc, L, W, c.x, c.z, c.hs, c.hc, c.hl, c.hw) && !skip?.(c, s, L, W)) best = c;
      }
      return best;
    };
    for (const a of order) {
      now.get(a.id).gone = true; now.delete(a.id);
      const S = P.get(a.id), out = !S[0].box; let k = 0, hit = null;
      const dp = (s, c, L, W) => depth({ x: s.x, z: s.z, h: s.h, hl: L, hw: W }, c), d0 = new Map();
      const skip = (c, s, L, W) => { if (!d0.has(c)) d0.set(c, dp(S[0], c, L, W)); const z = d0.get(c); return z > 0 && dp(s, c, L, W) <= z + 1e-3; };
      while (k < S.length && !(hit = hits(a, S[k], out, skip))) k++;
      let r = Infinity;
      if (k < S.length) {
        by.set(a.id, hit.id);                                           // who it waits on (probes: tests/lab/probe.mjs)
        let j = k - 1;
        if (!S[0].box) while (j >= 0 && S[j].box) j--;                  // never plan to stand in a box he is not in yet
        r = j < 0 ? 0 : S[j].d; stats.held++;
        const stop = S[Math.max(0, j)];
        for (let i = 0; i <= j; i++) claim({ ...S[i], id: a.id, group: a.group, hl: a.hl, hw: a.hw, inb: !out });
        claim({ ...stop, t: null, id: a.id, group: a.group, hl: a.hl, hw: a.hw });   // stands there from then on
      } else for (const s of S) claim({ ...s, id: a.id, group: a.group, hl: a.hl, hw: a.hw, inb: !out });
      if (a.v < 1 || r < Infinity) claim({ ...S[0], t: null, id: a.id, group: a.group, hl: a.hl, hw: a.hw });     // slow or held: it may stop where it is
      room.set(a.id, r);
      waited.set(a.id, r < 3 ? (waited.get(a.id) || 0) + dt : r < Infinity ? (waited.get(a.id) || 0) : 0);   // turns build only at the line: first come, first served
    }
    for (const k of waited.keys()) if (!room.has(k)) waited.delete(k);
    return room;
  }
  return { tick, plan, stats, by };
}
