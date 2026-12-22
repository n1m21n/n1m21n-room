// GAMEPLAY_BENCHMARK.md D1-D4, D6: load time, frame rate, hitches, memory and touch latency on an iPad-class profile.
// Real clock, the Mac's GPU, an iPad Air landscape viewport (1180x820 at pixel ratio 2), the CPU slowed 2x (an A14/A15 iPad
// against an M-class runner). The game's own pixel-ratio governor is left on. Needs a GPU: run it on GitHub (gameplay-perf).
//   node tests/play/gameplay-perf.mjs [--throttle=2] [--secs=30]
import fs from 'node:fs';
import path from 'node:path';
import { start, reporter, arg, ROOT, SLOW, sleep } from '../lib/harness.mjs';

const THROTTLE = +arg('throttle', '2'), SECS = +arg('secs', '30');
const OUT = path.resolve(ROOT, '../build-cache/review/play/gameplay-perf'); fs.rmSync(OUT, { recursive: true, force: true }); fs.mkdirSync(OUT, { recursive: true });
if (!process.argv.some(a => a.startsWith('--prod='))) process.argv.push('--prod=1');   // measure the bundle a visitor gets, not the dev server
const R = reporter('play-gameplay-perf'), ctx = await start(), rep = {};
try {
  const page = await ctx.browser.newPage(), errors = [];
  page.on('pageerror', e => errors.push(String(e.message || e).slice(0, 160)));
  await page.setViewport({ width: 1180, height: 820, deviceScaleFactor: 2, hasTouch: true, isMobile: false });
  const cdp = await page.createCDPSession();
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: THROTTLE });
  await cdp.send('Emulation.setSafeAreaInsetsOverride', { insets: { top: 24, bottom: 20, left: 0, right: 0 } }).catch(() => {});

  // D1 load: navigation to the first playable frame, cold cache
  await page.setCacheEnabled(false);
  const t0 = Date.now();
  await page.goto(ctx.url + '/world.html?town=spiral&hour=11&touch=1&steps=1' + (process.env.PERF_QUERY || ''), { waitUntil: 'domcontentloaded', timeout: 60000 * SLOW });
  const first = await page.waitForFunction(() => performance.getEntriesByName('first-contentful-paint')[0]?.startTime || 0, { timeout: 60000 * SLOW, polling: 100 }).then(h => h.jsonValue());
  await page.waitForFunction(() => window.world?.ready, { timeout: 300000 * SLOW, polling: 250 });
  const load = (Date.now() - t0) / 1000;
  rep.load = { seconds: +load.toFixed(1), firstPaintMs: Math.round(first), boot: await page.evaluate(() => { const b = window.world.boot; return b.map((x, i) => `${x[0]} ${(x[1] - (b[i - 1]?.[1] ?? 0)).toFixed(0)}ms`).join(' | '); }) };
  rep.load.inPage = await page.evaluate(() => Math.round(window.world.boot[window.world.boot.length - 1][1]));
  console.log(rep.load.boot, '| in-page navigation to ready', rep.load.inPage, 'ms; the clock outside the page saw', Math.round(load * 1000), 'ms');
  console.log(`load ${load.toFixed(1)} s, first paint ${Math.round(first)} ms (CPU x${THROTTLE})`);
  R.expect(rep.load.inPage <= 20000, 'D1', `playable ${(rep.load.inPage / 1000).toFixed(1)} s after the page was asked for (max 20; the production bundle; the page start-up outside it took ${(load - rep.load.inPage / 1000).toFixed(1)} s more)`);
  R.expect(first <= 3000 * THROTTLE, 'D1', `first picture after ${Math.round(first)} ms (max 3000)`);
  await page.evaluate(() => { document.querySelectorAll('.intro, #intro, .boot, #boot').forEach(e => e.remove()); });
  await sleep(6000);                                    // let the streaming settle

  const sampleFrames = (setup, secs) => page.evaluate(async (setup, secs) => {
    new Function(setup)();
    await new Promise(r => setTimeout(r, 2500));
    const W = window.world, a = []; let last = performance.now();
    W.onFrame = () => { const t = performance.now(); a.push(t - last); last = t; };
    await new Promise(r => setTimeout(r, secs * 1000)); W.onFrame = null;
    const s = [...a].sort((x, y) => x - y), q = p => s[Math.min(s.length - 1, Math.floor(s.length * p))];
    return { n: a.length, median: q(0.5), p95: q(0.95), worst: s[s.length - 1], over100: a.filter(v => v > 100).length, over200: a.filter(v => v > 200).length, dpr: W.renderer.getPixelRatio(), calls: W.renderer.info.render.calls };
  }, setup, secs);
  const judge = (name, r) => {
    rep[name] = r;
    if (!r.n) { R.expect(false, 'D2', `${name}: no frames came at all (the frame loop stopped); page errors: ${errors.slice(0, 4).join(' | ') || 'none'}`); return; }
    const fps = 1000 / r.median;
    console.log(`${name}: ${fps.toFixed(1)} fps median, p95 ${r.p95.toFixed(0)} ms, worst ${r.worst.toFixed(0)} ms, dpr ${r.dpr}, ${r.calls} calls`);
    R.expect(fps >= 30 && r.p95 <= 50, 'D2', `${name}: median ${fps.toFixed(1)} fps (min 30), p95 frame ${r.p95.toFixed(0)} ms (max 50)`);
  };
  judge('standing', await sampleFrames('window.world.input.clear()', SECS));
  // not judged: is the frame bound by pixels or by the work per frame? the same standing view at a quarter of the pixels
  rep.diag = await page.evaluate(async () => {
    const W = window.world, out = {}; const r0 = W.renderer.getPixelRatio();
    for (const k of [0.5, r0]) { W.renderer.setPixelRatio(k); await new Promise(r => setTimeout(r, 1500)); const a = []; let last = performance.now(); W.onFrame = () => { const t = performance.now(); a.push(t - last); last = t; }; await new Promise(r => setTimeout(r, 5000)); W.onFrame = null; a.sort((x, y) => x - y); out['dpr' + k] = +(1000 / a[Math.floor(a.length / 2)]).toFixed(1); }
    const i = W.renderer.info.render; out.triangles = i.triangles; out.calls = i.calls; out.chunks = W.chunks.size; return out;
  });
  console.log('diag (fps at half and normal pixel ratio, triangles, calls, chunks):', JSON.stringify(rep.diag));
  judge('walking', await sampleFrames("const W = window.world; W.input.S.keys.add('KeyW'); W.input.S.keys.add('ShiftLeft');", SECS));
  judge('driving', await sampleFrames("const W = window.world; W.input.clear(); W.teleport(26, -924, 0); W.rideHere('sedan'); W.input.S.keys.add('KeyW');", SECS));

  // D3 hitches over a 2 minute walk through streaming chunks; D4 memory
  await page.evaluate(() => { const W = window.world; W.unride(); W.input.clear(); W.teleport(26, -924, 0); });
  await sleep(3000);
  const heap0 = await page.evaluate(() => performance.memory?.usedJSHeapSize || 0);
  const walk = await page.evaluate(async () => {
    const W = window.world, a = [], mem = []; let last = performance.now(), yaw0 = W.cam.yaw;
    W.input.S.keys.add('KeyW'); W.input.S.keys.add('ShiftLeft');
    W.onFrame = () => { const t = performance.now(); a.push(t - last); last = t; };
    for (let s = 0; s < 120; s++) { await new Promise(r => setTimeout(r, 1000)); if (s % 20 === 19) W.cam.yaw += Math.PI / 2;    // a closed square of about 90 m: the same chunks again and again, so any growth is a leak, not new ground
         if (s % 20 === 19) mem.push({ heap: performance.memory?.usedJSHeapSize || 0, geo: W.renderer.info.memory.geometries, tex: W.renderer.info.memory.textures }); }
    W.onFrame = null; W.input.clear();
    return { over100: a.filter(v => v > 100).length, over200: a.filter(v => v > 200).length, worst: Math.max(...a), mem };
  });
  rep.walk = walk;
  // what the long frames were made of: the build steps over 8 ms (?steps=1), largest first, by name
  const slow = await page.evaluate(() => { const by = {}; for (const [full, ms] of window.__slowSteps || []) { const n = full.split(':').slice(0, 3).join(':'), k = by[n] ||= { n: 0, ms: 0, worst: 0, at: '' }; k.n++; k.ms += ms; if (ms > k.worst) { k.worst = ms; k.at = full.slice(n.length + 1); } } return Object.entries(by).sort((a, b) => b[1].ms - a[1].ms).slice(0, 15); });
  for (const [n, k] of slow) console.log(`slow step ${n}: ${k.n} times, ${k.ms} ms in all, worst ${k.worst} ms${k.at ? ' (' + k.at + ')' : ''}`);
  R.expect(walk.over200 === 0 && walk.over100 <= 3, 'D3', `2 min walk: ${walk.over200} frames over 200 ms, ${walk.over100} over 100 ms (worst ${walk.worst.toFixed(0)} ms)`);
  // memory that matters is what is still alive after a garbage collection, not what the collector has not got to yet
  await cdp.send('HeapProfiler.collectGarbage');
  const live = (await cdp.send('Runtime.getHeapUsage')).usedSize;
  rep.liveHeapMB = Math.round(live / 1e6);
  R.expect(live <= 600e6, 'D4', `live JS heap ${(live / 1e6).toFixed(0)} MB after the walk and a garbage collection (max 600); before collection ${((walk.mem[walk.mem.length - 1].heap) / 1e6).toFixed(0)} MB`);
  // a leak is what is still on the card after coming back: the same spot before and after the 2 min walk
  const gpuAt = async () => { await page.evaluate(() => { const W = window.world; W.input.clear(); W.teleport(26, -924, 0); }); await sleep(6000); return page.evaluate(() => { const m = window.world.renderer.info.memory; return m.geometries + m.textures; }); };
  const gpu1 = await gpuAt();
  await page.evaluate(() => { const W = window.world; W.input.S.keys.add('KeyW'); W.input.S.keys.add('ShiftLeft'); }); await sleep(30000);
  const gpu2 = await gpuAt();
  const growth = gpu2 / Math.max(1, gpu1) - 1; rep.gpuBack = { before: gpu1, after: gpu2 };
  R.expect(growth <= 0.1, 'D4', `GPU geometries + textures back at the same spot: ${gpu1} then ${gpu2} (${(growth * 100).toFixed(1)}%, max 10)`);
  void heap0;

  // D6 a touch to the first step, in frames
  await page.evaluate(() => { const W = window.world; W.teleport(26, -924, 0); });
  await sleep(2500);
  await page.evaluate(() => { const W = window.world; window.__lat = { t0: 0, f0: 0, hit: null, p: { x: W.H.pos.x, z: W.H.pos.z }, n: 0 }; W.onFrame = () => { const L = window.__lat; L.n++; if (L.t0 && L.hit == null && Math.hypot(W.H.pos.x - L.p.x, W.H.pos.z - L.p.z) > 0.005) L.hit = L.n - L.f0; }; });
  // counted from the move event reaching the page (the CDP round trip of the test tool is not the game's latency): frames until he has stepped
  await page.evaluate(() => { const L = window.__lat; window.addEventListener('pointermove', () => { if (!L.t0) { L.t0 = performance.now(); L.f0 = L.n; } }, true); });
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 200, y: 640, id: 1 }] });
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: 200, y: 570, id: 1 }] });
  await sleep(1500);
  const lat = await page.evaluate(() => { window.world.onFrame = null; return window.__lat; });
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  rep.touchLatencyFrames = lat.hit;
  R.expect(lat.hit != null && lat.hit <= 3, 'D6', `touch to the first step: ${lat.hit} frames (max 3)`);

  await page.screenshot({ path: path.join(OUT, 'end.png') });
  if (errors.length) R.fail('errors', [...new Set(errors)].slice(0, 3).join(' | '));
  console.log('report', JSON.stringify(rep));
  fs.writeFileSync(path.join(OUT, 'report.json'), JSON.stringify(rep, null, 1));
} finally { await ctx.close(); }
process.exit(R.finish() ? 1 : 0);
