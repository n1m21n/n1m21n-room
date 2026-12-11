// Record the man or the snake alone, for compositing over real footage. Everything else in the scene is hidden and each frame
// is rendered twice (black, then white background) so the comp can pull an exact alpha: a = 1 - (white - black).
//   node promo/record_matte.mjs <spec.json> <outdir> [--only=a,b] [--first]
// shot: { name, frames, subject: 'man'|'snake', at:[x,z,heading], walk:{to:[x,z], loopFrom:[x,z], loopAt:z}, act, pre,
//         cam: { bone, lift, off0, off1, fov, rel: 'man'|'snakehead'|'world' } }
import puppeteer from 'puppeteer-core';
import { createServer } from 'vite';
import fs from 'node:fs';
import path from 'node:path';
const ROOT = path.resolve(import.meta.dirname, '..');
const [specPath, outDir] = process.argv.slice(2).filter(a => !a.startsWith('--'));
const flag = k => process.argv.find(a => a.startsWith('--' + k));
const only = (flag('only') || '').split('=')[1]?.split(',').filter(Boolean) || [];
const spec = JSON.parse(fs.readFileSync(specPath, 'utf8'));
const W = spec.w || 1080, H = spec.h || 1080, FPS = spec.fps || 24;
const server = await createServer({ root: ROOT, server: { port: 5193, host: '127.0.0.1' }, logLevel: 'error' });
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
await page.goto(url + '/', { waitUntil: 'domcontentloaded' });
await page.waitForFunction(() => window.dev && !document.getElementById('enter')?.disabled, { timeout: 120000 });
await page.click('#enter'); await new Promise(r => setTimeout(r, 2500));
await page.evaluate(() => { window.__vclock.on(); const d = window.dev; d.director.off = true; d.routine.hold(1e7); });

for (const shot of spec.shots) {
  if (only.length && !only.includes(shot.name)) continue;
  const dir = path.join(outDir, shot.name); fs.mkdirSync(dir, { recursive: true });
  const n = flag('first') ? 1 : shot.frames;
  await page.evaluate(async (s, FPS) => {
    const d = window.dev, P = d.player, step = () => window.__vclock.step(1000 / FPS);
    d.routine.hold(1e7); d.director.off = true;
    if (P.st.seated) { P.stand(); for (let i = 0; i < 12; i++) step(); }
    P.cancelAuto(); P.keys.clear();
    if (s.at) { P.pos.set(s.at[0], 0, s.at[1]); d.man.root.position.set(s.at[0], 0, s.at[1]); P.st.heading = s.at[2] ?? 0; P.st.speed = 0; }
    if (s.act) { const st = d.stations.find(x => x.seat?.act === s.act); if (st) P.sit(st.seat); }
    if (s.walk) P.goTo(s.walk.to[0], s.walk.to[1], {});
    d.snake.nap(false);
    if (s.straightSnake && !d.snake.__straight) {      // a straight slither up +z instead of its curved floor loop (same tube maths as snake.js)
      const sn = d.snake, body = sn.group.children[0], geo = body.geometry, pos = geo.attributes.position.array, head = sn.head, V = d.THREE.Vector3;
      const N = 44, S = 10, LEN = s.snakeLen ?? 1.55, R0 = s.snakeR ?? 0.062, AMP = s.snakeAmp ?? 0.09, P = Array.from({ length: N }, () => new V()), T = new V(), side = new V(), up = new V(), Y = new V(0, 1, 0), tmp = new V();
      let z = 0;
      sn.__straight = true; if (s.snakeHead) head.scale.multiplyScalar(s.snakeHead);
      sn.update = (dt, t) => {
        z += s.straightSnake * dt; const phase = z * 12.5 / LEN;      // the S-wave stays put on the ground; the body slides through it
        for (let i = 0; i < N; i++) { const u = i / (N - 1); const r = R0 * (u < 0.1 ? 0.8 + u * 2 : 1 - Math.pow((u - 0.1) / 0.9, 1.6) * 0.92);
          P[i].set(Math.sin(u * 12.5 - phase) * AMP * Math.min(1, u * 4), r + (u < 0.06 ? 0.03 : 0), z - u * LEN); P[i].w = r; }
        for (let i = 0; i < N; i++) { T.subVectors(P[Math.max(0, i - 1)], P[Math.min(N - 1, i + 1)]).normalize(); side.crossVectors(T, Y).normalize(); up.crossVectors(side, T).normalize();
          for (let k = 0; k < S; k++) { const a = k / S * Math.PI * 2; tmp.copy(P[i]).addScaledVector(side, Math.cos(a) * P[i].w).addScaledVector(up, Math.sin(a) * P[i].w); pos.set([tmp.x, tmp.y, tmp.z], (i * S + k) * 3); } }
        geo.attributes.position.needsUpdate = true; geo.computeVertexNormals(); geo.computeBoundingSphere();
        T.subVectors(P[0], P[2]).normalize(); head.position.copy(P[0]).addScaledVector(T, 0.06); head.lookAt(tmp.copy(head.position).add(T));
        const tongue = head.children[head.children.length - 1]; tongue.visible = Math.sin(t * 5) > 0.55;
      };
    }
    for (let i = 0; i < (s.pre ?? 2) * FPS; i++) { step(); window.__loopWalk?.(s); }
    window.__shot = { s, tgt: null };
  }, shot, FPS);
  await page.evaluate(() => {
    window.__loopWalk = s => {           // keep him walking forever: before he arrives, step him back along the same line
      const d = window.dev, P = d.player, w = s.walk; if (!w?.loopAt) return;
      const along = w.to[1] > w.loopFrom[1] ? P.pos.z > w.loopAt : P.pos.z < w.loopAt;
      if (along) { const dz = w.loopFrom[1] - P.pos.z, dx = w.loopFrom[0] - P.pos.x; P.pos.x += dx; P.pos.z += dz; d.man.root.position.x += dx; d.man.root.position.z += dz; P.goTo(w.to[0], w.to[1], {}); }
    };
  });
  for (let f = 0; f < n; f++) {
    const data = await page.evaluate((FPS, f, n) => {
      const d = window.dev, THREE = d.THREE, V = THREE.Vector3, S = window.__shot, s = S.s, cam = d.camera;
      window.__vclock.step(1000 / FPS); window.__loopWalk(s);
      const u = n > 1 ? f / (n - 1) : 0, e = u * u * (3 - 2 * u), L = (a, b) => (b ? a.map((x, i) => x + (b[i] - x) * e) : a);
      const c = s.cam; d.man.root.updateMatrixWorld(true); d.snake.group.updateMatrixWorld(true);
      const B = n => n === 'snake' ? d.snake.head.getWorldPosition(new V()) : d.man.bones[n].getWorldPosition(new V());
      if (c.track) {                        // matched camera: the trail footage's camera (height, pitch, lens), a fixed distance behind the subject's ground point
        const T = c.track, gp = s.subject === 'man' ? d.player.pos.clone() : d.snake.head.getWorldPosition(new V());
        const fw = s.subject === 'man' ? new V(s.walk.to[0] - s.at[0], 0, s.walk.to[1] - s.at[1]) : new V(0, 0, 1).applyQuaternion(d.snake.group.getWorldQuaternion(new THREE.Quaternion()));
        fw.y = 0; fw.normalize(); S.fw = S.fw || fw.clone(); S.g = gp;
        cam.position.set(S.g.x - S.fw.x * T.Z, T.h, S.g.z - S.fw.z * T.Z);
        cam.lookAt(cam.position.clone().add(S.fw.clone().multiplyScalar(10)).add(new V(0, -10 * Math.tan(T.pitch * Math.PI / 180), 0)));
        cam.fov = T.fov; cam.aspect = s.w && s.h ? s.w / s.h : cam.aspect;
      }
      const raw = B(c.bone).add(new V(...(c.lift || [0, 0, 0])));
      S.tgt = S.tgt ? S.tgt.lerp(raw, c.lag ?? 0.35) : raw;
      let q = new THREE.Quaternion();
      if (c.rel === 'man') q = d.man.root.getWorldQuaternion(q);
      if (c.rel === 'snakehead') { const fw = new V(0, 0, 1).applyQuaternion(d.snake.head.getWorldQuaternion(new THREE.Quaternion())); fw.y = 0; fw.normalize();
        const yaw = Math.atan2(fw.x, fw.z); S.yaw = S.yaw == null ? yaw : S.yaw + Math.atan2(Math.sin(yaw - S.yaw), Math.cos(yaw - S.yaw)) * 0.08; q.setFromAxisAngle(new V(0, 1, 0), S.yaw); }
      const aim = S.tgt.clone().add(new V(...(c.aim || [0, 0, 0])).applyQuaternion(q));
      if (!c.track) { cam.position.copy(new V(...L(c.off0, c.off1)).applyQuaternion(q).add(aim)); cam.lookAt(aim); cam.fov = c.fov ?? 40; }
      cam.clearViewOffset?.(); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
      // hide everything but the subject (re-applied every frame: the room toggles its own visibility)
      const keep = s.subject === 'man' ? [d.man.root] : [d.snake.group];
      const inKeep = o => { for (let p = o; p; p = p.parent) { if (keep.includes(p)) return true; } return false; };
      d.scene.traverse(o => { if ((o.isMesh || o.isSprite || o.isLine || o.isPoints) && !inKeep(o)) o.visible = false; });
      d.snake.bed.visible = false;
      // the compositor lays the fill plate over 'paper' by the fill's alpha: render on black paper, then white paper
      if (!window.__compMat) { const R = d.renderer, orig = R.render.bind(R);
        R.render = (sc, ca) => { sc.traverse?.(o => { if (o.material?.uniforms?.uPaper) window.__compMat = o.material; }); return orig(sc, ca); }; d.render(); }
      const U = window.__compMat.uniforms, paper = U.uPaper.value.clone(), grain = U.uGrain.value, cov = U.uCoverage.value;
      const bg = d.scene.background, out = []; d.scene.background = null; U.uGrain.value = 0;
      for (const col of [0x000000, 0xffffff]) { U.uPaper.value.set(col); d.render(); out.push(d.renderer.domElement.toDataURL('image/png')); }
      d.scene.background = bg; U.uPaper.value.copy(paper); U.uGrain.value = grain;
      out.push(JSON.stringify({ man: d.player.pos.toArray().map(x => +x.toFixed(2)), speed: +d.player.st.speed?.toFixed?.(2), snake: d.snake.head.getWorldPosition(new V()).toArray().map(x => +x.toFixed(2)), grp: !!d.snake.group }));
      return out;
    }, FPS, f, n);
    fs.writeFileSync(path.join(dir, String(f).padStart(4, '0') + '_k.png'), Buffer.from(data[0].split(',')[1], 'base64'));
    fs.writeFileSync(path.join(dir, String(f).padStart(4, '0') + '_w.png'), Buffer.from(data[1].split(',')[1], 'base64'));
    if (f === 0 || f === n - 1) console.log(shot.name, f, data[2]);
  }
  console.log('shot', shot.name, n);
}
await browser.close(); await server.close();
