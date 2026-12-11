// Contact sheet + automatic checks for clips in src/clips/data.
//   CHROME=... node tools/clip_check.mjs [name ...|--all] [--out=/tmp/sheets] [--sheet]
// Per clip: a 12-frame contact sheet from a fixed camera (--sheet), and measurements on the puppet itself:
//   penetration  how far the lowest sole goes below the floor (cm)           warn > 4 cm, fail > 8 cm
//   slide        horizontal speed of a planted foot (cm/s, ankle held within 2 cm of the floor)  warn > 20 cm/s
//   float        longest stretch with neither foot near the floor, seconds (jumps and ladders excepted)
//   balance      share of frames whose hips are outside the feet's support, +12 cm, when both feet are down
// Prints one line per clip and a summary; exits 1 on any hard failure (NaN, penetration > 8 cm).
import fs from 'node:fs';
import path from 'node:path';
import { start, openPage, run, arg } from '../tests/lib/harness.mjs';
run(async () => {
  const idx = JSON.parse(fs.readFileSync(new URL('../src/clips/index.json', import.meta.url), 'utf8'));
  let names = process.argv.slice(2).filter(x => !x.startsWith('--')); if (!names.length || process.argv.includes('--all')) names = Object.keys(idx);
  const sheet = process.argv.includes('--sheet'), out = path.resolve(arg('out', '/tmp/clip_sheets')); if (sheet) fs.mkdirSync(out, { recursive: true });
  const ctx = await start(), { page } = await openPage(ctx, { w: 360, h: 360, dpr: 1 });
  const rows = []; let hard = 0;
  for (const name of names) {
    const res = await page.evaluate(async (name, sheet) => {
      const d = window.dev, K = await import('/src/anim/clips.js'), THREE = d.THREE, B = d.man.bones, root = d.man.root;
      const clip = await K.ensure(name); if (!clip) return { error: 'no such clip' };
      if (d.player.st.seated) d.player.stand(); d.sky('day');
      const T = K.duration(clip), fps = 30, n = Math.max(2, Math.round(T * fps)), P = new THREE.Vector3(-4, 0, 4), w = new THREE.Vector3();
      const sole = f => B['foot' + f].getWorldPosition(w).clone();
      const feet = [], hips = [], shots = []; let nan = false, minY = 1e9;
      for (let i = 0; i <= n; i++) {
        const t = T * i / n;
        for (const b of Object.values(B)) b.quaternion.copy(b.userData.rest);
        root.rotation.set(0, 0, 0); root.position.copy(P); root.updateMatrixWorld(true);
        const r = K.applyClip(d.man, clip, t); root.position.x += r.x; root.position.z += r.z; root.updateMatrixWorld(true);
        const L = sole('L'), R = sole('R'), H = B.hips.getWorldPosition(new THREE.Vector3());
        if (![L.x, L.y, L.z, R.x, R.y, R.z, H.y].every(Number.isFinite)) nan = true;
        feet.push([L.x, L.y - 0.115, L.z, R.x, R.y - 0.115, R.z]); hips.push([H.x, H.y, H.z]); minY = Math.min(minY, L.y - 0.115, R.y - 0.115);
        if (sheet && i % Math.max(1, Math.floor(n / 11)) === 0 && shots.length < 12) {
          const c = root.position, a = 25 * Math.PI / 180, cam = d.camera, hh = H.y;
          cam.position.set(P.x + Math.sin(a) * 3.6, 1.1, P.z + Math.cos(a) * 3.6); cam.lookAt(P.x + r.x * 0.5, 0.9, P.z + r.z * 0.5); cam.fov = 40; cam.clearViewOffset?.(); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
          d.render(); shots.push(d.renderer.domElement.toDataURL('image/jpeg', 0.8));
        }
      }
      // planted-foot slide, float, balance
      const dt = T / n; let slideSum = 0, slideN = 0, floatRun = 0, floatMax = 0, outSide = 0, both = 0;
      for (let i = 1; i <= n; i++) for (const k of [0, 1]) {
        const y0 = feet[i - 1][k * 3 + 1], y1 = feet[i][k * 3 + 1];
        if (y0 < 0.02 && y1 < 0.02) { slideSum += Math.hypot(feet[i][k * 3] - feet[i - 1][k * 3], feet[i][k * 3 + 2] - feet[i - 1][k * 3 + 2]) / dt; slideN++; }
      }
      for (let i = 0; i <= n; i++) {
        const f = feet[i], low = Math.min(f[1], f[4]);
        if (low > 0.10) { floatRun += dt; floatMax = Math.max(floatMax, floatRun); } else floatRun = 0;
        if (f[1] < 0.05 && f[4] < 0.05) { both++; const h = hips[i], x0 = Math.min(f[0], f[3]) - 0.12, x1 = Math.max(f[0], f[3]) + 0.12, z0 = Math.min(f[2], f[5]) - 0.12, z1 = Math.max(f[2], f[5]) + 0.12; if (h[0] < x0 || h[0] > x1 || h[2] < z0 || h[2] > z1) outSide++; }
      }
      return { T, frames: clip.frames, nan, pen: Math.max(0, -minY) * 100, slide: slideN ? slideSum / slideN * 100 : 0, planted: slideN, floatMax, balance: both ? outSide / both : 0, shots, cat: clip.tags.category };
    }, name, sheet);
    if (res.error) { rows.push({ name, error: res.error }); hard++; continue; }
    if (sheet) { const dir = path.join(out, name); fs.mkdirSync(dir, { recursive: true }); res.shots.forEach((s, i) => fs.writeFileSync(path.join(dir, `f${String(i).padStart(2, '0')}.jpg`), Buffer.from(s.split(',')[1], 'base64'))); }
    const warn = [], jumpy = /jump|climb|stairs|duck|lie/.test(name);
    if (res.nan) warn.push('NaN'); if (res.pen > 8) warn.push("FAIL penetration"); else if (res.pen > 4) warn.push('penetration');
    if (res.slide > 20 && res.planted > 6) warn.push('slide'); if (res.floatMax > 0.5 && !jumpy) warn.push('float'); if (res.balance > 0.3 && res.cat !== 'act') warn.push('balance');
    if (res.nan || res.pen > 8) hard++;
    rows.push({ name, T: +res.T.toFixed(1), pen: +res.pen.toFixed(1), slide: +res.slide.toFixed(0), float: +res.floatMax.toFixed(2), bal: +(res.balance * 100).toFixed(0), warn });
  }
  for (const r of rows) console.log(r.error ? `${r.name.padEnd(28)} ✗ ${r.error}` : `${r.name.padEnd(28)} ${String(r.T).padStart(5)}s  pen ${String(r.pen).padStart(4)}cm  slide ${String(r.slide).padStart(3)}cm/s  float ${r.float}s  bal-out ${String(r.bal).padStart(3)}%  ${r.warn.join(', ')}`);
  const w = rows.filter(r => r.warn?.length).length;
  console.log(`\n${rows.length} clips, ${w} with warnings, ${hard} hard failures`);
  fs.writeFileSync(path.join(sheet ? out : '/tmp', 'clip_check.json'), JSON.stringify(rows, null, 1));
  await ctx.close(); process.exitCode = hard ? 1 : 0;
});
