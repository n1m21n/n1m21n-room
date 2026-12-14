// Plan 36 L2: the lens. A thin lens on a 24 mm tall sensor (the full-frame height, so focal lengths read like a stills
// camera's): the focal length comes from the camera's vertical field of view, the aperture from an f-number, and the blur
// circle of a point at z metres with focus at zf is
//   c = f^2 / (N (zf - f)) * |z - zf| / z        (millimetres on the sensor), times the image height / 24 mm in pixels.
// Play keeps it subtle: only the far background blurs (a ramp from NEAR_SHARP to NEAR_SHARP + RAMP metres past the
// focus, and never nearer than FAR_FROM), so the ground at his feet and the street he walks stay as drawn. The camera
// director, photo mode and stream shots open the aperture ('strong'). The compositor (look.js compFrag) runs the same
// maths per pixel; this file is the CPU half and the node check's reference.
export const SENSOR_MM = 24;      // [P: the 35 mm full-frame sensor height]
export const PLAY_F = 2;          // [S] f-number in play: a fast prime on a street camera
export const STRONG_F = 1.2;      // [S] f-number for the director's detail and face shots
export const FAR_FROM = 25;       // [S] play: metres from the lens under which nothing blurs (plan 36 L2)
export const RAMP = 15;           // [S] metres over which the far blur fades in past FAR_FROM
export const MAX_PX = 6;          // [S] the widest blur circle drawn, in pixels at 900 px tall (the 2-ring gather's reach)
export const FOCUS_TAU = 0.3;     // [S] seconds: the focus puller eases onto a new distance about this fast (plan 36 L2)

// focal length in mm from the vertical field of view (degrees)
export const focalMM = fovDeg => (SENSOR_MM / 2) / Math.tan(fovDeg * Math.PI / 360);

// the blur circle's diameter in pixels for a point z metres away, focus zf metres, image h pixels tall
// mode 'play': gated to the far background; 'strong': the plain lens
export function cocPx(z, zf, { fov = 50, N = PLAY_F, h = 900, mode = 'play' } = {}) {
  const f = focalMM(fov) / 1000;                                  // metres
  if (!(z > 0) || !(zf > f)) return 0;
  const c = (f * f) / (N * (zf - f)) * Math.abs(z - zf) / z;     // metres on the sensor
  let px = c / (SENSOR_MM / 1000) * h;
  if (mode === 'play') {
    const start = Math.max(FAR_FROM, zf), t = Math.min(1, Math.max(0, (z - start) / RAMP));
    px *= t * t * (3 - 2 * t);                                     // smoothstep: nothing nearer than the focus or FAR_FROM
    if (z <= zf) px = 0;
  }
  return Math.min(px, MAX_PX * h / 900);
}

// ease the focus distance toward want over dt seconds (a focus puller: fast, no overshoot)
export const pullFocus = (zf, want, dt, tau = FOCUS_TAU) => zf + (want - zf) * (1 - Math.exp(-Math.max(0, dt) / tau));
