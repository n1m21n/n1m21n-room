// The playtest bot's eyes inside the page. Serialised into the page with `(${installProbe})()`; it puts window.__pt:
//   __pt.hero()          where he is and what he is doing
//   __pt.check(ctx)      every invariant that can be read in one frame, as a list of issues
//   __pt.life(r)         traffic and walkers within r m: counts by kind, any inside a solid, riders off their bikes
//   __pt.indoors()       is he under a roof with walls round him (the same test for a lot inside and a hand-built hall)
//   __pt.building()      the kit building he is in or next to: facility, people inside, people the sim expects there
// An issue: { kind, sev (1 blocker .. 4 cosmetic), msg, at: [x, y, z], key (what groups repeats) }
export function installProbe() {
  const W = window.world, T = W.THREE, S3 = W.solids3d, tmp = { x: 0, z: 0 }, v = new T.Vector3();
  // in ?manual=1 the page's rAF loops (interiors building rooms as he nears a door) never run inside one long evaluate,
  // so each stepped frame also ticks the interiors the way the game's own loop does
  if (!W.__ptStep) { const st = W.step.bind(W); W.__ptStep = st;
    W.step = (n = 1, dt, draw) => { for (let i = 0; i < n; i++) { st(1, dt, draw); if (W.interiors && W.H?.pos) W.interiors.tick(W.H.pos, W.camera.position); } }; }
  const OUT = new Set(['square', 'street', 'main_street', 'lane', 'fields']);
  const r2 = a => a.map(n => +(+n).toFixed(2));
  const heroPos = () => W.ride ? W.ride.live.g.position : W.H.pos;

  // facility groups with rooms (the same scan occupancy does), and whether a point is inside one of their rooms
  let kits = [], kitsT = 0;
  const scanKits = () => { if (performance.now() - kitsT < 1500) return kits; kitsT = performance.now(); const out = [];
    const walk = o => { if (o.userData?.facility && o.userData.rooms) { out.push(o); return; } if (!o.isMesh) for (const c of o.children) walk(c); };
    walk(W.scene); return (kits = out); };
  const roomOf = (b, p) => { v.set(p.x, p.y, p.z); b.worldToLocal(v);
    return b.userData.rooms.find(r => !OUT.has(r.space) && v.x >= r.box[0] && v.x <= r.box[3] && v.z >= r.box[2] && v.z <= r.box[5] && v.y >= r.box[1] - 0.5 && v.y <= r.box[4] + 0.5) || null; };

  // which walk-in site's box (interiors.js where()) a point is in, shrunk 30 cm so a doorstep is not "in"
  const inv = new T.Matrix4();
  function siteAt(p) {
    for (const s of W.interiors?.sites || []) { s.anchor.updateWorldMatrix(true, false); v.set(p.x, p.y, p.z).applyMatrix4(inv.copy(s.anchor.matrixWorld).invert());
      const [x0, y0, z0, x1, y1, z1] = s.box; if (v.x > x0 + 0.3 && v.x < x1 - 0.3 && v.z > z0 + 0.3 && v.z < z1 - 0.3 && v.y >= y0 - 1 && v.y <= y1) return s.id; }
    return null;
  }
  // inside a building: a lot's inside (W.inside), a kit building's room, or a walk-in site's box
  function indoors(p = heroPos()) {
    if (W.inside) return { how: 'lot', site: W.inside.id || W.inside.key || null };
    for (const b of scanKits()) { const r = roomOf(b, p); if (r) return { how: 'kit', facility: b.userData.facility, space: r.space }; }
    const s = siteAt(p); if (s && S3.down(p.x, p.z, p.y + 14, p.y + 1.9, 1)) return { how: 'site', site: s };   // (its box takes in the forecourt: only under a roof)
    return null;
  }

  function hero() {
    const H = W.H, p = heroPos();
    return { x: p.x, y: p.y, z: p.z, ride: W.ride ? W.ride.live.ride || 'ride' : null, v: W.ride ? +W.ride.v.toFixed(2) : +(H.speed || 0).toFixed(2), onGround: !!H.onGround, inside: !!W.inside, sit: !!H.sit, fall: !!W.fall, swim: !!H.swim, crawl: !!H.crawl, paused: !!W.paused };
  }

  // the kit building he is in (or the one occupancy has open near him), its live people and the people the sim expects there now
  function building() {
    const O = W.occupancy; if (!O || !O.building) return null;
    const grp = O.walkers?.group?.parent || null, live = O.live;
    const p = heroPos(), inRoom = grp ? !!roomOf(grp, p) : false;
    const agents = live ? live.agents.filter(a => a.state !== 'out' && !a.ghost) : [];
    let expect = null;
    try { const hour = W.__hour ?? 11, day = W.day || 0, t = (((day % 365) + 365) % 365) * 1440 + hour * 60;
      if (grp) { grp.getWorldPosition(v); const px = v.x, pz = v.z - (W.town?.dz || 0); let f = null, bd = Infinity;
        for (const q of O.occ.facs) if (q.type === O.building) { const d = Math.hypot(q.x - px, q.z - pz); if (d < bd) { bd = d; f = q; } }
        if (f) { const c = O.occ.counts(f, t, f.type === 'town hall' ? 570 : 0); expect = { staff: c.staff, visitors: c.visitors, seated: c.seated }; } } } catch (e) { expect = { err: String(e.message || e).slice(0, 80) }; }
    // every standing body's feet against the surface the solids give at that spot
    const feet = [];
    if (grp) { grp.updateMatrixWorld(true); for (const a of agents) { const w = new T.Vector3(a.x, a.y, a.z); grp.localToWorld(w);
      const hit = S3.down(w.x, w.z, w.y + 1.2, w.y - 3, 1), surf = hit ? hit.y : W.groundAt(w.x, w.z);
      feet.push({ state: a.state, role: a.role || a.kind || '', x: w.x, y: w.y, z: w.z, d: +(w.y - surf).toFixed(2), free: W.bodyFreeAt(w.x, w.z, w.y) }); } }
    return { facility: O.building, inRoom, people: agents.length, seated: live?.house?.filled || 0, seats: live?.house?.length ?? null, expect, clipped: O.clipped?.(), overlaps: O.overlaps?.(), feet };
  }

  // traffic and walkers near him
  const rectHit = (x, z, r) => W.solidsNear(x, z).find(q => { if (!q.o) return x > q[0] - r && x < q[2] + r && z > q[1] - r && z < q[3] + r;
    const [cx, cz, sx, sz, hw, hl] = q.o, dx = x - cx, dz = z - cz; return Math.abs(dx * sx + dz * sz) < hl + r && Math.abs(dx * sz - dz * sx) < hw + r; });
  const solidAt = (x, z, y0, y1, r) => S3.pushFlat(x, z, y0, y1, r, tmp) || !!rectHit(x, z, r);
  const bone = (g, n) => { let b = null; g.traverse(o => { if (!b && o.isBone && o.name === n) b = o; }); return b; };
  function life(R = 60) {
    const L = W.townLife, p = heroPos(), out = { cars: 0, kinds: {}, walkers: 0, issues: [] };
    if (!L) return out;
    for (const m of L.cars()) {
      const q = m.position; if (Math.hypot(q.x - p.x, q.z - p.z) > R) continue;
      const M = m.userData.pts || {}, kind = M.ride || m.userData.kind || m.userData.model || (m.userData.rider ? 'two-wheeler' : 'car');
      out.cars++; out.kinds[kind] = (out.kinds[kind] || 0) + 1;
      if (!Number.isFinite(q.x + q.y + q.z)) out.issues.push({ kind: 'npc-vehicle-nan', sev: 1, msg: `a ${kind} has a NaN position`, at: [0, 0, 0], key: 'nan' });
      if (!m.userData.__half) { const r0 = m.rotation.y; m.rotation.y = 0; m.updateMatrixWorld(true); const sz = new T.Box3().setFromObject(m).getSize(new T.Vector3()); m.rotation.y = r0; m.updateMatrixWorld(true); m.userData.__half = sz.z / 2; m.userData.__wid = sz.x / 2; }
      const fx = Math.sin(m.rotation.y), fz = Math.cos(m.rotation.y), hl = m.userData.__half, hw = m.userData.__wid, g = W.groundAt(q.x, q.z);
      for (const o of hl > 1.2 ? [-(hl - hw), 0, hl - hw] : [0]) if (S3.pushFlat(q.x + fx * o, q.z + fz * o, g + 0.35, g + 1.2, Math.max(0.2, hw * 0.8), tmp)) {
        out.issues.push({ kind: 'npc-vehicle-in-solid', sev: 2, msg: `a moving ${kind} is inside a wall or prop`, at: r2([q.x, g, q.z]), key: `${Math.round(q.x / 10)},${Math.round(q.z / 10)}` }); break; }
      if (q.y < g - 0.3) out.issues.push({ kind: 'npc-vehicle-below-ground', sev: 2, msg: `a ${kind} is ${(g - q.y).toFixed(2)} m under the road`, at: r2([q.x, q.y, q.z]), key: kind });
      // riders: wrists on the grips and feet on the pegs (the riders gate's bars, loosened to 8 cm so only clear misses count)
      const rd = m.userData.rider, bars = M.bars ? [...M.bars].sort((a, b) => b[0] - a[0]) : M.wheel;
      // (a rider getting off or walking to their door is still the bike's child, but off the seat: not riding)
      if (rd && rd.parent === m && Math.hypot(rd.position.x - (M.seat?.[0] || 0), rd.position.z - (M.seat?.[2] || 0)) < 0.2 && bars) { m.updateWorldMatrix(true, true); let worst = 0;
        for (const [i, sd] of ['L', 'R'].entries()) { const b = bone(rd, 'hand' + sd); if (!b) continue; b.getWorldPosition(v); const w = m.localToWorld(new T.Vector3(...bars[i])); worst = Math.max(worst, v.distanceTo(w)); }
        if (worst > 0.08) out.issues.push({ kind: 'rider-hands-off', sev: 3, msg: `a ${kind} rider's hands are ${(worst * 100).toFixed(0)} cm off the grips`, at: r2([q.x, q.y, q.z]), key: kind }); }
    }
    for (const n of L.walkers()) {
      const q = n.g, s = q.position; if (!q.visible || Math.hypot(s.x - p.x, s.z - p.z) > R) continue;
      out.walkers++;
      const g = W.groundAt(s.x, s.z);
      if (solidAt(s.x, s.z, g + 0.45, g + 1.5, 0.16)) out.issues.push({ kind: 'walker-in-solid', sev: 2, msg: `a walker (${n.state || '?'}) is inside a solid`, at: r2([s.x, g, s.z]), key: `${Math.round(s.x / 10)},${Math.round(s.z / 10)}` });
      if (s.y < g - 0.25) out.issues.push({ kind: 'walker-below-ground', sev: 2, msg: `a walker is ${(g - s.y).toFixed(2)} m under the ground`, at: r2([s.x, s.y, s.z]), key: `${Math.round(s.x / 10)},${Math.round(s.z / 10)}` });
    }
    return out;
  }

  // the one-frame invariants: him, his ride, sound, the building he is in
  // the way on foot from where he stands to (gx, gz): waypoints a body of 0.22 m fits along, or null when there is none
  function route(gx, gz, step = 0.2) {
    const p = heroPos(), x0 = Math.min(p.x, gx) - 16, z0 = Math.min(p.z, gz) - 16, nx = Math.ceil((Math.abs(gx - p.x) + 32) / step), nz = Math.ceil((Math.abs(gz - p.z) + 32) / step);
    const at = (i, j) => [x0 + i * step, z0 + j * step], from = new Int32Array(nx * nz).fill(-1), open = (i, j) => { const [x, z] = at(i, j); return !S3.pushFlat(x, z, p.y + 0.3, p.y + 1.4, 0.22, tmp); };
    const s = Math.round((p.x - x0) / step) * nz + Math.round((p.z - z0) / step), q = [s]; from[s] = s; let best = -1;
    for (let h = 0; h < q.length && best < 0; h++) { const c = q[h], i = c / nz | 0, j = c % nz;
      for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const u = i + a, v = j + b, k = u * nz + v; if (u < 0 || v < 0 || u >= nx || v >= nz || from[k] >= 0 || !open(u, v)) continue;
        from[k] = c; q.push(k); if (Math.hypot(x0 + u * step - gx, z0 + v * step - gz) < 0.6) { best = k; break; } } }
    if (best < 0) return null;
    const way = []; for (let k = best; k !== s; k = from[k]) way.push(at(k / nz | 0, k % nz));
    way.reverse(); return way.filter((_, i) => i % 3 === 2 || i === way.length - 1);
  }
  function check(ctx = {}) {
    const out = [], H = W.H, p = heroPos(), at = r2([p.x, p.y, p.z]);
    if (!Number.isFinite(p.x + p.y + p.z)) return [{ kind: 'hero-nan', sev: 1, msg: 'his position is NaN', at: [0, 0, 0], key: 'nan' }];
    const g = W.groundAt(p.x, p.z);
    const tr = (W.__tr ||= []); tr.push([+p.x.toFixed(2), +p.y.toFixed(2), +p.z.toFixed(2), +(+W.H.speed || 0).toFixed(2), W.H.stuckN || 0, +(+W.H.unstick || 0).toFixed(1), W.inside ? 1 : 0, W.H.onGround ? 1 : 0, W.H.lift ? 1 : 0].join(' ')); if (tr.length > 8) tr.shift();
    if (!W.ride && !H.sit && !W.fall && !H.swim && !W.inside && !H.lift) {   // (a stair taken by the key rises through its own treads: the lift ends at a floor, which the next check sees)
      // a thin level plate (a stair tread, a threshold) whose top is within a step of his feet is a step he is climbing, not a wall he is in
      const stepOnly = () => { const L = W.boxesAt(p.x, p.y + 0.05, p.z); return L.length && L.every(q => { const f = String(q).split(','); return f[6] === 'level' && +f[4] <= 0.1 && +f[1] + +f[4] - p.y <= 0.45; }); };
      if (!W.bodyFreeHere() && !W.bodyFreeAt(p.x, p.z, p.y + 0.05) && !stepOnly()) out.push({ kind: 'hero-in-solid', sev: 2, msg: 'trace[' + W.__tr.join(' | ') + '] try' + JSON.stringify(W.bodyTry?.()) + ' ' + 'he is standing inside a solid (unstick ' + (+H.unstick || 0).toFixed(1) + ', held ' + (H.stuckN || 0) + ', speed ' + (+H.speed || 0).toFixed(1) + ', y ' + p.y.toFixed(2) + '): ' + W.boxesAt(p.x, p.y + 0.05, p.z).join(' | '), at, key: `${Math.round(p.x / 4)},${Math.round(p.z / 4)}` });
      // under a floor: a walkable top 25 cm to 1.2 m over his feet, straight above them, and his feet inside that slab
      const up = S3.down(p.x, p.z, p.y + 1.2, p.y + 0.25, 1);
      // (a floor is wide: a window ledge or a shelf over his shins is found above him at one spot only)
      const wide = up && [[0.3, 0], [-0.3, 0], [0, 0.3], [0, -0.3]].filter(([ox, oz]) => { const h = S3.down(p.x + ox, p.z + oz, up.y + 0.05, up.y - 0.1, 1); return h; }).length === 4;
      if (up && wide && up.n[1] > 0.7 && S3.pushFlat(p.x, p.z, p.y + 0.05, p.y + 0.2, 0.05, tmp)) out.push({ kind: 'hero-below-floor', sev: 1, msg: `his feet are ${(up.y - p.y).toFixed(2)} m under a floor, inside its slab`, at, key: `${Math.round(p.x / 4)},${Math.round(p.z / 4)}` });
      let surf = g; for (const [ox, oz] of [[0, 0], [0.18, 0], [-0.18, 0], [0, 0.18], [0, -0.18]]) { const h = S3.down(p.x + ox, p.z + oz, p.y + 0.3, p.y - 4, 0); if (h && h.y > surf) surf = h.y; }
      if (H.onGround && !W.ride && p.y > surf + 0.35) out.push({ kind: 'hero-floating', sev: 2, msg: `he stands ${(p.y - surf).toFixed(2)} m above the floor`, at, key: `${Math.round(p.x / 4)},${Math.round(p.z / 4)}` });
    }
    if (p.y < g - 2 && !H.swim) out.push({ kind: 'hero-under-world', sev: 1, msg: `he is ${(g - p.y).toFixed(1)} m under the ground`, at, key: 'under' });
    { const c = W.camera.position, o = { x: 0, y: 0, z: 0 }; if (!W.ride?.firstPerson && S3.push(c, 0.06, o)) out.push({ kind: 'camera-in-solid', sev: 2, msg: `the camera is inside a solid (${Math.hypot(o.x, o.y, o.z).toFixed(2)} m deep): the screen shows the inside of a wall or a black frame`, at: [c.x, c.y, c.z].map(v => +v.toFixed(2)), key: W.ride ? 'riding' : 'on foot' }); }
    if (W.ride) {
      const L = W.ride.live, gp = L.g.position, up = new T.Vector3(0, 1, 0).applyQuaternion(L.g.quaternion);
      if (up.y < 0.35) out.push({ kind: 'ride-flipped', sev: 2, msg: `his ${L.ride} is on its side or roof (up ${up.y.toFixed(2)})`, at, key: L.ride });
      if (S3.pushFlat(gp.x, gp.z, gp.y + 0.35, gp.y + 1.1, Math.max(0.2, (L.radius || 0.5) * 0.6), tmp)) out.push({ kind: 'ride-in-solid', sev: 2, msg: `his ${L.ride} is inside a wall ` + JSON.stringify((() => { try { const bx = []; S3.each(gp.x - 0.8, gp.y + 0.3, gp.z - 0.8, gp.x + 0.8, gp.y + 1.1, gp.z + 0.8, (q, i) => { if (bx.length < 4) bx.push([q[i], q[i + 1], q[i + 2], q[i + 12], q[i + 13], q[i + 14], q[i + 15]].map(n => +n.toFixed(2))); }); const b = W.blockers(gp.x, gp.z, L.radius || 0.5); return { s3: bx, car: [+gp.x.toFixed(1), +gp.y.toFixed(2), +gp.z.toFixed(1)], solids: b.solids.slice(0, 4).map(o => Array.isArray(o) ? o.map(n => +n.toFixed?.(2) ?? n) : (o.kind || o.id || Object.keys(o).slice(0, 6))), veh: b.vehicles.length }; } catch (e) { return String(e); } })()), at, key: `${L.ride} ${Math.round(p.x / 6)},${Math.round(p.z / 6)}` });
    }
    // weather heard indoors: under a roof with walls, in rain, the street bus should be shut down (shelter near 1)
    const rain = ctx.rain ?? (W.wet?.rain || 0), ind = indoors(p);
    const OPEN_SIDED = new Set(['square', 'platform', 'bandstand', 'pavilion', 'shed', 'stall', 'washing_pens', 'pyre_shelter']);   // a roof with no walls: the rain is meant to be heard there
    if (rain > 0.2 && ind && W.audio.report().state === 'running') { let sh = W.audio.shelter ?? 0;
      if (sh < 0.5) { W.acoustic(); W.step(1, 1 / 30, false); sh = W.audio.shelter ?? 0; }   // the room is looked up 4 times a real second; the bot steps faster than that
      if (sh < 0.5 && !OPEN_SIDED.has(W.acoustic()?.space)) out.push({ kind: 'rain-heard-indoors', sev: 2, msg: `inside (${ind.facility || ind.site || ind.how}${ind.space ? ' ' + ind.space : ''}) the rain outside plays at ${Math.round((1 - 0.8 * sh) * 100)}% (shelter ${sh.toFixed(2)}; heard as ${W.acoustic()?.space ?? 'nothing'}${W.paused ? ', paused' : ''}${W.inside ? ', in a lot' : ''})`, at, key: `${ind.facility || ind.site || ind.how}:${ind.space || ''}` }); }
    // people in the building he is in: buried, floating, inside furniture
    const B = ctx.people === false ? null : building();
    // a pose that came out as not-a-number: that part of them is not drawn at all (a head gone from its shoulders)
    if (B) for (const e of W.occupancy.walkers?.pool.values() || []) { const b = e.p?.bones; if (!b) continue;
      const gone = Object.keys(b).filter(n => !Number.isFinite(b[n].quaternion.x));
      if (gone.length) { const q = e.g.getWorldPosition(v); out.push({ kind: 'person-part-gone', sev: 2, msg: `in the ${B.facility}, someone's ${gone.slice(0, 3).join(', ')} cannot be drawn`, at: r2([q.x, q.y, q.z]), key: B.facility }); break; } }
    if (B) for (const f of B.feet) {
      const k = `${B.facility}:${f.state}`;
      if (f.d < -0.25 && !f.free) out.push({ kind: 'npc-buried', sev: 2, msg: `in the ${B.facility}, someone (${f.state}${f.role ? ', ' + f.role : ''}) has feet ${(-f.d).toFixed(2)} m under the floor`, at: r2([f.x, f.y, f.z]), key: k });
      else if (f.d > 0.4 && /post|walk|wait/.test(f.state)) out.push({ kind: 'npc-floating', sev: 3, msg: `in the ${B.facility}, someone (${f.state}) stands ${f.d.toFixed(2)} m above the floor`, at: r2([f.x, f.y, f.z]), key: k });
      if (!f.free && /walk|wait|post/.test(f.state)) out.push({ kind: 'npc-in-solid', sev: 3, msg: `in the ${B.facility}, someone (${f.state}) stands inside furniture or a wall (${(W.boxesAt(f.x, f.y + 0.05, f.z, 0.24) || []).slice(0, 2).join(' | ') || 'edge'})`, at: r2([f.x, f.y, f.z]), key: k });
    }
    return out;
  }

  // hold keys for n frames, steering by a fixed yaw or towards a point, checking every `every` frames.
  // o: { keys, n, yaw, aim: [x, z], hitch (every other frame at 50 ms), every, tap: { frame: code }, near: [[x, z]], stopIn, stopOut, until(fn src) }
  // returns { issues (first of each kind+key), frames, moved, minNear, stuck, end, ms: [per check chunk] }
  function drive(o) {
    const K = W.keys, seen = new Map(), every = o.every || 5, ms = [];
    K.clear(); for (const k of o.keys || []) K.add(k);
    const p0 = heroPos().clone(); let prev = null, crossed = 0; let prev2 = null;
    const BRIEF = new Set(['hero-in-solid', 'camera-in-solid', 'ride-in-solid']);
    // o.face: a wall's face (its centre, outward normal d, run l, half depth ea, half run eo, top): crossed is how far past
    // it he got while between its ends and under its top; sliding by an end or jumping over is not through it
    const face = () => { const F = o.face, p = heroPos(), a = (p.x - F.cx) * F.dx + (p.z - F.cz) * F.dz, l = (p.x - F.cx) * F.lx + (p.z - F.cz) * F.lz;
      if (p.y < F.top - 0.3 && Math.abs(l) < F.eo - 0.1) { if (Math.abs(a) < F.ea - 0.05) crossed = Math.max(crossed, F.ea - a); else if (prev && prev.a > 0 && a < 0) crossed = Math.max(crossed, F.ea - a); }
      prev = { a }; };
    if (o.face) face();
    let minNear = Infinity, last = heroPos().clone(), still = 0, stuck = 0, f = 0, stop = null;
    for (; f < o.n; f++) {
      if (o.aim) { const p = heroPos(); W.cam.yaw = Math.atan2(-(o.aim[0] - p.x), -(o.aim[1] - p.z)); } else if (o.yaw != null) W.cam.yaw = o.yaw;
      if (o.tap?.[f]) W.key(o.tap[f]);
      const t0 = performance.now(); W.step(1, o.hitch && f % 2 ? 0.05 : 1 / 30, false); const dt = performance.now() - t0;
      if (o.face) face();
      if (f % every) { ms.push(dt); continue; }
      ms.push(dt);
      const p = heroPos();
      if (o.near) for (const [x, z] of o.near) minNear = Math.min(minNear, Math.hypot(p.x - x, p.z - z));
      // (a body or camera clipped for one frame of running is never seen: these count only if still so at the next check)
      const now = check(o.ctx || {}), had = prev2; prev2 = new Set(now.map(i => i.kind));
      for (const i of now) { if (BRIEF.has(i.kind) && !had?.has(i.kind)) continue; const k = i.kind + '|' + i.key; if (!seen.has(k)) seen.set(k, { ...i, frame: f }); }
      // stuck: keys held, and under 5 cm moved in 3 s while not in a cut scene
      const d = Math.hypot(p.x - last.x, p.z - last.z); last.copy(p);
      if ((o.keys || []).length && d < 0.05 * every / 90) still += every; else still = 0;
      if (still >= 90) stuck = Math.max(stuck, still);
      if (o.stopIn && indoors()) { stop = 'in'; break; }
      if (o.stopOut && !indoors() && !W.inside) { stop = 'out'; break; }
      if (o.stopAt && Math.hypot(p.x - o.stopAt[0], p.z - o.stopAt[1]) < (o.stopR || 1)) { stop = 'at'; break; }
    }
    K.clear();
    const e = heroPos();
    return { issues: [...seen.values()], frames: f, moved: +Math.hypot(e.x - p0.x, e.z - p0.z).toFixed(2), minNear: +minNear.toFixed(2), stuck, stop, crossed: +crossed.toFixed(2), end: hero(), ind: indoors(), ms };
  }

  window.__pt = { siteAt, route, hero, check, life, indoors, building, heroPos, kits: scanKits, roomOf, drive };
  return true;
}
