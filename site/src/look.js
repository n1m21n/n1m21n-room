// "riso room" look: flat 2-band toon fills (fill plate) + boiling ink hulls (ink plate),
// composited like lib/riso.py Plates.compose: fill plate misregistered, uneven coverage, paper, grain.
import * as THREE from 'three';
import { hideUnseen, showAgain } from './world/cull.js';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { MAT_IDS, MAT_GLSL } from './world/materials.js';
import { waterGLSL, NEAR_TEX } from './world/water.js';
// plan 36 L5: the nearness-to-water map the caustics read (main.js fills it from world/water.js nearGrid)
export const WATER_NEAR_TEX = (() => { const t = new THREE.DataTexture(new Uint8Array(NEAR_TEX * NEAR_TEX), NEAR_TEX, NEAR_TEX, THREE.RedFormat, THREE.UnsignedByteType);
  t.minFilter = t.magFilter = THREE.LinearFilter; t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; t.needsUpdate = true; return t; })();
import { focalMM, PLAY_F, STRONG_F, FAR_FROM, RAMP, MAX_PX } from './world/lens.js';

export const INK_LAYER = 1;
export const CUT_LAYER = 2;                              // alpha cut-outs (2D sprites): colour in the fill pass, black mask in the ink pass
export const GLASS_LAYER = 3;                            // see-through panes: drawn in the fill pass only, so ink behind them still shows
export const NOCAST_LAYER = 4;                           // drawn like layer 0 but never casts a sun shadow (sky, sea, ground, decals)
export const shared = {
  uTime: { value: 0 },
  uWind: { value: new THREE.Vector4(0.8, 0.6, 0, 0) },   // plan 13 step 7: x, y the wind's direction on the ground (x, z), z its strength 0..1, w its clock (s)
  uBoil: { value: 0 },                                   // re-seeded on twos (12 fps)
  uKeyDir: { value: new THREE.Vector3(-0.55, 0.75, 0.45).normalize() },
  uLampPos: { value: new THREE.Vector3(3.5, 1.8, -1.0) },  // lamp shade
  uLamp: { value: 0 },                                   // shader pool off until the lamp station; floor decal carries it
  uShadeCol: { value: new THREE.Color('#140B52') },
  uWarm: { value: new THREE.Color('#FFD27A') },
  uSoft: { value: 0 },                                   // block L: 0 = one hard terminator, 1 = a soft three-step ramp
  uNight: { value: 0 },                                  // the city lane after dark (city.js): fills sink toward indigo; unlit glows stay
  uHome: { value: 0 },                                   // the share of townsfolk at home and awake this hour (open/main.js): that many fake rooms have someone in them
  uBlink: { value: 0 }, uLid: { value: null },
  // Block M (design/materials-light-PLAN.md): 0 = the drawn look as it was (the room); 1 = materials act on light:
  // relief from the marks, a highlight sized by roughness, sky in smooth and metal faces, wear. uGroundY: ground under the camera (grime line)
  uReal: { value: 0 }, uGroundY: { value: 0 },
  // open-world sunlight: the sun's direction and colour on lit faces, the sky's colour filling faces that look up.
  // Defaults are neutral (white sun, no sky fill) so the room keeps its look
  uSun: { value: new THREE.Vector3(0.3, 0.8, 0.3).normalize() }, uSunCol: { value: new THREE.Color(1, 1, 1) }, uSkyCol: { value: new THREE.Color(0.6, 0.75, 1) }, uHemi: { value: 0 },
  // distance haze (open world only): 0 everywhere else, so the room's look is unchanged
  // Block D sun shadow (makeSunShadow): depth from the sun over the near ring; 0 = off (the room)
  uShadow: { value: null }, uShadowM: { value: new THREE.Matrix4() }, uShadowOn: { value: 0 }, uShadowP: { value: new THREE.Vector4(1 / 2048, 40, 0, 0) },
  uBounce: { value: new THREE.Color(0, 0, 0) },
  // indoors the sun never reaches a face, so the room he is in gets its own fill (open/main.js): the box x0, z0, x1, z1 and how strong
  uInBox: { value: new THREE.Vector4() }, uInFill: { value: 0 },
  // Block N: the nearest night lights (open/lights.js picks them each frame). uLP xyz = position, w = reach (0 = off);
  // uLC rgb = colour times strength, w = cone (cos of the pool's edge below a street head; 0 = all round). uNL = how many
  uLP: { value: Array.from({ length: 16 }, () => new THREE.Vector4()) }, uLC: { value: Array.from({ length: 16 }, () => new THREE.Vector4()) }, uNL: { value: 0 }, uLampSh: { value: 1 },   // lamp shadows on (0 off: ?nolampsh and the low tier)
  // plan 36 L5 (world/water.js): the water near the eye as a nearness map (uWB = its x0, z0, 1 / size); uWater = count, surface
  // y, the sun on the water (0 at night, under cloud or with L5 off), rain
  tWaterNear: { value: WATER_NEAR_TEX }, uWater: { value: new THREE.Vector4(0, 0, 0, 0) }, uWB: { value: new THREE.Vector4(0, 0, 0, 0) }, uWBox: { value: new THREE.Vector4(0, 0, 0, 0) },
  // Block D contact darkening (makeContactMap): a top-down height map of the near ring; x, z centre, y half size, w on
  uHeight: { value: null }, uHeightP: { value: new THREE.Vector4(0, 0, 24, 0) }, uHeightY: { value: new THREE.Vector2(150, 300) },          // light bounced up off the ground onto faces that look down
  // plan 13 light probe (tests/light-probe.mjs): 0 = the picture; 1 = albedo (marks and wear, no light), 2 = sun visibility
  // (terminator x cast shadow), 3 = normal, 4 = distance to the eye (r: / 400 m, g: the fraction of 4 m, for cm steps), 5 = probe gain / 2. Measures only, never set in play
  uDbg: { value: 0 },
  // plan 13 step 1 bounce probes (open/probes.js fills them): A = L1 luminance x valid, B = colour x valid, valid in B.a;
  // P x spacing, y 1/(spacing*32), z 1/(spacing*8), w on (0 = off, the room scene and every other page); C centre + radius
  uPrA: { value: null }, uPrB: { value: null }, uPrP: { value: new THREE.Vector4(2, 1 / 64, 1 / 16, 0) }, uPrC: { value: new THREE.Vector4(0, 0, 0, 24) },
  uPrY: { value: new THREE.Vector2(-1e4, 1e4) }, uPrRef: { value: new THREE.Vector4(1, 0, 0, 0) }, uPrRefT: { value: new THREE.Vector3(1, 1, 1) },
  uHaze: { value: 0 },
  // plan 13 air: x extinction per metre (blue; red and green scatter less), y height-fog density at uAirY, z its falloff per
  // metre up, w on (0 indoors); uAirSun the sun's colour seen through the air (the sky's glow, so far faces meet the sky)
  uAir: { value: new THREE.Vector4(0, 0, 0.2, 0) },
  uWet: { value: 0 }, uSurf: { value: 1 }, uRefl: { value: 1 },   // plan 13 step 4: how wet the open world is (main.js weather: rain wets in ~40 s, dries in 4 min); step 6 reflections (?norefl)
  uAirKeep: { value: 0.25 }, uAirY: { value: 0 }, uAirSun: { value: new THREE.Color(0, 0, 0) }, uHazeCol: { value: new THREE.Color('#F7D3C8') }, uHazeNear: { value: 60 }, uHazeFar: { value: 220 }, uCam: { value: new THREE.Vector3() },            // defaults: a face (man.js, crowd.js) brings its own pair
};

// skinning chunks are no-ops on plain meshes (USE_SKINNING is defined only for SkinnedMesh)
// plan 13 step 7, one wind field: everything that sways reads it (leaves and crops in their vertex shaders through the
// per-vertex aSway the bake writes, their ink and shadow passes the same way, cloth and bunting on the CPU through
// WIND.at), so a gust front crosses a field, a tree and the laundry line at the same moment. Gusts are long waves that
// travel downwind; a faster flutter rides on top. aSway is metres per unit of wind (0 = does not move)
export const WIND = { dir: [0.8, 0.6], s: 0, t: 0,
  at(x, z) { const a = x * this.dir[0] + z * this.dir[1], t = this.t; return 0.55 + 0.45 * Math.sin(a * 0.12 - t * 1.1) * Math.sin(a * 0.05 - t * 0.43 + 1.7); } };
export const windGLSL = /* glsl */`
  uniform vec4 uWind;
  vec3 windOffset(vec3 w){
    if (uWind.z <= 0.0) return vec3(0.0);
    vec2 d = uWind.xy; float t = uWind.w, a = dot(w.xz, d);
    float g = 0.55 + 0.45 * sin(a * 0.12 - t * 1.1) * sin(a * 0.05 - t * 0.43 + 1.7);
    float f = sin(t * 2.3 + w.x * 0.9 + w.z * 0.7) * 0.22 + sin(t * 4.7 + w.y * 2.1 + w.x * 1.3) * 0.08;
    float k = (g + f * (0.5 + g)) * uWind.z;
    return vec3(d.x * k - d.y * f * 0.4 * uWind.z, -0.12 * abs(k), d.y * k + d.x * f * 0.4 * uWind.z);
  }`;
// a depth-only material (ink plate, sun shadow) that moves with the wind like the fills it stands in for
function windy(m) {
  m.onBeforeCompile = sh => {
    sh.uniforms.uWind = shared.uWind;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float aSway;\n' + windGLSL)
      .replace('#include <project_vertex>', `vec4 mvPosition = vec4(transformed, 1.0);
      #ifdef USE_INSTANCING
        mvPosition = instanceMatrix * mvPosition;
      #endif
      vec4 wq = modelMatrix * mvPosition; wq.xyz += windOffset(wq.xyz) * aSway;
      mvPosition = viewMatrix * wq; gl_Position = projectionMatrix * mvPosition;`);
  };
  m.customProgramCacheKey = () => 'windy';
  return m;
}
export const toonVert = /* glsl */`
  #include <common>
  #include <skinning_pars_vertex>
  varying vec3 vN; varying vec3 vW; varying vec2 vUv; varying vec3 vRest; varying vec3 vON; varying float vCy;
  attribute float aSway;
  ${windGLSL}
  void main(){
    vUv = uv; vRest = position; vON = normal;          // rest-pose position: cloth patterns stick to the body
    #include <beginnormal_vertex>
    #include <skinbase_vertex>
    #include <skinnormal_vertex>
    #include <begin_vertex>
    #include <skinning_vertex>
    #ifdef USE_INSTANCING
      transformed = (instanceMatrix * vec4(transformed, 1.0)).xyz; objectNormal = mat3(instanceMatrix) * objectNormal;   // plan 21 A4: instanced plants (world/plantinst.js)
    #endif
    vec4 w = modelMatrix * vec4(transformed,1.0);
    w.xyz += windOffset(w.xyz) * aSway;
    vW = w.xyz; vCy = w.y; vN = normalize(mat3(modelMatrix) * objectNormal);
    gl_Position = projectionMatrix * viewMatrix * w;
  }`;

// ---------- material marks: how each thing is made, drawn as flat riso marks in its own colour (object space, so they
// stay put on the object; anti-aliased with fwidth and faded out where they would get denser than the pixels)
export const MATS = MAT_IDS;   // world/materials.js: the one registry (ids 1-13 are the room's marks, 14+ the open world's)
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
  ${MAT_GLSL}
  vec2 wallUV(vec3 p, vec3 n){ vec3 a = abs(n); return a.y > a.x && a.y > a.z ? p.xz : a.x > a.z ? p.zy : p.xy; }   // (along, up) on walls, plan on floors
  // bond joints: 1 on a joint of half-width w (metres) between units of size sz, rows staggered by stag; id = which unit
  float joint(vec2 q, vec2 sz, float stag, float w, out vec2 id){
    float row = floor(q.y / sz.y), x = q.x / sz.x + mod(row, 2.0) * stag; id = vec2(floor(x), row);
    vec2 f = vec2(fract(x) * sz.x, fract(q.y / sz.y) * sz.y); float d = min(min(f.x, sz.x - f.x), min(f.y, sz.y - f.y));
    float aa = length(fwidth(q)); return (1.0 - smoothstep(w - aa, w + aa, d)) * (1.0 - smoothstep(0.012, 0.03, aa)); }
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
      b *= 0.93 + 0.14 * n3(p * 0.7);                 // broad weathered patches, a wall is never one flat tone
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
    } else if (m == 14) {                           // concrete: pores, form-board seams every 0.3 m, damp blotches
      b = mix(b, dark, dots(p * 70.0, 0.965) * 0.55 * k);
      b = mix(b, mix(b, dark, 0.6), smoothstep(0.55, 0.78, n3(p * 1.3)) * 0.4 * k);
      b = mix(b, dark, ln(p.y * 3.33, 0.025) * 0.3 * k);
    } else if (m == 15) {                           // asphalt: light and dark aggregate, oil and patch blotches
      b = mix(b, lite * 1.25 + 0.04, dots(p * 150.0, 0.92) * 0.55 * k);
      b = mix(b, b * 0.6, dots(p * 95.0 + 5.0, 0.9) * 0.45 * k);
      b = mix(b, b * 0.75, smoothstep(0.62, 0.8, n3(p * 0.55)) * 0.4 * k);
    } else if (m == 16 || m == 17) {                // brick (stretcher bond 225 x 75 + 10 mm mortar) / paving (400 mm slabs, 6 mm joints)
      vec2 q = wallUV(p, n), id;
      float j = m == 16 ? joint(q, vec2(0.235, 0.085), 0.5, 0.005, id) : joint(q, vec2(0.4, 0.4), 0.0, 0.003, id);
      b *= 0.86 + 0.28 * th(vec3(id, float(m)));                                     // each brick / slab its own firing
      b = mix(b, b * 0.8, dots(p * 120.0, 0.94) * 0.5 * k);
      b = mix(b, m == 16 ? vec3(0.6, 0.57, 0.52) : b * 0.45, j * k);
    } else if (m == 18) {                           // stone: grains of three tones
      b = mix(b, lite * 1.1, dots(p * 120.0, 0.9) * 0.5 * k);
      b = mix(b, b * 0.55, dots(p * 80.0 + 3.0, 0.88) * 0.5 * k);
      b = mix(b, dark, smoothstep(0.6, 0.72, n3(p * 3.0)) * 0.3 * k);
    } else if (m == 20 || m == 22) {                // rubber: faint scuffs / soil: clods
      float s = m == 22 ? 1.0 : 0.35;
      b = mix(b, b * 0.6, dots(p * 60.0, 0.85) * 0.6 * s * k);
      b = mix(b, lite, dots(p * 35.0 + 7.0, 0.93) * 0.5 * s * k);
    } else if (m == 21) {                           // bark: furrows running up the trunk
      float a = atan(p.x, p.z) * 9.0 + n3(p * vec3(6.0, 1.2, 6.0)) * 2.5;
      b = mix(b, b * 0.5, ln(a / 6.2832 * 6.0, 0.16) * 0.8 * k);
      b = mix(b, lite, dots(p * vec3(40.0, 8.0, 40.0), 0.95) * 0.4 * k);
    } else if (m == 23) {                           // galvanised corrugated sheet: 76 mm pitch ridges, spangle, rust runs
      float r = sin(o.x * 82.7);
      b = mix(b, r > 0.0 ? lite : dark, abs(r) * 0.45 * k);
      b = mix(b, vec3(0.42, 0.2, 0.08), smoothstep(0.66, 0.82, n3(p * vec3(2.5, 0.5, 2.5))) * 0.7 * uMatAmt);
    } else if (m == 24) {                           // painted steel: chips and edges show bare metal, a little rust
      // plan 23 A2: chips were 1 in 7 texels of pale grey and read as white mould on cars and containers. Real wear is rare,
      // small and dark (primer, then rust), and the paint around it is dulled: a low-frequency fade, then sparse dark chips
      b = mix(b, b * 0.86 + vec3(0.02), smoothstep(0.45, 0.75, n3(p * 1.3)) * 0.5 * k);
      float ch = smoothstep(0.91, 0.93, n3(p * 16.0)) * smoothstep(0.5, 0.7, n3(p * 2.1));
      b = mix(b, mix(b * 0.45, vec3(0.3, 0.17, 0.09), smoothstep(0.6, 0.85, n3(p * 40.0))), ch * k);
    } else if (m == 25) {                           // water: ripple glints
      b = mix(b, lite * 1.2, ln(n3(p * vec3(1.5, 0.0, 1.5) + uTime * 0.2) * 9.0, 0.05) * 0.5 * k);
    } else if (m == 26) {                           // paper: fibres
      b = mix(b, dark, dots(p * 200.0, 0.97) * 0.3 * k);
    }

    return b;
  }`;

// cut-away fade (player.js cutWall): a screen-door dither, 0 = solid, 1 = gone. Fill and ink hull share the pattern, so a
// wall thins out as one piece and never changes height. Every material that runs these shaders must carry uCut (a shared
// program keeps the last value it was given)
const cutGLSL = /* glsl */`
  uniform float uCut; uniform float uStub; varying float vCy;   // uStub: a cut wall keeps its lowest part (below this height) as a stub; 0 = the whole thing goes (a missing uniform reads 0)
  float bayer2(vec2 a){ a = floor(a); return fract(dot(a, vec2(0.5, a.y * 0.75))); }
  // a negative uCut is the other half of the same pattern (plan 26 D3: a chunk swap cross-fades, old -c and new 1-c, so
  // between them every pixel is drawn once)
  bool cut(){ if (uCut == 0.0 || vCy <= uStub) return false; vec2 p = gl_FragCoord.xy;   // 8x8 ordered dither, thresholds 0 .. 63/64
    float d = bayer2(p * 0.25) * 0.0625 + bayer2(p * 0.5) * 0.25 + bayer2(p); return uCut > 0.0 ? d < uCut : d >= -uCut; }`;
// objects mid-fade: the ink plate's depth-only pass skips them once they are mostly gone, so his ink shows through
export const fading = new Set();

export const toonFrag = /* glsl */`
  uniform vec3 uColor; uniform sampler2D uMap; uniform float uHasMap; uniform float uUnlit;
  uniform sampler2D uLid; uniform float uBlink;   // the face only (man.js): the closed-lid band of face-sleep over the eyes
  uniform vec3 uKeyDir; uniform vec3 uLampPos; uniform float uLamp; uniform vec3 uShadeCol; uniform vec3 uWarm; uniform float uNight; uniform float uSoft;
  uniform vec3 uSunCol; uniform vec3 uSkyCol; uniform float uHemi;
  uniform float uHaze; uniform vec3 uHazeCol; uniform float uHazeNear; uniform float uHazeFar; uniform vec3 uCam;
  uniform float uWet; uniform float uSurf; uniform float uRefl; uniform vec4 uAir; uniform float uAirKeep; uniform float uAirY; uniform vec3 uAirSun; uniform vec3 uSun;
  uniform float uShadeAmt; uniform float uRestUV; uniform vec2 uRestScale;
  uniform float uMat; uniform float uMatAxis; uniform float uMatScale; uniform float uMatAmt;
  uniform float uReal; uniform float uGroundY; uniform float uTime;
  uniform float uDbg;
  uniform highp sampler3D uPrA; uniform highp sampler3D uPrB; uniform vec4 uPrP; uniform vec4 uPrC; uniform vec2 uPrY; uniform vec4 uPrRef; uniform vec3 uPrRefT;
  uniform sampler2D uShadow; uniform mat4 uShadowM; uniform float uShadowOn; uniform vec4 uShadowP; uniform vec3 uBounce;
  uniform vec4 uInBox; uniform float uInFill;
  uniform sampler2D uHeight; uniform vec4 uHeightP; uniform vec2 uHeightY;
  uniform vec4 uLP[16]; uniform vec4 uLC[16]; uniform int uNL; uniform float uLampSh;
  #define LAMP_SH 4
  ${waterGLSL}
  // Block N lamps: inverse-square from a 2 m core, windowed to zero at the reach; a street head only lights the cone
  // below it, so it leaves a pool on the ground and lit faces near it. The nearest LAMP_SH lamps cast shadows: the ray
  // to the lamp is marched over the contact height map (the near 48 m, people and posts included, redrawn every few
  // frames), so a walker, a stall or a bench leaves a shadow in the pool, pointing away from the lamp
  float lampShade(vec3 w, vec3 n, vec3 P){
    if (uHeightP.w <= 0.0 || uLampSh <= 0.0) return 1.0;
    vec3 o = w + n * 0.08; vec2 d = P.xz - o.xz; float dl = length(d);
    if (dl < 0.3) return 1.0;                                                    // straight under the head: nothing between
    float sh = 0.0;
    for (int k = 1; k <= 6; k++) {
      float t = float(k) / 8.0; vec3 p = mix(o, P, t);
      if (dl * (1.0 - t) < 0.7 || dl * t < 0.12) continue;                      // the lamp's own pole and arm; the face itself
      vec2 uv = (p.xz - uHeightP.xy) / (2.0 * uHeightP.z) + 0.5; uv.y = 1.0 - uv.y;
      if (uv.x < 0.0 || uv.y < 0.0 || uv.x > 1.0 || uv.y > 1.0) break;
      float hy = uHeightY.x - texture2D(uHeight, uv).r * uHeightY.y;
      sh = max(sh, smoothstep(0.02, 0.14, hy - p.y));
    }
    vec2 e = abs(w.xz - uHeightP.xy) / uHeightP.z;
    return 1.0 - sh * 0.86 * uLampSh * (1.0 - smoothstep(0.8, 0.97, max(e.x, e.y)));
  }
  vec3 lamps(vec3 w, vec3 n){
    vec3 acc = vec3(0.0);
    for (int i = 0; i < 16; i++) {
      if (i >= uNL) break;
      vec4 P = uLP[i], C = uLC[i];
      vec3 L = P.xyz - w; float d2 = max(dot(L, L), 1e-4); L *= inversesqrt(d2);
      float q = d2 / (P.w * P.w), win = clamp(1.0 - q * q, 0.0, 1.0);
      float ndl = clamp((dot(n, L) + 0.2) / 1.2, 0.0, 1.0);
      float cone = C.w > 0.0 ? smoothstep(C.w - 0.35, C.w, L.y) : 1.0;
      vec3 add = C.rgb * (win * win / (1.0 + d2 * 0.25)) * ndl * cone;
      if (i < LAMP_SH && dot(add, vec3(1.0)) > 0.006) add *= lampShade(w, n, P.xyz);
      acc += add;
    }
    return acc;
  }
  // plan 13 step 6, reflections A: each lamp mirrored in a smooth face as a lobe around the mirror ray R. On wet ground the
  // lobe is long in elevation and narrow across (the vertical streak of a lamp on a wet road: ripples tilt the mirror up and
  // down far more than sideways); on glass (stretch 0) it stays a small round glint
  vec3 lampRefl(vec3 w, vec3 n, vec3 R, float rough, float stretch){
    vec3 acc = vec3(0.0), b = cross(n, R); float bl = length(b); b = bl > 1e-4 ? b / bl : vec3(1.0, 0.0, 0.0);
    float sw = 0.012 + rough * 0.08, sh = mix(sw, 0.12 + rough * 0.5, stretch);
    for (int i = 0; i < 16; i++) {
      if (i >= uNL) break;
      vec4 P = uLP[i], C = uLC[i];
      vec3 L = P.xyz - w; float d2 = max(dot(L, L), 1e-4); L *= inversesqrt(d2);
      float da = dot(L, b) / sw, de = (dot(L, n) - dot(R, n)) / sh;
      acc += C.rgb * 1.6 * exp(-da * da - de * de) * clamp(1.0 - d2 / (9.0 * P.w * P.w), 0.0, 1.0);
    }
    return acc;
  }
  // contact: how much of the near hemisphere is filled by things standing taller than this point (top-down height map),
  // sampled on a small ring pushed out along the normal, so a face never darkens itself. 1 = open, down to ~0.45 at a foot
  // metres of something standing over this point on the height map (0 = open sky: rain falls here, dust is walked off)
  float coverAbove(vec3 w){
    if (uHeightP.w <= 0.0) return 0.0;
    vec2 uv = (w.xz - uHeightP.xy) / (2.0 * uHeightP.z) + 0.5; uv.y = 1.0 - uv.y;
    if (uv.x < 0.0 || uv.y < 0.0 || uv.x > 1.0 || uv.y > 1.0) return 0.0;
    return max(uHeightY.x - texture2D(uHeight, uv).r * uHeightY.y - w.y - 0.05, 0.0);
  }
  float contact(vec3 w, vec3 n){
    if (uHeightP.w <= 0.0) return 1.0;
    vec2 c = w.xz + n.xz * 0.28; float o = 0.0;
    for (int i = 0; i < 6; i++) { float a = float(i) * 1.0472 + 0.5; vec2 p = c + vec2(cos(a), sin(a)) * 0.32;
      vec2 uv = (p - uHeightP.xy) / (2.0 * uHeightP.z) + 0.5; uv.y = 1.0 - uv.y;
      float hy = uHeightY.x - texture2D(uHeight, uv).r * uHeightY.y;          // top of whatever stands there
      o += smoothstep(0.04, 0.5, hy - w.y) * (1.0 - smoothstep(0.6, 1.6, hy - w.y) * 0.5); }
    vec2 e = abs(w.xz - uHeightP.xy) / uHeightP.z;
    return 1.0 - o / 6.0 * 0.55 * uHeightP.w * (1.0 - smoothstep(0.7, 0.95, max(e.x, e.y)));
  }
  varying vec3 vN; varying vec3 vW; varying vec2 vUv; varying vec3 vRest; varying vec3 vON;
  ${matGLSL}
  // plan 20 T8, a fake room behind a lit window (world/fakerooms.js): the pane's uv is metres, u = cell * 16 + 8 + across
  // the pane from its middle, v = up from the room's floor. The view ray goes on into a 4 x 3 x 4 m box behind the glass;
  // where it hits is looked up in the cell's straight-in picture (the lab's &fake=1, taken ZC = 2 m outside the opening),
  // so the room shifts as he walks past
  // v carries the pane's own number above 10 m (fakerooms.js fakePane: v + 10 x who): which pane may have someone in it
  // (the share uHome, from the town's day), and where they stand and pace
  uniform float uRoom; uniform float uHome;
  float roomWho;                                      // set by roomUV: how much of this pixel is a person in the room (0..1)
  float hsh(float a){ return fract(sin(a * 91.3458) * 47453.5453); }
  vec2 roomUV(vec2 q, vec3 w, vec3 n){
    float cell = floor(q.x / 16.0), who = floor(q.y / 10.0); vec2 p = vec2(q.x - cell * 16.0 - 8.0, q.y - who * 10.0);
    vec3 N = normalize(vec3(n.x, 0.0, n.z)), T = vec3(N.z, 0.0, -N.x), v = normalize(w - cameraPosition);
    vec3 d = vec3(dot(v, T), v.y, max(-dot(v, N), 1e-3));
    float tx = ((d.x > 0.0 ? 2.0 : -2.0) - p.x) / (abs(d.x) > 1e-4 ? d.x : 1e-4);
    float ty = ((d.y > 0.0 ? 3.0 : 0.0) - p.y) / (abs(d.y) > 1e-4 ? d.y : 1e-4);
    float t = min(min(max(tx, 0.0), max(ty, 0.0)), 4.0 / d.z);
    roomWho = 0.0;
    float k = who + cell * 0.37;
    if (who > 0.5 && hsh(k) < uHome) {
      // a person standing on a card across the room, facing the glass: the ray meets it before the far wall or not at all.
      // Head, shoulders and body, legs; they pace across the room slowly, each at their own speed
      float zd = 1.3 + 1.4 * hsh(k + 1.0), H = 1.5 + 0.28 * hsh(k + 2.0);
      float px = -1.1 + 2.2 * hsh(k + 3.0) + 0.7 * sin(uTime * (0.04 + 0.07 * hsh(k + 4.0)) + 6.283 * hsh(k + 5.0));
      float tc = zd / d.z;
      if (tc < t) {
        vec2 c = vec2(p.x + d.x * tc - px, p.y + d.y * tc);
        float head = length(c - vec2(0.0, H - 0.12)) - 0.11;
        vec2 bq = abs(c - vec2(0.0, (H - 0.25 + 0.82) * 0.5)) - vec2(0.15, (H - 0.25 - 0.82) * 0.5);
        float body = length(max(bq, 0.0)) + min(max(bq.x, bq.y), 0.0) - 0.07;
        vec2 lq = abs(c - vec2(0.0, 0.43)) - vec2(0.13, 0.43);
        float legs = length(max(lq, 0.0)) + min(max(lq.x, lq.y), 0.0);
        float sd = min(head, min(body, legs)), aa = max(length(fwidth(c)), 1e-3);
        roomWho = 1.0 - smoothstep(-aa, aa, sd);
      }
    }
    vec3 h = vec3(p, 0.0) + d * t; float s = 2.0 / (2.0 + h.z);
    vec2 iu = clamp(vec2(0.5 + 0.25 * h.x * s, 0.5 + (h.y - 1.5) / 3.0 * s), 0.004, 0.996);
    return vec2((mod(cell, 8.0) + iu.x) / 8.0, 1.0 - (floor(cell / 8.0) + 1.0 - iu.y) / 4.0);
  }
  // plan 13 bounce: light here (from the probe grid, sampled half a cell out along the normal so a face reads the air in
  // front of it) over light on open ground at this hour. 1 = as before; above 1 near sunlit walls, below in corners
  // plan 13 air (one function for every face, and the sky's own glow): light from the face dies along the ray per channel
  // (blue first: far things go blue-grey before they go pale), the air adds the horizon colour plus the sun's glow when
  // looking toward it; height fog is denser low down (valleys, the sea front, mornings) and is integrated along the ray.
  // The old far wall stays on top: by uHazeFar everything is the horizon, so the edge of the built ring never shows
  vec3 air(vec3 c, vec3 w){
    vec3 v = w - uCam; float d = length(v), dy = v.y;
    float k = uAir.z, h0 = uCam.y - uAirY;
    float fog = uAir.y * exp(-k * h0) * (abs(k * dy) > 1e-3 ? (1.0 - exp(-k * dy)) / (k * dy) : 1.0) * d;
    vec3 T = exp(-(d * uAir.x * vec3(0.5, 0.72, 1.0) + fog) * uAir.w);
    float s = max(dot(v / max(d, 1e-3), normalize(uSun)), 0.0);
    vec3 inC = uHazeCol + uAirSun * (pow(s, 24.0) * 0.35 + pow(s, 6.0) * 0.12);
    // owner pick 2026-12-06: far things never vanish into the haze; at least uAirKeep of their own light stays (a faint
    // shape), handed back to the haze only near the edge of the built ring, which must still not show
    float wall = uHaze * smoothstep(uHazeNear, uHazeFar, d), keep = uAirKeep * (1.0 - smoothstep(uHazeFar * 0.72, uHazeFar, d));
    vec3 Tt = max(T * (1.0 - wall), vec3(keep));
    return c * Tt + mix(inC, uHazeCol, wall) * (1.0 - Tt);
  }
  vec3 probeGain(vec3 w, vec3 n){
    if (uPrP.w <= 0.0) return vec3(1.0);
    vec3 p = w + n * uPrP.x * 0.5;
    vec3 uvw = vec3(p.x * uPrP.y, p.y * uPrP.z, p.z * uPrP.y);
    vec4 a = texture(uPrA, uvw), b = texture(uPrB, uvw);
    float V = b.a; if (V < 0.03) return vec3(1.0);
    float E = max(a.x + 0.6667 * dot(a.yzw, n), 0.0) / V, Er = max(uPrRef.x + 0.6667 * dot(uPrRef.yzw, n), 1e-3);
    vec3 g = clamp(pow(max(E / Er * (b.rgb / V) / uPrRefT, vec3(0.01)), vec3(0.8)), 0.3, 1.8);   // a little compressed: drawn, not metered
    float hs = uPrP.x * 0.5, f = (1.0 - smoothstep(uPrC.w - 6.0, uPrC.w, distance(p.xz, uPrC.xz))) * smoothstep(uPrY.x - hs, uPrY.x + hs, p.y) * (1.0 - smoothstep(uPrY.y - hs, uPrY.y + hs, p.y));
    return mix(vec3(1.0), g, f * smoothstep(0.15, 0.5, V) * uPrP.w);
  }
  const vec2 SPIRAL[16] = vec2[16](vec2(0.1768, 0.0000), vec2(-0.2258, 0.2068), vec2(0.0346, -0.3938), vec2(0.2846, 0.3712), vec2(-0.5222, -0.0924), vec2(0.4947, -0.3147), vec2(-0.1655, 0.6155), vec2(-0.3156, -0.6076), vec2(0.6846, 0.2500), vec2(-0.7122, 0.2940), vec2(0.3433, -0.7337), vec2(0.2538, 0.8089), vec2(-0.7648, -0.4432), vec2(0.8971, -0.1973), vec2(-0.5475, 0.7788), vec2(-0.1265, -0.9761));   // golden-angle disc, radius 1
  // 1 = in the sun, 0 = in a cast shadow. Normal offset against acne; fades out toward the map's edge (no hard line where
  // the near ring ends). Plan 13 step 3, contact hardening (PCSS): a blocker search finds how far above the ground the
  // caster is, and the edge widens with that gap as under a real sun (sharp at a foot, soft at a roof's edge); the taps
  // spin by the shadow texel (stable in the world, so it never crawls as the camera moves). uShadowP.w = map depth x
  // the sun's spread (0: the old fixed 3x3 filter, wider with distance)
  float sunShadow(vec3 w, vec3 n, float key){
    if (uShadowOn <= 0.0 || key <= 0.0) return 1.0;
    float dc = distance(w, uCam), tx = uShadowP.x;
    vec4 s = uShadowM * vec4(w + n * uShadowP.y * tx * mix(1.5, 3.0, 1.0 - key), 1.0);
    vec3 q = s.xyz * 0.5 + 0.5;
    float e = max(abs(q.x - 0.5), abs(q.y - 0.5)) * 2.0, fade = 1.0 - smoothstep(0.75, 0.98, e);
    if (fade <= 0.0 || q.z >= 1.0) return 1.0;
    float z = q.z - 0.0004, sh = 0.0, far = smoothstep(4.0, 45.0, dc);
    if (uShadowP.w <= 0.0) {
      float r = tx * mix(0.9, 2.2, far) * (1.0 + uShadowP.z);
      for (int i = -1; i <= 1; i++) for (int j = -1; j <= 1; j++) sh += step(z, texture2D(uShadow, q.xy + vec2(float(i), float(j)) * r).r);
      return mix(1.0, smoothstep(0.1, 0.9, sh / 9.0), fade * uShadowOn);
    }
    vec2 tc = floor(q.xy / tx);
    float a0 = 6.2832 * fract(52.9829 * fract(dot(tc, vec2(0.06711, 0.00584)))), bz = 0.0, bn = 0.0;
    mat2 R = mat2(cos(a0), sin(a0), -sin(a0), cos(a0));
    for (int i = 0; i < 8; i++) {                  // blocker search, 12 texels round
      float dz = texture2D(uShadow, q.xy + R * SPIRAL[i * 2 + 1] * (12.0 * tx)).r;
      if (dz < z) { bz += dz; bn += 1.0; }
    }
    if (bn < 0.5) return 1.0;
    float pen = (z - bz / bn) * uShadowP.w * tx / uShadowP.y;          // the edge's half-width on the map: gap x spread
    if (bn > 7.5 && pen < 10.0 * tx) return mix(1.0, 0.0, fade * uShadowOn);   // deep in the shadow: every tap blocked
    float r = clamp(pen, tx * mix(0.7, 2.0, far), tx * 16.0) * (1.0 + uShadowP.z);
    for (int i = 0; i < 16; i++) sh += step(z, texture2D(uShadow, q.xy + R * SPIRAL[i] * r).r);
    return mix(1.0, smoothstep(0.1, 0.9, sh / 16.0), fade * uShadowOn);
  }
  ${cutGLSL}
  void main(){
    if (cut()) discard;
    vec3 base = uColor;
    vec2 uv = vUv;
    if (uRestUV > 0.5) uv = vec2(atan(vRest.x, vRest.z) / 6.2832 + 0.5, vRest.y) * uRestScale;   // cylindrical, rest pose
    if (uRoom > 0.5) uv = roomUV(vUv, vW, vN);
    if (uHasMap > 0.5) base = texture2D(uMap, uv).rgb;
    if (uRoom > 0.5) base = mix(base, base * 0.16 + vec3(0.035, 0.025, 0.03), roomWho * 0.92);   // someone between the glass and the room's lamp: dark against it
    if (uRoom > 1.5) {                                // by day (room 2): the room dim behind the glass, the sky on it at a slant
      float fr = 0.25 + 0.6 * pow(1.0 - abs(dot(normalize(vW - cameraPosition), normalize(vN))), 2.0);
      base = mix(base * vec3(0.5, 0.54, 0.62), vec3(0.81, 0.89, 0.97), fr);
    } else if (uRoom > 0.5) base = base * vec3(1.28, 1.1, 0.78) + vec3(0.05, 0.03, 0.0);   // lamp-lit at night, warm
    if (uBlink > 0.5 && uv.y > 0.392 && uv.y < 0.5) base = texture2D(uLid, uv).rgb;
    if (uUnlit > 0.5 && int(uMat + 0.5) == 34) base *= mix(vec3(1.0), vec3(0.13, 0.17, 0.3), uNight / 0.72);   // daypane: the night sky out of a window
    if (uUnlit > 0.5) { gl_FragColor = vec4(uDbg > 0.5 ? (uDbg < 1.5 ? base : uDbg < 2.5 ? vec3(1.0) : uDbg < 3.5 ? normalize(vN) * 0.5 + 0.5 : vec3(min(distance(vW, uCam) / 400.0, 1.0), fract(distance(vW, uCam) / 4.0), 0.0)) : air(base * (1.0 + 0.5 * uNight * uRefl * smoothstep(0.6, 0.85, dot(base, vec3(0.2126, 0.7152, 0.0722)))), vW), 1.0); return; }   // plan 26 D2: after dark a light (a bright, pale glow: tube, lit window) is brighter than paper, so it blooms; a painted sign does not
    float lum0 = dot(base, vec3(0.3, 0.59, 0.11));
    // a mapped brick / paving face already draws its own bond: the marks would lay a second grid over it
    int mi = int(uMat + 0.5);
    if (uMat > 0.5 && !(uHasMap > 0.5 && (mi == 16 || mi == 17))) base = material(base, vRest * uMatScale, normalize(vON));
    float lumM = dot(base, vec3(0.3, 0.59, 0.11)) - lum0 + uHasMap * lum0 * 0.6;   // relief height: marks, and a map's own tones
    vec3 n = normalize(vN), nb = n;
    float wetR = 0.0;                                // how much of this face is a wet mirror (wet open ground, puddles)
    vec4 mp = matProps(mi);                          // rough, metal, bump, wear (world/materials.js)
    float ct = contact(vW, normalize(vN));           // Block D contact term, also the crease dirt below
    if (uReal > 0.0) {
      // wear, in world space so it lines up across parts: grime rising from the ground, rain runs down walls, sun-fade mottle
      float wr = mp.w * uReal, pix = length(fwidth(vW)), wall = 1.0 - smoothstep(0.45, 0.7, abs(n.y));
      float grime = (1.0 - smoothstep(0.0, 0.3 + n3(vW * vec3(2.2, 0.0, 2.2)) * 0.55, vW.y - uGroundY)) * wall;
      float run = smoothstep(0.58, 0.82, n3(vec3(dot(vW.xz, vec2(-n.z, n.x)) * 6.0, vW.y * 0.3, 0.0))) * wall * (1.0 - smoothstep(0.04, 0.12, pix));
      float mott = n3(vW * 0.4) - 0.5;
      base = mix(base, base * vec3(0.66, 0.62, 0.58), grime * 0.75 * wr);
      base = mix(base, base * 0.78, run * 0.5 * wr);
      base = mix(base * (1.0 + mott * 0.24 * wr), vec3(dot(base, vec3(0.333))), max(mott, 0.0) * 0.35 * wr);
      // plan 13 step 4, what lands on a surface and soaks into it, from data every part already has (normal, height above
      // the ground, the height map's cover, the material's roughness and wear), no textures:
      //   dust      on faces that look up and stand off the ground (sills, ledges, crate tops, roofs), more under cover,
      //             washed off by rain; the walked ground stays clean
      //   chips     paint gone from the raised relief (wear materials only)
      //   crease    where things meet, the contact term stains the colour too, not only the light
      //   wet       open faces darken (rough, porous ones most) and turn glossy; puddles lie in the paving's low spots
      if (uSurf > 0.5) {
      float cov = coverAbove(vW), up = smoothstep(0.55, 0.9, n.y), hgt = vW.y - uGroundY;
      float wetK = uWet * (1.0 - smoothstep(0.1, 0.6, cov)) * mix(0.5, 1.0, up);
      float dust = up * smoothstep(0.25, 0.9, hgt) * smoothstep(0.45, 0.8, n3(vW * 1.3) * 0.7 + 0.3 * smoothstep(0.1, 0.8, cov) + 0.15) * (1.0 - wetK);
      base = mix(base, mix(base, vec3(0.76, 0.7, 0.6), 0.55), dust * 0.6 * uReal);
      float chip = smoothstep(0.64, 0.8, n3(vW * 4.0)) * smoothstep(0.0, 0.04, lumM) * mp.w;
      base = mix(base, base * 1.15 + 0.04, chip * 0.5 * uReal);
      base = mix(base, base * vec3(0.76, 0.7, 0.62), clamp((1.0 - ct) / 0.55, 0.0, 1.0) * 0.55 * uReal);
      float pud = wetK * up * (1.0 - smoothstep(0.05, 0.3, hgt)) * smoothstep(0.66 - 0.14 * uWet, 0.72 - 0.12 * uWet, n3(vec3(vW.xz * 0.45, 0.7)));
      base *= mix(1.0, mix(0.85, 0.55, mp.x), wetK) * (1.0 - pud * 0.25);
      mp.x = mix(mix(mp.x, 0.14, wetK * 0.85), 0.03, pud);
      wetR = max(wetK * up, pud);
      }
      // relief: the marks are the height (dark mortar, pores and furrows sink), plus a slow swell; bumped normal from derivatives
      float h = lumM * 0.03 + n3(vRest * uMatScale * 1.7) * 0.004;
      h *= mp.z * uReal * (1.0 - smoothstep(0.02, 0.08, pix));
      vec3 dx = dFdx(vW), dy = dFdy(vW), r1 = cross(dy, n), r2 = cross(n, dx); float det = dot(dx, r1);
      nb = normalize(abs(det) * n - sign(det) * (dFdx(h) * r1 + dFdy(h) * r2));
      if (mi == 25 && n.y > 0.7 && uWater.x > -0.5) { nb = waveNormal(vW.xz, uTime, uWater.w); mp.x = min(mp.x, 0.08); }   // L5: moving water: swell, chop, rain rings
    }
    vec3 albedo = base;
    float key = dot(n, uKeyDir);
    float lit = smoothstep(0.02, 0.08, key);                       // one hard terminator: light plane / shadow plane
    // soft: shadow, a half-tone band at the turn, light; each step brushed in over a short ramp, not a hard cut
    lit = mix(lit, smoothstep(-0.16, -0.04, key) * 0.45 + smoothstep(0.1, 0.24, key) * 0.55, uSoft);
    lit *= sunShadow(vW, n, key);                                  // Block D: what stands between this face and the sun
    vec3 shade = mix(base, uShadeCol, uShadeAmt) * vec3(0.92, 0.9, 1.08);   // hue-shifted toward indigo
    // sky fill: upward shadow faces take the sky's blue, held back so a cast shadow on paving reads cool, not blue paint
    shade = mix(shade, mix(shade * 0.8 + uSkyCol * base * 0.55, base * mix(vec3(0.6), uSkyCol, 0.45), uShadowOn), uHemi * clamp(n.y * 0.5 + 0.5, 0.0, 1.0));
    vec3 pg = probeGain(vW, n);                                    // plan 13: bounce and enclosure, mostly in the shade
    shade *= pg;
    // the room's own light: its true colours, a touch brighter on what faces up, a little shaping from the key side
    float inF = uInFill * step(uInBox.x, vW.x) * step(vW.x, uInBox.z) * step(uInBox.y, vW.z) * step(vW.z, uInBox.w);
    shade = mix(shade, base * (0.9 + 0.1 * n.y + 0.07 * key) * mix(vec3(1.0), vec3(1.1, 1.0, 0.84), uNight), inF);   // after dark the light is the tubes'
    shade = mix(shade, vec3(0.8, 0.78, 0.72) * (0.55 + 0.45 * base), inF * smoothstep(0.85, 0.98, -n.y));   // a ceiling is limewashed
    vec3 c = mix(shade, base * uSunCol * mix(vec3(1.0), pg, 0.3), lit);
    c *= 1.0 - uHemi * 0.12 * clamp(-n.y, 0.0, 1.0) * (1.0 - inF);                                                   // undersides darker (no sky)
    c += uBounce * base * clamp(0.35 - n.y * 0.45, 0.0, 1.0) * (1.0 - lit);
    if (uReal > 0.0 && mi != 25 && uWater.x > 0.5) c += base * uSunCol * caustic(vW, n, uNight, uTime) * (1.0 - inF);   // L5: light thrown up off the water
    c *= ct;                                                                                // Block D: dark where things meet the ground                            // ground bounce: warm light from below into shade
    if (uReal > 0.0) {
      vec3 V = normalize(cameraPosition - vW);
      float rough = mp.x, metal = mp.y, ndv = max(dot(nb, V), 0.0), day = 1.0 - uNight;
      c *= clamp(1.0 + (dot(nb, uKeyDir) - key) * mix(1.2, 3.0, lit) * uReal, 0.55, 1.45);         // relief catches the sun, softer in shade
      c = mix(c, c * mix(vec3(1.0), base * 1.6, 0.6), metal * 0.35 * uReal);                         // bare metal: its own colour, deeper
      // highlight: a painted band, wide and faint when rough, small and bright when smooth; metal tints it
      float sp = pow(max(dot(nb, normalize(uKeyDir + V)), 0.0), min(2.0 / max(pow(rough, 4.0), 0.002) - 2.0, 900.0));
      float hl = smoothstep(0.42, 0.58, sp) * pow(1.0 - rough, 1.5) * mix(0.55, 1.1, metal);
      c += mix(uSunCol, uSunCol * base * 1.4, metal) * hl * lit * day * uReal;
      // sky in the surface: Schlick fresnel, stronger on smooth faces (glass, metal, water, glaze)
      float fr = mix(0.04, 0.7, metal) + (1.0 - mix(0.04, 0.7, metal)) * pow(1.0 - ndv, 5.0);
      // plan 13 step 6: the sky by the mirror ray's height (horizon colour low, sky colour high, the sun's glow toward the sun)
      vec3 skyR = uSkyCol, R = reflect(-V, nb);
      if (uRefl > 0.5) { float sr = max(dot(R, normalize(uSun)), 0.0);
        skyR = mix(uHazeCol, uSkyCol, smoothstep(0.0, 0.45, R.y)) + uAirSun * (pow(sr, 24.0) * 0.6 + pow(sr, 6.0) * 0.18); }
      float frK = clamp(fr * pow(1.0 - rough, 2.0) * 0.8, 0.0, 0.85) * uReal * uHemi;
      c = mix(c, mix(skyR, skyR * base * 2.0, metal) * day + c * 0.3 * uNight, frK);
      // lamps in wet ground and glass (they are only sent at night); the streak needs a face that looks up
      if (uRefl > 0.5 && uNL > 0 && rough < 0.45) c += lampRefl(vW, nb, R, rough, wetR) * (0.05 + fr) * pow(1.0 - rough, 2.0) * mix(0.6, 1.4, wetR) * uReal;
    }
    vec3 L = uLampPos - vW; float d = length(L);
    float lampL = max(dot(n, L / d), 0.0) * clamp(1.0 - d / 2.6, 0.0, 1.0);
    c = mix(c, c * 0.55 + uWarm * 0.6, step(0.32, lampL) * 0.45 * uLamp);    // banded warm pool
    // plan 23 A2: night was day through blue glass. Open-world nights (GTA V, Watch Dogs) are a low, cool, greyed moonlit
    // base under warm pools: so the base drops further and loses colour, and the lamps (below, untinted) carry the frame
    { float lum = dot(c, vec3(0.3, 0.5, 0.2)); vec3 nc = mix(c, vec3(lum), 0.45) * vec3(0.26, 0.29, 0.48) + vec3(0.012, 0.012, 0.03);
      c = mix(c, nc, uNight * (1.0 - inF)); }
    if (uNL > 0) c += base * lamps(vW, nb);                                   // Block N: lamp light is not tinted by the night
    c = air(c, vW);
    if (uDbg > 0.5) c = uDbg < 1.5 ? albedo : uDbg < 2.5 ? vec3(lit) : uDbg < 3.5 ? n * 0.5 + 0.5 : uDbg > 4.5 ? pg * 0.5 : vec3(min(distance(vW, uCam) / 400.0, 1.0), fract(distance(vW, uCam) / 4.0), 0.0);
    gl_FragColor = vec4(c, 1.0);
    #include <colorspace_fragment>
  }`;

// shadeCol: the part's own shadow colour (2D man: skin_sh, pants_sh ...); default the room's indigo
// mat: a MATS name; matAxis: 'x' | 'y' | 'z' the grain / brush direction in object space; matScale: pattern zoom
export function toon(color, { room = false, map = null, unlit = false, shade = 0.5, shadeCol = null, restUV = null, mat = null, matAxis = 'x', matScale = 1, matAmt = 1 } = {}) {
  const m = new THREE.ShaderMaterial({
    uniforms: {
      ...shared,
      uColor: { value: new THREE.Color(color || '#ffffff') },
      uMap: { value: map }, uHasMap: { value: map ? 1 : 0 }, uUnlit: { value: unlit ? 1 : 0 }, uShadeAmt: { value: shade }, uRoom: { value: room === true ? 1 : +room || 0 },
      uRestUV: { value: restUV ? 1 : 0 }, uRestScale: { value: new THREE.Vector2(...(restUV || [1, 1])) },
      uCut: { value: 0 },
      uMat: { value: MATS[mat] || 0 }, uMatAxis: { value: 'xyz'.indexOf(matAxis) }, uMatScale: { value: matScale }, uMatAmt: { value: matAmt },
      ...(shadeCol ? { uShadeCol: { value: new THREE.Color(shadeCol) } } : {}),
    },
    vertexShader: toonVert, fragmentShader: toonFrag,
  });
  if (globalThis.__matScan) m.userData.site = new Error().stack;   // tests/mat-scan.mjs: which line made an untagged part
  return m;
}

// inverted hull; width wobbles with a boil seed so lines "re-draw" on twos like the 2D film
export const hullVert = /* glsl */`
  #include <common>
  #include <skinning_pars_vertex>
  uniform float uW; uniform float uBoil; varying float vCy; varying vec3 vHW;
  attribute float aSway;
  ${windGLSL}
  float h(vec3 p){ return fract(sin(dot(p, vec3(12.9898,78.233,37.719)) + uBoil*17.13) * 43758.5453); }
  void main(){
    #include <beginnormal_vertex>
    #include <skinbase_vertex>
    #include <skinnormal_vertex>
    #include <begin_vertex>
    #include <skinning_vertex>
    #ifdef USE_INSTANCING
      transformed = (instanceMatrix * vec4(transformed, 1.0)).xyz; objectNormal = mat3(instanceMatrix) * objectNormal;   // plan 21 A4: instanced plants (world/plantinst.js)
    #endif
    vec4 w = modelMatrix * vec4(transformed,1.0);
    w.xyz += windOffset(w.xyz) * aSway;
    vCy = w.y; vHW = w.xyz;
    vec3 n = normalize(mat3(modelMatrix) * objectNormal);
    float j = 0.65 + 0.7 * h(floor(position * 9.0));               // seeded in rest space so the boil doesn't crawl as he moves
    vec4 v = viewMatrix * w;
    float persp = clamp(-v.z / 6.0, 0.6, 1.6);                     // keep line weight even across depth
    w.xyz += n * uW * j * persp;
    gl_Position = projectionMatrix * viewMatrix * w;
  }`;
export const hullFrag = /* glsl */`${cutGLSL}
  void main(){ if (cut()) discard; gl_FragColor = vec4(1.0); }`;
// addInk's hulls (hullVert) also thin out into the open world's haze, dithered, so far lines don't stay black on the sky
const hullHazeFrag = /* glsl */`${cutGLSL}
  uniform float uHaze; uniform float uHazeNear; uniform float uHazeFar; uniform vec3 uCam; uniform vec4 uAir; uniform float uAirKeep; varying vec3 vHW;
  void main(){ if (cut()) discard;
    float dh = distance(vHW, uCam), hz = max(uHaze * smoothstep(uHazeNear, uHazeFar * 0.8, dh), 1.0 - exp(-dh * uAir.x * 0.85 * uAir.w));
    hz = min(hz, 1.0 - uAirKeep * (1.0 - smoothstep(uHazeFar * 0.6, uHazeFar * 0.8, dh)));   // far outlines stay faint, not gone
    if (hz > 0.0 && fract(dot(floor(gl_FragCoord.xy), vec2(0.5, 0.25)) + fract(gl_FragCoord.y * 0.37)) < hz) discard;
    gl_FragColor = vec4(1.0); }`;

// the welded, smooth-normal copy of a geometry a hull is drawn with. Welding is the slow part of building a street
// (every box, ball and person), and most parts are the same few shapes, so the result is kept by a hash of the
// vertex data (positions + skin): equal data, equal hull. Bounded; a dispose() only frees the GPU copy.
const hullCache = new Map();
export function hullGeometry(src) {
  if (src._stable && src._hull) return src._hull;       // a source geometry its owner promises never to edit: hashed once
  const keep = ['position', 'skinIndex', 'skinWeight'];
  let h = 2166136261 >>> 0, n = 0;
  const mix = arr => { const u = new Uint32Array(arr.buffer, arr.byteOffset, arr.byteLength >> 2); for (let i = 0; i < u.length; i++) h = Math.imul(h ^ u[i], 16777619); n += u.length; };
  for (const k of keep) { const a = src.attributes[k]; if (a && !a.isInterleavedBufferAttribute && a.array.byteLength % 4 === 0) mix(a.array); else if (a) return weld(src, keep); }
  if (src.index) mix(src.index.array.BYTES_PER_ELEMENT === 4 ? src.index.array : new Uint32Array(src.index.array));
  const key = (h >>> 0) + ':' + n;
  let g = hullCache.get(key);
  if (!g) { g = weld(src, keep); if (hullCache.size > 1500) hullCache.clear(); hullCache.set(key, g); }
  return (src._hull = g);
}
function weld(src, keep) {
  if (!keep.some(k => src.attributes[k]?.isInterleavedBufferAttribute)) return smoothHull(src);
  let g = src.clone();
  for (const k of Object.keys(g.attributes)) if (!keep.includes(k)) g.deleteAttribute(k);
  g = mergeVertices(g, 1e-4);
  g.computeVertexNormals();                             // smooth normals so hulls don't crack at box corners
  return g;
}
// the same hull as weld + computeVertexNormals, without rebuilding the mesh: vertices that share a position (to 0.1 mm)
// get one normal, the area-weighted sum of their faces' normals. An integer hash table instead of mergeVertices'
// per-vertex string keys: several times faster, and the slowest step of building a street was this.
function smoothHull(src) {
  const P = src.attributes.position.array, n = src.attributes.position.count, I = src.index ? src.index.array : null;
  let cap = 1; while (cap < n * 2) cap <<= 1;
  const table = new Int32Array(cap).fill(-1), qx = new Int32Array(n), qy = new Int32Array(n), qz = new Int32Array(n), id = new Int32Array(n);
  let u = 0;
  for (let v = 0; v < n; v++) {
    const x = Math.round(P[v * 3] * 1e4), y = Math.round(P[v * 3 + 1] * 1e4), z = Math.round(P[v * 3 + 2] * 1e4);
    let h = (Math.imul(x, 73856093) ^ Math.imul(y, 19349663) ^ Math.imul(z, 83492791)) & (cap - 1);
    for (;;) {
      const e = table[h];
      if (e < 0) { table[h] = u; qx[u] = x; qy[u] = y; qz[u] = z; id[v] = u++; break; }
      if (qx[e] === x && qy[e] === y && qz[e] === z) { id[v] = e; break; }
      h = (h + 1) & (cap - 1);
    }
  }
  const acc = new Float32Array(u * 3), tri = I ? I.length : n;
  for (let t = 0; t < tri; t += 3) {
    const a = I ? I[t] : t, b = I ? I[t + 1] : t + 1, c = I ? I[t + 2] : t + 2;
    const ax = P[a * 3], ay = P[a * 3 + 1], az = P[a * 3 + 2];
    const ux = P[b * 3] - ax, uy = P[b * 3 + 1] - ay, uz = P[b * 3 + 2] - az, vx = P[c * 3] - ax, vy = P[c * 3 + 1] - ay, vz = P[c * 3 + 2] - az;
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    for (const w of [id[a], id[b], id[c]]) { acc[w * 3] += nx; acc[w * 3 + 1] += ny; acc[w * 3 + 2] += nz; }
  }
  const N = new Float32Array(n * 3);
  for (let v = 0; v < n; v++) { const w = id[v] * 3, l = Math.hypot(acc[w], acc[w + 1], acc[w + 2]) || 1; N[v * 3] = acc[w] / l; N[v * 3 + 1] = acc[w + 1] / l; N[v * 3 + 2] = acc[w + 2] / l; }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3));
  g.setAttribute('normal', new THREE.BufferAttribute(N, 3));
  if (I) g.setIndex(new THREE.BufferAttribute(I.slice(), 1));
  for (const k of ['skinIndex', 'skinWeight']) { const a = src.attributes[k]; if (a) g.setAttribute(k, new THREE.BufferAttribute(a.array.slice(), a.itemSize, a.normalized)); }   // same vertices, so the skin carries over as is
  return g;
}
// live: share the mesh's own geometry (it must already be seamless with smooth normals), for meshes deformed on the CPU
// hull: a ready welded geometry (parts.js scales one unit shape instead of welding every box and ball)
export function addInk(mesh, width = 0.012, { live = false, hull: given = null } = {}) {
  let g = mesh.geometry;
  if (given) g = given; else if (!live) g = hullGeometry(g);
  const m = new THREE.ShaderMaterial({
    uniforms: { uW: { value: width }, uBoil: shared.uBoil, uCut: { value: 0 }, uHaze: shared.uHaze, uHazeNear: shared.uHazeNear, uHazeFar: shared.uHazeFar, uCam: shared.uCam, uAir: shared.uAir, uAirKeep: shared.uAirKeep },
    vertexShader: hullVert, fragmentShader: hullHazeFrag, side: THREE.BackSide,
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
  uniform float uExposure; uniform float uTone; uniform float uInkOn;
  uniform sampler2D tShaft; uniform float uShaftK; uniform vec3 uShaftCol;   // plan 13 step 5: sun in the dust (half-res pass)
  uniform sampler2D tBloom; uniform float uBloomK;   // plan 13 step 5: bloom with halation (warm, red-weighted), from the mip chain
  varying vec2 vUv;
  // Block D (part E): exposure, then a gentle filmic shoulder: everything under 0.9 stays as drawn (white walls lose < 2%),
  // brighter values (sun highlights, glaze, an opened-up exposure) roll off smoothly with slope 1 at the knee, and the
  // colour is scaled by its brightest channel so a warm highlight keeps its hue instead of clipping to yellow. uTone 0 = off (the room)
  // plan 26 D2: light far past paper white (a lamp right on a painted kerb, the sun's disc) bleaches toward white as film does,
  // instead of holding a saturated hue at full strength: no red-orange streaks under sodium lamps
  vec3 tone(vec3 c){ c *= mix(1.0, uExposure, uTone); float m = max(max(c.r, c.g), c.b), k = 0.9, x = max(m - k, 0.0);
    float t = m <= k ? m : min(k + x / sqrt(1.0 + x * x / 0.0225), 1.0); vec3 o = c * (t / max(m, 1e-4));
    o = mix(o, vec3(t), smoothstep(1.1, 3.2, m) * 0.55); return mix(c, o, uTone); }
  // plan 26 D2: one grade per hour (main.js GRADE): lift / gamma / gain per channel, then a split tone (shadow tint, highlight tint)
  uniform vec3 uLift; uniform vec3 uGamma; uniform vec3 uGain; uniform vec3 uSplitS; uniform vec3 uSplitH; uniform float uGradeOn;
  vec3 grade(vec3 c){ vec3 g = max(c * uGain + uLift * (1.0 - c), 0.0); g = pow(g, 1.0 / uGamma);
    float l = dot(g, vec3(0.2126, 0.7152, 0.0722)); g *= mix(uSplitS, uSplitH, smoothstep(0.15, 0.75, l)); return mix(c, g, uGradeOn); }
  // sine-free hash (Hoskins): sin() of large screen coords loses precision on GPUs and shows as blocky noise
  float hash(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * 0.1031 + uSeed * 0.0137); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
  float vnoise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f);
    float a=hash(i), b=hash(i+vec2(1,0)), c=hash(i+vec2(0,1)), d=hash(i+vec2(1,1));
    return mix(mix(a,b,f.x), mix(c,d,f.x), f.y); }
  uniform float uPaint;     // block L: 0 = the print look as it was; 1 = painted (wobble, bleed, edge pooling, broken ink)
  vec3 fillAt(vec2 uv){ vec4 f = texture2D(tFill, uv); return mix(uPaper, f.rgb, f.a); }
  // plan 36 L2: the lens (world/lens.js has the same maths and the node check). uLens: near, far, focus (m), focal length
  // (m); uLens2: f-number, far-from (m), ramp (m), widest circle (px). uFocusOn: 0 off, 1 play (far background only), 2 strong
  uniform sampler2D tDepth; uniform float uFocusOn; uniform vec4 uLens; uniform vec4 uLens2;
  float linZ(vec2 uv){ float d = texture2D(tDepth, uv).r, n = uLens.x, f = uLens.y; return n * f / (f - d * (f - n)); }
  float coc(float z){ float zf = uLens.z, fl = uLens.w;
    float px = fl * fl / (uLens2.x * (zf - fl)) * abs(z - zf) / z / 0.024 * uRes.y;
    if (uFocusOn < 1.5) { float s = max(uLens2.y, zf); px *= smoothstep(s, s + uLens2.z, z) * step(zf, z); }
    return min(px, uLens2.w * uRes.y / 900.0); }
  // a 2-ring gather (6 taps at half the circle, 12 at its edge); a tap only counts as far as it is itself out of focus,
  // so a sharp thing in front never smears over the blurred one behind it
  vec4 lensGather(vec2 uv, vec4 F, out float r){
    r = coc(linZ(uv)); if (r < 0.5) return F;
    vec4 acc = F; float ws = 1.0; vec2 px = 1.0 / uRes; int n = r < 3.0 ? 6 : 18;   // a circle under 1.5 px across: one ring of 6, on its edge, is enough
    for (int i = 0; i < 18; i++) { if (i >= n) break;
      float ring = i < 6 && n > 6 ? 0.5 : 1.0, a = i < 6 ? float(i) * 1.0472 + 0.5236 : float(i - 6) * 0.5236;
      vec2 o = vec2(cos(a), sin(a)) * r * 0.5 * ring * px, q = uv + o;
      float w = clamp(coc(linZ(q)) / max(r * ring * 0.5, 0.5), 0.0, 1.0);
      acc += texture2D(tFill, q) * w; ws += w;
    }
    return acc / ws; }
  void main(){
    vec2 px = 1.0 / uRes;
    vec2 g = gl_FragCoord.xy;
    // paper wobble: the whole picture sits on slightly uneven paper, so every edge wanders by a pixel or two (boils on twos)
    vec2 wob = (vec2(vnoise(g / 23.0), vnoise(g / 23.0 + 17.3)) - 0.5) * 5.0 * uPaint * px * (uRes.y / 900.0);
    vec2 fuv = vUv - uOff * px + wob;
    vec4 F = texture2D(tFill, fuv); if (!(F.r == F.r && F.g == F.g && F.b == F.b)) F.rgb = vec3(0.0); F.rgb = clamp(F.rgb, 0.0, 64.0);   // misregistered colour plate (clamped: an overflowed pixel stays white, not NaN)
    float lensR = 0.0; if (uFocusOn > 0.0) F = lensGather(fuv, F, lensR);
    if (uShaftK > 0.0) {                                     // the half-res march, softened by a 5-tap tent
      // lit air glows, air in shadow loses the glow the haze already gave it: beams by contrast, not a wash
      vec2 hp = 2.0 * px; vec2 sh = texture2D(tShaft, fuv).rg * 0.4;
      sh += (texture2D(tShaft, fuv + vec2(hp.x, hp.y)).rg + texture2D(tShaft, fuv + vec2(-hp.x, hp.y)).rg + texture2D(tShaft, fuv + vec2(hp.x, -hp.y)).rg + texture2D(tShaft, fuv - hp).rg) * 0.15;
      float b = (sh.x - 0.55 * sh.y) * uShaftK;
      F.rgb = max(F.rgb + uShaftCol * clamp(b, -0.12, 0.22) * F.a, F.rgb * 0.8);
    }
    if (uBloomK > 0.0) F.rgb += texture2D(tBloom, vUv).rgb * vec3(1.0, 0.62, 0.45) * uBloomK;   // film: red spreads furthest
    F.rgb = tone(grade(F.rgb));   // the grade first, so its gain never pushes past the shoulder
    float K = texture2D(tInk, vUv + wob * 0.6).r;
    K *= 1.0 - 0.5 * smoothstep(0.5, 6.0, lensR);            // L2: the key plate stays drawn, lighter where the lens has let go
    float mott = vnoise(g / 7.0) * 0.6 + vnoise(g / 31.0) * 0.4;   // fine tooth + soft ink coverage
    float speck = step(0.985, hash(g));
    float cover = clamp(1.0 - uCoverage * mott - 0.7 * speck * uCoverage, 0.0, 1.0);
    vec3 c = mix(uPaper, F.rgb, cover * F.a);
    if (uPaint > 0.0) {
      // pigment: neighbours bleed into each other a little where the paper is wet (mottle), and pool dark at colour edges
      vec2 d = 3.0 * px * (uRes.y / 900.0);
      vec3 a = fillAt(fuv + vec2(d.x, 0.0)), b = fillAt(fuv - vec2(d.x, 0.0)), e = fillAt(fuv + vec2(0.0, d.y)), f = fillAt(fuv - vec2(0.0, d.y));
      vec3 avg = (a + b + e + f) * 0.25;
      c = mix(c, avg, uPaint * 0.7 * smoothstep(0.3, 0.75, mott));
      float edge = length(a - b) + length(e - f);
      c *= 1.0 - uPaint * 0.35 * smoothstep(0.04, 0.3, edge) * F.a;
      // ink: lighter where the pen ran dry, with small breaks along the line
      K *= mix(1.0, (0.82 + 0.18 * mott) * (1.0 - 0.9 * step(0.7, vnoise(g / 4.0))), uPaint);
    }
    c = mix(c, uInk, K * (1.0 - 0.2 * speck) * uInkOn);
    float gr = hash(floor(g)) - 0.5;
    c += gr * 0.03 * uGrain * (1.0 - 0.45 * uPaint);
    gl_FragColor = vec4(c, 1.0);
  }`;

// plan 13 step 5: sun shafts. Each half-res pixel marches its view ray (to the depth behind it, at most 40 m: the shadow
// map's reach) in 12 dithered steps through the sun shadow map; sunlit air adds dust in-scatter and shadowed air takes some back, thickest near the ground and in
// front of the sun (Henyey-Greenstein, g 0.45). The compositor softens it and adds it in sun colour before the tone curve.
const shaftFrag = /* glsl */`
  uniform sampler2D tDepth; uniform mat4 uInvVP; uniform vec3 uCam; uniform vec2 uRes;
  uniform sampler2D uShadow; uniform mat4 uShadowM; uniform float uShadowOn; uniform vec3 uKeyDir; uniform float uGroundY;
  varying vec2 vUv;
  void main(){
    float d = texture2D(tDepth, vUv).r;
    vec4 h = uInvVP * vec4(vUv * 2.0 - 1.0, d * 2.0 - 1.0, 1.0); vec3 w = h.xyz / h.w;
    vec3 dir = w - uCam; float L = length(dir); dir /= L; L = min(L, 40.0);
    if (uShadowOn <= 0.0 || uKeyDir.y <= 0.0) { gl_FragColor = vec4(0.0); return; }
    float j = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));   // IGN, fixed per pixel (no crawl)
    float ds = L / 12.0, acc = 0.0, all = 0.0;
    for (int i = 0; i < 12; i++) {
      vec3 p = uCam + dir * ((float(i) + j) * ds);
      vec3 q = (uShadowM * vec4(p, 1.0)).xyz * 0.5 + 0.5;
      float lit = (q.x < 0.0 || q.y < 0.0 || q.x > 1.0 || q.y > 1.0 || q.z >= 1.0) ? 1.0 : step(q.z - 0.002, texture2D(uShadow, q.xy).r);
      float dw = exp(-max(p.y - uGroundY, 0.0) / 7.0);                  // dust hangs low
      acc += lit * dw; all += dw;
    }
    float c = dot(dir, uKeyDir), g = 0.45, ph = (1.0 - g * g) / pow(1.0 + g * g - 2.0 * g * c, 1.5);
    gl_FragColor = vec4(acc * ds * ph * 0.01, all * ds * ph * 0.01, 0.0, 1.0);   // lit dust, all dust
  }`;

// plan 13 step 5: bloom. Down a 5-level chain (half to 1/32 size): the first step keeps only what is brighter than the
// paper (plan 26 D2: over 1.1 on the brightest channel after exposure, soft knee 0.95-1.25, so lit walls and sky never glow: lamps and signs do) and weighs each tap by 1/(1+luma) so one hot pixel
// cannot flash (Karis); the way back up adds each level into the next bigger one through a 3x3 tent.
const bloomDown = /* glsl */`
  uniform sampler2D tSrc; uniform vec2 uTexel; uniform float uFirst; uniform float uExp; varying vec2 vUv;
  vec3 pick(vec2 uv){ vec3 c = texture2D(tSrc, uv).rgb; if (!(c.r == c.r && c.g == c.g && c.b == c.b)) c = vec3(0.0); c = clamp(c, 0.0, 64.0);   // no NaN spread, nothing past the plate's range
    if (uFirst > 0.5) { c *= uExp; float m = max(max(c.r, c.g), c.b), k = clamp(m - 0.95, 0.0, 0.3); k = k * k / 0.6; c *= max(k, m - 1.1) / max(m, 1e-4); c /= 1.0 + dot(c, vec3(0.3, 0.59, 0.11)); }
    return c; }
  void main(){ vec2 d = uTexel; gl_FragColor = vec4((pick(vUv + vec2(-d.x, -d.y)) + pick(vUv + vec2(d.x, -d.y)) + pick(vUv + vec2(-d.x, d.y)) + pick(vUv + d)) * 0.25, 1.0); }`;
const bloomUp = /* glsl */`
  uniform sampler2D tSrc; uniform vec2 uTexel; varying vec2 vUv;
  void main(){ vec2 d = uTexel; vec3 c = texture2D(tSrc, vUv).rgb * 4.0;
    c += (texture2D(tSrc, vUv + vec2(d.x, 0.0)).rgb + texture2D(tSrc, vUv - vec2(d.x, 0.0)).rgb + texture2D(tSrc, vUv + vec2(0.0, d.y)).rgb + texture2D(tSrc, vUv - vec2(0.0, d.y)).rgb) * 2.0;
    c += texture2D(tSrc, vUv + d).rgb + texture2D(tSrc, vUv - d).rgb + texture2D(tSrc, vUv + vec2(d.x, -d.y)).rgb + texture2D(tSrc, vUv + vec2(-d.x, d.y)).rgb;
    gl_FragColor = vec4(c / 16.0, 1.0); }`;

// plan 13 step 5: dust motes. Points in a 16 x 5 x 16 m box that wraps round the camera (no CPU work per frame), drifting
// slowly; each takes one sun-shadow tap, so only motes in sunlit air show, brightest looking toward the sun (forward
// scatter), and they fade in near the lens and out at the box's edge. Drawn in the fill pass only (GLASS_LAYER), additive.
export function makeMotes(n = 1600) {
  const g = new THREE.BufferGeometry(), p = new Float32Array(n * 3);
  let r = 12345; const rnd = () => ((r = (r * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
  for (let i = 0; i < p.length; i++) p[i] = rnd();
  g.setAttribute('position', new THREE.BufferAttribute(p, 3));
  const m = new THREE.ShaderMaterial({
    uniforms: { uCam: shared.uCam, uGroundY: shared.uGroundY, uTime: shared.uTime, uShadow: shared.uShadow, uShadowM: shared.uShadowM, uShadowOn: shared.uShadowOn,
      uKeyDir: shared.uKeyDir, uSunCol: shared.uAirSun, uPx: { value: 1 } },
    vertexShader: `
      uniform vec3 uCam; uniform float uGroundY; uniform float uTime; uniform sampler2D uShadow; uniform mat4 uShadowM; uniform float uShadowOn; uniform vec3 uKeyDir; uniform float uPx;
      varying float vA;
      void main(){
        vec3 B = vec3(16.0, 5.0, 16.0), q = position;
        q += vec3(sin(uTime * 0.13 + q.y * 40.0), sin(uTime * 0.09 + q.x * 30.0) * 0.6, cos(uTime * 0.11 + q.z * 50.0)) * 0.03 + vec3(0.004, 0.002, 0.003) * uTime;
        vec3 w = vec3(uCam.x, uGroundY, uCam.z) + (fract(q - vec3(uCam.x, 0.0, uCam.z) / B) - vec3(0.5, 0.0, 0.5)) * B;
        vec4 s = uShadowM * vec4(w, 1.0); vec3 sq = s.xyz * 0.5 + 0.5;
        float lit = uShadowOn > 0.0 && uKeyDir.y > 0.0 ? step(sq.z - 0.002, texture2D(uShadow, sq.xy).r) : 0.0;
        vec3 v = w - uCam; float d = length(v), c = dot(v / d, uKeyDir), g = 0.6, ph = (1.0 - g * g) / pow(1.0 + g * g - 2.0 * g * c, 1.5);
        vec2 e = abs(fract(q.xz - uCam.xz / B.xz) - 0.5) * 2.0;
        vA = lit * min(ph, 6.0) * smoothstep(0.6, 2.0, d) * (1.0 - smoothstep(0.7, 1.0, max(e.x, e.y)));
        vec4 mv = modelViewMatrix * vec4(w, 1.0);
        gl_PointSize = clamp(14.0 / max(d, 0.1), 1.5, 4.0) * uPx; gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `
      uniform vec3 uSunCol; varying float vA;
      void main(){ float r = length(gl_PointCoord - 0.5) * 2.0; if (vA <= 0.0 || r > 1.0) discard; gl_FragColor = vec4(uSunCol * min(vA * 0.3, 1.2) * (1.0 - r * r), 1.0); }`,
    transparent: true, depthWrite: false, blending: THREE.CustomBlending,   // add colour, keep the plate's alpha (the compositor reads it as coverage)
    blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
  });
  const pts = new THREE.Points(g, m); pts.frustumCulled = false; pts.layers.set(GLASS_LAYER); pts.renderOrder = 5;
  return pts;
}

export function makeCompositor(renderer, { samples = 4 } = {}) {   // phones: 2 samples (the ink hulls still read clean)
  const size = new THREE.Vector2();
  const mk = type => new THREE.WebGLRenderTarget(1, 1, { samples, type });
  // the ink plate is read as one channel of white on black: eight bits a channel hold it, at half the memory traffic of
  // the fill plate's half floats on a full-size, multisampled target
  const rtF = mk(THREE.HalfFloatType), rtK = mk(THREE.UnsignedByteType);
  rtF.depthTexture = new THREE.DepthTexture(1, 1); rtF.depthTexture.type = THREE.UnsignedIntType;   // step 5: screen-space passes read it
  const rtS = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, depthBuffer: false });
  const vtx = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy,0.0,1.0); }';
  const rtB = [0, 1, 2, 3, 4].map(() => new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, depthBuffer: false }));
  const downMat = new THREE.ShaderMaterial({ uniforms: { tSrc: { value: null }, uTexel: { value: new THREE.Vector2() }, uFirst: { value: 0 }, uExp: { value: 1 } }, vertexShader: vtx, fragmentShader: bloomDown, depthTest: false, depthWrite: false });
  const upMat = new THREE.ShaderMaterial({ uniforms: { tSrc: { value: null }, uTexel: { value: new THREE.Vector2() } }, vertexShader: vtx, fragmentShader: bloomUp, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending, transparent: true });
  const shaftMat = new THREE.ShaderMaterial({
    uniforms: { tDepth: { value: rtF.depthTexture }, uInvVP: { value: new THREE.Matrix4() }, uRes: { value: new THREE.Vector2() },
      uCam: shared.uCam, uShadow: shared.uShadow, uShadowM: shared.uShadowM, uShadowOn: shared.uShadowOn, uKeyDir: shared.uKeyDir, uGroundY: shared.uGroundY },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy,0.0,1.0); }',
    fragmentShader: shaftFrag, depthTest: false, depthWrite: false,
  });
  const quadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      tFill: { value: rtF.texture }, tInk: { value: rtK.texture }, uRes: { value: new THREE.Vector2() },
      uSeed: { value: 0 }, uOff: { value: new THREE.Vector2(3, -2) },
      uPaper: { value: new THREE.Color('#F1E9D2') }, uInk: { value: new THREE.Color('#0B0B0B') },
      uCoverage: { value: 0.07 }, uGrain: { value: 1 }, uPaint: { value: 0 }, uExposure: { value: 1 }, uTone: { value: 0 }, uInkOn: { value: 1 },
      tShaft: { value: rtS.texture }, uShaftK: { value: 0 }, uShaftCol: shared.uAirSun,
      tBloom: { value: rtB[0].texture }, uBloomK: { value: 0 },
      uLift: { value: new THREE.Vector3() }, uGamma: { value: new THREE.Vector3(1, 1, 1) }, uGain: { value: new THREE.Vector3(1, 1, 1) },
      uSplitS: { value: new THREE.Vector3(1, 1, 1) }, uSplitH: { value: new THREE.Vector3(1, 1, 1) }, uGradeOn: { value: 0 },
      tDepth: { value: rtF.depthTexture }, uFocusOn: { value: 0 }, uLens: { value: new THREE.Vector4(0.1, 420, 8, 0.024) }, uLens2: { value: new THREE.Vector4(PLAY_F, FAR_FROM, RAMP, MAX_PX) },
    },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy,0.0,1.0); }',
    fragmentShader: compFrag, depthTest: false, depthWrite: false,
  });
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat);
  const quadScene = new THREE.Scene(); quadScene.add(quad);
  const shaftScene = new THREE.Scene(); shaftScene.add(new THREE.Mesh(quad.geometry, shaftMat));
  const passMesh = new THREE.Mesh(quad.geometry, downMat), passScene = new THREE.Scene(); passScene.add(passMesh);
  const depthCopyScene = new THREE.Scene(); depthCopyScene.add(new THREE.Mesh(quad.geometry, new THREE.ShaderMaterial({
    uniforms: { tDepth: { value: rtF.depthTexture } }, vertexShader: vtx,
    fragmentShader: 'uniform sampler2D tDepth; varying vec2 vUv; void main(){ gl_FragDepth = texture2D(tDepth, vUv).r; gl_FragColor = vec4(0.0); }',
    depthTest: true, depthFunc: THREE.AlwaysDepth, depthWrite: true, colorWrite: false,
  })));
  const depthOnly = windy(new THREE.MeshBasicMaterial({ colorWrite: false, side: THREE.DoubleSide }));   // both sides: a curtain seen from behind still hides the ink beyond it
  const black = new THREE.Color(0, 0, 0);
  let inked = null, age = 0; const skipped = [], unseen = [];

  return {
    mat,
    render(scene, camera) {
      hideUnseen(scene, camera, unseen);
      renderer.getDrawingBufferSize(size);
      // plan 36 L0: the fill plate (and the passes read from it) at fillScale of the screen; the ink plate stays full size
      const fsc = Math.min(1, Math.max(0.25, this.fillScale || 1)), fx = Math.max(1, Math.ceil(size.x * fsc)), fy = Math.max(1, Math.ceil(size.y * fsc));
      if (rtK.width !== size.x || rtK.height !== size.y) rtK.setSize(size.x, size.y);
      if (rtF.width !== fx || rtF.height !== fy) { rtF.setSize(fx, fy); rtS.setSize(Math.ceil(fx / 2), Math.ceil(fy / 2)); rtB.forEach((r, i) => r.setSize(Math.max(1, Math.ceil(fx / 2 ** (i + 1))), Math.max(1, Math.ceil(fy / 2 ** (i + 1))))); this.resizes = (this.resizes || 0) + 1; }
      mat.uniforms.uRes.value.copy(size);
      const dpr = renderer.getPixelRatio();
      mat.uniforms.uOff.value.set(3 * dpr / 2, -2 * dpr / 2);
      if (this.motesObj) { this.motesObj.visible = (this.motes || 0) > 0 && shared.uDbg.value < 0.5; this.motesObj.material.uniforms.uPx.value = renderer.getPixelRatio() * fsc; }
      // fill plate
      camera.layers.set(0); camera.layers.enable(CUT_LAYER); camera.layers.enable(GLASS_LAYER); camera.layers.enable(NOCAST_LAYER);
      renderer.setRenderTarget(rtF); renderer.setClearColor(black, 0); renderer.clear(); renderer.render(scene, camera);
      mat.uniforms.uShaftK.value = shared.uDbg.value > 0.5 ? 0 : this.shafts || 0;   // never in a debug view
      // plan 36 L2: the lens. this.focus = { on: 0 | 1 play | 2 strong, z: focus metres, N: f-number }
      const fo = this.focus, U = mat.uniforms;
      U.uFocusOn.value = fo && fo.on && camera.isPerspectiveCamera && shared.uDbg.value < 0.5 ? fo.on : 0;
      if (U.uFocusOn.value) { U.uLens.value.set(camera.near, camera.far, Math.max(fo.z, camera.near * 2), focalMM(camera.getEffectiveFOV()) / 1000); U.uLens2.value.x = fo.N || (fo.on > 1.5 ? STRONG_F : PLAY_F); }
      if (mat.uniforms.uShaftK.value > 0) {             // shafts: half-res march against the fill plate's depth
        shaftMat.uniforms.uInvVP.value.multiplyMatrices(camera.matrixWorld, camera.projectionMatrixInverse);
        renderer.setRenderTarget(rtS); renderer.render(shaftScene, quadCam);
      }
      mat.uniforms.uBloomK.value = shared.uDbg.value > 0.5 ? 0 : this.bloom || 0;
      if (mat.uniforms.uBloomK.value > 0) {             // bloom: down the chain, then back up adding each level
        passMesh.material = downMat; let src = rtF.texture, w = rtF.width, h = rtF.height;
        downMat.uniforms.uExp.value = mat.uniforms.uTone.value > 0 ? mat.uniforms.uExposure.value : 1;
        for (let i = 0; i < rtB.length; i++) {
          downMat.uniforms.tSrc.value = src; downMat.uniforms.uTexel.value.set(0.5 / w, 0.5 / h); downMat.uniforms.uFirst.value = i === 0 ? 1 : 0;
          renderer.setRenderTarget(rtB[i]); renderer.render(passScene, quadCam); src = rtB[i].texture; w = rtB[i].width; h = rtB[i].height;
        }
        passMesh.material = upMat; const ac0 = renderer.autoClear; renderer.autoClear = false;
        for (let i = rtB.length - 1; i > 0; i--) {
          upMat.uniforms.tSrc.value = rtB[i].texture; upMat.uniforms.uTexel.value.set(1 / rtB[i].width, 1 / rtB[i].height);
          renderer.setRenderTarget(rtB[i - 1]); renderer.render(passScene, quadCam);
        }
        renderer.autoClear = ac0;
      }
      // ink plate: fills write depth only, then hulls in white
      renderer.setRenderTarget(rtK); renderer.setClearColor(black, 1); renderer.clear();
      camera.layers.set(0); camera.layers.enable(NOCAST_LAYER);
      const bg = scene.background; scene.background = null;   // before the depth pass too: a background would clear the ink plate to its colour (a light one = ink everywhere)
      for (const o of fading) if (o.userData.fadeK > 0.5 && o.visible) { o.visible = false; skipped.push(o); }
      // plan 26 D0: the fill plate already holds this depth (glass writes none). One quad writes it across (a multisampled
      // plate can't be blitted into another) instead of drawing the town a second time; only a frame with a wall faded out
      // for the camera still needs the depth pass without it
      if (!this.noBlit && !skipped.length) { renderer.render(depthCopyScene, quadCam); this.blits = (this.blits || 0) + 1; }
      else { scene.overrideMaterial = depthOnly; renderer.render(scene, camera); scene.overrideMaterial = null; }
      for (const o of skipped) o.visible = true; skipped.length = 0;
      const ac = renderer.autoClear; renderer.autoClear = false;
      camera.layers.set(CUT_LAYER); camera.layers.enable(INK_LAYER);   // sprites hide the ink behind them, keep their own ink; the hulls draw in the same walk (depth sorts them)
      if (!inked || ++age > 60) { inked = []; age = 0; scene.traverse(o => { if (o.userData.inkMat) inked.push(o); }); }   // rescan once a second
      const swaps = inked.map(o => { const m = o.material; o.material = o.userData.inkMat; return m; });
      renderer.render(scene, camera);
      inked.forEach((o, i) => { o.material = swaps[i]; });
      scene.background = bg; renderer.autoClear = ac;
      camera.layers.set(0);
      renderer.setRenderTarget(null);
      renderer.render(quadScene, quadCam);
      showAgain(unseen);
    },
  };
}

// ---------- Block D sun shadow (design/materials-light-PLAN.md, part C): one depth map from the sun over the near ring
// round the focus. The light's frame is snapped to whole texels so shadows never swim as he walks. Casters: layer 0 only
// (sky, sea and ground sit on NOCAST_LAYER; ink hulls, glass and sprites are on their own layers).
// casters too small for their distance from the hero cast nothing you could see (a 4 cm texel, soft PCF): hide them for the
// depth pass only. k: smallest radius per metre past 5 m (sun 0.035 = 0.35 m at 15 m, 1.2 m at 40 m); everything within ~5 m casts
const _sp = new THREE.Sphere(), _hid = [];
function renderCasters(renderer, scene, cam, focus, k) {
  _hid.length = 0; hideUnseen(scene, cam, _hid);
  scene.traverseVisible(o => {
    if (!o.isMesh || o.isInstancedMesh || o.isBatchedMesh || !o.geometry) return;
    const g = o.geometry; if (!g.boundingSphere) g.computeBoundingSphere();
    _sp.copy(g.boundingSphere).applyMatrix4(o.matrixWorld);
    if (_sp.radius < k * Math.max(0, _sp.center.distanceTo(focus) - 5)) _hid.push(o);
  });
  for (const o of _hid) o.visible = false;
  renderer.render(scene, cam);
  for (const o of _hid) o.visible = true;
}

// Speed. The town's blocks don't move (userData.still), so their depth from the sun is drawn into a map of its own and
// kept while the sun and the walker stay put (a few metres, a fraction of a degree). Every redraw then copies that map
// and adds only what moves: people, vehicles, animals, plants in the wind. SUNCACHE.on = false draws everything each time.
export const SUNCACHE = { on: true, slide: 4, turn: 0.9999985, keep: 45, redraws: 0 };   // metres the focus slides, cos of the sun's turn, frames a kept map lasts (doors, fades), still redraws so far
const _cpyCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), _cpyScene = new THREE.Scene();
const _cpyMat = new THREE.ShaderMaterial({ uniforms: { tD: { value: null } }, colorWrite: false, depthTest: true, depthWrite: true, depthFunc: THREE.AlwaysDepth,
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
  fragmentShader: 'uniform sampler2D tD; varying vec2 vUv; void main(){ gl_FragDepth = texture2D(tD, vUv).r; }' });
{ const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), _cpyMat); q.frustumCulled = false; _cpyScene.add(q); }
function setStill(scene, on) { for (const o of scene.children) if (o.userData.still) { if (!on && o.visible) { o.visible = false; _off.push(o); } } else if (on && o.visible && !o.isLight) { o.visible = false; _off.push(o); } }
const _off = [];
export function makeSunShadow(renderer, { size = 2048, half = 40, depth = 260, every = 2, snap = true } = {}) {   // every: redraw the map every n frames (the sun creeps; a walker's shadow lags one frame at most)
  const mk = () => { const r = new THREE.WebGLRenderTarget(size, size, { depthBuffer: true }); r.depthTexture = new THREE.DepthTexture(size, size); r.depthTexture.type = THREE.UnsignedIntType; return r; };
  const rt = mk(), rtS = mk();                                   // rtS: the still blocks alone, kept
  const cam = new THREE.OrthographicCamera(-half, half, half, -half, 0, depth);
  const caster = windy(new THREE.MeshBasicMaterial({ colorWrite: false, side: THREE.DoubleSide }));
  const tx = 2 * half / size, up = new THREE.Vector3(0, 1, 0), m = new THREE.Matrix4(), c = new THREE.Vector3(), cl = new THREE.Vector3();
  const atF = new THREE.Vector3(Infinity, 0, 0), atD = new THREE.Vector3();
  shared.uShadow.value = rt.depthTexture; shared.uShadowP.value.set(1 / size, tx, 0, 0);
  let n = 0, age = Infinity;
  const aim = (d, focus) => {
    m.lookAt(d, new THREE.Vector3(), up); const inv = m.clone().invert();
    cl.copy(focus).applyMatrix4(inv); if (snap) { cl.x = Math.round(cl.x / tx) * tx; cl.y = Math.round(cl.y / tx) * tx; } c.copy(cl).applyMatrix4(m);
    cam.position.copy(c).addScaledVector(d, depth * 0.5); cam.quaternion.setFromRotationMatrix(m);
    cam.updateMatrixWorld(); cam.updateProjectionMatrix();
    shared.uShadowM.value.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
  };
  return {
    cam, rt,
    update(scene, focus, dir, on = 1) {
      shared.uShadowOn.value = on; age++; if (on <= 0) { age = Infinity; return; } if (n++ % every) return;
      const d = dir.clone().normalize();
      if (Math.abs(d.y) > 0.999) d.x += 1e-3;
      const bg = scene.background, cc = renderer.getClearColor(new THREE.Color()), ca = renderer.getClearAlpha();
      scene.background = null; scene.overrideMaterial = caster; cam.layers.set(0);
      if (!SUNCACHE.on) {
        aim(d, focus); renderer.setRenderTarget(rt); renderer.clear(); renderCasters(renderer, scene, cam, focus, 0.035); age = Infinity;
      } else {
        // light frame: kept while the walker and the sun stay near where the still map was drawn (snapped to whole texels, so it never swims)
        if (age > SUNCACHE.keep || focus.distanceTo(atF) > SUNCACHE.slide || d.dot(atD) < SUNCACHE.turn) {
          aim(d, focus); atF.copy(focus); atD.copy(d); age = 0; SUNCACHE.redraws++;
          _off.length = 0; setStill(scene, true);
          renderer.setRenderTarget(rtS); renderer.clear(); renderCasters(renderer, scene, cam, atF, 0.035);
          for (const o of _off) o.visible = true;
        }
        _cpyMat.uniforms.tD.value = rtS.depthTexture; scene.overrideMaterial = null;
        renderer.setRenderTarget(rt); renderer.render(_cpyScene, _cpyCam); scene.overrideMaterial = caster;
        _off.length = 0; setStill(scene, false);
        const ac = renderer.autoClear; renderer.autoClear = false; renderCasters(renderer, scene, cam, atF, 0.035); renderer.autoClear = ac;   // on top of the copy, not cleared
        for (const o of _off) o.visible = true; _off.length = 0;
      }
      scene.overrideMaterial = null; scene.background = bg; renderer.setRenderTarget(null); renderer.setClearColor(cc, ca);
    },
  };
}

// ---------- Block D contact darkening (part B): depth straight down over the near ring, read as "how tall is what stands
// here". Cheap ambient occlusion where things meet the ground; redrawn every few frames (the world mostly stands still)
export function makeContactMap(renderer, { size = 1024, half = 24, top = 150, range = 300, every = 6 } = {}) {
  const rt = new THREE.WebGLRenderTarget(size, size, { depthBuffer: true });
  rt.depthTexture = new THREE.DepthTexture(size, size); rt.depthTexture.type = THREE.UnsignedIntType;
  const cam = new THREE.OrthographicCamera(-half, half, half, -half, 0, range);
  cam.up.set(0, 0, -1);
  const caster = new THREE.MeshBasicMaterial({ colorWrite: false, side: THREE.DoubleSide }), tx = 2 * half / size;
  shared.uHeight.value = rt.depthTexture; shared.uHeightY.value.set(top, range);
  let n = 0;
  return {
    update(scene, focus, on = 1) {
      shared.uHeightP.value.w = on; if (on <= 0 || n++ % every !== 1) return;   // frame 1 of 6: never the same frame as the sun map (even frames)
      const x = Math.round(focus.x / tx) * tx, z = Math.round(focus.z / tx) * tx;
      cam.position.set(x, top, z); cam.lookAt(x, 0, z); cam.updateMatrixWorld(); cam.updateProjectionMatrix();
      shared.uHeightP.value.set(x, z, half, on);
      const bg = scene.background, cc = renderer.getClearColor(new THREE.Color()), ca = renderer.getClearAlpha();
      scene.background = null; scene.overrideMaterial = caster; cam.layers.set(0);
      renderer.setRenderTarget(rt); renderer.clear(); renderCasters(renderer, scene, cam, focus, 0.06);
      scene.overrideMaterial = null; scene.background = bg; renderer.setRenderTarget(null); renderer.setClearColor(cc, ca);
    },
  };
}
