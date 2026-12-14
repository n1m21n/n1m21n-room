// The night round (plan 23 A2, GTA V reference): GTA's deferred renderer adds every lamp's light to the frame one by one,
// so a street at night has a pool under every lamp however many there are. The toon shader here lights at most 16 (MAXL,
// lights.js), the nearest; the rest of the street went dark. This bakes a soft pool on the ground under every lamp of a
// chunk: one merged disc mesh, vertex-coloured (the lamp's colour at the centre, fading to nothing at the rim), drawn
// over the ground. Its strength follows the night (setPools, called by main.js), so it fades in at dusk with the lamps.
// The real lights still shade the nearest faces (walls, people, cars); the pools only carry the ground.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const POOL = {
  sodium: { col: '#FFDDAA', k: 1.1, r: 7 },     // plan 26 D2: was #FFC28A x 2.5, which turned dusk-tinted asphalt red       // k: the ground's own colour is lit to (1 + k) times at the centre
  led:    { col: '#FFEAD6', k: 1.2, r: 8 },
  canopy: { col: '#EAF4FF', k: 0.7, r: 5 },
  tube:   { col: '#E6F2FF', k: 0.8, r: 3.5 },
};
// out = ground * (1 + pool * uK): the pool lights the ground's own colour (a lamp on asphalt stays asphalt), and the
// plate's alpha is kept (the compositor reads it as coverage; a plain additive material wrote black there)
const U = { uK: { value: 0 } };
export const POOL_MAT = new THREE.ShaderMaterial({
  name: 'lamp-pools', uniforms: U,
  vertexShader: `attribute vec3 color; varying vec3 vC; void main(){ vC = color; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: `uniform float uK; varying vec3 vC; void main(){ gl_FragColor = vec4(vC * uK, 1.0); }`,
  transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation,
  blendSrc: THREE.DstColorFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
  polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
});
export const setPools = k => { U.uK.value = k; };

// lights: [{ x, y, z, kind }] in the frame the mesh will sit in; y0: the ground height there (or a function of the light)
export function poolMesh(lights, y0 = 0) {
  const gs = [], c = new THREE.Color(), kept = [];
  for (const l of lights) {
    const P = POOL[l.kind]; if (!P) continue;
    // the pools multiply the ground (dst * (1 + k)), so stacked ones compound: a row of stall tubes over one patch ran
    // past what the plate holds (a black square after the bloom). One pool for lamps closer than half its radius
    if (kept.some(q => q.kind === l.kind && Math.hypot(q.x - l.x, q.z - l.z) < P.r * 0.5)) continue; kept.push(l);
    const g = new THREE.CircleGeometry(P.r, 20).rotateX(-Math.PI / 2), pos = g.attributes.position, col = new Float32Array(pos.count * 3);
    c.set(P.col);
    for (let i = 0; i < pos.count; i++) {
      const d = Math.hypot(pos.getX(i), pos.getZ(i)) / P.r, f = P.k * (1 - d) * (1 - d);     // a soft quadratic fall-off
      col[i * 3] = c.r * f; col[i * 3 + 1] = c.g * f; col[i * 3 + 2] = c.b * f;
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.deleteAttribute('uv'); g.deleteAttribute('normal');
    g.translate(l.x, typeof y0 === 'function' ? y0(l) : y0, l.z); gs.push(g);
  }
  if (!gs.length) return null;
  const m = new THREE.Mesh(mergeGeometries(gs, false), POOL_MAT); m.renderOrder = 2; m.name = 'pools';
  m.userData.noCollide = true; m.userData.noBake = true;
  gs.forEach(g => g.dispose());
  return m;
}
