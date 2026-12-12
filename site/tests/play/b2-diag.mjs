// temporary: why does B2 walk 0.6 m, and what are the A8 camera jumps
import { boot, settle, SPAWN } from './lib.mjs';
const g = await boot('b2-diag', { w: 1180, h: 820, touch: true, query: '&touch=1&onboard=1&lock=1', keepCards: true });
const { page, R } = g, cdp = await page.createCDPSession();
const snap = () => page.evaluate(() => { const w = window.world, H = w.H, s = w.input.S.stick, push = { x: 0, y: 0, z: 0 };
  const hit = w.solids3d.push({ x: H.pos.x, y: H.pos.y + 0.9, z: H.pos.z }, 0.3, push);
  return JSON.stringify({ x: +H.pos.x.toFixed(2), y: +H.pos.y.toFixed(2), z: +H.pos.z.toFixed(2), v: +H.speed.toFixed(2), stick: [+s.x?.toFixed(2), +s.y?.toFixed(2), s.id], sit: !!H.sit, ride: !!w.ride, inside: !!w.inside, go: !!H.go, move: H.move, push: hit ? [+push.x.toFixed(2), +push.z.toFixed(2)] : 0 }); });
const step = n => page.evaluate(n => window.world.step(n, 1 / 30, false), n);
const place = async () => { await page.evaluate((x, z) => { window.world.cam.yaw = Math.PI; window.world.teleport(x, z); }, ...SPAWN); await settle(page); await step(30); };
for (const how of ['stick', 'keys']) {
  await place(); console.log(how, 'start', await snap());
  if (how === 'stick') { await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 200, y: 640, id: 1 }] }); await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: 200, y: 560, id: 1 }] }); }
  else await page.evaluate(() => window.world.input.S.keys.add('KeyW'));
  for (let i = 0; i < 9; i++) { await step(5); console.log(how, (i + 1) * 5, await snap()); }
  if (how === 'stick') await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); else await page.evaluate(() => window.world.input.S.keys.clear());
}
const jumps = await page.evaluate(([sx, sz]) => {
  const w = window.world, I = w.input, cam = w.camera, out = []; let seed = 777; const rnd = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
  let turn = 0;
  for (let k = 0; k < 5; k++) {
    const a = rnd() * 6.283, r = 20 + rnd() * 300; w.teleport(sx + Math.cos(a) * r, sz + Math.sin(a) * r); w.step(60, 1 / 30, false); let last = null, hl = null;
    I.S.keys.clear(); I.S.keys.add('KeyW'); if (k % 2) I.S.keys.add('ShiftLeft');
    for (let f = 0; f < 450; f++) {
      if (f % 60 === 0) turn = (rnd() - 0.5) * 2; if (f % 60 < 12) w.cam.yaw += turn / 12;
      w.step(1, 1 / 30, false); const c = cam.position, h = w.H.pos;
      if (last && f > 5 && c.distanceTo(last) > 1) out.push(JSON.stringify({ k, f, cam: +c.distanceTo(last).toFixed(2), him: +h.distanceTo(hl).toFixed(2), dy: +(h.y - hl.y).toFixed(2), gap: +c.distanceTo(h).toFixed(2), inside: !!w.inside, ride: !!w.ride, v: +w.H.speed.toFixed(1) }));
      last = c.clone(); hl = h.clone();
    }
    I.S.keys.clear();
  }
  return out;
}, SPAWN);
jumps.forEach(j => console.log('jump', j));
R.expect(true, 'diag', 'ran');
process.exit(await g.done() ? 1 : 0);
