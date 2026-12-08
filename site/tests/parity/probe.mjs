// The parity probe, in the page (plan 11): how deep a point of his body is inside the drawn world, his contact points,
// the camera lens. Shared by baseline.mjs and the P-block tests: page.evaluate(installParity), then window.P.
// ------------------------------------------------------------------------------------------------ in-page probe
export function installParity() {
  const W = world, T = W.THREE, rc = new T.Raycaster(), P = window.P = { t: 0, n: 0, pen: [], camIn: 0, camN: 0, hid: [], hidRun: 0, leg: '', probe: false, every: 3 };
  const DIRS = [[0, 1, 0], [0, -1, 0], [1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1]].map(d => new T.Vector3(...d));
  const _n = new T.Vector3(), _s = new T.Sphere(), _a = new T.Vector3(), _b = new T.Vector3();
  const isHero = o => { for (let p = o; p; p = p.parent) if (p === W.hero) return true; return false; };
  const shown = o => { for (let p = o; p; p = p.parent) if (!p.visible) return false; return true; };
  // the world's meshes near a point: chunks, the old alley, the room he is in, his ride and vehicles left lying about
  P.meshes = (c, r) => {
    if (P.mw !== W.frames) { W.scene.updateMatrixWorld(); P.mw = W.frames; }       // stepping without drawing leaves world matrices stale
    const roots = []; for (const ch of W.chunks.values()) { if (ch.g) roots.push(ch.g); if (ch.old) roots.push(ch.old); }
    if (W.inside?.g) roots.push(W.inside.g); if (W.ride) roots.push(W.ride.live.g); for (const l of W.loose) roots.push(l.live.g);
    const out = [];
    for (const g of roots) g.traverse(o => {
      if (!o.isMesh || o.userData.inkOf || isHero(o)) return;
      const m = Array.isArray(o.material) ? o.material[0] : o.material; if (!m || m.side === T.BackSide || m.transparent && m.opacity < 0.5) return;
      if (o.userData.phys === 'none' || /\|leaf\|/.test(m.userData?.key || '')) return;   // foliage and crops: walked through by design (parts.js: leaf has no box), as in games
      if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere();
      _s.copy(o.geometry.boundingSphere).applyMatrix4(o.matrixWorld); if (_s.center.distanceTo(c) > _s.radius + r) return;
      if (shown(o)) out.push(o);
    });
    return out;
  };
  // first hit along a ray, both faces: { d, back } or null
  const first = (o, dir, list, far) => {
    rc.set(o, dir); rc.far = far;
    const sides = list.map(m => { const mm = Array.isArray(m.material) ? m.material : [m.material], s = mm.map(x => x.side); mm.forEach(x => { x.side = T.DoubleSide; }); return [mm, s]; });
    const h = rc.intersectObjects(list, false);
    sides.forEach(([mm, s]) => mm.forEach((x, i) => { x.side = s[i]; }));
    if (!h.length) return null;
    // a tie within 1 cm (a step's bottom on the floor's top) counts as a back face: he is inside the step
    for (const x of h) { if (x.distance > h[0].distance + 0.01) break; _n.copy(x.face.normal).transformDirection(x.object.matrixWorld); if (_n.dot(dir) > 0) return { d: x.distance, back: true, obj: x.object }; }
    return { d: h[0].distance, back: false, obj: h[0].object };
  };
  // how deep a point is inside the world (0 = outside)
  P.depth = (p, list) => {
    const up = first(p, DIRS[0], list, 4); if (!up || !up.back) return 0;
    const dn = first(p, DIRS[1], list, 4); if (dn && !dn.back) return 0;        // open air under an awning or a one-sided top: the ground below faces him
    let d = Math.min(up.d, dn ? dn.d : 1e9); for (let k = 2; k < 6; k++) { const h = first(p, DIRS[k], list, 4); if (h && h.back) d = Math.min(d, h.d); }
    return d;
  };
  // his contact points: soles (the standing sole point, carried in the foot's frame), knees, hands, hips
  const B = W.man.bones, pts = {};
  P.points = () => {
    if (P.mw !== W.frames) { W.scene.updateMatrixWorld(); P.mw = W.frames; }
    const g = k => B[k].getWorldPosition(new T.Vector3());
    pts.soleL = B.footL.localToWorld(P.soleOff.L.clone()); pts.soleR = B.footR.localToWorld(P.soleOff.R.clone());   // turns with the foot (a crawl's foot lies on its top)
    pts.kneeL = g('shinL'); pts.kneeR = g('shinR'); pts.handL = g('handL'); pts.handR = g('handR'); pts.hips = g('hips');
    return pts;
  };
  P.calibrate = () => { for (let i = 0; i < 60 && (Math.abs(W.H.vy || 0) > 1e-3 || W.man.root.position.y > 1e-3 || !W.H.onGround); i++) W.step(1, 1 / 30, false);   // settled: standing still on the ground
    W.keys.clear(); W.step(2, 1 / 30, false); W.hero.updateMatrixWorld(true); P.ankle = (B.footL.getWorldPosition(new T.Vector3()).y + B.footR.getWorldPosition(new T.Vector3()).y) / 2 - W.H.pos.y;
    // the sole in each foot's own frame, from the standing pose: straight under the ankle by the ankle height
    P.soleOff = {}; for (const sd of ['L', 'R']) { const f = B['foot' + sd]; P.soleOff[sd] = f.worldToLocal(f.getWorldPosition(new T.Vector3()).sub(_a.set(0, P.ankle, 0))); }
    return P.ankle; };
  // one probe: every contact point, the lens, and whether the world hides him
  P.probeNow = () => {
    const ps = P.points(), c = ps.hips, list = P.meshes(c, 2.5); let worst = null;
    for (const [k, p] of Object.entries(ps)) { const d = P.depth(p, list); if (d > 0.03 && (!worst || d > worst.d)) worst = { k, d }; }
    P.n++;
    if (worst) P.pen.push([P.leg, worst.k, +worst.d.toFixed(3), +c.x.toFixed(1), +c.z.toFixed(1), W.inside ? 'in' + W.inside.f : W.ride ? W.ride.live.ride : W.H.crawl ? 'crawl' : 'foot']);
    const cp = W.camera.position, cl = P.meshes(cp, 1.5); P.camN++;
    const cd = P.depth(cp, cl); if (cd > 0.02) { P.camIn++; P.camLegs[P.leg] = (P.camLegs[P.leg] || 0) + 1; }
    // hidden: the rays from the lens to his chest and his head both blocked by the world
    const chest = _a.copy(c).add(_b.set(0, W.H.crawl ? 0.1 : 0.35, 0)), head = ps.hips.clone().add(_b.set(0, W.H.crawl ? 0.25 : 0.75, 0));
    const blocked = q => { const v = q.clone().sub(cp), L = v.length(); if (L < 0.5) return false; const all = P.meshes(cp.clone().addScaledVector(v, 0.5), L / 2 + 0.5), h = first(cp, v.normalize(), all, L - 0.3); if (h) P.hidBy = (h.obj.name || h.obj.material?.name || h.obj.parent?.name || '?') + (h.obj.userData.phys ? ':' + h.obj.userData.phys : '') + '@' + h.d.toFixed(2) + '/' + L.toFixed(2); return !!h; };
    if (W.ride?.live.ride === 'car') { P.hidRun = 0; return; }        // in a car he is meant to be hidden (the car is drawn)
    if (blocked(chest.clone()) && blocked(head)) P.hidRun += P.every / 30; else { if (P.hidRun > 0.5) P.hid.push([P.leg, +P.hidRun.toFixed(2), +c.x.toFixed(1), +c.z.toFixed(1), W.inside ? 'in' + W.inside.f : 'out', P.hidBy]); P.hidRun = 0; }
  };
  P.camLegs = {};
  W.onFrame = dt => { P.t += dt; if (P.probe && W.frames % P.every === 0) P.probeNow(); };
}

