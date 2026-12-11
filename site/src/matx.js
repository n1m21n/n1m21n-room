// Material maths for the riso look, ported from Infinite's 3D renderer (n1m21n/Infinite, src/nodes/Render3D*.h, read 2026-12-11).
// What is borrowed is the *physics* (the numbers and curves); the picture stays riso: every result below is thresholded or
// quantised by look.js into flat bands, so a lobe becomes a hard-edged shape, not a smooth shaded gradient.
//
//   Fresnel / IOR   Render3DFresnel.h   exact unpolarised dielectric curve at the IOR that gives F0, Schlick for metals
//   Sheen           Render3DSheen.h     directional albedo E(cos view, roughness), Cycles' LTC sheen fitted in Blender (the E table, 7 x 12)
//   Anisotropy      Geometry3DNodes.cpp GGX with separate roughness along the tangent and bitangent (distributionAnisotropic)
//   Thin film       Render3DThinFilm.h  Airy sum of the two interface reflections, three wavelengths per channel
//   Ior -> F0       Geometry3DNodes.cpp ((ior - 1) / (ior + 1))^2
//
// The JS mirrors below are the reference the GPU code is checked against (tests/materials.mjs renders the GLSL into a probe).

const SHEEN_E = [0.1027, 0.0530, 0.0033, 0.0003, 0.0001, 0.0000, 0.0000, 0.0000, 0.0000, 0.0000, 0.0000, 0.0000, 0.5498, 0.3736, 0.1973, 0.0804, 0.0304, 0.0117, 0.0049, 0.0023, 0.0012, 0.0007, 0.0004, 0.0003, 0.6310, 0.5032, 0.3755, 0.2530, 0.1616, 0.0997, 0.0601, 0.0357, 0.0214, 0.0129, 0.0078, 0.0052, 0.6578, 0.5674, 0.4771, 0.3802, 0.2955, 0.2242, 0.1681, 0.1236, 0.0898, 0.0648, 0.0459, 0.0330, 0.6782, 0.6124, 0.5467, 0.4733, 0.4033, 0.3394, 0.2834, 0.2353, 0.1939, 0.1593, 0.1296, 0.1068, 0.7049, 0.6549, 0.6049, 0.5473, 0.4907, 0.4377, 0.3893, 0.3464, 0.3080, 0.2738, 0.2433, 0.2191, 0.7385, 0.6970, 0.6555, 0.6077, 0.5618, 0.5185, 0.4800, 0.4453, 0.4144, 0.3874, 0.3636, 0.3441];

// ---------------------------------------------------------------- JS reference
export const iorToF0 = ior => ((ior - 1) / (ior + 1)) ** 2;

// exact unpolarised dielectric Fresnel for a ray from air onto a medium of index n (c = cos of the angle to the normal)
export function fresnelDielectric(c, n) {
  c = Math.min(1, Math.max(1e-4, c));
  const g2 = n * n - (1 - c * c); if (g2 <= 0) return 1;
  const g = Math.sqrt(g2), a = (g - c) / (g + c), b = (c * (g + c) - 1) / (c * (g - c) + 1);
  return 0.5 * a * a * (1 + b * b);
}
// Infinite's fresnelExact for one channel: f0 -> ior -> exact curve; coloured / metal-like f0 (> 0.25) keeps Schlick; blended between
export function fresnelExact(c, f0) {
  c = Math.min(1, Math.max(1e-4, c));
  const s = Math.sqrt(Math.min(0.99, Math.max(0, f0))), eta = (1 + s) / (1 - s);
  const g = Math.sqrt(Math.max(0, eta * eta - (1 - c * c)));
  const a = (g - c) / (g + c), b = (c * (g + c) - 1) / (c * (g - c) + 1);
  const fd = 0.5 * a * a * (1 + b * b), fs = f0 + (1 - f0) * (1 - c) ** 5;
  const t = Math.min(1, Math.max(0, (f0 - 0.08) / 0.17)), w = t * t * (3 - 2 * t);
  return fd + (fs - fd) * w;
}
export function sheenE(mu, r) {
  const x = Math.min(1, Math.max(0, mu)) * 11, y = Math.min(6, Math.max(0, (r - 0.1) / 0.15));
  const x0 = Math.min(Math.floor(x), 10), y0 = Math.min(Math.floor(y), 5), fx = x - x0, fy = y - y0, i = y0 * 12 + x0;
  const m = (a, b, t) => a + (b - a) * t;
  return m(m(SHEEN_E[i], SHEEN_E[i + 1], fx), m(SHEEN_E[i + 12], SHEEN_E[i + 13], fx), fy);
}
// GGX normal distribution with anisotropy (a = roughness^2; ax stretched by 1 + aniso, ay squeezed by 1 - aniso), h in the tangent frame
export function ggxAniso(hx, hy, hz, rough, aniso) {
  const a = rough * rough, ax = Math.max(a * (1 + aniso), 0.001), ay = Math.max(a * (1 - aniso), 0.001);
  const d = (hx / ax) ** 2 + (hy / ay) ** 2 + hz * hz;
  return 1 / (Math.PI * ax * ay * d * d);
}
// thin film reflectance (one channel at three wavelengths: red, green, blue) over the bare base, c0 = cos view, n1 film ior, d nm, f0 base
export function thinFilmR(c0, n1, d, f0) {
  c0 = Math.min(1, Math.max(1e-3, c0));
  const s2 = 1 - c0 * c0, c1 = Math.sqrt(Math.max(1 - s2 / (n1 * n1), 0));
  const sq = Math.sqrt(Math.min(0.98, Math.max(0, f0))), n2 = (1 + sq) / (1 - sq), c2 = Math.sqrt(Math.max(1 - s2 / (n2 * n2), 0));
  const rs01 = (c0 - n1 * c1) / (c0 + n1 * c1), rp01 = (n1 * c0 - c1) / (n1 * c0 + c1);
  const rs12 = (n1 * c1 - n2 * c2) / (n1 * c1 + n2 * c2), rp12 = (n2 * c1 - n1 * c2) / (n2 * c1 + n1 * c2);
  const opd = 4 * Math.PI * n1 * d * c1, out = [0, 0, 0], lam = [610, 550, 465];
  for (let ch = 0; ch < 3; ch++) {
    let R = 0;
    for (let k = 0; k < 3; k++) {
      const cp = Math.cos(opd / (lam[ch] * (0.93 + 0.07 * k)));
      R += (rs01 * rs01 + rs12 * rs12 + 2 * rs01 * rs12 * cp) / (1 + rs01 * rs01 * rs12 * rs12 + 2 * rs01 * rs12 * cp);
      R += (rp01 * rp01 + rp12 * rp12 + 2 * rp01 * rp12 * cp) / (1 + rp01 * rp01 * rp12 * rp12 + 2 * rp01 * rp12 * cp);
    }
    out[ch] = R / 6;
  }
  return out;
}

// ---------------------------------------------------------------- GLSL (same functions, same names)
export const MATX_GLSL = /* glsl */`
  const float kSheenE[84] = float[84](${SHEEN_E.map(v => v.toFixed(4)).join(', ')});
  float iorF0(float ior){ float k = (ior - 1.0) / (ior + 1.0); return k * k; }
  float fresnelExact(float c, float f0){
    c = clamp(c, 1e-4, 1.0);
    float s = sqrt(clamp(f0, 0.0, 0.99)), eta = (1.0 + s) / (1.0 - s);
    float g = sqrt(max(eta * eta - (1.0 - c * c), 0.0));
    float a = (g - c) / (g + c), b = (c * (g + c) - 1.0) / (c * (g - c) + 1.0);
    float fd = 0.5 * a * a * (1.0 + b * b), fs = f0 + (1.0 - f0) * pow(1.0 - c, 5.0);
    return mix(fd, fs, smoothstep(0.08, 0.25, f0));
  }
  float sheenE(float mu, float r){
    float x = clamp(mu, 0.0, 1.0) * 11.0, y = clamp((r - 0.1) / 0.15, 0.0, 6.0);
    int x0 = min(int(x), 10), y0 = min(int(y), 5);
    float fx = x - float(x0), fy = y - float(y0);
    int i = y0 * 12 + x0;
    return mix(mix(kSheenE[i], kSheenE[i + 1], fx), mix(kSheenE[i + 12], kSheenE[i + 13], fx), fy);
  }
  float ggxAniso(vec3 h, float rough, float aniso){
    float a = rough * rough, ax = max(a * (1.0 + aniso), 0.001), ay = max(a * (1.0 - aniso), 0.001);
    float x = h.x / ax, y = h.y / ay, d = x * x + y * y + h.z * h.z;
    return 1.0 / (3.14159265 * ax * ay * d * d);
  }
  vec3 thinFilmR(float c0, float n1, float d, float f0){
    c0 = clamp(c0, 1e-3, 1.0);
    float s2 = 1.0 - c0 * c0, c1 = sqrt(max(1.0 - s2 / (n1 * n1), 0.0));
    float sq = sqrt(clamp(f0, 0.0, 0.98)), n2 = (1.0 + sq) / (1.0 - sq), c2 = sqrt(max(1.0 - s2 / (n2 * n2), 0.0));
    float rs01 = (c0 - n1 * c1) / (c0 + n1 * c1), rp01 = (n1 * c0 - c1) / (n1 * c0 + c1);
    float rs12 = (n1 * c1 - n2 * c2) / (n1 * c1 + n2 * c2), rp12 = (n2 * c1 - n1 * c2) / (n2 * c1 + n1 * c2);
    float opd = 4.0 * 3.14159265 * n1 * d * c1;
    vec3 R = vec3(0.0);
    for (int k = 0; k < 3; k++) {
      vec3 cp = cos(vec3(opd) / (vec3(610.0, 550.0, 465.0) * (0.93 + 0.07 * float(k))));
      R += (rs01 * rs01 + rs12 * rs12 + 2.0 * rs01 * rs12 * cp) / (1.0 + rs01 * rs01 * rs12 * rs12 + 2.0 * rs01 * rs12 * cp);
      R += (rp01 * rp01 + rp12 * rp12 + 2.0 * rp01 * rp12 * cp) / (1.0 + rp01 * rp01 * rp12 * rp12 + 2.0 * rp01 * rp12 * cp);
    }
    return R / 6.0;
  }
`;
