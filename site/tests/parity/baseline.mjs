// Plan 11 step R0: the parity baseline (research/open-world/11-game-parity-plan.md §6). Measures, once, on the build as
// it is, every number the parity work is judged by. It reports numbers and pictures; it never fails the build.
//
//   body       a scripted course (streets and kerbs, crawl over a kerb, hills, interiors and stairs, bikes): frames where
//              a sole, knee, hand or the hips is more than 3 cm inside the world
//   landing    200 door entries, floor changes and dismounts: landings inside a solid
//   camera     the same course: frames with the lens inside a solid; spells over 0.5 s where the world hides him
//   far        every far-detail building over 20 streets: its base against the ground (gap or overlap over 10 cm)
//   hud        the HUD at 1280x720, 1920x1080, 2560x1440 and a 375 px phone: panels past the safe area (16 px)
//   teleports  per kind of change (door, floor, mount, dismount): his jump and the camera's jump in one frame
//   shots      the owner's five shots (2026-12-05) rebuilt by script: a picture each + the check that says why it fails
//
//   node tests/parity/baseline.mjs [--minutes=10] [--events=200] [--seed=one] [--only=body,landing,...]
//
// "Inside" is measured against the drawn meshes, not the game's own collision boxes: a ray straight up from the point
// whose first hit is the back of a face means the point is under a surface (a floor, a step, a seat, a kerb); the depth
// is the shortest way out along the six axes. Outlines (back-face hulls), hidden meshes and his own body are skipped.
import { start, reporter, arg, want, OUT } from '../lib/harness.mjs';
import fs from 'node:fs';
import path from 'node:path';

const DIR = path.resolve(OUT, '../parity/r0'), ONLY = want('only'), on = k => !ONLY.length || ONLY.includes(k);
const MINUTES = +arg('minutes', '10'), EVENTS = +arg('events', '200'), SEED = arg('seed');

// ------------------------------------------------------------------------------------------------ in-page probe
function installParity() {
  const W = world, T = W.THREE, rc = new T.Raycaster(), P = window.P = { t: 0, n: 0, pen: [], camIn: 0, camN: 0, hid: [], hidRun: 0, leg: '', probe: false, every: 3 };
  const DIRS = [[0, 1, 0], [0, -1, 0], [1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1]].map(d => new T.Vector3(...d));
  const _n = new T.Vector3(), _s = new T.Sphere(), _a = new T.Vector3(), _b = new T.Vector3();
  const isHero = o => { for (let p = o; p; p = p.parent) if (p === W.hero) return true; return false; };
  const shown = o => { for (let p = o; p; p = p.parent) if (!p.visible) return false; return true; };
  // the world's meshes near a point: chunks, the old gali, the room he is in, his ride and vehicles left lying about
  P.meshes = (c, r) => {
    if (P.mw !== W.frames) { W.scene.updateMatrixWorld(); P.mw = W.frames; }       // stepping without drawing leaves world matrices stale
    const roots = []; for (const ch of W.chunks.values()) { if (ch.g) roots.push(ch.g); if (ch.old) roots.push(ch.old); }
    if (W.inside?.g) roots.push(W.inside.g); if (W.ride) roots.push(W.ride.live.g); for (const l of W.loose) roots.push(l.live.g);
    const out = [];
    for (const g of roots) g.traverse(o => {
      if (!o.isMesh || o.userData.inkOf || isHero(o)) return;
      const m = Array.isArray(o.material) ? o.material[0] : o.material; if (!m || m.side === T.BackSide || m.transparent && m.opacity < 0.5) return;
      if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere();
      _s.copy(o.geometry.boundingSphere).applyMatrix4(o.matrixWorld); if (_s.center.distanceTo(c) > _s.radius + r) return;
      if (shown(o)) out.push(o);
    });
    return out;
  };
  // first hit along a ray, both faces: { d, back } or null
  const first = (o, dir, list, far) => {
    rc.set(o, dir); rc.far = far;
    const sides = list.map(m => { const mm = Array.isArray(m.material) ? m.material : [m.material], s = mm.map(x => x.side); mm.forEach(x => { x.side = T.DoubleSide; }); return [mm, s]; });
    const h = rc.intersectObjects(list, false);
    sides.forEach(([mm, s]) => mm.forEach((x, i) => { x.side = s[i]; }));
    if (!h.length) return null;
    // a tie within 1 cm (a step's bottom on the floor's top) counts as a back face: he is inside the step
    for (const x of h) { if (x.distance > h[0].distance + 0.01) break; _n.copy(x.face.normal).transformDirection(x.object.matrixWorld); if (_n.dot(dir) > 0) return { d: x.distance, back: true, obj: x.object }; }
    return { d: h[0].distance, back: false, obj: h[0].object };
  };
  // how deep a point is inside the world (0 = outside)
  P.depth = (p, list) => {
    const up = first(p, DIRS[0], list, 4); if (!up || !up.back) return 0;
    const dn = first(p, DIRS[1], list, 4); if (dn && !dn.back) return 0;        // open air under an awning or a one-sided top: the ground below faces him
    let d = Math.min(up.d, dn ? dn.d : 1e9); for (let k = 2; k < 6; k++) { const h = first(p, DIRS[k], list, 4); if (h && h.back) d = Math.min(d, h.d); }
    return d;
  };
  // his contact points: soles (ankle less the standing ankle height), knees, hands, hips
  const B = W.man.bones, pts = {};
  P.points = () => {
    if (P.mw !== W.frames) { W.scene.updateMatrixWorld(); P.mw = W.frames; }
    const g = k => B[k].getWorldPosition(new T.Vector3());
    pts.soleL = g('footL').sub(_a.set(0, P.ankle, 0)); pts.soleR = g('footR').sub(_a.set(0, P.ankle, 0));
    pts.kneeL = g('shinL'); pts.kneeR = g('shinR'); pts.handL = g('handL'); pts.handR = g('handR'); pts.hips = g('hips');
    return pts;
  };
  P.calibrate = () => { W.hero.updateMatrixWorld(true); P.ankle = (B.footL.getWorldPosition(new T.Vector3()).y + B.footR.getWorldPosition(new T.Vector3()).y) / 2 - W.H.pos.y; return P.ankle; };
  // one probe: every contact point, the lens, and whether the world hides him
  P.probeNow = () => {
    const ps = P.points(), c = ps.hips, list = P.meshes(c, 2.5); let worst = null;
    for (const [k, p] of Object.entries(ps)) { const d = P.depth(p, list); if (d > 0.03 && (!worst || d > worst.d)) worst = { k, d }; }
    P.n++;
    if (worst) P.pen.push([P.leg, worst.k, +worst.d.toFixed(3), +c.x.toFixed(1), +c.z.toFixed(1), W.inside ? 'in' + W.inside.f : W.ride ? W.ride.live.ride : W.H.crawl ? 'crawl' : 'foot']);
    const cp = W.camera.position, cl = P.meshes(cp, 1.5); P.camN++;
    const cd = P.depth(cp, cl); if (cd > 0.02) { P.camIn++; P.camLegs[P.leg] = (P.camLegs[P.leg] || 0) + 1; }
    // hidden: the rays from the lens to his chest and his head both blocked by the world
    const chest = _a.copy(c).add(_b.set(0, W.H.crawl ? 0.1 : 0.35, 0)), head = ps.hips.clone().add(_b.set(0, W.H.crawl ? 0.25 : 0.75, 0));
    const blocked = q => { const v = q.clone().sub(cp), L = v.length(); if (L < 0.5) return false; const all = P.meshes(cp.clone().addScaledVector(v, 0.5), L / 2 + 0.5), h = first(cp, v.normalize(), all, L - 0.3); return !!h; };
    if (W.ride?.live.ride === 'car') { P.hidRun = 0; return; }        // in a car he is meant to be hidden (the car is drawn)
    if (blocked(chest.clone()) && blocked(head)) P.hidRun += P.every / 30; else { if (P.hidRun > 0.5) P.hid.push([P.leg, +P.hidRun.toFixed(2), +c.x.toFixed(1), +c.z.toFixed(1), W.inside ? 'in' + W.inside.f : 'out']); P.hidRun = 0; }
  };
  P.camLegs = {};
  W.onFrame = dt => { P.t += dt; if (P.probe && W.frames % P.every === 0) P.probeNow(); };
}

// ------------------------------------------------------------------------------------------------ courses (in page)
function installCourses() {
  const W = world, T = W.THREE, P = window.P, PI = Math.PI;
  const step = (s, draw = false) => W.step(Math.round(s * 30), 1 / 30, draw);
  const hold = (keys, s) => { W.keys.clear(); for (const k of keys) W.keys.add(k); step(s); W.keys.clear(); };
  const face = yaw => { W.cam.yaw = yaw; };                   // W walks along (-sin yaw, -cos yaw)
  const toward = (x, z) => face(Math.atan2(-(x - W.H.pos.x), -(z - W.H.pos.z)));
  const city = [], wild = [];
  for (let i = -3; i <= 3; i++) for (let j = -2; j <= 1; j++) { const p = W.plan(i, j); if (p.zone === 'city' && p.st?.lots?.length) city.push(p); else if (p.zone === 'jungle' || p.zone === 'country') wild.push(p); }
  city.sort((a, b) => Math.hypot(a.x, a.z) - Math.hypot(b.x, b.z));
  const lots = []; for (const p of city) for (const lot of p.st.lots) if (W.doorOf(lot)) lots.push({ p, lot });
  const bikes = []; for (const p of city) for (const v of p.vehicles || []) if (['bicycle', 'scooter', 'motorbike'].includes(v.plan.kind)) bikes.push(v);
  const cars = []; for (const p of city) for (const v of p.vehicles || []) if (['hatch', 'sedan', 'taxi', 'van'].includes(v.plan.kind)) cars.push(v);
  const C = window.C = { city, lots, bikes, cars, wild };
  const coreOf = ({ p, lot }) => { const core = lot.b.cols.find(c => c.type === 'core'); if (!core) return null; const s = lot.ry ? -1 : 1; return { x: p.x + lot.x + s * (core.x0 + core.x1) / 2, z: p.z + lot.z + s * (lot.b.z0 + lot.b.z1) / 2 }; };
  C.coreOf = coreOf;
  // the middle of the first flight (buildCore: lobby at the front, flight up along x0's half, wall between the flights)
  C.flightOf = ({ p, lot }) => { const b = lot.b, c = b.cols.find(c => c.type === 'core'); if (!c) return null; const s = lot.ry ? -1 : 1;
    const zs = b.z1 - Math.min(4.2, b.D * 0.42), n = Math.ceil(b.FH / 2 / 0.18), run = Math.min(0.27, (zs - b.z0 - 1.1) / n), fw = (c.x1 - c.x0 - 0.08) / 2;
    return { x: p.x + lot.x + s * (c.x0 + fw / 2), z: p.z + lot.z + s * (zs - n * run / 2) }; };
  C.enterLot = L => { const d = W.doorOf(L.lot); W.teleport(L.p.x + d.x, L.p.z + d.z); step(0.1); return W.enter(); };
  // legs of the walk course; k picks a different place each time round
  C.legs = {
    street(k) { const p = city[k % city.length], x = p.x - 20 + (k * 7) % 30, zs = p.z + p.st.road / 2 + 1.4;
      W.teleport(x, zs); face(0); hold(['KeyW'], 2.5);                       // off the kerb into the road
      face(PI); hold(['KeyW'], 2.5);                                         // back up onto the walk
      face(-PI / 2); hold(['KeyW', 'ShiftLeft'], 3); hold(['KeyW'], 2); hold([], 1);
      face(PI / 2); hold(['KeyW', 'Space'], 0.6); hold(['KeyW'], 1.5); },
    crawl(k) { const p = city[k % city.length], x = p.x - 15 + (k * 5) % 25, zs = p.z + p.st.road / 2 + 1.0;
      W.teleport(x, zs); W.crawl(true); face(0); hold(['KeyW'], 4); face(PI); hold(['KeyW'], 4); W.crawl(false); step(0.3); },
    hill(k) { if (!wild.length) return; const p = wild[k % wild.length]; W.teleport(p.x + (k % 3) * 6, p.z); face((k * 1.3) % (2 * PI));
      hold(['KeyW', 'ShiftLeft'], 4); hold(['KeyW', 'KeyA'], 2); hold(['KeyW', 'Space'], 0.5); hold(['KeyW'], 2); },
    inside(k) { const L = lots[k % lots.length]; if (!C.enterLot(L)) return;
      for (const [i, kk] of ['KeyW', 'KeyA', 'KeyS', 'KeyD'].entries()) { face((k + i) * 1.1); hold([kk], 1.5); }
      const c = C.flightOf(L) || coreOf(L);
      for (let f = 0; f < Math.min(3, L.lot.b.floors - 1); f++) {
        if (c) { for (let s = 0; s < 8; s++) { toward(c.x, c.z); hold(['KeyW'], 0.25); } }   // into the stairwell (the drawn stairs)
        W.stairs(1); step(0.2); face(k * 0.7 + f); hold(['KeyW'], 2); hold(['KeyD'], 1.5);
      }
      while (W.inside?.f > 0) { W.stairs(-1); step(0.2); hold(['KeyS'], 1); }
      hold([], 0.5); },
    ride(k) { const v = bikes[k % Math.max(1, bikes.length)]; if (!v) return; W.teleport(v.x + 0.9, v.z + 0.4); step(0.1); if (!W.mount()) return;
      hold(['KeyW'], 3); hold(['KeyW', 'KeyA'], 0.8); hold(['KeyW'], 1.5); hold(['Space'], 2); hold([], 0.5); W.use(); step(0.5); },
  };
  C.order = ['street', 'crawl', 'inside', 'ride', 'hill', 'inside', 'street'];
}

// ------------------------------------------------------------------------------------------------ runs
async function boot(ctx, w = 960, h = 600) {
  const page = await ctx.browser.newPage(), errors = [];
  page.on('pageerror', e => errors.push(String(e.message || e).slice(0, 200)));
  await page.setViewport({ width: w, height: h, deviceScaleFactor: 1 });
  await page.goto(ctx.url + `/world.html?test=1&manual=1&hour=10&dpr=1&x=0&z=4.2${SEED ? '&seed=' + SEED : ''}`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.world?.ready && window.world.crowdReady, { timeout: 180000 });
  await page.evaluate(installParity); await page.evaluate(installCourses);
  await page.evaluate(() => { world.teleport(0, 4.2, 0); world.step(120, 1 / 30, false); P.calibrate(); });
  return { page, errors, E: (fn, ...a) => page.evaluate(fn, ...a) };
}
const shot = async (page, name) => { fs.mkdirSync(DIR, { recursive: true }); await page.evaluate(() => world.step(2, 1 / 30, true)); await page.screenshot({ path: path.join(DIR, name + '.png') }); return name + '.png'; };

async function body(ctx, R) {
  const { page, E } = await boot(ctx);
  const t0 = Date.now(); let k = 0;
  while (await page.evaluate(m => P.t < m * 60, MINUTES)) {
    await page.evaluate(k => { P.probe = true; const leg = C.order[k % C.order.length]; P.leg = leg; C.legs[leg](Math.floor(k / C.order.length) * 3 + k); P.probe = false; }, k); k++;
    if (k % 7 === 0) console.log(`  body: ${k} legs, ${await page.evaluate(() => Math.round(P.t))} s walked, ${Math.round((Date.now() - t0) / 1000)} s`);
  }
  const res = await page.evaluate(() => ({ n: P.n, pen: P.pen, camN: P.camN, camIn: P.camIn, camLegs: P.camLegs, hid: P.hid, simS: Math.round(P.t), ankle: P.ankle }));
  res.legs = k; res.wallS = Math.round((Date.now() - t0) / 1000);
  await page.close();
  const by = (rows, i) => rows.reduce((m, r) => (m[r[i]] = (m[r[i]] || 0) + 1, m), {});
  R.body = { probes: res.n, frames: res.pen.length, pct: +(100 * res.pen.length / res.n).toFixed(1), byLeg: by(res.pen, 0), byPoint: by(res.pen, 1), worst: res.pen.slice().sort((a, b) => b[2] - a[2]).slice(0, 8), simS: res.simS, wallS: res.wallS, legs: res.legs, ankle: +res.ankle.toFixed(3) };
  R.camera = { probes: res.camN, lensInside: res.camIn, pct: +(100 * res.camIn / res.camN).toFixed(1), byLeg: res.camLegs, hiddenSpells: res.hid.length, hidden: res.hid.slice(0, 8), hiddenByLeg: by(res.hid, 0) };
}

async function landing(ctx, R) {
  const { page } = await boot(ctx);
  await page.evaluate(() => { window.LAND = { out: { door: [], floor: [], dismount: [], mount: [] }, n: 0, k: 0 }; });
  const batch = () => page.evaluate((N) => {
    const W = world, T = W.THREE, out = LAND.out; let n = LAND.n, k = LAND.k; const stop = n + 10;
    const inRect = (x, z, s, m) => { if (s.o) { const [ox, oz, sn, cs, hu, hw] = s.o, dx = x - ox, dz = z - oz, u = dx * cs - dz * sn, w = dx * sn + dz * cs; return Math.abs(u) < hu - m && Math.abs(w) < hw - m; } return x > s[0] + m && x < s[2] - m && z > s[1] + m && z < s[3] - m; };
    const where = () => { W.hero.updateMatrixWorld(true); return W.hero.getWorldPosition(new T.Vector3()); };
    // a landing: one frame after the change. inside = in a collision box, or a sole / the hips inside a drawn mesh
    const check = (kind, before, camBefore) => {
      W.step(1, 1 / 30, false);
      const p = where(), ps = P.points(), list = P.meshes(ps.hips, 2.5);
      const box = !W.ride && W.solidsNear(W.H.pos.x, W.H.pos.z).some(s => inRect(W.H.pos.x, W.H.pos.z, s, 0.05));
      let mesh = 0; for (const k of ['soleL', 'soleR', 'hips']) mesh = Math.max(mesh, P.depth(ps[k], list));
      W.step(2, 1 / 30, false);
      out[kind].push({ bad: box || mesh > 0.03, box, mesh: +mesh.toFixed(3), jump: +before.distanceTo(p).toFixed(2), cam: +camBefore.distanceTo(W.camera.position).toFixed(2), x: +p.x.toFixed(1), z: +p.z.toFixed(1), f: W.inside?.f ?? null });
    };
    const camAt = () => W.camera.position.clone();

    while (n < N && n < stop && k < N * 4) {
      const kind = ['door', 'floor', 'dismount'][k % 3], i = Math.floor(k / 3); k++;
      if (kind === 'door') { const L = C.lots[i % C.lots.length], d = W.doorOf(L.lot); W.teleport(L.p.x + d.x, L.p.z + d.z); W.step(3, 1 / 30, false); const b = where(), cb = camAt(); if (!W.enter()) continue; check('door', b, cb); n++; }
      if (kind === 'floor') { const L = C.lots[(i * 7 + 3) % C.lots.length]; if (L.lot.b.floors < 2 || !C.enterLot(L)) continue;
        W.cam.yaw = i * 2.1; W.keys.add('KeyW'); W.step(20 + (i * 13) % 40, 1 / 30, false); W.keys.clear();                    // stand somewhere on the floor
        const b = where(), cb = camAt(); W.stairs(1); if (W.inside?.f !== 1) continue; check('floor', b, cb); n++; }
      if (kind === 'dismount') { const v = C.bikes.concat(C.cars)[i % (C.bikes.length + C.cars.length)]; if (!v) continue; W.teleport(v.x + 0.9, v.z + 0.4); W.step(3, 1 / 30, false);
        const b0 = where(), c0 = camAt(); if (!W.mount()) continue; W.step(1, 1 / 30, false); out.mount.push({ jump: +b0.distanceTo(where()).toFixed(2), cam: +c0.distanceTo(W.camera.position).toFixed(2) });
        W.cam.yaw = i; W.keys.add('KeyW'); W.step(30 + (i * 11) % 60, 1 / 30, false); W.keys.clear(); W.keys.add('Space'); W.step(60, 1 / 30, false); W.keys.clear();
        const b = where(), cb = camAt(); W.use(); if (W.ride) continue; check('dismount', b, cb); n++; }
    }
    LAND.n = n; LAND.k = k; return n < N && k < N * 4;
  }, EVENTS);
  while (await batch()) console.log(`  landing: ${await page.evaluate(() => LAND.n)} events`);
  const res = await page.evaluate(() => LAND.out);
  await page.close();
  const all = [...res.door, ...res.floor, ...res.dismount], bad = all.filter(r => r.bad);
  const tele = rows => ({ n: rows.length, jumpOver05: rows.filter(r => r.jump > 0.5).length, medJump: rows.map(r => r.jump).sort((a, b) => a - b)[rows.length >> 1] ?? 0, camOver1: rows.filter(r => r.cam > 1).length, medCam: rows.map(r => r.cam).sort((a, b) => a - b)[rows.length >> 1] ?? 0 });
  R.landing = { events: all.length, inside: bad.length, door: res.door.filter(r => r.bad).length + '/' + res.door.length, floor: res.floor.filter(r => r.bad).length + '/' + res.floor.length, dismount: res.dismount.filter(r => r.bad).length + '/' + res.dismount.length, examples: bad.slice(0, 6) };
  R.teleports = { door: tele(res.door), floor: tele(res.floor), mount: tele(res.mount), dismount: tele(res.dismount) };
}

async function far(ctx, R) {
  const { page } = await boot(ctx);
  R.far = await page.evaluate(() => {
    const W = world, rows = []; let streets = 0;
    for (let r = 0; r < 12 && streets < 20; r++) for (let i = -r; i <= r && streets < 20; i++) for (let j = -r; j <= r && streets < 20; j++) {
      if (Math.max(Math.abs(i), Math.abs(j)) !== r) continue; const p = W.plan(i, j); if (p.zone !== 'city' || !p.st?.lots) continue; streets++;
      for (const lot of p.st.lots) {                        // the same base as citygen.js buildCityFar
        const y0 = 0.15 + (lot.y || 0), cx = p.x + lot.x, cz = p.z + lot.z, hw = lot.w / 2 - 0.3, hd = lot.d / 2 - 0.3;   // corners 0.3 m in: not the kerb beside it
        const g = [[0, 0], [-hw, -hd], [hw, -hd], [-hw, hd], [hw, hd]].map(([a, b]) => W.groundAt(cx + a, cz + b));
        rows.push({ gap: y0 - Math.min(...g), sunk: Math.max(...g) - y0, x: +cx.toFixed(1), z: +cz.toFixed(1) });
      }
    }
    const f = rows.filter(r => r.gap > 0.1), s = rows.filter(r => r.sunk > 0.1);
    return { streets, buildings: rows.length, floating: f.length, sunk: s.length, worstGap: +Math.max(0, ...rows.map(r => r.gap)).toFixed(2), worstSunk: +Math.max(0, ...rows.map(r => r.sunk)).toFixed(2), examples: f.concat(s).slice(0, 5) };
  });
  await page.close();
}

async function hud(ctx, R) {
  R.hud = [];
  for (const [w, h, name] of [[1280, 720, '1280x720'], [1920, 1080, '1920x1080'], [2560, 1440, '2560x1440'], [375, 812, 'phone-375']]) {
    const { page } = await boot(ctx, w, h);
    const states = {};
    for (const st of ['street', 'keys', 'map', 'inside']) {
      await page.evaluate(st => {
        document.querySelectorAll('.card.keys,.card.map').forEach(e => { e.hidden = true; });
        if (st === 'keys') document.querySelector('.card.keys').hidden = false;
        if (st === 'map') document.querySelector('.card.map').hidden = false;
        if (st === 'inside') C.enterLot(C.lots[0]);
        world.step(3, 1 / 30, true);
      }, st);
      await new Promise(r => setTimeout(r, 800));                                   // let fades finish (a toast is opacity 0 for its first frames)
      states[st] = await page.evaluate(() => {
        const W = innerWidth, H = innerHeight, M = 16, out = [], seen = [];
        const listed = [...document.querySelectorAll('.chrome .pill, .chrome .sign, .card, .prompt, .toast, .keysbtn')];
        // plus anything else floating over the game (the goal pill, the fps line ...) that is not a full-width holder
        for (const e of document.body.querySelectorAll('*')) { if (e.id === 'c' || e.classList.contains('fps') || e.closest('#curtain') || listed.includes(e) || listed.some(l => l.contains(e))) continue; const cs = getComputedStyle(e); if (cs.position !== 'fixed' && cs.position !== 'absolute') continue; const r = e.getBoundingClientRect(); if (r.width < W * 0.9 && r.height < H * 0.9 && e.textContent.trim()) listed.push(e); }
        for (const e of listed) {
          if (e.hidden || e.closest('[hidden]')) continue; const cs = getComputedStyle(e); if (cs.display === 'none' || cs.visibility === 'hidden' || +cs.opacity === 0) continue;
          const r = e.getBoundingClientRect(); if (r.width < 2 || r.height < 2) continue;
          const cut = r.left < 0 || r.top < 0 || r.right > W || r.bottom > H, unsafe = r.left < M || r.top < M || r.right > W - M || r.bottom > H - M;
          const el = e.className.split(' ').filter(c => c && c !== 'on').slice(-1)[0] || e.tagName.toLowerCase();
          if (cut || unsafe) out.push({ el, cut, box: [Math.round(r.left), Math.round(r.top), Math.round(r.right), Math.round(r.bottom)] });
          if (!seen.some(s => s.e === e || s.e.contains(e) || e.contains(s.e))) seen.push({ e, el, r });
        }
        // panels drawn over each other (a few px of touching allowed)
        for (let i = 0; i < seen.length; i++) for (let j = i + 1; j < seen.length; j++) { const a = seen[i].r, b = seen[j].r;
          if (Math.min(a.right, b.right) - Math.max(a.left, b.left) > 3 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 3) out.push({ el: seen[i].el + ' over ' + seen[j].el, cut: false, overlap: true }); }
        return out;
      });
      if (st === 'inside' || st === 'street') await shot(page, `hud-${name}-${st}`);
    }
    const all = Object.values(states).flat(); R.hud.push({ size: name, past: all.filter(x => !x.overlap).length, cut: all.filter(x => x.cut).length, overlaps: all.filter(x => x.overlap).length, states });
    await page.close();
  }
}

// the owner's five shots, rebuilt: a picture + the check that names the fault
async function shots(ctx, R) {
  const { page } = await boot(ctx, 1280, 720);
  R.shots = [];
  // 1. dollhouse: upstairs in a block, the camera forced high and far (enter() sets want 9, pitch >= 0.95)
  const s1 = await page.evaluate(() => { const L = C.lots.find(l => l.lot.b.floors >= 3) || C.lots[0]; C.enterLot(L); world.stairs(1); world.step(60, 1 / 30, false);
    return { want: world.cam.want, pitch: +world.cam.pitch.toFixed(2), floors: L.lot.b.floors }; });
  R.shots.push({ shot: 1, what: 'dollhouse view indoors', file: await shot(page, 'shot1-dollhouse'), fails: s1.want > 6 || s1.pitch > 0.7, why: `indoor camera ${s1.want} m out at pitch ${s1.pitch} rad (a game holds ~3-4 m, near level)` });
  // 2. sofa: floor changes until one lands inside furniture (the stairs keep his x, z)
  const s2 = await page.evaluate(() => { const W = world;
    for (let i = 0; i < 120; i++) { const L = C.lots[(i * 5) % C.lots.length]; if (L.lot.b.floors < 2 || !C.enterLot(L)) continue; W.cam.yaw = i * 1.7; W.keys.add('KeyW'); W.step(15 + i % 50, 1 / 30, false); W.keys.clear(); W.stairs(1); if (W.inside?.f !== 1) continue; W.step(1, 1 / 30, false);
      const ps = P.points(), list = P.meshes(ps.hips, 2.5), d = Math.max(P.depth(ps.hips, list), P.depth(ps.soleL, list), P.depth(ps.soleR, list)); if (d > 0.03) { W.cam.want = 4; W.cam.pitch = 0.45; return { tries: i + 1, d: +d.toFixed(2) }; } }
    return { tries: 120, d: 0 }; });
  R.shots.push({ shot: 2, what: 'standing inside furniture after a floor change', file: await shot(page, 'shot2-sofa'), fails: s2.d > 0.03, why: s2.d ? `landed ${s2.d} m inside furniture after ${s2.tries} floor changes` : `no case found in ${s2.tries} floor changes` });
  // 3. stairs: walk into the stairwell; the stairs are drawn but the floor stays flat
  const s3 = await page.evaluate(() => { const W = world; let worst = 0, at = null;
    for (const L of C.lots) { const c = C.flightOf(L); if (!c || !C.enterLot(L)) continue;
      for (let s = 0; s < 40; s++) { W.cam.yaw = Math.atan2(-(c.x - W.H.pos.x), -(c.z - W.H.pos.z)); W.keys.add('KeyW'); W.step(3, 1 / 30, false); W.keys.clear();
        const ps = P.points(), list = P.meshes(ps.hips, 2.5); for (const k of ['soleL', 'soleR', 'kneeL', 'kneeR', 'hips']) { const d = P.depth(ps[k], list); if (d > worst) { worst = d; at = k; } } }
      if (worst > 0.03) { W.cam.want = 3.2; W.cam.pitch = 0.85; W.cam.yaw = L.lot.ry ? Math.PI : 0; return { d: +worst.toFixed(2), at }; } }
    return { d: +worst.toFixed(2), at }; });
  R.shots.push({ shot: 3, what: 'sunk into the stairs', file: await shot(page, 'shot3-stairs'), fails: s3.d > 0.03, why: `his ${s3.at} ${s3.d} m inside the drawn stairs` });
  // 4. motorbike: the rider's hands against the bars and feet against the ground and the bike
  const s4 = await page.evaluate(() => { const W = world, T = W.THREE; const v = C.bikes.find(b => b.plan.kind === 'motorbike') || C.bikes[0]; if (!v) return null;
    W.teleport(v.x + 0.9, v.z + 0.4); W.step(3, 1 / 30, false); if (!W.mount()) return null; W.keys.add('KeyW'); W.step(40, 1 / 30, false); W.keys.clear(); W.step(20, 1 / 30, false);
    W.scene.updateMatrixWorld(); const ps = P.points(), bar = new T.Box3(); for (const s of W.ride.live.steer) bar.expandByObject(s);
    const hand = bar.isEmpty() ? null : Math.max(bar.distanceToPoint(ps.handL), bar.distanceToPoint(ps.handR));
    const list = P.meshes(ps.hips, 2.5); let pen = 0, at = ''; for (const k of ['soleL', 'soleR', 'kneeL', 'kneeR', 'hips']) { const d = P.depth(ps[k], list); if (d > pen) { pen = d; at = k; } }
    const g = W.ride.live.g.position, foot = Math.min(ps.soleL.y, ps.soleR.y) - W.groundAt(g.x, g.z);
    W.cam.yaw = W.ride.h + Math.PI / 2; W.cam.want = 3.5;
    return { kind: W.ride.live.ride, hand: hand == null ? null : +hand.toFixed(2), pen: +pen.toFixed(2), at, foot: +foot.toFixed(2) }; });
  R.shots.push({ shot: 4, what: 'motorbike rider pose', file: await shot(page, 'shot4-bike'), fails: !s4 || s4.hand == null || s4.hand > 0.1 || s4.pen > 0.03 || s4.foot < -0.03,
    why: s4 ? `${s4.kind}: hands ${s4.hand ?? '?'} m off the bars, ${s4.at || 'body'} ${s4.pen} m inside the bike, lowest sole ${s4.foot} m off the ground` : 'no bike found' });
  // 5. crawl through the kerb
  const s5 = await page.evaluate(() => { const W = world, p = C.city[0]; W.teleport(p.x - 6, p.z + p.st.road / 2 + 1.0); W.crawl(true); W.cam.yaw = 0; let worst = 0, at = '';
    for (let s = 0; s < 50; s++) { W.keys.add('KeyW'); W.step(3, 1 / 30, false); W.keys.clear(); const ps = P.points(), list = P.meshes(ps.hips, 2.5); for (const k of ['handL', 'handR', 'kneeL', 'kneeR', 'soleL', 'soleR']) { const d = P.depth(ps[k], list); if (d > worst) { worst = d; at = k; } } if (worst > 0.05 && s > 5) break; }
    W.keys.clear(); W.cam.yaw = Math.PI - 0.6; W.cam.want = 3; W.cam.pitch = 0.3; return { d: +worst.toFixed(2), at }; });
  R.shots.push({ shot: 5, what: 'crawling through the kerb', file: await shot(page, 'shot5-kerb'), fails: s5.d > 0.03, why: `his ${s5.at} ${s5.d} m inside the kerb or ground` });
  await page.evaluate(() => world.crawl(false));
  await page.close();
}


// R2 probes (plan 11 Block R2): console errors and JS heap over a long walk, drift while standing still, and indoor
// pictures at noon and at night looking at a window (windows, void, indoor light are judged from the pictures)
async function r2(ctx, R) {
  const { page, errors } = await boot(ctx); const cons = [];
  page.on('console', m => { if (m.type() === 'error') cons.push(m.text().slice(0, 200)); });
  const heap = () => page.evaluate(() => (performance.memory?.usedJSHeapSize || 0) / 1e6);
  const out = { heapMB: [] }; out.heapMB.push(+(await heap()).toFixed(1));
  let k = 0;
  while (await page.evaluate(m => P.t < m * 60, MINUTES)) {
    await page.evaluate(k => { const leg = C.order[k % C.order.length]; C.legs[leg](Math.floor(k / C.order.length) * 3 + k); world.step(30, 1 / 30, true); }, k); k++;
    if (k % 7 === 0) { await page.evaluate(() => window.gc?.()); out.heapMB.push(+(await heap()).toFixed(1)); console.log(`  r2: ${k} legs, heap ${out.heapMB.at(-1)} MB`); }
  }
  out.still = await page.evaluate(() => { const W = world, res = [];
    for (const [name, put] of [['street', () => { const p = C.city[0]; W.teleport(p.x, p.z + p.st.road / 2 + 1.4); }], ['hill', () => { const p = C.wild[0]; if (p) W.teleport(p.x + 3, p.z); }]]) {
      put(); W.keys.clear(); W.step(60, 1 / 30, false); const a = W.H.pos.clone(), y0 = W.H.yaw; let m = 0;
      for (let i = 0; i < 300; i++) { W.step(1, 1 / 30, false); m = Math.max(m, W.H.pos.distanceTo(a)); }
      res.push({ where: name, driftMm: +(m * 1000).toFixed(1), yawDrift: +Math.abs(W.H.yaw - y0).toFixed(4) }); }
    return res; });
  for (const [h, name] of [[12, 'r2-indoor-noon'], [21.5, 'r2-indoor-night']]) {
    await page.evaluate(h => { const W = world; W.setHour(h); const L = C.lots.find(l => l.lot.b.floors >= 3) || C.lots[0]; C.enterLot(L); W.stairs(1); W.step(30, 1 / 30, false); W.cam.yaw = L.lot.ry ? 0 : Math.PI; W.cam.want = 3.5; W.cam.pitch = 0.35; }, h);
    await shot(page, name);
  }
  out.errors = [...new Set([...errors, ...cons])].slice(0, 20); out.legs = k; out.simS = await page.evaluate(() => Math.round(P.t));
  R.r2 = out; await page.close();
}

// ------------------------------------------------------------------------------------------------ main
const JSONF = path.join(DIR, `baseline${SEED ? '-' + SEED : ''}.json`), OLD = ONLY.length && fs.existsSync(JSONF) ? JSON.parse(fs.readFileSync(JSONF, 'utf8')) : {};   // --only keeps the other sections
const ctx = await start(), T = reporter('parity-baseline'), R = { ...OLD, when: new Date().toISOString(), seed: SEED || 'default', minutes: MINUTES };
try {
  for (const [k, fn] of [['far', far], ['hud', hud], ['shots', shots], ['landing', landing], ['body', body], ['r2', r2]]) {
    if (!on(k)) continue; const t0 = Date.now(); T.section(k); await fn(ctx, R); console.log(`${k}: ${Math.round((Date.now() - t0) / 1000)} s`);
    fs.mkdirSync(DIR, { recursive: true }); fs.writeFileSync(path.join(DIR, `baseline${SEED ? '-' + SEED : ''}.json`), JSON.stringify(R, null, 1));
    console.log(JSON.stringify(R[k] ?? (k === 'landing' ? { landing: R.landing, teleports: R.teleports } : k === 'body' ? { body: R.body, camera: R.camera } : null), null, 1).slice(0, 3000));
  }
  fs.mkdirSync(DIR, { recursive: true }); fs.writeFileSync(path.join(DIR, `baseline${SEED ? '-' + SEED : ''}.json`), JSON.stringify(R, null, 1));
  console.log('\nwritten', path.join(DIR, `baseline${SEED ? '-' + SEED : ''}.json`));
  T.ok('baseline', 'recorded'); T.finish();
} finally { await ctx.close(); }
process.exit(0);
