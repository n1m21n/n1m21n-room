// Layer checks: breathing + mood posture are additive, touch only their bones, weight 0 is a no-op, and changes never pop.
//   node tests/layers.mjs   (CHROME=/path/to/chrome if not on a Mac)
import { start, openPage, reporter, run } from './lib/harness.mjs';

run(async () => {
  const R0 = reporter('layers'), R = { ok: (m, c, d) => R0.expect(!!c, 'layers', m, d === undefined ? '' : String(d)) };
  const ctx = await start(), { page } = await openPage(ctx, { w: 320, h: 240, dpr: 1 });
  const r = await page.evaluate(async () => {
    const d = window.dev, K = await import('/src/anim/clips.js'), Ly = await import('/src/anim/layers.js'), THREE = d.THREE, B = d.man.bones;
    const clip = await K.ensure('walk_jaunty_whistle'), names = Object.keys(B), out = {};
    const pose = () => names.map(n => B[n].quaternion.clone().normalize());
    const base = (t) => { for (const b of Object.values(B)) b.quaternion.copy(b.userData.rest); K.applyClip(d.man, clip, t, { root: false }); };
    const ang = (a, b) => { let m = 0; a.forEach((q, i) => { m = Math.max(m, q.angleTo(b[i])); }); return m * 180 / Math.PI; };
    const L = Ly.makeLayers(); L.set({ valence: 0.1, arousal: 0.2, fatigue: 0.9 }); for (let i = 0; i < 400; i++) L.step(1 / 60);
    // weight 0 is a no-op
    base(1.0); const p0 = pose(); L.apply(d.man, 1.0, 0); out.noop = ang(p0, pose());
    // layer on changes only the layer bones, and by a visible but modest amount
    L.apply(d.man, 1.0, 1); const p1 = pose(); const moved = names.filter((n, i) => p0[i].angleTo(p1[i]) > 1e-5);
    out.moved = moved; out.extra = moved.filter(n => !Ly.LAYER_BONES.includes(n));
    out.maxDeg = ang(p0, p1); out.chest = p0[names.indexOf('chest')].angleTo(p1[names.indexOf('chest')]) * 180 / Math.PI;
    // pop test: sudden mood flip + breathing for 6 s at 60 fps on top of a clip, max per-frame step of any bone
    const Lp = Ly.makeLayers(); Lp.set({ valence: 0.9, arousal: 0.8, fatigue: 0 }); for (let i = 0; i < 400; i++) Lp.step(1 / 60);
    let prev = null, worst = 0, t = 0, base0 = null, worstLayer = 0;
    for (let i = 0; i < 360; i++) {
      t += 1 / 60;
      if (i === 120) Lp.set({ valence: 0.05, arousal: 0.1, fatigue: 1 });            // the flip
      if (i === 240) Lp.set({ valence: 0.9, arousal: 0.9, fatigue: 0, exertion: 1 });
      Lp.step(1 / 60);
      base(t); const b0 = pose(); Lp.apply(d.man, t, 1); const p = pose();
      if (prev) { const lay = p.map((q, k) => q.angleTo(b0[k]) - 0); const pl = prev.layer; worstLayer = Math.max(worstLayer, ang(lay.map((_, k) => new THREE.Quaternion().copy(b0[k]).invert().multiply(p[k])), pl)); }
      prev = { layer: p.map((q, k) => new THREE.Quaternion().copy(b0[k]).invert().multiply(q)) };
    }
    out.worstLayerStep = worstLayer;
    // exertion raises the breath rate; fatigue lowers the head
    const hzOf = (ex) => { const l = Ly.makeLayers(); l.set({ exertion: ex }); for (let i = 0; i < 600; i++) l.step(1 / 60); const v = []; for (let i = 0; i < 60 * 20; i++) { l.step(1 / 60); v.push(l.deltas().chest[0]); } const m = v.reduce((a, b) => a + b) / v.length; let c = 0; for (let i = 1; i < v.length; i++) if (v[i - 1] < m && v[i] >= m) c++; return c / 20; };
    out.hzRest = hzOf(0); out.hzHard = hzOf(1);
    return out;
  });
  R.ok('weight 0 is a no-op', r.noop < 1e-4, r.noop);
  R.ok('layer touches only its own bones', r.extra.length === 0 && r.moved.length >= 5, `moved ${r.moved.join()} extra ${r.extra.join()}`);
  R.ok('tired + low mood is visible but modest (chest 3..20 deg)', r.chest > 3 && r.chest < 20, r.chest.toFixed(1));
  R.ok('no pop: layer step per frame < 5 deg through two sudden mood flips', r.worstLayerStep < 5, r.worstLayerStep.toFixed(2));
  R.ok('breath rate follows exertion (rest ~0.25 Hz, hard > 0.5 Hz)', r.hzRest > 0.18 && r.hzRest < 0.4 && r.hzHard > 0.5, `${r.hzRest} -> ${r.hzHard}`);
  await ctx.close();
  return R0.finish();
});
