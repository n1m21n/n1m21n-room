// Plan 36 L0, the frame-time governor: holds the frame budget by drawing the colour (fill) plate at a lower scale when
// frames run long, and back up when there is room. The ink plate stays at full resolution, so the lines stay crisp
// while the fill softens: the riso print working for us (a soft colour plate under a sharp key plate).
// It keeps a rolling window of frame intervals and judges its 90th percentile (one slow frame in ten is what the eye
// sees as stutter; a lone hitch is not). Down a step when that is over budget, up a step after it has sat at or under
// budget for `upFor` ms (judged on a window of `win` frames, or `span` ms of them when frames are slow). At most one step per `gap` ms (the compositor's targets resize once per step). A step up that is
// followed by a step down within `bounce` ms holds that scale for `hold` ms, so it never see-saws.
// Pure: no three.js, no DOM (tests/governor.mjs drives it with made-up frame times).
export function makeGovernor({ budget = 16.7, floor = 0.6, step = 0.1, win = 45, upFor = 2000, gap = 1000, bounce = 5000, hold = 60000, over = 1.15, under = 1.05, span = 1500, few = 8 } = {}) {
  const ring = new Float32Array(win), sorted = new Float32Array(win);
  let n = 0, i = 0, held = 0, scale = 1, lastStep = -Infinity, okSince = null, upAt = -Infinity, holdUntil = -Infinity, on = true;
  const round = v => Math.round(v * 100) / 100;
  function p90() {
    if (!n) return 0;
    for (let k = 0; k < n; k++) sorted[k] = ring[k];
    const s = sorted.subarray(0, n).sort();
    return s[Math.min(n - 1, Math.floor(0.9 * n))];
  }
  function set(v, now) { scale = round(v); lastStep = now; okSince = null; n = 0; i = 0; held = 0; }
  return {
    get scale() { return on ? scale : 1; },
    get atFloor() { return !on || scale <= floor + 1e-6; },
    get budget() { return budget; },
    get on() { return on; },
    set on(v) { on = !!v; if (!on) { scale = 1; n = 0; i = 0; held = 0; okSince = null; } },
    p90,
    // one frame: its interval in ms and the clock now (ms). canUp: false while a coarser step (shadows, ring) is still down.
    // Returns true when the scale changed
    sample(ms, now, canUp = true) {
      if (!on || !(ms > 0) || ms > 500) return false;               // a tab switch or a load pause is not slowness
      held += ms - (n === win ? ring[i] : 0); ring[i] = ms; i = (i + 1) % win; n = Math.min(n + 1, win);
      // judged on a full window, or on `span` ms of frames once there are `few` (a slow phone at 8 fps fills 45 frames in
      // 6 s, and would step once in a ten-second walk)
      if ((n < win && !(n >= few && held >= span)) || now - lastStep < gap) return false;
      const p = p90();
      if (p > budget * over) {
        okSince = null;
        if (scale <= floor + 1e-6) return false;
        if (now - upAt < bounce) holdUntil = now + hold;
        set(Math.max(floor, scale - step), now); return true;
      }
      if (p <= budget * under && canUp && scale < 1 && now >= holdUntil) {
        okSince ??= now;
        if (now - okSince >= upFor) { set(Math.min(1, scale + step), now); upAt = now; return true; }
      } else okSince = null;
      return false;
    },
  };
}
