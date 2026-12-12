// LOOK: the composite + post chain that sits behind look.js's compositor (LOOK_BENCHMARK.md B6, C, D, E).
//   composite (fx material, replaces the plain riso composite when any effect is on):
//     procedural sky behind everything (gradient bands, sun, moon with phase, stars, flat clouds), height fog / aerial
//     perspective from the fill plate's depth, depth-only ambient occlusion tinted by the shade colour, rain + wet ground,
//     then the same riso paper/ink/grain composite as look.js
//   post (only when bloom / grade / exposure / vignette is on): half-res bloom chain, eye adaptation (1x1 ping-pong),
//     filmic curve blended with the palette, split-toned grade, vignette
//   governor: drops AO -> bloom -> shadow resolution when frames run long, and restores them when calm
// Everything is behind atmosphere.js's fx flags. With all of them off, present() returns false and look.js draws exactly as before.
import * as THREE from 'three';
import { makeSunShadow } from './shadowmap.js';
import { makeReflector } from './reflect.js';

const VERT = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';

// ---------------------------------------------------------------- composite
const SKY_CHUNK = /* glsl */`
  uniform vec3 uSunDir; uniform vec3 uMoonDir; uniform vec3 uSunCol; uniform vec3 uZenith; uniform vec3 uHorizon;
  uniform float uStars; uniform float uSunBright; uniform float uCloud; uniform float uTime; uniform float uDay; uniform vec2 uRes;
  // sky noise must not be re-seeded on twos like the paper: a seed-free copy
  float sh(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
  float sn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f);
    return mix(mix(sh(i), sh(i+vec2(1,0)), f.x), mix(sh(i+vec2(0,1)), sh(i+vec2(1,1)), f.x), f.y); }
  float fbm(vec2 p){ return sn(p) * 0.5 + sn(p * 2.03 + 7.1) * 0.27 + sn(p * 4.1 + 3.7) * 0.15 + sn(p * 8.3 + 1.3) * 0.08; }
  float band(float x, float n){ float k = x * n, f = fract(k), w = max(fwidth(k), 0.001) * 1.2; return (floor(k) + smoothstep(0.5 - w, 0.5 + w, f)) / n; }
  vec3 skyCol(vec3 dir){
    float h = dir.y;
    float t = band(pow(clamp(h, 0.0, 1.0), 0.5), 9.0);                 // a banded ramp, like a screen print
    vec3 c = mix(uHorizon, uZenith, t);
    c = mix(c, uHorizon * vec3(0.55, 0.5, 0.7), smoothstep(0.0, -0.35, h));   // below the horizon: deep
    // sun: glow + disc (HDR, so it blooms); stylised, bigger than the real one
    float sd = dot(dir, uSunDir);
    c += uSunCol * (pow(max(sd, 0.0), 7.0) * 0.22 + pow(max(sd, 0.0), 90.0) * 0.5) * uSunBright;
    float disc = 1.0 - smoothstep(0.9988, 0.9992, sd);
    c = mix(c, uSunCol * 2.4 + 0.2, (1.0 - disc) * uSunBright * step(-0.02, uSunDir.y));
    // moon, with its phase from the sun's side
    vec3 mr = normalize(cross(vec3(0.0, 1.0, 0.0), uMoonDir)), mu = cross(uMoonDir, mr);
    vec2 mp = vec2(dot(dir, mr), dot(dir, mu)) / 0.04; float mr2 = dot(mp, mp);
    if (mr2 < 1.2 && dot(dir, uMoonDir) > 0.0) {
      vec3 nn = vec3(mp, sqrt(max(1.0 - mr2, 0.0)));
      vec3 s = vec3(dot(uSunDir, mr), dot(uSunDir, mu), dot(uSunDir, uMoonDir));
      float lit = smoothstep(-0.04, 0.04, dot(nn, normalize(s)));
      float aa = 1.0 - smoothstep(0.92, 1.0, mr2);
      vec3 mc = mix(vec3(0.09, 0.1, 0.2), vec3(0.95, 0.93, 0.82), lit) * (1.0 - 0.25 * fbm(mp * 3.0));
      c = mix(c, mc * (0.5 + 0.5 * (1.0 - uDay * 0.6)), aa * step(0.0, uMoonDir.y + 0.04) * (1.0 - 0.8 * uCloud));
    }
    // stars: cells in azimuth / elevation, a few bright with a soft glow
    if (uStars > 0.01 && h > 0.0) {
      vec2 sp = vec2(atan(dir.z, dir.x) * 52.0, asin(clamp(h, -1.0, 1.0)) * 52.0);
      vec2 id = floor(sp), f = fract(sp) - 0.5;
      float r = sh(id), on = step(0.93, r);
      vec2 o = (vec2(sh(id + 3.1), sh(id + 8.7)) - 0.5) * 0.6;
      float px = max(fwidth(sp.x), 0.02);
      float d = length(f - o);
      float tw = 0.7 + 0.3 * sin(uTime * (1.5 + r * 3.0) + r * 40.0);
      float s = on * (1.0 - smoothstep(px * 0.5, px * 1.4 + 0.04 * step(0.95, r), d)) * tw;
      c += vec3(0.85, 0.9, 1.0) * s * uStars * smoothstep(0.0, 0.18, h);
    }
    // clouds: flat shapes in two tones (lit side toward the sun), cover from the weather
    if (h > 0.015) {
      vec2 cp = dir.xz / (h * 0.85 + 0.28) * 0.9 + vec2(uTime * 0.012, uTime * 0.004);
      float n = fbm(cp * 1.6);
      float thr = mix(0.78, 0.36, clamp(uCloud, 0.0, 1.0));
      float aa = max(fwidth(n) * 1.2, 0.006);
      float body = smoothstep(thr - aa, thr + aa, n);
      vec2 toS = normalize(uSunDir.xz + 1e-4) * 0.09;
      float n2 = fbm((cp - toS) * 1.6);
      float shadeBand = 1.0 - smoothstep(thr + 0.05 - aa, thr + 0.05 + aa, n2);      // the side facing away from the sun
      vec3 cl = mix(vec3(1.0), uSunCol * 0.5 + 0.55, 0.5) * (0.5 + 0.5 * uDay);
      cl = mix(cl, uZenith * 0.85 + 0.2, shadeBand * 0.55);
      cl = mix(cl, uHorizon, smoothstep(0.35, 0.0, h) * 0.6);
      cl *= mix(0.55, 1.0, uDay) * mix(1.0, 0.66, clamp(uCloud, 0.0, 1.0));
      c = mix(c, cl, body * smoothstep(0.015, 0.12, h) * (0.55 + 0.45 * uCloud));
    }
    return c;
  }
  // rain: three depths of slanted streaks, columns hashed so they never line up
  float rainLayer(vec2 uv, float scale, float speed, float len){
    vec2 p = vec2(uv.x * uRes.x / uRes.y, uv.y) * scale; p.x += p.y * 0.22 + uTime * 0.0;
    vec2 id = floor(vec2(p.x, 0.0)); float col = sh(id), f = fract(p.x) - 0.5;
    float y = fract(p.y * 0.35 + uTime * speed * (0.8 + 0.4 * col) + col * 7.0);
    float streak = smoothstep(len, 0.0, y) * step(0.0, y);
    float w = max(fwidth(p.x) * 0.9, 0.03);
    return streak * (1.0 - smoothstep(w * 0.5, w, abs(f))) * step(0.35, sh(id + 5.5));
  }

`;
const compFx = /* glsl */`
  ${SKY_CHUNK}
  uniform sampler2D tFill; uniform sampler2D tInk; uniform sampler2D tDepth;
  uniform float uSeed; uniform vec2 uOff;
  uniform vec3 uPaper; uniform vec3 uInk; uniform float uCoverage; uniform float uGrain;
  uniform mat4 uInvProj; uniform mat4 uCamWorld; uniform vec2 uNearFar; uniform float uProjY;
  uniform vec3 uFogCol; uniform float uFogDens;
  uniform float uWinOn; uniform float uSkyOn; uniform float uFogOn; uniform float uAoOn; uniform float uAoK; uniform vec3 uAoCol; uniform int uAoTaps;
  uniform float uRain; uniform float uWet; uniform float uOutdoor; uniform float uFlash; uniform float uStorm; uniform float uReflOn;
  varying vec2 vUv;
  float hash(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * 0.1031 + uSeed * 0.0137); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
  float vnoise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f);
    float a=hash(i), b=hash(i+vec2(1,0)), c=hash(i+vec2(0,1)), d=hash(i+vec2(1,1));
    return mix(mix(a,b,f.x), mix(c,d,f.x), f.y); }
  float linZ(float d){ float z = d * 2.0 - 1.0; return 2.0 * uNearFar.x * uNearFar.y / (uNearFar.y + uNearFar.x - z * (uNearFar.y - uNearFar.x)); }

  void main(){
    vec2 px = 1.0 / uRes;
    vec2 fuv = vUv - uOff * px;
    vec4 F = texture2D(tFill, fuv);
    float K = texture2D(tInk, vUv).r;
    float d = texture2D(tDepth, fuv).r;
    // view ray
    vec4 vp = uInvProj * vec4(vUv * 2.0 - 1.0, 1.0, 1.0); vec3 vdir = normalize(vp.xyz / vp.w);
    vec3 wdir = normalize(mat3(uCamWorld) * vdir);
    vec3 col = F.rgb; float a = F.a;
    bool sky = d >= 0.99999;
    float fogA = 0.0;
    if (sky) {
      if (uSkyOn > 0.5) { col = skyCol(wdir); a = 1.0; }
    } else {
      float z = linZ(d);
      float dist = z / max(abs(vdir.z), 0.2);
      vec3 wp = uCamWorld[3].xyz + wdir * dist;
      // wet ground: darker, with sky showing in puddles
      if (uWet > 0.01 && uOutdoor > 0.01 && wp.y < 0.06) {
        float pud = smoothstep(0.52, 0.68, fbm(wp.xz * 0.45));
        float k = uWet * uOutdoor;
        col = mix(col, col * vec3(0.62, 0.68, 0.82), 0.7 * k);
        if (uReflOn < 0.5) col = mix(col, mix(uHorizon, uZenith, 0.5) * (0.5 + 0.5 * uDay) , pud * 0.55 * k);   // the painted sky puddle: only when the real mirror is off (materials: reflect.js)
      }
      // ambient occlusion from depth alone: 12 taps over a ~0.3 m disc. Each tap is judged against the plane under this pixel
      // (its own screen-space slope), so a floor seen at a grazing angle does not shade itself; silhouettes (a huge slope) get none
      if (uAoOn > 0.5) {
        float r = clamp(0.3 * uProjY / max(z, 0.5), 2.0, 40.0);
        float rot = 6.2832 * fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
        vec2 gz = vec2(dFdx(z), dFdy(z));
        float steep = 1.0 - smoothstep(0.12, 0.4, max(abs(gz.x), abs(gz.y)));
        float occ = 0.0;
        float nt = float(uAoTaps);
        for (int i = 0; i < uAoTaps; i++) {
          float ang = float(i) * 2.39996 + rot, rr = sqrt((float(i) + 0.5) / nt);
          vec2 op = vec2(cos(ang), sin(ang)) * rr * r;
          float zs = linZ(texture2D(tDepth, fuv + op * px).r);
          float dz = z + dot(op, gz) - zs;                        // > 0: the neighbour is nearer than the plane through this pixel
          occ += smoothstep(0.025, 0.12, dz) * (1.0 - smoothstep(0.3, 0.8, dz));
        }
        occ = occ / nt * steep;
        col = mix(col, col * uAoCol, clamp(occ * uAoK * 1.6, 0.0, 0.8));
      }
      // the window's light on the floor: a north window gets no direct sun, so it is a soft pool of sky fill (cool by night),
      // trapezoid that widens away from the wall, bright at the sill and fading out, strongest on horizontal surfaces
      if (uWinOn > 0.5 && uOutdoor < 0.5) {
        float t = clamp((wp.z + 2.94) / 2.6, 0.0, 1.0);
        float hw = 0.95 + 0.9 * t;
        float px2 = (wp.x + 1.7) / hw;
        float pool = (1.0 - smoothstep(0.55, 1.0, abs(px2))) * (1.0 - t) * smoothstep(0.0, 0.08, t + 0.04) * exp(-max(wp.y, 0.0) * 2.2) * step(wp.z, -0.2);
        vec3 fill = mix(uHorizon, uZenith, 0.45); fill = mix(fill, vec3(0.42, 0.55, 1.0) * dot(fill, vec3(0.33)) * 1.6, 1.0 - uDay);
        float kk = (0.12 * uDay * (1.0 - 0.55 * clamp(uCloud, 0.0, 1.0)) + 0.07 * (1.0 - uDay));
        col += fill * pool * kk;
      }
      if (uFogOn > 0.5) {
        float dens = uFogDens * (0.12 + 0.88 * uOutdoor);
        float hf = exp(-max(wp.y, 0.0) * 0.22);                   // ground fog hangs low
        fogA = (1.0 - exp(-dist * dens * (0.45 + 0.55 * hf))) * (1.0 - 0.0);
        vec3 fc = uFogCol + uSunCol * pow(max(dot(wdir, uSunDir), 0.0), 6.0) * 0.18 * uSunBright;   // forward scatter toward the sun
        col = mix(col, fc, clamp(fogA, 0.0, 0.92));
      }
    }
    // rain over everything outdoors
    if (uRain > 0.01 && uOutdoor > 0.01) {
      float r = rainLayer(vUv, 38.0, 1.7, 0.5) * 0.5 + rainLayer(vUv + 0.31, 62.0, 2.3, 0.45) * 0.35 + rainLayer(vUv + 0.67, 110.0, 3.1, 0.4) * 0.22;
      col = mix(col, vec3(0.82, 0.88, 1.0) * (0.45 + 0.55 * uDay) + 0.1, clamp(r * uRain * uOutdoor, 0.0, 0.6));
    }
    col += uFlash * vec3(0.55, 0.6, 0.85) * (sky ? 0.35 : 0.15);
    // the plates, as look.js: fill misregistered over paper, uneven coverage, ink on top, grain
    float mott = vnoise(gl_FragCoord.xy / 7.0) * 0.6 + vnoise(gl_FragCoord.xy / 31.0) * 0.4;
    float speck = step(0.985, hash(gl_FragCoord.xy));
    float cover = clamp(1.0 - uCoverage * mott - 0.7 * speck * uCoverage, 0.0, 1.0);
    vec3 c = mix(uPaper, col, cover * a);
    float inkK = K * (1.0 - 0.2 * speck) * (1.0 - fogA * 0.7);
    c = mix(c, uInk, inkK);
    float gr = hash(floor(gl_FragCoord.xy)) - 0.5;
    c += gr * 0.03 * uGrain;
    gl_FragColor = vec4(c, 1.0);
  }`;

// the sky as seen through a window: the same sky, rendered small into a texture (a camera looking toward the sun / moon, a
// little below its elevation so the pane holds horizon and sun together), with streaks on the glass when it rains
const skyViewFrag = /* glsl */`
  ${SKY_CHUNK}
  uniform float uViewAz; uniform float uRainV; varying vec2 vUv;
  void main(){
    float az = uViewAz + (vUv.x - 0.5) * 1.35, el = mix(-0.2, 1.05, vUv.y);
    vec3 dir = vec3(cos(el) * sin(az), sin(el), -cos(el) * cos(az));
    vec3 c = skyCol(dir);
    if (uRainV > 0.01) {
      float r = rainLayer(vUv * vec2(0.7, 1.0), 26.0, 1.6, 0.55) * 0.55 + rainLayer(vUv + 0.4, 44.0, 2.1, 0.5) * 0.4;
      c = mix(c * (1.0 - 0.18 * uRainV), vec3(0.85, 0.9, 1.0) * (0.5 + 0.5 * uDay), clamp(r * uRainV, 0.0, 0.55));
    }
    gl_FragColor = vec4(c, 1.0);
  }`;

// ---------------------------------------------------------------- post passes
const preFrag = /* glsl */`
  uniform sampler2D tSrc; uniform vec2 uTexel; uniform float uThr; uniform float uKnee;
  varying vec2 vUv;
  float L(vec3 c){ return dot(c, vec3(0.2126, 0.7152, 0.0722)); }
  vec3 soft(vec3 c){ float l = L(c), s = clamp(l - uThr + uKnee, 0.0, 2.0 * uKnee); s = s * s / (4.0 * uKnee + 1e-4); float m = max(s, l - uThr) / max(l, 1e-4); return c * m; }
  void main(){   // 4 bilinear taps over a 4x4 footprint, Karis-weighted so one white speck does not flare
    vec3 a = texture2D(tSrc, vUv + uTexel * vec2(-1.0, -1.0)).rgb, b = texture2D(tSrc, vUv + uTexel * vec2(1.0, -1.0)).rgb,
         c = texture2D(tSrc, vUv + uTexel * vec2(-1.0, 1.0)).rgb, d = texture2D(tSrc, vUv + uTexel * vec2(1.0, 1.0)).rgb;
    float wa = 1.0 / (1.0 + L(a)), wb = 1.0 / (1.0 + L(b)), wc = 1.0 / (1.0 + L(c)), wd = 1.0 / (1.0 + L(d));
    vec3 s = (a * wa + b * wb + c * wc + d * wd) / (wa + wb + wc + wd);
    gl_FragColor = vec4(soft(s), 1.0);
  }`;
const downFrag = /* glsl */`
  uniform sampler2D tSrc; uniform vec2 uTexel; varying vec2 vUv;
  void main(){ vec3 c = texture2D(tSrc, vUv).rgb * 4.0;
    c += texture2D(tSrc, vUv + uTexel * vec2(-1.0, -1.0)).rgb + texture2D(tSrc, vUv + uTexel * vec2(1.0, -1.0)).rgb
       + texture2D(tSrc, vUv + uTexel * vec2(-1.0, 1.0)).rgb + texture2D(tSrc, vUv + uTexel * vec2(1.0, 1.0)).rgb;
    gl_FragColor = vec4(c / 8.0, 1.0); }`;
const upFrag = /* glsl */`
  uniform sampler2D tSrc; uniform sampler2D tAdd; uniform vec2 uTexel; uniform float uMix; varying vec2 vUv;
  void main(){ vec3 c = vec3(0.0);
    c += texture2D(tSrc, vUv + uTexel * vec2(-1.0, 0.0)).rgb + texture2D(tSrc, vUv + uTexel * vec2(1.0, 0.0)).rgb
       + texture2D(tSrc, vUv + uTexel * vec2(0.0, -1.0)).rgb + texture2D(tSrc, vUv + uTexel * vec2(0.0, 1.0)).rgb;
    c += (texture2D(tSrc, vUv + uTexel * vec2(-1.0, -1.0)).rgb + texture2D(tSrc, vUv + uTexel * vec2(1.0, -1.0)).rgb
        + texture2D(tSrc, vUv + uTexel * vec2(-1.0, 1.0)).rgb + texture2D(tSrc, vUv + uTexel * vec2(1.0, 1.0)).rgb) * 0.5;
    c /= 6.0;
    gl_FragColor = vec4(c * uMix + texture2D(tAdd, vUv).rgb, 1.0); }`;
const adaptFrag = /* glsl */`
  uniform sampler2D tScene; uniform sampler2D tPrev; uniform float uK; uniform float uLod; uniform float uKey; uniform vec2 uLim; varying vec2 vUv;
  void main(){
    vec3 m = textureLod(tScene, vec2(0.5), uLod).rgb;
    float lum = max(dot(m, vec3(0.2126, 0.7152, 0.0722)), 0.02);
    float want = clamp(uKey / lum, uLim.x, uLim.y);
    float prev = texture2D(tPrev, vec2(0.5)).r;
    float k = want < prev ? uK * 2.5 : uK;                        // brightening the scene closes the iris quickly, a dark one opens slowly
    gl_FragColor = vec4(mix(prev, want, k), lum, 0.0, 1.0);
  }`;
const finalFrag = /* glsl */`
  uniform sampler2D tScene; uniform sampler2D tBloom; uniform sampler2D tAdapt; uniform vec2 uRes;
  uniform float uEV; uniform float uAdaptOn; uniform float uTone; uniform float uBloom; uniform float uVig; uniform float uSat; uniform float uContrast;
  uniform vec3 uLift; uniform vec3 uGain; uniform float uGradeOn; uniform float uDitherSeed; varying vec2 vUv;
  vec3 aces(vec3 x){ return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0); }
  void main(){
    vec3 c = texture2D(tScene, vUv).rgb;
    float ad = uAdaptOn > 0.5 ? texture2D(tAdapt, vec2(0.5)).r : 1.0;
    c += texture2D(tBloom, vUv).rgb * uBloom;
    float ex = exp2(uEV) * ad;
    vec3 lin = pow(max(c, 0.0), vec3(2.2)) * ex;
    vec3 tm = aces(lin);
    vec3 flat_ = clamp(lin, 0.0, 1.0);
    lin = mix(flat_, tm, uTone);                                  // filmic shoulder blended with the signed-off palette
    c = pow(lin, vec3(1.0 / 2.2));
    if (uGradeOn > 0.5) {
      c = c * uGain + uLift * (1.0 - c);
      float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
      c = mix(vec3(l), c, uSat);
      c = (c - 0.5) * uContrast + 0.5;
    }
    vec2 q = (vUv - 0.5) * vec2(uRes.x / uRes.y, 1.0);
    c *= 1.0 - uVig * smoothstep(0.35, 1.05, length(q));
    c += (fract(52.9829189 * fract(dot(gl_FragCoord.xy + uDitherSeed, vec2(0.06711056, 0.00583715)))) - 0.5) / 255.0;
    gl_FragColor = vec4(clamp(c, 0.0, 1.0), 1.0);
  }`;

// ---------------------------------------------------------------- the whole look
export function makeLook({ renderer, scene, camera, shared, atmo, touch = false } = {}) {
  const fx = atmo.fx;
  const size = new THREE.Vector2(), tmpV = new THREE.Vector3();
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); quad.frustumCulled = false;
  const qs = new THREE.Scene(); qs.add(quad); const qc = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const shadow = makeSunShadow({ renderer, shared, size: touch ? 1536 : 2048, radius: 9 });
  const focus = new THREE.Vector3(0.3, 0.6, 0);
  const refl = makeReflector(renderer, shared, { scale: touch ? 0.33 : 0.5 }); refl.every = touch ? 2 : 1;      // planar mirror for wet roads, water, polished floors, glass (reflect.js)
  const rtType = THREE.HalfFloatType;
  const mkRT = (w, h, mip = false) => new THREE.WebGLRenderTarget(w, h, { type: rtType, depthBuffer: false, generateMipmaps: mip, minFilter: mip ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter, magFilter: THREE.LinearFilter });
  let rtScene = null, down = [], up = [], lastW = 0, lastH = 0;
  const adaptRT = [0, 1].map(() => new THREE.WebGLRenderTarget(1, 1, { type: THREE.FloatType, depthBuffer: false }));
  let adaptIdx = 0, adaptInit = false, blackRT = null;
  const mat = (frag, uniforms) => new THREE.ShaderMaterial({ uniforms, vertexShader: VERT, fragmentShader: frag, depthTest: false, depthWrite: false });
  let compMat = null;
  const U = v => ({ value: v });
  // sky uniforms: one set, shared by the world sky (composite) and the window's sky texture
  const skyU = { uSunDir: U(new THREE.Vector3(0, 1, 0)), uMoonDir: U(new THREE.Vector3(0, 1, 0)), uSunCol: U(new THREE.Vector3(1, 0.9, 0.7)), uZenith: U(new THREE.Vector3()), uHorizon: U(new THREE.Vector3()),
    uStars: U(0), uSunBright: U(0), uCloud: U(0), uTime: shared.uTime, uDay: U(1), uRes: U(new THREE.Vector2(256, 256)) };
  const skyRT = new THREE.WebGLRenderTarget(256, 256, { depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
  const mSky = new THREE.ShaderMaterial({ uniforms: { ...skyU, uViewAz: U(0), uRainV: U(0) }, vertexShader: VERT, fragmentShader: skyViewFrag, depthTest: false, depthWrite: false });
  mSky.uniforms.uRes = U(new THREE.Vector2(256, 256)); mSky.extensions = { derivatives: true };
  let skyKey = '';
  const mPre = mat(preFrag, { tSrc: U(null), uTexel: U(new THREE.Vector2()), uThr: U(0.8), uKnee: U(0.25) });
  const mDown = mat(downFrag, { tSrc: U(null), uTexel: U(new THREE.Vector2()) });
  const mUp = mat(upFrag, { tSrc: U(null), tAdd: U(null), uTexel: U(new THREE.Vector2()), uMix: U(1) });
  const mAdapt = mat(adaptFrag, { tScene: U(null), tPrev: U(null), uK: U(0.1), uLod: U(8), uKey: U(0.34), uLim: U(new THREE.Vector2(0.78, 1.3)) });
  const mFinal = mat(finalFrag, {
    tScene: U(null), tBloom: U(null), tAdapt: U(null), uRes: U(new THREE.Vector2()), uEV: U(0), uAdaptOn: U(1), uTone: U(0.45), uBloom: U(0.5), uVig: U(0.16),
    uSat: U(1), uContrast: U(1), uLift: U(new THREE.Vector3()), uGain: U(new THREE.Vector3(1, 1, 1)), uGradeOn: U(1), uDitherSeed: U(0),
  });
  const pass = (m, target) => { quad.material = m; renderer.setRenderTarget(target); renderer.render(qs, qc); };

  function ensure(w, h) {
    if (w === lastW && h === lastH && rtScene) return;
    lastW = w; lastH = h;
    rtScene?.dispose(); down.forEach(t => t.dispose()); up.forEach(t => t.dispose());
    rtScene = mkRT(w, h, true); down = []; up = [];
    let cw = Math.max(2, w >> 1), ch = Math.max(2, h >> 1);
    for (let i = 0; i < 5; i++) { down.push(mkRT(cw, ch)); up.push(mkRT(cw, ch)); cw = Math.max(2, cw >> 1); ch = Math.max(2, ch >> 1); }
  }

  // ---- degrade governor (E2)
  const gov = { sum: 0, n: 0, best: 1, level: 0, calm: 0, slow: 0 };
  const LEVELS = ['full', 'fewer taps + mirror 1/2 rate', 'no-ao', 'no-bloom', 'shadow-1/2', 'mirror 1/3 size', 'no-mirror'];   // each level adds one cut
  function govern(raw) {
    if (raw > 0.25) return;
    gov.best = Math.min(gov.best * 1.0005, Math.max(raw, 1 / 240));   // a zero (skipped frame) must not pin the baseline
    gov.sum += raw; gov.n++;
    if (gov.sum < 2) return;
    const avg = gov.sum / gov.n, beat = Math.max(gov.best, 1 / 120); gov.sum = gov.n = 0;
    if (avg > beat * 1.45 && avg > 1 / 50) { gov.calm = 0; if (++gov.slow >= 2 && gov.level < LEVELS.length - 1) { gov.level++; gov.slow = 0; } }
    else { gov.slow = 0; if (avg < beat * 1.12 && ++gov.calm >= 6 && gov.level > 0) { gov.level--; gov.calm = 0; } }
    shadow.every = gov.level >= 4 ? 2 : 1;
    refl.every = (touch ? 2 : 1) * (gov.level >= 1 ? 2 : 1); refl.scale = (touch ? 0.33 : 0.5) * (gov.level >= 5 ? 0.66 : 1); refl.enabled = gov.level < 6;
  }
  const on = n => fx[n] && !(n === 'ao' && gov.level >= 2) && !(n === 'bloom' && gov.level >= 3);

  const interior = [], hid = new Map();   // interior groups we hid, with what they were
  const hooks = {
    depth: true,
    before(sc, cam) { const S = atmo.state;
      // the house is ~50 m behind the lane's far end but inside the far plane: outdoors its ~1,000 meshes would be drawn in every pass (fill, ink depth, hulls, shadow) for nothing
      { const out = fx.cull && atmo.outdoor > 0.5; for (const o of interior) { if (out) { if (!hid.has(o)) { hid.set(o, o.visible); o.visible = false; } } else if (hid.has(o)) { o.visible = hid.get(o); hid.delete(o); } } }
      shared.uMatFx.value = fx.mat ? 1 : 0; shared.uGlassFx.value = fx.glass ? 1 : 0;
      if (S && fx.refl) { refl.render(sc, cam, { outdoor: atmo.outdoor > 0.5 }); shared.uReflTexel.value.set(1 / refl.rt.width, 1 / refl.rt.height); } else shared.uReflOn.value = 0;
       if (S && fx.shadow) shadow.render(sc, focus, tmpV.set(...S.keyDir), atmo.shadowAmt, S.cloud * 0.8 + (1 - Math.min(1, S.elDeg / 25)) * 0.3); else shadow.enabled = shadow.enabled, shared.uShadowOn.value = 0; },
    present(ctx) {
      const S = atmo.state; if (!S) return false;
      const needComp = on('sky') || on('fog') || on('ao') || on('weather');
      const needPost = on('bloom') || on('grade') || on('exposure') || on('vignette');
      if (!needComp && !needPost) return false;
      const { rtF, rtK, mat: base, camera: cam } = ctx, W = ctx.size.x, H = ctx.size.y;
      if (!compMat) {
        compMat = new THREE.ShaderMaterial({
          uniforms: {
            ...skyU, ...base.uniforms, tDepth: U(null), uInvProj: U(new THREE.Matrix4()), uCamWorld: U(new THREE.Matrix4()), uNearFar: U(new THREE.Vector2()), uProjY: U(1),
            uFogCol: U(new THREE.Vector3()), uFogDens: U(0),
            uWinOn: U(1), uSkyOn: U(1), uFogOn: U(1), uAoOn: U(1), uAoK: U(2.6), uAoTaps: U(12), uAoCol: U(new THREE.Vector3(0.45, 0.46, 0.72)),
            uRain: U(0), uWet: U(0), uOutdoor: U(0), uFlash: U(0), uStorm: U(0), uReflOn: shared.uReflOn,
          },
          vertexShader: VERT, fragmentShader: compFx, depthTest: false, depthWrite: false,
        });
        compMat.extensions = { derivatives: true };
      }
      const u = compMat.uniforms;
      u.tFill.value = rtF.texture; u.tInk.value = rtK.texture; u.tDepth.value = rtF.depthTexture;
      u.uInvProj.value.copy(cam.projectionMatrixInverse); u.uCamWorld.value.copy(cam.matrixWorld);
      u.uNearFar.value.set(cam.near, cam.far); u.uProjY.value = H * 0.5 / Math.tan(cam.fov * Math.PI / 360);
      u.uFogCol.value.set(...S.fogCol); u.uFogDens.value = S.fogDens;
      u.uSkyOn.value = on('sky') ? 1 : 0; u.uWinOn.value = on('winlight') ? 1 : 0; u.uFogOn.value = on('fog') ? 1 : 0; u.uAoOn.value = on('ao') ? 1 : 0;
      const w = atmo.wx; u.uRain.value = on('weather') ? w.rain : 0; u.uWet.value = on('weather') ? w.wet : 0; u.uOutdoor.value = atmo.outdoor; u.uFlash.value = on('weather') ? atmo.flash : 0;
      u.uAoCol.value.set(0.42 + 0.1 * S.day, 0.44 + 0.1 * S.day, 0.7); u.uAoTaps.value = gov.level >= 1 ? 6 : 12; shared.uShadowTaps.value = gov.level >= 1 ? 7 : 12;

      if (!needPost) { quad.material = compMat; renderer.setRenderTarget(null); renderer.render(qs, qc); return true; }
      ensure(W, H);
      pass(compMat, rtScene);                                          // renderer's mipmap generation runs after this pass
      // bloom: bright things of the composed picture
      let bloomTex = null;
      if (on('bloom')) {
        const night = 1 - S.day;
        mPre.uniforms.tSrc.value = rtScene.texture; mPre.uniforms.uTexel.value.set(1 / W, 1 / H);
        mPre.uniforms.uThr.value = 0.74 + 0.22 * S.day; mPre.uniforms.uKnee.value = 0.22;
        pass(mPre, down[0]);
        for (let i = 1; i < down.length; i++) { mDown.uniforms.tSrc.value = down[i - 1].texture; mDown.uniforms.uTexel.value.set(1 / down[i - 1].width, 1 / down[i - 1].height); pass(mDown, down[i]); }
        let src = down[down.length - 1];
        for (let i = down.length - 2; i >= 0; i--) {
          mUp.uniforms.tSrc.value = src.texture; mUp.uniforms.tAdd.value = down[i].texture; mUp.uniforms.uTexel.value.set(1 / src.width, 1 / src.height); mUp.uniforms.uMix.value = 0.62;
          pass(mUp, up[i]); src = up[i];
        }
        bloomTex = src.texture;
        mFinal.uniforms.uBloom.value = 0.38 + 0.5 * night + 0.25 * atmo.flash;
      }
      if (!blackRT) { blackRT = mkRT(2, 2); renderer.setRenderTarget(blackRT); renderer.setClearColor(0x000000, 1); renderer.clear(); }
      // eye adaptation: a 1x1 ping-pong, steered by the picture's own mean
      const adaptOn = on('exposure');
      if (adaptOn) {
        const prev = adaptRT[adaptIdx], next = adaptRT[adaptIdx ^ 1];
        if (!adaptInit) { renderer.setRenderTarget(prev); renderer.setClearColor(0xffffff, 1); renderer.clear(); adaptInit = true; }
        mAdapt.uniforms.tScene.value = rtScene.texture; mAdapt.uniforms.tPrev.value = prev.texture;
        mAdapt.uniforms.uK.value = 1 - Math.exp(-(hooks.dt || 0.016) / (0.9 + 0.5 * 0)) ; mAdapt.uniforms.uLod.value = Math.max(0, Math.floor(Math.log2(Math.max(W, H))) - 1);
        pass(mAdapt, next); adaptIdx ^= 1;
        mFinal.uniforms.tAdapt.value = next.texture;
      }
      const F = mFinal.uniforms;
      F.tScene.value = rtScene.texture; F.tBloom.value = bloomTex || blackRT.texture; F.uRes.value.set(W, H);
      F.uAdaptOn.value = adaptOn ? 1 : 0;
      F.uEV.value = on('exposure') ? S.ev + atmo.exposureOffset(S) : 0;
      F.uTone.value = on('grade') ? 0.3 : 0;
      F.uGradeOn.value = on('grade') ? 1 : 0; F.uSat.value = S.sat; F.uContrast.value = S.contrast;
      F.uLift.value.set(...S.lift); F.uGain.value.set(...S.gain);
      F.uVig.value = on('vignette') ? 0.16 : 0; F.uDitherSeed.value = (shared.uBoil.value || 0) * 13.7;
      if (!on('bloom')) F.uBloom.value = 0;
      pass(mFinal, null);
      return true;
    },
  };

  return {
    hooks, shadow, focus, gov, fx, refl, interior, get comp() { return compMat; },
    sky: skyRT,
    update(dt, raw, playerPos) {
      hooks.dt = dt; govern(raw);
      focus.set(playerPos.x, 0.9, playerPos.z);
      const S = atmo.state; if (!S) return;
      skyU.uSunDir.value.set(...S.sunDir); skyU.uMoonDir.value.set(...S.moonDir);
      skyU.uSunCol.value.set(1.0, 0.92 - 0.25 * S.golden, 0.8 - 0.45 * S.golden);
      skyU.uZenith.value.set(...S.zenith); skyU.uHorizon.value.set(...S.horizon);
      shared.uSkyH.value.set(...S.horizon); shared.uSkyZ.value.set(...S.zenith); shared.uWetness.value = atmo.wx.wet * atmo.outdoor; shared.uRainK.value = atmo.wx.rain * atmo.outdoor;
      skyU.uStars.value = S.stars; skyU.uSunBright.value = S.sunBright; skyU.uCloud.value = S.cloud; skyU.uDay.value = S.day;
      // the window: re-render when the sky has moved on (every ~3 minutes of the day) or the weather has
      const key = `${Math.round(S.hour * 20)}|${Math.round(S.cloud * 20)}|${Math.round(atmo.wx.rain * 10)}|${atmo.fx.sky}`;
      if (key !== skyKey && atmo.fx.sky) {
        skyKey = key;
        const body = S.keyIsSun > 0.5 || S.elDeg > -6 ? S : null, tgt = body ? S.sunDir : S.moonDir;
        mSky.uniforms.uViewAz.value = Math.atan2(tgt[0], -tgt[2]) + 0.28;      // the body sits left of centre in the pane
        mSky.uniforms.uRainV.value = atmo.wx.rain;
        const prev = renderer.getRenderTarget(); pass(mSky, skyRT); renderer.setRenderTarget(prev);
      }
    },
  };
}
