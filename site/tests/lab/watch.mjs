// Watching real town traffic (plan 30 step 0): one pass of the traffic round a spot, measured the way traffic
// engineering measures it. Used by the traffic case (cases/traffic.mjs) and the probe (probe.mjs).
//   overlap    worst true overlap of two vehicles (m)
//   stuck      longest any vehicle stood (s)
//   loops      wait-loops: a stopped vehicle whose "waits on" chain (townlife's c.why) comes back on itself (a deadlock)
//   heads      what stands at the head of each stopped queue (a red light, the car in front rolling, shared space...)
//   discharge  vehicles over each stop line per second of green while a queue stood there, in PCU (two-wheeler 0.4,
//              [lit] Indo-HCM 2017 signalised intersections), against saturation flow ~1800 PCU/h/lane ([lit] HCM 2010
//              base 1900 pc/h/ln; Indo-HCM ~630 PCU/h per metre of approach width)
//   speed      mean speed of the vehicles within 80 m, per window of `every` seconds
import { traffic, overlap } from './world.mjs';

export const SAT = 1800;
const CHAIN = new Set(['queue', 'ring', 'space', 'touch', 'gave-way', 'joining', 'leaving', 'exit', 'box-full', 'beside']);

// follow one stopped vehicle's chain to the head of its queue: the head's cause, or 'LOOP' with the chain
export function headOf(c, byId) {
  const seen = new Set(), chain = [];
  for (;;) {
    if (seen.has(c.id)) return { why: 'LOOP', chain: chain.join(' > ') + ' > ' + c.id };
    seen.add(c.id); chain.push(`${c.id}:${c.why?.k || 'none'}`);
    const k = c.why?.k, n = CHAIN.has(k) && c.why.by ? byId.get(c.why.by)?.c : null;
    if (!n) return { why: k || 'none' };
    if (n.v > 0.3) return { why: k + '>moving' };                          // behind one that is rolling: the queue is draining
    c = n;
  }
}

export function watch(at, { secs = 180, every = 15, dt = 1 / 30, onWindow = null, load = null, draw = 0 } = {}) {
  const { life, hero, step } = traffic(at, { load, draw });
  const pcu = b => b.c.two ? 0.4 : 1, lastX = new Map(), stoodAt = new Map(), still = new Map(), line = new Map();
  const out = { worst: 0, pairs: 0, longest: 0, loops: [], heads: {}, speed: [], lines: line, life };
  for (let t = 0; t < secs; t += every) {
    let sumV = 0, nV = 0; const heads = {}, loops = [];
    for (let f = 0; f < Math.round(every / dt); f++) {
      step(1, dt);
      const now = life.stats.time, B = life.bodies(hero.x, hero.z, 1e4), queued = new Set();
      const near = B.filter(b => Math.abs(b.x - hero.x) < 80 && Math.abs(b.z - hero.z) < 80 && Math.hypot(b.x - hero.x, b.z - hero.z) < 80);
      if (f % 15 === 0) {                                                  // twice a second: overlap and stuck, as before
        for (let i = 0; i < near.length; i++) for (let j = i + 1; j < near.length; j++) { if (Math.abs(near[i].x - near[j].x) > 9 || Math.abs(near[i].z - near[j].z) > 9) continue; out.pairs++; out.worst = Math.max(out.worst, overlap(near[i], near[j])); }
        for (const b of near) { const s = b.v < 0.2 ? (still.get(b.c) || 0) + 0.5 : 0; still.set(b.c, s); out.longest = Math.max(out.longest, s); }
      }
      for (const b of near) { sumV += b.v; nV++; }
      for (const b of B) {
        const c = b.c; if (b.v <= 0.3) stoodAt.set(c.id, now);
        if (!b.T) { lastX.delete(c.id); continue; }
        const lane = b.T.k + '|' + c.lane, px = lastX.get(c.id); lastX.set(c.id, { x: c.x, lane });
        for (const q of b.T.stops || []) {
          if (q.dir !== c.dir) continue;
          const key = lane + '|' + q.s.toFixed(0), L = line.get(key) || { pcu: 0, veh: 0, green: 0, q, tp: 0, tg: 0 }; line.set(key, L);
          const up = (q.s - c.x) * c.dir; if (b.v <= 0.3 && up > 0 && up < 30) { queued.add(key); if (!(L.hd < up)) { L.hd = up; L.ht = !!(c.next && !c.next.straight); } }
          const fr = c.len / 2;                                                // its front bumper over the line (a turner leaves the lane just past it)
          if (px && px.lane === lane && (px.x - q.s) * c.dir + fr < 0 && (c.x - q.s) * c.dir + fr >= 0 && now - (stoodAt.get(c.id) ?? -99) < 8) { L.pcu += pcu(b); L.veh++; if (!(c.next && !c.next.straight) && !c.turning) L.tp += pcu(b); }   // over the line, out of a queue
        }
      }
      for (const [key, L] of line) { if ((queued.has(key) || L.wasQ) && !life.red(L.q)) { L.green += dt; if (!L.ht) L.tg += dt; } L.wasQ = queued.has(key); L.hd = undefined; }
    }
    out.speed.push(nV ? sumV / nV : 0);
    const B = life.bodies(hero.x, hero.z, 1e4), byId = new Map(B.map(b => [b.c.id, b]));
    for (const b of B) { if (b.v > 0.3) continue; const h = headOf(b.c, byId); if (h.why === 'LOOP') { loops.push(h.chain); continue; } heads[h.why] = (heads[h.why] || 0) + 1; }
    for (const [w, n] of Object.entries(heads)) out.heads[w] = (out.heads[w] || 0) + n;
    out.loops.push(...loops);
    onWindow?.({ t: t + every, B, heads, loops, life, hero, speed: out.speed.at(-1) });
  }
  let P = 0, G = 0; for (const L of line.values()) if (L.green > 5) { P += L.pcu; G += L.green; }
  out.discharge = G > 20 ? P / G * 3600 : null; out.green = G;
  let TP = 0, TG = 0; for (const L of line.values()) if (L.green > 5) { TP += L.tp; TG += L.tg; }
  out.through = TG > 20 ? TP / TG * 3600 : null; out.turnShare = G ? 1 - TG / G : 0;   // diagnostic: green with a through car at the head, and the share lost to turn-headed queues
  return out;
}
