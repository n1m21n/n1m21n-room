// Plan 11 P1.5 (ledger D7.01, D7.02): furniture is solid and he sits on it. For street seats (benches, tea stand bench
// and stools, the platform's edge), seats indoors (chairs, sofas, armchairs, dining chairs) and a kerb: stand a step
// away, press E (sit), wait, check, then get up. Pass per seat:
//   sits       seated (k = 1) on the seat he was next to
//   hips       his hips within 6 cm of the seat top + 10 cm
//   inside     no sole, knee or the hips more than 3 cm inside a drawn mesh while seated or after getting up
//   steps      no frame moves him more than 0.4 m (no teleport), sitting down or getting up
//   free       he ends up standing on free floor (no collision box around his body)
//   rests      energy goes up while he sits (the 'sit' act in the sim's table)
// Pictures of the first seats of each kind go to build-cache/review/parity/p1/sit-*.png.
//   node tests/parity/sit.mjs [--n=6]
import { start } from '../lib/harness.mjs';
import { installParity } from './probe.mjs';
import fs from 'node:fs';
import path from 'node:path';
const N = +(process.argv.find(a => a.startsWith('--n='))?.slice(4) || 6);
const DIR = path.resolve(import.meta.dirname, '../../../build-cache/review/parity/p1');
fs.mkdirSync(DIR, { recursive: true });
const ctx = await start(); const page = await ctx.browser.newPage(), errors = [];
page.on('pageerror', e => errors.push(String(e.message || e).slice(0, 200)));
await page.setViewport({ width: 960, height: 600, deviceScaleFactor: 1 });
await page.goto(ctx.url + '/world.html?test=1&manual=1&hour=10&dpr=1&x=0&z=4.2', { waitUntil: 'domcontentloaded' });
await page.waitForFunction(() => window.world?.ready, { timeout: 180000 });
await page.evaluate(installParity); await page.evaluate(() => P.calibrate());
// let the streets round the start build (they stream in a few per frame)
await page.evaluate(() => { const W = world; for (let i = 0; i < 900; i++) { W.step(1, 1 / 30, false); let n = 0; for (const c of W.chunks.values()) if (c.lod === 'full' && c.g) n++; if (n >= 9 && W.solids3d.sets.size >= 9) break; } });

// one seat: stand 1 m in front (or at a kerb), sit, check, get up, check
await page.evaluate(() => {
  const W = world;
  window.trySeat = (q, label) => {
    const r = { label, maxStep: 0 }; let last = W.H.pos.clone();
    const st = (n, keysOn = []) => { for (let i = 0; i < n; i++) { W.keys.clear(); keysOn.forEach(k => W.keys.add(k)); W.step(1, 1 / 30, false); const m = W.H.pos.distanceTo(last); if (m > r.maxStep) r.maxStep = +m.toFixed(3); last = W.H.pos.clone(); } W.keys.clear(); };
    const depth = () => { const ps = P.points(), list = P.meshes(ps.hips, 2.5); let d = 0, at = ''; for (const k of ['soleL', 'soleR', 'kneeL', 'kneeR', 'hips']) { const e = P.depth(ps[k], list); if (e > d) { d = e; at = k; } } return { d: +d.toFixed(3), at }; };
    const s = W.sit(); if (!s) { const H = W.H, n = W.solids3d.seat(H.pos.x, H.pos.z, H.pos.y, 1.1), d = q && W.solids3d.down(q.x, q.z, q.y + 0.75, q.y + 0.1);
      r.sits = false; r.why = `no seat offered: ground ${H.onGround} move ${H.move} crawl ${H.crawl} speed ${H.speed.toFixed(2)} y ${H.pos.y.toFixed(2)} seatY ${q?.y.toFixed(2)} dist ${q ? Math.hypot(q.x - H.pos.x, q.z - H.pos.z).toFixed(2) : '-'} near ${!!n} top ${d ? d.y.toFixed(2) : 'none'}`; return r; }
    r.kind = s.kind; r.off = q ? +Math.hypot(s.x - q.x, s.z - q.z).toFixed(2) : 0;
    const e0 = W.life.m.energy; last = W.H.pos.clone();
    st(75);
    r.sits = !!W.H.sit && W.H.sit.k === 1;
    W.scene.updateMatrixWorld(); const hip = W.man.bones.thighL.getWorldPosition(new W.THREE.Vector3()).y;
    r.hips = +(hip - (s.top + 0.1)).toFixed(3);
    r.seated = depth();
    st(240); r.rest = +(W.life.m.energy - e0).toFixed(4);
    r.yaw = s.yaw; r.at = [+s.x.toFixed(2), +s.z.toFixed(2)];
    return r;
  };
  window.getUp = r => {
    let last = W.H.pos.clone();
    W.standUp();
    for (let i = 0; i < 60; i++) { W.step(1, 1 / 30, false); const m = W.H.pos.distanceTo(last); if (m > r.maxStep) r.maxStep = +m.toFixed(3); last = W.H.pos.clone(); }
    r.up = !W.H.sit;
    const ps = P.points(), list = P.meshes(ps.hips, 2.5); let d = 0; for (const k of ['soleL', 'soleR', 'kneeL', 'kneeR', 'hips']) d = Math.max(d, P.depth(ps[k], list)); r.after = +d.toFixed(3);
    const o = { x: 0, z: 0 }; r.free = !W.solids3d.pushFlat(W.H.pos.x, W.H.pos.z, W.H.pos.y + 0.1, W.H.pos.y + 1.7, 0.2, o);
    r.pass = r.sits && Math.abs(r.hips) < 0.06 && r.seated.d <= 0.03 && r.after <= 0.03 && r.maxStep < 0.4 && r.up && r.free && r.rest > 0;
    return r;
  };
  // seats the open world holds right now (street sets), by kind of thing they belong to
  window.streetSeats = () => { const out = []; for (const [k, S] of W.solids3d.sets) if (k !== 'inside' && S.seats) for (let i = 0; i < S.seats.length; i += 4) out.push({ x: S.seats[i], y: S.seats[i + 1], z: S.seats[i + 2], yaw: S.seats[i + 3] }); return out; };
});
const snap = async (name, r) => {
  await page.evaluate(r => { const W = world; W.cam.yaw = r.yaw + 0.7; W.cam.want = W.inside ? 2.6 : 3.2; W.cam.dist = W.cam.want; W.cam.pitch = 0.3; W.step(20, 1 / 30, false); W.step(1, 1 / 30, true); }, r);
  const f = path.join(DIR, `sit-${name}.png`); await page.screenshot({ path: f }); return path.basename(f);
};
const res = [];
// street seats: the nearest few to the start
const seats = await page.evaluate(() => streetSeats().sort((a, b) => Math.hypot(a.x, a.z) - Math.hypot(b.x, b.z)));
let shots = 0; const skipped = [];
for (const q of seats.slice(0, N * 3)) {
  if (res.filter(r => r.where === 'street').length >= N) break;
  const r = await page.evaluate(q => { const W = world, fx = Math.sin(q.yaw), fz = Math.cos(q.yaw), o = { x: 0, z: 0 };
    const spot = [[0.9, 0], [0.5, 0.7], [0.5, -0.7], [1.2, 0]].map(([a, b]) => ({ x: q.x + fx * a + fz * b, z: q.z + fz * a - fx * b })).find(p => !W.solids3d.pushFlat(p.x, p.z, q.y + 0.1, q.y + 1.7, 0.3, o));
    if (!spot) return 'no free spot'; W.teleport(spot.x, spot.z); W.step(4, 1 / 30, false);
    if (Math.abs(W.H.pos.y - q.y) > 0.3) return 'height ' + (W.H.pos.y - q.y).toFixed(2); return trySeat(q, 'street'); }, q);
  if (typeof r === 'string') { skipped.push(r); continue; } r.where = 'street';
  if (r.sits && shots < 3) r.pic = await snap(`street${shots++}`, r);
  res.push(await page.evaluate(r => getUp(r), r));
}
// indoors: enter buildings, try their seats
const lots = await page.evaluate(() => { const out = []; for (const c of world.chunks.values()) if (c.lod === 'full' && c.p.zone === 'city') for (const lot of c.p.st.lots) out.push([c.key ?? null, c.p.x + world.doorOf(lot).x, c.p.z + world.doorOf(lot).z]); return out; });
shots = 0; let lotsTried = 0, lotsIn = 0, lotsSeats = 0;
for (const [, dx, dz] of lots) {
  if (res.filter(r => r.where === 'inside').length >= N) break;
  const list = await page.evaluate((dx, dz) => { const W = world; W.teleport(dx, dz); W.step(3, 1 / 30, false); if (!W.enter()) return null; W.step(5, 1 / 30, false);
    let S = W.solids3d.sets.get('inside'); if (!S?.seats?.length && W.inside.lot.b.floors > 1) { W.stairs(1); W.step(5, 1 / 30, false); S = W.solids3d.sets.get('inside'); }   // homes are upstairs
    if (!S?.seats?.length) return []; const o = []; for (let i = 0; i < S.seats.length; i += 4) o.push({ x: S.seats[i], y: S.seats[i + 1], z: S.seats[i + 2], yaw: S.seats[i + 3] }); return o; }, dx, dz);
  lotsTried++; if (list) lotsIn++; if (!list?.length) continue; lotsSeats++;
  for (const q of list.slice(0, 2)) {
    const r = await page.evaluate(q => { const W = world, fx = Math.sin(q.yaw), fz = Math.cos(q.yaw), o = { x: 0, z: 0 };
      const spot = [[0.9, 0], [0.5, 0.7], [0.5, -0.7], [1.1, 0], [0.3, 0.9], [0.3, -0.9]].map(([a, b]) => ({ x: q.x + fx * a + fz * b, z: q.z + fz * a - fx * b })).find(p => !W.solids3d.pushFlat(p.x, p.z, q.y + 0.1, q.y + 1.7, 0.3, o));
      if (!spot) return 'no free spot'; W.H.pos.set(spot.x, q.y, spot.z); W.step(4, 1 / 30, false); return trySeat(q, 'inside'); }, q);
    if (typeof r === 'string') { skipped.push('inside: ' + r); continue; }
    r.where = 'inside';
    if (r.sits && shots < 3) r.pic = await snap(`inside${shots++}`, r);
    res.push(await page.evaluate(r => getUp(r), r));
  }
  await page.evaluate(() => world.teleport(0, 4.2));
}
// a kerb: on the walk at the kerb's edge, facing the road
const kerb = await page.evaluate(() => { const W = world; for (const c of W.chunks.values()) if (c.lod === 'full' && c.p.zone === 'city' && c.p.st.kind !== 'alley') { W.teleport(c.p.x - 4, c.p.z + c.p.st.road / 2 + 0.3, 0); W.step(10, 1 / 30, false); return trySeat(null, 'kerb'); } return null; });
if (kerb) { kerb.where = 'kerb'; if (kerb.sits) kerb.pic = await snap('kerb', kerb); res.push(await page.evaluate(r => getUp(r), kerb)); }

for (const r of res) console.log(JSON.stringify(r));
console.log('street seats skipped:', skipped.join('; '), `| buildings tried ${lotsTried}, entered ${lotsIn}, with seats ${lotsSeats}`);
const pass = res.filter(r => r.pass).length;
console.log(`sit: ${pass}/${res.length} seats (street ${res.filter(r => r.where === 'street').length}, inside ${res.filter(r => r.where === 'inside').length}, kerb ${res.filter(r => r.where === 'kerb').length}); errors ${errors.length}${errors.length ? ': ' + errors[0] : ''}`);
fs.writeFileSync(path.join(DIR, 'sit.json'), JSON.stringify({ res, errors }, null, 1));
await ctx.close(); process.exit(pass === res.length && res.length ? 0 : 1);
