// The nature room: an empty 6 x 6 m box west of the house, reached by portal (the places menu). All four walls, the
// ceiling and the floor are one projection: a scene painted round him from the middle of the room (forest, ocean, rain,
// aurora, desert, meadow) in the room's riso palette, so wherever the camera looks it is one continuous place. Each
// scene has its own soundscape (nature-sound.js). The scene changes on the hour, the same for every visitor; the
// projector puck in the middle steps through them for you (local, like any visitor nudge). A bench to sit and listen.
import * as THREE from 'three';
import { mesh, shared } from './look.js';
import { PAL } from './textures.js';

export const NATURE = { x: -12, z: 0, w: 6, d: 6, h: 3.4 };
export const NATURE_EAST_WALL = -8.5; // east separator from the house; -x, +z, -z are endless
export const SCENES = ['forest', 'ocean', 'rain', 'aurora', 'desert', 'meadow'];
export const SCENE_DOT = { forest: '#2E9E5B', ocean: '#2E3BDB', rain: '#B8B5F0', aurora: '#3FC1B0', desert: '#F2643A', meadow: '#F6E27A' };
const X0 = NATURE.x - NATURE.w / 2, X1 = NATURE.x + NATURE.w / 2, Z0 = NATURE.z - NATURE.d / 2, Z1 = NATURE.z + NATURE.d / 2;
export const NATURE_ENTRY = { x: X0 + 0.9, z: NATURE.z - 1.0, heading: Math.PI / 2 };   // where the portal lets him out

const vert = /* glsl */`varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;
// head-tracked, like a CAVE: every face asks what the camera sees in direction d, so there is no seam at the corners from any view
const frag = /* glsl */`
  uniform float uTime, uBoil, uA, uB, uMix; uniform vec3 uEye; uniform vec2 uC;
  varying vec3 vW;
  #define PI 3.14159265
  float hash(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
  float vn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f);
    return mix(mix(hash(i),hash(i+vec2(1,0)),f.x), mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x), f.y); }
  float fbm(vec2 p){ return 0.55*vn(p) + 0.3*vn(p*2.03+7.1) + 0.15*vn(p*4.1+3.7); }
  vec3 C(float r, float g, float b){ return vec3(r, g, b) / 255.0; }
  // azimuth wraps: sample periodic things on the circle so there is no seam behind him
  float ring(float az, float k, float s){ return fbm(vec2(cos(az), sin(az)) * k + s); }
  // noise round the horizon with no seam where the angle wraps (k = features per radian)
  float fa(float az, float k, float y){ float u = (az + PI) / (2.0 * PI), P = 2.0 * PI * k; return mix(fbm(vec2(u * P, y)), fbm(vec2(u * P - P, y)), u); }
  // dots on a grid (fireflies, stars, flowers): 1 inside a dot
  float dots(vec2 p, float dens, float size, float seed){ vec2 i = floor(p), f = fract(p) - 0.5; float h = hash(i + seed);
    vec2 o = vec2(hash(i + seed + 3.1), hash(i + seed + 7.7)) - 0.5; return step(1.0 - dens, h) * step(length(f - o * 0.6), size); }

  float far(float el){ return smoothstep(0.015, 0.12, -el); }       // ground detail fades into a flat band at the horizon (no aliasing)
  vec3 scene(float id, vec3 d){
    float az = atan(d.x, d.z), el = d.y, t = uTime;
    vec2 g = ((uEye.xz - uC) + d.xz * max(uEye.y, 0.3) / max(-el, 0.04)) / 1.55;   // the ground (world-anchored, so the floor under him is real)
    vec3 ink = C(11.,11.,11.), deep = C(20.,11.,82.), indigo = C(42.,26.,158.), blue = C(46.,59.,219.), violet = C(90.,34.,184.);
    vec3 lav = C(184.,181.,240.), mag = C(224.,54.,143.), cream = C(244.,239.,161.), paper = C(241.,233.,210.), yel = C(246.,226.,122.);
    vec3 green = C(46.,158.,91.), greenD = C(27.,107.,69.), teal = C(63.,193.,176.), orange = C(242.,100.,58.), red = C(255.,46.,74.);
    if (id < 0.5) {                                                   // forest: trunks all round, a canopy overhead, light shafts, fireflies
      vec3 c = mix(greenD, green, smoothstep(-0.1, 0.5, el));
      float canopy = 0.22 + 0.18 * ring(az, 2.5, 1.0);
      float leaf = fa(az, 6.0, el * 9.0 + t * 0.03);
      if (el > canopy) c = leaf > 0.62 ? yel : leaf > 0.45 ? green : greenD;
      for (int k = 0; k < 2; k++) {                                   // two rows of trunks, far (thin, pale) and near (dark)
        float n = k == 0 ? 14.0 : 7.0, u = (az / PI * 0.5 + 0.5) * n, id2 = floor(u), f = fract(u);
        float w = (k == 0 ? 0.08 : 0.15) * (0.6 + 0.8 * hash(vec2(id2, float(k))));
        float on = step(abs(f - 0.5 - 0.25 * (hash(vec2(id2 + 9.0, float(k))) - 0.5)), w) * step(0.25, hash(vec2(id2, 4.0 + float(k))));
        if (on > 0.5 && el < canopy + 0.15) c = k == 0 ? violet : deep;
      }
      if (el < 0.0) { float m = fbm(g * 0.8); c = m > 0.6 ? green : m > 0.4 ? greenD : deep; c = mix(c, orange, dots(g * 3.0, 0.12, 0.18, 2.0)); c = mix(greenD, c, far(el)); }
      float shaft = smoothstep(0.82, 0.95, sin(az * 5.0 + el * 3.0 + 0.6)) * smoothstep(-0.2, 0.4, el);
      c = mix(c, cream, shaft * 0.35);
      float fly = dots(vec2(az * 14.0 + sin(t * 0.3) * 0.5, el * 10.0 + t * 0.15), 0.08, 0.08, 1.0) * step(-0.05, el) * step(el, canopy);
      return mix(c, yel, fly * (0.6 + 0.4 * sin(t * 3.0 + az * 20.0)));
    }
    if (id < 1.5) {                                                   // ocean: sky to the horizon, the sun low ahead, waves rolling to a beach under him
      vec3 c = mix(lav, blue, smoothstep(0.0, 0.7, el));
      float sun = length(vec2(az, el - 0.12));
      if (sun < 0.16) c = yel; else if (sun < 0.2) c = cream;
      float cl = fa(az, 2.0, el * 6.0 + t * 0.01); if (el > 0.25 && cl > 0.62) c = paper;
      if (el < 0.0) {
        float dist = length(g), shore = 2.4 + 0.25 * sin(az * 3.0 + t * 0.4) + 0.2 * sin(t * 0.55);
        float wv = sin(dist * 2.2 - t * 1.3 + fbm(g * 0.5) * 3.0);
        c = mix(indigo, blue, smoothstep(30.0, 4.0, dist));
        if (wv > 0.78) c = lav;
        if (abs(az) < 0.25 && fract(dist * 0.6 - t * 0.2) < 0.25 && dist > 6.0) c = yel;   // the sun's path on the water
        if (dist < shore) c = mix(cream, paper, step(0.6, fbm(g * 2.0)));
        if (abs(dist - shore) < 0.12) c = paper;                      // the foam line
        c = mix(blue, c, far(el));
      }
      return c;
    }
    if (id < 2.5) {                                                   // rain: low cloud, grey hills, streaks falling, rings on the puddles
      vec3 c = mix(lav, violet, smoothstep(0.0, 0.8, el));
      float cl = fa(az, 3.0, el * 4.0 + t * 0.05); c = mix(c, indigo, smoothstep(0.45, 0.7, cl) * step(0.1, el));
      float hill = 0.06 + 0.07 * ring(az, 3.0, 5.0); if (el < hill && el > -0.01) c = deep;
      if (el < 0.0) {
        c = mix(indigo, deep, fbm(g * 0.4));
        vec2 cell = floor(g * 1.2), f = fract(g * 1.2) - 0.5;          // ripples: rings growing out of random drops
        float ph = fract(t * 0.7 + hash(cell)), r = length(f - (vec2(hash(cell + 1.3), hash(cell + 2.9)) - 0.5) * 0.5);
        c = mix(c, lav, step(abs(r - ph * 0.45), 0.018) * (1.0 - ph));
        c = mix(deep, c, far(el));
      }
      vec2 s = vec2(az * 40.0, el * 6.0 + t * 7.0);                   // streaks
      float streak = step(0.93, hash(vec2(floor(s.x), floor(s.y)))) * step(abs(fract(s.x) - 0.5), 0.05);
      return mix(c, paper, streak * 0.55 * step(-0.6, el));
    }
    if (id < 3.5) {                                                   // aurora: night, stars, green / teal / pink curtains, snow and mountains
      vec3 c = mix(deep, ink, smoothstep(0.1, 0.9, el));
      c = mix(c, paper, dots(vec2(az * 30.0, el * 30.0), 0.06, 0.06, 5.0) * step(0.05, el) * (0.6 + 0.4 * sin(t * 2.0 + az * 50.0)));
      float wave = az * 2.0 + 1.6 * fa(az, 1.5, t * 0.07);
      float cur = smoothstep(0.1, 0.9, sin(wave * 2.0 + t * 0.2)) * smoothstep(0.05, 0.22, el) * smoothstep(1.0, 0.45, el);
      float rays = 0.7 + 0.3 * sin(az * 60.0 + fa(az, 8.0, t * 0.3) * 6.0);
      vec3 au = mix(teal, green, smoothstep(0.2, 0.5, el)); au = mix(au, mag, smoothstep(0.5, 0.8, el));
      c = mix(c, au, cur * rays);
      float mtn = 0.05 + 0.12 * abs(sin(az * 2.5 + 1.0)) * ring(az, 2.0, 3.0); if (el < mtn && el > -0.01) c = indigo;
      if (el < 0.0) { c = mix(lav, paper, fbm(g * 0.6)); c = mix(c, blue, smoothstep(0.5, 0.0, -el) * 0.3); c = mix(c, teal, 0.15 * smoothstep(-0.3, 0.0, el)); c = mix(lav, c, far(el)); }
      return c;
    }
    if (id < 4.5) {                                                   // desert: hot sky, a big sun, dunes in bands, rippled sand
      vec3 c = mix(cream, orange, smoothstep(0.55, 0.0, el)); c = mix(c, mag, smoothstep(0.35, 0.9, el) * 0.5);
      float sun = length(vec2(az - 1.2, el - 0.22)); if (sun < 0.2) c = yel;
      for (int k = 0; k < 3; k++) {
        float fk = float(k), h = 0.13 - fk * 0.04 + (0.05 - fk * 0.01) * sin(az * (2.0 + fk) + fk * 2.1) + 0.02 * ring(az, 3.0, fk);
        if (el < h) c = k == 0 ? C(242.,150.,90.) : k == 1 ? orange : red;
      }
      if (el < 0.0) { float rip = sin(g.x * 3.0 + g.y * 1.2 + fbm(g * 0.3) * 4.0); c = rip > 0.6 ? C(242.,150.,90.) : orange; c = mix(orange, c, far(el)); }
      float heat = sin(el * 120.0 + t * 4.0) * 0.004 * smoothstep(0.1, 0.0, abs(el));
      return c + heat;
    }
    // meadow: blue sky, drifting clouds, rolling green hills, flowers at his feet
    vec3 c = mix(lav, blue, smoothstep(0.0, 0.6, el));
    float cl = fa(az, 2.5, el * 5.0 + t * 0.02); if (el > 0.12 && cl > 0.58) c = cl > 0.68 ? paper : lav;
    float h1 = 0.08 + 0.05 * sin(az * 2.0 + 0.5), h2 = 0.03 + 0.04 * sin(az * 3.0 + 2.0);
    if (el < h1) c = green; if (el < h2) c = greenD;
    if (el < 0.0) {
      c = mix(green, greenD, step(0.55, fbm(g * 1.5)));
      c = mix(c, mag, dots(g * 2.5, 0.1, 0.12, 1.0)); c = mix(c, yel, dots(g * 2.5, 0.1, 0.12, 4.0)); c = mix(c, paper, dots(g * 2.5, 0.08, 0.1, 9.0));
      c = mix(green, c, far(el));
    }
    return c;
  }
  void main(){
    vec3 d = normalize(vW - uEye);
    vec3 c = scene(uA, d);
    if (uMix > 0.001) c = mix(c, scene(uB, d), uMix);
    c += (hash(gl_FragCoord.xy * 0.5 + uBoil * 17.0) - 0.5) * 0.05;      // riso grain, boiling on twos like the rest
    gl_FragColor = vec4(c, 1.0);
  }`;

export function buildNature({ walls, solid }) {
  const g = new THREE.Group(); g.name = 'nature room';
  const u = { uTime: shared.uTime, uBoil: shared.uBoil, uA: { value: 0 }, uB: { value: 0 }, uMix: { value: 0 }, uEye: { value: new THREE.Vector3(NATURE.x, 1.55, NATURE.z) }, uC: { value: new THREE.Vector2(NATURE.x, NATURE.z) } };
  const mat = new THREE.ShaderMaterial({ uniforms: u, vertexShader: vert, fragmentShader: frag });
  // Endless sky + ground enclosure: follows the player's (x, z) seamlessly so he can walk infinitely
  // in -x, +z, -z across the procedural biomes with no bounding walls (only the east house separator).
  const dome = new THREE.Group(); dome.name = 'nature dome';
  const EW = 84, ED = 84, EH = 26;
  const face = (W, H, pos, rot, kind) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(W, H), mat); m.position.set(...pos); m.rotation.set(...rot); m.userData.phys = 'none';
    if (kind === 'floor') m.userData.floor = true;
    m.onBeforeRender = (r, s, cam) => u.uEye.value.setFromMatrixPosition(cam.matrixWorld);
    dome.add(m); return m;
  };
  face(EW, EH, [0, EH / 2, -ED / 2], [0, 0, 0], 'sky');
  face(EW, EH, [0, EH / 2,  ED / 2], [0, Math.PI, 0], 'sky');
  face(ED, EH, [-EW / 2, EH / 2, 0], [0, Math.PI / 2, 0], 'sky');
  face(ED, EH, [ EW / 2, EH / 2, 0], [0, -Math.PI / 2, 0], 'sky');
  face(EW, ED, [0, 0.001, 0], [-Math.PI / 2, 0, 0], 'floor');
  face(EW, ED, [0, EH, 0], [Math.PI / 2, 0, 0], 'ceil');
  dome.position.set(NATURE.x, 0, NATURE.z);
  g.add(dome);
  // Only one subtle east boundary separating the endless nature expanse from the house at x = -4
  solid(NATURE_EAST_WALL, -400, NATURE_EAST_WALL + 0.2, 400);

  // the projector: a low ink puck in the middle with a glowing lens on top (tap it for the next scene)
  const proj = new THREE.Group(); proj.name = 'projector';
  proj.add(mesh(new THREE.CylinderGeometry(0.2, 0.24, 0.22, 24), PAL.ink, { ink: 0.008, mat: 'plastic' }).translateY(0.11));
  const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.02, 24), new THREE.MeshBasicMaterial({ color: PAL.spiral })); lens.position.y = 0.23; lens.userData.phys = 'none'; proj.add(lens);
  proj.position.set(NATURE.x, 0, NATURE.z); g.add(proj); solid(NATURE.x - 0.25, NATURE.z - 0.25, NATURE.x + 0.25, NATURE.z + 0.25);
  // a bench facing the far (west-ish) wall, south of the projector: sit and look out
  const bench = new THREE.Group(); bench.name = 'nature bench';
  bench.add(mesh(new THREE.BoxGeometry(1.6, 0.06, 0.44), PAL.wood, { ink: 0.01, mat: 'wood', matAxis: 'x' }).translateY(0.39));
  for (const s of [-1, 1]) bench.add(mesh(new THREE.BoxGeometry(0.07, 0.36, 0.38), PAL.ink, { ink: 0.006, mat: 'metal', matAxis: 'y' }).translateX(s * 0.66).translateY(0.18));
  const BZ = NATURE.z + 1.5; bench.position.set(NATURE.x, 0, BZ); g.add(bench); solid(NATURE.x - 0.8, BZ - 0.22, NATURE.x + 0.8, BZ + 0.22);
  const seat = { x: NATURE.x, z: BZ, heading: Math.PI, act: 'bench', out: [NATURE.x + 0.4, BZ - 0.62] };

  // the scene: by the hour for everyone; next() steps it on for this visitor until the hour turns
  let cur = -1, nudge = 0, nudgeHour = -1, mixT = 1;
  const hourNow = () => Math.floor(Date.now() / 3600e3);
  const sceneNow = () => { const hr = hourNow(); if (hr !== nudgeHour) nudge = 0; return (hr + nudge) % SCENES.length; };
  function next() { nudgeHour = hourNow(); nudge++; }
  const inside = p => p.x < NATURE_EAST_WALL;
  function update(dt, p) {
    const inN = inside(p);
    g.visible = inN;                                                   // the shader only runs when he is in the endless nature expanse
    if (inN) dome.position.set(p.x, 0, p.z);                           // horizon follows him infinitely in every direction
    const want = sceneNow();
    if (cur < 0) { cur = want; u.uA.value = want; }
    if (want !== cur && mixT >= 1) { u.uB.value = want; mixT = 0; }
    if (mixT < 1) {
      mixT = Math.min(1, mixT + dt / 2.5); u.uMix.value = mixT * mixT * (3 - 2 * mixT);
      if (mixT >= 1) { cur = u.uB.value; u.uA.value = cur; u.uMix.value = 0; }
    }
  }
  return {
    group: g, update, next, inside, seat, bench, projector: proj,
    get scene() { return SCENES[cur < 0 ? sceneNow() : mixT < 1 ? u.uB.value : u.uA.value]; },   // the one showing, or coming in
    zone: { name: 'nature room', x0: X0, x1: X1, z0: Z0, z1: Z1, at: [NATURE_ENTRY.x + 1.3, NATURE_ENTRY.z] },
  };
}
