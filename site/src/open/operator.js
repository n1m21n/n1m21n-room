// Plan 36 L3: a camera that breathes. The play camera (camrig.js) is a rig; this is the person holding it: a slow drift
// of a few centimetres (a held breath, never a shake), a lean into turns, the lens opening a little with speed, and a
// small settle when he stops. It returns offsets the frame adds after the rig has placed the lens, so the rig's own
// collision and framing are never changed. Camera shake off (settings look.shake, plan 26 D1) turns every offset to
// exactly 0, as does aiming, a menu, a cutscene or the cockpit. Pure: no three.js, no DOM (tests/look-pass.mjs L3).
export const DRIFT_M = 0.025;       // [S] metres: the drift's reach at rest (a held camera's sway, under an inch)
export const ROLL_MAX = 1.5 * Math.PI / 180;   // [S] plan 36 L3: at most 1.5 degrees of lean into a turn
export const ROLL_K = 0.12;         // [S] radians of lean per radian a second of turn, before the cap
export const FOV_MIN = 2, FOV_MAX = 6;          // [S] plan 36 L3: degrees the lens opens, from a walk to a fast ride
export const FOV_V0 = 1.2, FOV_V1 = 16;         // [S] m/s where it starts (a stroll) and is fully open (a fast ride)
export const SETTLE_M = 0.02;       // [S] metres the lens dips forward when he stops from a run, then comes back
export const EASE = 0.6;            // [S] seconds for lean and lens to follow the body

// the drift: three slow incommensurate sines per axis, phases from the seed, so two players' cameras never move alike
export function makeOperator(seed = 1) {
  let s = seed >>> 0 || 1; const rnd = () => ((s = Math.imul(s ^ (s >>> 15), 2246822507) ^ Math.imul(s ^ (s >>> 13), 3266489909)) >>> 0) / 4294967296;
  const ph = Array.from({ length: 9 }, () => rnd() * Math.PI * 2);
  const FR = [0.11, 0.17, 0.29];   // [S] Hz: breathing (about 7 a minute) and two slower sways
  let t = 0, roll = 0, fov = 0, settle = 0, vPrev = 0, calm = 1;
  const out = { x: 0, y: 0, z: 0, roll: 0, fov: 0 };
  const zero = () => { out.x = out.y = out.z = out.roll = out.fov = 0; return out; };
  return {
    out,
    // dt s; speed m/s of what the lens follows; turn rad/s of its heading; still: true while aiming, in a menu, a cutscene
    step(dt, { on = true, speed = 0, turn = 0, still = false } = {}) {
      if (!on || still) { roll = fov = settle = 0; vPrev = speed; return zero(); }
      t += dt; const k = 1 - Math.exp(-dt / EASE);
      calm += (1 - Math.min(1, speed / 6) * 0.6 - calm) * k;        // a running lens sways less, it is busy following
      const w = (i, a) => Math.sin(t * FR[0] * 2 * Math.PI + ph[i]) * 0.6 + Math.sin(t * FR[1] * 2 * Math.PI + ph[i + 3]) * 0.3 + Math.sin(t * FR[2] * 2 * Math.PI + ph[i + 6]) * 0.1;
      out.x = DRIFT_M * calm * w(0); out.y = DRIFT_M * 0.7 * calm * w(1); out.z = DRIFT_M * 0.5 * calm * w(2);
      roll += (Math.max(-ROLL_MAX, Math.min(ROLL_MAX, -turn * ROLL_K)) - roll) * k; out.roll = roll;
      const v = Math.max(0, Math.min(1, (speed - FOV_V0) / (FOV_V1 - FOV_V0)));
      fov += ((speed > FOV_V0 * 0.5 ? FOV_MIN + (FOV_MAX - FOV_MIN) * v : 0) - fov) * k; out.fov = fov;
      // a stop from a run: the lens carries on a little and comes back (a damped dip)
      if (vPrev > 3 && speed < 0.5) settle = 1e-6;                 // seconds since the stop (0 = none)
      if (settle > 0) { settle += dt; const u = settle / 0.45; out.z += SETTLE_M * u * u * Math.exp(2 - 2 * u); if (u > 8) settle = 0; }   // peaks 0.45 s after, eases in, gone by ~2 s
      vPrev = speed;
      return out;
    },
  };
}
