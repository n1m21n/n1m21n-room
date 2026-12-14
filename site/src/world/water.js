// Plan 36 L5: light in water. Two pieces, both in the one toon shader (look.js toonFrag), with this file as the CPU
// reference the node check runs:
//   waves    the canal and river surface (material 'water', id 25) bends its normal by two sets of scrolling sine waves,
//            long swell under short chop, so the fresnel sky (look.js) and the lamps' streaks at night break up and move.
//            Rain adds a fast fine set on top (the drops' rings, plan 26 D5's wetness)
//   caustics light thrown up off moving water onto what is next to it: a canal wall, the underside of a bridge, the
//            steps down to the water. A few sines make the net of bright lines; its strength falls off with distance from
//            the water's edge and height above it, faces turned toward the water take most, and it needs the sun on the
//            water: 0 at night (the lamps' streaks carry the water then), 0 under a full overcast
// The water near the eye comes in as up to WATER_N segments (main.js from towngen waterAt), so the shader never scans
// the whole river: x0 z0 x1 z1 per segment and its half width, the water's surface height.
export const WATER_N = 8;          // [S] segments sent per frame: a bend of river and a canal crossing it
export const CAUSTIC_REACH = 3.5;  // [S] metres from the water's edge a caustic still lights a wall
export const CAUSTIC_UP = 3;       // [S] metres above the surface it reaches (a bridge soffit, a quay wall's top)
export const CAUSTIC_K = 0.35;     // [S] the brightest a caustic line adds, as a share of the sunlit colour
export const WAVE_K = 0.12;        // [S] how far the waves tip the surface normal (radians, about 7 degrees)

const clamp01 = v => Math.max(0, Math.min(1, v));
const smooth = (a, b, x) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };

// distance in the ground plane from (x, z) to the nearest segment's water edge (negative over the water)
export function edgeDist(x, z, segs) {
  let d = Infinity;
  for (const s of segs) {
    const dx = s.x1 - s.x0, dz = s.z1 - s.z0, l2 = dx * dx + dz * dz || 1, t = clamp01(((x - s.x0) * dx + (z - s.z0) * dz) / l2);
    d = Math.min(d, Math.hypot(x - s.x0 - dx * t, z - s.z0 - dz * t) - s.hw);
  }
  return d;
}

// the net of bright lines at a point and time, 0..1 (the same sum of sines as the GLSL)
export function causticNet(x, z, y, t) {
  const a = Math.sin(x * 1.7 + t * 1.3 + Math.sin(z * 1.1 + t * 0.7) * 1.6), b = Math.sin(z * 1.9 - t * 1.1 + Math.sin(x * 0.9 - t * 0.6) * 1.6), c = Math.sin((x + z) * 1.3 + y * 0.8 + t * 0.9);
  const v = 1 - Math.abs(a + b + c) / 3;
  return v ** 6;
}

// the caustic term: p { x, y, z }, n the face normal, segs, waterY, sun 0..1 (the sun on the water: day x unshadowed),
// night 0..1, t s. Returns how much it adds (a share of the sunlit colour)
export function causticAt(p, n, segs, { waterY = 0, sun = 1, night = 0, t = 0 } = {}) {
  if (!segs.length || sun <= 0) return 0;
  const d = edgeDist(p.x, p.z, segs), up = p.y - waterY;
  if (d < -0.05 || d > CAUSTIC_REACH || up < -0.05 || up > CAUSTIC_UP) return 0;    // over the water itself, or out of reach
  const near = (1 - smooth(0, CAUSTIC_REACH, d)) * (1 - smooth(0, CAUSTIC_UP, up));
  const face = clamp01(0.35 + 0.65 * Math.max(-n.y, Math.hypot(n.x, n.z)));          // walls and soffits, not a lid looking up
  return CAUSTIC_K * near * face * sun * (1 - night) * causticNet(p.x, p.z, p.y, t);
}

// the surface normal of moving water at (x, z), time t, rain 0..1: { x, y, z }, unit
export function waveNormal(x, z, t, rain = 0) {
  const gx = 0.6 * Math.cos(x * 0.35 + z * 0.12 + t * 0.9) + 0.4 * Math.cos(x * 1.3 - z * 0.9 - t * 1.7) + rain * 0.5 * Math.cos(x * 7.0 + z * 5.0 - t * 9.0);
  const gz = 0.6 * Math.cos(z * 0.4 - x * 0.1 + t * 0.7) + 0.4 * Math.cos(z * 1.1 + x * 0.8 + t * 2.1) + rain * 0.5 * Math.cos(z * 6.5 - x * 4.0 + t * 8.0);
  const k = WAVE_K / (1 + rain * 0.5) * (1 + rain), nx = -gx * k, nz = -gz * k, l = Math.hypot(nx, 1, nz);
  return { x: nx / l, y: 1 / l, z: nz / l };
}

// the same in GLSL, for toonFrag. uWS[i] = x0 z0 x1 z1, uWH[i] = half width (x), uWater = (count, surface y, sun on it, rain)
export const waterGLSL = /* glsl */`
  uniform vec4 uWS[${WATER_N}]; uniform float uWH[${WATER_N}]; uniform vec4 uWater; uniform vec4 uWB;
  float waterEdge(vec2 p){ float d = 1e4;
    for (int i = 0; i < ${WATER_N}; i++) { if (float(i) >= uWater.x) break;
      vec4 s = uWS[i]; vec2 a = s.xy, ab = s.zw - s.xy; float t = clamp(dot(p - a, ab) / max(dot(ab, ab), 1e-4), 0.0, 1.0);
      d = min(d, length(p - a - ab * t) - uWH[i]); }
    return d; }
  float causticNet(vec3 w, float t){
    float a = sin(w.x * 1.7 + t * 1.3 + sin(w.z * 1.1 + t * 0.7) * 1.6), b = sin(w.z * 1.9 - t * 1.1 + sin(w.x * 0.9 - t * 0.6) * 1.6), c = sin((w.x + w.z) * 1.3 + w.y * 0.8 + t * 0.9);
    float v = 1.0 - abs(a + b + c) / 3.0; return pow(v, 6.0); }
  float caustic(vec3 w, vec3 n, float night, float t){
    if (uWater.x < 0.5 || uWater.z <= 0.0) return 0.0;
    float up = w.y - uWater.y;   // cheap tests first: height over the water, then the box round its live segments (uWB)
    if (up < -0.05 || up > ${CAUSTIC_UP.toFixed(2)} || w.x < uWB.x || w.z < uWB.y || w.x > uWB.z || w.z > uWB.w) return 0.0;
    float d = waterEdge(w.xz);
    if (d < -0.05 || d > ${CAUSTIC_REACH.toFixed(2)}) return 0.0;
    float near = (1.0 - smoothstep(0.0, ${CAUSTIC_REACH.toFixed(2)}, d)) * (1.0 - smoothstep(0.0, ${CAUSTIC_UP.toFixed(2)}, up));
    float face = clamp(0.35 + 0.65 * max(-n.y, length(n.xz)), 0.0, 1.0);
    return ${CAUSTIC_K.toFixed(3)} * near * face * uWater.z * (1.0 - night) * causticNet(w, t); }
  vec3 waveNormal(vec2 p, float t, float rain){
    float gx = 0.6 * cos(p.x * 0.35 + p.y * 0.12 + t * 0.9) + 0.4 * cos(p.x * 1.3 - p.y * 0.9 - t * 1.7) + rain * 0.5 * cos(p.x * 7.0 + p.y * 5.0 - t * 9.0);
    float gz = 0.6 * cos(p.y * 0.4 - p.x * 0.1 + t * 0.7) + 0.4 * cos(p.y * 1.1 + p.x * 0.8 + t * 2.1) + rain * 0.5 * cos(p.y * 6.5 - p.x * 4.0 + t * 8.0);
    float k = ${WAVE_K.toFixed(3)} / (1.0 + rain * 0.5) * (1.0 + rain);
    return normalize(vec3(-gx * k, 1.0, -gz * k)); }`;
