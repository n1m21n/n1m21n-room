// 35 nature r2: what the sky brings, on screen. The rain that falls (the town's one sky, main.js liveRain: before this a
// rainy day only wet the surfaces), and the birds of the open grounds. A bird is a small agent with three wants: to eat
// (down on the grass when hungry), to be safe (up into the trees when anything comes at it) and to be dry and unseen
// (in the trees through rain and the night). How many a ground keeps follows how green its ward runs (agents/green.js).
import * as THREE from 'three';
import { GLASS_LAYER } from '../look.js';

// ---------- rain: streaks in a box that travels with the eye, each falling at a drop's speed and leaning with the wind
// drops: streaks at a full downpour; box, tall: metres round the eye; speed: a large drop's terminal speed (m/s, [lit] ~9);
// streak: how far one smears in a frame of the eye (m); lean: sideways speed per unit of wind strength
export const RAIN = { drops: 2600, box: 26, tall: 12, speed: 9, streak: 0.42, lean: 3 };

export function makeRain() {
  const pos = new Float32Array(RAIN.drops * 6), end = new Float32Array(RAIN.drops * 2);
  let s = 1; const f = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < RAIN.drops; i++) { const x = f(), y = f(), z = f(); pos.set([x, y, z, x, y, z], i * 6); end[i * 2 + 1] = 1; }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('end', new THREE.BufferAttribute(end, 1));
  const u = { uT: { value: 0 }, uEye: { value: new THREE.Vector3() }, uWind: { value: new THREE.Vector2() }, uA: { value: 0 },
    uBox: { value: RAIN.box }, uTall: { value: RAIN.tall }, uSpeed: { value: RAIN.speed }, uLen: { value: RAIN.streak } };
  const m = new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false,
    vertexShader: `attribute float end; uniform float uT, uBox, uTall, uSpeed, uLen; uniform vec3 uEye; uniform vec2 uWind;
      varying float vFade;
      void main() {
        vec3 fall = vec3(uWind.x, -uSpeed, uWind.y);
        vec3 p = position * vec3(uBox, uTall, uBox) + fall * uT;
        vec3 lo = uEye - vec3(uBox, uTall, uBox) * 0.5;
        p = lo + mod(p - lo, vec3(uBox, uTall, uBox));
        p -= normalize(fall) * uLen * end;
        float d = distance(p.xz, uEye.xz);
        vFade = (1.0 - smoothstep(uBox * 0.3, uBox * 0.5, d)) * smoothstep(0.6, 2.0, d) * (1.0 - 0.7 * end);
        gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
      }`,
    fragmentShader: `uniform float uA; varying float vFade; void main() { gl_FragColor = vec4(0.82, 0.87, 0.95, uA * vFade); }` });
  const lines = new THREE.LineSegments(g, m); lines.frustumCulled = false; lines.layers.set(GLASS_LAYER); lines.renderOrder = 6; lines.visible = false;
  return {
    mesh: lines,
    // rain 0..1; wind { dir: [x, z], s }; night 0..1
    tick(dt, eye, rain, wind, night, indoors) {
      lines.visible = !indoors && rain > 0.03;
      if (!lines.visible) return;
      u.uT.value = (u.uT.value + dt) % 600; u.uEye.value.copy(eye);
      u.uWind.value.set(wind.dir[0] * wind.s * RAIN.lean, wind.dir[1] * wind.s * RAIN.lean);
      u.uA.value = (0.3 + 0.35 * rain) * (1 - 0.5 * night);
      g.setDrawRange(0, Math.round(RAIN.drops * Math.min(1, rain)) * 2);
    },
  };
}

// ---------- birds
// sight: grounds this near him have their birds out; m2: grass per bird at full green; most: drawn at once;
// flush: how near he gets before one on the ground goes up (farther when he runs, per m/s of his speed); fly: m/s;
// perch: height in the edge trees (m); hunger: share of a belly emptied a second, peck: share filled a second;
// wet: rain over which they stay in the trees; smell: how far dropped crumbs draw a hungry one; tame: how near one lets
// him be while he stands still over his own crumbs; lie: seconds crumbs last
export const BIRD = { sight: 55, m2: 90, most: 40, flush: 3.5, perSpeed: 0.7, fly: 7, perch: 3.4, hunger: 1 / 90, peck: 1 / 25, wet: 0.2, smell: 25, tame: 0.9, lie: 20 };
const COATS = ['#7A5A40', '#8C8F98', '#2B2A30', '#9A7B52'];

const hash = (a, b) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };
const bodyGeo = new THREE.SphereGeometry(0.07, 8, 6).scale(0.85, 0.8, 1.5);
const headGeo = new THREE.SphereGeometry(0.045, 8, 6);
const beakGeo = new THREE.ConeGeometry(0.014, 0.05, 5).rotateX(Math.PI / 2);
const tailGeo = new THREE.BoxGeometry(0.05, 0.012, 0.11);
const wingGeo = side => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0.07, 0, 0, -0.07, side * 0.2, 0, -0.04], 3)); g.computeVertexNormals(); return g; };
const wingL = wingGeo(-1), wingR = wingGeo(1);
const MATS = COATS.map(c => new THREE.MeshBasicMaterial({ color: c, side: THREE.DoubleSide }));
const beakMat = new THREE.MeshBasicMaterial({ color: '#D9A13B' });
const crumbGeo = new THREE.BoxGeometry(0.025, 0.012, 0.02), crumbMat = new THREE.MeshBasicMaterial({ color: '#E8C98A' });

function birdMesh(k) {
  const g = new THREE.Group(), mat = MATS[k % MATS.length], part = (geo, m, x, y, z) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); g.add(o); return o; };
  part(bodyGeo, mat, 0, 0.08, 0); part(headGeo, mat, 0, 0.15, 0.09); part(beakGeo, beakMat, 0, 0.145, 0.15); part(tailGeo, mat, 0, 0.09, -0.14);
  const wings = [part(wingL, mat, -0.04, 0.11, 0), part(wingR, mat, 0.04, 0.11, 0)];
  g.userData.reach = 1; g.userData.wings = wings;
  return g;
}

// grounds(x, z, r): open grounds near, [{ id, x, z, a, w, d, ward }] in the world's frame; green(ward) 0..1
export function makeBirds({ grounds, green, floor }) {
  const group = new THREE.Group(); group.userData.holds = true;
  const flocks = new Map();
  let look = 0, t = 0;
  const spot = (L, u, v) => { const c = Math.cos(L.a), s = Math.sin(L.a); return [L.x + c * u - s * v, L.z + s * u + c * v]; };
  // a place in the edge trees, and a place on the grass
  const tree = (L, r1, r2) => { const a = L.w / 2 - 1.5, b = L.d / 2 - 1.5, side = Math.floor(r1 * 4), f = r2 * 2 - 1;
    const [x, z] = spot(L, ...[[f * a, -b], [a, f * b], [f * a, b], [-a, f * b]][side]); return { x, z, y: floor(x, z) + BIRD.perch + (r2 - 0.5) }; };
  const grass = (L, r1, r2) => { const [x, z] = spot(L, (r1 - 0.5) * Math.max(0, L.w - 4), (r2 - 0.5) * Math.max(0, L.d - 4)); return { x, z, y: floor(x, z) }; };

  function gather(hx, hz) {
    const near = new Set(); let n = 0;
    for (const L of grounds(hx, hz, BIRD.sight)) {
      near.add(L.id); let F = flocks.get(L.id);
      if (!F) {
        const want = Math.round(L.w * L.d / BIRD.m2 * green(L.ward));
        F = [];
        for (let k = 0; k < want && n + F.length < BIRD.most; k++) {
          const seed = hash(L.x + k, L.z - k), at = tree(L, hash(k, L.x), hash(L.z, k));
          const g = birdMesh(Math.floor(seed * 97)); g.position.set(at.x, at.y, at.z); g.rotation.y = seed * 6.283; group.add(g);
          F.push({ g, L, seed, state: 'tree', hunger: hash(seed, 3), to: null, from: null, p: 0, n: 0 });
        }
        flocks.set(L.id, F);
      }
      n += F.length;
    }
    for (const [id, F] of flocks) if (!near.has(id)) { for (const b of F) group.remove(b.g); flocks.delete(id); }
  }
  function goTo(b, state, at) {
    const p = b.g.position;
    b.from = { x: p.x, y: p.y, z: p.z }; b.to = at; b.next = state; b.state = 'fly'; b.p = 0;
    b.len = Math.max(0.5, Math.hypot(at.x - p.x, at.y - p.y, at.z - p.z));
    b.g.rotation.set(0, Math.atan2(at.x - p.x, at.z - p.z), 0);
  }
  const draw = b => hash(b.seed, ++b.n);

  // what falls while he eats lies a while; hungry birds nearby come down for it (his food, their meal)
  const crumbs = new THREE.Group(); group.add(crumbs);
  for (let i = 0; i < 9; i++) { const m = new THREE.Mesh(crumbGeo, crumbMat); crumbs.add(m); }
  let bait = null;
  function drop(at) {
    if (!bait || Math.hypot(at.x - bait.x, at.z - bait.z) > 1.5) {
      bait = { x: at.x, z: at.z };
      crumbs.children.forEach((m, i) => { const cx = at.x + (hash(i, at.x) - 0.5) * 0.9, cz = at.z + (hash(at.z, i) - 0.5) * 0.9; m.position.set(cx, floor(cx, cz) + 0.008, cz); m.rotation.y = hash(i, 7) * 6; });
    }
    bait.t = BIRD.lie;
  }

  function tick(dt, { x, z, speed = 0, rain = 0, night = 0, dropped = null }) {
    t += dt;
    if (dropped) drop(dropped);
    if (bait && (bait.t -= dt) <= 0) bait = null;
    crumbs.visible = !!bait;
    if ((look -= dt) <= 0) { look = 2; gather(x, z); }
    const hide = rain > BIRD.wet || night > 0.5, reach = BIRD.flush + BIRD.perSpeed * Math.abs(speed);
    for (const F of flocks.values()) for (const b of F) {
      const p = b.g.position, wings = b.g.userData.wings;
      if (b.state === 'fly') {
        b.p = Math.min(1, b.p + BIRD.fly * dt / b.len);
        const k = b.p, A = b.from, B = b.to;
        p.set(A.x + (B.x - A.x) * k, A.y + (B.y - A.y) * k + Math.sin(k * Math.PI) * Math.min(1.5, b.len * 0.15), A.z + (B.z - A.z) * k);
        const flap = Math.sin(t * 30 + b.seed * 9) * 0.9;
        wings[0].rotation.z = -flap; wings[1].rotation.z = flap;
        if (k >= 1) { b.state = b.next; wings[0].rotation.z = 1.35; wings[1].rotation.z = -1.35; }
        continue;
      }
      const atBait = bait && Math.hypot(p.x - bait.x, p.z - bait.z) < 1.2;
      const scared = Math.hypot(p.x - x, p.z - z) < (atBait && Math.abs(speed) < 0.1 ? BIRD.tame : reach);
      if (bait && !atBait && !hide && b.hunger > 0.15 && Math.hypot(p.x - bait.x, p.z - bait.z) < BIRD.smell && (b.state === 'grass' || !scared)) {
        const cx = bait.x + (draw(b) - 0.5) * 1.1, cz = bait.z + (draw(b) - 0.5) * 1.1; goTo(b, 'grass', { x: cx, z: cz, y: floor(cx, cz) }); continue;
      }
      if (b.state === 'grass') {
        b.hunger = Math.max(0, b.hunger - BIRD.peck * dt);
        if (scared || hide || b.hunger < 0.1) { goTo(b, 'tree', tree(b.L, draw(b), draw(b))); continue; }
        // pecking, and a hop now and then
        b.g.rotation.x = Math.max(0, Math.sin(t * 5 + b.seed * 20)) * 0.5;
        if (draw(b) < dt * 0.4) { b.g.rotation.y += (draw(b) - 0.5) * 2.5; const nx = p.x + Math.sin(b.g.rotation.y) * 0.18, nz = p.z + Math.cos(b.g.rotation.y) * 0.18; p.set(nx, floor(nx, nz), nz); }
      } else {
        b.hunger = Math.min(1, b.hunger + BIRD.hunger * dt);
        if (!hide && b.hunger > 0.5) { const at = grass(b.L, draw(b), draw(b)); if (Math.hypot(at.x - x, at.z - z) > reach * 1.5) goTo(b, 'grass', at); }
      }
    }
  }
  return {
    group, tick,
    get count() { let n = 0; for (const F of flocks.values()) n += F.length; return n; },
    get list() { return [...flocks.values()].flat().map(b => ({ x: b.g.position.x, y: b.g.position.y, z: b.g.position.z, state: b.state })); },
  };
}
