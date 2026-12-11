// GAMEPLAY_BENCHMARK.md section A, as numbers, in node (no browser): src/open/input.js.
//   A1 key to motion · A2 look is frame-rate independent, 0 frames of lag, lock jump dropped · A3 sensitivity + invert
//   A4 touch look · A5 analog stick · A6 gamepad · A7 clear · A10 one-hand steering
//   node tests/gameplay-input.mjs        exit 1 on any failure
import { makeInput, TUNE, radial, analogSpeed, followSpeed } from '../src/open/input.js';

let nf = 0;
const ok = (c, id, msg) => { console.log(`${c ? 'ok  ' : 'FAIL'} [${id}] ${msg}`); if (!c) nf++; };
const near = (a, b, e) => Math.abs(a - b) <= e;
const cfg = {}; const mk = () => makeInput({ get: k => cfg[k] });

// A1: a held key moves him on the first step; 50% of walk speed within 100 ms; the slide after release
{
  const I = mk(); I.S.keys.add('KeyW');
  let v = 0, t = 0, t50 = null, first = null; const dt = 1 / 60;
  for (let i = 0; i < 90; i++) { const m = I.move(); v = followSpeed(v, m.speed, dt); t += dt; if (first === null) first = v; if (t50 === null && v >= TUNE.WALK / 2) t50 = t; }
  ok(first > 0, 'A1', `speed after the first step: ${first.toFixed(3)} m/s (above 0)`);
  ok(t50 !== null && t50 <= 0.1, 'A1', `50% of walk speed at ${(t50 * 1000).toFixed(0)} ms (max 100)`);
  for (const [name, wish] of [['walk', TUNE.WALK], ['run', TUNE.RUN]]) {
    for (const rate of [30, 60, 120]) {
      let s = wish, d = 0; const h = 1 / rate; I.S.keys.clear();
      for (let i = 0; i < rate; i++) { s = followSpeed(s, I.move().speed, h); d += s * h; }
      ok(d <= 0.07 * wish + 0.02, 'A1', `slide after release from ${name} at ${rate} fps: ${d.toFixed(2)} m (max ${(0.07 * wish + 0.02).toFixed(2)})`);
    }
  }
}

// A2 / A4: the same drag turns the same angle at any frame rate; the frame after the event shows it; lock jump dropped
{
  for (const kind of ['lock', 'touch', 'drag']) {
    const res = [];
    for (const fps of [30, 60, 120]) {
      const I = mk(); let yaw = 0, pitch = 0; const n = fps;                  // 1 s of 600 counts/s across n frames
      for (let f = 0; f < n; f++) { I.look(kind, 600 / n, 100 / n); const r = I.frame(1 / fps); yaw += r.yaw; pitch += r.pitch; }
      res.push([yaw, pitch]);
    }
    ok(res.every(r => near(r[0], res[0][0], 1e-9) && near(r[1], res[0][1], 1e-9)), kind === 'touch' ? 'A4' : 'A2', `${kind}: 600 counts turn ${res[0][0].toFixed(3)} rad at 30, 60 and 120 fps (same)`);
  }
  const I = mk(); I.look('lock', 10, 0); const r = I.frame(1 / 60);
  ok(r.yaw !== 0, 'A2', 'a look event is in the very next frame (0 frames of lag)');
  const J = mk(); J.S.lockFresh = true; J.look('lock', 900, 400);
  ok(J.frame(1 / 60).yaw === 0, 'A2', 'the browser\'s first lock jump (900 counts) is dropped');
  J.look('lock', 5, 0); ok(J.frame(1 / 60).yaw !== 0, 'A2', 'the move after it counts');
  const T = mk(); T.look('touch', 1, 0); ok(T.frame(1 / 60).yaw !== 0, 'A4', 'one count of a finger moves the camera (no slop)');
}

// A3: sensitivity and invert
{
  const I = mk(); I.look('lock', 100, 100); const a = I.frame(0.016);
  cfg['controls.look'] = 2; const J = mk(); J.look('lock', 100, 100); const b = J.frame(0.016);
  ok(near(b.yaw, a.yaw * 2, 1e-9) && near(b.pitch, a.pitch * 2, 1e-9), 'A3', 'look speed 2 doubles the turn');
  cfg['controls.invert'] = true; const K = mk(); K.look('lock', 100, 100); const c = K.frame(0.016);
  ok(near(c.pitch, -b.pitch, 1e-9) && near(c.yaw, b.yaw, 1e-9), 'A3', 'invert Y flips pitch only');
  delete cfg['controls.look']; delete cfg['controls.invert'];
}

// A5: analog stick
{
  ok(radial(0.1, 0).mag === 0 && analogSpeed(radial(0.1, 0).mag) === 0, 'A5', 'inside the 12% deadzone: nothing');
  const e = analogSpeed(radial(0.1201, 0).mag); ok(e < 0.1 * TUNE.WALK, 'A5', `just past the deadzone: ${e.toFixed(3)} m/s (no jump over ${(0.1 * TUNE.WALK).toFixed(2)})`);
  const half = analogSpeed(radial(0.5, 0).mag); ok(half >= 0.4 * TUNE.RUN && half <= 0.75 * TUNE.RUN, 'A5', `half push: ${half.toFixed(2)} m/s = ${(half / TUNE.RUN * 100).toFixed(0)}% of run (40-75)`);
  ok(near(analogSpeed(radial(1, 0).mag), TUNE.RUN, 1e-9), 'A5', 'full push: run');
  let mono = true, last = 0; for (let m = 0; m <= 1; m += 0.01) { const s = analogSpeed(m); if (s < last - 1e-9) mono = false; last = s; }
  ok(mono, 'A5', 'speed rises smoothly with the push (monotone)');
  const I = mk(); I.S.stick.x = 0.3; I.S.stick.y = 0.4; const m = I.move();
  ok(near(Math.hypot(m.x, m.y), 1, 1e-9) && m.speed > 0 && m.speed < TUNE.RUN, 'A5', 'a diagonal push gives a unit direction and a partial speed');
}

// A6: gamepad
{
  const I = mk(), pad = (axes, down = []) => [{ connected: true, mapping: 'standard', axes, buttons: Array.from({ length: 17 }, (_, i) => ({ pressed: down.includes(i) })) }];
  I.poll(pad([0, -1, 0, 0]));
  ok(I.move().y > 0.99 && I.move().speed === TUNE.RUN, 'A6', 'left stick up: forward at run');
  I.poll(pad([0.1, -0.1, 0.1, 0.1])); ok(I.move().speed === 0 && I.frame(1 / 60).yaw === 0, 'A6', 'drift of 0.1 on both sticks is ignored');
  I.poll(pad([0, 0, 1, 0])); const r = I.frame(1 / 60); ok(r.yaw < 0 && near(r.yaw, -TUNE.PAD_YAW / 60, 1e-6), 'A6', `right stick right turns the camera ${(-r.yaw * 60).toFixed(2)} rad/s`);
  const a = I.poll(pad([0, 0, 0, 0], [2])), b = I.poll(pad([0, 0, 0, 0], [2])), c = I.poll(pad([0, 0, 0, 0], []));
  ok(a.join() === 'KeyE' && b.length === 0 && c.length === 0, 'A6', 'X presses use once, not every poll');
  I.poll(pad([0, 0, 0, 0], [0])); ok(I.S.pad.brake, 'A6', 'A / left trigger held is the brake');
  I.poll([]); ok(!I.S.pad.on && I.move().speed === 0, 'A6', 'unplugged mid-push: he stops (hot-plug)');
  const W = mk(); W.poll([{ connected: true, mapping: '', axes: [1, 1, 1, 1], buttons: [] }]); ok(W.move().speed === 0, 'A6', 'a non-standard pad is not read');
}

// A7: clear
{
  const I = mk(); I.S.keys.add('KeyW'); I.S.stick.x = 1; I.S.stick.id = 4; I.look('touch', 50, 50); I.S.pad.lx = 1; I.S.pad.on = true;
  I.clear(); const m = I.move(), f = I.frame(1 / 60);
  ok(m.speed === 0 && f.yaw === 0 && f.pitch === 0 && !I.held(), 'A7', 'clear(): no key, no stick, no look, no pad');
}

// A10: one-hand steering
{
  const I = mk(); I.S.stick.x = 1; let yaw = 0; for (let i = 0; i < 60; i++) yaw += I.frame(1 / 60, { follow: true }).yaw;
  ok(near(yaw, -TUNE.FOLLOW, 0.01), 'A10', `a full right push for 1 s turns the camera ${(-yaw).toFixed(2)} rad (right)`);
  const J = mk(); J.S.stick.y = 1; ok(J.frame(1 / 60, { follow: true }).yaw === 0, 'A10', 'straight ahead never turns it');
  const K = mk(); K.S.stick.x = 1; ok(K.frame(1 / 60, { follow: true, looking: true }).yaw === 0, 'A10', 'a finger looking overrides the steering');
  const L = mk(); L.S.stick.x = 1; ok(L.frame(1 / 60, { follow: false }).yaw === 0, 'A10', 'off unless one-hand play is on');
}

console.log(nf ? `\n${nf} FAILED` : '\ngameplay-input: all passed');
process.exit(nf ? 1 : 0);
