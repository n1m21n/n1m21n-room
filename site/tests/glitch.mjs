// The glitch tester for the open world (world.html): drives fixed routes (idle street, walk, run, into a wall, inside a
// building, bicycle, car, beach, jungle) on a manual clock and watches every frame for the things that look broken in a
// game: NaN transforms, cars or people inside each other, him through a wall or under the floor, NPCs stuck, jitter,
// flipped vehicles, impossible speeds, z-fight flicker, popping, frame hitches, leaks, nondeterminism, console errors.
//
//   node tests/glitch.mjs                 clean run: every detector, report (exit 1 on any finding)
//   node tests/glitch.mjs --bug=nan       plant one known glitch (main.js ?bug=) and run
//   node tests/glitch.mjs --mutate        plant each bug in turn; each must be caught by its own detector
//   --runs=3                              repeat the clean run (false-alarm check)
//
// Thresholds come from research/open-world/06-weather-look-qa.md §C. A detector is only as good as the bug it has been
// shown to catch: every detector has a planted twin in BUGS below, and --mutate proves it.
import { start, reporter, arg, sleep } from './lib/harness.mjs';
import { createHash } from 'node:crypto';

// planted bug -> the detector that must fire for it
export const BUGS = {
  nan: 'nan', caroverlap: 'car-overlap', personoverlap: 'person-overlap', wall: 'through-wall', sink: 'below-floor',
  freeze: 'stuck', jitter: 'jitter', flip: 'flipped', speed: 'speed', zfight: 'flicker', pop: 'pop', hitch: 'hitch',
  leak: 'leak', nondet: 'determinism', error: 'errors', shadowswim: 'shadow-swim', shadowdetach: 'shadow-detach',
};

// real glitches found by this tester that belong to a later block of the plan (00-PLAN.md): reported as warnings
// with their owner until that block lands, then removed from here so they fail again if they come back
const KNOWN = [
];

// ------------------------------------------------------------------------------------------------ in-page probe
// installed into the page; accumulates findings in window.G so routes run without a round trip per frame
function installProbe() {
  const G = window.G = { find: {}, t: 0, phase: 'boot', track: new Map(), teleported: 0, upd: [], hist: new Map() };
  const add = (det, msg) => { const f = G.find[det] ||= { n: 0, first: [] }; f.n++; if (f.first.length < 4 && !f.first.some(x => x.startsWith(msg.slice(0, 24)))) f.first.push(`[${G.phase}] ${msg}`); };
  G.add = add;
  const fin = v => Number.isFinite(v);
  const inRect = (x, z, s, m) => {
    if (s.o) { const [ox, oz, sn, cs, hu, hw] = s.o, dx = x - ox, dz = z - oz, u = dx * cs - dz * sn, w = dx * sn + dz * cs; return Math.abs(u) < hu - m && Math.abs(w) < hw - m; }   // a turned car box
    return x > s[0] + m && x < s[2] - m && z > s[1] + m && z < s[3] - m;
  };
  // a short history per tracked thing: positions for stuck / jitter / speed
  const hist = (key, x, z, keep = 120) => { let h = G.hist.get(key); if (!h) G.hist.set(key, h = []); h.push([G.t, x, z]); if (h.length > keep) h.shift(); return h; };
  const flips = (h, axis, amp) => {           // direction reversals of a coordinate over the last second, ignoring sub-amp wiggle
    let n = 0, last = 0, ref = h[0]?.[axis];
    for (const s of h) { if (G.t - s[0] > 1) { ref = s[axis]; continue; } const d = s[axis] - ref; if (Math.abs(d) < amp) continue; const sg = Math.sign(d); if (last && sg !== last) n++; last = sg; ref = s[axis]; }
    return n;
  };
  world.onFrame = dt => {
    G.t += dt; const W = world, H = W.H, f = W.frames;
    const state = (W.ride ? 'ride' : 'foot') + (W.inside ? ':in' + W.inside.f : '');
    if (state !== G.state) { G.state = state; G.hist.delete('hero'); G.teleported = Math.max(G.teleported, 2); }
    G.updPhase = G.phase;
    G.upd.push([W.timing?.update || 0, G.phase]);
    // NaN / Infinity anywhere in the scene graph (every 10 frames: a full traverse)
    if (f % 10 === 0) W.scene.traverse(o => { const p = o.position, s = o.scale, q = o.quaternion; if (![p.x, p.y, p.z, s.x, s.y, s.z, q.x, q.y, q.z, q.w].every(fin)) add('nan', `${o.type} ${o.name || o.uuid.slice(0, 6)} has a non-finite transform`); });
    const cars = [];
    for (const c of W.chunks.values()) if (c.traffic) for (const t of c.traffic.cars) cars.push({ t, c });
    // cars: against each other, against him, against buildings; upright; speed; stuck
    for (let i = 0; i < cars.length; i++) {
      const a = cars[i].t, pa = a.m.position;
      for (let j = i + 1; j < cars.length; j++) {
        const b = cars[j].t, pb = b.m.position;
        if (Math.abs(pa.x - pb.x) < (a.len + b.len) / 2 - 0.15 && Math.abs(pa.z - pb.z) < (a.wid + b.wid) / 2 - 0.1) add('car-overlap', `${a.ride} and ${b.ride} overlap at x ${pa.x.toFixed(1)} z ${pa.z.toFixed(1)}`);
      }
      if (!W.ride && !W.inside && Math.abs(pa.x - H.pos.x) < a.len / 2 - 0.1 && Math.abs(pa.z - H.pos.z) < a.wid / 2 + 0.1) add('car-overlap', `a ${a.ride} drove through him at x ${pa.x.toFixed(1)}`);
      if (f % 5 === 0) for (const s of W.solidsNear(pa.x, pa.z)) if (inRect(pa.x, pa.z, s, 0.2)) add('car-overlap', `a ${a.ride} is inside ${s[4] ? 'a building' : 'street furniture'} at x ${pa.x.toFixed(1)} z ${pa.z.toFixed(1)}`);
      if (f % 5 === 0) for (const c of W.chunks.values()) {                  // plan 10 C2: never through a parked vehicle or a person
        for (const v of c.p.vehicles || []) if (Math.abs(v.x - pa.x) < a.len / 2 + 0.3 && Math.abs(v.z - pa.z) < a.wid / 2 + 0.05) add('car-overlap', `a ${a.ride} drove into a parked ${v.plan.id || 'vehicle'} at x ${pa.x.toFixed(1)} z ${pa.z.toFixed(1)}`);
        if (c.people) { const gp = c.people.group.position; for (const n of c.people.people) { const q = n.p.g.position; if (Math.abs(q.x + gp.x - pa.x) < a.len / 2 - 0.1 && Math.abs(q.z + gp.z - pa.z) < a.wid / 2 - 0.05) add('car-overlap', `a ${a.ride} drove through a person (${n.kind}, ${n.state}) at x ${pa.x.toFixed(1)} z ${pa.z.toFixed(1)}`); } }
      }
      a.m.updateMatrixWorld(); const up = a.m.matrixWorld.elements[5] / Math.max(1e-6, Math.hypot(a.m.matrixWorld.elements[4], a.m.matrixWorld.elements[5], a.m.matrixWorld.elements[6]));
      if (!(up > 0.2)) add('flipped', `a ${a.ride} is on its side or roof (up ${up.toFixed(2)})`);
      if ((a.cur ?? a.v) > 25) add('speed', `a ${a.ride} doing ${(a.cur ?? a.v).toFixed(0)} m/s`);
      const key = a.m.uuid, h = hist(key, pa.x, pa.z, 100);
      const far = Math.hypot(pa.x - H.pos.x, pa.z - H.pos.z) > 12 && !(W.ride && Math.hypot(pa.x - W.ride.live.g.position.x, pa.z - W.ride.live.g.position.z) < 12);
      // waiting is allowed: at a red light, in the queue behind another car, for someone crossing
      const tr = cars[i].c?.traffic, held = (tr?.phase && tr.phase !== 'go' && Math.abs(tr.stopAt(a.dir) - pa.x) < a.len + 4) || cars.some(o => o.t !== a && o.t.lane === a.lane && Math.abs(o.t.m.position.z - pa.z) < 1 && (o.t.m.position.x - pa.x) * a.dir > 0 && (o.t.m.position.x - pa.x) * a.dir < a.len + 6) || (cars[i].c?.people?.onRoad?.().length > 0);
      if (held) h.length = 0;
      if (far && !held && h.length >= 90 && G.t - h[0][0] > 2.9 && Math.hypot(pa.x - h[0][1], pa.z - h[0][2]) < 0.5) { add('stuck', `a ${a.ride} has not moved for 3 s with nothing in its way`); h.length = 0; }
    }
    // people: overlap each other, stand in furniture / buildings, stuck, jitter
    if (f % 3 === 0) for (const c of W.chunks.values()) {
      if (!c.people) continue;
      const ws = c.people.people.filter(n => n.kind === 'walk'), gp = c.people.group.position;
      for (let i = 0; i < ws.length; i++) {
        const p = ws[i].p.g.position, x = p.x + gp.x, z = p.z + gp.z;
        for (let j = i + 1; j < ws.length; j++) { const q = ws[j].p.g.position; if (Math.hypot(p.x - q.x, p.z - q.z) < 0.3) add('person-overlap', `two walkers inside each other at x ${x.toFixed(1)} z ${z.toFixed(1)}`); }
        for (const s of W.solidsNear(x, z)) if (inRect(x, z, s, 0.08)) add('person-overlap', `a walker is inside ${s[4] ? 'a building' : 'street furniture'} at x ${x.toFixed(1)} z ${z.toFixed(1)}`);
        const h = hist(ws[i].p.g.uuid, x, z, 100);
        if (ws[i].state === 'wait') h.length = 0;                         // waiting at the kerb for the walk light
        if (h.length >= 90 && G.t - h[0][0] > 2.9 && h.every(e => Math.hypot(e[1] - h[0][1], e[2] - h[0][2]) < 0.2)) { add('stuck', `a walker has not moved for 3 s at x ${x.toFixed(1)} z ${z.toFixed(1)} (${ws[i].dir > 0 ? "+" : "-"}x, ${ws[i].state}${ws[i].held ? " held " + ws[i].held.toFixed(1) : ""}; L ${ws[i].L ? ws[i].L.x.toFixed(2) + "," + ws[i].L.z.toFixed(2) : "-"} off ${(+ws[i].off).toFixed(2)} lane ${(+ws[i].lane).toFixed(2)} z0 ${(+ws[i].z0).toFixed(2)} z1 ${(+ws[i].z1).toFixed(2)} v ${(+ws[i].speed).toFixed(2)} hist ${h.filter((_, k) => k % 15 === 0).map(e => e[1].toFixed(1)).join(" ")})`); h.length = 0; }
        if (h.length > 20 && flips(h, 2, 0.02) > 4) add('jitter', `a walker shakes side to side (${flips(h, 2, 0.02)} reversals / s)`);
      }
    }
    // him: through walls, under the floor, flipped vehicle, speed, jitter
    if (!W.ride) {
      if (!G.teleported) {
        const sol = W.solidsNear(H.pos.x, H.pos.z);
        for (const s of sol) if (inRect(H.pos.x, H.pos.z, s, 0.05)) add('through-wall', `he is inside a ${s[4] ? 'building' : W.inside ? 'room wall' : 'prop'} at x ${H.pos.x.toFixed(2)} z ${H.pos.z.toFixed(2)}`);
        const gy = W.inside ? W.inside.y0 : W.groundAt(H.pos.x, H.pos.z);
        if (!H.swim && H.pos.y < gy - 0.1) add('below-floor', `he is ${(gy - H.pos.y).toFixed(2)} m under the ${W.inside ? 'floor' : 'ground'}`);
        if (W.inside) { const [x0, z0, x1, z1] = W.inside.rect; if (H.pos.x < x0 - 0.5 || H.pos.x > x1 + 0.5 || H.pos.z < z0 - 0.5 || H.pos.z > z1 + 0.5) add('through-wall', 'he left the building through a wall'); }
      }
      const h = hist('hero', H.pos.x, H.pos.z, 60), n = h.length;
      if (n > 1 && !G.teleported) { const v = Math.hypot(h[n - 1][1] - h[n - 2][1], h[n - 1][2] - h[n - 2][2]) / Math.max(dt, 1e-4); if (v > 12) add('speed', `he moved at ${v.toFixed(0)} m/s on foot`); }
      if (!W.keys.size && H.onGround && n > 20 && (flips(h, 1, 0.01) > 4 || flips(h, 2, 0.01) > 4)) add('jitter', `he shakes while standing still (${Math.max(flips(h, 1, 0.01), flips(h, 2, 0.01))} reversals / s)`);
    } else {
      const g = W.ride.live.g; g.updateMatrixWorld(); const e = g.matrixWorld.elements, up = e[5] / Math.hypot(e[4], e[5], e[6]);
      if (!(up > 0.2)) add('flipped', `his ${W.ride.live.ride} is over (up ${up.toFixed(2)})`);
      if (Math.abs(W.ride.v) > W.ride.live.maxV * 1.15) add('speed', `his ${W.ride.live.ride} is over its top speed (${W.ride.v.toFixed(1)} m/s)`);
      if (!G.teleported) for (const s of W.solidsNear(g.position.x, g.position.z)) if (s[4] && inRect(g.position.x, g.position.z, s, 0.1)) add('through-wall', `his ${W.ride.live.ride} is inside a building`);
      const gy = W.groundAt(g.position.x, g.position.z); if (g.position.y < gy - 0.15) add('below-floor', `his ${W.ride.live.ride} sank ${(gy - g.position.y).toFixed(2)} m into the ground`);
    }
    if (G.teleported) G.teleported--;
  };
  // pixels: a small luminance readback of the drawn frame
  G.grab = (w = 160, h = 100) => { const c = document.getElementById('c'), g = G.cv ||= document.createElement('canvas'); g.width = w; g.height = h; const x = g.getContext('2d', { willReadFrequently: true }); x.drawImage(c, 0, 0, w, h); const d = x.getImageData(0, 0, w, h).data, L = new Uint8Array(w * h); for (let i = 0; i < L.length; i++) L[i] = (d[i * 4] * 3 + d[i * 4 + 1] * 6 + d[i * 4 + 2]) / 10; return L; };
  // a hash of everything that should be the same on every run with the same seed and inputs
  G.hash = () => { const r = v => Math.round(v * 1000); const s = [r(world.H.pos.x), r(world.H.pos.y), r(world.H.pos.z)];
    for (const c of [...world.chunks.values()].sort((a, b) => a.p.key < b.p.key ? -1 : 1)) { if (c.traffic) for (const t of c.traffic.cars) s.push(c.p.key, r(t.m.position.x), r(t.m.position.z)); if (c.people) for (const n of c.people.people) s.push(r(n.p.g.position.x), r(n.p.g.position.z)); }
    return s.join(','); };
}

// ------------------------------------------------------------------------------------------------ one run
async function runOnce(ctx, bug = '', { routes = true, label = '' } = {}) {
  const page = await ctx.browser.newPage(), errors = [];
  page.on('pageerror', e => errors.push('exception: ' + String(e.message || e).slice(0, 200)));
  page.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text().slice(0, 200)); });
  page.on('response', r => { if (r.status() >= 400 && !/sfx|favicon/.test(r.url())) errors.push(`http ${r.status()}: ${r.url().slice(0, 120)}`); });
  await page.setViewport({ width: 640, height: 400, deviceScaleFactor: 1 });
  await page.goto(ctx.url + `/world.html?town=street&test=1&manual=1&hour=10&dpr=1${bug ? '&bug=' + bug : ''}${arg('seed') ? '&seed=' + arg('seed') : ''}`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.world?.ready && window.world.crowdReady, { timeout: 180000 });
  const W = (fn, ...a) => page.evaluate(fn, ...a);
  await W(installProbe);
  const phase = (name, fn, ...a) => W(new Function('name', 'fn', 'a', 'G.phase = name; return (eval("(" + fn + ")"))(...a);'), name, fn.toString(), a);
  const t0 = Date.now();

  // warm: let the first ring stream and the people spawn (sim only, no drawing)
  await phase('warm', () => { world.teleport(0, 4.2, Math.PI * 0.8); G.teleported = 3; world.step(120, 1 / 30, false); for (let k = 0; k < 60 && world.pending(); k++) world.step(30, 1 / 30, false); });   // streets build a few steps a frame: let the ring finish
  // idle on the street: cars and walkers do their thing; geometry count must not climb
  const leak = await phase('idle', () => { const geo = () => { const s = new Set(); world.scene.traverse(o => o.geometry && s.add(o.geometry.uuid)); return s.size; };
    world.step(60, 1 / 30, false); const g0 = geo(); world.step(300, 1 / 30, false); return { g0, g1: geo() }; });
  if (leak.g1 - leak.g0 > 30) await W((m) => G.add('leak', m), `${leak.g1 - leak.g0} geometries added while standing still (${leak.g0} -> ${leak.g1})`);
  // pixels (sim frozen, boil held): pop = a big change between frames with nothing moving; flicker = pixels that
  // flip back and forth while the camera creeps (z-fighting)
  const pix = await phase('pixels', () => {
    world.teleport(0, 4.2, Math.PI * 0.8); G.teleported = 3; world.cam.want = 5.2; world.cam.pitch = 0.5; world.step(40, 1 / 30, false); world.calm = true;
    world.step(2, 1e-4); let prev = G.grab(); const diffs = [];
    for (let k = 0; k < 36; k++) { world.step(1, 1e-4); const L = G.grab(); let n = 0; for (let i = 0; i < L.length; i++) if (Math.abs(L[i] - prev[i]) > 24) n++; diffs.push(n / L.length); prev = L; }
    const frames = []; let k = 0; world.preRender = () => { world.camera.position.x += 0.003 * k; world.camera.position.z += 0.002 * k; };
    for (k = 0; k < 10; k++) { world.step(1, 1e-4); frames.push(G.grab()); }
    world.preRender = null; world.calm = false;
    let flick = 0; const N = frames[0].length;
    for (let i = 0; i < N; i++) { let last = 0, rev = 0; for (let j = 1; j < frames.length; j++) { const d = frames[j][i] - frames[j - 1][i]; if (Math.abs(d) < 30) continue; const s = Math.sign(d); if (last && s !== last) rev++; last = s; } if (rev >= 2) flick++; }
    return { diffs, flick: flick / N };
  });
  const maxDiff = Math.max(...pix.diffs), med = pix.diffs.slice().sort((a, b) => a - b)[pix.diffs.length >> 1];
  if (maxDiff > 0.04 && maxDiff > med * 5) await W(m => G.add('pop', m), `${(maxDiff * 100).toFixed(1)}% of the picture changed in one frame with nothing moving`);
  if (pix.flick > 0.002) await W(m => G.add('flicker', m), `${(pix.flick * 100).toFixed(2)}% of pixels flicker back and forth as the camera creeps`);

  // sun shadow (Block D, design/materials-light-PLAN.md section 7): drawn frames while he walks at 10:00.
  // swim: a fixed world point must keep its sub-texel place in the shadow map (the map slides in whole texels);
  // detach: the map must look down the same sun the faces are lit by, and stay centred on him
  const sh = await phase('shadow', () => {
    const p = world.plan(0, 0); world.teleport(p.x - 10, p.z + p.st.road / 2 + 1.4, -Math.PI / 2); G.teleported = 3; world.step(20, 1 / 30);
    const proj = (M, x, y, z) => [M[0] * x + M[4] * y + M[8] * z + M[12], M[1] * x + M[5] * y + M[9] * z + M[13]];
    let swim = 0, detach = 0, off = 0, n = 0, f0 = null; world.keys.add('KeyW');
    for (let k = 0; k < 40; k++) { world.step(1, 1 / 30); const L = world.light(); if (L.on <= 0) continue; n++;
      const [u, v] = proj(L.M, 3.3, 0, 7.7).map(a => (a * 0.5 + 0.5) / L.tx), f = [u - Math.round(u), v - Math.round(v)];
      if (f0) swim = Math.max(swim, Math.hypot(f[0] - f0[0], f[1] - f0[1])); f0 = f;
      const a = proj(L.M, 0, 0, 0), b = proj(L.M, L.key[0] * 10, L.key[1] * 10, L.key[2] * 10);
      detach = Math.max(detach, Math.hypot(a[0] - b[0], a[1] - b[1]) * 0.5 / L.tx);
      const h = world.hero?.pos || world.H?.pos; if (h) { const c = proj(L.M, h.x, h.y, h.z); off = Math.max(off, Math.abs(c[0]), Math.abs(c[1])); } }
    world.keys.clear(); return { swim, detach, off, n };
  });
  if (sh.n && sh.swim > 0.02) await W(m => G.add('shadow-swim', m), `a fixed point moves ${sh.swim.toFixed(2)} texel inside the shadow map as he walks (shadows crawl)`);
  if (sh.n && (sh.detach > 0.5 || sh.off > 0.5)) await W(m => G.add('shadow-detach', m), `the shadow map is ${sh.detach.toFixed(1)} texels off the lighting sun over 10 m, ${(sh.off * 100).toFixed(0)}% off centre (shadows leave their casters)`);
  if (!sh.n) await W(m => G.add('shadow-detach', m), 'no sun shadow drawn at 10:00');

  const hashA = await W(() => G.hash());
  if (routes) {
    // walk the sidewalk, then run, then idle (jitter), then walk into the nearest building face
    await phase('walk', () => { const p = world.plan(0, 0); world.teleport(p.x - 20, p.z + p.st.road / 2 + 1.4, -Math.PI / 2); G.teleported = 3;
      world.keys.add('KeyW'); world.step(150, 1 / 30, false); world.keys.add('ShiftLeft'); world.step(90, 1 / 30, false); world.keys.clear(); world.step(90, 1 / 30, false); });
    await phase('wall', () => { const p = world.plan(0, 0), lot = p.st.lots.find(l => l.ry === 0) || p.st.lots[0], s = lot.ry ? -1 : 1;
      const zf = p.z + lot.z + s * lot.d / 2; world.teleport(p.x + lot.x + 0.7, zf + s * 3, s > 0 ? 0 : Math.PI); G.teleported = 3;
      world.keys.add('KeyW'); world.step(120, 1 / 30, false); world.keys.add('KeyA'); world.step(40, 1 / 30, false); world.keys.clear(); world.step(30, 1 / 30, false); });
    // plan 10 C2: two minutes on the nearest street with traffic; cars, bikes and people must never meet
    const tr = await phase('traffic', (bug) => { let best = null;
      for (let i = -8; i <= 8; i++) for (let j = -3; j <= 3; j++) { const p = world.plan(i, j); if (p.zone === 'city' && p.st?.road >= (bug ? 4.4 : 6) && (!best || Math.hypot(p.x, p.z) < Math.hypot(best.x, best.z))) best = p; }
      if (!best) return false; world.teleport(best.x, best.z + best.st.road / 2 + best.st.walk - 0.5, -Math.PI / 2); G.teleported = 3;
      world.step(3600, 1 / 30, false); return [...world.chunks.values()].reduce((n, c) => n + (c.traffic?.cars.length || 0), 0); }, bug);
    console.log(`traffic: ${tr === false ? 'no main street near the start' : tr + ' moving vehicles over 2 min'}`);
    // inside: through the nearest door, walk about, upstairs
    await phase('inside', () => { for (let i = -1; i <= 1; i++) { const p = world.plan(i, 0); for (const lot of p.st.lots) { const d = world.doorOf(lot); world.teleport(p.x + d.x, p.z + d.z); G.teleported = 6; world.step(3, 1 / 30, false); if (world.enter()) { world.step(30, 1 / 30, false);
      for (const k of ['KeyW', 'KeyA', 'KeyS', 'KeyD']) { world.keys.add(k); world.step(40, 1 / 30, false); world.keys.clear(); } world.stairs?.(1); world.step(40, 1 / 30, false); world.keys.add('KeyW'); world.step(40, 1 / 30, false); world.keys.clear(); return true; } } } return false; });
    // ride: the nearest bicycle / scooter, then a car, along the street with a turn
    for (const kinds of [['bicycle', 'scooter', 'motorbike'], ['hatch', 'sedan', 'taxi', 'van']]) {
      await phase('ride-' + kinds[0], (kinds) => {
        for (let i = -1; i <= 2; i++) for (let j = -1; j <= 1; j++) for (const v of world.plan(i, j).vehicles || []) if (kinds.includes(v.plan.kind)) {
          world.teleport(v.x + 0.9, v.z + 0.4); G.teleported = 6; world.step(4, 1 / 30, false); if (!world.mount()) continue;
          const g = world.ride.live.g, p = world.plan(Math.round(g.position.x / world.K.PX), Math.round(g.position.z / world.K.PZ)); g.position.z = p.z + p.st.road / 4; world.ride.h = Math.PI / 2; G.teleported = 3;
          world.keys.add('KeyW'); world.step(120, 1 / 30, false); world.keys.add('KeyA'); world.step(25, 1 / 30, false); world.keys.delete('KeyA'); world.step(60, 1 / 30, false);
          world.keys.clear(); world.keys.add('Space'); world.step(60, 1 / 30, false); world.keys.clear(); world.use(); world.step(10, 1 / 30, false); return v.plan.kind; }
        return null; }, kinds);
    }
    // nature: walk the beach toward the sea, and through the jungle
    await phase('beach', () => { const K = world.K; world.teleport(0, K.BEACH_Z0 + 4, 0); G.teleported = 3; world.keys.add('KeyW'); world.step(200, 1 / 30, false); world.keys.clear(); });
    await phase('jungle', () => { for (let i = -6; i <= 6; i++) for (let j = -3; j <= 0; j++) { const p = world.plan(i, j); if (p.zone === 'jungle') { world.teleport(p.x, p.z); G.teleported = 3; world.keys.add('KeyW'); world.step(150, 1 / 30, false); world.keys.add('KeyD'); world.step(60, 1 / 30, false); world.keys.clear(); return true; } } return false; });
  }
  // hitches: CPU time of the update half of a frame (drawing excluded: swiftshader is not a GPU)
  const upd = await W(() => G.upd.slice(150));
  const sorted = upd.map(u => u[0]).sort((a, b) => a - b), p50 = sorted[sorted.length >> 1], lim = Math.max(100, p50 * 8), hitches = upd.filter(u => u[0] > lim);
  const by = {}; for (const [ms, ph] of hitches) (by[ph] ||= []).push(Math.round(ms));
  if (hitches.length > upd.length * 0.01) await W(m => G.add('hitch', m), `${hitches.length} of ${upd.length} frames spent over ${lim.toFixed(0)} ms in the update (median ${p50.toFixed(1)} ms): ${Object.entries(by).map(([k, v]) => k + ' ' + v.slice(0, 6).join('/')).join(', ')}`);
  for (const e of [...new Set(errors)]) await W(m => G.add('errors', m), e);
  const find = await W(() => G.find);
  await page.close();
  return { find, hashA, secs: (Date.now() - t0) / 1000, p50, worst: sorted[sorted.length - 1] || 0 };
}

// ------------------------------------------------------------------------------------------------ main
async function main() {
  const ctx = await start(), T = reporter('glitch');
  try {
    if (arg('mutate') !== '' || process.argv.includes('--mutate')) {
      const only = arg('only') ? arg('only').split(',') : Object.keys(BUGS);
      let caught = 0;
      for (const bug of only) {
        const det = BUGS[bug];
        let r;
        if (det === 'determinism') { const a = await runOnce(ctx, bug, { routes: false }), b = await runOnce(ctx, bug, { routes: false }); r = { find: a.hashA !== b.hashA ? { determinism: { n: 1, first: ['hash differs'] } } : {} }; }
        else r = await runOnce(ctx, bug, { routes: !['zfight', 'pop', 'leak'].includes(bug) });
        const hit = !!r.find[det], others = Object.keys(r.find).filter(k => k !== det);
        if (hit) caught++;
        T.expect(hit, 'mutate', `planted ${bug} -> ${det} ${hit ? 'caught: ' + r.find[det].first[0] : 'MISSED'}${others.length ? ` (also: ${others.join(', ')})` : ''}`);
      }
      console.log(`\nmutation score: ${caught} / ${only.length}`);
      return T.finish();
    }
    const bug = arg('bug'), runs = +arg('runs', '1'), hashes = [];
    for (let k = 0; k < runs; k++) {
      T.section(`run ${k + 1}${bug ? ' (planted ' + bug + ')' : ''}`);
      const r = await runOnce(ctx, bug);
      hashes.push(r.hashA);
      for (const det of Object.values(BUGS)) {
        if (det === 'determinism') continue;
        const f = r.find[det]; if (!f) { T.ok(det, 'clean'); continue; }
        const k = KNOWN.find(k => k.det === det && f.first.every(m => k.re.test(m)));
        if (k) T.warn(det, `known, fixed in block ${k.block}: ${k.why} (${f.n}x, e.g. ${f.first[0]})`);
        else T.fail(det, `${f.n}x - ${f.first.join(' | ')}`);
      }
      console.log(`run ${k + 1}: ${r.secs.toFixed(0)} s, update median ${r.p50.toFixed(1)} ms, worst ${r.worst.toFixed(0)} ms (a street or jungle chunk built in one frame)`);
    }
    if (runs < 2) { T.section('determinism'); const r = await runOnce(ctx, bug, { routes: false }); hashes.push(r.hashA); }
    T.expect(hashes.every(h => h === hashes[0]), 'determinism', `same seed, same inputs -> same world (${hashes.length} runs)`);
    return T.finish();
  } finally { await ctx.close(); }
}
main().then(code => process.exit(code ? 1 : 0)).catch(e => { console.error(e); process.exit(2); });
