// "riso room" look: flat 2-band toon fills (fill plate) + boiling ink hulls (ink plate),
// composited like lib/riso.py Plates.compose: fill plate misregistered, uneven coverage, paper, grain.
import * as THREE from 'three';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { MATX_GLSL } from './matx.js';

export const INK_LAYER = 1;
export const GLASS_LAYER = 3;                            // glass: drawn after the opaque fills, so it can bend what is behind it (refraction); the ink behind shows through
export const CUT_LAYER = 2;                              // alpha cut-outs (2D sprites): colour in the fill pass, black mask in the ink pass
export const shared = {
  uTime: { value: 0 },
  uBoil: { value: 0 },                                   // re-seeded on twos (12 fps)
  uKeyDir: { value: new THREE.Vector3(-0.55, 0.75, 0.45).normalize() },
  uLampPos: { value: new THREE.Vector3(3.5, 1.8, -1.0) },  // lamp shade
  uLamp: { value: 0 },                                   // shader pool off until the lamp station; floor decal carries it
  uShadeCol: { value: new THREE.Color('#140B52') },
  uWarm: { value: new THREE.Color('#FFD27A') },
  uNight: { value: 0 },                                  // the city lane after dark (city.js): fills sink toward indigo; unlit glows stay
  uBlink: { value: 0 }, uLid: { value: null },            // defaults: a face (man.js, crowd.js) brings its own pair
  // atmosphere.js (LOOK_BENCHMARK.md): the defaults below reproduce the pre-atmosphere picture exactly
  uKeyCol: { value: new THREE.Color(1, 1, 1) },          // colour + amount of the key light (sun / moon) on the lit band
  uAmbCol: { value: new THREE.Color(0.92, 0.9, 1.08) },  // tint of the shade band (the sky's fill)
  uShadeK: { value: 1 },                                 // how far the shade band departs from the lit band (overcast flattens it)
  uSun: { value: new THREE.Vector3(0, 1, 0) }, uMoon: { value: new THREE.Vector3(0, 1, 0) },
  uShadowMap: { value: null }, uShadowMat: { value: new THREE.Matrix4() }, uShadowOn: { value: 0 }, uShadowTexel: { value: 0.0005 },
  // matx.js / reflect.js (MATERIALS_BENCHMARK.md): all zero = today's picture. post.js fills them each frame
  uMatFx: { value: 0 }, uReflOn: { value: 0 }, uReflTex: { value: null }, uReflMat: { value: new THREE.Matrix4() }, uReflTexel: { value: new THREE.Vector2(1 / 512, 1 / 512) },
  uSkyH: { value: new THREE.Color(0.7, 0.8, 1) }, uSkyZ: { value: new THREE.Color(0.3, 0.45, 0.9) }, uWetness: { value: 0 }, uRainK: { value: 0 },
  uGlassFx: { value: 0 }, uRefrTex: { value: null }, uRefrOn: { value: 0 }, uRefrRes: { value: new THREE.Vector2(1, 1) },
  uShadowBias: { value: 0.0008 }, uShadowNB: { value: 0.02 }, uShadowSoft: { value: 0.5 }, uShadowAmt: { value: 1 }, uShadowDbg: { value: 0 }, uShadowTaps: { value: 12 },
};

// skinning chunks are no-ops on plain meshes (USE_SKINNING is defined only for SkinnedMesh)
export const toonVert = /* glsl */`
  #include <common>
  #include <skinning_pars_vertex>
  uniform float uMatAxis; varying vec3 vT;
  varying vec3 vN; varying vec3 vW; varying vec2 vUv; varying vec3 vRest; varying vec3 vON; varying float vCy;
  void main(){
    vT = mat3(modelMatrix) * (uMatAxis < 0.5 ? vec3(1.0, 0.0, 0.0) : uMatAxis < 1.5 ? vec3(0.0, 1.0, 0.0) : vec3(0.0, 0.0, 1.0));   // grain / brush direction in the world (anisotropy)
    vUv = uv; vRest = position; vON = normal;          // rest-pose position: cloth patterns stick to the body
    #include <beginnormal_vertex>
    #include <skinbase_vertex>
    #include <skinnormal_vertex>
    #include <begin_vertex>
    #include <skinning_vertex>
    vec4 w = modelMatrix * vec4(transformed,1.0);
    vW = w.xyz; vCy = w.y; vN = normalize(mat3(modelMatrix) * objectNormal);
    gl_Position = projectionMatrix * viewMatrix * w;
  }`;

// ---------- material marks: how each thing is made, drawn as flat riso marks in its own colour (object space, so they
// stay put on the object; anti-aliased with fwidth and faded out where they would get denser than the pixels)
export const MATS = { wood: 1, fabric: 2, plaster: 3, metal: 4, clay: 5, cork: 6, leaf: 7, vinyl: 8, lino: 9, paint: 10, plastic: 11, blade: 12, glaze: 13 };
const matGLSL = /* glsl */`
  float th(vec3 p){ p = fract(p * 0.1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
  float n3(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(mix(th(i), th(i + vec3(1,0,0)), f.x), mix(th(i + vec3(0,1,0)), th(i + vec3(1,1,0)), f.x), f.y),
               mix(mix(th(i + vec3(0,0,1)), th(i + vec3(1,0,1)), f.x), mix(th(i + vec3(0,1,1)), th(i + vec3(1,1,1)), f.x), f.y), f.z); }
  // 1 on a line of half-width w (in periods), crisp edge, fades to 0 when the period gets near pixel size
  float ln(float x, float w){ float a = fwidth(x); float d = abs(fract(x + 0.5) - 0.5);
    return (1.0 - smoothstep(w - a * 0.6, w + a * 0.6, d)) * (1.0 - smoothstep(0.18, 0.4, a)); }
  float dots(vec3 p, float k){ vec3 q = floor(p); return step(k, th(q)) * (1.0 - smoothstep(0.3, 0.7, length(fwidth(p)))); }
  vec2 plane(vec3 p, vec3 n){ vec3 a = abs(n); return a.x > a.y && a.x > a.z ? p.yz : a.y > a.z ? p.xz : p.xy; }
  vec3 material(vec3 b, vec3 p, vec3 n){
    int m = int(uMat + 0.5); float k = uMatAmt;
    float along = uMatAxis < 0.5 ? p.x : uMatAxis < 1.5 ? p.y : p.z;
    vec2 o = uMatAxis < 0.5 ? p.yz : uMatAxis < 1.5 ? p.xz : p.xy;
    vec3 dark = b * 0.74, lite = min(b * 1.18 + 0.03, vec3(1.0));
    if (m == 1) {                                   // wood: growth rings around an off-centre log axis -> streaks on long faces, arcs on end grain
      float r = length(o + vec2(0.31, -0.47)) * 26.0 + n3(vec3(o * 9.0, along * 1.4)) * 1.6 + n3(vec3(o * 40.0, along * 0.6)) * 0.25;
      b = mix(b, dark, ln(r, 0.13) * 0.85 * k);
      b = mix(b, dark, dots(vec3(o * 260.0, along * 18.0), 0.93) * 0.6 * k);          // pores
    } else if (m == 2) {                            // fabric: plain weave, over-under threads + slubs
      vec2 q = plane(p, n) * 70.0;
      float ch = mod(floor(q.x) + floor(q.y), 2.0);
      float t = mix(fract(q.y), fract(q.x), ch);
      float fade = 1.0 - smoothstep(0.15, 0.35, length(fwidth(q)));
      b = mix(b, dark, (1.0 - sin(t * 3.1416)) * 0.55 * fade * k);
      b = mix(b, lite, step(0.72, n3(vec3(q.x * 0.08, q.y * 1.0, 0.0))) * 0.35 * fade * k);
    } else if (m == 3) {                            // plaster: trowel mottle + pinholes
      float mo = n3(p * 2.2) * 0.6 + n3(p * 9.0) * 0.4;
      b = mix(b, mo > 0.5 ? lite : dark, smoothstep(0.56, 0.62, abs(mo - 0.5) + 0.5) * 0.35 * k);
      b = mix(b, dark, dots(p * 90.0, 0.975) * 0.7 * k);
    } else if (m == 4) {                            // metal: brushed streaks along the part
      float s = n3(vec3(o * 420.0, along * 3.0));
      b = mix(b, s > 0.5 ? lite : dark, smoothstep(0.62, 0.7, abs(s - 0.5) + 0.5) * 0.5 * k);
    } else if (m == 5 || m == 13) {                 // clay: wheel-thrown rings + grog flecks (glaze: fewer, softer)
      float g = m == 13 ? 0.4 : 1.0;
      b = mix(b, dark, ln(p.y * 38.0 + n3(p * 4.0) * 0.8, 0.07) * 0.5 * g * k);
      b = mix(b, dark, dots(p * 110.0, 0.95) * 0.65 * g * k);
      b = mix(b, lite, dots(p * 70.0 + 9.0, 0.97) * 0.6 * k);
    } else if (m == 6) {                            // cork: packed granules
      float g = n3(p * 140.0);
      b = mix(b, g > 0.5 ? lite : dark, step(0.62, abs(g - 0.5) + 0.5) * 0.6 * k);
    } else if (m == 7) {                            // leaf (long axis x): midrib + paired side veins, drawn lighter
      float mid = 1.0 - smoothstep(0.005, 0.011, abs(p.z));
      float side = ln(p.x * 9.0 - abs(p.z) * 7.0, 0.06) * step(0.01, abs(p.z));
      b = mix(b, lite * 1.08, max(mid, side * 0.8) * k);
    } else if (m == 8) {                            // vinyl: concentric grooves, sheen ring
      float r = length(p.xz);
      b = mix(b, vec3(0.22, 0.2, 0.32), ln(r * 160.0, 0.18) * 0.6 * step(0.065, r) * k);
    } else if (m == 9) {                            // lino tile: scuffs + flecks
      b = mix(b, dark, smoothstep(0.66, 0.72, n3(p * vec3(1.5, 9.0, 1.5))) * 0.25 * k);
      b = mix(b, lite, dots(p * 70.0, 0.96) * 0.45 * k);
    } else if (m == 10) {                           // painted wood: brush strokes along the part, grain ghosting through
      float s = n3(vec3(o * 120.0, along * 2.0));
      b = mix(b, s > 0.5 ? lite : dark, smoothstep(0.64, 0.7, abs(s - 0.5) + 0.5) * 0.3 * k);
    } else if (m == 11) {                           // moulded plastic: fine sand-blast stipple
      b = mix(b, dark, dots(p * 160.0, 0.9) * 0.3 * k);
    } else if (m == 12) {                           // snake-plant blade: wavy cross bands
      b = mix(b, lite * 1.05, ln(p.y * 7.0 + sin(atan(p.x, p.z) * 3.0) * 0.2 + n3(p * 6.0) * 0.5, 0.16) * 0.7 * k);
    }
    return b;
  }`;

// cut-away fade (player.js cutWall): a screen-door dither, 0 = solid, 1 = gone. Fill and ink hull share the pattern, so a
// wall thins out as one piece and never changes height. Every material that runs these shaders must carry uCut (a shared
// program keeps the last value it was given)
const cutGLSL = /* glsl */`
  uniform float uCut; uniform float uStub; varying float vCy;   // uStub: a cut wall keeps its lowest part (below this height) as a stub; 0 = the whole thing goes (a missing uniform reads 0)
  float bayer2(vec2 a){ a = floor(a); return fract(dot(a, vec2(0.5, a.y * 0.75))); }
  bool cut(){ if (uCut <= 0.0 || vCy <= uStub) return false; vec2 p = gl_FragCoord.xy;   // 8x8 ordered dither, thresholds 0 .. 63/64
    return bayer2(p * 0.25) * 0.0625 + bayer2(p * 0.5) * 0.25 + bayer2(p) < uCut; }`;
// objects mid-fade: the ink plate's depth-only pass skips them once they are mostly gone, so his ink shows through
export const fading = new Set();

// ---------- surface lobes (matx.js): Infinite's material physics, drawn as flat riso shapes (hard bands, anti-aliased with fwidth).
// Every result is a threshold of a smooth physical quantity, so a highlight is a printed shape, not a gradient.
// anti-aliased hard steps: band (a threshold), qb (n flat levels), hsh (hash)
export const bandGLSL = /* glsl */`
  float band(float x, float t){ float w = max(fwidth(x) * 0.8, 1e-4); return smoothstep(t - w, t + w, x); }
  float qb(float x, float n){ float y = clamp(x, 0.0, 1.0) * n, f = fract(y), w = max(fwidth(y) * 0.8, 1e-3); return (floor(y) + smoothstep(0.5 - w, 0.5 + w, f)) / n; }
  float hsh(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
`;
const skyGLSL = /* glsl */`
  uniform vec3 uSkyH; uniform vec3 uSkyZ;
  vec3 skyAt(vec3 d){ return mix(uSkyH, uSkyZ, smoothstep(0.0, 0.65, d.y)); }
`;
const lobeGLSL = /* glsl */`
  uniform float uLobe; uniform float uIor; uniform float uSpecK; uniform float uRough; uniform float uMetal;
  uniform float uCoat; uniform float uCoatR; uniform float uSheen; uniform vec3 uSheenCol; uniform float uAniso; uniform float uIrid;
  uniform float uRefl; uniform float uFres; uniform float uWetK; uniform float uRipple; uniform float uWater; uniform float uGlass; uniform float uGlint;
  ${MATX_GLSL}
  // water surface slope: a slow crossing swell plus rain rings (grid cells, each ring grows and fades), as d(height)/d(xz)
  vec2 ripples(vec2 p, float t){
    vec2 g = vec2(cos(p.x * 3.1 + p.y * 1.7 + t * 1.3) + cos(p.x * 5.3 - p.y * 4.1 - t * 1.9) * 0.5, cos(p.y * 2.7 - p.x * 1.3 - t * 1.1) + cos(p.y * 4.7 + p.x * 5.9 + t * 1.6) * 0.5) * 0.35;
    if (uRainK > 0.02) {
      vec2 q = p * 2.2, id = floor(q), f = fract(q) - 0.5;
      float h = hsh(id), ph = fract(t * (0.55 + 0.5 * h) + h * 7.0);
      vec2 c = (vec2(hsh(id + 3.1), hsh(id + 7.7)) - 0.5) * 0.55, d = f - c; float r = length(d);
      float ring = sin((r - ph * 0.45) * 46.0) * exp(-abs(r - ph * 0.45) * 22.0) * (1.0 - ph) * step(h, 0.35 + 0.6 * uRainK);
      g += normalize(d + 1e-4) * ring * 1.8 * uRainK;
    }
    return g;
  }
  vec3 lobes(vec3 c, vec3 n, vec3 base, float lit, float nl){
    vec3 V = normalize(cameraPosition - vW);
    float nv = clamp(dot(n, V), 0.0, 1.0);
    float f0 = iorF0(uIor);
    vec3 hiCol = mix(uKeyCol, vec3(1.0), 0.5) * (1.0 - 0.6 * uNight);
    vec3 H = normalize(uKeyDir + V);
    float nh = max(dot(n, H), 0.0), vh = max(dot(V, H), 0.0);
    float Fh = fresnelExact(vh, f0);
    // 1. specular: GGX, normalised to its peak, thresholded to a shape; the IOR sets how strong it is head-on (Fresnel)
    if (uSpecK > 0.0) {
      float a2 = pow(clamp(uRough, 0.38, 1.0), 4.0), d = nh * nh * (a2 - 1.0) + 1.0;   // a printed shape needs area to survive the plates: roughness is floored for the shape
      float hi = band(a2 * a2 / (d * d), 0.1) * lit;
      vec3 hc = mix(hiCol, base * 1.25 + 0.1, uMetal);                 // a metal's highlight keeps its own colour
      c = mix(c, hc, hi * clamp(0.3 + Fh * 5.0, 0.0, 1.0) * uSpecK);
    }
    // 2. clear coat: a second, tighter lobe on top (ior 1.5), white and sharp; the coat also dims the base a little under it
    if (uCoat > 0.0) {
      float a2 = pow(clamp(uCoatR, 0.3, 1.0), 4.0), d = nh * nh * (a2 - 1.0) + 1.0;
      float hi = band(a2 * a2 / (d * d), 0.18) * lit;
      float fc = fresnelExact(vh, 0.04);
      c = mix(c, hiCol, hi * clamp(0.55 + fc * 6.0, 0.0, 1.0) * uCoat);
      c *= 1.0 - 0.08 * uCoat * (1.0 - band(nv, 0.45));
    }
    // 3. anisotropy: the same GGX stretched along the grain (tangent frame from the part's axis); a brushed-metal streak
    if (uAniso != 0.0) {
      vec3 t = vT - n * dot(n, vT); float tl = dot(t, t);
      t = tl > 1e-8 ? t * inversesqrt(tl) : vec3(1.0, 0.0, 0.0);
      vec3 b = cross(n, t);
      float r = clamp(uRough, 0.38, 1.0), a = r * r, ax = max(a * (1.0 + uAniso), 0.001), ay = max(a * (1.0 - uAniso), 0.001);
      float Dn = ggxAniso(vec3(dot(H, t), dot(H, b), nh), r, uAniso) * 3.14159265 * ax * ay;
      c = mix(c, mix(hiCol, base * 1.3 + 0.1, 0.5), band(Dn, 0.22) * lit * 0.9);
    }
    // 4. sheen: the fabric rim (Cycles' LTC albedo from Infinite), banded; it catches light on the lit side and the shade side a little
    if (uSheen > 0.0) {
      float e = sheenE(nv, clamp(uRough, 0.1, 1.0));
      float rim = band(e * (0.45 + 0.55 * smoothstep(-0.35, 0.45, nl)), 0.3);
      c = mix(c, mix(base, vec3(1.0), 0.5) * uSheenCol * mix(vec3(0.7), uKeyCol, lit), rim * uSheen);
    }
    // 5. thin film (Infinite's Airy sum), posterised into three plate tints: records, soap, oil
    if (uIrid > 0.0) {
      float thick = uIrid * (0.75 + 0.5 * n3(vW * 3.0));
      vec3 gain = thinFilmR(nv, 1.45, thick, 0.04) / max(thinFilmR(nv, 1.45, 0.0, 0.04), vec3(1e-3));
      vec3 hue = gain - vec3(dot(gain, vec3(0.3333)));                                           // the film's colour: gain minus its grey
      vec3 tq = floor(clamp(0.5 + hue * 1.8, 0.0, 1.0) * 3.0 + 0.5) / 3.0;                        // three flat levels per channel: a riso film
      c = mix(c, c * 0.6 + max((tq - 0.6667) + vec3(0.24), vec3(0.0)) * mix(vec3(0.8), uKeyCol, lit), 0.85 * (1.0 - nv * 0.45));        // it is a reflection, so it adds to a dark base (a record), not only tints it
    }
    return c;
  }
  // a mirror in the plane y = 0 (wet road, puddles, water, polished floor): the posterised, inked, rippled reflection of the world
  vec3 reflectLayer(vec3 c, vec3 n, float lit){
    vec3 V = normalize(cameraPosition - vW);
    if (uWetK > 0.5 && uWetness < 0.02) return c;                   // dry: no mirror, and none of its cost
    vec2 g = uRipple > 0.0 ? ripples(vW.xz, uTime) * uRipple : vec2(0.0);
    vec3 nr = normalize(n + vec3(g.x, 0.0, g.y) * 0.5);
    float nv = clamp(dot(nr, V), 0.0, 1.0);
    float F = fresnelExact(nv, iorF0(uIor));
    float wet = mix(1.0, uWetness, uWetK);
    float a = qb(F * uFres * wet, 3.0) * uRefl;                       // Fresnel, posterised: the reflection steps in as you look more grazing
    vec3 rd = reflect(-V, nr);
    vec4 rc = uReflMat * vec4(vW, 1.0);
    vec2 uv = rc.xy / rc.w + g * 0.012 * uRipple;                    // ripples bend the picture (refraction of the reflection)
    float sm = uRough * 0.012;                                       // a rough surface smears the mirror downward (taps along the screen's y)
    vec4 R0 = texture2D(uReflTex, uv), R1 = texture2D(uReflTex, uv + vec2(0.0, sm)), R2 = texture2D(uReflTex, uv - vec2(0.0, sm));
    float aw = (R0.a + R1.a + R2.a) / 3.0;
    vec3 rgb = (R0.rgb + R1.rgb + R2.rgb) / 3.0;
    vec3 sk0 = skyAt(rd), sk = vec3(qb(sk0.r, 4.0), qb(sk0.g, 4.0), qb(sk0.b, 4.0));   // the sky in four bands per channel
    vec3 rcol = mix(sk, rgb / max(aw, 1e-3), step(0.5, aw));         // nothing drawn there: the sky
    float sun = band(dot(rd, uSun), 0.9985 - 0.0012 * uRipple) * step(0.0, uSun.y) * (1.0 - uNight);   // the sun's glitter, broken by the ripples
    float l = dot(rcol, vec3(0.299, 0.587, 0.114));
    rcol *= (qb(l, 3.0) + 0.04) / (l + 0.04);                         // 3 value bands, hue kept: the riso reflection plate
    // ink: where the mirrored picture changes sharply, a line, broken up by the ripples
    float l1 = dot(texture2D(uReflTex, uv + vec2(uReflTexel.x * 1.6, 0.0)).rgb, vec3(0.299, 0.587, 0.114)), l2 = dot(texture2D(uReflTex, uv + vec2(0.0, uReflTexel.y * 1.6)).rgb, vec3(0.299, 0.587, 0.114));
    float edge = max(abs(l - l1), abs(l - l2));
    float gate = smoothstep(0.22, 0.5, n3(vec3(vW.xz * 6.0, uTime * 0.3)) + 0.25 * length(g));
    rcol = mix(rcol, vec3(0.05, 0.04, 0.22), band(edge, 0.16) * gate * 0.8);
    rcol = mix(rcol, vec3(1.0, 0.96, 0.8), sun * 0.9);
    return mix(c, rcol * mix(0.8, 1.0, lit), clamp(a + sun * wet * uRefl, 0.0, 1.0));
  }
`;

export const toonFrag = /* glsl */`
  uniform vec3 uColor; uniform sampler2D uMap; uniform float uHasMap; uniform float uUnlit;
  uniform sampler2D uLid; uniform float uBlink;   // the face only (man.js): the closed-lid band of face-sleep over the eyes
  uniform vec3 uKeyDir; uniform vec3 uLampPos; uniform float uLamp; uniform vec3 uShadeCol; uniform vec3 uWarm; uniform float uNight;
  uniform float uShadeAmt; uniform float uRestUV; uniform vec2 uRestScale;
  uniform vec3 uKeyCol; uniform vec3 uAmbCol; uniform float uShadeK;
  uniform sampler2D uShadowMap; uniform mat4 uShadowMat; uniform float uShadowOn; uniform float uShadowTexel; uniform float uShadowBias;
  uniform float uShadowNB; uniform float uShadowSoft; uniform float uShadowAmt; uniform float uShadowDbg; uniform int uShadowTaps;
  uniform float uMat; uniform float uMatAxis; uniform float uMatScale; uniform float uMatAmt;
  uniform float uMatFx; uniform float uReflOn; uniform sampler2D uReflTex; uniform mat4 uReflMat; uniform vec2 uReflTexel;
  uniform float uWetness; uniform float uRainK; uniform vec3 uSun; uniform float uTime;
  varying vec3 vT;
  varying vec3 vN; varying vec3 vW; varying vec2 vUv; varying vec3 vRest; varying vec3 vON;
  ${matGLSL}
  ${cutGLSL}
  ${bandGLSL}
  ${skyGLSL}
  ${lobeGLSL}
  // the sun's shadow map (shadowmap.js): normal-offset + slope-scaled bias against acne, 12-tap Vogel disc, then banded like the terminator
  float sunVis(vec3 wp, vec3 n, float ndl){
    if (uShadowOn < 0.5) return 1.0;
    float sl = clamp(sqrt(max(1.0 - ndl * ndl, 0.0)) / max(ndl, 0.2), 0.0, 3.0);
    vec4 sc = uShadowMat * vec4(wp + n * uShadowNB * (0.6 + 0.5 * sl), 1.0);
    vec3 q = sc.xyz / sc.w * 0.5 + 0.5;
    if (q.x < 0.0 || q.x > 1.0 || q.y < 0.0 || q.y > 1.0 || q.z > 1.0) return 1.0;
    float z = q.z - uShadowBias;
    vec3 gx = dFdx(q), gy = dFdy(q);                                 // receiver-plane depth: each tap's depth is corrected for the slope under it
    float det = gx.x * gy.y - gx.y * gy.x;
    vec2 gz = abs(det) > 1e-12 ? vec2(gy.y * gx.z - gx.y * gy.z, gx.x * gy.z - gy.x * gx.z) / det : vec2(0.0);
    gz = clamp(gz, vec2(-0.5), vec2(0.5));
    float r = uShadowTexel * (1.2 + uShadowSoft * 3.0);
    float rot = 6.2832 * fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
    float s = 0.0;
    float nt = float(uShadowTaps);
    for (int i = 0; i < uShadowTaps; i++) {
      float a = float(i) * 2.39996 + rot, rr = sqrt((float(i) + 0.5) / nt);
      vec2 o = vec2(cos(a), sin(a)) * rr * r;
      s += step(z + dot(o, gz), texture2D(uShadowMap, q.xy + o).r);
    }
    s /= nt;
    float edge = 0.18 + 0.3 * uShadowSoft * 0.5;
    return mix(1.0, smoothstep(0.5 - edge, 0.5 + edge, s), uShadowAmt);
  }
  void main(){
    if (cut()) discard;
    if (uGlint > 0.5 && uReflOn > 0.5 && uMatFx > 0.5) discard;           // a painted glint, replaced by the real mirror
    vec3 base = uColor;
    vec2 uv = vUv;
    if (uRestUV > 0.5) uv = vec2(atan(vRest.x, vRest.z) / 6.2832 + 0.5, vRest.y) * uRestScale;   // cylindrical, rest pose
    if (uHasMap > 0.5) base = texture2D(uMap, uv).rgb;
    if (uBlink > 0.5 && uv.y > 0.392 && uv.y < 0.5) base = texture2D(uLid, uv).rgb;
    if (uUnlit > 0.5) {
      if (uMatFx > 0.5 && uRefl > 0.0 && uReflOn > 0.5) base = reflectLayer(base, normalize(vN), 1.0);   // a flat glow that is also water (drain, puddle): the mirror on top of its flat colour
      gl_FragColor = vec4(base,1.0); return;
    }
    if (uMat > 0.5) base = material(base, vRest * uMatScale, normalize(vON));
    vec3 n = normalize(vN);
    float key = dot(n, uKeyDir);
    float lit = smoothstep(0.02, 0.08, key);                       // one hard terminator: light plane / shadow plane
    float vis = lit > 0.0 ? sunVis(vW, n, key) : 1.0;
    if (uShadowDbg > 1.5) { gl_FragColor = vec4(vec3(vis), 1.0); return; }          // debug 2: the cast shadow alone (tests/look.mjs)
    if (uShadowDbg > 0.5) { gl_FragColor = vec4(vec3(lit * vis), 1.0); return; }
    lit *= vis;
    vec3 shade = mix(base, uShadeCol, uShadeAmt * uShadeK) * uAmbCol;   // hue-shifted toward indigo (the sky's fill)
    vec3 c = mix(shade, base * uKeyCol, lit);
    vec3 L = uLampPos - vW; float d = length(L);
    float lampL = max(dot(n, L / d), 0.0) * clamp(1.0 - d / 2.6, 0.0, 1.0);
    c = mix(c, c * 0.55 + uWarm * 0.6, step(0.32, lampL) * 0.45 * uLamp);    // banded warm pool
    c = mix(c, c * vec3(0.36, 0.38, 0.72) + vec3(0.02, 0.01, 0.07), uNight);
    if (uLobe > 0.5 && uMatFx > 0.5) {
      c = lobes(c, n, base, lit, key);
      if (uRefl > 0.0 && uReflOn > 0.5) c = reflectLayer(c, n, lit);
    }
    gl_FragColor = vec4(c, 1.0);
    #include <colorspace_fragment>
  }`;

// shadeCol: the part's own shadow colour (2D man: skin_sh, pants_sh ...); default the room's indigo
// mat: a MATS name; matAxis: 'x' | 'y' | 'z' the grain / brush direction in object space; matScale: pattern zoom
// Each MATS material's surface physics (values from Infinite's Principled model, named the same: ior, roughness, metallic, coat, sheen,
// anisotropy, thin film). toon() starts from the row for its `mat`; anything passed explicitly wins. Strengths are chosen to read as
// one printed highlight shape per part, not as shine everywhere. Batched parts (batch.js) keep the flat look.
export const MAT_LOBES = {
  wood:    { ior: 1.5,  rough: 0.55, spec: 0.28, coat: 0.22, coatRough: 0.28 },                 // varnish: a wide soft coat highlight
  fabric:  { ior: 1.45, rough: 0.8,  sheen: 0.8 },                                              // nap: the rim catches light
  metal:   { ior: 2.2,  rough: 0.3,  spec: 0.9, metal: 1, aniso: 0.6 },                         // brushed: a streak across the grain
  leaf:    { ior: 1.45, rough: 0.35, spec: 0.3, coat: 0.3, coatRough: 0.2 },                    // waxy cuticle
  vinyl:   { ior: 1.5,  rough: 0.25, spec: 0.7, irid: 420 },                                    // a record's thin-film colour wheel
  lino:    { ior: 1.46, rough: 0.4,  spec: 0.35 },
  paint:   { ior: 1.5,  rough: 0.45, spec: 0.3, coat: 0.3, coatRough: 0.2 },
  plastic: { ior: 1.49, rough: 0.35, spec: 0.6 },
  glaze:   { ior: 1.5,  rough: 0.15, spec: 0.4, coat: 0.9, coatRough: 0.1 },                    // ceramic
  clay:    { ior: 1.5,  rough: 0.8,  spec: 0.08 },
  blade:   { ior: 1.45, rough: 0.35, spec: 0.3, coat: 0.2, coatRough: 0.2 },
};
// lobes (matx.js, off unless asked for; the room's flat look is the default): ior (index of refraction: sets how much a surface mirrors
// and how strong its highlight is head-on), spec (highlight strength) + rough, metal (highlight takes the colour), coat (clear-coat lobe) +
// coatRough, sheen (fabric rim) + sheenCol, aniso (+/-: streak along / across the grain axis), irid (thin-film thickness, nm);
// refl (mirror strength) + fres (Fresnel gain) + wetK (1: only mirrors when it is wet) + ripple (water slope amount)
export function toon(color, { map = null, unlit = false, shade = 0.5, shadeCol = null, restUV = null, mat = null, matAxis = 'x', matScale = 1, matAmt = 1, glint = false, ...lobe } = {}) {
  const P = { ior: 1.5, spec: 0, rough: 0.5, metal: 0, coat: 0, coatRough: 0.08, sheen: 0, sheenCol: '#ffffff', aniso: 0, irid: 0, refl: 0, fres: 1, wetK: 0, ripple: 0, ...(unlit ? {} : MAT_LOBES[mat]), ...lobe };
  const { ior, spec, rough, metal, coat, coatRough, sheen, sheenCol, aniso, irid, refl, fres, wetK, ripple } = P;
  return new THREE.ShaderMaterial({
    uniforms: {
      ...shared,
      uColor: { value: new THREE.Color(color || '#ffffff') },
      uMap: { value: map }, uHasMap: { value: map ? 1 : 0 }, uUnlit: { value: unlit ? 1 : 0 }, uShadeAmt: { value: shade },
      uRestUV: { value: restUV ? 1 : 0 }, uRestScale: { value: new THREE.Vector2(...(restUV || [1, 1])) },
      uCut: { value: 0 },
      uLobe: { value: spec > 0 || coat > 0 || sheen > 0 || aniso !== 0 || irid > 0 || refl > 0 ? 1 : 0 }, uIor: { value: ior }, uSpecK: { value: spec }, uRough: { value: rough }, uMetal: { value: metal },
      uCoat: { value: coat }, uCoatR: { value: coatRough }, uSheen: { value: sheen }, uSheenCol: { value: new THREE.Color(sheenCol) }, uAniso: { value: aniso }, uIrid: { value: irid },
      uRefl: { value: refl }, uFres: { value: fres }, uWetK: { value: wetK }, uRipple: { value: ripple }, uWater: { value: 0 }, uGlass: { value: 0 }, uGlint: { value: glint ? 1 : 0 },
      uMat: { value: MATS[mat] || 0 }, uMatAxis: { value: 'xyz'.indexOf(matAxis) }, uMatScale: { value: matScale }, uMatAmt: { value: matAmt },
      ...(shadeCol ? { uShadeCol: { value: new THREE.Color(shadeCol) } } : {}),
    },
    vertexShader: toonVert, fragmentShader: toonFrag,
  });
}

// ---------- glass (MATERIALS_BENCHMARK.md, G*): a pane drawn after the opaque fills (layer GLASS) so it can bend what is behind it.
// Snell's law (Infinite's IOR) decides how far the view shifts through the thickness; a hand-made-glass waviness is quantised into
// bands, so the picture behind wobbles in steps; Fresnel decides how much of the sky / street it mirrors, also in steps; two diagonal
// glint bars slide across it as you move. The ink behind shows through (glass is not in the depth-only ink pass).
export const glassList = new Set();
const glassVert = /* glsl */`
  varying vec3 vW; varying vec3 vN; varying vec2 vUv;
  void main(){ vUv = uv; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w; }`;
const glassFrag = /* glsl */`
  uniform sampler2D uRefrTex; uniform vec2 uRefrRes; uniform float uRefrOn; uniform float uTime; uniform float uNight; uniform vec3 uKeyCol;
  uniform float uIor; uniform float uThick; uniform float uWave; uniform vec3 uTint; uniform float uGlow; uniform float uMat; uniform float uMatAxis; uniform float uMatAmt; uniform float uGlintK;
  varying vec3 vW; varying vec3 vN; varying vec2 vUv;
  ${matGLSL}
  ${bandGLSL}
  ${skyGLSL}
  ${MATX_GLSL}
  void main(){
    vec3 V = normalize(cameraPosition - vW), n = normalize(vN);
    if (dot(n, V) < 0.0) n = -n;
    float nv = clamp(dot(n, V), 0.0, 1.0);
    // hand-made glass: a slow wavy normal, in three steps per axis, so the picture behind wobbles in bands
    vec2 wob = vec2(n3(vec3(vW.xy * 5.0 + vW.z * 3.0, 1.0)), n3(vec3(vW.yx * 5.0 + vW.z * 3.0, 9.0))) - 0.5;
    wob = floor(wob * 3.0 + 0.5) / 3.0 * uWave;
    // Snell: the view ray enters at angle i, goes on at t, comes out displaced by thick * sin(i - t) / cos t
    float si = sqrt(max(1.0 - nv * nv, 0.0)), st = si / uIor, ct = sqrt(max(1.0 - st * st, 1e-3));
    float shift = uThick * (si * ct - st * nv) / ct;
    vec3 tv = vec3(dot(-V, normalize(cross(n, vec3(0.0, 1.0, 0.0)) + 1e-4)), dot(-V, vec3(0.0, 1.0, 0.0)), 0.0);   // which way the view leans in the pane's own frame
    vec2 off = (tv.xy * shift + wob * 0.02) * 0.5;
    vec2 suv = gl_FragCoord.xy / uRefrRes;
    vec4 behind = texture2D(uRefrTex, suv + off * vec2(uRefrRes.y / uRefrRes.x, 1.0) * 1.0);
    vec3 col = behind.rgb * uTint;
    float F = fresnelExact(nv, iorF0(uIor));
    vec3 rd = reflect(-V, n);
    vec3 sk0 = skyAt(rd), sk = vec3(qb(sk0.r, 4.0), qb(sk0.g, 4.0), qb(sk0.b, 4.0));
    float a = qb(F * 6.0, 3.0) * 0.75 * mix(0.3, 1.0, smoothstep(0.08, 0.35, dot(behind.rgb, vec3(0.333))));   // ink lines behind keep their darkness
    col = mix(col, sk * (0.55 + 0.45 * uKeyCol), a);
    // two diagonal glint bars (a wide and a narrow one) that travel across the pane with the view
    float s = dot(vW, normalize(vec3(cross(n, vec3(0.0, 1.0, 0.0)) + 1e-4))) * 0.9 + vW.y * 0.9 + dot(V, normalize(cross(n, vec3(0.0, 1.0, 0.0)) + 1e-4)) * 1.7;
    float g1 = band(sin(s * 1.9) , 0.86) , g2 = band(sin(s * 1.9 + 0.55), 0.93);
    col = mix(col, vec3(1.0, 0.98, 0.92), max(g1 * 0.45, g2 * 0.7) * uGlintK * (1.0 - 0.7 * uNight) * (0.35 + 0.65 * (1.0 - nv)));
    col += uGlow * 0.0;
    gl_FragColor = vec4(col, 1.0);
  }`;
// size: [w, h] metres. Place it in front of what it covers (the pane is a plane facing +z; rotate / move it as a mesh).
export function glass(w, h, { ior = 1.5, thick = 0.05, wave = 1, tint = '#ffffff' } = {}) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.ShaderMaterial({
    uniforms: { ...shared, uIor: { value: ior }, uThick: { value: thick }, uWave: { value: wave }, uTint: { value: new THREE.Color(tint) }, uGlow: { value: 0 }, uGlintK: { value: 1 } },
    vertexShader: glassVert, fragmentShader: glassFrag, side: THREE.DoubleSide, depthWrite: false,
  }));
  m.layers.set(GLASS_LAYER); m.userData.glass = true; m.renderOrder = 2; glassList.add(m);
  return m;
}

// inverted hull; width wobbles with a boil seed so lines "re-draw" on twos like the 2D film
export const hullVert = /* glsl */`
  #include <common>
  #include <skinning_pars_vertex>
  uniform float uW; uniform float uBoil; varying float vCy;
  float h(vec3 p){ return fract(sin(dot(p, vec3(12.9898,78.233,37.719)) + uBoil*17.13) * 43758.5453); }
  void main(){
    #include <beginnormal_vertex>
    #include <skinbase_vertex>
    #include <skinnormal_vertex>
    #include <begin_vertex>
    #include <skinning_vertex>
    vec4 w = modelMatrix * vec4(transformed,1.0);
    vCy = w.y;
    vec3 n = normalize(mat3(modelMatrix) * objectNormal);
    float j = 0.65 + 0.7 * h(floor(position * 9.0));               // seeded in rest space so the boil doesn't crawl as he moves
    vec4 v = viewMatrix * w;
    float persp = clamp(-v.z / 6.0, 0.6, 1.6);                     // keep line weight even across depth
    w.xyz += n * uW * j * persp;
    gl_Position = projectionMatrix * viewMatrix * w;
  }`;
export const hullFrag = /* glsl */`${cutGLSL}
  void main(){ if (cut()) discard; gl_FragColor = vec4(1.0); }`;

// live: share the mesh's own geometry (it must already be seamless with smooth normals), for meshes deformed on the CPU
export function addInk(mesh, width = 0.012, { live = false } = {}) {
  let g = mesh.geometry;
  if (!live) {
    g = g.clone();
    for (const k of Object.keys(g.attributes)) if (!['position', 'skinIndex', 'skinWeight'].includes(k)) g.deleteAttribute(k);
    g = mergeVertices(g, 1e-4);
    g.computeVertexNormals();                             // smooth normals so hulls don't crack at box corners
  }
  const m = new THREE.ShaderMaterial({
    uniforms: { uW: { value: width }, uBoil: shared.uBoil, uCut: { value: 0 } },
    vertexShader: hullVert, fragmentShader: hullFrag, side: THREE.BackSide,
  });
  let hull;
  if (mesh.isSkinnedMesh) { hull = new THREE.SkinnedMesh(g, m); hull.bind(mesh.skeleton, mesh.bindMatrix); }
  else hull = new THREE.Mesh(g, m);
  hull.layers.set(INK_LAYER);
  hull.renderOrder = 1;
  mesh.add(hull);
  return mesh;
}

export function mesh(geo, color, opts = {}) {
  const m = new THREE.Mesh(geo, toon(color, opts));
  if (opts.ink !== false) addInk(m, opts.ink || 0.012);
  return m;
}

// ---------- compositor (Plates.compose in GLSL) ----------
const compFrag = /* glsl */`
  uniform sampler2D tFill; uniform sampler2D tInk; uniform vec2 uRes; uniform float uSeed; uniform vec2 uOff;
  uniform vec3 uPaper; uniform vec3 uInk; uniform float uCoverage; uniform float uGrain;
  varying vec2 vUv;
  // sine-free hash (Hoskins): sin() of large screen coords loses precision on GPUs and shows as blocky noise
  float hash(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * 0.1031 + uSeed * 0.0137); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
  float vnoise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f);
    float a=hash(i), b=hash(i+vec2(1,0)), c=hash(i+vec2(0,1)), d=hash(i+vec2(1,1));
    return mix(mix(a,b,f.x), mix(c,d,f.x), f.y); }
  void main(){
    vec2 px = 1.0 / uRes;
    vec4 F = texture2D(tFill, vUv - uOff * px);              // misregistered colour plate
    float K = texture2D(tInk, vUv).r;
    float mott = vnoise(gl_FragCoord.xy / 7.0) * 0.6 + vnoise(gl_FragCoord.xy / 31.0) * 0.4;   // fine tooth + soft ink coverage
    float speck = step(0.985, hash(gl_FragCoord.xy));
    float cover = clamp(1.0 - uCoverage * mott - 0.7 * speck * uCoverage, 0.0, 1.0);
    vec3 c = mix(uPaper, F.rgb, cover * F.a);
    c = mix(c, uInk, K * (1.0 - 0.2 * speck));
    float gr = hash(floor(gl_FragCoord.xy)) - 0.5;
    c += gr * 0.03 * uGrain;
    gl_FragColor = vec4(c, 1.0);
  }`;

// fx (post.js, optional): { depth: true -> the fill plate keeps a depth texture, before(scene, camera) -> runs ahead of the plates
// (the sun's shadow map), present(ctx) -> returns true if it composited the plates itself (fog, AO, sky, bloom, grade) }
export function makeCompositor(renderer, { samples = 4, fx = null } = {}) {   // phones: 2 samples (the ink hulls still read clean)
  const size = new THREE.Vector2();
  const mk = () => new THREE.WebGLRenderTarget(1, 1, { samples, type: THREE.HalfFloatType });
  const rtF = mk(), rtK = mk();
  if (fx?.depth) { rtF.depthTexture = new THREE.DepthTexture(1, 1); rtF.depthTexture.type = THREE.UnsignedIntType; }
  const quadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      tFill: { value: rtF.texture }, tInk: { value: rtK.texture }, uRes: { value: new THREE.Vector2() },
      uSeed: { value: 0 }, uOff: { value: new THREE.Vector2(3, -2) },
      uPaper: { value: new THREE.Color('#F1E9D2') }, uInk: { value: new THREE.Color('#0B0B0B') },
      uCoverage: { value: 0.07 }, uGrain: { value: 1 },
    },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy,0.0,1.0); }',
    fragmentShader: compFrag, depthTest: false, depthWrite: false,
  });
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat);
  const quadScene = new THREE.Scene(); quadScene.add(quad);
  const depthOnly = new THREE.MeshBasicMaterial({ colorWrite: false, side: THREE.DoubleSide });   // both sides: a curtain seen from behind still hides the ink beyond it
  const black = new THREE.Color(0, 0, 0);
  let inked = null, age = 0; const skipped = [];
  // glass: a half-size copy of the opaque fill, for panes to bend; copied and drawn only when a pane is in view
  const rtR = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
  const copyMat = new THREE.ShaderMaterial({ uniforms: { tSrc: { value: null } }, vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: 'uniform sampler2D tSrc; varying vec2 vUv; void main(){ gl_FragColor = texture2D(tSrc, vUv); }', depthTest: false, depthWrite: false });
  const copyQuad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), copyMat), copyScene = new THREE.Scene(); copyScene.add(copyQuad); copyQuad.frustumCulled = false;
  const frus = new THREE.Frustum(), pv = new THREE.Matrix4();
  const glassInView = camera => { if (!glassList.size) return false; pv.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse); frus.setFromProjectionMatrix(pv);
    for (const m of glassList) if (m.visible && m.parent && frus.intersectsObject(m)) return true; return false; };

  return {
    mat, rtF, rtK, quadScene, quadCam,
    render(scene, camera) {
      fx?.before?.(scene, camera);
      renderer.getDrawingBufferSize(size);
      if (rtF.width !== size.x || rtF.height !== size.y) { rtF.setSize(size.x, size.y); rtK.setSize(size.x, size.y); }
      mat.uniforms.uRes.value.copy(size);
      const dpr = renderer.getPixelRatio();
      mat.uniforms.uOff.value.set(3 * dpr / 2, -2 * dpr / 2);
      // fill plate
      camera.layers.set(0); camera.layers.enable(CUT_LAYER);
      renderer.setRenderTarget(rtF); renderer.setClearColor(black, 0); renderer.clear(); renderer.render(scene, camera);
      shared.uRefrOn.value = 0;
      if (shared.uGlassFx.value > 0.5 && glassInView(camera)) {
        const rw = Math.max(2, size.x >> 1), rh = Math.max(2, size.y >> 1);
        if (rtR.width !== rw || rtR.height !== rh) rtR.setSize(rw, rh);
        copyMat.uniforms.tSrc.value = rtF.texture; renderer.setRenderTarget(rtR); renderer.render(copyScene, quadCam);   // (resolves the multisampled fill first)
        shared.uRefrTex.value = rtR.texture; shared.uRefrRes.value.set(size.x, size.y); shared.uRefrOn.value = 1;
        const ac0 = renderer.autoClear; renderer.autoClear = false; renderer.setRenderTarget(rtF);
        const bg0 = scene.background; scene.background = null;
        camera.layers.set(GLASS_LAYER); renderer.render(scene, camera); camera.layers.set(0); camera.layers.enable(CUT_LAYER);
        scene.background = bg0; renderer.autoClear = ac0;
      }
      // ink plate: fills write depth only, then hulls in white
      renderer.setRenderTarget(rtK); renderer.setClearColor(black, 1); renderer.clear();
      camera.layers.set(0);
      for (const o of fading) if (o.userData.fadeK > 0.5 && o.visible) { o.visible = false; skipped.push(o); }
      scene.overrideMaterial = depthOnly; renderer.render(scene, camera); scene.overrideMaterial = null;
      for (const o of skipped) o.visible = true; skipped.length = 0;
      const ac = renderer.autoClear; renderer.autoClear = false;
      const bg = scene.background; scene.background = null;
      camera.layers.set(CUT_LAYER);                     // sprites hide the ink behind them, keep their own ink
      if (!inked || ++age > 60) { inked = []; age = 0; scene.traverse(o => { if (o.userData.inkMat) inked.push(o); }); }   // rescan once a second
      const swaps = inked.map(o => { const m = o.material; o.material = o.userData.inkMat; return m; });
      renderer.render(scene, camera);
      inked.forEach((o, i) => { o.material = swaps[i]; });
      camera.layers.set(INK_LAYER);
      renderer.render(scene, camera);
      scene.background = bg; renderer.autoClear = ac;
      camera.layers.set(0);
      renderer.setRenderTarget(null);
      if (fx?.present?.({ rtF, rtK, mat, quadScene, quadCam, camera, size, scene })) return;
      renderer.render(quadScene, quadCam);
    },
  };
}
