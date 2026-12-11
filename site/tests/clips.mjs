// Clip pipeline checks: BVH -> clip retarget (node), clip format + licence rules, playback on the live puppet (browser).
//   node tests/clips.mjs            (CHROME=/path/to/chrome if not on a Mac)
// The motion capture is a made-up BVH (tests/lib/bvhgen.mjs) with CMU-style names and axes that are NOT ours (it faces -z,
// hips 16.7 units high), so passing means the retarget really found our frame, scale and rest pose.
import fs from 'node:fs';
import { start, openPage, reporter, run } from './lib/harness.mjs';
import { parseBVH, retarget, mapJoints } from '../src/anim/bvh.js';
import { validateClip, LICENSES } from '../src/anim/clips.js';
import { makeBVH } from './lib/bvhgen.mjs';

const rig = JSON.parse(fs.readFileSync(new URL('../src/anim/rig.json', import.meta.url)));
const make = (o = {}, bvhOpt = {}) => retarget(parseBVH(makeBVH(bvhOpt)), rig, { name: 'test_wave', fps: 30, ground: 'first', tags: { category: 'gesture', mood: ['calm'], prop: [] }, source: { license: 'own' }, ...o });

run(async () => {
  const R0 = reporter('clips'), R = { ok: (m, c, d) => R0.expect(!!c, 'clips', m, d === undefined ? '' : String(d)) };
  // ---- node: parse + map + format
  const bvh = parseBVH(makeBVH());
  R.ok('parse: 22 joints + end sites, 31 frames @ 60 fps', bvh.frames === 31 && Math.abs(bvh.dt - 1 / 60) < 1e-9 && bvh.joints.filter(j => !j.end).length === 22);
  const map = mapJoints(bvh.joints), want = { hips: 'Hips', spine: 'LowerBack', chest: 'Spine1', neck: 'Neck', head: 'Head', upperarmL: 'LeftArm', forearmR: 'RightForeArm', thighR: 'RightUpLeg', shinL: 'LeftLeg', footL: 'LeftFoot', shoulderL: 'LeftShoulder', handR: 'RightHand' };
  const wrong = Object.entries(want).filter(([b, n]) => bvh.joints[map[b]]?.name !== n);
  R.ok('joint names map to our bones (CMU style)', !wrong.length, wrong.join(' '));
  const mx = mapJoints(parseBVH(makeBVH().replace(/\b(Left|Right)(\w+)/g, (_, s, r) => `mixamorig:${s}${r}`)).joints);
  R.ok('joint names map to our bones (mixamo prefix)', mx.upperarmL !== undefined && mx.thighR !== undefined && mx.hips !== undefined);
  const c = make();
  R.ok('clip validates', validateClip(c).length === 0, validateClip(c).join('; '));
  R.ok('60 fps file resampled to 30 fps', c.fps === 30 && c.frames === 16, `${c.fps} fps ${c.frames} frames`);
  R.ok('moving bones are stored', ['forearmL', 'head', 'hips', 'upperarmL'].every(b => c.bones[b]), Object.keys(c.bones).join());
  let flips = 0; for (const a of Object.values(c.bones)) for (let f = 1; f < c.frames; f++) { let d = 0; for (let k = 0; k < 4; k++) d += a[f * 4 + k] * a[(f - 1) * 4 + k]; if (d < 0) flips++; }
  R.ok('quaternions are continuous (no sign flips)', flips === 0, `${flips} flips`);
  R.ok('scale: file leg length -> ours (0.815 m)', Math.abs(c.meta.scale - 0.815 / 15) < 1e-3, c.meta.scale);
  R.ok('root: squat bottoms out at 3 units * scale, travels 6 units forward', Math.abs(Math.min(...c.root.filter((_, i) => i % 3 === 1)) + 3 * c.meta.scale) < 0.01 && Math.abs(c.root[c.root.length - 1] - 6 * c.meta.scale) < 0.01, `y ${Math.min(...c.root.filter((_, i) => i % 3 === 1)).toFixed(3)} z ${c.root[c.root.length - 1]}`);
  const y = make({}, { yaw0: 90 });
  let dmax = 0; for (const n of ['upperarmL', 'forearmL', 'head']) for (let k = 0; k < c.bones[n].length; k++) dmax = Math.max(dmax, Math.abs(c.bones[n][k] - y.bones[n][k]));
  R.ok('a file captured facing another way gives the same clip (heading removed)', dmax < 0.01 && Math.abs(y.root[y.root.length - 1] - c.root[c.root.length - 1]) < 0.01 && Math.abs(y.root[y.root.length - 3]) < 0.01, `bones ${dmax.toFixed(4)}, root x ${y.root[y.root.length - 3]}`);
  // ---- licence + format rules
  const lic = x => validateClip({ ...c, source: x });
  R.ok('licence: unknown licence rejected', lic({ license: 'GPL-3.0', title: 't', url: 'u' }).some(m => /not allowed/.test(m)));
  R.ok('licence: missing licence rejected', lic({}).some(m => /licen/.test(m)));
  R.ok('licence: third-party clip needs title + url', lic({ license: 'CC0' }).some(m => /title/.test(m)) && !lic({ license: 'CC0', title: 't', url: 'https://x' }).length);
  R.ok('format: bad category, mood, quaternion, length rejected', validateClip({ ...c, tags: { category: 'nope' } }).length > 0 && validateClip({ ...c, tags: { category: 'idle', mood: ['wild'] } }).length > 0 && validateClip({ ...c, bones: { head: c.bones.head.map(v => v * 2) } }).length > 0 && validateClip({ ...c, bones: { head: [0, 0, 0, 1] } }).length > 0);
  R.ok(`licences allowed: ${LICENSES.join(', ')}`, LICENSES.includes('CMU-free'));

  // ---- browser: play it on the live puppet
  const ctx = await start(), { page, errors } = await openPage(ctx, { w: 320, h: 240, dpr: 1 });
  const m = await page.evaluate(async clip => {
    const d = window.dev, THREE = d.THREE, B = d.man.bones, root = d.man.root;
    const K = await import('/src/anim/clips.js'), A = await import('/src/acts.js');
    K.register(clip);
    const rest = () => { for (const b of Object.values(B)) b.quaternion.copy(b.userData.rest); root.rotation.set(0, 0, 0); root.position.set(0, 0, 0); root.updateMatrixWorld(true); };
    const w = n => B[n].getWorldPosition(new THREE.Vector3());
    const dir = (a, b) => w(b).sub(w(a)).normalize();
    const ang = (u, v) => THREE.MathUtils.radToDeg(u.angleTo(v));
    const out = {}, T = K.duration(clip);
    rest(); const q0 = {}; for (const n of ['head', 'chest']) q0[n] = B[n].getWorldQuaternion(new THREE.Quaternion());
    const up0 = dir('upperarmL', 'forearmL'), restBend = ang(dir('upperarmL', 'forearmL'), dir('forearmL', 'handL'));
    const headYaw = () => { const dq = B.head.getWorldQuaternion(new THREE.Quaternion()).multiply(q0.head.clone().invert()); const f = new THREE.Vector3(0, 0, 1).applyQuaternion(dq); return THREE.MathUtils.radToDeg(Math.atan2(f.x, f.z)); };
    K.applyClip(d.man, clip, T); root.updateMatrixWorld(true);
    out.armFwd = ang(dir('upperarmL', 'forearmL'), new THREE.Vector3(0, 0, 1));
    out.bend = ang(dir('upperarmL', 'forearmL'), dir('forearmL', 'handL'));          // the file's arm is straight, so its 90 deg bend is 90 deg in the world
    out.headYaw = headYaw();
    out.armFree = ang(dir('upperarmR', 'forearmR'), dir('upperarmR', 'forearmR'));   // placeholder
    { const wc = await K.ensure('walk_calm_a'); rest(); K.applyClip(d.man, wc, 0); root.updateMatrixWorld(true); out.walkArm = ang(dir('upperarmL', 'forearmL'), new THREE.Vector3(0, -1, 0)); }
    rest(); out.armRest = ang(dir('upperarmL', 'forearmL'), new THREE.Vector3(0, -1, 0));
    // weight: halfway between rest and full
    rest(); K.applyClip(d.man, clip, T, { weight: 0.5 }); const half = ang(dir('upperarmL', 'forearmL'), up0);
    rest(); K.applyClip(d.man, clip, T); const full = ang(dir('upperarmL', 'forearmL'), up0);
    out.half = half; out.full = full;
    // mask: head only
    rest(); K.applyClip(d.man, clip, T, { bones: ['head'] }); out.maskArm = ang(dir('upperarmL', 'forearmL'), up0); out.maskHead = headYaw();
    // additive layer with weight 0 is a no-op; weight 1 on top of itself doubles the head turn
    rest(); K.applyClip(d.man, clip, T, { bones: ['head'] }); K.applyClip(d.man, clip, T, { bones: ['head'], additive: true, weight: 0 }); out.add0 = headYaw();
    rest(); K.applyClip(d.man, clip, T, { bones: ['head'] }); K.applyClip(d.man, clip, T, { bones: ['head'], additive: true }); out.add1 = headYaw();
    // a clip act through the game's own applyAct, with fk on top
    rest(); const spec = A.applyAct(d.man, { clip: { name: clip.name, t: T / 2 }, fk: { head: [0, 0, 0] } });
    out.actY = root.position.y;
    rest(); A.applyAct(d.man, { clip: { name: clip.name, t: T }, fk: { head: [0, 0, 0] } }); out.actArm = ang(dir('upperarmL', 'forearmL'), new THREE.Vector3(0, 0, 1));
    out.noNaN = Object.values(B).every(b => Number.isFinite(b.quaternion.x + b.quaternion.w));
    // time handling: clamps past the end, loops when asked
    out.clamp = K.sampleBone(clip, 'head', T + 5).angleTo(K.sampleBone(clip, 'head', T)) < 1e-6;
    const lp = { ...clip, loop: true }; out.loop = K.sampleBone(lp, 'head', K.duration(lp) + 0.1).angleTo(K.sampleBone(lp, 'head', 0.1)) < 1e-4;
    out.find = K.find({ category: 'gesture', mood: 'calm' }).length;
    rest(); return out;
  }, c);
  R.ok('arm raised: upper arm points forward (his +z)', m.armFwd < 6, `${m.armFwd.toFixed(1)}° off forward`);
  R.ok('a real walk keeps the arms hanging (not out like the file\'s T-pose)', m.walkArm < 45, `${m.walkArm.toFixed(0)}° from straight down`);
  R.ok('elbow bend carried over (90° in the world)', Math.abs(m.bend - 90) < 6, `${m.bend.toFixed(1)}°`);
  R.ok('head turn carried over, to his left (+40°)', Math.abs(m.headYaw - 40) < 4, `${m.headYaw.toFixed(1)}°`);
  R.ok('weight 0.5 lands between rest and full', m.half > 5 && m.half < m.full - 5, `rest 0 < ${m.half.toFixed(0)} < ${m.full.toFixed(0)}`);
  R.ok('bone mask: arm stays, head turns', m.maskArm < 0.5 && Math.abs(m.maskHead - 40) < 4, `arm ${m.maskArm.toFixed(2)}° head ${m.maskHead.toFixed(0)}°`);
  R.ok('additive: weight 0 changes nothing, weight 1 stacks', Math.abs(m.add0 - 40) < 4 && m.add1 > 70, `${m.add0.toFixed(0)}° / ${m.add1.toFixed(0)}°`);
  R.ok('acts.js plays a clip (applyAct spec.clip, mid-clip) and takes its hip height', m.actArm < 6 && m.actY < -0.1, `arm ${m.actArm.toFixed(1)}° y ${m.actY.toFixed(3)}`);
  R.ok('finite bones, clamp past the end, loop wraps, find() by tags', m.noNaN && m.clamp && m.loop && m.find >= 1);
  const errs = errors.filter(e => !/api\/thought/.test(e));      // the dev server has no /api
  R.ok('no page errors', !errs.length, errs.slice(0, 2).join(' | '));
  await ctx.close();
  return R0.finish();
});
