// Contact sheet + automatic checks for clips in src/clips/data.
//   CHROME=... node tools/clip_check.mjs [name ...|--all] [--out=/tmp/sheets] [--sheet]
// Per clip: a 12-frame contact sheet from a fixed camera (--sheet), and measurements on the puppet itself:
//   penetration  how far the lowest sole goes below the floor (cm)           warn > 4 cm, fail > 8 cm
//   skate        how far a foot wanders inside one sustained floor contact (cm, contact ends trimmed)  warn > 4 cm
//   float        longest stretch with neither foot near the floor, seconds (jumps and ladders excepted)
//   balance      share of static frames (centre of mass slower than 0.3 m/s, both feet down) whose centre of mass (0.5 hips, 0.3 chest, 0.2 head) is outside the feet's support +20 cm (toes reach ~15 cm past the ankle joint)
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
      const feet = [], hips = [], shots = [], com = [], hipY = []; let nan = false, minY = 1e9;
      for (let i = 0; i <= n; i++) {
        const t = T * i / n;
        for (const b of Object.values(B)) b.quaternion.copy(b.userData.rest);
        root.rotation.set(0, 0, 0); root.position.copy(P); root.updateMatrixWorld(true);
        const r = K.applyClip(d.man, clip, t); root.position.x += r.x; root.position.z += r.z; root.updateMatrixWorld(true);
        const L = sole('L'), R = sole('R'), H = B.hips.getWorldPosition(new THREE.Vector3());
        if (![L.x, L.y, L.z, R.x, R.y, R.z, H.y].every(Number.isFinite)) nan = true;
        { const C = B.chest.getWorldPosition(new THREE.Vector3()), Hd = B.head.getWorldPosition(new THREE.Vector3()); com.push([0.5 * H.x + 0.3 * C.x + 0.2 * Hd.x, 0.5 * H.z + 0.3 * C.z + 0.2 * Hd.z]); hipY.push(H.y); }
        feet.push([L.x, L.y - 0.115, L.z, R.x, R.y - 0.115, R.z]); hips.push([H.x, H.y, H.z]); minY = Math.min(minY, L.y - 0.115, R.y - 0.115);
        if (sheet && i % Math.max(1, Math.floor(n / 11)) === 0 && shots.length < 12) {
          const c = root.position, a = 25 * Math.PI / 180, cam = d.camera, hh = H.y;
          cam.position.set(P.x + r.x + Math.sin(a) * 3.2, 1.1, P.z + r.z + Math.cos(a) * 3.2); cam.lookAt(P.x + r.x, 0.9, P.z + r.z);   // the camera travels with him cam.fov = 40; cam.clearViewOffset?.(); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
          d.render(); shots.push(d.renderer.domElement.toDataURL('image/jpeg', 0.8));
        }
      }
      // planted-foot slide, float, balance
      const dt = T / n; let slideSum = 0, slideN = 0, floatRun = 0, floatMax = 0, outSide = 0, both = 0;
      // skate: inside each sustained contact (sole within 3 cm of the floor and slower than 1 m/s for >= 5 frames) how far the foot wanders, ends trimmed
      const dtf = T / n, slow = (i, k) => { const p = feet[Math.max(0, i - 1)], q = feet[Math.min(n, i + 1)]; return Math.hypot(q[k * 3] - p[k * 3], q[k * 3 + 2] - p[k * 3 + 2]) / (dtf * (Math.min(n, i + 1) - Math.max(0, i - 1))) < 1.0; };
      let skate = 0, contactFrames = 0;
      for (const k of [0, 1]) for (let s = 0; s <= n;) {
        if (!(feet[s][k * 3 + 1] < 0.03 && slow(s, k))) { s++; continue; }
        let e = s; while (e + 1 <= n && feet[e + 1][k * 3 + 1] < 0.03 && slow(e + 1, k)) e++;
        if (e - s + 1 >= 5) {
          contactFrames += e - s + 1; const a = s + 1, b = e - 1; let m = 0;
          for (let i = a; i <= b; i++) for (let j = i + 1; j <= b; j++) m = Math.max(m, Math.hypot(feet[i][k * 3] - feet[j][k * 3], feet[i][k * 3 + 2] - feet[j][k * 3 + 2]));
          skate = Math.max(skate, m);
        }
        s = e + 1;
      }
      for (let i = 0; i <= n; i++) {
        const f = feet[i], low = Math.min(f[1], f[4]);
        if (low > 0.10 && hipY[i] > 0.75) { floatRun += dt; floatMax = Math.max(floatMax, floatRun); } else floatRun = 0;
        if (f[1] < 0.05 && f[4] < 0.05) { both++; const cm = com[i], sp = i && i < n ? Math.hypot(com[i + 1][0] - com[i - 1][0], com[i + 1][1] - com[i - 1][1]) / (2 * dt) : 9; if (sp > 0.3) { both--; continue; }
        const h = [cm[0], 0, cm[1]], x0 = Math.min(f[0], f[3]) - 0.20, x1 = Math.max(f[0], f[3]) + 0.20, z0 = Math.min(f[2], f[5]) - 0.20, z1 = Math.max(f[2], f[5]) + 0.20; if (h[0] < x0 || h[0] > x1 || h[2] < z0 || h[2] > z1) outSide++; }
      }
      return { T, frames: clip.frames, nan, pen: Math.max(0, -minY) * 100, slide: skate * 100, planted: contactFrames, floatMax, balance: both ? outSide / both : 0, staticN: both, shots, cat: clip.tags.category };
    }, name, sheet);
    if (res.error) { rows.push({ name, error: res.error }); hard++; continue; }
    if (sheet) { const dir = path.join(out, name); fs.mkdirSync(dir, { recursive: true }); res.shots.forEach((s, i) => fs.writeFileSync(path.join(dir, `f${String(i).padStart(2, '0')}.jpg`), Buffer.from(s.split(',')[1], 'base64'))); }
    const warn = [], jumpy = /jump|climb|stairs|duck|lie|sit_|perch/.test(name);
    if (res.nan) warn.push('NaN'); if (res.pen > 8) warn.push("FAIL penetration"); else if (res.pen > 4) warn.push('penetration');
    if (res.slide > 6 && res.planted > 6) warn.push('slide'); if (res.floatMax > 0.5 && !jumpy) warn.push('float'); if (res.balance > 0.3 && res.staticN >= 8 && res.cat !== 'act') warn.push('balance');
    if (res.nan || res.pen > 8) hard++;
    rows.push({ name, T: +res.T.toFixed(1), pen: +res.pen.toFixed(1), slide: +res.slide.toFixed(0), float: +res.floatMax.toFixed(2), bal: +(res.balance * 100).toFixed(0), warn });
  }
  for (const r of rows) console.log(r.error ? `${r.name.padEnd(28)} ✗ ${r.error}` : `${r.name.padEnd(28)} ${String(r.T).padStart(5)}s  pen ${String(r.pen).padStart(4)}cm  skate ${String(r.slide).padStart(3)}cm  float ${r.float}s  bal-out ${String(r.bal).padStart(3)}%  ${r.warn.join(', ')}`);
  const w = rows.filter(r => r.warn?.length).length;
  console.log(`\n${rows.length} clips, ${w} with warnings, ${hard} hard failures`);
  fs.writeFileSync(path.join(sheet ? out : '/tmp', 'clip_check.json'), JSON.stringify(rows, null, 1));
  await ctx.close(); process.exitCode = hard ? 1 : 0;
});
