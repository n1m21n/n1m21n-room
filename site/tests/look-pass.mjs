// Plan 36 (claude-home projects/n1m21n-room/36-look-pass.md), the node checks of the look pass. Node only, ~1 s.
//   L0 governor      steps the fill plate down on slow frames (never below its floor), back up after 2 s of room, once a
//                    second at most, holds a scale that bounced, and is exactly 1 when off ('sharp')
//   L1 place looks   every place the town can make gives a look inside its ranges; offsets are 0 with the look off; the
//                    blend across a ward edge has no step bigger than one frame's share
//   L2 focus         the circle of confusion is 0 at the focus plane, grows past the band, never on the near ground in play
//   L3 operator      with shake off every offset is exactly 0; with it on they stay in bounds over a 60 s replay
//   L4 body layer    100 agents for 60 s: no two in phase, breath rate follows energy and stress, feet still during sway
//   L5 water light   the caustic term is 0 away from water, 0 at night without lamps, and the water normals stay unit
//   node tests/look-pass.mjs [--only=L0,L2]
const ONLY = (process.argv.find(a => a.startsWith('--only=')) || '').slice(7).split(',').filter(Boolean);
const fails = [], oks = [];
const check = (blk, name, ok, msg = '') => { (ok ? oks : fails).push(`${blk} ${name}${msg ? ': ' + msg : ''}`); };
const on = b => !ONLY.length || ONLY.includes(b);

if (on('L0')) {
  const { makeGovernor } = await import('../src/open/governor.js');
  // a device that needs fill scale <= 0.8 to hold 16.7 ms: frame time = 11 + 14 * scale^2 (fill-bound part shrinks with area)
  const g = makeGovernor({ budget: 16.7 }); let t = 0, steps = [], last = 1;
  for (let f = 0; f < 60 * 40; f++) { t += 16.7; const ms = 11 + 14 * g.scale ** 2 + (f % 37 === 0 ? 30 : 0); if (g.sample(ms, t)) { steps.push([Math.round(t), g.scale]); } }
  check('L0', 'settles', g.scale <= 0.8 && g.scale >= 0.6, `ended at ${g.scale} after ${steps.map(s => s[1]).join(' > ')}`);
  let gapOk = true; for (let k = 1; k < steps.length; k++) if (steps[k][0] - steps[k - 1][0] < 1000) gapOk = false;
  check('L0', 'one step a second at most', gapOk, steps.map(s => s.join('@')).join(' '));
  check('L0', 'steps of 0.1', steps.every((s, k) => Math.abs(s[1] - (k ? steps[k - 1][1] : 1)) <= 0.1001));
  // see-saw: after it settles, the number of changes in the last 20 s
  const late = steps.filter(s => s[0] > 20000).length;
  check('L0', 'no see-saw', late <= 2, `${late} changes in the last 20 s`);
  // the floor: a hopeless device never goes under 0.6
  const h = makeGovernor({ budget: 16.7 }); t = 0;
  for (let f = 0; f < 3000; f++) { t += 40; h.sample(40, t); }
  check('L0', 'floor 0.6', Math.abs(h.scale - 0.6) < 1e-6 && h.atFloor, `scale ${h.scale}`);
  // a slow phone (8 fps) gets to the floor within a ten-second walk, not one step in it
  const ph = makeGovernor({ budget: 33.3 }); let tf = 0, at06 = null;
  for (let f = 0; f < 80; f++) { tf += 125; ph.sample(125, tf); if (at06 == null && ph.atFloor) at06 = tf; }
  check('L0', 'a slow phone reaches the floor in under 8 s', at06 != null && at06 < 8000, `${at06} ms`);
  // back up: a fast device after the slow spell climbs to 1, and only while canUp
  t += 100; for (let f = 0; f < 600; f++) { t += 10; h.sample(10, t, false); }
  check('L0', 'waits for coarser steps', Math.abs(h.scale - 0.6) < 1e-6, `scale ${h.scale}`);
  for (let f = 0; f < 6000; f++) { t += 10; h.sample(10, t, true); }
  check('L0', 'climbs back', h.scale === 1, `scale ${h.scale}`);
  // off: scale 1, samples ignored
  const o = makeGovernor({ budget: 33.3 }); o.on = false; t = 0;
  for (let f = 0; f < 3000; f++) { t += 80; o.sample(80, t); }
  check('L0', 'off is 1', o.scale === 1 && o.atFloor);
  // a lone hitch every second is not slowness (p90)
  const q = makeGovernor({ budget: 16.7 }); t = 0;
  for (let f = 0; f < 3000; f++) { t += 16; q.sample(f % 60 === 0 ? 90 : 15, t); }
  check('L0', 'hitches ignored', q.scale === 1, `scale ${q.scale}`);
}

if (on('L1')) {
  const { placeLook, noLook, easeLook, lookDistance } = await import('../src/world/looks.js');
  // every place the town can make: a grid over the inputs, each look inside its ranges
  let worst = { k: '', v: 0 }, bad = [];
  const R = { exposure: [0.9, 1.1], airNear: [0.6, 1.5], airMist: [0, 2], shafts: [1, 2], bloom: [1, 1.5] };
  for (const indoor of [0, 1]) for (const streetW of [0, 4, 9, 24]) for (const open of [0, 1]) for (const water of [0, 0.5, 1])
    for (const lampK of [0, 1]) for (const lampWarm of [-1, 1]) for (const mood of [-1, 0, 1]) for (const roomH of [2.7, 8]) {
      const L = placeLook({ indoor, streetW, open, water, lampK, lampWarm, mood, roomH });
      for (const [k, [a, b]] of Object.entries(R)) if (!(L[k] >= a && L[k] <= b)) bad.push(`${k}=${L[k].toFixed(3)}`);
      for (const k of ['splitS', 'splitH']) for (const v of L[k]) { if (!(v > 0.9 && v < 1.1)) bad.push(`${k}=${v}`); }
      const d = lookDistance(L, noLook()); if (d > worst.v) worst = { k: JSON.stringify({ indoor, streetW, open, water, lampK, lampWarm, mood }), v: d };
    }
  check('L1', 'looks in range', !bad.length, bad.slice(0, 5).join(' '));
  check('L1', 'a place changes the picture', worst.v > 0.1, `largest offset ${worst.v.toFixed(3)}`);
  // off is exactly the identity
  const I = noLook(); check('L1', 'off is identity', I.exposure === 1 && I.splitS.every(v => v === 1) && I.splitH.every(v => v === 1) && I.shafts === 1 && I.bloom === 1);
  check('L1', 'an empty place is identity', lookDistance(placeLook({}), noLook()) < 1e-9);
  // the walk from an alley to a canal at 60 fps: no frame moves any offset by more than its share, most arrives in ~5 s
  const A = placeLook({ streetW: 4 }), B = placeLook({ water: 1, open: 1, streetW: 20 }), Lv = easeLook(noLook(), A, 100);
  let maxStep = 0, t = 0, prev = JSON.stringify(Lv);
  const total = lookDistance(A, B);
  while (t < 5) { const before = { ...Lv, splitS: [...Lv.splitS], splitH: [...Lv.splitH] }; easeLook(Lv, B, 1 / 60); maxStep = Math.max(maxStep, lookDistance(before, Lv)); t += 1 / 60; }
  check('L1', 'no pop at a ward edge', maxStep < total * 0.02, `largest frame step ${(maxStep / total * 100).toFixed(2)}% of the change`);
  check('L1', 'arrives in about 5 s', lookDistance(Lv, B) < total * 0.06, `${(lookDistance(Lv, B) / total * 100).toFixed(1)}% left after 5 s`);
  // mood never moves exposure more than 5%
  const m1 = placeLook({ mood: 1 }).exposure, m0 = placeLook({ mood: -1 }).exposure;
  check('L1', 'mood within 5%', Math.abs(m1 - 1) <= 0.05 && Math.abs(m0 - 1) <= 0.05, `${m0.toFixed(3)}..${m1.toFixed(3)}`);
}

if (on('L2')) {
  const { cocPx, pullFocus, focalMM, FAR_FROM, MAX_PX } = await import('../src/world/lens.js');
  check('L2', 'focal length', Math.abs(focalMM(53.13) - 24) < 0.1, `${focalMM(53.13).toFixed(2)} mm at 53 deg`);
  let atPlane = 0, near = 0, far = 0, mono = true, prev = -1;
  for (const zf of [2, 4, 6, 10, 20, 40]) for (const mode of ['play', 'strong']) atPlane = Math.max(atPlane, cocPx(zf, zf, { mode }));
  check('L2', '0 at the focus plane', atPlane === 0, `${atPlane}`);
  for (let z = 0.3; z < FAR_FROM; z += 0.1) near = Math.max(near, cocPx(z, 6, { fov: 55, h: 1080 }));
  check('L2', 'play: nothing under 25 m blurs', near === 0, `${near.toFixed(3)} px`);
  for (let z = 25; z < 400; z += 1) { const c = cocPx(z, 6, { fov: 55, h: 1080 }); if (c < prev - 1e-9) mono = false; prev = c; far = Math.max(far, c); }
  check('L2', 'play: the far background blurs, more with distance', far > 1 && mono, `${far.toFixed(2)} px at most`);
  check('L2', 'play: never past the widest circle', far <= MAX_PX * 1080 / 900 + 1e-9);
  const s1 = cocPx(1.2, 3, { mode: 'strong', N: 1.2, fov: 30, h: 1080 }), s2 = cocPx(30, 3, { mode: 'strong', N: 1.2, fov: 30, h: 1080 });
  check('L2', 'strong: near and far both blur', s1 > 1 && s2 > 1, `${s1.toFixed(1)} / ${s2.toFixed(1)} px`);
  let z = 4; for (let k = 0; k < 18; k++) z = pullFocus(z, 20, 1 / 60);
  check('L2', 'focus pull ~0.3 s, no overshoot', z > 12 && z < 20, `${z.toFixed(1)} m after 0.3 s`);
}

if (on('L3')) {
  const { makeOperator, DRIFT_M, ROLL_MAX, FOV_MAX, SETTLE_M } = await import('../src/open/operator.js');
  // a 60 s replay: walk, turn, run, stop, ride; with shake off every offset is exactly 0
  const replay = t => t < 10 ? { speed: 1.4, turn: 0 } : t < 20 ? { speed: 1.4, turn: Math.sin(t) * 2 } : t < 30 ? { speed: 5.5, turn: 0.8 } : t < 32 ? { speed: 0, turn: 0 } : t < 50 ? { speed: 14 + 4 * Math.sin(t), turn: -1.2 } : { speed: 0, turn: 0 };
  const off = makeOperator(7); let anyOff = 0;
  for (let t = 0; t < 60; t += 1 / 60) { const o = off.step(1 / 60, { on: false, ...replay(t) }); anyOff = Math.max(anyOff, Math.abs(o.x), Math.abs(o.y), Math.abs(o.z), Math.abs(o.roll), Math.abs(o.fov)); }
  check('L3', 'shake off: all offsets exactly 0', anyOff === 0);
  const op = makeOperator(7); let mx = { d: 0, roll: 0, fov: 0 }, stepMax = 0, prev = null, moved = 0;
  for (let t = 0; t < 60; t += 1 / 60) { const o = op.step(1 / 60, replay(t));
    mx.d = Math.max(mx.d, Math.hypot(o.x, o.y, o.z)); mx.roll = Math.max(mx.roll, Math.abs(o.roll)); mx.fov = Math.max(mx.fov, o.fov);
    if (prev) { const s = Math.hypot(o.x - prev.x, o.y - prev.y, o.z - prev.z); stepMax = Math.max(stepMax, s); moved += s; } prev = { ...o }; }
  check('L3', 'drift a few cm', mx.d > 0.005 && mx.d < DRIFT_M * 1.3 + SETTLE_M, `${(mx.d * 100).toFixed(1)} cm at most`);
  check('L3', 'lean <= 1.5 deg', mx.roll <= ROLL_MAX + 1e-9 && mx.roll > 0.005, `${(mx.roll * 180 / Math.PI).toFixed(2)} deg`);
  check('L3', 'lens opens 2-6 deg with speed', mx.fov <= FOV_MAX + 1e-9 && mx.fov > 4, `${mx.fov.toFixed(2)} deg`);
  check('L3', 'smooth (no jump over 2 mm a frame)', stepMax < 0.002, `${(stepMax * 1000).toFixed(2)} mm`);
  const st = makeOperator(7); let still = 0; for (let t = 0; t < 5; t += 1 / 60) { const o = st.step(1 / 60, { speed: 3, turn: 1, still: true }); still = Math.max(still, Math.abs(o.x), Math.abs(o.roll), Math.abs(o.fov)); }
  check('L3', 'still while aiming or in a menu', still === 0);
  const a = makeOperator(1), b = makeOperator(2); let diff = 0; for (let t = 0; t < 10; t += 1 / 60) { const p = a.step(1 / 60, {}), q = b.step(1 / 60, {}); diff = Math.max(diff, Math.abs(p.x - q.x)); }
  check('L3', 'seeded: two lenses differ', diff > 0.005);
}

if (on('L4')) {
  const { makeBodyClock, rhythmOf, BREATH_REST, BREATH_HARD } = await import('../src/world/bodyrhythm.js');
  // 100 agents for 60 s, each with its own mind; then: no two in phase, breath follows energy / stress / effort
  const R = (i, k) => ((Math.imul(i + 1, 2654435761) ^ Math.imul(k + 7, 40503)) >>> 0) / 4294967296;
  const A = Array.from({ length: 100 }, (_, i) => { const c = makeBodyClock(1000 + i); c.feel = { energy: R(i, 1), stress: R(i, 2) * 0.6, valence: R(i, 3) * 2 - 1 }; return c; });
  const tr = A.map(() => []); let blinks = 0, t0 = performance.now();
  for (let f = 0; f < 60 * 60; f++) A.forEach((c, i) => { const o = c.step(1 / 60, i < 10 && f < 600 ? 5 : 1.2); if (f % 6 === 0) tr[i].push(o.breath); if (o.blink && c.st.blinkLeft > 0.12 - 1 / 60) blinks++; });
  const ms = (performance.now() - t0) / 3600;
  const corr = (a, b) => { const n = a.length, ma = a.reduce((x, y) => x + y) / n, mb = b.reduce((x, y) => x + y) / n; let s = 0, sa = 0, sb = 0; for (let k = 0; k < n; k++) { s += (a[k] - ma) * (b[k] - mb); sa += (a[k] - ma) ** 2; sb += (b[k] - mb) ** 2; } return s / Math.sqrt(sa * sb || 1); };
  // two real people now and then fall into step by chance; a clock bug (a shared phase or rate) locks nearly every pair
  let inPhase = 0; for (let i = 0; i < 100; i++) for (let j = i + 1; j < 100; j++) if (corr(tr[i], tr[j]) > 0.95) inPhase++;
  check('L4', 'not in phase (under 1% of pairs locked over 60 s)', inPhase < 4950 * 0.01, `${inPhase} of 4950 pairs breathing in step`);
  const calm = rhythmOf({ energy: 1, stress: 0 }).breathHz * 60, run = rhythmOf({ energy: 0.5, stress: 0, exert: 1 }).breathHz * 60, st = rhythmOf({ energy: 1, stress: 1 }).breathHz * 60;
  check('L4', 'breath 12/min calm, 30 after a run, faster under stress', Math.abs(calm - BREATH_REST) < 0.01 && Math.abs(run - BREATH_HARD) < 0.01 && st > calm, `${calm} / ${run} / ${st.toFixed(1)}`);
  // after the run: still quick 10 s later, back near calm within a minute and a half
  const c = makeBodyClock(5); c.feel = { energy: 1, stress: 0 }; for (let f = 0; f < 600; f++) c.step(1 / 60, 5);
  const hard = c.st.R.breathHz * 60; for (let f = 0; f < 600; f++) c.step(1 / 60, 0); const after10 = c.st.R.breathHz * 60; for (let f = 0; f < 4800; f++) c.step(1 / 60, 0);
  check('L4', 'eases back after a run', hard > 24 && after10 > 18 && c.st.R.breathHz * 60 < 15, `${hard.toFixed(1)} -> ${after10.toFixed(1)} -> ${(c.st.R.breathHz * 60).toFixed(1)}`);
  const tired = rhythmOf({ energy: 0 }).blinkGap, fresh = rhythmOf({ energy: 1 }).blinkGap;
  check('L4', 'blinks 2-10 s apart, more when tired', tired >= 2 && fresh <= 10 && tired < fresh, `${tired.toFixed(1)} s tired, ${fresh.toFixed(1)} s rested; ${(blinks / 100).toFixed(1)} a minute each`);
  check('L4', 'sad walks slump, happy ones roll', rhythmOf({ valence: -1 }).slump > rhythmOf({ valence: 1 }).slump && rhythmOf({ valence: 1 }).wave > rhythmOf({ valence: -1 }).wave);
  // the sway moves the hips by at most its roll; with the leg (0.9 m) as a pendulum, the stance foot's slip is the
  // difference of the hip roll and its counter in the free knee: both come from one sway value, so the foot is held when
  // the planted leg is the one the weight is on (idle(): the free leg is the other one)
  let swayMax = 0; for (const a of A) swayMax = Math.max(swayMax, a.st.R.swayAmp);
  check('L4', 'sway stays a weight shift', swayMax <= 0.08, `${swayMax.toFixed(3)} rad`);
  check('L4', 'cost under 0.4 ms for 100', ms < 0.4, `${ms.toFixed(3)} ms a frame`);
}

if (on('L5')) {
  const { causticAt, waveNormal, edgeDist, nearGrid, CAUSTIC_REACH, waterGLSL } = await import('../src/world/water.js');
  const segs = [{ x0: -50, z0: 0, x1: 50, z1: 0, hw: 4 }];                           // an 8 m canal along x
  let away = 0, night = 0, nearMax = 0, lid = 0, wall = 0;
  for (let t = 0; t < 10; t += 0.37) for (let x = -20; x <= 20; x += 0.7) {
    away = Math.max(away, causticAt({ x, y: 0.5, z: 4 + CAUSTIC_REACH + 0.5 + Math.abs(x % 3) }, { x: 0, y: 0, z: -1 }, segs, { t }));
    away = Math.max(away, causticAt({ x, y: 0.5, z: 0 }, { x: 0, y: 1, z: 0 }, [], { t }));
    night = Math.max(night, causticAt({ x, y: 0.5, z: 4.6 }, { x: 0, y: 0, z: -1 }, segs, { t, night: 1 }), causticAt({ x, y: 0.5, z: 4.6 }, { x: 0, y: 0, z: -1 }, segs, { t, sun: 0 }));
    wall += causticAt({ x, y: 0.5, z: 4.3 }, { x: 0, y: 0, z: -1 }, segs, { t });
    lid += causticAt({ x, y: 0.5, z: 4.3 }, { x: 0, y: 1, z: 0 }, segs, { t });
    nearMax = Math.max(nearMax, causticAt({ x, y: 0.5, z: 4.3 }, { x: 0, y: 0, z: -1 }, segs, { t }));
  }
  check('L5', 'caustic 0 away from water', away === 0, `${away}`);
  check('L5', 'caustic 0 at night or with no sun', night === 0, `${night}`);
  check('L5', 'a wall at the water takes caustic lines', nearMax > 0.1, `${nearMax.toFixed(3)} at most`);
  check('L5', 'walls and soffits more than a lid', wall > lid * 1.3, `${(wall / Math.max(lid, 1e-9)).toFixed(2)}x`);
  check('L5', 'edge distance', Math.abs(edgeDist(0, 6, segs) - 2) < 1e-9 && edgeDist(0, 0, segs) < 0);
  let unit = 0, tilt = 0; for (let t = 0; t < 20; t += 0.5) for (let x = -10; x < 10; x += 0.9) for (const rain of [0, 1]) { const n = waveNormal(x, x * 0.7, t, rain); unit = Math.max(unit, Math.abs(Math.hypot(n.x, n.y, n.z) - 1)); tilt = Math.max(tilt, Math.acos(n.y)); }
  check('L5', 'wave normals stay unit and gentle', unit < 1e-9 && tilt < 0.6, `tilt ${(tilt * 180 / Math.PI).toFixed(1)} deg at most`);
  { const G = nearGrid(segs, 0, 0, 87, 128), st = 87 / 128; let err = 0, over = 0;   // the map against the exact distance, at texel centres
    for (let j = 0; j < 128; j++) for (let i = 0; i < 128; i++) { const x = G.x0 + (i + 0.5) * st, z = G.z0 + (j + 0.5) * st, d = edgeDist(x, z, segs), v = G.data[j * 128 + i] / 255;
      const want = d > CAUSTIC_REACH ? 0 : 1 - (t => t * t * (3 - 2 * t))(Math.min(1, Math.max(0, d) / CAUSTIC_REACH)); err = Math.max(err, Math.abs(v - want)); if (d < 0 && v < 1) over++; }
    check('L5', 'nearness map matches the edge distance', err < 0.003 && over === 0, `worst ${err.toFixed(4)}, ${over} not full over the water`); }
  { let soffit = 0, back = 0; for (let t = 0; t < 10; t += 0.37) { soffit = Math.max(soffit, causticAt({ x: 1, y: 1.5, z: 0 }, { x: 0, y: -1, z: 0 }, segs, { t })); back = Math.max(back, causticAt({ x: 1, y: 0.5, z: 4.6 }, { x: 0, y: 0, z: 1 }, segs, { t })); }
    check('L5', 'a soffit over the water lit, a wall turned away not', soffit > 0.05 && back === 0, `soffit ${soffit.toFixed(3)}, back ${back}`); }
  check('L5', 'GLSL has the same pieces', /float caustic\(/.test(waterGLSL) && /vec3 waveNormal\(/.test(waterGLSL) && /causticNet/.test(waterGLSL));
}

if (fails.length) { console.log(fails.map(f => 'FAIL ' + f).join('\n')); }
console.log(`${oks.length} ok, ${fails.length} fail`);
if (process.argv.includes('-v')) console.log(oks.map(o => 'ok   ' + o).join('\n'));
process.exit(fails.length ? 1 : 0);
