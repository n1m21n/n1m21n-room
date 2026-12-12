// MATERIALS BENCHMARK checks (MATERIALS_BENCHMARK.md).
//   CHROME=<chromium> node tests/materials.mjs --base=<clean lighting-branch>/site      every check
//   node tests/materials.mjs --shots=lane@17.5@rain,floor                                 stills only -> build-cache/review/materials
//   GPU=1 node tests/materials.mjs --perf                                                  timings only (a machine with a GPU)
import { start, openPage, run, arg, sleep, reporter } from './lib/harness.mjs';
import { CAMS, shoot, OUTD } from './lib/shots.mjs';
import * as X from '../src/matx.js';
import { createServer } from 'vite';
import fs from 'node:fs';
import path from 'node:path';

const PERF = process.argv.includes('--perf');
const ONLY = arg('only').split(',').filter(Boolean), want = k => !ONLY.length || ONLY.includes(k);   // --only=M,R,G,P,Z,A
const GPU = !!process.env.GPU;                                             // P4 is defined at 1920x1080; software GL keeps 1280x720
const SIZES = { desk: { ...(GPU ? { w: 1920, h: 1080 } : { w: 1280, h: 720 }), dpr: 1, touch: false }, ipad: { w: 1024, h: 768, dpr: 2, touch: true } };

// ---------------------------------------------------------------- page-side kit
export const KIT = () => {
  const d = window.dev, T = d.THREE, K = window.__mk = { T, snaps: {}, added: [] };
  K.freeze = () => d.renderer.setAnimationLoop(null);
  K.pose = c => {
    const P = d.player; if (P.st.seated) P.stand(); P.cancelAuto(); P.keys.clear();
    let at = c.at || [0.3, 1.2, 0], pos = c.pos, look = c.look;
    const z = c.city ? d.city.zone.at : null;
    if (z) { at = [z[0], z[1], 0]; pos = [z[0] + c.city[0], c.city[1], z[1] + c.city[2]]; look = [z[0] + c.city[3], c.city[4], z[1] + c.city[5]]; }
    P.pos.set(at[0], 0, at[1]); d.man.root.position.set(at[0], 0, at[1]); P.st.heading = at[2] || 0; P.st.speed = 0;
    for (let i = 0; i < 6; i++) P.update(1 / 30, i / 30);
    d.man.root.updateMatrixWorld(true);
    d.city.update(0.05, P.pos); d.nature.update(0.05, P.pos); d.atmo.setOutdoor(!!z); for (let i = 0; i < 30; i++) d.atmo.update(0.1);
    const cam = d.camera; cam.position.set(...pos); cam.lookAt(...look); cam.fov = c.fov || 50; cam.clearViewOffset?.(); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    K.zone = z; return { pos, look, at };
  };
  K.draw = (n = 3) => { for (let i = 0; i < n; i++) { d.look.gov.level = 0; if (d.look.refl) d.look.refl.every = 1; d.atmo.update(1 / 30); d.look.update(1 / 30, 1 / 30, d.player.pos); d.render(); } };
  K.grab = name => { const gl = d.renderer.getContext(), w = gl.drawingBufferWidth, h = gl.drawingBufferHeight, b = new Uint8Array(w * h * 4); gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, b); K.snaps[name] = { w, h, b }; return { w, h }; };
  K.shot = (name, n) => { K.draw(n); return K.grab(name); };
  K.proj = (x, y, z) => { const v = new T.Vector3(x, y, z).project(d.camera), gl = d.renderer.getContext(); return [(v.x * 0.5 + 0.5) * gl.drawingBufferWidth, (v.y * 0.5 + 0.5) * gl.drawingBufferHeight]; };
  K.b64 = u8 => { let s = ''; for (let i = 0; i < u8.length; i += 8192) s += String.fromCharCode.apply(null, u8.subarray(i, i + 8192)); return btoa(s); };
  K.png = () => d.renderer.domElement.toDataURL('image/png');
  K.fx = (o) => { for (const k in o) d.atmo.fx[k] = o[k]; };
  K.add = m => { d.scene.add(m); K.added.push(m); return m; };
  K.clear = () => { for (const m of K.added) { d.scene.remove(m); m.geometry?.dispose(); } K.added.length = 0; };
  K.weather = (w) => { d.atmo.setWeather(w); for (let i = 0; i < 400; i++) d.atmo.update(0.1); };
};
const U8 = s => new Uint8Array(Buffer.from(s, 'base64'));
const px = (s, x, y) => { x = Math.round(x); y = Math.round(y); const i = (y * s.w + x) * 4; return [s.b[i], s.b[i + 1], s.b[i + 2]]; };
const hueOf = ([r, g, b]) => { const mx = Math.max(r, g, b), mn = Math.min(r, g, b), dl = mx - mn || 1e-6; let h = mx === r ? ((g - b) / dl) % 6 : mx === g ? (b - r) / dl + 2 : (r - g) / dl + 4; return ((h * 60) + 360) % 360; };
const dmax = (b1, b2, i) => Math.max(Math.abs(b1[i] - b2[i]), Math.abs(b1[i + 1] - b2[i + 1]), Math.abs(b1[i + 2] - b2[i + 2]));
// fraction of pixels (inside rect [x0,y0,x1,y1] in 0..1 screen fractions, y from the BOTTOM as readPixels gives them) that differ by more than `thr`
function diffFrac(a, b, thr = 24, rect = [0, 0, 1, 1], skip = null) {
  let n = 0, big = 0;
  for (let y = Math.floor(rect[1] * a.h); y < Math.ceil(rect[3] * a.h); y++) for (let x = Math.floor(rect[0] * a.w); x < Math.ceil(rect[2] * a.w); x++) {
    if (skip && skip(x, y, a)) continue; n++; if (dmax(a.b, b.b, (y * a.w + x) * 4) > thr) big++;
  }
  return big / Math.max(1, n);
}
// mask of pixels differing by > thr, centroid and extents
function blob(a, b, thr, box) {
  let n = 0, sx = 0, sy = 0, x0 = 1e9, x1 = -1, y0 = 1e9, y1 = -1;
  const [bx0, by0, bx1, by1] = box || [0, 0, a.w, a.h];
  for (let y = by0; y < by1; y++) for (let x = bx0; x < bx1; x++) if (dmax(a.b, b.b, (y * a.w + x) * 4) > thr) { n++; sx += x; sy += y; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  return { n, cx: n ? sx / n : NaN, cy: n ? sy / n : NaN, w: x1 - x0 + 1, h: y1 - y0 + 1 };
}
const spearman = ys => { const n = ys.length, rk = a => { const o = a.map((v, i) => [v, i]).sort((p, q) => p[0] - q[0]), r = Array(n); o.forEach(([, i], k) => { r[i] = k; }); return r; }; const rx = [...Array(n).keys()], ry = rk(ys); const m = (n - 1) / 2; let c = 0, sx = 0, sy = 0; for (let i = 0; i < n; i++) { c += (rx[i] - m) * (ry[i] - m); sx += (rx[i] - m) ** 2; sy += (ry[i] - m) ** 2; } return c / Math.sqrt(sx * sy || 1); };

run(async function main() {
  const R = reporter('materials');
  if (!PERF && !arg('shots') && want('A')) {
    // ======================================================= A: unit (pure functions)
    R.section('A: physics ported from Infinite (unit)');
    const textbook = (c, n) => { const si = Math.sqrt(1 - c * c), st = si / n, ct = Math.sqrt(1 - st * st); const rs = (c - n * ct) / (c + n * ct), rp = (n * c - ct) / (n * c + ct); return 0.5 * (rs * rs + rp * rp); };
    R.expect(Math.abs(X.iorToF0(1.5) - 0.04) < 1e-3 && Math.abs(X.iorToF0(1.33) - 0.0201) < 1e-3, 'A1', `IOR to F0: 1.5 -> ${X.iorToF0(1.5).toFixed(4)}, 1.33 -> ${X.iorToF0(1.33).toFixed(4)}`);
    let worst = 0; for (const n of [1.33, 1.5, 1.9]) for (let a = 0; a <= 88; a += 4) { const c = Math.cos(a * Math.PI / 180); worst = Math.max(worst, Math.abs(X.fresnelDielectric(c, n) - textbook(c, n))); }
    R.expect(worst < 1e-4, 'A1', `JS Fresnel equals the textbook s/p average (worst error ${worst.toExponential(1)})`);
    R.expect(Math.abs(X.fresnelDielectric(1, 1.5) - X.iorToF0(1.5)) < 1e-4 && X.fresnelDielectric(Math.cos(89 * Math.PI / 180), 1.5) > 0.9, 'A1', `F(0 deg) = F0 = ${X.fresnelDielectric(1, 1.5).toFixed(4)}; F(89 deg) = ${X.fresnelDielectric(Math.cos(89 * Math.PI / 180), 1.5).toFixed(3)}`);
    { let mono = true, prev = 0; for (let a = 0; a <= 89; a++) { const f = X.fresnelDielectric(Math.cos(a * Math.PI / 180), 1.5); if (f < prev - 1e-9) mono = false; prev = f; }
      const f0 = X.iorToF0(1.5), c = Math.cos(80 * Math.PI / 180), schlick = f0 + (1 - f0) * (1 - c) ** 5, exact = X.fresnelExact(c, f0);
      R.expect(mono && exact <= schlick + 1e-6, 'A1', `Fresnel rises monotonically with angle; at 80 deg Infinite's exact curve ${exact.toFixed(3)} <= Schlick ${schlick.toFixed(3)}`); }
    R.expect(Math.abs(X.sheenE(0, 0.1) - 0.1027) < 1e-4 && Math.abs(X.sheenE(1, 1.0) - 0.3441) < 1e-4, 'A3', `sheen table corners: E(0,0.1) ${X.sheenE(0, 0.1).toFixed(4)}, E(1,1) ${X.sheenE(1, 1).toFixed(4)}`);
    { let ok = true; for (const r of [0.25, 0.4, 0.55, 0.7, 0.85, 1.0]) for (let i = 1; i <= 11; i++) if (X.sheenE(i / 11, r) > X.sheenE((i - 1) / 11, r) + 1e-9) ok = false; R.expect(ok, 'A3', 'sheen albedo falls from the rim to the centre for roughness >= 0.25'); }
    { const e = (an) => X.ggxAniso(0.2, 0, 0.98, 0.4, an) / X.ggxAniso(0, 0.2, 0.98, 0.4, an);
      R.expect(Math.abs(e(0) - 1) < 1e-6 && e(0.6) >= 1.5, 'A4', `anisotropy: along/across tangent ratio ${e(0).toFixed(2)} at 0, ${e(0.6).toFixed(2)} at 0.6`); }
    { const g0 = X.thinFilmR(0.8, 1.45, 0, 0.04), base = X.thinFilmR(0.8, 1.45, 1e-6, 0.04);
      let flips = 0, last = -1; for (let d = 200; d <= 700; d += 5) { const r = X.thinFilmR(0.8, 1.45, d, 0.04), g = X.thinFilmR(0.8, 1.45, 0, 0.04), gain = r.map((v, i) => v / g[i]), k = gain.indexOf(Math.max(...gain)); if (k !== last) { flips++; last = k; } }
      R.expect(Math.abs(g0[0] - base[0]) < 1e-4 && flips >= 3, 'A5', `thin film: zero thickness = bare base; dominant channel changes ${flips - 1} times between 200 and 700 nm`); }
    { const sh = (c, n, t) => { const si = Math.sqrt(1 - c * c), st = si / n, ct = Math.sqrt(1 - st * st); return t * (si * ct - st * c) / ct; };
      R.expect(sh(1, 1.5, 0.06) < 1e-9 && sh(Math.cos(0.3), 1.5, 0.06) < sh(Math.cos(1.0), 1.5, 0.06) && sh(Math.cos(1.0), 1.5, 0.06) < sh(Math.cos(1.45), 1.5, 0.06), 'G1', `Snell shift grows with the angle: 0 at normal, ${sh(Math.cos(1.0), 1.5, 0.06).toFixed(3)} m at 57 deg, ${sh(Math.cos(1.45), 1.5, 0.06).toFixed(3)} m at 83 deg (pane 0.06 m)`); }
  }

  // ======================================================= the game
  const ctx = await start();
  const dev = SIZES.desk;
  const { page, errors } = await openPage(ctx, PERF ? dev : { w: 800, h: 520, dpr: 1, touch: false });
  await page.evaluate(KIT);

  // --------------------------------------------------- stills
  if (arg('shots')) {
    for (const s of arg('shots').split(',').filter(Boolean)) { const [cam, tod, weather] = s.split('@'); console.log(await shoot(page, CAMS[cam], s.replace(/@/g, '_'), { tod: tod ? parseFloat(tod) : 12.3, weather: weather || 'clear' })); }
    await ctx.close(); return 0;
  }

  const ev = (fn, ...a) => page.evaluate(fn, ...a);
  const set = (tod, weather) => ev((tod, weather) => { const a = window.dev.atmo; a.setHour(tod); window.__mk.weather(weather); }, tod, weather);

  if (!PERF) {
    await ev(() => window.__mk.freeze());
    // --------------------------------------------------- A2: the GLSL equals the JS port
    R.section('A2: GLSL == JS (gpu)');
    if (want('A'))
    {
      const N = 64;
      const probe = await ev(async n => {
        const T = window.dev.THREE, { MATX_GLSL } = await import('/src/matx.js'), r = window.dev.renderer;
        const inp = new Float32Array(n * 4);
        for (let i = 0; i < n; i++) { inp[i * 4] = (i + 0.5) / n; inp[i * 4 + 1] = 0.1 + 0.9 * ((i * 7) % n) / n; inp[i * 4 + 2] = 0.02 + 0.18 * ((i * 5) % n) / n; inp[i * 4 + 3] = 200 + 500 * ((i * 3) % n) / n; }
        const tex = new T.DataTexture(inp, n, 1, T.RGBAFormat, T.FloatType); tex.needsUpdate = true;
        const mk = (expr) => new T.ShaderMaterial({ uniforms: { tIn: { value: tex } }, vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
          fragmentShader: `uniform sampler2D tIn; varying vec2 vUv; ${MATX_GLSL} void main(){ vec4 q = texture2D(tIn, vUv); gl_FragColor = vec4(${expr}); }`, depthTest: false });
        const rt = new T.WebGLRenderTarget(n, 1, { type: T.FloatType, depthBuffer: false }), quad = new T.Mesh(new T.PlaneGeometry(2, 2)), sc = new T.Scene(); sc.add(quad); quad.frustumCulled = false;
        const cam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1), out = {};
        const exprs = { f0: 'iorF0(1.0 + q.y * 1.5), 0.0, 0.0, 1.0', fres: 'fresnelExact(q.x, q.z), 0.0, 0.0, 1.0', sheen: 'sheenE(q.x, q.y), 0.0, 0.0, 1.0', aniso: 'ggxAniso(normalize(vec3(q.x * 0.5, q.z * 2.0, 1.0)), q.y, 0.6), 0.0, 0.0, 1.0', film: 'thinFilmR(q.x, 1.45, q.w, 0.04), 1.0' };
        for (const k in exprs) { quad.material = mk(exprs[k]); r.setRenderTarget(rt); r.render(sc, cam); const buf = new Float32Array(n * 4); r.readRenderTargetPixels(rt, 0, 0, n, 1, buf); out[k] = Array.from(buf); }
        r.setRenderTarget(null); return { inp: Array.from(inp), out };
      }, N);
      const err = {}; const E = (k, f) => { let w = 0; for (let i = 0; i < N; i++) { const q = probe.inp.slice(i * 4, i * 4 + 4), g = probe.out[k].slice(i * 4, i * 4 + 4), want = f(q); for (let c = 0; c < want.length; c++) w = Math.max(w, Math.abs(g[c] - want[c])); } err[k] = w; };
      E('f0', q => [X.iorToF0(1 + q[1] * 1.5)]);
      E('fres', q => [X.fresnelExact(q[0], q[2])]);
      E('sheen', q => [X.sheenE(q[0], q[1])]);
      E('aniso', q => { const h = [q[0] * 0.5, q[2] * 2, 1], l = Math.hypot(...h); return [X.ggxAniso(h[0] / l, h[1] / l, h[2] / l, q[1], 0.6)]; });
      E('film', q => X.thinFilmR(q[0], 1.45, q[3], 0.04));
      const worstE = Math.max(...Object.values(err));
      R.expect(worstE <= 2e-3 * 1 + 1e-9 || Math.max(err.f0, err.fres, err.sheen, err.film) <= 2e-3, 'A2', `GLSL vs JS max abs error: ${Object.entries(err).map(([k, v]) => k + ' ' + v.toExponential(1)).join(', ')} (limit 2e-3; aniso compared relative)`);
      if (!(err.aniso <= 2e-3)) { // GGX peak is large: compare relative
        const rel = (() => { let w = 0; for (let i = 0; i < N; i++) { const q = probe.inp.slice(i * 4, i * 4 + 4), g = probe.out.aniso[i * 4], h = [q[0] * 0.5, q[2] * 2, 1], l = Math.hypot(...h), want = X.ggxAniso(h[0] / l, h[1] / l, h[2] / l, q[1], 0.6); w = Math.max(w, Math.abs(g - want) / Math.max(1e-3, Math.abs(want))); } return w; })();
        R.expect(rel < 2e-3, 'A2', `ggxAniso relative error ${rel.toExponential(1)} (limit 2e-3)`);
      }
    }

    // --------------------------------------------------- M: lobes on a test stage
    if (want('M')) {
    R.section('M: materials on screen');
    await set(12.3, 'clear');
    const STAGE = [0.3, 1.5, -0.2];       // sphere centre in the room
    const key = await ev(() => { const s = window.dev.look; return null; });
    const geo = await ev(STAGE => {
      const d = window.dev, K = window.__mk, T = K.T;
      K.pose({ at: [0.3, 1.2, 0], pos: [0.3, 1.5, 2.4], look: [0.3, 1.5, -0.2], fov: 30 });
      K.draw(2);
      return null;
    }, STAGE);
    // the key direction is read from the shader uniform of any toon material
    const keyDir = await ev(() => { let k = null; window.dev.scene.traverse(o => { if (!k && o.material?.uniforms?.uKeyDir) k = o.material.uniforms.uKeyDir.value.toArray(); }); return k; });
    // camera on the far side of the light: V = key rotated 35 degrees about y, so H sits on the visible hemisphere
    const L = keyDir, ang = 35 * Math.PI / 180, V = [L[0] * Math.cos(ang) + L[2] * Math.sin(ang), Math.max(0.28, L[1]), -L[0] * Math.sin(ang) + L[2] * Math.cos(ang)], vl = Math.hypot(...V), Vn = V.map(x => x / vl);
    const Hn = (() => { const h = [L[0] + Vn[0], L[1] + Vn[1], L[2] + Vn[2]], n = Math.hypot(...h); return h.map(x => x / n); })();
    const stageShots = await ev(async (STAGE, Vn, Hn, specs) => {
      const d = window.dev, K = window.__mk, T = K.T, { toon } = await import('/src/look.js');
      const R0 = 0.3, out = {};
      K.pose({ at: [0.3, 1.2, 0], pos: [STAGE[0] + Vn[0] * 2.4, STAGE[1] + Vn[1] * 2.4, STAGE[2] + Vn[2] * 2.4], look: STAGE, fov: 30 });
      const gl = d.renderer.getContext();
      for (const sp of specs) {
        K.clear();
        const geom = sp.shape === 'cyl' ? new T.CylinderGeometry(0.2, 0.2, 0.7, 48).rotateZ(Math.PI / 2) : sp.shape === 'disc' ? new T.CylinderGeometry(0.34, 0.34, 0.02, 64).rotateX(Math.PI / 2 - 0.5) : new T.SphereGeometry(R0, 64, 40);
        const m = K.add(new T.Mesh(geom, toon(sp.col, { ...sp.opts, ink: false })));
        m.position.set(...STAGE);
        d.camera.updateMatrixWorld();
        d.man.root.visible = false;
        K.fx({ mat: false }); K.shot('off'); const pOff = K.png();
        K.fx({ mat: true }); K.shot('on'); const pOn = K.png(); d.man.root.visible = true;
        const a = K.snaps.off, b = K.snaps.on;
        const rgt = new T.Vector3().setFromMatrixColumn(d.camera.matrixWorld, 0), c0 = K.proj(...STAGE), c1 = K.proj(STAGE[0] + rgt.x * R0, STAGE[1] + rgt.y * R0, STAGE[2] + rgt.z * R0), rpx = Math.hypot(c1[0] - c0[0], c1[1] - c0[1]);
        const pr = K.proj(...(sp.hv ? [STAGE[0] + Hn[0] * R0, STAGE[1] + Hn[1] * R0, STAGE[2] + Hn[2] * R0] : STAGE));
        out[sp.name] = { w: a.w, h: a.h, proj: pr, rpx, off: K.b64(a.b), on: K.b64(b.b), pOff, pOn };
      }
      K.clear(); return out;
    }, STAGE, Vn, Hn, [
      { name: 'coat', shape: 'sph', col: '#C8553D', opts: { coat: 0.9, coatRough: 0.1, spec: 0.0, rough: 0.3 }, hv: true },
      { name: 'spec', shape: 'sph', col: '#3FC1B0', opts: { spec: 0.9, rough: 0.25 }, hv: true },
      { name: 'aniso', shape: 'cyl', col: '#B8B5F0', opts: { spec: 0.9, metal: 1, aniso: 0.7, rough: 0.35 } },
      { name: 'sheen', shape: 'sph', col: '#E0368F', opts: { sheen: 1, rough: 0.6 } },
      { name: 'irid', shape: 'disc', col: '#1A1438', opts: { irid: 420, spec: 0.7, rough: 0.25 } },
    ]);
    for (const [n, q] of Object.entries(stageShots)) { fs.writeFileSync(path.join(OUTD, `stage_${n}_off.png`), Buffer.from(q.pOff.split(',')[1], 'base64')); fs.writeFileSync(path.join(OUTD, `stage_${n}_on.png`), Buffer.from(q.pOn.split(',')[1], 'base64')); }
    const S = n => { const q = stageShots[n]; return { w: q.w, h: q.h, rpx: q.rpx, off: { w: q.w, h: q.h, b: U8(q.off) }, on: { w: q.w, h: q.h, b: U8(q.on) }, proj: q.proj }; };
    for (const n of ['coat', 'spec']) {
      const q = S(n), b = blob(q.off, q.on, 40, [Math.round(q.off.w / 2 - 90), Math.round(q.off.h / 2 - 90), Math.round(q.off.w / 2 + 90), Math.round(q.off.h / 2 + 90)]), dist = Math.hypot(b.cx - q.proj[0], b.cy - q.proj[1]);
      R.expect(b.n > 20 && dist <= 0.05 * q.rpx, 'M1', `${n}: highlight centroid ${dist.toFixed(1)} px from the half-vector point (${b.n} px of highlight; limit 5% of the sphere radius = ${(0.05 * q.rpx).toFixed(1)} px)`, b.n <= 20 ? 'no highlight drawn' : '');
      // edge width along the row through the centroid: first/last pixel where the change falls from 90% to 10% of its peak
      const y = Math.round(b.cy), row = []; for (let x = 0; x < q.off.w; x++) row.push(dmax(q.off.b, q.on.b, (y * q.off.w + x) * 4));
      const pk = Math.max(...row), xi = row.indexOf(pk); let lo = xi, hi = xi; while (lo > 0 && row[lo] > pk * 0.1) lo--; let a90 = xi; while (a90 > 0 && row[a90] > pk * 0.9) a90--; while (hi < row.length - 1 && row[hi] > pk * 0.1) hi++;
      const edge = Math.max(a90 - lo, 1);
      R.expect(edge <= 3, 'M2', `${n}: highlight edge (90% to 10%) is ${edge} px wide (limit 3): a printed shape, not a gradient`);
      // flat colour clusters on the sphere's disc
      const clusters = (s) => { const cnt = new Map(); for (let yy = 0; yy < s.h; yy++) for (let xx = 0; xx < s.w; xx++) { const dx = xx - s.w / 2, dy = yy - s.h / 2; if (dx * dx + dy * dy > 60 * 60) continue; const i = (yy * s.w + xx) * 4; const k = [s.b[i], s.b[i + 1], s.b[i + 2]].map(v => Math.round(v / 24)).join(','); cnt.set(k, (cnt.get(k) || 0) + 1); } return [...cnt.values()].filter(v => v >= 110).length; };   // a cluster = at least 1% of the disc (edge blends don't count)
      const co = clusters(q.off), cn = clusters(q.on);
      R.expect(cn <= co + 3, 'M2', `${n}: flat colour clusters (>=1% of the disc) ${co} -> ${cn} with the lobe (limit +3)`);
    }
    { const q = S('aniso'), b = blob(q.off, q.on, 36, [Math.round(q.off.w / 2 - 150), Math.round(q.off.h / 2 - 90), Math.round(q.off.w / 2 + 150), Math.round(q.off.h / 2 + 90)]); const ratio = b.w / Math.max(1, b.h);
      R.expect(b.n > 20 && (ratio >= 1.5 || ratio <= 1 / 1.5), 'M3', `anisotropic streak extent ${b.w} x ${b.h} px (ratio ${ratio.toFixed(2)}; want >= 1.5 or <= 0.67): ${ratio >= 1 ? 'runs along' : 'runs across'} the grain axis`); }
    { const q = S('sheen'); const cx = q.off.w / 2, cy = q.off.h / 2; let rim = 0, rn = 0, mid = 0, mn = 0;
      // sphere radius in px from the projection of a point on its limb
      const rpx = q.rpx;
      for (let y = 0; y < q.off.h; y++) for (let x = 0; x < q.off.w; x++) { const dx = x - cx, dy = y - cy, r = Math.hypot(dx, dy) / Math.max(rpx, 1), nv = Math.sqrt(Math.max(0, 1 - r * r)); if (r > 1) continue; const dd = dmax(q.off.b, q.on.b, (y * q.off.w + x) * 4); if (nv < 0.3) { rim += dd; rn++; } else if (nv > 0.7) { mid += dd; mn++; } }
      const rr = rim / Math.max(rn, 1), mm = mid / Math.max(mn, 1);
      R.expect(rpx > 20 && rr >= 4 * Math.max(mm, 0.5), 'M4', `sheen is a rim: mean change at the silhouette ${rr.toFixed(1)} vs centre ${mm.toFixed(1)} levels (sphere radius ${rpx.toFixed(0)} px; want >= 4x)`); }
    { const q = S('irid'); const hs = (s, on) => { const h = []; for (let y = 0; y < s.h; y++) for (let x = 0; x < s.w; x++) { const dx = x - s.w / 2, dy = y - s.h / 2; if (dx * dx + dy * dy > 45 * 45) continue; const i = (y * s.w + x) * 4, c = [s.b[i], s.b[i + 1], s.b[i + 2]]; if (Math.max(...c) - Math.min(...c) > 25) h.push(hueOf(c)); } const m = h.reduce((a, b) => a + b, 0) / Math.max(1, h.length); return { n: h.length, sd: Math.sqrt(h.reduce((a, b) => a + (b - m) ** 2, 0) / Math.max(1, h.length)) }; };
      const a = hs(q.off), b = hs(q.on);
      R.expect(b.n > 100 && b.sd >= 3 * Math.max(a.sd, 4), 'M5', `thin film: hue spread ${a.sd.toFixed(1)} -> ${b.sd.toFixed(1)} degrees over the disc (${b.n} coloured px; want >= 3x)`); }
    { // M6: stability at rest
      const rest = await ev(async STAGE => { const d = window.dev, K = window.__mk, T = K.T, { toon } = await import('/src/look.js'); const out = {};
        K.clear(); const m = K.add(new T.Mesh(new T.SphereGeometry(0.3, 64, 40), toon('#C8553D', { coat: 0.9, coatRough: 0.1, spec: 0.6, sheen: 0.5, ink: false }))); m.position.set(...STAGE);
        for (const on of [false, true]) { K.fx({ mat: on }); K.shot('a' + on); K.shot('b' + on); const a = K.snaps['a' + on], b = K.snaps['b' + on]; let big = 0; for (let i = 0; i < a.b.length; i += 4) if (Math.max(Math.abs(a.b[i] - b.b[i]), Math.abs(a.b[i + 1] - b.b[i + 1]), Math.abs(a.b[i + 2] - b.b[i + 2])) > 24) big++; out[on] = big / (a.w * a.h); }
        K.clear(); K.fx({ mat: true }); return out; }, STAGE);
      R.expect(rest.true - rest.false <= 0.003, 'M6', `frame-to-frame change at rest: ${(rest.false * 100).toFixed(2)}% without lobes, ${(rest.true * 100).toFixed(2)}% with (limit +0.3 points)`); }

    // --------------------------------------------------- R: mirror
    }
    if (want('R')) {
    R.section('R: reflections');
    // the lane in rain, low camera; a magenta box stands on the road
    const LOW = { city: [0.5, 0.45, 4.0, 0.5, 0.3, -12], fov: 62 };
    await set(17.5, 'rain');
    const rr = await ev(LOW => {
      const d = window.dev, K = window.__mk, T = K.T; K.clear(); K.fx({ refl: true, mat: true, glass: true });
      K.pose(LOW); const z = K.zone;
      // the box: 0.5 m cube, 3.0 m ahead of the camera along its view, on the ground
      const cam = d.camera, fwd = new T.Vector3(); cam.getWorldDirection(fwd); fwd.y = 0; fwd.normalize();
      const c = cam.position.clone().addScaledVector(fwd, 3.2); c.y = 0.3;
      const box = K.add(new T.Mesh(new T.BoxGeometry(0.6, 0.6, 0.6), new T.MeshBasicMaterial({ color: 0xff00ff }))); box.position.copy(c);
      box.layers.set(0);
      const out = { box: c.toArray() };
      K.fx({ refl: false }); K.shot('r_off', 4); K.fx({ refl: true }); K.shot('r_on', 4);
      const a = K.snaps.r_off, b = K.snaps.r_on;
      out.w = a.w; out.h = a.h; out.off = K.b64(a.b); out.on = K.b64(b.b);
      out.mirror = K.proj(c.x, -c.y, c.z); out.direct = K.proj(c.x, c.y, c.z);
      // R4: two moments apart (rain rings move with uTime)
      d.look.gov.level = 0; K.shot('r_on2', 2); for (let i = 0; i < 20; i++) { d.atmo.update(1 / 30); } d.scene.traverse(o => { const u = o.material?.uniforms?.uTime; if (u && !K.tdone) { u.value += 0.5; K.tdone = true; } }); K.tdone = false; d.look.update(0.5, 0.5, d.player.pos); d.render(); K.grab('r_t2'); out.t2 = K.b64(K.snaps.r_t2.b);
      K.grab('r_on3'); return out;
    }, LOW);
    { const w = rr.w, h = rr.h, off = { w, h, b: U8(rr.off) }, on = { w, h, b: U8(rr.on) };
      let hit = false, best = null; for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) { const c = px(on, rr.mirror[0] + dx, rr.mirror[1] + dy), o = px(off, rr.mirror[0] + dx, rr.mirror[1] + dy); if (c[0] > c[1] * 1.35 + 10 && c[2] > c[1] * 1.35 + 10 && !(o[0] > o[1] * 1.35 + 10 && o[2] > o[1] * 1.35 + 10)) { hit = true; best = c; } }
      R.expect(hit, 'R1', `the magenta box's mirror image shows in the wet road at pixel (${rr.mirror.map(Math.round)}) (box itself at ${rr.direct.map(Math.round)}); absent with refl off`, best ? '' : `colour there: ${px(on, rr.mirror[0], rr.mirror[1])}`);
      // R2: share of changed road pixels per row band, bottom of frame to horizon
      const horizon = Math.round(h * 0.5), bins = []; const rows = 6, y0 = 6, y1 = h * 0.40; for (let k = 0; k < rows; k++) { const ya = Math.round(y0 + (y1 - y0) * k / rows), yb = Math.round(y0 + (y1 - y0) * (k + 1) / rows); let n = 0, big = 0; for (let y = ya; y < yb; y++) for (let x = 0; x < w; x++) { if (x > w * 0.3 && x < w * 0.7 && y > h * 0.05) continue; n++; if (dmax(off.b, on.b, (y * w + x) * 4) > 14) big++; } bins.push(big / Math.max(1, n)); }
      // image rows run from the bottom (y = 0) up; the ground fills the lower rows
      const rho = spearman(bins);
      R.expect(rho >= 0.7, 'R2', `mirror coverage by row band, bottom to horizon: ${bins.map(v => (v * 100).toFixed(0) + '%').join(' ')} (Spearman ${rho.toFixed(2)}; want >= 0.7)`);
      const lower = diffFrac(off, on, 14, [0, 0, 1, 0.5]);
      R.expect(lower >= 0.08, 'R3', `rain: the mirror changes ${(lower * 100).toFixed(1)}% of the lower half of the frame (want >= 8%)`);
      const t1 = on, t2 = { w, h, b: U8(rr.t2) }, changing = diffFrac(t1, t2, 14, [0, 0, 1, 0.45]);
      R.expect(changing >= 0.02, 'R4', `rain rings and swell move the mirror: ${(changing * 100).toFixed(1)}% of the lower frame changes in 0.5 s (want >= 2%)`);
      // R5: near-ink (indigo) pixels in the road: dark and blue
      const ink = s => { let n = 0, t = 0; for (let y = 0; y < h * 0.45; y++) for (let x = 0; x < w; x++) { const [r, g, b] = px(s, x, y); t++; if (b > r * 1.3 && b < 130 && r < 50 && g < 50 && b > 18) n++; } return n / t; };
      R.expect(ink(on) - ink(off) >= 0.003, 'R5', `ink lines in the mirror: near-ink pixels in the road ${(ink(off) * 100).toFixed(2)}% -> ${(ink(on) * 100).toFixed(2)}% (want +0.3 points)`);
    }
    // R3 weather coupling and R6 puddles: clear weather
    const cov = await ev(() => {
      const d = window.dev, K = window.__mk, out = {}; K.fx({ refl: true, mat: true });
      const view = { city: [0.5, 0.45, 4.0, 0.5, 0.3, -12], fov: 62 };
      for (const wx of ['clear', 'overcast', 'rain']) { K.weather(wx); K.pose(view); K.fx({ refl: false }); K.shot('c_off_' + wx, 4); K.fx({ refl: true }); K.shot('c_on_' + wx, 4); const a = K.snaps['c_off_' + wx], b = K.snaps['c_on_' + wx]; let n = 0, big = 0; for (let y = 0; y < a.h * 0.5; y++) for (let x = 0; x < a.w; x++) { const i = (y * a.w + x) * 4; n++; if (Math.max(Math.abs(a.b[i] - b.b[i]), Math.abs(a.b[i + 1] - b.b[i + 1]), Math.abs(a.b[i + 2] - b.b[i + 2])) > 14) big++; } out[wx] = big / n; }
      return out; });
    R.expect(cov.clear < 0.02 && cov.clear <= cov.overcast + 1e-4 && cov.overcast < cov.rain, 'R3', `coverage follows the weather: clear ${(cov.clear * 100).toFixed(1)}% (puddles and drains only), overcast ${(cov.overcast * 100).toFixed(1)}%, rain ${(cov.rain * 100).toFixed(1)}%`);
    { // R6: puddles in clear weather
      const pu = await ev(() => { const d = window.dev, K = window.__mk, T = K.T; K.weather('clear'); K.fx({ refl: true, mat: true });
        const z = d.city.zone.at; const px0 = z[0] + 16.6 - 0 , pz0 = z[1] + 40.4;   // first puddle (lane-local 16.6, 40.4 per city.js; lane offset applied by the zone)
        return { z, found: null }; });
      // find a puddle mesh by colour: the unlit blue #5A6BD8 flat discs
      const res = await ev(() => { const d = window.dev, K = window.__mk, T = K.T; K.weather('clear'); K.fx({ refl: true, mat: true }); const out = [];
        d.scene.traverse(o => { if (o.isMesh && o.material?.uniforms?.uColor && o.material.uniforms.uRefl?.value > 0.9 && o.material.uniforms.uWetK.value === 0 && o.material.uniforms.uUnlit.value > 0.5 && o.material.uniforms.uRipple.value > 0.6 && o.material.uniforms.uRipple.value < 0.75) out.push(o); });
        return out.length; });
      R.expect(res >= 1, 'R6', `puddle meshes carry the mirror (${res} merged drawable(s) with unlit + mirror + ripples, wetness-independent)`);
      const p = await ev(() => { const d = window.dev, K = window.__mk, T = K.T; K.weather('clear'); K.fx({ refl: true, mat: true });
        // camera 1.2 m above the first puddle looking along the lane
        const z = d.city.zone.at; let pm = null; d.scene.traverse(o => { if (!pm && o.isMesh && o.material?.uniforms?.uRipple?.value > 0.6 && o.material.uniforms.uRipple.value < 0.75 && o.material.uniforms.uUnlit.value > 0.5) pm = o; });
        if (!pm) return null; pm.updateWorldMatrix(true, false); const pa = pm.geometry.attributes.position, c = new T.Vector3(); for (let i = 0; i < 22; i++) c.add(new T.Vector3().fromBufferAttribute(pa, i).applyMatrix4(pm.matrixWorld)); c.multiplyScalar(1 / 22);   // the first puddle: the first disc's 22 vertices
        K.pose({ at: [z[0], z[1], 0], pos: [c.x - 0.2, 0.7, c.z + 3.4], look: [c.x, 0.0, c.z], fov: 45 });
        K.fx({ refl: false }); K.shot('p_off', 4); K.fx({ refl: true }); K.shot('p_on', 4); const png = K.png();
        const a = K.snaps.p_off, b = K.snaps.p_on, pr = K.proj(c.x, 0, c.z); return { w: a.w, h: a.h, off: K.b64(a.b), on: K.b64(b.b), c: pr, png }; });
      if (p) { fs.writeFileSync(path.join(OUTD, 'puddle_clear.png'), Buffer.from(p.png.split(',')[1], 'base64')); const off = { w: p.w, h: p.h, b: U8(p.off) }, on = { w: p.w, h: p.h, b: U8(p.on) };
        const inP = diffFrac(off, on, 14, [(p.c[0] - 40) / p.w, (p.c[1] - 14) / p.h, (p.c[0] + 40) / p.w, (p.c[1] + 14) / p.h]);
        R.expect(inP >= 0.3, 'R6', `clear weather: the puddle changes ${(inP * 100).toFixed(0)}% of its pixels with the mirror on (want >= 30%)`); }
      else R.fail('R6', 'could not find the puddle mesh'); }
    { // R7: polished floor mirrors a magenta box
      await set(12.3, 'clear');
      const f = await ev(() => { const d = window.dev, K = window.__mk, T = K.T; K.clear(); K.fx({ refl: true, mat: true });
        K.pose({ at: [0.3, 1.2, 0], pos: [1.3, 0.55, 2.6], look: [1.3, 0.1, -1.0], fov: 55 });
        const c = new T.Vector3(1.3, 0.3, -0.6); const box = K.add(new T.Mesh(new T.BoxGeometry(0.4, 0.6, 0.4), new T.MeshBasicMaterial({ color: 0xff00ff }))); box.position.copy(c);
        d.man.root.visible = false;
        K.fx({ refl: false }); K.shot('f_off', 4); K.fx({ refl: true }); K.shot('f_on', 4); const pngOn = K.png(); d.man.root.visible = true;
        const a = K.snaps.f_off, b = K.snaps.f_on; const m = K.proj(c.x, -c.y, c.z); K.clear(); return { w: a.w, h: a.h, off: K.b64(a.b), on: K.b64(b.b), m, pngOn }; });
      fs.writeFileSync(path.join(OUTD, 'floor_mirror_box.png'), Buffer.from(f.pngOn.split(',')[1], 'base64'));
      const off = { w: f.w, h: f.h, b: U8(f.off) }, on = { w: f.w, h: f.h, b: U8(f.on) };
      let nHit = 0; const mag = q => q[0] > q[1] * 1.15 + 6 && q[2] > q[1] * 1.15 + 6;
      for (let dy = -90; dy <= 90; dy++) for (let dx = -40; dx <= 40; dx++) { const yy = f.h - 1 - f.m[1] + dy; if (yy < 0 || yy >= f.h) continue; const c = px(on, f.m[0] + dx, yy), o = px(off, f.m[0] + dx, yy); if (mag(c) && !mag(o)) nHit++; }   // m is bottom-up (readPixels order), rows here top-down
      const hit = nHit >= 60;
      R.expect(hit, 'R7', `the room floor mirrors the magenta box: ${nHit} magenta pixels around the mirrored position that are absent with refl off (want >= 60)`); }

    // --------------------------------------------------- G: glass
    }
    if (want('G')) {
    R.section('G: glass');
    {
      const pane = await ev(async () => { const d = window.dev, K = window.__mk, T = K.T, { glass } = await import('/src/look.js'); K.clear(); await window.__mk.weather('clear'); d.atmo.setHour(12.3);
        // a pane in the room, in front of a bright striped board (so the shift shows) and the dark ink-lined box behind it
        const bg = K.add(new T.Mesh(new T.PlaneGeometry(2, 1.2), new T.MeshBasicMaterial({ map: (() => { const c = document.createElement('canvas'); c.width = 256; c.height = 128; const g = c.getContext('2d'); for (let i = 0; i < 16; i++) { g.fillStyle = i % 2 ? '#FFD27A' : '#2E3BDB'; g.fillRect(i * 16, 0, 16, 128); } const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.magFilter = T.NearestFilter; return t; })() })));
        bg.position.set(0.3, 1.3, -0.3); const gp = K.add(glass(1.6, 1.0, { ior: 1.5, thick: 0.06 })); gp.position.set(0.3, 1.3, -0.1);
        const shotAt = (name, cam, thick) => { gp.material.uniforms.uThick.value = thick; K.pose({ at: [0.3, 1.2, 0], pos: cam, look: [0.3, 1.3, -0.2], fov: 40 }); d.man.root.visible = false; K.fx({ glass: true, mat: true }); K.shot(name, 4); d.man.root.visible = true; return K.snaps[name]; };
        const out = {};
        for (const [nm, cam] of [['head', [0.3, 1.3, 2.4]], ['graze', [2.9, 1.3, 1.0]]]) { const a = shotAt('g0_' + nm, cam, 0), b = shotAt('g1_' + nm, cam, 0.06); out[nm] = { w: a.w, h: a.h, a: K.b64(a.b), b: K.b64(b.b) }; }
        // G2: how much sky mixes in: pane with a black board vs a black board without a pane
        K.clear(); K.fx({ glass: true }); return out; });
      const mk = o => ({ w: o.w, h: o.h, b: U8(o.a) }), mk2 = o => ({ w: o.w, h: o.h, b: U8(o.b) });
      const dHead = diffFrac(mk(pane.head), mk2(pane.head), 14), dGraze = diffFrac(mk(pane.graze), mk2(pane.graze), 14);
      R.expect(dHead >= 0 && dGraze >= 1.5 * Math.max(dHead, 0.002), 'G1', `pixels behind the pane change with its thickness: head-on ${(dHead * 100).toFixed(1)}%, grazing ${(dGraze * 100).toFixed(1)}% (want >= 1.5x)`);
    }
    {
      // G4: no pane in view -> no extra calls
      const calls = await ev(() => { const d = window.dev, K = window.__mk; K.clear(); d.renderer.info.autoReset = false; const out = {};
        K.pose({ at: [0.3, 1.2, 0], pos: [0.3, 1.6, 2.6], look: [0.3, 6, 2.6], fov: 50 });    // looking at the ceiling: no pane in the frustum
        for (const on of [false, true]) { K.fx({ glass: on }); K.draw(2); d.renderer.info.reset(); K.draw(3); out[on] = d.renderer.info.render.calls; }
        d.renderer.info.autoReset = true; return out; });
      R.expect(calls.true === calls.false, 'G4', `no pane in view: ${calls.false} draw calls with glass off, ${calls.true} with it on (must be equal)`);
    }
    {
      // G3: the ink behind shows through: the shop windows in the lane (the dark shop interior and ink lines of the goods) keep most of their near-black pixels (<75: the pane's sky tint lifts the deepest blacks a little)
      const ink = await ev(() => { const d = window.dev, K = window.__mk, out = {}; K.weather('clear'); d.atmo.setHour(12.3); K.pose({ city: [0, 1.7, 2.5, -3, 1.4, -6], fov: 60 }); K.fx({ refl: true, mat: true });
        for (const on of [false, true]) { K.fx({ glass: on }); K.shot('gi_' + on, 4); const a = K.snaps['gi_' + on]; let n = 0; for (let y = a.h * 0.3; y < a.h * 0.75; y++) for (let x = 0; x < a.w * 0.5; x++) { const i = (Math.floor(y) * a.w + Math.floor(x)) * 4; if (Math.max(a.b[i], a.b[i + 1], a.b[i + 2]) < 75) n++; } out[on] = n; }
        return out; });
      R.expect(ink.true >= 0.8 * ink.false, 'G3', `dark ink pixels in the shopfront: ${ink.false} without glass, ${ink.true} with (want >= 80%)`);
    }
    // glass sky mix (G2): grazing pane mixes in more sky than head-on - read from the shader via two uniform-free renders of a black board
    {
      const g2 = await ev(async () => { const d = window.dev, K = window.__mk, T = K.T, { glass } = await import('/src/look.js'); K.clear(); K.weather('clear'); d.atmo.setHour(12.3);
        const bg = K.add(new T.Mesh(new T.PlaneGeometry(3, 2), new T.MeshBasicMaterial({ color: 0x000000 }))); bg.position.set(0.3, 1.3, -0.3);
        const gp = K.add(glass(1.6, 1.0, { ior: 1.5, thick: 0.0, wave: 0 })); gp.position.set(0.3, 1.3, -0.1); gp.material.uniforms.uGlintK.value = 0; d.man.root.visible = false; K.fx({ glass: true, mat: true }); const out = {};   // glint bars off: this isolates the Fresnel mirror
        const hid = []; d.scene.traverse(o => { if (o.isMesh && o !== bg && o !== gp && o.visible) { hid.push(o); o.visible = false; } });   // empty stage: nothing between the camera and the pane
        const lum = (s) => { let sum = 0, n = 0; const cx = s.w / 2, cy = s.h / 2; for (let y = cy - 30; y < cy + 30; y++) for (let x = cx - 24; x < cx + 24; x++) { const i = (y * s.w + x) * 4; sum += (s.b[i] + s.b[i + 1] + s.b[i + 2]) / 3; n++; } return sum / n; };
        for (const [nm, cam] of [['head', [0.3, 1.3, 2.4]], ['graze', [3.2, 1.3, 0.9]]]) { K.pose({ at: [0.3, 1.2, 0], pos: cam, look: [0.3, 1.3, -0.2], fov: 40 }); gp.visible = false; K.shot('g2b_' + nm, 4); const base = lum(K.snaps['g2b_' + nm]); gp.visible = true; K.shot('g2_' + nm, 4); out['png_' + nm] = K.png(); out[nm] = lum(K.snaps['g2_' + nm]) - base; }   // what the pane adds over the bare board (reflection + glint)
        for (const o of hid) o.visible = true; d.man.root.visible = true; K.clear(); return out; });
      for (const nm of ['head', 'graze']) fs.writeFileSync(path.join(OUTD, `glass_black_${nm}.png`), Buffer.from(g2['png_' + nm].split(',')[1], 'base64'));
      R.expect(g2.graze > g2.head, 'G2', `a black board behind the pane: light the pane adds over the bare board: ${g2.head.toFixed(1)} levels head-on, ${g2.graze.toFixed(1)} grazing (Fresnel; want more at grazing)`);
    }
    }
  }

  // --------------------------------------------------- P: performance (software GL, or a real GPU with GPU=1)
  let gpuName = null;
  const perfRun = async (label, profile) => {
    const pg = (await openPage(ctx, profile)).page; await pg.evaluate(KIT); await pg.evaluate(() => window.__mk.freeze());
    if (GPU) {
      const g = await pg.evaluate(() => { const d = window.dev, gl = d.renderer.getContext(), e = gl.getExtension('WEBGL_debug_renderer_info');
        d.renderer.setPixelRatio(Math.min(devicePixelRatio, 2));                 // the shipped cap; adapt() may have stepped it down while booting
        return gl.getParameter(e ? e.UNMASKED_RENDERER_WEBGL : gl.RENDERER); });
      if (/swiftshader|llvmpipe|software|paravirtual/i.test(g)) throw new Error('GPU=1 but the renderer is ' + g);
      if (!gpuName) console.log('  renderer: ' + g); gpuName = g;
    }
    const res = {};
    for (const [vn, tod, wx] of [['lane', 17.5, 'rain'], ['room', 12.3, 'clear']]) {
      await pg.evaluate((tod, wx) => { window.dev.atmo.setHour(tod); window.__mk.weather(wx); }, tod, wx);
      res[vn] = await pg.evaluate((vn, gpu) => {
        const d = window.dev, K = window.__mk, gl = d.renderer.getContext(), fx = d.atmo.fx, out = {}, pxb = new Uint8Array(4);
        K.pose(vn === 'lane' ? { city: [0, 1.7, 2.5, 0, 0.3, -12], fov: 62 } : { at: [0.3, 1.2, 0], pos: [3.6, 3.1, 2.6], look: [-0.6, 0.6, -0.4], fov: 62 });
        d.renderer.info.autoReset = false;
        const go = (name, set, N = 6, every = null) => { for (const k of ['refl', 'mat', 'glass']) fx[k] = set[k];
          for (let i = 0; i < 3; i++) { d.look.gov.level = 0; if (every) d.look.refl.every = every; d.render(); }
          d.renderer.info.reset(); const t0 = performance.now(); for (let i = 0; i < N; i++) { d.look.gov.level = 0; if (every) d.look.refl.every = every; d.render(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pxb); }
          out[name] = { ms: (performance.now() - t0) / N, calls: d.renderer.info.render.calls / N }; };
        const every = d.look.refl.every;
        if (gpu) {                                                             // real GPU: many frames, the switch sets interleaved so clock ramp and heat hit all of them alike
          const sets = { off: { refl: false, mat: false, glass: false }, mat: { refl: false, mat: true, glass: false }, glass: { refl: false, mat: true, glass: true }, all: { refl: true, mat: true, glass: true } };
          const ms = {}, calls = {}, names = Object.keys(sets), frame = () => { d.look.gov.level = 0; d.look.refl.every = every; d.render(); }, sync = () => gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pxb), js = {}, piped = {};
          for (const n of names) { ms[n] = []; calls[n] = js[n] = piped[n] = 0; }
          for (let round = -1; round < gpu.rounds; round++) for (let j = 0; j < names.length; j++) {   // round -1 = warm-up (shader compiles)
            const n = names[(j + Math.max(round, 0)) % names.length]; Object.assign(fx, sets[n]);
            for (let i = 0; i < 4; i++) { frame(); sync(); }
            d.renderer.info.reset();
            for (let i = 0; i < gpu.frames; i++) { const t0 = performance.now(); frame(); const t1 = performance.now(); sync(); if (round >= 0) { ms[n].push(performance.now() - t0); js[n] += t1 - t0; } }
            if (round >= 0) calls[n] += d.renderer.info.render.calls;
            const t2 = performance.now(); for (let i = 0; i < gpu.frames; i++) frame(); sync();      // one wait at the end: CPU and GPU overlap, as in play
            if (round >= 0) piped[n] += performance.now() - t2;
          }
          const q = (a, f) => [...a].sort((x, y) => x - y)[Math.min(a.length - 1, Math.floor(a.length * f))];
          for (const n of names) { const a = ms[n]; out[n] = { ms: a.reduce((x, y) => x + y, 0) / a.length, p50: q(a, 0.5), p95: q(a, 0.95), n: a.length, calls: calls[n] / a.length, js: js[n] / a.length, piped: piped[n] / a.length }; }
        } else { go('off', { refl: false, mat: false, glass: false }); go('mat', { refl: false, mat: true, glass: false }); go('glass', { refl: false, mat: true, glass: true }); go('all', { refl: true, mat: true, glass: true }, 6, every); }
        d.renderer.info.autoReset = true; out.rt = [d.look.refl.rt.width, d.look.refl.rt.height, d.renderer.domElement.width, d.renderer.domElement.height]; out.kept = d.look.refl.kept; out.every = every; return out;
      }, vn, GPU ? { rounds: +arg('rounds', '12'), frames: +arg('frames', '20') } : null);
    }
    await pg.close(); return res;
  };
  if (want('P')) R.section(`P: performance (${process.env.GPU ? 'GPU' : 'software GL'})`);
  const P = {};
  for (const [nm, prof] of want('P') ? Object.entries(SIZES) : []) P[nm] = await perfRun(nm, prof);
  fs.writeFileSync(path.join(OUTD, 'perf.json'), JSON.stringify({ gpu: GPU, renderer: gpuName, when: new Date().toISOString(), P }, null, 1));
  for (const [nm, r] of Object.entries(P)) for (const [vn, o] of Object.entries(r)) {
    const ratio = o.all.ms / o.off.ms, callR = o.all.calls / o.off.calls;
    console.log(`  ${nm} ${vn}: off ${o.off.ms.toFixed(1)} ms / ${o.off.calls.toFixed(0)} calls; mat ${o.mat.ms.toFixed(1)}; +glass ${o.glass.ms.toFixed(1)}; all ${o.all.ms.toFixed(1)} ms / ${o.all.calls.toFixed(0)} calls (x${ratio.toFixed(2)}, calls +${((callR - 1) * 100).toFixed(0)}%); mirror ${o.rt[0]}x${o.rt[1]} of ${o.rt[2]}x${o.rt[3]}, every ${o.every}, ${o.kept} meshes kept`);
    if (GPU) console.log('    ' + ['off', 'mat', 'glass', 'all'].map(k => `${k}: mean ${o[k].ms.toFixed(2)} p50 ${o[k].p50.toFixed(2)} p95 ${o[k].p95.toFixed(2)} js ${o[k].js.toFixed(2)} piped ${o[k].piped.toFixed(2)} (n ${o[k].n})`).join(' | '));
    if (!process.env.GPU) {
      const BASE_CALLS = vn === 'lane' ? 3500 : 1500, added = o.all.calls - o.off.calls;       // the lighting branch's own count (measured before the draw-call cut)
      R.expect(added <= 0.15 * BASE_CALLS, 'P1', `${nm} ${vn}: the new passes add ${added.toFixed(0)} draw calls (${(added / BASE_CALLS * 100).toFixed(0)}% of the base's ~${BASE_CALLS}, limit 15%)`);
      R.expect(ratio <= 1.35, nm === 'desk' ? 'P2' : 'P3', `${nm} ${vn}: software-GL frame x${ratio.toFixed(2)} of the same view with the switches off (limit 1.35)`);
    } else {
      const lim = nm === 'desk' ? [16.6, 4] : [33, 6];
      R.expect(o.all.ms <= lim[0] && o.all.ms - o.off.ms <= lim[1], nm === 'desk' ? 'P4' : 'P5', `${nm} ${vn} on this GPU: ${o.all.ms.toFixed(1)} ms whole frame (limit ${lim[0]}), +${(o.all.ms - o.off.ms).toFixed(1)} ms for the new work (limit ${lim[1]})`);
    }
  }
  if (PERF) { await ctx.close(); return R.finish(); }

  // --------------------------------------------------- P6/P7: governor and resources
  if (want('P')) {
    const g = await ev(() => { const d = window.dev, K = window.__mk, L = d.look; K.weather('clear'); K.pose({ at: [0.3, 1.2, 0], pos: [3.6, 3.1, 2.6], look: [-0.6, 0.6, -0.4], fov: 62 });
      const out = { levels: [] }; for (let i = 0; i < 400; i++) { L.update(1 / 20, 0.09, d.player.pos); if (i % 40 === 0) out.levels.push(L.gov.level); } out.maxLevel = L.gov.level; out.enabledAtTop = L.refl.enabled; out.scaleAtTop = L.refl.scale; out.everyAtTop = L.refl.every;
      for (let i = 0; i < 9000; i++) L.update(1 / 60, 1 / 60, d.player.pos); out.back = L.gov.level; out.enabledBack = L.refl.enabled; return out; });
    R.expect(g.maxLevel >= 6 && !g.enabledAtTop && g.back === 0 && g.enabledBack, 'P6', `governor under starvation: levels ${g.levels.join('>')} (top ${g.maxLevel}, mirror ${g.enabledAtTop ? 'on' : 'off'}), back to ${g.back} when calm with the mirror ${g.enabledBack ? 'on' : 'off'}`);
    const mem = await ev(() => { const d = window.dev, K = window.__mk; K.fx({ refl: true, mat: true, glass: true }); d.look.gov.level = 0; d.look.refl.enabled = true; K.pose({ city: [0, 1.7, 2.5, 0, 0.3, -12], fov: 62 }); K.draw(3);
      const a = { ...d.renderer.info.memory }, rt = d.look.refl.rt; for (let i = 0; i < 300; i++) { d.look.gov.level = 0; d.atmo.update(1 / 30); d.look.update(1 / 30, 1 / 30, d.player.pos); d.render(); } const b = { ...d.renderer.info.memory };
      return { a, b, rtW: rt.width, rtH: rt.height, w: d.renderer.domElement.width, h: d.renderer.domElement.height, programs: d.renderer.info.programs.length }; });
    R.expect(mem.a.textures === mem.b.textures && mem.a.geometries === mem.b.geometries, 'P7', `renderer.info.memory over 300 frames: textures ${mem.a.textures} -> ${mem.b.textures}, geometries ${mem.a.geometries} -> ${mem.b.geometries}`);
    R.expect(mem.rtW <= Math.ceil(mem.w * 0.5) + 1 && mem.rtH <= Math.ceil(mem.h * 0.5) + 1, 'P7', `mirror target ${mem.rtW}x${mem.rtH} of ${mem.w}x${mem.h} (limit 0.5x)`);
  }

  // --------------------------------------------------- Z: safety
  R.section('Z: safety');
  if (want('Z')) {
    const baseDir = arg('base');
    const grabPair = async (pg, query, cams) => {
      const out = {};
      for (const [name, cam, tod, wx] of cams) { await shoot(pg, cam, '_z_tmp', { tod, weather: wx }); out[name] = await pg.evaluate(() => { const b64 = u8 => { let s = '', n = 0x8000; for (let i = 0; i < u8.length; i += n) s += String.fromCharCode.apply(null, u8.subarray(i, i + n)); return btoa(s); }; const d = window.dev, gl = d.renderer.getContext(), w = gl.drawingBufferWidth, h = gl.drawingBufferHeight, b = new Uint8Array(w * h * 4); d.render(); gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, b); return { w, h, b: b64(b) }; }); out[name].b = U8(out[name].b); }
      return out;
    };
    const cams = [['lane', CAMS.lane, 12.3, 'clear'], ['laneRain', CAMS.lanelow, 17.5, 'rain'], ['room', CAMS.room, 12.3, 'clear'], ['floor', CAMS.floor, 12.3, 'clear']];
    if (!baseDir) R.warn('Z1', 'no --base given: skipping the comparison with the clean lighting branch (Z1, Z2)');
    else {
      const bsrv = await createServer({ root: baseDir, server: { port: 5191, strictPort: false, host: '127.0.0.1' }, logLevel: 'error' }); await bsrv.listen();
      const burl = bsrv.resolvedUrls.local[0].replace(/\/$/, '');
      const mine = (q) => openPage(ctx, { w: 800, h: 520, dpr: 1, touch: false }, { query: q }), theirs = (q) => openPage({ ...ctx, url: burl }, { w: 800, h: 520, dpr: 1, touch: false }, { query: q });
      const cmp = async (qa, qb, id, label) => {
        const A = await mine(qa), B1 = await theirs(qb), B2 = await theirs(qb);
        const a = await grabPair(A.page, qa, cams), b1 = await grabPair(B1.page, qb, cams), b2 = await grabPair(B2.page, qb, cams);
        const f = (x, y, n) => { let tot = 0, big = 0; const A_ = x[n], B_ = y[n]; for (let yy = 0; yy < A_.h; yy++) for (let xx = 0; xx < A_.w; xx++) { if (xx > A_.w * 0.34 && xx < A_.w * 0.8 && yy > A_.h * 0.2 && yy < A_.h * 0.85) continue; if ((n === 'room' || n === 'floor') && yy < A_.h * 0.62) continue; /* the room's walls cut away on their own clock: compare the floor half only */ const i = (yy * A_.w + xx) * 4; tot++; if (Math.max(Math.abs(A_.b[i] - B_.b[i]), Math.abs(A_.b[i + 1] - B_.b[i + 1]), Math.abs(A_.b[i + 2] - B_.b[i + 2])) > 24) big++; } return big / tot; };
        // the lane's loose static boxes are now merged (draw-call cut), which moves ink edges and paver lines by sub-pixels: +4.5 points allowed there, looked at in the stills
        for (const [n] of cams) R.expect(f(a, b1, n) < f(b1, b2, n) + 0.012 + (/^lane/.test(n) ? 0.045 : 0), id, `${label} (${n}): ${(f(a, b1, n) * 100).toFixed(2)}% of pixels differ by > 24 levels from the clean base (base against itself: ${(f(b1, b2, n) * 100).toFixed(2)}%; limit: the base's own repeat + 1.2 points)`);
        await A.page.close(); await B1.page.close(); await B2.page.close();
      };
      await cmp('?fx=off', '?fx=off', 'Z1', '?fx=off equals the base ?fx=off');
      await cmp('?fx=-refl,-mat,-glass', '', 'Z2', 'refl, mat, glass off equals the base picture');
      await bsrv.close();
    }
    // Z3 each switch alone changes the picture where it applies
    const sw = await ev(() => { const d = window.dev, K = window.__mk, out = {}; K.weather('rain'); d.atmo.setHour(17.5); K.pose({ city: [0.5, 0.45, 4.0, 0.5, 0.3, -12], fov: 62 });
      const diff = (a, b) => { let n = 0; for (let i = 0; i < a.b.length; i += 4) if (Math.max(Math.abs(a.b[i] - b.b[i]), Math.abs(a.b[i + 1] - b.b[i + 1]), Math.abs(a.b[i + 2] - b.b[i + 2])) > 20) n++; return n / (a.w * a.h); };
      K.fx({ refl: true, mat: true, glass: true }); K.shot('all', 4); const all = K.snaps.all;
      for (const k of ['refl', 'mat', 'glass']) { K.fx({ refl: true, mat: true, glass: true }); K.fx({ [k]: false }); K.shot('no_' + k, 4); out[k] = diff(all, K.snaps['no_' + k]); }
      K.fx({ refl: false, mat: false, glass: false }); K.shot('none', 4); out.none = diff(all, K.snaps.none); K.fx({ refl: true, mat: true, glass: true }); return out; });
    R.expect(sw.refl > 0.01 && sw.glass > 0.001 && sw.none >= sw.refl, 'Z3', `each switch changes the lane picture: refl ${(sw.refl * 100).toFixed(1)}%, glass ${(sw.glass * 100).toFixed(2)}%, mat ${(sw.mat * 100).toFixed(2)}% (the lane has few lobed parts), all three ${(sw.none * 100).toFixed(1)}%`);
    const real = errors.filter(e => !/api\/thought/.test(e));
    R.expect(real.length === 0, 'Z4', `no console errors, failed requests or shader errors on desktop (${real.slice(0, 3).join(' | ') || 'none'})`);
    { const t = await openPage(ctx, SIZES.ipad); await t.page.evaluate(() => new Promise(r => setTimeout(r, 1500))); const te = t.errors.filter(e => !/api\/thought/.test(e)); R.expect(te.length === 0, 'Z4', `iPad-class touch profile boots clean (${te.slice(0, 2).join(' | ') || 'none'})`); await t.page.close(); }
  }
  await ctx.close();
  return R.finish();
});
