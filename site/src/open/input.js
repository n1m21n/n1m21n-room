// Input for the open world, as pure functions and one small state object, so every number in GAMEPLAY_BENCHMARK.md
// section A can be checked without a browser (tests/gameplay-input.mjs). main.js owns the DOM events and the camera; this
// file owns what they mean:
//   speed curve   stick / pad magnitude -> walk speed, jog, run (analog); keys are walk, or run with shift
//   look          an accumulator: events add counts, the next frame applies them (0 frames of lag, any frame rate);
//                 sensitivity and invert-Y come from settings (controls.look, controls.invert)
//   pad           the standard gamepad mapping: sticks, buttons -> the same key codes the keyboard sends
//   follow        one-hand play: a held sideways push steers the camera, like a car
//   clear()       everything held is let go (blur, hidden page, rotation, a lost finger)
export const TUNE = {
  DEAD: 0.12,                     // stick radius under which nothing happens; the rest is rescaled so there is no step at the edge
  WALK: 1.6, RUN: 4.6,            // m/s, as walkStep always had them
  KNEE: 0.35, TOP: 0.9,           // stick (after the deadzone): walk speed at KNEE, run speed from TOP; linear between
  ACCEL: 9, BRAKE: 16,            // 1/s, the rate his speed follows the wish: 50% in 77 ms; a stop slides under 0.07 s x speed
  LOCK_YAW: 0.0035, LOCK_PITCH: 0.0028,     // radians per mouse count under pointer lock
  DRAG_YAW: 0.006, DRAG_PITCH: 0.004,       // a mouse drag with no lock (as it was)
  TOUCH_YAW: 0.007, TOUCH_PITCH: 0.005,     // a finger on the look area
  PAD_YAW: 2.6, PAD_PITCH: 1.8, PAD_DEAD: 0.15,   // right stick: radians per second at full push; drift under PAD_DEAD is ignored
  LOCK_JUMP: 200,                 // a first lock movement bigger than this many counts is the browser's jump, dropped
  PITCH: [-0.1, 1.35],
  FOLLOW: 1.9,                    // rad/s the camera turns at a full sideways push in one-hand play
};

// stick (x right, y forward, each -1..1) -> { x, y, mag }: radial deadzone, the rest rescaled to 0..1
export function radial(x, y, dead = TUNE.DEAD) {
  const m = Math.hypot(x, y); if (m <= dead) return { x: 0, y: 0, mag: 0 };
  const k = (Math.min(m, 1) - dead) / (1 - dead);
  return { x: x / m * k, y: y / m * k, mag: k };
}
// the speed an analog push asks for: 0 at the edge of the deadzone, walk at KNEE, run from TOP, straight lines between
export function analogSpeed(mag) {
  const { WALK, RUN, KNEE, TOP } = TUNE;
  if (mag <= 0) return 0;
  if (mag < KNEE) return WALK * mag / KNEE;
  if (mag < TOP) return WALK + (RUN - WALK) * (mag - KNEE) / (TOP - KNEE);
  return RUN;
}
// his speed follows the wish: quickly up, quicker down (a held key is felt in the first frame, a release does not skate)
export const followSpeed = (speed, wish, dt) => speed + (wish - speed) * Math.min(1, dt * (wish > speed || wish > 0 ? TUNE.ACCEL : TUNE.BRAKE));

const KEYS = { f: ['KeyW', 'ArrowUp'], b: ['KeyS', 'ArrowDown'], l: ['KeyA', 'ArrowLeft'], r: ['KeyD', 'ArrowRight'] };
const has = (keys, list) => list.some(k => keys.has(k));

export function makeInput({ get = () => undefined } = {}) {      // get('controls.look') etc.: the settings
  const S = {
    keys: new Set(),
    stick: { x: 0, y: 0, run: false, mag: 0, id: null },         // touch.js writes this (raw 0..1 of the radius)
    pad: { lx: 0, ly: 0, rx: 0, ry: 0, run: false, brake: false, on: false },
    pend: { yaw: 0, pitch: 0 },
    locked: false, lockFresh: false,
    last: 'keys',                                                 // the input used last: 'keys' | 'touch' | 'pad' (hints follow it)
  };
  const sens = () => { const v = +get('controls.look'); return Number.isFinite(v) && v > 0 ? v : 1; };
  const inv = () => (get('controls.invert') ? -1 : 1);

  // what he wants to do this frame: direction (x right, y forward, unit or 0) and the speed asked for
  function move(shift = false) {
    const k = S.keys;
    let kx = (has(k, KEYS.r) ? 1 : 0) - (has(k, KEYS.l) ? 1 : 0), ky = (has(k, KEYS.f) ? 1 : 0) - (has(k, KEYS.b) ? 1 : 0);
    const sh = shift || k.has('ShiftLeft') || k.has('ShiftRight');
    const t = radial(S.stick.x, S.stick.y, TUNE.DEAD), p = radial(S.pad.lx, S.pad.ly, TUNE.PAD_DEAD);
    let x = kx, y = ky, speed = (kx || ky) ? (sh ? TUNE.RUN : TUNE.WALK) : 0;
    // the stick and the pad add to the keys; the strongest wish decides the speed
    for (const a of [t, p]) if (a.mag > 0) { x += a.x; y += a.y; speed = Math.max(speed, analogSpeed(a.mag)); }
    if (S.pad.run && (p.mag > 0)) speed = TUNE.RUN;
    const L = Math.hypot(x, y);
    return L > 0.01 ? { x: x / L, y: y / L, speed, mag: Math.min(1, L) } : { x: 0, y: 0, speed: 0, mag: 0 };
  }

  // look: counts in, radians out at the next frame. kind: 'lock' (pointer lock), 'drag' (mouse drag), 'touch'
  function look(kind, dx, dy) {
    if (kind === 'lock' && S.lockFresh) { S.lockFresh = false; if (Math.hypot(dx, dy) > TUNE.LOCK_JUMP) return; }
    const [ky, kp] = kind === 'lock' ? [TUNE.LOCK_YAW, TUNE.LOCK_PITCH] : kind === 'drag' ? [TUNE.DRAG_YAW, TUNE.DRAG_PITCH] : [TUNE.TOUCH_YAW, TUNE.TOUCH_PITCH];
    S.pend.yaw -= dx * ky * sens(); S.pend.pitch += dy * kp * sens() * inv();
  }
  // the radians to turn the camera this frame: what events added, the right stick over dt, and one-hand steering
  function frame(dt, { follow = false, looking = false } = {}) {
    let yaw = S.pend.yaw, pitch = S.pend.pitch; S.pend.yaw = S.pend.pitch = 0;
    const r = radial(S.pad.rx, S.pad.ry, TUNE.PAD_DEAD);
    if (r.mag > 0) { yaw -= r.x * TUNE.PAD_YAW * sens() * dt; pitch += -r.y * TUNE.PAD_PITCH * sens() * inv() * dt; }
    if (follow && !looking) { const t = radial(S.stick.x, S.stick.y); if (t.mag > 0) yaw -= t.x * TUNE.FOLLOW * dt; }
    return { yaw, pitch };
  }

  // the standard gamepad (Gamepad API 'standard' mapping): returns key codes pressed this poll and sets pad state
  const BTN = { 0: 'Space', 2: 'KeyE', 3: 'Tab', 1: 'KeyC', 4: 'KeyQ', 5: 'KeyH', 9: 'Pause', 12: 'Digit1', 13: 'Digit2', 14: 'Digit3', 15: 'Digit4' };
  let prev = [];
  function poll(pads) {
    const g = [...(pads || [])].find(p => p && p.connected && p.mapping === 'standard') || null;
    const pressed = [];
    if (!g) { if (S.pad.on) clearPad(); return pressed; }
    S.pad.on = true;
    S.pad.lx = g.axes[0] || 0; S.pad.ly = -(g.axes[1] || 0); S.pad.rx = g.axes[2] || 0; S.pad.ry = -(g.axes[3] || 0);
    const b = i => !!g.buttons[i]?.pressed;
    S.pad.run = b(10); S.pad.brake = b(6) || b(0);
    g.buttons.forEach((x, i) => { const d = !!x.pressed; if (d && !prev[i] && BTN[i]) pressed.push(BTN[i]); prev[i] = d; });
    if (Math.hypot(S.pad.lx, S.pad.ly) > TUNE.PAD_DEAD || Math.hypot(S.pad.rx, S.pad.ry) > TUNE.PAD_DEAD || pressed.length) S.last = 'pad';
    return pressed;
  }
  const clearPad = () => { Object.assign(S.pad, { lx: 0, ly: 0, rx: 0, ry: 0, run: false, brake: false, on: false }); prev = []; };

  // everything let go
  function clear() { S.keys.clear(); S.stick.x = S.stick.y = 0; S.stick.run = false; S.stick.id = null; S.pend.yaw = S.pend.pitch = 0; clearPad(); }

  return { S, move, look, frame, poll, clear, sens, held: () => S.keys.size > 0 || S.stick.id != null || S.pad.on };
}
