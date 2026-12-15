// Where a frame's time goes. Runs the real game on the real clock (laptop size) and samples the CPU while he runs the
// street, drives and walks a room; prints the functions and files that hold the time. Then stands still and switches one
// thing off at a time (sharp pixels, sun shadow, far ink, people), so each one's cost is read off the same view.
//   node tests/play/profile.mjs [--secs=15]
import fs from 'node:fs';
import path from 'node:path';
import { start, arg, ROOT, SLOW, sleep } from '../lib/harness.mjs';

const SECS = +arg('secs', '15');
const OUTD = path.resolve(ROOT, '../build-cache/review/profile'); fs.mkdirSync(OUTD, { recursive: true });
const ctx = await start(), report = {};
try {
  const page = await ctx.browser.newPage();
  await page.setViewport({ width: 1440, height: 900, deviceScaleFactor: 2 });
  await page.goto(ctx.url + '/world.html?town=spiral&hour=11&steps=1', { waitUntil: 'domcontentloaded', timeout: 30000 * SLOW });
  await page.waitForFunction(() => window.world?.ready, { timeout: 240000 * SLOW, polling: 500 });
  await page.evaluate(() => { document.querySelectorAll('.intro, .card, #intro, .boot, #boot').forEach(e => e.remove()); window.world.calm = true; });
  await sleep(8000);
  const cdp = await page.createCDPSession();
  await cdp.send('Profiler.enable');
  await cdp.send('Profiler.setSamplingInterval', { interval: 1000 });

  const sample = async (name, setup, during) => {
    await page.evaluate(setup);
    await sleep(1500);
    await page.evaluate(() => { const W = window.world; window.__n = 0; window.__t = []; window.__slowSteps = []; W.onFrame = () => { window.__n++; window.__t.push([W.timing.update, W.timing.render]); }; });
    await cdp.send('Profiler.start');
    const end = Date.now() + SECS * 1000; let k = 0;
    while (Date.now() < end) { if (during) await page.evaluate(during, k++); await sleep(500); }
    const { profile } = await cdp.send('Profiler.stop');
    const [frames, times] = await page.evaluate(() => { window.world.onFrame = null; window.world.keys.clear(); return [window.__n, window.__t]; });
    const byId = new Map(profile.nodes.map(n => [n.id, n])), parent = new Map();
    for (const n of profile.nodes) for (const c of n.children || []) parent.set(c, n.id);
    const self = new Map(), file = new Map(), total = new Map(); let all = 0;
    const keyOf = n => { const f = n.callFrame, u = f.url.replace(/^https?:\/\/[^/]+\//, '').replace(/\?.*$/, ''); return [`${f.functionName || '(anon)'}  ${u}:${f.lineNumber + 1}`, u || f.functionName]; };
    for (let i = 0; i < profile.samples.length; i++) {
      const n = byId.get(profile.samples[i]), ms = (profile.timeDeltas[i] || 0) / 1000;
      const [k1, k2] = keyOf(n);
      if (n.callFrame.functionName === '(idle)') continue;
      all += ms; self.set(k1, (self.get(k1) || 0) + ms); file.set(k2, (file.get(k2) || 0) + ms);
      const seen = new Set();                           // time under each of our own functions, itself included
      for (let id = n.id; id != null; id = parent.get(id)) { const m = byId.get(id); if (!/\/src\//.test(m.callFrame.url)) continue; const k = keyOf(m)[0]; if (!seen.has(k)) { seen.add(k); total.set(k, (total.get(k) || 0) + ms); } }
    }
    const per = v => +(v / Math.max(1, frames)).toFixed(2);
    const top = (m, n) => [...m].sort((a, b) => b[1] - a[1]).slice(0, n).map(([k, v]) => [per(v), k]);
    const mid = i => { const a = times.map(t => t[i]).sort((x, y) => x - y); return +(a[a.length >> 1] || 0).toFixed(1); };
    // who asks for the matrix work and the scene walk: the nearest of our own functions above each such sample
    const who = new Map();
    for (let i = 0; i < profile.samples.length; i++) {
      const n = byId.get(profile.samples[i]), fn = n.callFrame.functionName;
      if (!/^(updateMatrixWorld|updateWorldMatrix|multiplyMatrices|projectObject|traverseVisible|traverse)$/.test(fn)) continue;
      let id = parent.get(n.id); while (id != null && !/\/src\//.test(byId.get(id).callFrame.url)) id = parent.get(id);
      const k = `${fn} <- ${id == null ? '?' : keyOf(byId.get(id))[0]}`; who.set(k, (who.get(k) || 0) + (profile.timeDeltas[i] || 0) / 1000);
    }
    report[name] = { who: top(who, 15), frames, fps: +(frames / SECS).toFixed(1), busyPerFrame: per(all), update: mid(0), render: mid(1), self: top(self, 40), files: top(file, 20), under: top(total, 40) };
    console.log(`\n== ${name}: ${report[name].fps} fps, busy ${report[name].busyPerFrame} ms/frame, update ${report[name].update}, render ${report[name].render}`);
    console.log('-- by file (ms per frame)'); for (const [v, k] of report[name].files) console.log(`${v}\t${k}`);
    console.log('-- own time (ms per frame)'); for (const [v, k] of report[name].self) console.log(`${v}\t${k}`);
    console.log('-- with everything called (ms per frame)'); for (const [v, k] of report[name].under) console.log(`${v}\t${k}`);
    // build steps over 8 ms in this sample (?steps=1): each one is a frame hitch, whatever the budget said
    const slow = await page.evaluate(() => { const m = new Map(); for (const [k, ms] of window.__slowSteps || []) { const n = k.replace(/[: ]\d+(?=,|$)/g, ""); const e = m.get(n) || [0, 0, 0]; e[0]++; e[1] += ms; e[2] = Math.max(e[2], ms); m.set(n, e); } return [...m].sort((a, b) => b[1][1] - a[1][1]).slice(0, 15); });
    report[name].slowSteps = slow;
    console.log('-- build steps over 8 ms (count, total ms, worst)'); for (const [k, [n, t, w]] of slow) console.log(`slow ${n}\t${t}\t${w}\t${k}`);
    console.log('-- who walks the scene (ms per frame)'); for (const [v, k] of report[name].who) console.log(`who ${v}\t${k}`);
  };

  await sample('street', () => { const W = window.world; W.teleport(26, -924, 0); W.keys.add('ShiftLeft'); W.keys.add('KeyW'); },
    k => { const W = window.world; if (k % 6 === 3) W.keys.add('KeyA'); else W.keys.delete('KeyA'); });
  await sample('drive', () => { const W = window.world; W.keys.clear(); W.teleport(26, -924, 0); W.rideHere('sedan'); W.keys.add('KeyW'); },
    k => { const W = window.world; W.keys.delete('KeyA'); W.keys.delete('KeyD'); if (k % 8 === 2) W.keys.add('KeyA'); if (k % 8 === 6) W.keys.add('KeyD'); });
  await sample('standing', () => { const W = window.world; W.keys.clear(); W.unride(); W.teleport(26, -924, 0); });

  // the out-of-view and speck culling (src/world/cull.js), off and on by turns in the same view, so the machine's
  // own ups and downs fall on both
  const ab = { off: [], on: [] };
  for (let k = 0; k < 10; k++) {
    const off = k % 2 === 0;
    const r = await page.evaluate(async off => {
      (await import('/src/world/cull.js')).CULL.off = off; await new Promise(r => setTimeout(r, 700));
      const W = window.world, a = []; let last = performance.now(); W.onFrame = () => { const t = performance.now(); a.push([t - last, W.timing.render, W.renderer.info.render.calls]); last = t; };
      await new Promise(r => setTimeout(r, 4000)); W.onFrame = null; const m = i => a.map(f => f[i]).sort((x, y) => x - y)[a.length >> 1]; return [m(0), m(1), m(2)];
    }, off);
    ab[off ? 'off' : 'on'].push(r);
    if (k < 2) await page.screenshot({ path: path.join(OUTD, `cull-${off ? 'off' : 'on'}.jpg`), type: 'jpeg', quality: 70 });   // to see nothing in view went
  }
  // the still blocks' sun depth kept between redraws (look.js SUNCACHE), off and on by turns in the same view, walking
  const sab = { off: [], on: [] };
  await page.evaluate(() => { const W = window.world; W.keys.clear(); W.keys.add('KeyW'); });
  for (let k = 0; k < 10; k++) {
    const off = k % 2 === 0;
    const r = await page.evaluate(async off => {
      const L = await import('/src/look.js'); L.SUNCACHE.on = !off; const r0 = L.SUNCACHE.redraws; await new Promise(r => setTimeout(r, 700));
      const W = window.world, a = []; let last = performance.now(); W.onFrame = () => { const t = performance.now(); a.push([t - last, W.timing.render, W.renderer.info.render.calls]); last = t; };
      await new Promise(r => setTimeout(r, 4000)); W.onFrame = null; const m = i => a.map(f => f[i]).sort((x, y) => x - y)[a.length >> 1]; return [m(0), m(1), m(2), (L.SUNCACHE.redraws - r0) / Math.max(1, a.length)];
    }, off);
    sab[off ? 'off' : 'on'].push(r);
    if (k < 2) await page.screenshot({ path: path.join(OUTD, `suncache-${off ? 'off' : 'on'}.jpg`), type: 'jpeg', quality: 70 });   // the shadows look the same
  }
  await page.evaluate(async () => { (await import('/src/look.js')).SUNCACHE.on = true; window.world.keys.clear(); });
  report.sunCache = {};
  console.log('\n== still sun map kept (on) or redrawn whole (off), by turns, walking');
  for (const [k, v] of Object.entries(sab)) { const m = i => +v.map(f => f[i]).sort((x, y) => x - y)[v.length >> 1].toFixed(2); report.sunCache[k] = { frame: m(0), render: m(1), calls: m(2), stillPerFrame: m(3) }; console.log(`suncache ${k.padEnd(4)} frame ${m(0)} ms  render ${m(1)} ms  calls ${m(2)}  still redraws per frame ${m(3)}`); }
  // far people redone every 2nd or 3rd walk (stillcache.js), off and on by turns: the scene walk alone, timed
  report.farPeople = await page.evaluate(async () => {
    const { CULL } = await import('/src/world/cull.js'), { updateShown } = await import('/src/world/stillcache.js');
    const scene = [...window.world.chunks.values()].find(c => c.g?.parent).g.parent, ms = { every: [], thinned: [] };
    for (let k = 0; k < 20; k++) { CULL.everyFar = k % 2 === 0; const t = performance.now(); for (let i = 0; i < 60; i++) updateShown(scene); ms[CULL.everyFar ? 'every' : 'thinned'].push((performance.now() - t) / 60); }
    CULL.everyFar = false; const mid = v => +v.sort((x, y) => x - y)[v.length >> 1].toFixed(3); return { every: mid(ms.every), thinned: mid(ms.thinned) };
  });
  console.log(`scene walk, standing: ${report.farPeople.every} ms with every person redone, ${report.farPeople.thinned} ms with far ones thinned`);
  report.cull = {};
  console.log('\n== culling off and on by turns, standing');
  for (const [k, v] of Object.entries(ab)) { const m = i => +v.map(f => f[i]).sort((x, y) => x - y)[v.length >> 1].toFixed(1); report.cull[k] = { frame: m(0), render: m(1), calls: m(2) }; console.log(`cull ${k.padEnd(4)} frame ${m(0)} ms  render ${m(1)} ms  calls ${m(2)}`); }

  // what is in the scene: objects under each kind of thing put in it, how many are shown, how many have nothing to draw
  report.census = await page.evaluate(() => {
    const scene = [...window.world.chunks.values()].find(c => c.g?.parent).g.parent, kinds = {};
    for (const top of scene.children) {
      const key = `${top.name.split(':')[0] || top.type}${top.userData.still ? ' (still)' : ''}`;
      const k = kinds[key] ||= { tops: 0, objects: 0, shown: 0, meshes: 0, bare: 0 };
      k.tops++; top.traverse(o => { k.objects++; if (o.isMesh || o.isSprite || o.isPoints || o.isLine) k.meshes++; else if (!o.children.length) k.bare++; });
      if (top.visible) top.traverseVisible(() => k.shown++);
    }
    return kinds;
  });
  console.log('\n== what is in the scene');
  for (const [k, v] of Object.entries(report.census).sort((a, b) => b[1].shown - a[1].shown).slice(0, 25)) console.log(`census ${k.padEnd(28)} tops ${v.tops}  objects ${v.objects}  shown ${v.shown}  meshes ${v.meshes}  empty ${v.bare}`);

  // the shown things that cost the most draw calls, each said by whatever it can say about itself
  report.heavy = await page.evaluate(() => {
    window.THREE_V3 ||= [...window.world.chunks.values()].find(c => c.g?.parent).g.position.constructor;
    const scene = [...window.world.chunks.values()].find(c => c.g?.parent).g.parent, list = [];
    const say = o => `${o.name || o.type}${o.userData && Object.keys(o.userData).length ? ' {' + Object.keys(o.userData).slice(0, 4).join(',') + '}' : ''}`;
    const drawn = o => { let n = 0; o.traverseVisible(m => { if (m.isMesh || m.isSprite || m.isPoints || m.isLine) n++; }); return n; };
    for (const top of scene.children) { if (!top.visible) continue; const kids = top.name === 'townlife' ? top.children : [top];
      for (const o of kids) { if (!o.visible) continue; const n = drawn(o); if (n >= 12) list.push({ n, what: say(o), deep: (() => { let m = null; o.traverseVisible(x => { if (!m && x.isMesh) m = x; }); const chain = []; for (let q = m; q && q !== o; q = q.parent) chain.push(say(q)); const mats = new Set(); o.traverseVisible(x => { if (x.isMesh) mats.add((x.material?.name || x.material?.type || '?') + (x.isSkinnedMesh ? '*' : '') + (x.isInstancedMesh ? '#' : '')); }); return chain.reverse().join(' > ') + ' :: ' + [...mats].slice(0, 8).join(','); })(), names: (() => { const s = new Map(); o.traverseVisible(x => { if (x.isMesh) { const k = `${x.name || '-'}/${x.geometry?.type || '?'}:${x.geometry?.attributes?.position?.count ?? '?'}`; s.set(k, (s.get(k) || 0) + 1); } }); const w = o.getWorldPosition(new window.THREE_V3()); return [...s].slice(0, 6).map(([k, n]) => `${k} x${n}`).join(', ') + ` @ ${w.x.toFixed(0)},${w.y.toFixed(1)},${w.z.toFixed(0)} under ${o.parent?.name || o.parent?.type}`; })(), parts: o.children.slice().sort((a, b) => drawn(b) - drawn(a)).slice(0, 4).map(c => `${say(c)} x${drawn(c)}`) }); } }
    const total = list.reduce((s, q) => s + q.n, 0), by = {};
    for (const q of list) { const key = q.what + ' :: ' + q.parts.map(p => p.replace(/ x\d+$/, '').replace(/:\d+/g, ':#')).join(' | '); const k = by[key] ||= { what: q.what, count: 0, meshes: 0, parts: q.parts, deep: q.deep, names: q.names }; k.count++; k.meshes += q.n; }   // alike by what it holds, not only by its own name
    return { total, top: Object.values(by).sort((a, b) => b.meshes - a.meshes).slice(0, 15) };
  });
  console.log(`\n== heaviest to draw (${report.heavy.total} meshes in groups of 12 or more)`);
  for (const q of report.heavy.top) console.log(`heavy ${q.meshes} meshes in ${q.count} of ${q.what} :: ${q.parts.join(' | ')}\n   first mesh: ${q.deep}\n   meshes: ${q.names}`);

  // what each look costs the graphics card: all on, then that one off, by turns (three each), standing; frame = the gap
  // between frames, so the card's time shows even when the page's own work is small
  report.price = [];
  const flip = async (off, k) => page.evaluate(([off, k]) => { const W = window.world, L = W.lookOff;
    if (k === 'lampsh' || k === 'refl') { const u = k === 'lampsh' ? 'uLampSh' : 'uRefl'; return import('/src/look.js').then(m => { m.shared[u].value = off ? 0 : 1; }); }
    if (k === 'fill') { W.fillScale = off ? 0.75 : 1; return; }
    if (k === 'motes') { W.comp.motes = off ? 0 : 1; return; }
    if (off) L.add(k); else L.delete(k); }, [off, k]);
  // the card's own time: a timer query round every renderer.render of a frame (EXT_disjoint_timer_query_webgl2), summed per
  // frame; the runner's other loads do not show in it, as they do in the gap between frames
  const gpuOn = await page.evaluate(() => { const W = window.world, R = W.renderer, gl = R.getContext(), ext = gl.getExtension('EXT_disjoint_timer_query_webgl2'); if (!ext) return false;
    const G = window.__gpu = { pend: [], frames: [], cur: 0 }, render = R.render.bind(R);
    R.render = (...a) => { const q = gl.createQuery(); gl.beginQuery(ext.TIME_ELAPSED_EXT, q); render(...a); gl.endQuery(ext.TIME_ELAPSED_EXT); G.pend.push([q, G.cur]); };
    const tick = () => { G.cur++; const keep = [], sum = new Map(); let bad = gl.getParameter(ext.GPU_DISJOINT_EXT);
      for (const [q, f] of G.pend) { if (!gl.getQueryParameter(q, gl.QUERY_RESULT_AVAILABLE)) { keep.push([q, f]); continue; } if (!bad) sum.set(f, (sum.get(f) || 0) + gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6); gl.deleteQuery(q); }
      G.pend = keep; for (const v of sum.values()) G.frames.push(v); requestAnimationFrame(tick); };
    requestAnimationFrame(tick); return true; });
  console.log(`gpu timer ${gpuOn ? 'on' : 'not offered'}`);
  const frameNow = () => page.evaluate(async () => { const W = window.world, a = [], G = window.__gpu; let last = performance.now(); W.onFrame = () => { const t = performance.now(); a.push(t - last); last = t; }; if (G) G.frames = []; await new Promise(r => setTimeout(r, 2500)); W.onFrame = null; a.sort((x, y) => x - y); const g = G ? [...G.frames].sort((x, y) => x - y) : []; return [a[a.length >> 1], g.length ? g[g.length >> 1] : null]; });
  await page.evaluate(() => { const W = window.world; W.keys.clear(); W.quality = 0; });
  console.log('\n== what each look costs, standing (frame ms with it on, then off; median of three by turns)');
  for (const k of ['bloom', 'shafts', 'focus', 'water', 'lampsh', 'refl', 'motes', 'fill']) {
    const on = [], off = [];
    for (let i = 0; i < 3; i++) { await flip(false, k); await sleep(600); on.push(await frameNow()); await flip(true, k); await sleep(600); off.push(await frameNow()); }
    await flip(false, k);
    const m = (v, j) => { const a = v.map(x => x[j]).filter(x => x != null).sort((x, y) => x - y); return a.length ? +a[a.length >> 1].toFixed(2) : null; };
    report.price.push({ k, on: m(on, 0), off: m(off, 0), gpuOn: m(on, 1), gpuOff: m(off, 1) });
    console.log(`price ${k.padEnd(7)} on ${m(on, 0)} ms  off ${m(off, 0)} ms  saves ${(m(on, 0) - m(off, 0)).toFixed(1)} ms   gpu on ${m(on, 1)} off ${m(off, 1)} saves ${m(on, 1) != null ? (m(on, 1) - m(off, 1)).toFixed(2) : '?'} ms`);
  }
  // one thing off at a time, same view. quality 0 all on; 1 one pixel per css pixel; 2 no sun shadow; 3 no far ink
  report.off = [];
  const measure = async (what, set) => {
    await page.evaluate(set); await sleep(2500);
    const r = await page.evaluate(async () => { const W = window.world, a = []; let last = performance.now(); W.onFrame = () => { const t = performance.now(); a.push([t - last, W.timing.render, W.renderer.info.render.calls, W.renderer.info.render.triangles]); last = t; }; await new Promise(r => setTimeout(r, 6000)); W.onFrame = null; const m = i => a.map(f => f[i]).sort((x, y) => x - y)[a.length >> 1]; return { frame: +m(0).toFixed(1), render: +m(1).toFixed(1), calls: m(2), tris: m(3) }; });
    report.off.push({ what, ...r }); console.log(`${what.padEnd(28)} frame ${r.frame} ms  render ${r.render} ms  calls ${r.calls}  tris ${(r.tris / 1e6).toFixed(2)}M`);
  };
  console.log('\n== standing still, one thing off at a time');
  await measure('all on (quality 0)', () => { window.world.quality = 0; });
  await measure('1x pixels (quality 1)', () => { window.world.quality = 1; });
  await measure('+ no sun shadow (2)', () => { window.world.quality = 2; });
  await measure('+ no far ink (3)', () => { window.world.quality = 3; });
  await measure('+ people not drawn', () => { const W = window.world; for (const c of W.chunks.values()) for (const n of c.people?.people || []) n.p.g.traverse(o => { if (o.isMesh) { o.userData.mask0 = o.layers.mask; o.layers.mask = 0; } }); });
} finally {
  fs.writeFileSync(path.join(OUTD, 'profile.json'), JSON.stringify(report, null, 1));
  await ctx.close();
}
