// Plan 22 R2 gate (played): every use verb with a clip (clips.js USE_CLIPS), used as the owner uses it. On the open patch
// near the spawn a use point is put down (and a counter block in front of it for the counter verbs); he stands 1.2 m back
// facing it and presses E. Watched every frame:
//   he walks to the point and turns to it before the clip's clock starts
//   while the clip holds the hands on (weight 1), each hand within 3 cm of its contact
//   from arrival to the end of the use, neither foot slides more than 3 cm
//   timed verbs end by themselves; held ones (read, buy, watch, work) are ended by a step after 4 s
// Stills (three-quarter view, mid-use) go to build-cache/review/play/use-verbs/.
//   node tests/play/use-verbs.mjs
import { boot, settle, SPAWN } from './lib.mjs';
import { run } from '../lib/harness.mjs';

const COUNTER = { buy: 0.95, pay: 0.95, post: 1.05, wash: 0.85, work: 0.9, ring: 1.0, read: null, open: null };
run(async () => {
  const { page, out, R, done } = await boot('use-verbs');
  await page.evaluate(([x, z]) => window.world.teleport(x, z + window.world.town.dz), SPAWN);
  await settle(page);
  // the body against the box world, vertex by vertex: every skinned vertex of his mesh (skinning applied) pushed out of the
  // boxes; the deepest one and the bone it hangs from. The wrist alone says nothing about the fingers.
  await page.evaluate(() => {
    const W = window.world, T = W.THREE, o = { x: 0, y: 0, z: 0 }, v = new T.Vector3(), meshes = [];
    W.man.root.traverse(m => { if (m.isSkinnedMesh) {
      const si = m.geometry.attributes.skinIndex, sw = m.geometry.attributes.skinWeight, ids = [], who = [];
      for (let i = 0; i < si.count; i++) { let b = 0, w = -1; for (let k = 0; k < 4; k++) { const wk = sw.getComponent(i, k); if (wk > w) { w = wk; b = si.getComponent(i, k); } } ids.push(i); who.push(m.skeleton.bones[b]?.name || '?'); }
      meshes.push({ m, ids, who }); } });
    window.__clip = (only) => {
      W.hero.updateWorldMatrix(true, true); let deep = 0, at = '', n = 0, pt = null;
      for (const { m, ids, who } of meshes) { m.skeleton.update();
        for (let j = 0; j < ids.length; j++) { if (only && !only.test(who[j])) continue;
          m.getVertexPosition(ids[j], v); v.applyMatrix4(m.matrixWorld);
          if (W.solids3d.push(v, 0.002, o)) { const d = Math.hypot(o.x, o.y, o.z); n++; if (d > deep) { deep = d; at = who[j]; pt = [v.x, v.y, v.z]; } } } }
      return { deep, at, n, pt };
    };
  });
  const spot = await page.evaluate(() => {
    const W = window.world, h = W.H.pos, S3 = W.solids3d, o = { x: 0, z: 0 }, g = (x, z) => W.groundAt(x, z);
    for (let r = 4; r < 80; r += 2) for (let a = 0; a < 24; a++) {
      const cx = h.x + Math.cos(a / 24 * Math.PI * 2) * r, cz = h.z + Math.sin(a / 24 * Math.PI * 2) * r, g0 = g(cx, cz);
      let ok = true;
      for (let i = -4; i <= 4 && ok; i++) for (let j = -4; j <= 4 && ok; j++) {
        const x = cx + i, z = cz + j;
        if (Math.abs(g(x, z) - g0) > 0.04 || S3.pushFlat(x, z, g0 + 0.05, g0 + 2.6, 0.5, o)) ok = false;
        else if (W.solidsNear(x, z).some(q => !q.o && x > q[0] - 0.5 && x < q[2] + 0.5 && z > q[1] - 0.5 && z < q[3] + 0.5)) ok = false;
      }
      if (ok) return { x: cx, z: cz, y: g0 };
    }
    return null;
  });
  R.expect(!!spot, 'spot', spot ? `open patch at ${spot.x.toFixed(1)},${spot.z.toFixed(1)}` : 'no open patch near the spawn');
  if (!spot) return done();
  const ONLY = process.env.ONLY?.split(',');
  for (const kind of ['read', 'buy', 'pay', 'post', 'pray', 'wash', 'watch', 'work', 'ring', 'call', 'open']) {
    if (ONLY && !ONLY.includes(kind)) continue;
    const h = COUNTER[kind];
    const res = await page.evaluate(async ([kind, h, s]) => {
      const W = window.world, v = new W.THREE.Vector3();
      W.clearBlocks(); W.H.speed = 0;
      // the point at the patch centre, he faces +z; a counter 0.32 m ahead of his feet, its top at h
      if (h) W.addBlock('counter', s.x, s.z + 0.32 + 0.25, 1.4, 0.5, h);
      if (kind === 'open') W.addBlock('wardrobe', s.x, s.z + 0.47 + 0.3, 1.0, 0.6, 2.0);
      W.addUse('u', [{ kind, face: 0, ...(h ? { h } : {}) }], s.x, s.z, 0);
      W.teleport(s.x + 0.25, s.z - 1.1, Math.PI); W.H.yaw = 0.3; W.step(8, 1 / 30, false);
      W.key('KeyE');
      const U0 = W.user.active; if (!U0) return { started: false, prompt: W.promptHere() };
      let f = 0; while (W.user.active && !W.user.active.there && f < 150) { W.step(1, 1 / 30, false); f++; }
      const arrive = f, there = !!W.user.active?.there;
      const A = U0.at || s, at = { x: W.H.pos.x - A.x, z: W.H.pos.z - A.z, yaw: W.H.yaw, off: U0.geo ? +(U0.geo.face - Math.hypot(A.x - s.x, A.z - s.z) * Math.sign(A.z - s.z || 1)).toFixed(3) : null };
      W.hero.updateWorldMatrix(true, true);
      const feet0 = ['footL', 'footR'].map(n => W.boneOf(n).getWorldPosition(new W.THREE.Vector3()));
      const trace = []; let slideAt = '', gap = 0, slide = 0, held = 0, frames = 0, worst = '', ended = false, mid = null; const clip = { deep: 0, at: '', t: 0 };
      const held4 = ['read', 'buy', 'watch', 'work'].includes(kind);
      while (frames < 400) {
        W.step(1, 1 / 30, false); frames++;
        if (!W.user.active) { ended = true; break; }
        if (held4 && frames === 120) W.user.stop();
        if (frames % 2 === 0) { const c = window.__clip(); if (c.deep > clip.deep) { clip.deep = c.deep; clip.at = c.at; clip.t = W.user.active?.t; clip.w = W.useGap()?.w; clip.hz = +(W.H.pos.z - s.z).toFixed(3); clip.bz = ['hips', 'spine', 'chest', 'neck', 'head'].map(n => { const b = W.boneOf(n).getWorldPosition(new W.THREE.Vector3()); return n + ' ' + (b.z - W.H.pos.z).toFixed(2) + '/' + (b.y - W.H.pos.y).toFixed(2); }).join(' ') + ' rot ' + ['spine', 'chest', 'neck', 'head'].map(n => { const r = W.boneOf(n).rotation; return n + ' ' + [r.x, r.y, r.z].map(q => q.toFixed(2)).join(','); }).join(' '); clip.pt = c.pt && [c.pt[0] - s.x, c.pt[1] - W.H.pos.y, c.pt[2] - s.z].map(q => +q.toFixed(2)); } }
        const g = W.useGap();
        if (g && g.w > 0.999) { held++; if (g.gap > gap) { gap = g.gap; worst = `t ${g.t.toFixed(2)} s`; } }
        W.hero.updateWorldMatrix(true, true);
        if (kind === 'buy' && frames % 8 === 0) { const r = W.boneOf('footR').getWorldPosition(new W.THREE.Vector3()), ft = W.loco?.feet?.[1]; trace.push(`${frames} t${(W.user.active?.t ?? -1).toFixed(2)} y${((r.y - feet0[1].y) * 100).toFixed(1)} z${((r.z - feet0[1].z) * 100).toFixed(1)} on${W.locoOn ? 1 : 0} ${ft ? ft.st + (ft.step ? '+step' : '') + ' phi' + ft.phi.toFixed(2) + ' A0z' + ((ft.A0.z - feet0[1].z) * 100).toFixed(1) + ' ankY' + ((ft.ank.y - feet0[1].y) * 100).toFixed(1) : ''} hy${(W.H.pos.y * 100).toFixed(1)}`); }
        ['footL', 'footR'].forEach((n, i) => { const d = W.boneOf(n).getWorldPosition(v).distanceTo(feet0[i]); if (d > slide) { slide = d; slideAt = `${n} at frame ${frames} (use ${(W.user.active?.t ?? -1).toFixed(2)} s${W.user.active?.out ? ', ending' : ''}) by ${['x', 'y', 'z'].map(a => a + ' ' + ((v[a] - feet0[i][a]) * 100).toFixed(1)).join(' ')} cm`; } });
      }
      return { started: true, trace, arrive, there, at, gap, worst, held, slide, slideAt, frames, ended, clip };
    }, [kind, h, spot]);
    R.expect(res.started, kind + ':start', res.started ? 'E started the use' : 'E did nothing', JSON.stringify(res.prompt || null));
    if (!res.started) continue;
    R.expect(res.there && Math.hypot(res.at.x, res.at.z) < 0.02, kind + ':arrive', `walked to his spot in ${(res.arrive / 30).toFixed(2)} s, ${(Math.hypot(res.at.x, res.at.z) * 100).toFixed(1)} cm off, facing ${res.at.yaw.toFixed(2)}${res.at.off != null ? `, feet ${(res.at.off * 100).toFixed(0)} cm from the face` : ''}`);
    const hasHands = !['watch'].includes(kind);
    if (hasHands) R.expect(res.held > 5 && res.gap <= 0.03, kind + ':hands', `hands within ${(res.gap * 100).toFixed(1)} cm of the contact over ${res.held} held frames`, res.worst);
    R.expect(res.clip.deep <= 0.005, kind + ':clip', `deepest vertex of his body inside the counter or wardrobe: ${(res.clip.deep * 100).toFixed(1)} cm${res.clip.deep > 0.005 ? ` (${res.clip.at}, at ${res.clip.t?.toFixed(2)} s, hand weight ${res.clip.w?.toFixed(2)}, he is at z ${res.clip.hz}, vertex ${res.clip.pt}; ${res.clip.bz})` : ''}`);
    if (res.trace?.length) console.log(kind + ' right foot over the use:\n  ' + res.trace.join('\n  '));
    R.expect(res.slide <= 0.03, kind + ':feet', `feet slid ${(res.slide * 100).toFixed(1)} cm from arrival to the end${res.slide > 0.03 ? ': ' + res.slideAt : ''}`);
    R.expect(res.ended, kind + ':end', `the use ended after ${(res.frames / 30).toFixed(1)} s`);
    // the still: again, stopped mid-use, three-quarter view
    const st = await page.evaluate(([kind, s]) => { const W = window.world; W.teleport(s.x + 0.25, s.z - 1.1, Math.PI); W.H.yaw = 0.3; W.step(4, 1 / 30, false); W.key('KeyE');
      let n = 0; while (W.user.active && !W.user.active.there && n++ < 150) W.step(1, 1 / 30, false);
      const d = { read: 1.2, buy: 1.3, pay: 1.1, post: 0.9, pray: 2.5, wash: 1.4, watch: 2, work: 1.5, ring: 0.5, call: 3, open: 0.9 }[kind];
      for (let k = 0; k < d * 30; k++) { W.cam.yaw = kind === 'open' ? -Math.PI * 0.5 : -Math.PI * 0.25; W.cam.pitch = kind === 'open' ? 0.1 : 0.22; W.cam.dist = 2.6; W.step(1, 1 / 30, k > d * 30 - 12); }
      const g = W.useGap(), U = W.user.active; return { g, there: !!U?.there, out: U?.out || 0, t: U?.t }; }, [kind, spot]);
    await page.screenshot({ path: `${out}/${kind}.png` });
    // and from his right side, square on (the posture sheet: back, arms, palms against the top)
    await page.evaluate(() => { const W = window.world; for (let k = 0; k < 3; k++) { W.cam.yaw = Math.PI / 2; W.cam.pitch = 0.06; W.cam.dist = 2.4; W.step(1, 0, true); } });
    await page.screenshot({ path: `${out}/${kind}-side.png` });
    if (hasHands) R.expect(st.g && st.g.w > 0.99 && st.g.gap <= 0.03, kind + ':still', `in the still the hands are ${st.g ? (st.g.gap * 100).toFixed(1) + ' cm from the contact, weight ' + st.g.w.toFixed(2) : 'not in a use'}`, JSON.stringify(st));
    await page.evaluate(() => { const W = window.world; W.user.stop(); W.step(12, 1 / 30, false); });
  }
  await page.evaluate(() => window.world.clearBlocks());
  return done();
});
