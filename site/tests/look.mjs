// LOOK BENCHMARK checks (LOOK_BENCHMARK.md). Boots the game headless, pins hour / weather / switches and checks pixels + numbers.
//   node tests/look.mjs                 every check
//   node tests/look.mjs --shots=name,.. only write review stills (build-cache/review/look/<name>.png)
//   CHROME=<chromium> node tests/look.mjs --url=http://127.0.0.1:5181
import { start, openPage, run, arg, sleep, reporter, ROOT } from './lib/harness.mjs';
import fs from 'node:fs';
import * as A from '../src/atmosphere.js';
import path from 'node:path';

const OUTD = path.resolve(ROOT, '../build-cache/review/look');
fs.mkdirSync(OUTD, { recursive: true });
export const CAMS = {
  city: { city: [0, 1.7, 2.5, 0, 1.6, -12], fov: 62 },                                 // [dx, dy, dz, lx, ly, lz] from the lane's entry
  cityhi: { city: [0, 6.5, 5, 0, 1.5, -10], fov: 60 },
  nature: { nature: [0, 1.6, 0, 0, 1.5, 8], fov: 62 },
  room: { at: [0.3, 1.2, 0], pos: [3.6, 3.1, 2.6], look: [-0.6, 0.6, -0.4], fov: 62 },
  roomwin: { at: [0.3, 1.2, 0], pos: [-1.7, 1.6, 0.4], look: [-1.7, 1.9, -3], fov: 55 },
  floor: { at: [0.3, 1.2, 0], pos: [0.3, 2.4, 1.2], look: [0.3, 0, -0.8], fov: 50 },
};

// pose the camera and read the canvas back (PNG data URL) or the raw pixels
export async function shoot(page, cam, { name = null, raw = false } = {}) {
  const r = await page.evaluate(async (c, name, raw) => {
    const d = window.dev, P = d.player;
    if (P.st.seated) P.stand(); P.cancelAuto(); P.keys.clear();
    let a = c.at || [0.3, 1.2, 0], pos = c.pos, look = c.look;
    const z = c.city ? d.city.zone.at : c.nature ? d.nature.zone.at : null;
    if (z) { const o = c.city || c.nature; a = [z[0], z[1], 0]; pos = [z[0] + o[0], o[1], z[1] + o[2]]; look = [z[0] + o[3], o[4], z[1] + o[5]]; }
    P.pos.set(a[0], 0, a[1]); d.man.root.position.set(a[0], 0, a[1]); P.st.heading = a[2] || 0; P.st.speed = 0;
    for (let i = 0; i < 6; i++) P.update(1 / 30, i / 30);
    d.man.root.updateMatrixWorld(true);
    d.city.update(0.05, P.pos); d.nature.update(0.05, P.pos); d.atmo.setOutdoor(!!z); for (let i = 0; i < 30; i++) d.atmo.update(0.1);
    const cam = d.camera; cam.position.set(...pos); cam.lookAt(...look); cam.fov = c.fov || 50; cam.clearViewOffset?.(); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    d.atmo.update(1 / 30); d.look.update(1 / 30, 1 / 30, P.pos);
    for (let i = 0; i < 3; i++) d.render();
    if (!raw) return d.renderer.domElement.toDataURL('image/png');
    const gl = d.renderer.getContext(), w = gl.drawingBufferWidth, h = gl.drawingBufferHeight, buf = new Uint8Array(w * h * 4);
    d.render(); gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, buf);
    return { w, h, data: Array.from(buf) };
  }, cam, name, raw);
  if (!raw && name) fs.writeFileSync(path.join(OUTD, name + '.png'), Buffer.from(r.split(',')[1], 'base64'));
  return r;
}
export const setLook = (page, { tod, weather, fx } = {}) => page.evaluate((tod, weather, fx) => {
  const a = window.dev.atmo; if (tod != null) a.setHour(tod); if (weather) { a.setWeather(weather); for (let i = 0; i < 400; i++) a.update(0.1); }
  if (fx) for (const k in fx) a.fx[k] = fx[k];
  a.update(1 / 30);
}, tod, weather, fx);

// ---------------------------------------------------------------- page-side kit: snapshots and pixel maths stay in the page
export const KIT = () => {
  const d = window.dev, T = d.THREE, K = window.__lk = { snaps: {}, T };
  K.freeze = () => { d.renderer.setAnimationLoop(null); };
  K.pose = c => { const P = d.player; if (P.st.seated) P.stand(); P.cancelAuto(); P.keys.clear(); const a = c.at || [0.3, 1.2, 0]; P.pos.set(a[0], 0, a[1]); d.man.root.position.set(a[0], 0, a[1]); P.st.heading = a[2] || 0; P.st.speed = 0;
    const cam = d.camera; cam.position.set(...c.pos); cam.lookAt(...c.look); cam.fov = c.fov || 50; cam.updateProjectionMatrix(); cam.updateMatrixWorld(); };
  K.dbg = v => { d.scene.traverse(o => { const u = o.material?.uniforms; if (u?.uShadowDbg) { u.uShadowDbg.value = v; } }); };
  K.draw = () => { d.look.gov.level = 0; d.atmo.update(1 / 30); d.look.update(1 / 30, 1 / 30, d.player.pos); d.render(); };
  K.grab = name => { const gl = d.renderer.getContext(), w = gl.drawingBufferWidth, h = gl.drawingBufferHeight, b = new Uint8Array(w * h * 4); gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, b); K.snaps[name] = { w, h, b }; return { w, h }; };
  K.shot = name => { K.draw(); return K.grab(name); };
  K.at = (name, x, y) => { const s = K.snaps[name]; const i = (y * s.w + x) * 4; return [s.b[i], s.b[i + 1], s.b[i + 2]]; };   // y from the bottom, as readPixels and proj give it
  K.proj = (x, y, z) => { const s = K.snaps.last || { w: d.renderer.domElement.width, h: d.renderer.domElement.height }; const v = new T.Vector3(x, y, z).project(d.camera); return [Math.round((v.x * 0.5 + 0.5) * s.w), Math.round((v.y * 0.5 + 0.5) * s.h)]; };
  K.lum = c => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
  K.mean = (name, f = null) => { const s = K.snaps[name]; let a = 0, n = 0; for (let i = 0; i < s.b.length; i += 4) { a += K.lum([s.b[i], s.b[i + 1], s.b[i + 2]]); n++; } return a / n; };
  K.diff = (a, b, thr = 6) => { const A_ = K.snaps[a], B_ = K.snaps[b]; let n = 0, mx = 0, tot = A_.w * A_.h; for (let i = 0; i < A_.b.length; i += 4) { const m = Math.max(Math.abs(A_.b[i] - B_.b[i]), Math.abs(A_.b[i + 1] - B_.b[i + 1]), Math.abs(A_.b[i + 2] - B_.b[i + 2])); if (m > thr) n++; if (m > mx) mx = m; } return { frac: n / tot, max: mx }; };
  K.sat = name => { const s = K.snaps[name]; let a = 0, n = 0; for (let i = 0; i < s.b.length; i += 4) { const r = s.b[i], g = s.b[i + 1], b = s.b[i + 2], mx = Math.max(r, g, b), mn = Math.min(r, g, b); if (mx > 30) { a += (mx - mn) / mx; n++; } } return a / n; };
  // isolated wrong pixels in a debug (shadow) view: dark among bright / bright among dark = acne / light leaks
  K.speckle = (name, box = null) => { const s = K.snaps[name], g = (x, y) => s.b[((y) * s.w + x) * 4]; let lit = 0, bad = 0; const [x0, y0, x1, y1] = box || [2, 2, s.w - 3, s.h - 3];
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) { const c = g(x, y); const nb = [g(x - 1, y), g(x + 1, y), g(x, y - 1), g(x, y + 1), g(x - 1, y - 1), g(x + 1, y + 1), g(x + 1, y - 1), g(x - 1, y + 1)];
      const nbMin = Math.min(...nb), nbMax = Math.max(...nb); if (nbMin > 200) { lit++; if (c < 90) bad++; } else if (nbMax < 55 && c > 200) bad++; }
    return { lit, bad }; };
  return true;
};

const pos = (a) => a;
if (import.meta.url === `file://${process.argv[1]}`) run(async () => {
  const R = reporter('look');
  const D2R = Math.PI / 180;

  // ======================================================= units: atmosphere.js is pure
  R.section('A: sun, sky, colour (unit)');
  const doyOf = (y, m, d) => A.dayOfYear(new Date(Date.UTC(y, m - 1, d)));
  const fmt = h => `${Math.floor(h)}:${String(Math.round((h % 1) * 60)).padStart(2, '0')}`;
  for (const [nm, doy, rise, set, noon] of [['equinox', doyOf(2026, 3, 20), 6.33, 18.5, 61.4], ['dec', doyOf(2026, 12, 11), 7.08, 17.43, 38.0], ['jun solstice', doyOf(2026, 6, 21), 5.4, 19.37, 84.8]]) {
    const t = A.sunTimes(doy); let best = 0; for (let h = 10; h < 14; h += 1 / 30) best = Math.max(best, A.solar(h, doy).el / D2R);
    R.expect(Math.abs(t.rise - rise) < 20 / 60 && Math.abs(t.set - set) < 20 / 60, 'A1', `${nm}: sunrise ${fmt(t.rise)} sunset ${fmt(t.set)} within 20 min of ${fmt(rise)} / ${fmt(set)}`);
    R.expect(Math.abs(best - noon) < 1.5, 'A1', `${nm}: noon elevation ${best.toFixed(1)} deg (want ${noon} +-1.5)`);
  }
  const rb = K_ => { const c = A.kelvin(K_); return c[0] / Math.max(c[2], 0.01); };
  R.expect(rb(2000) > rb(3500) && rb(3500) > rb(5600) && rb(5600) > rb(10000), 'A2', 'colour temperature: red/blue ratio falls from 2000 K to 10000 K');
  R.expect(A.sunKelvin(0) < 2200 && A.sunKelvin(60 * D2R) > 5400, 'A2', `sun is ${Math.round(A.sunKelvin(0))} K at the horizon and ${Math.round(A.sunKelvin(60 * D2R))} K high`);
  const ms = Date.UTC(2026, 11, 11, 6);
  let worst = { key: 0, amb: 0, ev: 0, sky: 0, dir: 0 }, prev = A.lightAt(0, A.WEATHER.clear, ms);
  for (let m = 1; m <= 1440; m++) { const S = A.lightAt(m / 60, A.WEATHER.clear, ms);
    const dd = (a, b) => Math.max(...a.map((v, i) => Math.abs(v - b[i])));
    worst.key = Math.max(worst.key, dd(S.keyCol, prev.keyCol)); worst.amb = Math.max(worst.amb, dd(S.ambCol, prev.ambCol)); worst.ev = Math.max(worst.ev, Math.abs(S.ev - prev.ev));
    worst.sky = Math.max(worst.sky, dd(S.horizon, prev.horizon), dd(S.zenith, prev.zenith)); worst.dir = Math.max(worst.dir, dd(S.keyDir, prev.keyDir)); prev = S; }
  R.expect(worst.key < 0.025 && worst.amb < 0.025 && worst.ev < 0.025 && worst.sky < 0.04, 'A3', `no steps over a day: largest change in one minute (key ${worst.key.toFixed(4)} amb ${worst.amb.toFixed(4)} ev ${worst.ev.toFixed(4)} sky ${worst.sky.toFixed(4)} per minute)`);
  R.expect(worst.dir < 0.05, 'A3', `key direction glides when the sun hands over to the moon (max ${worst.dir.toFixed(4)} per minute)`);
  const sk = [-20, -9, -3, 0, 6, 20, 60].map(e => A.skyColors(e)); const lumOf = c => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
  R.expect(sk.slice(0, 6).every((s, i, a) => i === 0 || lumOf(s.zenith) >= lumOf(a[i - 1].zenith) - 1e-6) && lumOf(sk[6].zenith) < lumOf(sk[5].zenith), 'A4', 'sky zenith brightens monotonically with sun elevation up to 20 deg, then deepens toward the overhead blue');
  R.expect(sk[3].horizon[0] > sk[3].horizon[2] && sk[6].zenith[2] > sk[6].zenith[0], 'A4', 'sunset horizon is warm, noon zenith is blue');
  R.expect(A.lightAt(12, A.WEATHER.clear, ms).stars === 0 && A.lightAt(1, A.WEATHER.clear, ms).stars > 0.9 && A.lightAt(1, A.WEATHER.overcast, ms).stars < 0.1, 'A4', 'stars: none by day, full at night, hidden under overcast');
  const phase = d => A.moonPhase(Date.UTC(2026, 11, d, 12)).lit;
  R.expect(phase(9) < 0.08 && phase(24) > 0.9 && phase(17) > 0.35 && phase(17) < 0.65, 'A5', `moon phase from the date: new ${phase(9).toFixed(2)} (9 Dec), first quarter ${phase(17).toFixed(2)}, full ${phase(24).toFixed(2)} (24 Dec)`);
  const hueOf = c => { const [r, g, b] = c, mx = Math.max(r, g, b), mn = Math.min(r, g, b), dl = mx - mn || 1e-6; let h = mx === r ? ((g - b) / dl) % 6 : mx === g ? (b - r) / dl + 2 : (r - g) / dl + 4; return ((h * 60) + 360) % 360; };
  const hueGap = (a, b) => { const x = Math.abs(hueOf(a) - hueOf(b)); return Math.min(x, 360 - x); };
  const blueness = c => c[2] / Math.max(c[0], 1e-3);
  for (const [nm, h, minBlue] of [['noon', 12.3, 1.12], ['golden hour', 16.4, 1.4]]) {
    const S = A.lightAt(h, A.WEATHER.clear, ms), { lit, shade } = A.bandColors(S, [0.8, 0.8, 0.8]), ratio = lumOf(shade) / lumOf(lit), cool = blueness(shade) / blueness(lit);
    R.expect(ratio > 0.3 && ratio < 0.8 && cool > minBlue, 'A6', `${nm}: shadow/lit luminance ${ratio.toFixed(2)} (0.3-0.8); shadow is ${((cool - 1) * 100).toFixed(0)}% bluer than the lit side (want >= ${Math.round((minBlue - 1) * 100)}%)`);
  }
  { const Sg = A.lightAt(16.4, A.WEATHER.clear, ms), { lit } = A.bandColors(Sg, [0.8, 0.8, 0.8]), Sn = A.lightAt(12.3, A.WEATHER.clear, ms), { lit: ln } = A.bandColors(Sn, [0.8, 0.8, 0.8]);
    R.expect(lit[0] / lit[2] > ln[0] / ln[2] * 1.2, 'A6', 'golden-hour key is warmer than noon key (R/B up >= 20%)'); }
  { const c = A.lightAt(12.3, A.WEATHER.clear, ms), o = A.lightAt(12.3, A.WEATHER.overcast, ms);
    R.expect(o.shadowAmt < 0.15 * c.shadowAmt && o.shadeK < 0.5 * c.shadeK && o.sat < 0.8 * c.sat, 'B5', `overcast: cast shadows ${(o.shadowAmt / c.shadowAmt * 100).toFixed(0)}% of clear, shade band ${(o.shadeK / c.shadeK * 100).toFixed(0)}%, saturation ${(o.sat / c.sat * 100).toFixed(0)}%`); }
  R.expect(A.WEATHER_KINDS.join() === 'clear,breezy,overcast,rain,storm,fog' && ['clear', 'breezy', 'overcast', 'rain', 'storm'].every(k => A.WEATHER[k]), 'C3', 'weather kinds cover the sim\'s kinds (clear, breezy, overcast, rain, storm) plus fog');
  { const a = A.makeAtmosphere({ shared: null, query: '' }); a.setOutdoor(false); a.update(5);
    const inDay = a.exposureOffset(A.lightAt(12.3, A.WEATHER.clear, ms)); a.setOutdoor(true); a.update(10); const outDay = a.exposureOffset(A.lightAt(12.3, A.WEATHER.clear, ms)), outNight = a.exposureOffset(A.lightAt(1, A.WEATHER.clear, ms)); a.setOutdoor(false); a.update(10); const inNight = a.exposureOffset(A.lightAt(1, A.WEATHER.clear, ms));
    R.expect(outDay < inDay && outNight > inNight, 'C4', `exposure: day inside ${inDay.toFixed(2)} EV > outside ${outDay.toFixed(2)}; night outside ${outNight.toFixed(2)} > inside ${inNight.toFixed(2)}`); }
  { const g = A.parseFx('?fx=off,+shadow'); const h = A.parseFx('?fx=-bloom,-ao'); const z = A.parseFx('');
    R.expect(Object.values(z).every(Boolean) && !h.bloom && !h.ao && h.shadow && g.shadow && !g.bloom && !g.sky, 'F2', 'switches parse: default all on; -x subtracts; off,+x adds'); }

  // ======================================================= pixels
  const ctx = await start();
  const { page, errors } = await openPage(ctx, { w: 800, h: 520, dpr: 1, touch: false });
  const shots = arg('shots');
  if (shots) {
    for (const spec of shots.split(',')) {
      const [cam, tod, weather, fx] = spec.split('@');
      const fxo = {}; if (fx === 'off') for (const k of Object.keys(await page.evaluate(() => window.dev.atmo.fx))) fxo[k] = false; else if (fx) for (const t of fx.split('+')) fxo[t.replace('-', '')] = !t.startsWith('-');
      await setLook(page, { tod: parseFloat(tod), weather: weather && weather !== '-' ? weather : 'clear', fx: Object.keys(fxo).length ? fxo : undefined });
      await shoot(page, CAMS[cam], { name: spec.replace(/[@+]/g, '_') });
      await setLook(page, { fx: Object.fromEntries(Object.keys(await page.evaluate(() => window.dev.atmo.fx)).map(k => [k, true])) });
      console.log('shot', spec);
    }
    if (errors.length) console.log('errors:', [...new Set(errors)].slice(0, 5).join(' | '));
    await ctx.close(); return 0;
  }
  await page.evaluate(KIT);
  const ev = (fn, ...a) => page.evaluate(fn, ...a);
  const ALL = await ev(() => Object.keys(window.dev.atmo.fx));
  const fxSet = (on, off = []) => ev((ALL, on, off) => { for (const k of ALL) window.dev.atmo.fx[k] = on.includes(k) || on === 'all'; for (const k of off) window.dev.atmo.fx[k] = false; }, ALL, on === 'all' ? 'all' : on, off);
  const only = on => fxSet(on), allBut = off => ev((ALL, off) => { for (const k of ALL) window.dev.atmo.fx[k] = !off.includes(k); }, ALL, off);
  const L = { tod: 12.3, weather: 'clear' };
  await setLook(page, { tod: 12.3, weather: 'clear' }); await ev(() => window.__lk.freeze());
  const shelfCam = { at: [0.3, 1.2, 0], pos: [1.0, 1.7, 0.6], look: [1.5, 0.7, -2.5], fov: 50 };
  const roomCam = { at: [0.3, 1.2, 0], pos: [3.6, 3.1, 2.6], look: [-0.6, 0.6, -0.4], fov: 62 };

  R.section('B: shadows');
  {
    // a synthetic caster: a 0.5 m box on open floor, sun fixed at noon; find its shadow on the floor with the debug view
    const box = await ev(() => { const K = window.__lk, d = window.dev, T = K.T;
      let proto = null; d.scene.traverse(o => { if (!proto && o.isMesh && o.material?.uniforms?.uColor && !o.userData.wall && !o.material.transparent && !(o.material.uniforms.uUnlit.value > 0.5)) proto = o; });
      const m = new T.Mesh(new T.BoxGeometry(0.5, 0.5, 0.5), proto.material); m.position.set(1.4, 0.25, 2.0); m.name = 'lk-box'; d.scene.add(m); m.updateMatrixWorld(true); K.box = m;
      d.atmo.setHour(12.3); d.atmo.update(1 / 30); const k = d.atmo.state.keyDir; return { key: k }; });
    const cam = { at: [-2.5, 1.0, 0], pos: [1.4, 4.2, 0.9], look: [1.4, 0, 2.0], fov: 40 };
    await ev(c => { const K = window.__lk; K.pose(c); K.dbg(2); }, cam);
    await ev(() => { window.__lk.shot('last'); });
    // floor points just outside the box on the shadow side, along the key's ground projection
    const geo = await ev(() => { const K = window.__lk, d = window.dev; const k = d.atmo.state.keyDir, h = 0.5, el = Math.asin(k[1]), L = h / Math.tan(el); const gx = -k[0], gz = -k[2], gl = Math.hypot(gx, gz), ux = gx / gl, uz = gz / gl; // away from the sun
      const pt = (dist) => { // distance from the box's centre along the shadow axis, measured beyond the box edge in that direction
        const ex = Math.abs(ux) > 1e-6 ? 0.25 / Math.abs(ux) : 1e9, ez = Math.abs(uz) > 1e-6 ? 0.25 / Math.abs(uz) : 1e9, edge = Math.min(ex, ez);
        const t = edge + dist; return K.proj(1.4 + ux * t, 0, 2.0 + uz * t); };
      const vals = n => { const s = K.snaps.last, p = pt(n), v = K.at('last', Math.min(Math.max(p[0], 0), s.w - 1), Math.min(Math.max(p[1], 0), s.h - 1))[0]; return v; };
      return { L, contact: vals(0.03), mid: vals(L * 0.45), beyond: vals(L + 0.35), sunside: (() => { const p = K.proj(1.4 + k[0] / Math.hypot(k[0], k[2]) * 0.45, 0, 2.0 + k[2] / Math.hypot(k[0], k[2]) * 0.45); return K.at('last', p[0], p[1])[0]; })() }; });
    R.expect(geo.contact < 60, 'B3', `no peter-panning: floor 3 cm from the box's foot is in shadow (debug value ${geo.contact}, shadow length ${geo.L.toFixed(2)} m)`);
    R.expect(geo.mid < 60 && geo.beyond > 150, 'B1', `shadow lands where the sun says: dark mid-shadow (${geo.mid}), lit ${geo.L.toFixed(2)} m + 0.35 m out (${geo.beyond})`);
    R.expect(geo.sunside > 150, 'B1', `sun side of the box is lit (${geo.sunside})`);
    // acne on lit open floor: isolated wrong pixels over a frame of floor and walls
    await ev(c => { const K = window.__lk; K.pose(c); }, { at: [-2.5, 1.0, 0], pos: [0.3, 2.6, 2.6], look: [0.3, 0.2, 0.2], fov: 60 });
    await ev(() => window.__lk.dbg(2));
    const ac = await ev(() => { const K = window.__lk; K.shot('acne'); return K.speckle('acne'); });
    R.expect(ac.lit > 20000 && ac.bad / ac.lit < 0.0005, 'B2', `no acne: ${ac.bad} stray pixels in ${ac.lit} lit pixels (${(ac.bad / ac.lit * 100).toFixed(3)}%, limit 0.05%)`);
    // stability: the focus moves by a third of a texel (the man "moves"); the map is snapped so the shadow must not swim
    const st = await ev(() => { const K = window.__lk, d = window.dev, P = d.player.pos; K.shot('st0'); const tx = d.look.shadow.texel; const o = { x: P.x, z: P.z };
      d.look.update(1 / 30, 1 / 30, { x: o.x + tx * 0.3, z: o.z }); d.render(); K.grab('st1'); d.look.update(1 / 30, 1 / 30, { x: o.x, z: o.z }); return K.diff('st0', 'st1', 40); });
    R.expect(st.frac < 0.004, 'B4', `shadows hold still when the box follows him by 0.3 texel: ${(st.frac * 100).toFixed(3)}% of pixels changed (limit 0.4%)`);
    await ev(() => { window.__lk.dbg(0); const d = window.dev; d.scene.remove(window.__lk.box); });
  }
  {
    // AO: crease darker than open floor, and it never brightens anything
    await ev(c => window.__lk.pose(c), roomCam);
    const ao = await ev(() => { const K = window.__lk, d = window.dev; const a = d.atmo.fx;
      a.ao = false; K.shot('ao0'); a.ao = true; K.shot('ao1');
      const base = K.at('ao0', 0, 0); let brighter = 0, darker = 0, tot = 0; const s0 = K.snaps.ao0, s1 = K.snaps.ao1; for (let i = 0; i < s0.b.length; i += 4) { const l0 = K.lum([s0.b[i], s0.b[i + 1], s0.b[i + 2]]), l1 = K.lum([s1.b[i], s1.b[i + 1], s1.b[i + 2]]); if (l1 > l0 + 6) brighter++; if (l1 < l0 - 8) darker++; tot++; }
      return { brighter: brighter / tot, darker: darker / tot }; });
    R.expect(ao.darker > 0.01 && ao.brighter < 0.002, 'B6', `AO darkens creases (${(ao.darker * 100).toFixed(1)}% of pixels) and never brightens (${(ao.brighter * 100).toFixed(2)}% > +6)`);
  }

  R.section('C: atmosphere');
  {
    // fog: identical red patches, same angular size, 3 m and 40 m out, out in the open (outdoor factor 1)
    const fg = await ev(() => { const K = window.__lk, d = window.dev, T = K.T; d.atmo.setOutdoor(true); for (let i = 0; i < 60; i++) d.atmo.update(0.2);
      const cam = d.camera; K.pose({ at: [0.3, 1.2, 0], pos: [0, 2, 0], look: [0, 2, -10], fov: 50 });
      const mk = (dist, ang) => { const m = new T.Mesh(new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial({ color: '#E02020', side: T.DoubleSide })); const sz = dist * 0.18;
        m.scale.set(sz, sz, 1); const dir = new T.Vector3(Math.sin(ang), 0, -Math.cos(ang)); m.position.set(0, 2, 0).addScaledVector(dir, dist); m.lookAt(0, 2, 0); d.scene.add(m); return m; };
      const near = mk(3, -0.2), far = mk(40, 0.2); K.shot('fog'); const pn = K.proj(near.position.x, 2, near.position.z), pf = K.proj(far.position.x, 2, far.position.z);
      const cn = K.at('fog', ...pn), cf = K.at('fog', ...pf); d.scene.remove(near); d.scene.remove(far); d.atmo.setOutdoor(false); for (let i = 0; i < 60; i++) d.atmo.update(0.2);
      return { cn, cf, fogCol: d.atmo.state.fogCol.map(v => Math.round(v * 255)), pn, pf }; });
    const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
    const shift = 1 - dist(fg.cf, fg.fogCol) / dist(fg.cn, fg.fogCol);
    R.expect(shift >= 0.12, 'C1', `aerial perspective: the same red at 40 m sits ${(shift * 100).toFixed(0)}% closer to the fog colour than at 3 m (limit 12%) [near ${fg.cn} far ${fg.cf} fog ${fg.fogCol}]`);
  }
  {
    await ev(c => window.__lk.pose(c), roomCam);
    const wx = await ev(() => { const K = window.__lk, d = window.dev, a = d.atmo; const run = (k) => { a.setWeather(k); for (let i = 0; i < 400; i++) a.update(0.1); K.dbg(2); K.shot('wx_sh_' + k); K.dbg(0); K.shot('wx_' + k); return K.sat('wx_' + k); };
      const out = {}; for (const k of ['clear', 'overcast']) out[k] = run(k); a.setWeather('clear'); for (let i = 0; i < 400; i++) a.update(0.1);
      const shadowPix = n => { const s = K.snaps[n]; let dk = 0, t = 0; for (let i = 0; i < s.b.length; i += 4) { t++; if (s.b[i] < 60) dk++; } return dk / t; };
      d.atmo.fx.shadow = false; a.setWeather('clear'); for (let i = 0; i < 400; i++) a.update(0.1); K.dbg(2); K.shot('wx_sh_none'); K.dbg(0); d.atmo.fx.shadow = true;     // ink, sprites: dark with no shadows at all
      const base = shadowPix('wx_sh_none'); out.shClear = shadowPix('wx_sh_clear') - base; out.shOver = Math.max(0, shadowPix('wx_sh_overcast') - base); return out; });
    R.expect(wx.overcast < wx.clear * 0.85, 'C2', `overcast desaturates the frame (${(wx.overcast / wx.clear * 100).toFixed(0)}% of clear saturation, limit 85%)`);
    R.expect(wx.shClear > 0.02 && wx.shOver < wx.shClear * 0.1, 'C2', `overcast removes the sun's cast shadows: shadowed pixels ${(wx.shClear * 100).toFixed(1)}% of the frame -> ${(wx.shOver * 100).toFixed(1)}%`);
    // rain: streaks outdoors, none indoors
    const rn = await ev(() => { const K = window.__lk, d = window.dev, a = d.atmo; a.setWeather('rain'); for (let i = 0; i < 400; i++) a.update(0.1);
      a.setOutdoor(false); for (let i = 0; i < 60; i++) a.update(0.2); K.shot('rain_in'); a.setOutdoor(true); for (let i = 0; i < 60; i++) a.update(0.2); K.shot('rain_out');
      a.setWeather('overcast'); for (let i = 0; i < 400; i++) a.update(0.1); a.setOutdoor(false); for (let i = 0; i < 60; i++) a.update(0.2); K.shot('clear_in');
      a.setOutdoor(true); for (let i = 0; i < 60; i++) a.update(0.2); K.shot('clear_o2'); a.setWeather('rain'); for (let i = 0; i < 400; i++) a.update(0.1); K.shot('rain_o2');
      a.setWeather('clear'); for (let i = 0; i < 400; i++) a.update(0.1); a.setOutdoor(false); for (let i = 0; i < 60; i++) a.update(0.2);
      return { inside: K.diff('rain_in', 'clear_in', 12), outside: K.diff('rain_o2', 'clear_o2', 12) }; });
    R.expect(rn.outside.frac > 0.02, 'C2', `rain adds streaks and wetness outdoors (${(rn.outside.frac * 100).toFixed(1)}% of pixels change vs the same overcast without rain)`);
    R.expect(rn.inside.frac < 0.25 * rn.outside.frac + 0.002, 'C5', `rain is muffled inside the room (${(rn.inside.frac * 100).toFixed(1)}% vs ${(rn.outside.frac * 100).toFixed(1)}% outdoors)`);
  }

  R.section('D: final image');
  {
    await setLook(page, { tod: 12.3, weather: 'clear' }); await ev(c => window.__lk.pose(c), roomCam);
    const pal = await ev(() => { const K = window.__lk, d = window.dev; const a = d.atmo.fx; d.atmo.setOutdoor(false);
      for (const k of Object.keys(a)) a[k] = false; K.shot('pal_off'); for (const k of Object.keys(a)) a[k] = true; K.shot('pal_on');
      const lab = c => { const f = v => { v /= 255; return v > 0.04045 ? ((v + 0.055) / 1.055) ** 2.4 : v / 12.92; }; const r = f(c[0]), g = f(c[1]), b = f(c[2]);
        let x = (0.4124 * r + 0.3576 * g + 0.1805 * b) / 0.95047, y = 0.2126 * r + 0.7152 * g + 0.0722 * b, z = (0.0193 * r + 0.1192 * g + 0.9505 * b) / 1.08883; const q = t => t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116; return [116 * q(y) - 16, 500 * (q(x) - q(y)), 200 * (q(y) - q(z))]; };
      // 8 swatches on the right of the frame (walls, shelf, floor, rug): away from him; average a 7x7 block each
      const spots = [[540, 350], [430, 440], [640, 470], [380, 200], [330, 340], [770, 285], [610, 300], [150, 160]].map(([x, y]) => [x, 520 - y]);
      const avg = (n, [x, y]) => { let r = 0, g = 0, b = 0; for (let i = -3; i <= 3; i++) for (let j = -3; j <= 3; j++) { const c = K.at(n, x + i, y + j); r += c[0]; g += c[1]; b += c[2]; } return [r / 49, g / 49, b / 49]; };
      const dE = spots.map(p => { const a1 = lab(avg('pal_off', p)), b1 = lab(avg('pal_on', p)); return Math.hypot(a1[0] - b1[0], a1[1] - b1[1], a1[2] - b1[2]); });
      const hue = c => Math.atan2(c[2], c[1]) * 180 / Math.PI; const dH = spots.map(p => { const a1 = lab(avg('pal_off', p)), b1 = lab(avg('pal_on', p)); const x = Math.abs(hue(a1) - hue(b1)); return Math.min(x, 360 - x); });
      const lower = n => { const s = K.snaps[n]; let t = 0, c = 0; for (let y = 0; y < s.h * 0.45; y++) for (let x = 0; x < s.w; x++) { const i = (y * s.w + x) * 4; t += K.lum([s.b[i], s.b[i + 1], s.b[i + 2]]); c++; } return t / c; };
      return { dE, dH, hueMean: dH.reduce((a, b) => a + b, 0) / dH.length, mean: dE.reduce((a, b) => a + b, 0) / dE.length, lumOff: lower('pal_off'), lumOn: lower('pal_on') }; });
    R.expect(pal.mean <= 14 && pal.hueMean <= 10, 'D1', `palette drift at noon: mean dE ${pal.mean.toFixed(1)} (limit 14), mean hue shift ${pal.hueMean.toFixed(1)} deg (limit 10) over 8 swatches [dE ${pal.dE.map(v => v.toFixed(0)).join(',')}]`);
    R.expect(pal.lumOn > pal.lumOff * 0.7 && pal.lumOn < pal.lumOff * 1.5, 'D1', `no clipped or crushed frame: floor-region mean luminance ${pal.lumOn.toFixed(0)} vs ${pal.lumOff.toFixed(0)} with the look off`);
    // bloom on the bright record spines at night; flat wall untouched
    await setLook(page, { tod: 23, weather: 'clear' });
    const bl = await ev(c => { const K = window.__lk, d = window.dev, a = d.atmo.fx; K.pose(c); a.bloom = false; K.shot('b0'); a.bloom = true; K.shot('b1');
      const s0 = K.snaps.b0, s1 = K.snaps.b1; let gain = 0, n = 0, flat = 0, fn = 0;
      for (let y = 0; y < s0.h; y++) for (let x = 0; x < s0.w; x++) { const i = (y * s0.w + x) * 4, l0 = K.lum([s0.b[i], s0.b[i + 1], s0.b[i + 2]]), l1 = K.lum([s1.b[i], s1.b[i + 1], s1.b[i + 2]]);
        if (l0 < 70) { flat += Math.abs(l1 - l0); fn++; } if (l1 > l0 + 4) { gain++; } n++; }
      return { gainFrac: gain / n, darkDelta: flat / Math.max(1, fn) }; }, shelfCam);
    R.expect(bl.gainFrac > 0.002, 'D3', `bloom spills light around bright things at night (${(bl.gainFrac * 100).toFixed(2)}% of pixels lifted)`);
    R.expect(bl.darkDelta < 6, 'D3', `bloom leaves dark flat areas alone (mean change ${bl.darkDelta.toFixed(1)} levels, limit 6)`);
    // vignette
    await setLook(page, { tod: 12.3, weather: 'clear' });
    const vg = await ev(c => { const K = window.__lk, d = window.dev, a = d.atmo.fx; K.pose(c); a.vignette = false; K.shot('v0'); a.vignette = true; K.shot('v1');
      const s = K.snaps.v0, cf = (n, x, y) => { let t = 0; for (let i = -4; i <= 4; i++) for (let j = -4; j <= 4; j++) t += K.lum(K.at(n, x + i, y + j)); return t / 81; };
      return { corner: cf('v1', 8, 8) / Math.max(1, cf('v0', 8, 8)), center: cf('v1', s.w / 2 | 0, s.h / 2 | 0) / Math.max(1, cf('v0', s.w / 2 | 0, s.h / 2 | 0)) }; }, roomCam);
    R.expect(vg.corner / vg.center > 0.8 && vg.corner / vg.center < 0.95, 'D4', `vignette: corner ${vg.corner.toFixed(2)} vs centre ${vg.center.toFixed(2)} (ratio ${(vg.corner / vg.center).toFixed(2)}, want 0.80-0.95)`);
  }

  R.section('E: performance and resources');
  {
    await setLook(page, { tod: 12.3, weather: 'clear' }); await ev(c => window.__lk.pose(c), roomCam);
    const perf = await ev(() => { const K = window.__lk, d = window.dev, a = d.atmo.fx, names = Object.keys(a);
      const time = n => { for (let i = 0; i < 3; i++) K.draw(); const gl = d.renderer.getContext(); const t0 = performance.now(); for (let i = 0; i < n; i++) { K.draw(); } gl.finish(); const px = new Uint8Array(4); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); return (performance.now() - t0) / n; };
      for (const k of names) a[k] = false; const off = time(8); for (const k of names) a[k] = true; const on = time(8);
      const inf = d.renderer.info; inf.autoReset = false; inf.reset(); K.draw(); const info = { calls: inf.render.calls, tris: inf.render.triangles };
      for (const k of names) a[k] = false; inf.reset(); K.draw(); const info0 = { calls: inf.render.calls, tris: inf.render.triangles }; inf.autoReset = true;
      for (const k of names) a[k] = true;
      return { off, on, info, info0 }; });
    R.expect(perf.on / perf.off <= 2.3 && perf.info.calls <= perf.info0.calls * 1.85, 'E1', `frame cost with the look on vs off (software GL, 800x520, every full-screen pass costs real CPU here, so this overstates a GPU): ${perf.on.toFixed(0)} ms vs ${perf.off.toFixed(0)} ms = ${(perf.on / perf.off).toFixed(2)}x (limit 2.3x), draw calls limit +85% (was +65% before the room mirror: it adds ~13%): draw calls ${perf.info.calls} vs ${perf.info0.calls}, triangles ${(perf.info.tris / 1000).toFixed(0)}k vs ${(perf.info0.tris / 1000).toFixed(0)}k`);
    // governor: starve it of frame time, then give it back
    const gv = await ev(() => { const L_ = window.dev.look, g = L_.gov; g.level = 0; g.sum = g.n = 0; g.best = 1 / 60; const lv = [];
      for (let i = 0; i < 400; i++) { L_.update(0.03, 0.03, window.dev.player.pos); if (i % 100 === 99) lv.push(g.level); }
      const slowLevel = g.level; for (let i = 0; i < 4000; i++) L_.update(1 / 60, 1 / 60, window.dev.player.pos); return { lv, slowLevel, calmLevel: g.level }; });
    R.expect(gv.slowLevel >= 3 && gv.calmLevel < gv.slowLevel, 'E2', `governor sheds taps, then AO, then bloom when frames run long (levels ${gv.lv.join('>')}) and restores when calm (back to ${gv.calmLevel})`);
    const mem = await ev(() => { const K = window.__lk, d = window.dev; for (let i = 0; i < 5; i++) K.draw(); const m0 = { ...d.renderer.info.memory, programs: d.renderer.info.programs.length }; for (let i = 0; i < 120; i++) K.draw(); const m1 = { ...d.renderer.info.memory, programs: d.renderer.info.programs.length }; return { m0, m1 }; });
    R.expect(JSON.stringify(mem.m0) === JSON.stringify(mem.m1), 'E3', `no GL resources created per frame (textures ${mem.m0.textures}, geometries ${mem.m0.geometries}, programs ${mem.m0.programs} before and after 120 frames)`);
  }

  R.section('A7: window light');
  {
    const wcam = { at: [0.3, 1.2, 0], pos: [0.3, 3.0, 1.6], look: [-1.0, 0, -1.6], fov: 64 };
    const wl = async (tod, weather) => { await setLook(page, { tod, weather }); return ev(c => { const K = window.__lk, d = window.dev, a = d.atmo.fx; K.pose(c); d.atmo.setOutdoor(false); for (let i = 0; i < 80; i++) d.atmo.update(0.2);
      const avg = (n, [x, y]) => { let r = 0, g = 0, b = 0; for (let i = -3; i <= 3; i++) for (let j = -3; j <= 3; j++) { const q = K.at(n, x + i, y + j); r += q[0]; g += q[1]; b += q[2]; } return [r / 49, g / 49, b / 49]; };
      a.winlight = true; K.shot('wl1'); a.winlight = false; K.shot('wl0'); a.winlight = true;
      const pool = K.proj(-1.7, 0, -2.0), ctl = K.proj(1.3, 0, -0.5);
      return { pool: [avg('wl1', pool), avg('wl0', pool)], ctl: [avg('wl1', ctl), avg('wl0', ctl)] }; }, wcam); };
    const lm = c => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
    const day = await wl(12.3, 'clear'), cl = await wl(12.3, 'overcast'), nt = await wl(23, 'clear');
    const gain = o => lm(o.pool[0]) / Math.max(lm(o.pool[1]), 1) - 1, drift = o => Math.abs(lm(o.ctl[0]) / Math.max(lm(o.ctl[1]), 1) - 1);
    R.expect(gain(day) > 0.04 && drift(day) < 0.015, 'A7', `window light by day: floor pool +${(gain(day) * 100).toFixed(1)}% luminance (want >= 4%), control patch away from it ${(drift(day) * 100).toFixed(1)}% (want < 1.5%)`);
    R.expect(gain(cl) < gain(day) && gain(nt) < gain(day) && gain(nt) > 0.002, 'A7', `window light weaker under overcast (+${(gain(cl) * 100).toFixed(1)}%) and at night (+${(gain(nt) * 100).toFixed(1)}%), still present at night`);
    R.expect(nt.pool[0][2] - nt.pool[1][2] > nt.pool[0][0] - nt.pool[1][0], 'A7', `night window light is cool: it adds more blue (+${(nt.pool[0][2] - nt.pool[1][2]).toFixed(1)}) than red (+${(nt.pool[0][0] - nt.pool[1][0]).toFixed(1)})`);
  }

  R.section('F: switches and safety');
  {
    // every switch changes the picture when it has something to act on, and `off` puts the old compositor back
    await setLook(page, { tod: 12.3, weather: 'clear' });
    const sw = await ev(c => { const K = window.__lk, d = window.dev, a = d.atmo.fx, names = Object.keys(a); K.pose(c); d.atmo.setOutdoor(true); for (let i = 0; i < 60; i++) d.atmo.update(0.2);
      for (const k of names) a[k] = true; K.shot('sw_all'); const res = {};
      for (const k of names) { a[k] = false; K.shot('sw_' + k); res[k] = K.diff('sw_all', 'sw_' + k, 3).frac; a[k] = true; }
      for (const k of names) a[k] = false; K.shot('sw_none'); const none = K.diff('sw_all', 'sw_none', 3).frac; for (const k of names) a[k] = true; d.atmo.setOutdoor(false); for (let i = 0; i < 60; i++) d.atmo.update(0.2); return { res, none }; }, roomCam);
    await setLook(page, { tod: 23, weather: 'clear' });
    const swb = await ev(c => { const K = window.__lk, a = window.dev.atmo.fx; K.pose(c); a.bloom = true; K.shot('sb1'); a.bloom = false; K.shot('sb0'); a.bloom = true; return K.diff('sb1', 'sb0', 3).frac; }, shelfCam); sw.res.bloom = swb;
    for (const [k, v] of Object.entries(sw.res)) if (k !== 'weather' && k !== 'winlight') R.expect(v > 0.0005, 'F2', `-${k} changes the picture (${(v * 100).toFixed(2)}% of pixels)`);
    R.expect(sw.none > 0.1, 'F2', `fx=off differs strongly from fx=on (${(sw.none * 100).toFixed(0)}% of pixels)`);
  }
  // F1: ?fx=off against a clean checkout of main (give its dev server with --base=URL). The paper grain is re-seeded on twos from the
  // clock, so two runs cannot match bit for bit; what must match is every shape, colour and shadow band outside the man
  const baseUrl = arg('base');
  if (!baseUrl) R.warn('F1', 'skipped: pass --base=<dev server of a clean main> to compare ?fx=off with the old renderer');
  else {
    const cams = { room: roomCam, shelf: shelfCam };
    const grab = async (url, q) => { const o = await openPage({ ...ctx, url }, { w: 800, h: 520, dpr: 1, touch: false }, { query: q }); const out = {};
      await o.page.waitForFunction(() => window.dev.renderer.info.render.frame >= 150, { timeout: 180000 });   // same number of frames on both: the wall cutaway fades by frames, and a slower page would otherwise be caught mid-fade
      for (const [n, c] of Object.entries(cams)) out[n] = await o.page.evaluate(c => { const d = window.dev; d.renderer.setAnimationLoop(null); const P = d.player; if (P.st.seated) P.stand(); P.cancelAuto(); P.pos.set(0.3, 0, 1.2); d.man.root.position.set(0.3, 0, 1.2); P.st.heading = 0;
        const cam = d.camera; cam.position.set(...c.pos); cam.lookAt(...c.look); cam.fov = c.fov; cam.updateProjectionMatrix(); cam.updateMatrixWorld(); d.render(); d.render(); const g = d.renderer.getContext(), w = g.drawingBufferWidth, h = g.drawingBufferHeight, b = new Uint8Array(w * h * 4); d.render(); g.readPixels(0, 0, w, h, g.RGBA, g.UNSIGNED_BYTE, b); return { w, h, b: Array.from(b) }; }, c);
      await o.page.close(); return out; };
    // the wall cutaway fades by frame timing, so one pair of pages can be caught with a wall cut on one and not the other;
    // take the best of up to 3 pairs (a real regression is wrong in all of them)
    const best = {};
    for (let attempt = 0; attempt < 3 && !(Object.keys(cams).every(n => best[n]?.frac < 0.012)); attempt++) {
      const base = await grab(baseUrl, ''), off = await grab(ctx.url, '?fx=off');
      for (const n of Object.keys(cams)) { const a = base[n], b = off[n]; let big = 0, tot = 0, sum = 0;
        for (let y = 0; y < a.h; y++) for (let x = 0; x < a.w; x++) { if (x > a.w * 0.34 && x < a.w * 0.8 && y > a.h * 0.2 && y < a.h * 0.85) continue;   // him
          const i = (y * a.w + x) * 4, m = Math.max(Math.abs(a.b[i] - b.b[i]), Math.abs(a.b[i + 1] - b.b[i + 1]), Math.abs(a.b[i + 2] - b.b[i + 2])); tot++; sum += m; if (m > 24) big++; }
        if (!best[n] || big / tot < best[n].frac) best[n] = { frac: big / tot, mean: sum / tot, attempt: attempt + 1 }; }
    }
    for (const n of Object.keys(cams)) R.expect(best[n].frac < 0.012, 'F1', `?fx=off matches main (${n} view): ${(best[n].frac * 100).toFixed(2)}% of pixels differ by more than 24 levels, mean difference ${best[n].mean.toFixed(1)} (paper grain only; best of ${best[n].attempt} tries)`);
  }
  const real = errors.filter(e => !/api\/thought/.test(e));
  R.expect(real.length === 0, 'F3', `no console errors, failed requests or shader errors (${real.slice(0, 3).join(' | ') || 'none'})`);
  const TOUCH = { w: 390, h: 800, dpr: 2, touch: true };
  { const t = await openPage(ctx, TOUCH); await t.page.evaluate(() => new Promise(r => setTimeout(r, 1500))); const te = t.errors.filter(e => !/api\/thought/.test(e));
    R.expect(te.length === 0, 'F3', `touch profile boots clean (${te.slice(0, 2).join(' | ') || 'none'})`); await t.page.close(); }
  await ctx.close();
  return R.finish();
});
