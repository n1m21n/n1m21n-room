// Stills of the base POSES and the hand-written ACTS for the animation catalogue (tools/catalog.py packs them).
//   CHROME=... node tools/catalog_shots.mjs --out=/tmp/cat
// ACTS that have a station in the room are played there for real (his seat, desk, props, instrument); the rest are posed bare, at three act-times.
import fs from 'node:fs';
import path from 'node:path';
import { start, openPage, run, arg } from '../tests/lib/harness.mjs';
run(async () => {
  const out = path.resolve(arg('out', '/tmp/cat')); fs.mkdirSync(out, { recursive: true });
  const ctx = await start(), { page } = await openPage(ctx, { w: 360, h: 360, dpr: 1 });
  const res = await page.evaluate(async () => {
    const d = window.dev, M = await import('/src/man.js'), A = await import('/src/acts.js'), THREE = d.THREE, B = d.man.bones, root = d.man.root;
    if (d.player.st.seated) d.player.stand(); d.sky('day'); d.renderer.setAnimationLoop(null); d.player.st.frozen = true;
    const P = new THREE.Vector3(-4, 0, 4), shot = () => {
      const a = 25 * Math.PI / 180, cam = d.camera;
      const h = B.hips.getWorldPosition(new THREE.Vector3()), ty = Math.max(0.55, Math.min(1.1, (h.y + B.head.getWorldPosition(new THREE.Vector3()).y) / 2)); cam.position.set(h.x + Math.sin(a) * 3.2, ty + 0.2, h.z + Math.cos(a) * 3.2); cam.lookAt(h.x, ty, h.z); cam.updateMatrixWorld(); d.render();
      return d.renderer.domElement.toDataURL('image/jpeg', 0.8);
    };
    const place = () => { root.rotation.set(0, 0, 0); root.position.x = P.x; root.position.z = P.z; root.updateMatrixWorld(true); };
    const poses = {}, acts = {};
    for (const n of Object.keys(M.POSES)) { for (const b of Object.values(B)) b.quaternion.copy(b.userData.rest); d.man.pose(n); place(); if (n === 'lying') { root.rotation.set(-Math.PI / 2, 0, 0); root.rotateOnWorldAxis(new THREE.Vector3(0, 1, 0), 1.1); root.position.y = 0.3; root.updateMatrixWorld(true); } poses[n] = { shots: [shot()] }; }
    // the room's own station for an act: sit there, run the act clock through the real update loop, frame him from the side
    const C = await import('/src/anim/clips.js'); await C.ensureAll(Object.keys(C.index));   // clip-made acts need their clip loaded
    const AT = [0.8, 2.5, 4.2], real = {};
    const rc = new THREE.Raycaster(), Y = new THREE.Vector3(0, 1, 0), mine = new Set(); root.traverse(o => mine.add(o));
    const CANDS = [[2.5, .55, 1.5], [-2.5, .55, 1.5], [0, .55, 3.2], [3.2, .55, 0], [-3.2, .55, 0], [1.6, .7, 2.2], [-1.6, .7, 2.2], [0, 1.6, 2.4], [2.0, 1.3, 1.2], [-2.0, 1.3, 1.2], [0, .6, -3]];
    // a camera spot whose line to his chest is not through a wall or the desk: the first clear one; remembered per act
    let remembered = null;
    const frameReal = (off) => {
      d.camera.up.set(0, 1, 0); root.updateMatrixWorld(true);
      const tgt = B.hips.getWorldPosition(new THREE.Vector3()); tgt.y = Math.max(0.55, tgt.y);
      const at = o => new THREE.Vector3(...o).applyAxisAngle(Y, root.rotation.y).add(tgt);
      const clear = o => { const p = at(o), dir = tgt.clone().sub(p), L = dir.length(); rc.set(p, dir.normalize()); rc.far = L - 0.1; return !rc.intersectObjects(d.scene.children, true).some(h => h.object.isMesh && h.object.visible && !mine.has(h.object) && h.object.material?.visible !== false && !h.object.userData?.ink); };
      off = off || remembered || CANDS.find(clear) || CANDS[0]; remembered = off;
      d.camera.fov = 42; d.camera.updateProjectionMatrix();
      d.camera.position.copy(at(off)); d.camera.lookAt(tgt); d.camera.updateMatrixWorld();
      d.render(); return d.renderer.domElement.toDataURL('image/jpeg', 0.8);
    };
    const runFor = (secs, from) => { for (let k = 0; k < secs; k += 1 / 30) { d.player.update(1 / 30, performance.now() / 1000 + from + k); d.reading.update(); d.telly.update(false); d.doors.update(1 / 30); d.props.update(1 / 30, from + k, d.player, d.man); } };
    d.player.st.frozen = false; root.rotation.set(0, 0, 0); root.position.y = 0; for (const b of Object.values(B)) b.quaternion.copy(b.userData.rest);   // the lying pose above left him tipped
    for (const n of Object.keys(A.ACTS)) {
      const st = d.stations.find(s => s.seat?.act === n); if (!st) continue;
      try {
        if (d.player.st.seated) d.player.stand();
        d.beats.force('');
        if (st.seat === d.reading.READ) d.reading.READ.book ||= { title: 'test' };
        d.player.pos.set(st.p[0], 0, st.p[1]); root.position.set(st.p[0], 0, st.p[1]); d.player.sit(st.seat);
        remembered = null; const sh = []; let t = 0; for (const at of AT) { runFor(at - t, t); t = at; sh.push(frameReal()); }
        d.player.stand(); real[n] = { shots: sh, err: [] };
      } catch (e) { real[n] = { shots: [], err: [String(e.message || e).slice(0, 80)] }; if (d.player.st.seated) d.player.stand(); }
    }
    // the door act: his real door, from a few steps off
    try {
      const ds = d.stations.find(s => s.door); if (d.player.st.seated) d.player.stand();
      const dr = ds.door; d.player.pos.set(dr.x + dr.n.x * 1.3, 0, dr.z + dr.n.z * 1.3); root.position.set(d.player.pos.x, 0, d.player.pos.z);
      ds.act(); const sh = []; let t = 0, got = 0;
      for (let k = 0; k < 400 && got < 3; k++) { runFor(1 / 30, t); t += 1 / 30; const sp = d.player.st.seated; if (sp?.act === 'door') { const u = sp.t || 0; if (u >= [0.2, 0.55, 1.0][got]) { sh.push(frameReal([1.2, 0.8, -2.2])); got++; } } }
      if (d.player.st.seated) d.player.stand(); real.door = { shots: sh, err: sh.length ? [] : ['door act never started'] };
    } catch (e) { real.door = { shots: [], err: [String(e.message || e).slice(0, 80)] }; }
    d.player.st.frozen = true; d.beats.force(null);
    for (const n of Object.keys(A.ACTS)) {
      if (real[n]?.shots.length) { acts[n] = real[n]; continue; }
      const sh = [], err = [];
      for (const t of [0.8, 2.5, 4.2]) {
        try {
          root.position.y = 0; const spec = A.ACTS[n](t, t, { tt: t }); A.applyAct(d.man, spec); place();
          // no station for this act: a stand-in seat / mattress so a sitting or lying pose rests on something
          const wp = k => B[k].getWorldPosition(new THREE.Vector3()), hp = wp('hips'), mk = (w, h, dd, y, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, dd), new THREE.MeshBasicMaterial({ color: 0x6b4a2f })); m.position.set(hp.x, y - h / 2, hp.z + z); d.scene.add(m); return m; };
          const props = [];
          if (/^(sit_|write|stool|nap)/.test(n) && hp.y > 0.3) { const top = hp.y - 0.135; if (top > 0.08) props.push(mk(0.5, top > 0.5 ? 0.04 : top, 0.5, top, 0.04)); }
          if (spec.lie || /^lie_/.test(n)) { const low = Math.min(...['hips', 'chest', 'head', 'thighL', 'thighR', 'shinL', 'shinR'].map(k => wp(k).y)); if (low > 0.1) props.push(mk(1.0, 0.1, 2.2, low - 0.04, 0.2)); }
          sh.push(shot()); props.forEach(m => { d.scene.remove(m); m.geometry.dispose(); }); } catch (e) { err.push(String(e.message || e).slice(0, 80)); break; }
      }
      acts[n] = { shots: sh, err };
    }
    return { poses, acts };
  });
  for (const k of ['poses', 'acts']) for (const [n, v] of Object.entries(res[k])) {
    const dir = path.join(out, k, n); fs.mkdirSync(dir, { recursive: true });
    v.shots.forEach((s, i) => fs.writeFileSync(path.join(dir, `f${String(i).padStart(2, '0')}.jpg`), Buffer.from(s.split(',')[1], 'base64')));
    if (v.err?.length) console.log(k, n, 'ERR', v.err[0]);
  }
  console.log(Object.keys(res.poses).length, 'poses', Object.keys(res.acts).length, 'acts');
  await ctx.close();
});
