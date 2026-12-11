// Gait benchmark (browser): the numbers a locomotion layer is judged by, measured on the live rig (src/loco.js).
//   node tests/gait.mjs            (CHROME=/path/to/chrome if not on a Mac)
// - the legs reach their foot targets (two-bone IK error), so a locked foot is where it was planted: no skating
// - the pelvis bobs a natural amount, soles never sink into the floor
// - cadence and step length are in a human band for the speed (clock runs on distance)
// - a start lifts a foot at once, a stop lands the swing and ends with both feet down, facing the way he faces
// - a turn on the spot is done with steps, not a slide: both feet end square to the body and under it
// - standing up out of an act blends: no bone jumps more than a few degrees in a frame
import { start, openPage, reporter, run } from './lib/harness.mjs';

run(async () => {
  const R = reporter('gait');
  const ctx = await start(), { page, errors } = await openPage(ctx, { w: 480, h: 320, dpr: 1 }, { query: '?nograph' });   // loco.js internals: the fallback path (tests/play.mjs covers the graph in the game)
  const m = await page.evaluate(async () => {
    const d = window.dev, P = d.player, THREE = d.THREE, B = d.man.bones, lo = P.loco, dt = 1 / 30;
    const out = {}; let t = 0;
    const w = n => B[n].getWorldPosition(new THREE.Vector3());
    const reset = (x, z, h) => { if (P.st.seated) P.stand(); P.cancelAuto(); P.keys.clear(); P.pos.set(x, 0, z); d.man.root.position.set(x, 0, z); P.st.heading = h; P.st.speed = 0; P.st.turnTo = null; P.st.outOf = null; lo.invalidate(); for (let i = 0; i < 40; i++) { P.update(dt, t); t += dt; } };
    const frames = (secs, f) => { for (let i = 0; i < secs / dt; i++) { f?.(i * dt); P.update(dt, t); t += dt; } };
    const key = (down, shift = false) => { for (const k of ['KeyW']) down ? P.keys.add(k) : P.keys.delete(k); shift ? P.keys.add('ShiftLeft') : P.keys.delete('ShiftLeft'); };
    const lane = () => { P.st.yaw = Math.PI; };                 // W walks +z
    const ikErr = () => Math.max(...lo.feet.map((ft, k) => w(k ? 'footR' : 'footL').distanceTo(ft.ank)));
    const lowSole = (() => { const soles = []; d.man.root.traverse(o => { if (o.isSkinnedMesh && /^sole/.test(o.name)) soles.push(o); }); const v = new THREE.Vector3();
      return () => { let mn = 9; d.man.root.updateMatrixWorld(true); for (const m of soles) { const p = m.geometry.attributes.position; for (let i = 0; i < p.count; i += 3) { m.getVertexPosition(i, v); v.applyMatrix4(m.matrixWorld); mn = Math.min(mn, v.y); } } return mn; }; })();

    // ---- walk and run on a lane
    for (const [name, shift] of [['walk', false], ['run', true]]) {
      reset(-4, 4, 0); const z0 = P.pos.z; let ik = 0, ikSum = 0, n = 0, ymin = 9, ymax = -9, floor = 9, touch = 0, prev = lo.feet.map(f => f.st), spMax = 0;
      key(true, shift); frames(0.9, lane);
      const t0 = t, zStart = P.pos.z;
      frames(1.6, () => {
        lane(); const e = ikErr(); ik = Math.max(ik, e); ikSum += e; n++; ymin = Math.min(ymin, d.man.root.position.y); ymax = Math.max(ymax, d.man.root.position.y); floor = Math.min(floor, lowSole());
        lo.feet.forEach((f, k) => { if (prev[k] === 'swing' && f.st === 'stance') touch++; prev[k] = f.st; }); spMax = Math.max(spMax, P.st.speed);
      });
      const dist = P.pos.z - zStart, secs = t - t0;
      out[name] = { ikMax: ik, ikMean: ikSum / n, bob: ymax - ymin, floor, cadence: touch / secs, stepLen: dist / Math.max(touch, 1), speed: dist / secs, blocked: dist < 1.5 };
      key(false); frames(1.5, lane);
      out[name + 'Stop'] = { swing: lo.feet.some(f => f.st === 'swing'), stepping: lo.feet.some(f => f.step), yawErr: Math.max(...lo.feet.map(f => Math.abs(Math.atan2(Math.sin(f.yaw - P.st.heading), Math.cos(f.yaw - P.st.heading))))) };
    }
    // ---- a start: a foot is in the air within 0.3 s
    reset(-4, 4, 0); key(true); let lifted = -1; frames(0.6, tt => { lane(); if (lifted < 0 && lo.feet.some(f => f.st === 'swing')) lifted = tt; }); out.startLift = lifted; key(false); frames(1.5, lane);
    // ---- a turn on the spot (120 degrees)
    reset(-4, 4, 0); P.st.turnTo = Math.PI * 2 / 3; let steps = 0, pv = lo.feet.map(f => !!f.step);
    frames(2, () => { lo.feet.forEach((f, k) => { if (pv[k] && !f.step) steps++; pv[k] = !!f.step; }); });
    const hd = P.st.heading, rt = new THREE.Vector3(Math.cos(hd), 0, -Math.sin(hd));
    out.turn = { steps, yawErr: Math.max(...lo.feet.map(f => Math.abs(Math.atan2(Math.sin(f.yaw - hd), Math.cos(f.yaw - hd))))), under: Math.max(...lo.feet.map(f => Math.hypot(f.A0.x - P.pos.x, f.A0.z - P.pos.z))), ik: ikErr(), swing: lo.feet.some(f => f.step) };
    // ---- idle: the weight shifts and the pelvis stays within a few cm
    reset(-4, 4, 0); let sh = 0, hy = [9, -9]; frames(14, () => { sh = Math.max(sh, Math.abs(lo.state.shiftA)); hy = [Math.min(hy[0], d.man.root.position.y), Math.max(hy[1], d.man.root.position.y)]; });
    out.idle = { shift: sh, sway: hy[1] - hy[0] };
    // ---- standing up out of an act: the largest one-frame bone jump
    reset(-4, 4, 0); P.sit({ x: -4, z: 4, heading: 0, act: 'think' }); frames(3);
    const q0 = Object.fromEntries(Object.entries(B).map(([n, b]) => [n, b.quaternion.clone()])); P.stand();
    let jump = 0, prevq = q0; for (let i = 0; i < 20; i++) { P.update(dt, t); t += dt; for (const [n, b] of Object.entries(B)) { jump = Math.max(jump, b.quaternion.angleTo(prevq[n])); } prevq = Object.fromEntries(Object.entries(B).map(([n, b]) => [n, b.quaternion.clone()])); }
    out.standUp = { jump };
    key(false);
    return out;
  });
  R.section('walk (1.7 m/s class)');
  const W = m.walk;
  if (W.blocked) R.warn('gait', 'lane blocked: the lane at (-4, 4) +z needs 5 m free');
  R.expect(W.ikMax < 0.02, 'walk', `legs reach their targets: worst ${(W.ikMax * 1000).toFixed(1)} mm`, 'a locked foot would skate');
  R.expect(W.ikMean < 0.004, 'walk', `mean IK error ${(W.ikMean * 1000).toFixed(2)} mm`);
  R.expect(W.bob > 0.03 && W.bob < 0.12, 'walk', `pelvis bob ${(W.bob * 100).toFixed(1)} cm (3-12)`);
  R.expect(W.floor > -0.006, 'walk', `soles stay above the floor (${(W.floor * 1000).toFixed(1)} mm)`);
  R.expect(W.cadence > 1.8 && W.cadence < 3.2, 'walk', `cadence ${W.cadence.toFixed(2)} steps/s (1.8-3.2)`);
  R.expect(W.stepLen > 0.5 && W.stepLen < 1.0, 'walk', `step length ${W.stepLen.toFixed(2)} m (0.5-1.0)`);
  R.section('run');
  const U = m.run;
  R.expect(U.ikMax < 0.03, 'run', `legs reach their targets: worst ${(U.ikMax * 1000).toFixed(1)} mm`);
  R.expect(U.floor > -0.006, 'run', `soles stay above the floor (${(U.floor * 1000).toFixed(1)} mm)`);
  R.expect(U.cadence >= W.cadence * 0.95 && U.stepLen > W.stepLen, "run", `cadence ${U.cadence.toFixed(2)} vs walk ${W.cadence.toFixed(2)}, longer step ${U.stepLen.toFixed(2)} > ${W.stepLen.toFixed(2)}`);
  R.expect(U.stepLen > W.stepLen, 'run', `step length ${U.stepLen.toFixed(2)} m > walk`);
  R.section('start / stop');
  R.expect(m.startLift >= 0 && m.startLift < 0.3, 'start', `a foot lifts ${(m.startLift * 1000).toFixed(0)} ms after the key (< 300)`);
  for (const k of ['walkStop', 'runStop']) R.expect(!m[k].swing && !m[k].stepping && m[k].yawErr < 0.4, 'stop', `${k}: both feet down, square to the body (${m[k].yawErr.toFixed(2)} rad)`);
  R.section('turn on the spot');
  R.expect(m.turn.steps >= 2, 'turn', `${m.turn.steps} steps taken (>= 2, both feet follow)`);
  R.expect(m.turn.yawErr < 0.3, 'turn', `feet square to the body: ${m.turn.yawErr.toFixed(2)} rad`);
  R.expect(m.turn.under < 0.3, 'turn', `feet under the body: ${m.turn.under.toFixed(2)} m`);
  R.expect(m.turn.ik < 0.01 && !m.turn.swing, 'turn', `settled, legs reach (${(m.turn.ik * 1000).toFixed(1)} mm)`);
  R.section('idle / transitions');
  R.expect(m.idle.shift > 0.3 || m.idle.sway > 0, 'idle', `weight shift ${m.idle.shift.toFixed(2)}, pelvis sway ${(m.idle.sway * 100).toFixed(1)} cm`);
  R.expect(m.idle.sway < 0.05, 'idle', `the pelvis stays within 5 cm (${(m.idle.sway * 100).toFixed(1)})`);
  R.expect(m.standUp.jump < 0.35, 'stand-up', `no pop leaving an act: largest one-frame bone turn ${(m.standUp.jump * 57.3).toFixed(1)} deg (< 20)`);
  if (errors.filter(e => !/api\/thought/.test(e)).length) R.warn('gait', 'page errors: ' + [...new Set(errors)].slice(0, 3).join(' | '));
  await ctx.close();
  return R.finish();
});
