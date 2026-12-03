// Building blocks for every kit: toon boxes / cylinders / spheres in the riso look, with materials shared by key so a
// street of seeded rooms costs a few dozen materials, not thousands. Kits build in metres, origin at the footprint
// centre on the floor, front facing +z.
import * as THREE from 'three';
import { toon, addInk } from '../look.js';

const MATS = new Map();
// a shared toon material: same colour + finish = same program and uniforms (don't use for walls that cut away)
export function tmat(color, o = {}) {
  const k = `${color}|${o.mat || ''}|${o.matAxis || 'x'}|${o.matScale || 1}|${o.unlit ? 1 : 0}|${o.map ? o.map.uuid : ''}|${o.shade ?? 0.5}`;
  let m = MATS.get(k);
  if (!m) { m = toon(color, o); MATS.set(k, m); }
  return m;
}
export const materialCount = () => MATS.size;

function part(geo, color, o = {}) {
  const m = new THREE.Mesh(geo, o.own ? toon(color, o) : tmat(color, o));
  if (o.ink !== false) addInk(m, o.ink || 0.01);
  return m;
}
export const box = (w, h, d, c, o) => part(new THREE.BoxGeometry(w, h, d), c, o);
export const cyl = (rt, rb, h, c, o, seg = 16) => part(new THREE.CylinderGeometry(rt, rb, h, seg), c, o);
export const ball = (r, c, o, sx = 1, sy = 1, sz = 1) => part(new THREE.SphereGeometry(r, 16, 12).scale(sx, sy, sz), c, o);
export const capsule = (r, l, c, o) => part(new THREE.CapsuleGeometry(r, l, 4, 10), c, o);
export const torus = (r, t, c, o, arc = Math.PI * 2) => part(new THREE.TorusGeometry(r, t, 8, 24, arc), c, o);
export const geoPart = part;

// place and return (chainable inside g.add)
export function at(o, x, y, z, ry = 0) { o.position.set(x, y, z); o.rotation.y = ry; return o; }
// box sitting on y0 (its base at y0), centred at x, z
export const onFloor = (o, x, y0, z, h) => at(o, x, y0 + h / 2, z);

// a flat unlit picture (canvas art, posters, screens)
export function flatPic(w, h, tex) {
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h), tmat('#ffffff', { map: tex, unlit: true }));
}

// a plane / box whose UVs run in metres / tile, so a seamless finish texture tiles at its real size. o.u0 / o.v0 (metres)
// shift the pattern, so wall pieces cut around a window keep one continuous pattern
export function tiledBox(w, h, d, tex, tile, o = {}) {
  const g = new THREE.BoxGeometry(w, h, d), uv = g.attributes.uv, n = g.attributes.normal;
  for (let i = 0; i < uv.count; i++) {
    const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i));
    const [su, sv] = ax > 0.5 ? [d, h] : ay > 0.5 ? [w, d] : [w, h];
    uv.setXY(i, (uv.getX(i) * su + (o.u0 || 0)) / tile, (uv.getY(i) * sv + (o.v0 || 0)) / tile);
  }
  const m = new THREE.Mesh(g, o.own ? toon('#ffffff', { ...o, map: tex }) : tmat('#ffffff', { ...o, map: tex }));
  if (o.ink !== false) addInk(m, o.ink || 0.01);
  return m;
}

// canvas texture helper (repeat wrapping, sRGB)
export function canvasTex(w, h, draw, repeat = true) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

// footprint of a group in its own frame (x, z extents), for layout and colliders
export function footprint(g) {
  const b = new THREE.Box3().setFromObject(g);
  return { w: b.max.x - b.min.x, d: b.max.z - b.min.z, h: b.max.y };
}
