// Plan 26 D0 gate (played, real time): the speed budget, on a laptop and a phone profile.
//   laptop  1440×900 at DPR 2, the game's own quality pick, no throttle            work p95 ≤ 16.7 ms
//   phone   390×844 at DPR 3, touch, tier low, CPU throttled 4× (GPU is not)        work p95 ≤ 33.3 ms
// Four runs per profile, each held for SECS of wall time on the game's own clock (requestAnimationFrame, not world.step):
//   street  run from spawn along the road (W + shift)
//   drive   a sedan at full throttle, a slow weave
//   door    walk up to the nearest walk-in and go in
//   room    walk round inside it
// Every frame: its time, the game's own split (update, chunks, people, render), draw calls, triangles and the auto
// quality level and the fill plate's scale (plan 36 L0: on the phone, door, room and drive must hold the budget with the
// scale at 0.7 or more). A hitch is a frame over 50 ms; the budget allows at most 1 per run. The writes go to
// build-cache/review/p26/frames.json and the usual play report (play-frames.json).
//   node tests/play/frames.mjs [--profile=laptop|phone] [--secs=10]
import fs from 'node:fs';
import path from 'node:path';
import { start, reporter, arg, ROOT, GL_NAME, SLOW, sleep } from '../lib/harness.mjs';

const SECS = +arg('secs', '10');
const PROFILES = [
  { name: 'laptop', w: 1440, h: 900, dpr: 2, touch: false, query: '', cpu: 1, budget: 16.7 },
  { name: 'phone', w: 390, h: 844, dpr: 3, touch: true, query: '&tier=low', cpu: 4, budget: 33.3 },
].filter(p => !arg('profile') || p.name === arg('profile'));
const HITCH = 50, HITCH_MAX = 1, GOV_RUNS = ['door', 'room', 'drive'], GOV_MIN = 0.7;
const OUTD = path.resolve(ROOT, '../build-cache/review/p26'); fs.mkdirSync(OUTD, { recursive: true });

const R = reporter('play-frames'), ctx = await start(), result = { when: new Date().toISOString(), gl: GL_NAME, secs: SECS, profiles: [] };
const q = (a, p) => a.length ? a[Math.min(a.length - 1, Math.floor(p * a.length))] : 0;
try {
  for (const P of PROFILES) {
    const page = await ctx.browser.newPage(), errors = [];
    page.on('pageerror', e => errors.push(String(e.message || e).slice(0, 160)));
    await page.setViewport({ width: P.w, height: P.h, deviceScaleFactor: P.dpr, hasTouch: P.touch, isMobile: P.touch });
    const cdp = await page.createCDPSession();
    const t0 = Date.now();
    await page.goto(ctx.url + `/world.html?town=spiral&hour=11&steps=1${P.query}${arg('test') ? '&test=1' : ''}${arg('q') ? '&' + arg('q') : ''}`, { waitUntil: 'domcontentloaded', timeout: 30000 * SLOW });
    await page.waitForFunction(() => window.world?.ready, { timeout: 240000 * SLOW, polling: 500 });
    const bootS = (Date.now() - t0) / 1000;
    await page.evaluate(() => { document.querySelectorAll('.intro, .card, #intro, .boot, #boot').forEach(e => e.remove()); window.world.calm = true; });
    await sleep(3000);                                                   // let the first rings stream in before we count
    if (P.cpu > 1) await cdp.send('Emulation.setCPUThrottlingRate', { rate: P.cpu });
    const prof = { name: P.name, budget: P.budget, bootS, runs: [] };

    const record = async (name, setup, during, a) => {
      await page.evaluate(setup, a);
      await sleep(800);                                                  // the cut settles
      await page.evaluate(() => {
        const W = window.world, r = W.renderer; window.__ft = []; let last = performance.now(); if (W.townLife?.stats?.ms) for (const k in W.townLife.stats.ms) W.townLife.stats.ms[k] = 0;
        // draw calls per pass: every renderer.render is keyed by its target, the camera's layer mask and an override
        if (!W.__wrapped) { W.__wrapped = true; const orig = r.render.bind(r); let n = 0;
          r.render = (sc, c) => { const a = r.info.render.calls; orig(sc, c); const t = r.getRenderTarget(); const k = (t ? (t.__n ||= 'rt' + (++n) + ':' + t.width + 'x' + t.height) : 'screen') + ' L' + c.layers.mask + (sc.overrideMaterial ? ' override' : '') + (sc.isScene && sc !== W.scene ? ' quad' : '');
            W.__pass[k] = (W.__pass[k] || 0) + r.info.render.calls - a; }; }
        W.__pass = {}; if (W.townLife?.stats) W.townLife.stats.slow.length = 0; W.slowParts = []; window.__slowSteps = [];
        W.onFrame = () => { const t = performance.now(), T = W.timing || {}; window.__ft.push([t - last, T.update || 0, T.chunks || 0, T.people || 0, T.render || 0, r.info.render.calls, r.info.render.triangles, W.quality ?? 0, W.fillScale ?? 1]); last = t; };
      });
      const tEnd = Date.now() + SECS * 1000; let k = 0;
      while (Date.now() < tEnd) { if (during) await page.evaluate(during, k++); await sleep(500); }
      const [ft, pass, slow] = await page.evaluate(() => { const W = window.world; W.onFrame = null; W.keys.clear(); const n = Math.max(1, window.__ft.length);
        return [window.__ft.slice(2), Object.entries(W.__pass).map(([k, v]) => [k, Math.round(v / n)]).filter(e => e[1] > 0).sort((a, b) => b[1] - a[1]), [...(W.townLife?.stats?.slow || []).slice(0, 8), '|', ...(W.slowParts || []).slice(-12), '|', ...(window.__slowSteps || []).slice(-10).map(a => a.join(':')), '| life ms/frame', ...Object.entries(W.townLife?.stats?.ms || {}).filter(e => e[0] !== 'frames').map(([k, v]) => k + ':' + (v / Math.max(1, W.townLife.stats.ms.frames)).toFixed(1))]]; });
      const ms = ft.map(f => f[0]).sort((a, b) => a - b), med = i => q(ft.map(f => f[i]).sort((a, b) => a - b), 0.5);
      const run = { name, frames: ft.length, fps: +(ft.length / SECS).toFixed(1), p50: +q(ms, 0.5).toFixed(1), p95: +q(ms, 0.95).toFixed(1), worst: +(ms.at(-1) || 0).toFixed(0),
        work95: +q(ft.map(f => f[1] + f[4]).sort((a, b) => a - b), 0.95).toFixed(1), hitches: ft.filter(f => f[0] > HITCH).length, update: +med(1).toFixed(1), chunks: +med(2).toFixed(1), people: +med(3).toFixed(1), render: +med(4).toFixed(1),
        calls: Math.round(med(5)), tris: Math.round(med(6)), callsMax: Math.max(0, ...ft.map(f => f[5])), quality: [...new Set(ft.map(f => f[7]))], scaleMin: Math.min(1, ...ft.map(f => f[8] ?? 1)), scaleEnd: ft.at(-1)?.[8] ?? 1, pass };
      prof.runs.push(run);
      const msg = `${P.name}/${name}: work p95 ${run.work95} ms, frame p95 ${run.p95} ms (p50 ${run.p50}, worst ${run.worst}), ${run.fps} fps, hitches ${run.hitches}, calls ${run.calls}, tris ${(run.tris / 1e6).toFixed(2)}M, update ${run.update} / render ${run.render} ms, quality ${run.quality.join('→')}, fill scale ${run.scaleMin}..${run.scaleEnd}`;
      if (!ft.length) R.fail(`${P.name}:${name}`, 'no frames counted');
      // the budget is judged on the frame's own work (update + render, CPU), with the frame interval's median at the
      // budget too (the GPU keeps up): a headless frame interval jitters round vsync, so its own p95 sits a few ms over
      // 16.7 at a steady 60 fps. Hitches are judged on the real interval
      else if (run.work95 > P.budget || run.p50 > P.budget * 1.1) R.fail(`${P.name}:${name}:p95`, msg);
      else if (run.hitches > HITCH_MAX) R.fail(`${P.name}:${name}:hitch`, msg);
      // plan 36 L0: the governor may soften the fill plate to hold the budget, but never below 0.7 on the phone's heavy runs
      else if (P.name === 'phone' && GOV_RUNS.includes(name) && run.scaleMin < GOV_MIN) R.fail(`${P.name}:${name}:scale`, msg);
      else R.ok(`${P.name}:${name}`, msg);
      const hf = ft.filter(f => f[0] > HITCH); if (hf.length) console.log('   hitches: ' + hf.slice(0, 10).map(f => `${f[0].toFixed(0)}=u${f[1].toFixed(0)}/c${f[2].toFixed(0)}/p${f[3].toFixed(0)}/r${f[4].toFixed(0)}`).join(' '));
      if (slow?.length) console.log('   slow: ' + slow.join(' '));
      console.log(msg); if (pass?.length) console.log('   passes: ' + pass.slice(0, 8).map(([k, v]) => `${k}=${v}`).join(' | '));
    };

    await record('street', () => { const W = window.world; W.teleport(26, -924, 0); W.keys.add('ShiftLeft'); W.keys.add('KeyW'); },
      k => { const W = window.world; if (k % 6 === 3) { W.keys.add('KeyA'); } else W.keys.delete('KeyA'); });
    await record('drive', () => { const W = window.world; W.keys.clear(); W.teleport(26, -924, 0); W.rideHere('sedan'); W.keys.add('KeyW'); },
      k => { const W = window.world; W.keys.delete('KeyA'); W.keys.delete('KeyD'); if (k % 8 === 2) W.keys.add('KeyA'); if (k % 8 === 6) W.keys.add('KeyD'); });
    const site = await page.evaluate(() => { const W = window.world; W.keys.clear(); W.unride(); const H = W.H; const s = W.sites().filter(s => !s.shut).sort((a, b) => Math.hypot(a.door[0] - H.pos.x, a.door[1] - H.pos.z) - Math.hypot(b.door[0] - H.pos.x, b.door[1] - H.pos.z))[0]; return s || null; });
    if (!site) R.fail(`${P.name}:door`, 'no open walk-in found');
    else {
      await record('door', s => { const W = window.world; const bx = s.door[0] - Math.sin(s.yaw) * 12, bz = s.door[1] - Math.cos(s.yaw) * 12; W.teleport(bx, bz, s.yaw + Math.PI); W.keys.add('KeyW'); }, null, site);
      // the door run ends at the door: go in, then walk the room
      // a town walk-in is open: its inside stands behind the door (world/interiors.js), so the room run walks on in from
      // 2 m past the door, the way the door run was heading
      await record('room', s => { const W = window.world; W.keys.clear(); W.teleport(s.door[0] + Math.sin(s.yaw) * 2, s.door[1] + Math.cos(s.yaw) * 2, s.yaw + Math.PI); W.keys.add('KeyW'); },
        k => { const W = window.world; if (k % 4 === 1) W.keys.add('KeyD'); else W.keys.delete('KeyD'); }, site);
      prof.site = site.name;
    }
    if (errors.length) R.fail(`${P.name}:errors`, [...new Set(errors)].slice(0, 3).join(' | '));
    if (P.cpu > 1) await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
    result.profiles.push(prof); await page.close();
  }
} finally {
  fs.writeFileSync(path.join(OUTD, 'frames.json'), JSON.stringify(result, null, 1));
  await ctx.close();
}
process.exit(R.finish());
