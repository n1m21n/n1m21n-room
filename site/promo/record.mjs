// Record scripted shots of the live room, frame-exact: the page runs on a virtual clock (rAF and performance.now stepped by 1/fps),
// his routine is held, the auto-director is off, and each shot sets him up (sit at an act / walk a path) and moves the camera.
//   node promo/record.mjs <shots.json> <outdir> [--only=a,b] [--first]   (--first: one frame per shot, for a contact sheet)
import puppeteer from 'puppeteer-core';
import { createServer } from 'vite';
import fs from 'node:fs';
import path from 'node:path';
const ROOT = path.resolve(import.meta.dirname, '..');
const [specPath, outDir] = process.argv.slice(2).filter(a => !a.startsWith('--'));
const flag = k => process.argv.find(a => a.startsWith('--' + k));
const only = (flag('only') || '').split('=')[1]?.split(',').filter(Boolean) || [];
const spec = JSON.parse(fs.readFileSync(specPath, 'utf8'));
const W = spec.w || 1080, H = spec.h || 810, FPS = spec.fps || 24;
const server = await createServer({ root: ROOT, server: { port: 5192, host: '127.0.0.1' }, logLevel: 'error' });
await server.listen(); const url = server.resolvedUrls.local[0].replace(/\/$/, '');
const browser = await puppeteer.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, protocolTimeout: 900000,
  args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--mute-audio'] });
const page = await browser.newPage();
page.on('pageerror', e => console.log('page error:', e.message));
await page.evaluateOnNewDocument(() => {
  const realRaf = window.requestAnimationFrame.bind(window), realNow = performance.now.bind(performance);
  let q = [], vt = null;
  window.__vclock = { on(t0) { vt = t0 ?? realNow(); }, step(ms) { vt += ms; const run = q; q = []; for (const f of run) f(vt); }, get t() { return vt; } };
  window.requestAnimationFrame = f => { if (vt === null) return realRaf(f); q.push(f); return q.length; };
  performance.now = () => (vt === null ? realNow() : vt);
});
await page.setViewport({ width: W, height: H, deviceScaleFactor: 1 });
await page.goto(url + '/' + (spec.query || ''), { waitUntil: 'domcontentloaded' });
await page.waitForFunction(() => window.dev && !document.getElementById('enter')?.disabled, { timeout: 120000 });
await page.click('#enter'); await new Promise(r => setTimeout(r, 2500));
await page.evaluate(() => { window.__vclock.on(); const d = window.dev; d.director.off = true; d.routine.hold(1e7); });

for (const shot of spec.shots) {
  if (only.length && !only.includes(shot.name)) continue;
  const dir = path.join(outDir, shot.name); fs.mkdirSync(dir, { recursive: true });
  const n = flag('first') ? 1 : shot.frames;
  // setup: place him, run the pre-roll
  await page.evaluate(async (s, FPS) => {
    const d = window.dev, P = d.player, V = d.THREE.Vector3, step = () => window.__vclock.step(1000 / FPS);
    d.routine.hold(1e7); d.director.off = true;
    if (s.sky) d.sky(s.sky);
    if (P.st.seated) { P.stand(); for (let i = 0; i < 12; i++) step(); }
    P.cancelAuto(); P.keys.clear();
    if (s.at) { P.pos.set(s.at[0], 0, s.at[1]); d.man.root.position.set(s.at[0], 0, s.at[1]); P.st.heading = s.at[2] ?? 0; P.st.speed = 0; }
    if (s.act) {
      const st = d.stations.find(x => x.seat?.act === s.act);
      if (st) { if (s.act === 'read') d.reading.READ.book ||= { title: 'naraka' }; P.sit(st.seat); }
    }
    if (s.walk) P.goTo(s.walk[0], s.walk[1], {});
    if (s.snakeNap != null) d.snake.nap(s.snakeNap);
    if (s.beat) d.beats.force(s.beat, 0.5);
    for (let i = 0; i < (s.pre ?? 3) * FPS; i++) step();
    window.__shot = { s, k: 0, tgt: null };
  }, shot, FPS);
  for (let f = 0; f < n; f++) {
    const data = await page.evaluate((FPS, f, n) => {
      const d = window.dev, THREE = d.THREE, V = THREE.Vector3, S = window.__shot, s = S.s, cam = d.camera;
      window.__vclock.step(1000 / FPS);
      if (s.spin) d.scene.traverse(o => { if (o.userData?.spin) o.userData.spin.rotation.y = (window.__vclock.t / 1000) * 3.5; });
      const u = n > 1 ? f / (n - 1) : 0, e = s.ease === 'linear' ? u : s.ease === 'in' ? u * u * u : s.ease === 'snap' ? 1 - Math.pow(1 - u, 4) : u * u * (3 - 2 * u);
      const L = (a, b) => (b ? a.map((x, i) => x + (b[i] - x) * e) : a);
      const c = s.cam;
      d.man.root.updateMatrixWorld(true);
      if (c.bone) {
        const B = n => (n === 'hands' ? d.man.bones.handL.getWorldPosition(new V()).add(d.man.bones.handR.getWorldPosition(new V())).multiplyScalar(0.5)
          : n === 'snake' ? d.snake.head.getWorldPosition(new V()) : d.man.bones[n].getWorldPosition(new V()));
        const raw = B(c.bone).add(new V(...(c.lift || [0, 0, 0])));
        S.tgt = S.tgt ? S.tgt.lerp(raw, c.lag ?? 0.35) : raw;              // a little lag: the camera operator follows, not the bone
        const q = c.world ? new THREE.Quaternion() : d.man.root.getWorldQuaternion(new THREE.Quaternion());
        cam.position.copy(new V(...L(c.off0, c.off1)).applyQuaternion(q).add(S.tgt));
        cam.lookAt(S.tgt);
      } else { cam.position.set(...L(c.pos0, c.pos1)); cam.lookAt(new V(...L(c.look0, c.look1))); }
      if (c.roll0 != null) cam.rotateZ(c.roll0 + ((c.roll1 ?? c.roll0) - c.roll0) * e);
      cam.fov = L([c.fov0 ?? 45], c.fov1 != null ? [c.fov1] : null)[0]; cam.clearViewOffset?.(); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
      d.render();
      return d.renderer.domElement.toDataURL('image/jpeg', 0.95);
    }, FPS, f, n);
    fs.writeFileSync(path.join(dir, String(f).padStart(4, '0') + '.jpg'), Buffer.from(data.split(',')[1], 'base64'));
  }
  console.log('shot', shot.name, n);
}
await browser.close(); await server.close();
