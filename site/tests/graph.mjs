// State graph checks: across every legal edge the pose never pops, speed stays continuous and planted feet do not skate.
//   node tests/graph.mjs   (CHROME=/path/to/chrome if not on a Mac)
import { start, openPage, reporter, run } from './lib/harness.mjs';

run(async () => {
  const R0 = reporter('graph'), R = { ok: (m, c, d) => R0.expect(!!c, 'graph', m, d === undefined ? '' : String(d)) };
  const ctx = await start(), { page } = await openPage(ctx, { w: 320, h: 240, dpr: 1 });
  const res = await page.evaluate(async () => {
    const d = window.dev, THREE = d.THREE, man = d.man, B = man.bones, names = Object.keys(B);
    const Gm = await import('/src/anim/graph.js'), Lm = await import('/src/loco.js'), I = await import('/src/anim/interact.js');
    const loco = Lm.makeLoco(man), g = Gm.makeGraph(man, { loco }); await g.load();
    await (await import('/src/anim/clips.js')).ensureAll?.(['sit_high_stool', 'drink_soda']);
    const sit = t => ({ clip: { name: 'sit_high_stool', t, root: false }, ...I.seatPatch(0.45) });
    const drink = t => ({ clip: { name: 'drink_soda', t } });
    const scen = {
      'idle>loco>idle (1.4 m/s)': [[1.5, () => {}], [0, () => { g.goal({ speed: 1.4, heading: 0 }); g.go('loco'); }], [4, () => {}], [0, () => { g.goal({ speed: 0 }); g.go('idle'); }], [3, () => {}]],
      'speed ramp walk>brisk>run>walk': [[0.5, () => {}], [0, () => { g.goal({ speed: 0.9, heading: 0 }); g.go('loco'); }], [2, () => {}], [0, () => g.goal({ speed: 1.5 })], [2, () => {}], [0, () => g.goal({ speed: 2.1 })], [2, () => {}], [0, () => g.goal({ speed: 3 })], [2, () => {}], [0, () => g.goal({ speed: 1.2 })], [3, () => {}], [0, () => { g.goal({ speed: 0 }); g.go('idle'); }], [2, () => {}]],
      'turn on the spot, then walk off': [[1, () => {}], [0, () => g.goal({ heading: 2.2 })], [2, () => {}], [0, () => { g.goal({ speed: 1.3, heading: 2.2 }); g.go('loco'); }], [3, () => {}], [0, () => { g.goal({ speed: 1.3, heading: -0.8 }); }], [3, () => {}], [0, () => { g.goal({ speed: 0 }); g.go('idle'); }], [2, () => {}]],
      'idle>sit>idle': [[1, () => {}], [0, () => g.go('sit', { spec: sit })], [3, () => {}], [0, () => g.go('idle')], [3, () => {}]],
      'idle>interact>idle': [[1, () => {}], [0, () => g.go('interact', { spec: drink })], [3, () => {}], [0, () => g.go('idle')], [2, () => {}]],
      'loco>interact>loco': [[0, () => { g.goal({ speed: 1.4 }); g.go('loco'); }], [3, () => {}], [0, () => g.go('interact', { spec: drink })], [2, () => {}], [0, () => { g.goal({ speed: 1.4 }); g.go('loco'); }], [3, () => {}], [0, () => { g.goal({ speed: 0 }); g.go('idle'); }], [2, () => {}]],
      'loco>sit (routed through idle)': [[0, () => { g.goal({ speed: 1.4 }); g.go('loco'); }], [3, () => {}], [0, () => { g.goal({ speed: 0 }); g.go('sit', { spec: sit }); }], [6, () => {}], [0, () => g.go('idle')], [2, () => {}]],
    };
    const out = {};
    for (const [name, steps] of Object.entries(scen)) {
      g.reset(0, 0, 0); g.goal({ speed: 0, heading: 0 }); g.go('idle'); for (let i = 0; i < 90; i++) g.update(1 / 60, i / 60);
      let prev = null, prevSpeed = 0, worstStep = 0, worstAcc = 0, worstWho = '', t = 2, frames = [], minY = 0;
      for (const [secs, act] of steps) {
        act();
        for (let i = 0; i < Math.round(secs * 60); i++) {
          t += 1 / 60; const s = g.update(1 / 60, t);
          const cur = names.map(n => B[n].quaternion.clone().normalize());
          if (prev) cur.forEach((q, k) => { const a = q.angleTo(prev[k]) * 180 / Math.PI; if (a > worstStep) { worstStep = a; worstWho = names[k] + '@' + t.toFixed(2) + ' ' + s.state; } });
          prev = cur; worstAcc = Math.max(worstAcc, Math.abs(s.speed - prevSpeed) * 60); prevSpeed = s.speed;
          const f = ['footL', 'footR'].map(n => B[n].getWorldPosition(new THREE.Vector3())); frames.push(f); (window.__st ||= []).push(s.state + (s.from ? '<' + s.from : '') + ' w' + s.w.toFixed(2) + ' v' + s.speed.toFixed(2)); minY = Math.min(minY, f[0].y - 0.115, f[1].y - 0.115);
        }
      }
      // skate: sustained slow contacts (ankle within 3 cm of rest height, < 1 m/s, >= 5 frames), how far the foot wanders
      let skate = 0, where = '';
      for (const k of [0, 1]) for (let s = 1; s < frames.length - 1;) {
        const ok = i => frames[i][k].y - 0.115 < 0.03 && Math.hypot(frames[i + 1][k].x - frames[i - 1][k].x, frames[i + 1][k].z - frames[i - 1][k].z) * 30 < 1.0;
        if (!ok(s)) { s++; continue; } let e = s; while (e + 1 < frames.length - 1 && ok(e + 1)) e++;
        if (e - s + 1 >= 5) { let m = 0; for (let i = s + 1; i < e; i++) for (let j = i + 1; j < e; j++) m = Math.max(m, Math.hypot(frames[i][k].x - frames[j][k].x, frames[i][k].z - frames[j][k].z)); if (m > skate) { skate = m; where = `foot${k} frames ${s}-${e}: ${window.__st[s]} .. ${window.__st[e]}`; } }
        s = e + 1;
      }
      window.__st = []; out[name] = { where, worstStep, worstWho, worstAcc, skate: skate * 100, pen: -minY * 100 };
    }
    return out;
  });
  for (const [n, r] of Object.entries(res)) {
    R.ok(`${n}: bone step < 25 deg/frame`, r.worstStep < 25, `${r.worstStep.toFixed(1)} (${r.worstWho})`);
    R.ok(`${n}: speed continuous (< 5 m/s^2)`, r.worstAcc < 5, r.worstAcc.toFixed(2));
    R.ok(`${n}: planted feet skate < 7 cm, no sinking > 4 cm`, r.skate < 7 && r.pen < 4, `skate ${r.skate.toFixed(1)} cm, sink ${r.pen.toFixed(1)} cm  [${r.where}]`);
  }
  await ctx.close();
  return R0.finish();
});
