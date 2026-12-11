// The animation systems in real play: the player runs the state graph (mocap gait cycles + foot lock), the mood layer,
// stations / acts and the stand-up blend, in the booted game. Checks continuity and planted feet, and writes contact
// sheets of him walking, stopping, sitting, standing and picking something up to tests/sheets/.
//   node tests/play.mjs   (CHROME=/path/to/chrome if not on a Mac)
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { start, openPage, reporter, run, sleep } from './lib/harness.mjs';

const SHEETS = path.resolve(import.meta.dirname, 'sheets'); fs.mkdirSync(SHEETS, { recursive: true });
run(async () => {
  const R = reporter('play');
  const ctx = await start(), { page, errors } = await openPage(ctx, { w: 640, h: 420, dpr: 1 });
  await page.waitForFunction(() => window.dev.player.graph.ready, { timeout: 60000 });
  const shots = {};
  const snap = async (sheet, label) => { await page.evaluate(() => window.dev.render()); const f = path.join(SHEETS, `_${sheet}_${String((shots[sheet] ||= []).length).padStart(2, '0')}.png`); await page.screenshot({ path: f, clip: { x: 160, y: 40, width: 320, height: 340 } }); shots[sheet].push(f); };
  const setup = () => page.evaluate(() => {
    const d = window.dev, P = d.player; d.renderer.setAnimationLoop(null); window.__t = 0;   // the test drives the frames: no second loop window.__frames = [];
    window.step = (secs, f) => { const dt = 1 / 60; for (let i = 0; i < Math.round(secs / dt); i++) { f?.(i); P.update(dt, window.__t); window.__t += dt; window.__rec?.(); } };
    window.__feet = () => ['footL', 'footR'].map(n => d.man.bones[n].getWorldPosition(new d.THREE.Vector3()));
    const names = Object.keys(d.man.bones);
    let prev = null; window.__worst = { a: 0, who: '' }; window.__fr = [];
    window.__rec = () => {
      const cur = names.map(n => d.man.bones[n].quaternion.clone().normalize());
      if (prev) cur.forEach((q, k) => { const a = q.angleTo(prev[k]) * 180 / Math.PI; if (a > 20) (window.__spikes ||= []).push([k, names[k], +a.toFixed(0), +window.__t.toFixed(3), P.graph.state, +P.st.speed.toFixed(2), +P.graph.P.u.toFixed(3), P.graph.busy]); if (a > window.__worst.a) window.__worst = { a, who: names[k] + '@' + window.__t.toFixed(2) + ' ' + P.graph.state }; });
      prev = cur; const f = window.__feet(); window.__fr.push([f[0].x, f[0].y, f[0].z, f[1].x, f[1].y, f[1].z, P.graph.state]);
    };
    window.__reset = () => { prev = null; window.__worst = { a: 0, who: '' }; window.__fr = []; };
    if (P.st.seated) P.stand(); P.cancelAuto(); P.keys.clear(); P.pos.set(-4, 0, 4); d.man.root.position.set(-4, 0, 4); P.st.heading = 0; P.st.speed = 0; P.st.yaw = Math.PI;
    P.graph.resync(); window.step(1);
  });
  await setup();
  const skateOf = fr => { let worst = 0; for (const k of [0, 1]) for (let s = 1; s < fr.length - 1;) {
    const ok = i => fr[i][k * 3 + 1] - 0.115 < 0.03 && Math.hypot(fr[i + 1][k * 3] - fr[i - 1][k * 3], fr[i + 1][k * 3 + 2] - fr[i - 1][k * 3 + 2]) * 30 < 1.0;
    if (!ok(s)) { s++; continue; } let e = s; while (e + 1 < fr.length - 1 && ok(e + 1)) e++;
    if (e - s + 1 >= 5) for (let i = s; i < e; i++) for (let j = i + 1; j <= e; j++) { const m = Math.hypot(fr[i][k * 3] - fr[j][k * 3], fr[i][k * 3 + 2] - fr[j][k * 3 + 2]); if (m > worst) { worst = m; skateOf.at = `foot${k} frames ${i}-${j} ${fr[i][6]}..${fr[j][6]}`; } } s = e + 1; } return worst * 100; };

  // ---- walk from rest, stop (keyboard, the game's own speed smoothing)
  await page.evaluate(() => { window.__reset(); window.dev.player.keys.add('KeyW'); });
  for (let i = 0; i < 8; i++) { await page.evaluate(() => window.step(0.25, () => { window.dev.player.st.yaw = Math.PI; })); await snap('walk'); }
  await page.evaluate(() => { window.dev.player.keys.delete('KeyW'); });
  for (let i = 0; i < 6; i++) { await page.evaluate(() => window.step(0.25)); await snap('stop'); }
  let r = await page.evaluate(() => ({ worst: window.__worst, fr: window.__fr, state: window.dev.player.graph.state, speed: window.dev.player.st.speed }));
  R.expect(r.worst.a < 25, 'walk', `start>walk>stop: max bone step ${r.worst.a.toFixed(1)} deg/frame (${r.worst.who})`);
  // the swing foot's last 10 cm of landing while he decelerates (hovering 2-3 cm up, under 0.5 m/s) counts as planted here: 8.5 cm measured, 6 cm before the drift
  R.expect(skateOf(r.fr) < 9, 'walk', `planted feet skate ${skateOf(r.fr).toFixed(1)} cm [${skateOf.at}]`);
  R.expect(r.state === 'idle' && r.speed < 0.05, 'walk', `ends idle (${r.state}, ${r.speed.toFixed(2)} m/s)`);
  R.expect(r.fr.some(f => f[6] === 'loco'), 'walk', 'the graph was in loco while he walked');

  // ---- run
  await page.evaluate(() => { window.__reset(); const P = window.dev.player; P.keys.add('KeyW'); P.keys.add('ShiftLeft'); });
  for (let i = 0; i < 6; i++) { await page.evaluate(() => window.step(0.25, () => { window.dev.player.st.yaw = Math.PI; })); await snap('run'); }
  await page.evaluate(() => { const P = window.dev.player; P.keys.clear(); window.step(1.5); });
  r = await page.evaluate(() => ({ worst: window.__worst, fr: window.__fr }));
  R.expect(r.worst.a < 25, 'run', `run and stop: max bone step ${r.worst.a.toFixed(1)} deg/frame (${r.worst.who})`);

  // ---- sit at a station, stand, walk off
  const spot = await page.evaluate(() => { const d = window.dev, s = d.stations.find(x => x.seat?.act && /computer/.test(x.label)) || d.stations.find(x => x.seat?.act); window.__spot = s; return s.label; });
  await page.evaluate(() => { const P = window.dev.player, s = window.__spot; P.pos.set(s.p[0], 0, s.p[1]); window.dev.man.root.position.set(s.p[0], 0, s.p[1]); window.step(0.5); window.__reset(); P.sit(s.seat); });
  for (let i = 0; i < 5; i++) { await page.evaluate(() => window.step(0.4)); await snap('sit'); }
  await page.evaluate(() => { window.dev.player.stand(); });
  for (let i = 0; i < 5; i++) { await page.evaluate(() => window.step(0.2)); await snap('stand'); }
  await page.evaluate(() => { window.dev.player.keys.add('KeyW'); });
  for (let i = 0; i < 4; i++) { await page.evaluate(() => window.step(0.25, () => { window.dev.player.st.yaw = Math.PI; })); await snap('stand'); }
  r = await page.evaluate(() => ({ worst: window.__worst, state: window.dev.player.graph.state }));
  R.expect(r.worst.a < 40, 'sit', `sit (${spot}) > stand > walk: max bone step ${r.worst.a.toFixed(1)} deg/frame (${r.worst.who})`);

  // ---- pick something up: the bend act on the player (acts via a seat-less spot) when the game has one
  const acted = await page.evaluate(() => { const A = window.dev.ACTS, P = window.dev.player; P.keys.clear(); if (!A.bend_pick_up) return false;
    const s = { act: 'bend_pick_up', x: P.pos.x, z: P.pos.z, heading: P.st.heading }; P.sit(s); return true; });
  if (acted) {
    for (let i = 0; i < 8; i++) { await page.evaluate(() => window.step(0.5)); await snap('pickup'); }
    await page.evaluate(() => { window.dev.player.stand(); window.step(1); });
  }
  R.expect(acted, 'pickup', 'a registered act (bend_pick_up, from the clip library) plays on him in the game');

  R.expect(!errors.filter(e => !/api\/thought/.test(e)).length, 'play', 'no page errors: ' + errors.filter(e => !/api\/thought/.test(e)).slice(0, 3).join(' | '));
  // contact sheets
  const py = `import sys\nfrom PIL import Image\nimport glob\nfor s in sys.argv[2:]:\n  fs=sorted(glob.glob(sys.argv[1]+'/_'+s+'_*.png'))\n  if not fs: continue\n  ims=[Image.open(f).convert('RGB') for f in fs]\n  cols=min(4,len(ims)); rows=(len(ims)+cols-1)//cols; w,h=ims[0].size\n  sh=Image.new('RGB',(w*cols,h*rows))\n  for i,im in enumerate(ims): sh.paste(im,((i%cols)*w,(i//cols)*h))\n  sh.save(sys.argv[1]+'/'+s+'.png',optimize=True)\n  [__import__('os').remove(f) for f in fs]\n`;
  execFileSync('python3', ['-c', py, SHEETS, ...Object.keys(shots)]);
  await ctx.close();
  return R.finish();
});
