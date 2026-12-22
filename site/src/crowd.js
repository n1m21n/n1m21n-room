// Crowd: everyone in the lane is a version of HIM. One rig (media/man/man.glb), cloned; a seed picks the rest.
//   body    height, build, belly, shoulder width, head shape (bone scales; children counter-scaled)
//   face    his expression textures, re-skinned and re-drawn: eye size / spacing / tilt / iris, brows, mouth style,
//           moustache, beard, dot, glasses, blush, mole
//   hair    colour + style (his crop, bald, bun, long, ponytail, cap, turban, topi)
//   clothes hippie and funky for everyone: prints (tie-dye, paisley, rainbow, flower, patchwork, sun), tee / tunic / vest /
//           poncho / maxi / jacket / wrap, flares, headband, beads, a flower; shoes
//   motion  his walk gait (player.js) and his seated pose, on their own bones; blink from face-sleep
// genPerson(seed, overrides) is deterministic: the same seed is the same person.
import * as THREE from 'three'; import { BODY_MAT } from './world/materials.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { addToes } from './anim/toes.js';
import { clone as skClone } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { headKind, makeHead } from './open/surreal.js';
import { toon, addInk, mesh, hullGeometry, hullVert, INK_LAYER } from './look.js';
import { batchKey, batchMat, batchAttrs } from './batch.js';
import { genBody, bodyParams, fieldFrom, faceField, headFromBody, PKEYS, statureFit } from './body.js';
import { POSES } from './man.js'; import { mergeByMaterial, pruneBones } from './mergeparts.js';
import { HEAD as HEAD_SHAPES, EYES as EYE_SHAPES, BROWS as BROW_SHAPES, NOSE as NOSE_SHAPES, MOUTH as MOUTH_SHAPES, HAIR as HAIR_STYLES, BODY, IRIS,
  pickPart, pickQuirk, headMorph, morphGeometry, morphGeometrySteps, refineFront, morphEar, hairGeometry, paintFace, paintFaceSteps } from './creator.js';
import { relaxHands, ik2 } from './acts.js';
import { makeBodyClock, waveAt } from './world/bodyrhythm.js';
import { get, ensure, applyClip, sampleRoot } from './anim/clips.js';

// ---------------------------------------------------------------- seeded random
export function rng(seed) {
  let a = (seed * 2654435761) >>> 0 || 1;
  const f = () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  f.pick = arr => arr[Math.floor(f() * arr.length)];
  f.range = (lo, hi) => lo + f() * (hi - lo);
  f.chance = p => f() < p;
  f.wpick = obj => { const e = Object.entries(obj), tot = e.reduce((s, [, w]) => s + w, 0); let x = f() * tot; for (const [k, w] of e) if ((x -= w) <= 0) return k; return e[0][0]; };
  return f;
}

// ---------------------------------------------------------------- palettes (riso: his colours + the lane's)
const SKIN = ['#F7A39F', '#F5B8A8', '#F2B49A', '#EDA486', '#E3967A', '#D98B70', '#CE8068', '#C27762', '#E8A49C'];   // riso range: his pink to deep tan; darker reads as a black hole under the toon shade
const HAIR = { black: '#1A1438', brown: '#3E2A3A', grey: '#8D8FB8', white: '#E8E6F4', henna: '#B0432E', blue: '#2E3BDB' };
const CLOTH = ['#E0368F', '#3B2BB0', '#2E3BDB', '#1E1A6E', '#6A4BE0', '#B8B5F0', '#F4F1E8', '#E8263F', '#F29A2E', '#F6E27A',
  '#2AA198', '#1F7A5C', '#7FA6FF', '#C0568E', '#141026', '#E9B23C', '#9AD0C2'];
const PANTS = ['#3A49C9', '#232A8F', '#5A5480', '#B9BCD6', '#6B4E3A', '#C0568E', '#E9B23C', '#2AA198', '#6A4BE0', '#8C5A3C'];
const FUNK = ['#E0368F', '#F29A2E', '#F6E27A', '#9AD0C2', '#7FA6FF', '#6A4BE0', '#B8B5F0', '#E8263F', '#2AA198', '#C0568E', '#1F7A5C', '#E9B23C', '#3B2BB0', '#F4F1E8'];
const SHOE = [['#141026', '#E8263F'], ['#F4F1E8', '#3B2BB0'], ['#6B4E3A', '#141026'], ['#E0368F', '#141026'], ['#141026', '#141026'], ['#B8B5F0', '#E0368F']];
const shadeOf = (hex, k = 0.72) => { const c = new THREE.Color(hex), h = {}; c.getHSL(h); return '#' + new THREE.Color().setHSL((h.h + 0.93) % 1, Math.min(1, h.s * 1.1 + 0.1), h.l * k).getHexString(); };

// ---------------------------------------------------------------- the generator: a plain description of one person
// Every part goes through the creator (creator.js): preset per part, sliders nudged by the seed. Pin anything with o:
//   genPerson(7, { head: 'heart', eyes: 'droopy', hair: 'afro' })  or  { eyes: { shape: 'round', gap: 20 } }
export function genPerson(seed, o = {}) {
  const r = rng(seed);
  const fem = o.fem ?? r.chance(0.45);
  const age = o.age ?? r.wpick({ kid: 0.08, young: 0.42, mid: 0.32, old: 0.18 });
  const hairCol = o.hairCol ?? (age === 'old' ? r.pick([HAIR.grey, HAIR.white, HAIR.henna]) : r.wpick({ [HAIR.black]: 6, [HAIR.brown]: 3, [HAIR.henna]: 0.6, [HAIR.blue]: 0.4 }));
  // the plain default (plan 33 F) is 'everyday': no wrap, no dot, no turban / topi; style 'lane' asks for those
  const everyday = o.style !== 'lane';
  // the town dresses hippie and funky, everyone (owner, 2026-12-05): prints, fringe, ponchos, maxi dresses, flares, beads
  const dress = o.dress ?? (fem
    ? r.wpick({ tee: 2, tunic: 2, maxi: 2.2, vest: 1.4, poncho: 1, jacket: 0.8, ...(everyday ? {} : { wrap: age === 'young' ? 0.6 : 1.6 }) })
    : r.wpick({ tee: 3, tunic: 2.4, vest: 2, poncho: 1.2, jacket: 1 }));
  const top = o.top ?? r.pick(FUNK);
  let accent = r.pick(FUNK); if (accent === top) accent = FUNK[(FUNK.indexOf(top) + 5) % FUNK.length];
  let third = r.pick(FUNK); if (third === top || third === accent) third = FUNK[(FUNK.indexOf(third) + 3) % FUNK.length];
  // the creator's parts (each its own sub-seed, so pinning one part never reshuffles the others)
  const part = (k, menu, i) => pickPart(rng(seed * 31 + i), k, menu, fem, age, o[k]);
  // the body: its own sub-seed, a factor model over ANSUR measures (body.js); pin with o.body = { type: 'heavy', fat: 1 }
  const B = genBody(rng(seed * 31 + 10), fem, age, o.body || {}), hb = headFromBody(B);
  const body = part('body', BODY, 1), head0 = part('head', HEAD_SHAPES, 2), eyes = part('eyes', EYE_SHAPES, 3);
  const brows = part('brows', BROW_SHAPES, 4), nose = part('nose', NOSE_SHAPES, 5);
  let mouth = part('mouth', MOUTH_SHAPES, 6);
  let hair = part('hair', HAIR_STYLES, 7);
  if (everyday && !o.hair && (hair.cover === 'turban' || hair.cover === 'topi')) hair = pickPart(rng(seed * 31 + 7), 'hair', HAIR_STYLES, fem, age, rng(seed * 31 + 9).pick(fem ? ['bob', 'long', 'ponytail', 'wavy', 'bun'] : ['crop', 'sidepart', 'buzz', 'curly', 'cap']));
  const rr = rng(seed * 31 + 8);
  if (!o.mouth && mouth.shape === 'spiral') mouth = pickPart(rng(seed * 31 + 6), 'mouth', MOUTH_SHAPES, fem, age, rng(seed * 31 + 11).pick(fem ? ['lips', 'line', 'small'] : ['line', 'small', 'wide']));   // the coil is his alone
  const quirk = pickQuirk(rng(seed * 31 + 12), o.quirk);     // everyone else gets one strange face part of their own (creator.js)
  const head = { ...head0 }; if (!o.head || typeof o.head === 'string') for (const k in hb) head[k] = (head[k] || 0) + hb[k];
  eyes.iris = rr.pick(IRIS);
  if (age === 'kid') { eyes.gap = (eyes.gap || 0) - 8; }
  mouth.col = mouth.shape === 'spiral' ? rr.pick(['#F6E27A', '#F6E27A', '#E0368F', '#7FA6FF', '#9AD0C2', '#F29A2E']) : rr.pick(['#B03A5B', '#8E2C48', '#C0568E', '#7A3B4F']);
  const ears = { size: o.ears?.size ?? rr.range(0.78, 1.02), stick: o.ears?.stick ?? (rr.chance(0.3) ? rr.range(0.1, 0.35) : rr.range(0, 0.08)) };
  const baseH = age === 'kid' ? rr.range(0.66, 0.76) : (fem ? rr.range(0.88, 0.97) : rr.range(0.94, 1.06)) * (age === 'old' ? 0.97 : 1);
  const P = {
    seed, fem, age, h: o.h ?? (age === 'kid' ? baseH : B.ratio.stature * (age === 'old' ? 0.98 : 1)),
    skin: o.skin ?? r.pick(SKIN),
    body: {
      type: B.type, B, build: o.build ?? B.ratio.hipBreadth, belly: o.belly ?? B.extra.belly,
      shoulders: o.shoulders ?? B.ratio.biacromial, headSize: age === 'kid' ? 1.12 : 1,
      stoop: age === 'old' ? rr.range(0.06, 0.18) : rr.range(0, 0.04),
    },
    head, eyes, brows, nose, mouth, ears, quirk,
    hair: { ...hair, style: hair.shape, col: hairCol, hi: rr.pick(['#7FA6FF', '#B8B5F0', '#E0368F', '#9AD0C2']) },
    marks: {
      tache: !fem && age !== 'kid' && mouth.shape !== 'spiral' && rr.chance(age === 'young' ? 0.3 : 0.6) ? rr.pick(['bar', 'curl', 'thin']) : null,
      beard: !fem && age !== 'kid' && rr.chance(age === 'old' ? 0.45 : 0.25) ? rr.pick(['stubble', 'full']) : null,
      dot: fem && !everyday && rr.chance(0.6) ? rr.pick(['#E8263F', '#B03A5B', '#141026']) : null,
      glasses: rr.chance(age === 'old' ? 0.55 : 0.18) ? rr.pick(['#141026', '#6B4E3A', '#E0368F', '#B8B5F0']) : null,
      blush: rr.chance(0.4) ? rr.range(0.12, 0.32) : 0,
      freckles: rr.chance(0.15),
      wrinkles: age === 'old' || (age === 'mid' && rr.chance(0.3)),
      mole: rr.chance(0.2) ? [rr.range(300, 720), rr.range(560, 860)] : null,
      ...o.marks,
    },
    face: { mood: o.mood ?? r.pick(['neutral', 'calm', 'content', 'neutral', 'bored', 'curious', 'absorbed']) },
    clothes: {
      dress, top, accent, third,
      pattern: o.pattern ?? r.wpick({ tiedye: 3, paisley: 2, rainbow: 2, flower: 1.5, patch: 1.4, liquid: 1.4, sun: 1, stripe: 0.8, dots: 0.6, check: 0.4 }),
      pants: dress === 'wrap' ? accent : r.pick(PANTS),
      flare: dress !== 'wrap' && dress !== 'maxi' && age !== 'kid' && r.chance(0.65),                // bell bottoms
      pantsPat: dress !== 'wrap' && dress !== 'maxi' && r.chance(0.3) ? r.pick(['patch', 'rainbow', 'flower']) : null,
      vest: r.pick(['#8C5A3C', '#B67D4C', '#6B4A5E', accent]),                                      // suede, or the accent
      headband: age !== 'kid' && r.chance(0.35) ? r.pick(FUNK) : null,
      beads: r.chance(0.45) ? [r.pick(FUNK), r.pick(FUNK)] : null,
      flower: fem && r.chance(0.3) ? r.pick(['#F6E27A', '#E0368F', '#F4F1E8', '#F29A2E']) : null,
      inner: r.pick(['#F4F1E8', '#141026', '#F6E27A', '#B8B5F0', '#E8263F', '#9AD0C2']),
      shoe: r.pick(SHOE),
      ...o.clothes,                                                                                  // a post's own dress (occupancy_view.js)
      collar: r.chance(0.5) ? accent : top,
    },
    carry: o.carry ?? (everyday ? r.wpick({ none: 4, phone: 1.6, backpack: 1, tote: 1.2, cup: 0.7 }) : r.wpick({ none: 4, satchel: 1, phone: 1.2, backpack: dress === 'wrap' ? 0 : 0.8, veg: 0.8 })),
    gait: { speed: o.speed ?? (age === 'old' ? r.range(0.6, 0.8) : age === 'kid' ? r.range(1.1, 1.5) : r.range(0.85, 1.35)), bounce: r.range(0.7, 1.3), arms: r.range(0.6, 1.2) },
  };
  // step 17 (D7, tired): o.tired 0-1, how worn out the sim says they are (together.js moodOn worn): a slower step, a
  // deeper stoop, smaller arm swing. After every draw, so the same seed still makes the same person
  const t = Math.max(0, Math.min(1, o.tired || 0));
  P.worn = t;
  if (t) { P.gait.speed *= 1 - TIRED.speed * t; P.gait.arms *= 1 - TIRED.arms * t; P.body.stoop += TIRED.stoop * t; }
  return P;
}
export const TIRED = { speed: 0.3, arms: 0.45, stoop: 0.12 };   // at worn = 1: 30% slower, about half the swing, bent over

// ---------------------------------------------------------------- cloth prints (tileable left to right: they wrap round the body)
// the open world paints shirts at half size, as it does faces (setFacePx): people are small there
let TEE_PX = 256;
const MORPH_STEP = 800, TIEDYE_ROWS = 32;   // head points reshaped, and tie-dye rows painted, a build step (each about 1 ms on the test Mac)
const _MORPH_NOTE = 0; void _MORPH_NOTE;                            // head points reshaped a build step (about 1 ms on the test Mac)
export const setTeePx = n => { TEE_PX = n; };
function teeTex(C, seed, p = C.pattern) { const it = teeTexSteps(C, seed, p); for (;;) { const x = it.next(); if (x.done) return x.value; } }
// the same, a yield every TIEDYE_ROWS rows of a tie-dye (painted pixel by pixel): a walker's shirt over a few build steps
function* teeTexSteps(C, seed, p = C.pattern) {
  const r = rng(seed + 3), cv = document.createElement('canvas'); cv.width = cv.height = p === 'tiedye' ? Math.min(128, TEE_PX) : TEE_PX;   // tie-dye is soft bands painted pixel by pixel: a quarter of the pixels looks the same and paints four times as fast
  const g = cv.getContext('2d', { willReadFrequently: true }), a = C.top, b = C.accent, c3 = C.third || b, cols = [a, b, c3];   // D0: read back below; a CPU canvas keeps that off the GPU
  if (p !== 'tiedye') g.scale(cv.width / 256, cv.height / 256);   // the prints are drawn on a 256 square; tie-dye goes pixel by pixel
  g.fillStyle = a; g.fillRect(0, 0, 256, 256);
  g.fillStyle = b;
  if (p === 'tiedye') {                            // a spiral of soft bands from a crumpled centre
    const n = cv.width, h = n / 2, im = g.getImageData(0, 0, n, n), rgbs = [a, b, c3, b].map(h => { const k = new THREE.Color(h); return [k.r, k.g, k.b].map(v => Math.round(Math.pow(v, 1 / 2.2) * 255)); });
    const turns = r.range(2.5, 4.5), wob = r.range(0.06, 0.14);
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      if (x === 0 && y && y % TIEDYE_ROWS === 0) yield 'person';
      const dx = (x - h) / h, dy = (y - h) / h, rad = Math.hypot(dx, dy), ang = Math.atan2(dy, dx);
      let f = (rad * turns + ang / (Math.PI * 2) + Math.sin(ang * 5 + rad * 9) * wob) % 1; if (f < 0) f += 1;
      const i = Math.floor(f * 4), j = (i + 1) % 4, t = Math.max(0, (f * 4 - i - 0.75) * 4), o = (y * n + x) * 4;
      for (let k = 0; k < 3; k++) im.data[o + k] = rgbs[i][k] + (rgbs[j][k] - rgbs[i][k]) * t;
    }
    g.putImageData(im, 0, 0);
  }
  if (p === 'paisley') for (let k = 0; k < 14; k++) {    // teardrops, a curled tail, a dot inside
    const x = (k % 4) * 64 + 32 + ((k >> 2) % 2) * 32, y = Math.floor(k / 4) * 70 + 34, s = r.range(0.8, 1.15), rot = r.range(-0.8, 0.8);
    for (const dxw of [0, -256, 256]) {
      g.save(); g.translate(x + dxw, y); g.rotate(rot); g.scale(s, s);
      g.fillStyle = cols[1 + (k % 2)]; g.beginPath(); g.arc(0, 8, 16, 0, Math.PI * 2); g.fill();
      g.beginPath(); g.moveTo(-15, 4); g.quadraticCurveTo(-8, -26, 14, -24); g.quadraticCurveTo(4, -14, 15, 6); g.fill();
      g.fillStyle = a; g.beginPath(); g.arc(1, 8, 7, 0, Math.PI * 2); g.fill(); g.fillStyle = cols[2 - (k % 2)]; g.beginPath(); g.arc(1, 8, 3.5, 0, Math.PI * 2); g.fill();
      g.restore();
    }
  }
  if (p === 'rainbow') { const band = [a, b, c3, '#F6E27A', '#E0368F', '#7FA6FF'], w = 256 / band.length;
    band.forEach((col, k) => { g.fillStyle = col; g.beginPath(); g.moveTo(0, k * w); for (let x = 0; x <= 256; x += 8) g.lineTo(x, k * w + Math.sin(x / 256 * Math.PI * 4) * 9); g.lineTo(256, 256); g.lineTo(0, 256); g.fill(); }); }
  if (p === 'flower') for (let k = 0; k < 9; k++) {      // daisies
    const x = (k % 3) * 85 + 42 + (Math.floor(k / 3) % 2) * 42, y = Math.floor(k / 3) * 85 + 42, R = r.range(16, 26);
    for (const dxw of [0, -256, 256]) { g.fillStyle = cols[1 + (k % 2)];
      for (let i = 0; i < 6; i++) { const t = i / 6 * Math.PI * 2; g.beginPath(); g.ellipse(x + dxw + Math.cos(t) * R * 0.75, y + Math.sin(t) * R * 0.75, R * 0.5, R * 0.3, t, 0, Math.PI * 2); g.fill(); }
      g.fillStyle = '#F6E27A'; g.beginPath(); g.arc(x + dxw, y, R * 0.3, 0, Math.PI * 2); g.fill(); }
  }
  if (p === 'patch') { const pal = [a, b, c3, '#F6E27A', '#9AD0C2', '#C0568E', '#E9B23C'];   // squares sewn together, stitches showing
    for (let y = 0; y < 256; y += 64) for (let x = 0; x < 256; x += 64) { g.fillStyle = r.pick(pal); g.fillRect(x, y, 64, 64); }
    g.strokeStyle = '#F4F1E8'; g.lineWidth = 3; g.setLineDash([7, 6]); for (let k = 0; k <= 256; k += 64) { g.beginPath(); g.moveTo(k + 4, 0); g.lineTo(k + 4, 256); g.moveTo(0, k + 4); g.lineTo(256, k + 4); g.stroke(); } g.setLineDash([]); }
  if (p === 'sun') for (let i = 0; i < 16; i++) { g.fillStyle = cols[1 + (i % 2)]; g.beginPath(); g.moveTo(128, 128); g.arc(128, 128, 200, i / 16 * Math.PI * 2, (i + 0.5) / 16 * Math.PI * 2); g.fill(); }
  if (p === 'cloudsky') { g.fillStyle = '#2F6FE0'; g.fillRect(0, 0, 256, 256); g.fillStyle = '#FBF8F0';   // the surreal layer: a top cut from the sky
    for (let i = 0; i < 9; i++) { const x = (i % 3) * 86 + r.range(0, 40), y = Math.floor(i / 3) * 86 + r.range(20, 50); for (const [dx, dy, rad] of [[0, 0, 16], [18, -8, 20], [38, 0, 15]]) { g.beginPath(); g.arc(x + dx, y + dy, rad, 0, Math.PI * 2); g.fill(); } } }
  if (p === 'eyes') for (let y = 32; y < 256; y += 64) for (let x = (y > 128 ? 32 : 0) + 24; x < 256; x += 64) {   // or one that looks back
    for (const [col, rx, ry] of [['#FBF8F0', 22, 13], ['#2AA198', 9, 9], ['#141026', 4, 4]]) { g.fillStyle = col; g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); g.fill(); } }
  if (p === 'stripe') { const w = r.range(10, 28), gap = r.range(18, 46); for (let y = 0; y < 256; y += w + gap) g.fillRect(0, y, 256, w); }
  if (p === 'check') { g.globalAlpha = 0.55; for (let x = 0; x < 256; x += 48) g.fillRect(x, 0, 18, 256); for (let y = 0; y < 256; y += 48) g.fillRect(0, y, 256, 18); g.globalAlpha = 1; }
  if (p === 'dots') for (let y = 12; y < 256; y += 32) for (let x = (y / 32 % 2) * 16 + 8; x < 256; x += 32) { g.beginPath(); g.arc(x, y, 6, 0, Math.PI * 2); g.fill(); }
  if (p === 'block') { g.fillRect(0, 128, 256, 128); }
  if (p === 'liquid') for (let k = 0; k < 6; k++) { g.fillStyle = cols[k % 3]; g.beginPath(); const y0 = k * 48 - 20; g.moveTo(0, y0); for (let x = 0; x <= 256; x += 8) g.lineTo(x, y0 + Math.sin(x / 35 + k * 1.7) * 14); g.lineTo(256, y0 + 50); g.lineTo(0, y0 + 50); g.fill(); }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

// ---------------------------------------------------------------- the rig
let base = null;
export async function loadCrowdBase() {
  if (base) return base;
  base = (async () => {
    const gltf = await new GLTFLoader().loadAsync('/media/man/man.glb');
    addToes(gltf.scene);
    return gltf.scene;
  })();
  return base;
}

const CYC = ['cycle_walk_slow', 'cycle_walk', 'cycle_walk_brisk'];
// the drawn walk (person.walk): the thigh swings ±THIGH_SWING/2 at full amplitude, full from AMP_V m/s; a wrap or maxi
// skirt shortens it. AMP_MIN keeps cadence() finite at a standstill
const THIGH_SWING = 0.9, AMP_V = 1.1, AMP_MIN = 0.05, SHORT = d => d === 'wrap' ? 0.6 : d === 'maxi' ? 0.7 : 1;
const e = new THREE.Euler(), q = new THREE.Quaternion(), m4 = new THREE.Matrix4();

// a group on a bone whose axes are the model's (x right, y up, z forward) at rest: rigid add-ons are placed in plain model space
function frame(root, bone) {
  root.updateMatrixWorld(true);
  m4.copy(root.matrixWorld).invert().multiply(bone.matrixWorld);
  const pos = new THREE.Vector3(), quat = new THREE.Quaternion(), scl = new THREE.Vector3();
  m4.decompose(pos, quat, scl);
  const f = new THREE.Group(); f.quaternion.copy(quat).invert(); f.scale.set(1 / scl.x, 1 / scl.y, 1 / scl.z);
  f.userData.at = pos;                             // the joint's model-space position
  bone.add(f);
  return f;
}

// his rig's ~38 skinned pieces are merged by material (mergeparts.js): ~11 a head, same look, same skeleton

const BODY_MESHES = new Set(['skin', 'tee', 'pants', 'collar']);
// One outline per person instead of one per part: the skinned parts' hulls (same skeleton, bind and place) merged into
// two meshes, the body's (kept at every distance) and the fine parts' (collar, ear, lace, sole: open/main.js fine() drops
// those past 18 m, as it did each hull), every vertex carrying its own part's line width (aW). ~11 hull draws a head
// were ~a third of the town's draw calls on the iPad profile.
export const INKED_PARTS = new Set(['skin', 'tee', 'pants', 'hair', 'boot', 'face']);
const hullVertW = hullVert.replace('uniform float uW;', 'uniform float uW; attribute float aW;').replace('n * uW * j', 'n * aW * uW * j');
if (!hullVertW.includes('aW * uW * j')) throw new Error('crowd: look.js hull shader changed; update hullVertW');
// The plain painted parts (no picture on them: skin, boots, soles; and the small ones, ears, collar, laces) merged the same
// way into two skinned meshes with their colours per vertex (batch.js's look), their outlines moved along. Run before
// mergeHulls. Returns the meshes left.
const SMALL_PARTS = new Set(['collar', 'ear', 'lace']), OWN_FILL = new Set(['face', 'hair', 'hair_hi']);
function mergeFills(meshes) {
  const groups = new Map(), out = [];
  for (const o of meshes) {
    const part = o.userData.part, mt = o.material;
    if (!o.parent || !o.isSkinnedMesh || OWN_FILL.has(part) || mt.uniforms.uHasMap?.value || mt.polygonOffset || !mt.uniforms.uShadeCol) { out.push(o); continue; }
    const small = SMALL_PARTS.has(part);
    const k = small + '|' + batchKey(mt) + '|' + o.parent.uuid + '|' + o.matrix.elements.join(',') + '|' + o.bindMatrix.elements.join(',');
    if (!groups.has(k)) groups.set(k, []); groups.get(k).push(o);
  }
  for (const list of groups.values()) {
    if (list.length < 2) { out.push(...list); continue; }
    const keys = ['position', 'normal', 'uv', 'skinIndex', 'skinWeight'].filter(k => list.every(o => o.geometry.attributes[k]));
    const geos = list.map(o => {
      const g = new THREE.BufferGeometry();
      for (const k of keys) g.setAttribute(k, o.geometry.attributes[k]);
      if (o.geometry.index) g.setIndex(o.geometry.index);
      return batchAttrs(g, o.material);
    });
    const allIdx = geos.every(g => g.index), noIdx = geos.every(g => !g.index);
    const merged = mergeGeometries(allIdx || noIdx ? geos : geos.map(g => g.index ? g.toNonIndexed() : g));
    if (!merged) { out.push(...list); continue; }
    const first = list[0], m = new THREE.SkinnedMesh(merged, batchMat(first.material));
    m.name = 'body'; m.userData.part = SMALL_PARTS.has(first.userData.part) ? 'collar' : 'skin'; m.frustumCulled = false;
    m.position.copy(first.position); m.quaternion.copy(first.quaternion); m.scale.copy(first.scale);
    first.parent.add(m); m.bind(first.skeleton, first.bindMatrix);
    for (const o of list) { for (const c of [...o.children]) { c.userData.part ??= o.userData.part; m.add(c); } o.removeFromParent(); o.material.dispose(); }
    out.push(m);
  }
  return out;
}
function mergeHulls(meshes) {
  const groups = new Map();
  for (const o of meshes) {
    if (!o.parent || !o.isSkinnedMesh) continue;
    for (const h of o.children.filter(c => c.isSkinnedMesh && c.layers.mask !== 1 && c.material.uniforms?.uW && c.skeleton === o.skeleton)) {
      const k = INKED_PARTS.has(h.userData.part ?? o.userData.part) + '|' + o.parent.uuid + '|' + o.matrix.elements.join(',') + '|' + o.bindMatrix.elements.join(',');
      if (!groups.has(k)) groups.set(k, []); groups.get(k).push({ o, h });
    }
  }
  for (const list of groups.values()) {
    if (list.length < 2) continue;
    const keys = ['position', 'skinIndex', 'skinWeight', 'normal'].filter(k => list.every(({ h }) => h.geometry.attributes[k]));
    const geos = list.map(({ h }) => {
      const g = new THREE.BufferGeometry(), n = h.geometry.attributes.position.count;
      for (const k of keys) g.setAttribute(k, h.geometry.attributes[k]);
      if (h.geometry.index) g.setIndex(h.geometry.index);
      g.setAttribute('aW', new THREE.BufferAttribute(new Float32Array(n).fill(h.material.uniforms.uW.value), 1));
      return g;
    });
    const allIdx = geos.every(g => g.index), noIdx = geos.every(g => !g.index);
    const merged = mergeGeometries(allIdx || noIdx ? geos : geos.map(g => g.index ? g.toNonIndexed() : g));
    if (!merged) continue;
    const m0 = list[0].h.material;
    const mat = new THREE.ShaderMaterial({ uniforms: { ...m0.uniforms, uW: { value: 1 }, uCut: { value: 0 } }, vertexShader: hullVertW, fragmentShader: m0.fragmentShader, side: m0.side });
    const hull = new THREE.SkinnedMesh(merged, mat); hull.name = 'ink'; hull.userData.part = list[0].h.userData.part ?? list[0].o.userData.part;
    hull.layers.set(INK_LAYER); hull.renderOrder = 1; hull.frustumCulled = false;
    const host = list[0].o; host.add(hull); hull.bind(host.skeleton, host.bindMatrix);
    for (const { h } of list) { h.removeFromParent(); h.material.dispose(); }
  }
}
// ---- the body field as a linear basis. The field (body.js) is near-linear in its inputs, so once per mesh we evaluate it
// at a reference body and at one step along each input, and keep the sparse per-vertex deltas (position, and normal by
// the field's Jacobian). A person is then the reference plus a weighted sum: ~0.3 ms instead of ~5 ms of field calls.
const P0 = Object.fromEntries(PKEYS.map(k => [k, /[GWD]$/.test(k) ? 1 : 0]));
const QUAD = new Set(['breast', 'thighG']);
const PSTEP = k => (P0[k] === 1 ? 0.25 : 0.5);              // a secant over a typical spread, not a tangent
const _J3 = new THREE.Matrix3();
const _rA = new THREE.Vector3(), _rB = new THREE.Vector3(), _rC = new THREE.Vector3(), _rP = new THREE.Vector3(), _rF = new THREE.Vector3(), _rS = new THREE.Vector3(), _rT = new THREE.Vector3(), _rq1 = new THREE.Quaternion(), _rq2 = new THREE.Quaternion(), _rq3 = new THREE.Quaternion();
function shapeAt(g, names, p) {
  const f = fieldFrom(p), mv = f.prep(names), Pa = g.attributes.position, Na = g.attributes.normal, SI = g.attributes.skinIndex.array, SW = g.attributes.skinWeight.array;
  const n = Pa.count, pos = Float32Array.from(Pa.array), nor = Na ? Float32Array.from(Na.array) : null, m4 = [null, null, null, null], ws = [0, 0, 0, 0];
  const at = (v, i) => {
    const j = i * 4; m4[0] = mv[SI[j]]; m4[1] = mv[SI[j + 1]]; m4[2] = mv[SI[j + 2]]; m4[3] = mv[SI[j + 3]];
    if (!m4[0] && !m4[1] && !m4[2] && !m4[3]) return false;
    ws[0] = SW[j]; ws[1] = SW[j + 1]; ws[2] = SW[j + 2]; ws[3] = SW[j + 3];
    return f(v, m4, ws);
  };
  const v = new THREE.Vector3(), a = new THREE.Vector3(), q = new THREE.Vector3(), nn = new THREE.Vector3(), e = 1e-3, E = _J3.elements;
  for (let i = 0; i < n; i++) {
    v.fromBufferAttribute(Pa, i); a.copy(v); if (at(a, i) === false) continue;
    pos[i * 3] = a.x; pos[i * 3 + 1] = a.y; pos[i * 3 + 2] = a.z;
    if (!nor) continue;
    for (let k = 0; k < 3; k++) { q.copy(v); q.setComponent(k, q.getComponent(k) + e); at(q, i); q.sub(a).divideScalar(e); E[k * 3] = q.x; E[k * 3 + 1] = q.y; E[k * 3 + 2] = q.z; }
    _J3.invert().transpose(); nn.fromBufferAttribute(Na, i).applyMatrix3(_J3).normalize();
    nor[i * 3] = nn.x; nor[i * 3 + 1] = nn.y; nor[i * 3 + 2] = nn.z;
  }
  return { pos, nor };
}
export const shapeStats = { builds: 0, ms: 0, people: 0, peopleMs: 0, worst: 0 };   // basis bakes (a handful a session) and spawn cost
function shapeBasis(g, names) {
  if (g._basis) return g._basis;
  const t0 = performance.now(); shapeStats.builds++;
  const base = shapeAt(g, names, P0), terms = [];
  const diff = (s1, s2, h, quad) => {                 // per-vertex slope (and curvature for the inputs that bend: breast, thigh)
    const n = base.pos.length / 3, lin = { idx: [], d: [] }, sq = { idx: [], d: [] };
    const A = (B, S, i) => B ? (S[i] - B[i]) : 0;
    for (let i = 0; i < n; i++) {
      const r1 = [], r2 = []; let b1 = false, b2 = false;
      for (const [arr, tol] of [['pos', 1e-6], ['nor', 1e-5]]) for (let c = 0; c < 3; c++) {
        const j = i * 3 + c, y1 = A(base[arr], s1[arr], j);
        let a = y1 / h, b = 0;
        if (quad) { const y2 = A(base[arr], s2[arr], j); b = (y2 - 2 * y1) / (2 * h * h); a = (y1 - b * h * h) / h; }
        r1.push(a); r2.push(b); if (Math.abs(a) > tol) b1 = true; if (Math.abs(b) > tol) b2 = true;
      }
      if (b1 || b2) { lin.idx.push(i); lin.d.push(...r1); }
      if (b2) { sq.idx.push(i); sq.d.push(...r2); }
    }
    return [lin, sq];
  };
  for (const k of PKEYS) {
    const h = PSTEP(k), quad = QUAD.has(k), s1 = shapeAt(g, names, { ...P0, [k]: P0[k] + h }), s2 = quad && shapeAt(g, names, { ...P0, [k]: P0[k] + 2 * h });
    const [lin, sq] = diff(s1, s2, h, quad);
    terms.push({ k, pow: 1, idx: Int32Array.from(lin.idx), d: Float32Array.from(lin.d) });
    if (quad) terms.push({ k, pow: 2, idx: Int32Array.from(sq.idx), d: Float32Array.from(sq.d) });
  }
  shapeStats.ms += performance.now() - t0;
  return (g._basis = { base, terms });
}
// a person's copy of g: own position and normal, everything else shared
function shaped(g, names, p) {
  const { base, terms } = shapeBasis(g, names), pos = base.pos.slice(), nor = base.nor && base.nor.slice();
  for (const { k, pow, idx, d } of terms) {
    const w = (p[k] - P0[k]) ** pow; if (Math.abs(w) < 1e-6) continue;
    for (let t = 0; t < idx.length; t++) {
      const i = idx[t] * 3, o = t * 6;
      pos[i] += w * d[o]; pos[i + 1] += w * d[o + 1]; pos[i + 2] += w * d[o + 2];
      if (nor) { nor[i] += w * d[o + 3]; nor[i + 1] += w * d[o + 4]; nor[i + 2] += w * d[o + 5]; }
    }
  }
  if (nor) for (let i = 0; i < nor.length; i += 3) { const l = Math.hypot(nor[i], nor[i + 1], nor[i + 2]) || 1; nor[i] /= l; nor[i + 1] /= l; nor[i + 2] /= l; }
  const out = new THREE.BufferGeometry();
  for (const [n, at] of Object.entries(g.attributes)) out.setAttribute(n, at);
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  if (nor) out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  out.setIndex(g.index); for (const gr of g.groups) out.addGroup(gr.start, gr.count, gr.materialIndex);
  out.computeBoundingBox(); out.computeBoundingSphere();
  return out;
}

// the closed-eye face a blink shows is painted the first time that head is drawn within LID_NEAR metres (an eyelid is under
// a pixel further off, and most people are never nearer), in the frame's idle tail (D0): never a hitch
const LID_NEAR = 10;
function lidWhenNear(head, paint) {
  const before = head.onBeforeRender;
  head.onBeforeRender = function (...a) {
    before.apply(this, a);
    const h = this.matrixWorld.elements, c = a[2].matrixWorld.elements;
    if (Math.hypot(h[12] - c[12], h[13] - c[13], h[14] - c[14]) > LID_NEAR) return;
    this.onBeforeRender = before;
    (globalThis.requestIdleCallback || (f => setTimeout(f, 1)))(paint, { timeout: 4000 });
  };
}

// build one person in the scene from a genPerson() description
export function makePerson(baseScene, P) {
  const t0 = performance.now(), it = makePersonSteps(baseScene, P); let r; while (!(r = it.next()).done); const dt = performance.now() - t0;
  shapeStats.people++; shapeStats.peopleMs += dt; shapeStats.worst = Math.max(shapeStats.worst, dt);
  return r.value;
}
// in steps (a few yields between the costly parts), so the open world can build one person over several frames
export function* makePersonSteps(baseScene, P) {
  const root = skClone(baseScene);
  if (!P._fit) { P.h *= statureFit(baseScene); P._fit = true; }     // the mesh's own height to the town's real statures (body.js)
  yield 'person';                                                    // plan 10 A1: clone, cloth, merge each a step
  const outer = new THREE.Group(), lift = new THREE.Group(); outer.add(lift); lift.add(root); outer.userData.crowd = true; outer.userData.reach = 3;   // lift: longer legs stand taller; reach: metres they and what they hold take up (world/cull.js)
  const C = P.clothes, sk = P.skin, skSh = shadeOf(sk, 0.6);
  const SKINS = {
    skin: [sk, { shadeCol: skSh, shade: 1, ink: 0.011 }],
    face: [null, { shadeCol: skSh, shade: 0.35, ink: 0.013 }],
    ear: [sk, { shadeCol: skSh, shade: 1, ink: 0.008 }],
    tee: [null, { shadeCol: shadeOf(C.top, 0.45), shade: 0.42, ink: 0.013, restUV: [1.5, 1.6] }],
    collar: [C.collar, { shadeCol: shadeOf(C.collar, 0.55), shade: 0.5, ink: 0.006 }],
    pants: [C.pants, { shadeCol: shadeOf(C.pants, 0.6), shade: 1, ink: 0.012, ...(C.pantsPat ? { restUV: [2, 1.4] } : {}) }],
    boot: [C.shoe[0], { shadeCol: shadeOf(C.shoe[0], 0.5), shade: 0.5, ink: 0.012 }],
    sole: [C.shoe[1], { shadeCol: shadeOf(C.shoe[1], 0.6), shade: 1, ink: 0.008 }],
    lace: [C.shoe[1], { shadeCol: shadeOf(C.shoe[1], 0.6), shade: 0.4, ink: 0.003 }],
    hair: [P.hair.col, { shadeCol: shadeOf(P.hair.col, 0.5), shade: 0.6, ink: 0.014, twoSided: true }],
    hair_hi: [P.hair.hi, { ink: false, unlit: true, onTop: true }],
  };
  const tee = yield* teeTexSteps(C, P.seed, headKind(P.seed) ? (P.seed % 2 ? 'cloudsky' : 'eyes') : C.pattern);
  if (C.pantsPat) yield 'person';
  const legs = C.pantsPat ? yield* teeTexSteps({ ...C, top: C.pants }, P.seed + 5, C.pantsPat) : null;
  yield 'person';
  const faces = {}, faceOf = n => faces[n] || (faces[n] = paintFace(P, n));
  let head = null;
  const meshes = mergeByMaterial(root);
  yield 'person';
  const morph = headMorph(P.head), hisHair = P.hair.style === 'his';
  const BB = P.body.B, bp = BB && bodyParams(BB), ff = BB && faceField(BB, P.quirk, P.mouth.w);
  for (const o of meshes) {
    const name = o.material.name, [color, opts] = SKINS[name] || ['#ff00ff', {}]; o.userData.part = name;
    if (name === 'face') yield 'person';                              // the face's refine and paint are steps of their own
    // the head shape is real geometry: face, ears and his hair all ride the same field
    if (name === 'face' || (hisHair && (name === 'hair' || name === 'hair_hi'))) o.geometry = yield* morphGeometrySteps(name === 'face' && ff ? refineFront(o.geometry) : o.geometry.clone(), name === 'face' && ff ? v => { ff(v); morph(v); } : morph, MORPH_STEP);   // a few thousand points a step
    let hull = null;
    if (bp && BODY_MESHES.has(name) && o.isSkinnedMesh && o.geometry.attributes.skinIndex) {
      const names = o.skeleton.bones.map(b => b.name);
      if (opts.ink !== false) hull = shaped(hullGeometry(o.geometry), names, bp);
      o.geometry = shaped(o.geometry, names, bp);
    }
    if (name === 'ear') o.geometry = morphEar(o.geometry.clone(), morph, P.ears);
    if (name === 'face' || hull) yield 'person';
    if ((name === 'hair' || name === 'hair_hi') && !hisHair) { o.removeFromParent(); continue; }
    if (name === 'face' && !faces[P.face.mood]) faces[P.face.mood] = yield* paintFaceSteps(P, P.face.mood);   // painted a layer a step
    const map = name === 'face' ? faceOf(P.face.mood) : name === 'tee' ? tee : name === 'pants' ? legs : null;
    o.material = toon(color, { mat: BODY_MAT[name], ...opts, map });
    if (opts.onTop) Object.assign(o.material, { side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6 });
    if (opts.twoSided) o.material.side = THREE.DoubleSide;
    o.frustumCulled = false;
    if (name === 'face') { head = o; const lid = { value: faceOf(P.face.mood) }; Object.assign(o.material.uniforms, { uLid: lid, uBlink: { value: 0 } }); lidWhenNear(o, () => { lid.value = faceOf('sleep'); }); }
    if (opts.ink !== false) addInk(o, opts.ink, { hull });
    if (hull || name === 'face') yield 'person';
  }
  const fills = mergeFills(meshes);
  yield 'person';
  mergeHulls(fills);
  yield 'person';
  const bones = {};
  root.traverse(o => { if (o.isBone) { bones[o.name] = o; o.userData.rest = o.quaternion.clone(); } });
  const HF = frame(root, bones.head), HP = frame(root, bones.hips), CH = frame(root, bones.chest), HR = frame(root, bones.handR), NF = frame(root, bones.neck);   // before the shape scales: add-ons grow with the body
  pruneBones(root);                                                 // after the frames: the bones that carry nothing are skipped by the renderer's walk

  root.scale.setScalar(P.h);
  // ---- body shape: bone scales, the next bone up counter-scaled so the change stays local
  const Bd = P.body, sc = (b, x, y, z) => bones[b]?.scale.set(x, y, z);
  sc('hips', Bd.build, 1, Bd.build);
  sc('spine', 1 + Bd.belly, 1, 1 + Bd.belly * 1.4);
  sc('chest', Bd.shoulders / (1 + Bd.belly), 1, 1 / (1 + Bd.belly * 1.4));
  sc('neck', 1 / (Bd.build * Bd.shoulders), 1, 1 / Bd.build);
  sc('head', Bd.headSize, Bd.headSize, Bd.headSize);
  for (const s of 'LR') sc('shoulder' + s, 1 / Bd.shoulders, 1, 1);
  if (BB) {
    // proportions are bone moves; girth is the field. All ratios are to his height, so they stay near 1.
    const R = BB.ratio, legs = R.crotchHeight, arms = R.armLength, torso = R.sittingHeight;
    sc('hips', 1, 1, 1); sc('spine', 1, torso, 1); sc('chest', 1, 1 / torso, 1); sc('neck', 1, 1, 1);
    sc('head', Bd.headSize * R.headCirc, Bd.headSize * R.headCirc, Bd.headSize * R.headCirc);
    for (const s of 'LR') {
      sc('shoulder' + s, 1, 1, 1);
      bones['upperarm' + s]?.position.multiplyScalar(1 + 0.16 * (R.biacromial - 1) / 0.124);   // the shoulder joint moves out by the breadth change
      sc('thigh' + s, 1, legs, 1); sc('foot' + s, 1, 1 / legs, 1);
      sc('upperarm' + s, 1, arms, 1); sc('hand' + s, 1, 1 / arms, 1);
    }
    lift.position.y = (legs - 1) * 0.9 * P.h;
  }

  // ---- rigid add-ons (hair styles, dress overlays, carried things)
  const add = (f, geo, col, x, y, z, o = {}) => { const m = mesh(geo, col, { mat: o.mat ?? 'fabric', ink: o.ink ?? 0.008, shadeCol: shadeOf(col, 0.55), shade: o.shade ?? 0.6, map: o.map ?? null }); m.position.set(x, y, z); if (o.rot) m.rotation.set(...o.rot); if (o.s) m.scale.set(...o.s); f.add(m); return m; };
  const hc = P.hair.col, hs = P.hair.style;
  const SKY = 0.215, SKR = 0.135;                  // skull centre above the head joint, skull radius (model space, metres)
  // the hairstyle: one shell mesh built for this head (creator.js), riding the head
  yield 'person';
  const hg = hairGeometry(P.hair, P.seed, morph);
  yield 'person';
  if (hg) { const m = new THREE.Mesh(hg, toon(hc, { mat: 'hair', shadeCol: shadeOf(hc, 0.5), shade: 0.6 })); m.material.side = THREE.DoubleSide; addInk(m, 0.012); m.position.copy(HF.userData.at).negate(); m.frustumCulled = false; HF.add(m);
    if (hg.userData.streaks) { const st = new THREE.Mesh(hg.userData.streaks, toon(P.hair.hi, { unlit: true })); Object.assign(st.material, { side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6 }); st.frustumCulled = false; m.add(st); } }
  yield 'person';
  const cv = P.hair.cover;
  if (cv === 'cap') { add(HF, new THREE.SphereGeometry(SKR * 1.18, 16, 8, 0, Math.PI * 2, 0, Math.PI * 0.47), C.accent, 0, SKY + 0.005, -0.005); add(HF, new THREE.BoxGeometry(0.2, 0.014, 0.12), C.accent, 0, SKY + 0.065, 0.155, { rot: [-0.12, 0, 0] }); }
  if (cv === 'turban') {                           // a wrapped dome: a raised, squashed shell, banded by wraps crossing at the front
    const tc = C.accent;
    add(HF, new THREE.SphereGeometry(SKR * 1.2, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.62), tc, 0, SKY - 0.005, -0.01, { s: [1.08, 0.95, 1.12], ink: 0.009 });
    for (const [k, t] of [[0, 0.32], [1, -0.32]]) add(HF, new THREE.TorusGeometry(SKR * 1.17, 0.022, 6, 22, Math.PI * 1.15), tc, 0, SKY + 0.035 + k * 0.02, -0.01, { rot: [Math.PI / 2 - 0.25, t, 0], s: [1.08, 1.12, 1], ink: 0.006 });
  }
  if (cv === 'topi') add(HF, new THREE.CylinderGeometry(SKR * 0.95, SKR * 1.04, 0.08, 16), '#F4F1E8', 0, SKY + 0.095, -0.01, { s: [1, 1, 1.15], ink: 0.006 });

  if (C.dress === 'tunic') add(HP, new THREE.CylinderGeometry(0.17, 0.23, 0.46, 14, 1, true), C.top, 0, -0.12, 0, { s: [1, 1, 0.78], ink: 0.009, map: tee });
  // ---- the hippie kit: fringe, ponchos, maxi dresses, flares, headbands, beads, a flower
  const fringe = (f, rx, rz, y, len, a0, a1, col, n = 26) => {   // strands round an ellipse, merged: one draw
    const gs = []; for (let i = 0; i < n; i++) { const t = a0 + (a1 - a0) * (i + 0.5) / n; gs.push(new THREE.BoxGeometry(0.009, len, 0.005).rotateY(t).translate(Math.sin(t) * rx, y - len / 2, Math.cos(t) * rz)); }
    add(f, mergeGeometries(gs), col, 0, 0, 0, { ink: 0.003 });
  };
  if (C.dress === 'vest') {                        // open at the front, fringe along the hem
    add(CH, new THREE.CylinderGeometry(0.15, 0.17, 0.34, 16, 1, true, 0.5, Math.PI * 2 - 1), C.vest, 0, -0.06, -0.005, { s: [1.08, 1, 0.86], ink: 0.008 }).material.side = THREE.DoubleSide;
    fringe(CH, 0.18, 0.155, -0.225, 0.09, 0.55, Math.PI * 2 - 0.55, C.vest, 30);
  }
  if (C.dress === 'poncho') {                      // a diamond of cloth over the shoulders, its print running round
    const pt = teeTex({ ...C, top: C.accent, accent: C.third, third: C.top }, P.seed + 9, C.pattern === 'tiedye' ? 'rainbow' : 'tiedye');   // its own print over the tee
    const m = add(CH, new THREE.CylinderGeometry(0.09, 0.36, 0.5, 4, 1, true), C.accent, 0, -0.09, 0, { rot: [0, Math.PI / 4, 0], s: [1, 1, 0.74], ink: 0.01, map: pt }); m.material.side = THREE.DoubleSide;
    fringe(CH, 0.3, 0.23, -0.335, 0.08, 0, Math.PI * 2, C.third, 44);
  }
  if (C.dress === 'maxi') add(HP, new THREE.CylinderGeometry(0.17, 0.33, 0.96, 18, 1, true), C.top, 0, -0.4, 0, { s: [1, 1, 0.85], ink: 0.009, map: tee });
  if (C.flare) for (const sd of 'LR') if (bones['shin' + sd] && bones['foot' + sd]) {   // bell bottoms: a cone from mid shin over the boot
    const fs = frame(root, bones['shin' + sd]), ff2 = frame(root, bones['foot' + sd]), d = ff2.userData.at.clone().sub(fs.userData.at); ff2.removeFromParent();
    const len = d.length(), geo = new THREE.CylinderGeometry(0.135, 0.058, len * 0.66, 12, 1, true).translate(0, -len * 0.31, 0);
    geo.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, -1, 0), d.normalize())).translate(d.x * len * 0.48, d.y * len * 0.48, d.z * len * 0.48);
    add(fs, geo, C.pants, 0, 0, 0, { ink: 0.007, map: legs }).material.side = THREE.DoubleSide;
  }
  if (C.headband) add(HF, new THREE.TorusGeometry(SKR * 1.03, 0.011, 6, 28), C.headband, 0, SKY - 0.005, 0.0, { rot: [Math.PI / 2 - 0.2, 0, 0], s: [1.04, 1.12, 1], ink: 0.004 });
  if (C.beads) { const gs = []; for (let i = 0; i < 18; i++) { const t = (i / 18 - 0.5) * Math.PI * 1.3; gs.push(new THREE.IcosahedronGeometry(0.0125, 0).translate(Math.sin(t) * 0.085, 0.12 - Math.cos(t) * 0.11 * (Math.abs(t) < 1.2 ? 1 : 0.6), 0.115 + Math.cos(t) * 0.02)); }
    add(CH, mergeGeometries(gs), C.beads[0], 0, 0, 0, { ink: 0.003, mat: 'plastic' });
    add(CH, new THREE.CircleGeometry(0.026, 12), C.beads[1], 0, 0.0, 0.135, { ink: 0.004, mat: 'plastic' }); }
  if (C.flower) { const gs = []; for (let i = 0; i < 6; i++) { const t = i / 6 * Math.PI * 2; gs.push(new THREE.SphereGeometry(0.022, 6, 4).scale(1, 0.5, 1).translate(Math.cos(t) * 0.024, 0, Math.sin(t) * 0.024)); }
    const fl = add(HF, mergeGeometries(gs), C.flower, 0.12, SKY + 0.02, 0.06, { rot: [0.4, 0, -0.9], ink: 0.004 });
    add(fl, new THREE.SphereGeometry(0.012, 6, 4), '#F29A2E', 0, 0.008, 0, { ink: 0.003 }); }
  if (C.dress === 'wrap') {
    add(HP, new THREE.CylinderGeometry(0.17, 0.3, 0.92, 16, 1, true), C.accent, 0, -0.38, 0, { s: [1, 1, 0.85], ink: 0.009, map: tee });
    add(CH, new THREE.BoxGeometry(0.06, 0.5, 0.26), C.accent, -0.02, 0.02, 0.02, { rot: [0, 0, 0.62], ink: 0.007 });
  }
  yield 'person';
  // city clothes: the tee mesh wears the outer colour; an inner panel shows down the open front
  // long sleeves: a tapered tube from one arm joint to the next, riding the upper bone
  const sleeve = (a, b, r0, r1, col, map = null) => {
    if (!bones[a] || !bones[b]) return;
    const fa = frame(root, bones[a]), fb = frame(root, bones[b]), d = fb.userData.at.clone().sub(fa.userData.at); fb.removeFromParent();
    const len = d.length(), geo = new THREE.CylinderGeometry(r1, r0, len * 1.04, 10, 1, true).translate(0, len * 0.5, 0);
    geo.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()));
    const m = add(fa, geo, col, 0, 0, 0, { ink: 0.007, map }); m.material.side = THREE.DoubleSide;
  };
  if (['jacket', 'coat', 'hoodie'].includes(C.dress)) for (const sd of 'LR') { sleeve('upperarm' + sd, 'forearm' + sd, 0.058, 0.05, C.top, tee); sleeve('forearm' + sd, 'hand' + sd, 0.05, 0.044, C.top, tee); }
  if (C.dress === 'jacket' || C.dress === 'coat') {
    const lap = shadeOf(C.top, 0.8);
    add(CH, new THREE.BoxGeometry(0.1, 0.32, 0.02), C.inner, 0, -0.05, 0.125, { ink: 0.004 });
    for (const sx of [-1, 1]) add(CH, new THREE.BoxGeometry(0.035, 0.32, 0.025), lap, sx * 0.06, -0.05, 0.128, { ink: 0.004, rot: [0, 0, sx * 0.08] });
    const L = C.dress === 'coat' ? 0.62 : 0.2;
    add(HP, new THREE.CylinderGeometry(0.175, C.dress === 'coat' ? 0.25 : 0.19, L, 14, 1, true, 0.35, Math.PI * 2 - 0.7), C.top, 0, 0.02 - L / 2, 0, { s: [1, 1, 0.8], ink: 0.009 });
  }
  if (C.dress === 'hoodie') {
    add(CH, new THREE.TorusGeometry(0.1, 0.045, 6, 14, Math.PI), C.top, 0, 0.2, -0.06, { rot: [0.5, 0, Math.PI], ink: 0.007 });
    add(CH, new THREE.BoxGeometry(0.2, 0.09, 0.02), C.accent, 0, -0.17, 0.12, { ink: 0.004 });
  }
  if (C.dress === 'dress') add(HP, new THREE.CylinderGeometry(0.17, 0.27, 0.55, 16, 1, true), C.top, 0, -0.2, 0, { s: [1, 1, 0.85], ink: 0.009 });
  if (P.carry === 'tote') add(CH, new THREE.BoxGeometry(0.05, 0.32, 0.3), C.accent, 0.2, -0.32, 0, { ink: 0.006 });
  if (C.dress === 'scarf') add(CH, new THREE.TorusGeometry(0.15, 0.03, 6, 16, Math.PI), C.accent, 0, 0.12, 0.03, { rot: [0.35, 0, Math.PI], ink: 0.006 });
  if (P.carry === 'backpack') add(CH, new THREE.BoxGeometry(0.26, 0.36, 0.14), C.accent, 0, -0.05, -0.18, { ink: 0.008 });
  if (P.carry === 'satchel' || P.carry === 'veg') {
    add(HR, new THREE.BoxGeometry(0.06, 0.3, 0.26), P.carry === 'satchel' ? '#F6E27A' : '#1F7A5C', 0, -0.2, 0, { ink: 0.006 });
    if (P.carry === 'veg') add(HR, new THREE.ConeGeometry(0.05, 0.18, 6), '#2AA198', 0, -0.02, 0.06, { ink: 0.004 });
  }
  yield 'person';
  let prop = null;
  if (P.carry === 'cup') { const HL = frame(root, bones.handR); prop = add(HL, new THREE.CylinderGeometry(0.03, 0.022, 0.06, 8), '#B0432E', 0.0, -0.08, 0.04, { ink: 0.003 }); }
  if (P.carry === 'paper') prop = add(HR, new THREE.BoxGeometry(0.01, 0.26, 0.36), '#F4F1E8', 0.02, -0.08, 0.12, { ink: 0.003 });
  // step 17: an umbrella, held up in front of the chest: the shaft from the hand to above the head, a ribbed canopy
  if (P.carry === 'umbrella') { add(CH, new THREE.CylinderGeometry(0.012, 0.012, 0.95, 6), '#2B2B33', 0.1, 0.42, 0.2, { ink: 0.002 });
    add(CH, new THREE.ConeGeometry(0.55, 0.22, 8), C.accent, 0.1, 0.92, 0.2, { ink: 0.008, mat: 'plastic' }); }
  if (P.carry === 'phone') { prop = add(HR, new THREE.BoxGeometry(0.045, 0.09, 0.012), '#141026', 0, -0.07, 0.03, { ink: 0.003 }); }

  // one in a few wears a surreal head (open/surreal.js): their own shrinks away into the collar, hair and all
  const odd = headKind(P.seed);
  if (odd) { bones.head.scale.setScalar(0.001); const h = makeHead(odd); h.position.copy(HF.userData.at).sub(NF.userData.at); h.position.y += SKY; NF.add(h); }

  yield 'person';
  // ---- motion
  const set = (n, x = 0, y = 0, z = 0) => { const b = bones[n]; if (b) b.quaternion.copy(b.userData.rest).multiply(q.setFromEuler(e.set(x, y, z))); };
  const more = (n, x = 0, y = 0, z = 0) => { const b = bones[n]; if (b) b.quaternion.multiply(q.setFromEuler(e.set(x, y, z))); };
  // plan 36 L4: where each foot goes (in the root's parent frame, x and z) when the hips roll by the idle sway's full 0.05
  const swayFix = () => { const h = bones.hips, fL = bones.footL, fR = bones.footR, par = root.parent; if (!h || !fL || !fR || !par) return { L: [0, 0], R: [0, 0] };
    const q0 = h.quaternion.clone(), at = b => par.worldToLocal(b.getWorldPosition(new THREE.Vector3()));
    root.updateMatrixWorld(true); const a = [at(fL), at(fR)]; more('hips', 0, 0, 0.05); root.updateMatrixWorld(true); const b = [at(fL), at(fR)]; h.quaternion.copy(q0); root.updateMatrixWorld(true);
    return { L: [b[0].x - a[0].x, b[0].z - a[0].z], R: [b[1].x - a[1].x, b[1].z - a[1].z] }; };
  relaxHands(bones);
  const G = P.gait, ST = P.body.stoop;
  const person = {
    P, g: outer, root, bones, head, S: P.h, set, more,
    // his gait (player.js), per bone: phase in radians, amp 0..1
    walk(ph, amp = 1) {
      if (this._sx || this._sz) { root.position.x -= this._sx; root.position.z -= this._sz; this._sx = this._sz = 0; }   // the idle sway's offset off
      const s = Math.sin(ph), c = Math.cos(ph), a = amp, A = 0.5 * a, short = SHORT(C.dress);
      for (const [side, sg] of [['L', 1], ['R', -1]]) {
        const ss = s * sg;
        set('thigh' + side, ss * A * THIGH_SWING * short);
        set('shin' + side, -(0.08 + Math.max(0, Math.sin(ph * sg + 1.3)) * 0.5) * a * short);
        set('foot' + side, (Math.max(0, -ss) * 0.25 - Math.max(0, ss) ** 3 * 0.22) * a);
        set('upperarm' + side, -ss * A * 0.8 * G.arms, 0, (side === 'L' ? 1 : -1) * (0.04 + (Bd.build - 1) * 0.5 + Bd.belly * 0.3));
        set('forearm' + side, 0.15 + 0.25 * a + Math.max(0, -ss) * 0.2 * a);
        const lag = -Math.sin(ph - 0.7) * sg * A * 0.8;
        set('hand' + side, -0.1 - (lag + ss * A * 0.8) * 0.35);
        set('shoulder' + side, 0);
      }
      set('hips', 0, s * 0.08 * a, c * 0.05 * a);
      set('spine', 0.04 + ST, -s * 0.06 * a, 0);
      set('chest', 0.02 + ST * 0.6, -s * 0.08 * a, 0);
      set('neck', -ST * 0.8, 0, 0);
      set('head', -ST * 0.6, s * 0.12 * a, -c * 0.04 * a);
      root.position.y = -Math.abs(s) * 0.025 * a * G.bounce * P.h;
    },
    // the phase rate (rad/s) at which walk() keeps the feet planted at speed v (m/s): half a turn is one step, and a step
    // is the span between the feet that the thigh swing opens, from his own hip height (measured once off the rig)
    cadence(v, amp = Math.min(1, v / AMP_V)) {
      if (this._hip == null) { outer.updateWorldMatrix(true, true); this._hip = Math.max(0.3, bones.thighL ? outer.worldToLocal(bones.thighL.getWorldPosition(_rA)).y : 0.5 * P.h); }
      const step = 2 * this._hip * Math.sin(0.5 * Math.max(amp, AMP_MIN) * THIGH_SWING * SHORT(C.dress));
      return Math.PI * v / step;
    },
    // standing still: weight moves from foot to foot every several seconds (the free knee eases), breath in the chest,
    // and one of a few idle holds for the arms, picked per person (IDLES); t in seconds
    idle(t, pose = this.pose) {
      this.walk(0, 0);
      // plan 36 L4: breath, weight shift and posture from the body clock (world/bodyrhythm.js: the person's own motives);
      // a body whose clock has not run yet keeps the old even rhythm
      const B = this.body.out, live = this.body.st.breath !== this._b0;
      const w = live ? B.sway / 0.05 : Math.tanh(Math.sin(t * 0.23 + P.seed) * 3), br = live ? B.breath : Math.sin(t * 1.6 + P.seed) * 0.014, w0 = w, free = w > 0 ? 'R' : 'L', fs = Math.min(1, Math.abs(w));
      // the hips' roll would carry the standing foot sideways: the body moves the other way so that foot stays planted
      // (per person, once: how far each foot travels for one unit of roll, measured on the rig)
      const fix = this._swayFix ??= swayFix(), sf = fix[w > 0 ? 'L' : 'R'], sx = -sf[0] * w, sz = -sf[1] * w;
      root.position.x += sx; root.position.z += sz; this._sx = sx; this._sz = sz;           // walk() above took the last one off
      more('hips', 0, 0, 0.05 * w); more('spine', live ? B.slump * 0.6 : 0, 0, -0.035 * w); more('chest', br, 0, -0.02 * w); more('neck', -br * 0.6 - (live ? B.slump * 0.4 : 0));
      if (live) { more('shoulderL', 0, 0, br * 0.5); more('shoulderR', 0, 0, -br * 0.5); }   // the shoulders rise with the in-breath
      more('thigh' + free, 0.06 * fs, 0, 0); more('shin' + free, -0.14 * fs); more('foot' + free, 0.06 * fs);
      root.position.y -= 0.006 * fs * P.h;
      const arm = (sd, ux, uy, uz, fx, fy = 0, hx = 0) => { set('upperarm' + sd, ux, uy, uz); set('forearm' + sd, fx, fy); set('hand' + sd, hx); };
      const o = sd => sd === 'L' ? 1 : -1;
      // axes (probed): upperarm x+ forward, z outward by o(); forearm x+ bends the elbow forward, z by -o() turns the hand in
      if (pose === 'hips') for (const sd of ['L', 'R']) arm(sd, -0.3, 0, o(sd) * 0.62, 0.25, 0, 0), more('forearm' + sd, 0, 0, -o(sd) * 1.5);
      else if (pose === 'cross') for (const sd of ['L', 'R']) arm(sd, 0.35, 0, -o(sd) * 0.05, 0.5, 0, 0), more('forearm' + sd, 0, 0, -o(sd) * (sd === 'L' ? 1.75 : 1.6));
      else if (pose === 'back') for (const sd of ['L', 'R']) arm(sd, -0.35, 0, o(sd) * 0.1, 0.1, 0, 0), more('forearm' + sd, 0, 0, -o(sd) * 1.25);
      else if (pose === 'pocket') { arm('R', -0.12, 0, o('R') * 0.22, 0.15, 0, 0); more('forearmR', 0, 0, -o('R') * 0.8); }
      else if (pose === 'phone') { arm('R', 0.15, 0, -o('R') * 0.1, 1.5, 0, 0); more('forearmR', 0, 0, -o('R') * 0.35); more('head', 0.35); more('neck', 0.15); }
      // now and then something small on top of the hold, each person on their own clock: a look round, a glance at the
      // wrist, a stretch of the back, the weight moved right over. More often and slower the more worn out they are
      const tw = P.worn || 0, per = FIDGET.every * (1 - 0.4 * tw), k = Math.floor((t + P.seed % 97) / per), u = (t + P.seed % 97) - k * per, len = FIDGET.len * (1 + 0.5 * tw);
      if (u < len) {
        const w = Math.sin(Math.PI * u / len) ** 2, pick = FIDGETS[Math.floor(rng(P.seed + k * 131)() * FIDGETS.length)];
        if (pick === 'look') more('head', 0, Math.sin(2 * Math.PI * u / len) * 0.7 * w);
        else if (pick === 'wrist' && (pose === 'hang' || pose === 'pocket')) { more('upperarmL', 0.15 * w, 0, -o('L') * 0.14 * w); more('forearmL', 1.3 * w); more('forearmL', 0, 0, -o('L') * 0.35 * w); more('head', 0.35 * w); more('neck', 0.12 * w); }
        else if (pick === 'stretch') { more('spine', -0.12 * w); more('chest', -0.1 * w); more('head', -0.2 * w); }
        else if (pick === 'shift') { more('hips', 0, 0, -0.07 * w * Math.sign(w0 || 1)); more('spine', 0, 0, 0.05 * w * Math.sign(w0 || 1)); }
      }
    },
    // seated and still (call after sit()): breath in the chest and, on their own clock as standing (FIDGET), something
    // small now and then: a look round, a lean back into the seat, the weight moved over, the head dropping to the lap
    // and up again. More often and slower the more worn out they are
    sitIdle(t) {
      const br = Math.sin(t * 1.6 + P.seed) * 0.014; more('chest', br); more('neck', -br * 0.6);
      const tw = P.worn || 0, per = FIDGET.every * (1 - 0.4 * tw), k = Math.floor((t + P.seed % 97) / per), u = (t + P.seed % 97) - k * per, len = FIDGET.len * (1 + 0.5 * tw);
      if (u >= len) return;
      const w = Math.sin(Math.PI * u / len) ** 2, pick = SIT_FIDGETS[Math.floor(rng(P.seed + k * 131)() * SIT_FIDGETS.length)];
      if (pick === 'look') more('head', 0, Math.sin(2 * Math.PI * u / len) * 0.6 * w);
      else if (pick === 'lean') { more('spine', -0.1 * w); more('chest', -0.05 * w); more('head', 0.08 * w); }
      else if (pick === 'shift') { more('hips', 0, 0, 0.05 * w * (k & 1 ? 1 : -1)); more('spine', 0, 0, -0.04 * w * (k & 1 ? 1 : -1)); }
      else if (pick === 'nod') more('head', 0.28 * w);
    },
    // standing at work (a counter, a rack, a panel, a stove): the weight still moves (idle), the body leans in, both
    // hands out at the work's height doing something small in turn, the eyes on the hands; on the fidget clock a look up
    // from the work and back down. h: the work surface's height (m), so a lineman at a rack works higher than a cook
    work(t, h = 0.9, seat = 0) {
      if (seat) this.sit(seat); else this.idle(t, 'hang');
      const o = sd => sd === 'L' ? 1 : -1, up = Math.min(Math.max((h - 0.9) / P.h, -0.2), 0.45);
      const per = FIDGET.every, k = Math.floor((t + P.seed % 97) / per), u = (t + P.seed % 97) - k * per, len = FIDGET.len;
      const lookUp = u < len ? Math.sin(Math.PI * u / len) ** 2 : 0, busy = 1 - 0.6 * lookUp;
      more('spine', 0.1 * busy * (1 - up)); more('head', (0.3 - 0.5 * up) * busy - 0.15 * lookUp);
      for (const sd of ['L', 'R']) {
        const ph = t * WORK.rate * 2 * Math.PI + (sd === 'L' ? Math.PI : 0) + P.seed, m = Math.sin(ph) * busy;
        set('upperarm' + sd, (0.55 + 1.6 * up) + 0.12 * m, 0, -o(sd) * 0.12); set('forearm' + sd, (1.05 - 0.9 * up) + 0.18 * Math.max(0, m), 0); set('hand' + sd, 0.15 * m);
        more('forearm' + sd, 0, 0, -o(sd) * 0.3);
      }
    },
    pose: P.carry === 'phone' || P.carry === 'umbrella' ? 'phone' : IDLES[Math.floor(rng(P.seed + 23)() * IDLES.length)],
    // mocap walk (the same cycle clips as his state graph): speed in m/s, phase carried on the person; falls back to walk() until loaded
    gait(speed, dt) {
      if (this._sx || this._sz) { root.position.x -= this._sx; root.position.z -= this._sz; this._sx = this._sz = 0; }   // the idle sway's offset off
      const cy = CYC.map(get); if (cy.some(c => !c)) { CYC.forEach(ensure); return this.walk(this._u = ((this._u || 0) + dt * this.cadence(speed)), Math.min(1, speed / AMP_V)); }
      const m = cy.map(c => ({ c, v: Math.hypot(...c.meta.cycle.travel) / c.meta.cycle.period, d: Math.hypot(...c.meta.cycle.travel), T: c.meta.cycle.period }));
      const sp = Math.min(Math.max(speed, 0.3), m[2].v * 1.15); let i = 0; while (i < 1 && sp > m[i + 1].v) i++;
      const a = m[i], b = m[i + 1], k = Math.min(1, Math.max(0, (sp - a.v) / (b.v - a.v)));
      this._g = ((this._g || 0) + speed * dt / (a.d * (1 - k) + b.d * k)) % 1;
      for (const [n, bn] of Object.entries(bones)) if (!/^(idx|mid|rng|pky|thb)/.test(n)) bn.quaternion.copy(bn.userData.rest);   // the fingers keep their easy curl
      root.position.y = 0;
      applyClip(person, a.c, this._g * a.T, { weight: 1, root: false });
      if (k > 0) applyClip(person, b.c, this._g * b.T, { weight: k, root: false });
      const ya = sampleRoot(a.c, this._g * a.T).y, yb = sampleRoot(b.c, this._g * b.T).y; root.position.y = (ya + (yb - ya) * k) * P.h;
      more('spine', ST); more('neck', -ST * 0.5);
      this._speed = speed;
      // plan 36 L4: the walk's spine wave, hips to head, its size from mood; breath on the chest; a sad or tired body bent
      // forward. Near people only (lod 0); the feet stay on the clip's plant
      const B = this.body.out;
      if (!(outer.userData.lod > 0)) { const ph = this._g * Math.PI * 2, amp = B.wave * Math.min(1, speed / 1.2);
        ['hips', 'spine', 'chest', 'neck', 'head'].forEach((n, i) => more(n, 0, waveAt(ph + 0.8, amp * 0.4, i), waveAt(ph, amp * (i === 0 ? 0.6 : 0.35), i))); }
      more('spine', B.slump * 0.5); more('chest', B.breath * 0.6); more('neck', -B.slump * 0.3);
    },
    // his seated pose: the seat (m above ground) carries the hips
    sit(seat = 0.45) {
      if (this._sx || this._sz) { root.position.x -= this._sx; root.position.z -= this._sz; this._sx = this._sz = 0; }   // the idle sway's offset off
      const p = POSES.seated;
      for (const [n, b] of Object.entries(bones)) if (!/^(idx|mid|rng|pky|thb)/.test(n)) { b.quaternion.copy(b.userData.rest); const d = p[n]; if (d) b.quaternion.multiply(q.setFromEuler(e.set(d[0], d[1], d[2]))); }
      root.position.y = seat + 0.08 * P.h - 0.93 * P.h;
      more('spine', ST); more('neck', -ST * 0.5);
    },
    // plan 22 R3: riding a two-wheeler (the hero's rig.ride angles): hips on the seat, hands forward to the bars, feet on
    // the pegs / floor / pedals (crank turns the pedals). The caller puts g at the seat's x, z and passes the seat height
    ride(kind, seat = 0.8, crank = 0) {
      if (this._sx || this._sz) { root.position.x -= this._sx; root.position.z -= this._sz; this._sx = this._sz = 0; }   // the idle sway's offset off
      if (!this._sole) {                                    // once: his sole under each ankle and the ball of each foot, at rest, in the foot's frame
        for (const b of Object.values(bones)) if (b.userData.rest) b.quaternion.copy(b.userData.rest);
        root.position.set(root.position.x, 0, 0); outer.updateWorldMatrix(true, true); this._sole = {}; this._ball = {};
        for (const sd of ['L', 'R']) { const f = bones['foot' + sd]; if (!f) continue; outer.worldToLocal(f.getWorldPosition(_rA));
          this._sole[sd] = f.worldToLocal(outer.localToWorld(new THREE.Vector3(_rA.x, 0, _rA.z))); this._ball[sd] = f.worldToLocal(outer.localToWorld(new THREE.Vector3(_rA.x, 0, _rA.z + 0.11))); }
        outer.userData.sole = this._sole; outer.userData.ball = this._ball;
      }
      this.walk(0, 0); root.position.z = 0;
      for (const [sd, sg] of [['L', 1], ['R', -1]]) {
        if (kind === 'bicycle') { const a = crank + (sg > 0 ? 0 : Math.PI), up = Math.sin(a);
          set('thigh' + sd, 1.0 + 0.45 * up); set('shin' + sd, -0.9 - 0.55 * up * 0.9 - 0.25); set('foot' + sd, 0.1 + 0.2 * Math.cos(a));
          set('upperarm' + sd, 0.95, 0, sg * 0.18); set('forearm' + sd, 0.35); set('hand' + sd, -0.2); }
        else if (kind === 'car') {                          // plan 24 V1: a driver, seen through the glass
          set('thigh' + sd, 1.45, 0, sg * 0.08); set('shin' + sd, -1.1); set('foot' + sd, 0.1);
          set('upperarm' + sd, 1.0, 0, sg * 0.25); set('forearm' + sd, 0.9); set('hand' + sd, 0); }
        else { const sc = kind === 'scooter';
          set('thigh' + sd, sc ? 1.35 : 1.15, 0, sg * (sc ? 0.12 : 0.24)); set('shin' + sd, sc ? -1.45 : -1.6); set('foot' + sd, 0.2);
          set('upperarm' + sd, 1.0, 0, sg * 0.3); set('forearm' + sd, 0.5); set('hand' + sd, -0.2); }
      }
      const sc = kind === 'scooter', bi = kind === 'bicycle';
      if (kind === 'car') { set('hips'); set('spine', -0.05); set('chest', 0); set('neck', 0); set('head', 0); root.position.y = seat + 0.08 * P.h - 0.93 * P.h; return; }
      set('hips'); set('spine', bi ? 0.35 : sc ? 0.05 : 0.3); set('chest', bi ? 0.12 : sc ? 0 : 0.1); set('neck', bi ? -0.3 : sc ? 0 : -0.25); set('head', bi ? -0.15 : sc ? 0 : -0.1);
      root.position.y = seat + 0.08 * P.h - 0.93 * P.h;
    },
    // plan 22 R2: hands on the grips and feet on the pegs / pedals of the vehicle he sits on (world points, [left, right];
    // veh = the vehicle's object: +z its forward, +x his left). The back leans in while a grip is out of reach, then each
    // limb is the analytic 2-bone IK: elbows out and down, knees forward
    grip(hands, feet, veh, ball = true) {
      if (this._sx || this._sz) { root.position.x -= this._sx; root.position.z -= this._sz; this._sx = this._sz = 0; }   // the idle sway's offset off
      veh.updateWorldMatrix(true, false); root.updateWorldMatrix(true, true);
      _rF.set(0, 0, 1).transformDirection(veh.matrixWorld); _rS.set(1, 0, 0).transformDirection(veh.matrixWorld);
      const SD = [['L', 1], ['R', -1]];
      if (hands) {
        let lean = 0;
        for (let i = 0; i < 14; i++) {
          let far = 0;
          for (const [k, [sd]] of SD.entries()) { const u = bones['upperarm' + sd], f = bones['forearm' + sd], hd = bones['hand' + sd]; if (!u || !f || !hd) continue;
            u.getWorldPosition(_rA); f.getWorldPosition(_rB); hd.getWorldPosition(_rC); far = Math.max(far, _rA.distanceTo(hands[k]) - (_rA.distanceTo(_rB) + _rB.distanceTo(_rC)) * 0.97); }
          if (far <= 0) break;
          if (root.position.z < 0.2) root.position.z += 0.04;                              // he sits forward on the seat first,
          else if (lean < 0.6) { more('spine', 0.08); more('chest', 0.04); lean += 0.08; }  // then the back leans in
          else break;
          root.updateWorldMatrix(true, true);
        }
        for (const [k, [sd, sg]] of SD.entries()) { const u = bones['upperarm' + sd], f = bones['forearm' + sd], hd = bones['hand' + sd]; if (!u || !f || !hd) continue;
          u.getWorldPosition(_rP).addScaledVector(_rS, sg * 0.45).addScaledVector(_rF, -0.15); _rP.y -= 0.45; ik2(u, f, hd, hands[k], _rP); }
      }
      // feet: the contact point (the ball of the foot on a pedal or peg, the sole on a floorboard) onto the target: the ankle
      // goes where that puts it, and a foot still short points its toes at it (as a rider's does at the bottom of the stroke)
      const C = ball ? this._ball : this._sole;
      if (feet && C) for (const [k, [sd, sg]] of SD.entries()) { const t = bones['thigh' + sd], s2 = bones['shin' + sd], f = bones['foot' + sd], c = C[sd]; if (!t || !s2 || !f || !c) continue;
        for (let it = 0; it < 4; it++) {
          f.getWorldPosition(_rA); f.localToWorld(_rB.copy(c)); _rT.copy(feet[k]).add(_rA).sub(_rB);
          t.getWorldPosition(_rP).addScaledVector(_rF, 1).addScaledVector(_rS, sg * 0.12); _rP.y += 0.2; ik2(t, s2, f, _rT, _rP);
          f.updateWorldMatrix(true, false); f.getWorldPosition(_rA); f.localToWorld(_rB.copy(c));
          if (_rB.distanceToSquared(feet[k]) < 1e-4) break;
          _rq1.setFromUnitVectors(_rB.sub(_rA).normalize(), _rC.copy(feet[k]).sub(_rA).normalize());
          f.getWorldQuaternion(_rq2).premultiply(_rq1); f.parent.getWorldQuaternion(_rq3).invert(); f.quaternion.copy(_rq3.multiply(_rq2)); f.updateWorldMatrix(false, false);
        } }
      root.updateWorldMatrix(true, true);
      let short = 0;                                        // how far the worse foot still is from its target, m
      if (feet && C) for (const [k, [sd]] of SD.entries()) { const f = bones['foot' + sd], c = C[sd]; if (f && c) short = Math.max(short, f.localToWorld(_rB.copy(c)).distanceTo(feet[k])); }
      return short;
    },
    face(n) { if (head.material.uniforms.uMap.value !== faceOf(n)) head.material.uniforms.uMap.value = faceOf(n); },
    // a change of pose (walking to standing and back) is crossed over, not snapped: hold() keeps the pose of this moment,
    // ease(dt) comes from it to whatever was posed since; the caller poses afresh each frame until it is done, or the
    // blends pile up. `tip` leans the trunk forward half way through (getting down onto a seat)
    hold(secs = EASE_S, tip = 0) { this._es = secs; this._tip = tip; this._from = EASED.map(n => bones[n]?.quaternion.clone()); this._fy = root.position.y; this._et = 0; },
    ease(dt) {
      if (!this._from) return; this._et += dt; const k = this._et / this._es; if (k >= 1) { this._from = null; return; }
      const left = 1 - k * k * (3 - 2 * k); EASED.forEach((n, i) => bones[n]?.quaternion.slerp(this._from[i], left));
      root.position.y += (this._fy - root.position.y) * left;
      if (this._tip) more('spine', this._tip * Math.sin(Math.PI * k));
    },
    say(m) { this.face(m ? P.face.mood + '+' + m : P.face.mood); },   // the mouth while talking; say() shuts it
    // a glance at (tx, tz) while `on`, called after the frame's pose. A pose not struck again this frame (a held sitter)
    // still has last frame's glance on it: that is taken off first, so the turn never piles up
    _lw: 0, _lk: null,
    look(tx, tz, dt, on) {
      const hb = bones.head, nb = bones.neck; if (!hb || !nb) return;
      const k = this._lk; if (k && hb.quaternion.equals(k.h1) && nb.quaternion.equals(k.n1)) { hb.quaternion.copy(k.h0); nb.quaternion.copy(k.n0); }
      hb.getWorldPosition(_lv); outer.getWorldDirection(_ld);
      let rel = Math.atan2(tx - _lv.x, tz - _lv.z) - Math.atan2(_ld.x, _ld.z); rel = Math.atan2(Math.sin(rel), Math.cos(rel));
      const want = on && Math.abs(rel) <= LOOK.max ? 1 : 0; this._lw = Math.max(0, Math.min(1, this._lw + Math.sign(want - this._lw) * dt * LOOK.rate));
      if (this._lw <= 0) { this._lk = null; return; }
      const a = Math.max(-LOOK.max, Math.min(LOOK.max, rel)) * this._lw * this._lw * (3 - 2 * this._lw);
      const h0 = hb.quaternion.clone(), n0 = nb.quaternion.clone();
      for (const [b, f] of [[nb, LOOK.neck], [hb, 1 - LOOK.neck]]) {          // a turn about the world's up, put into the bone's own frame
        b.parent.updateWorldMatrix(true, false); b.parent.getWorldQuaternion(_lp);
        _lq.setFromAxisAngle(_UP, a * f).premultiply(_lp.clone().invert()).multiply(_lp); b.quaternion.premultiply(_lq);
      }
      this._lk = { h0, n0, h1: hb.quaternion.clone(), n1: nb.quaternion.clone() };
    },
    // a start when someone runs past or brushes them (k 0..1, struck after the frame's pose): the body draws back, the
    // hands come up in front, the head pulls in; side: which way he came from (+1 their left), they lean away from it
    flinch(k, side = 0) {
      if (k <= 0) return;
      more('spine', -REACT.lean * k, 0, -side * REACT.lean * 0.6 * k); more('chest', -REACT.lean * 0.5 * k); more('head', -REACT.lean * 0.8 * k);
      for (const sd of ['L', 'R']) { more('upperarm' + sd, REACT.arms * k); more('forearm' + sd, REACT.arms * 1.4 * k); more('hand' + sd, -0.3 * k); }
    },
    _blink: 2 + rng(P.seed + 11)() * 3, _left: 0,
    // plan 36 L4: blink and the body clock run together each frame (the blink rate from tiredness); called for near people
    body: makeBodyClock(P.seed), _b0: null,
    blink(dt) {
      this._b0 ??= this.body.st.breath;
      const B = this.body.step(dt + (this._dtSkip || 0), this._speed || 0); this._speed = 0; this._dtSkip = 0;
      head.material.uniforms.uBlink.value = B.blink;
    },
    prop,
  };
  // when their street is dropped: their own painted face and clothes, and their meshes, leave the graphics card (a shape
  // another person shares is simply uploaded again)
  person.g.userData.free = () => {
    for (const t of [tee, legs, ...Object.values(faces)]) t?.dispose();
    person.g.traverse(o => { if (!o.isMesh) return; o.geometry.dispose(); o.skeleton?.dispose(); o.material.uniforms?.uMap?.value?.dispose(); });
  };
  person.walk(0, 0);
  return person;
}

// the idle holds a standing person keeps their arms in (person.idle); hang is the plain one, so it is weighted up
const EASE_S = 0.35;   // seconds a body takes to change from one pose to another
const EASED = ['hips', 'spine', 'chest', 'neck', 'head', ...['thigh', 'shin', 'foot', 'upperarm', 'forearm', 'hand', 'shoulder'].flatMap(n => [n + 'L', n + 'R'])];
export const IDLES = ['hang', 'hang', 'hips', 'cross', 'back', 'pocket'];
// standing fidgets on top of the idle hold (person.idle): one every FIDGET.every s for FIDGET.len s, picked per person
// and per turn (reference library, animation: people shift weight, look round, check the time, stretch)
// someone passing close: a glance their way, the head and neck turned in the world (whatever the bone frames), up to
// LOOK.max either side and no further round than that (behind them they don't look), easing on and off at LOOK.rate a second
export const LOOK = { near: 4, max: 1.3, rate: 2.5, neck: 0.35 };
// a start (person.flinch): he passes within REACT.near m running (over REACT.speed m/s) or within REACT.brush m at any
// pace (he is moving: over REACT.moving m/s); it rises in REACT.rise s and fades over REACT.len s, and the same person
// starts again only REACT.rest s after; lean and arms are the most it moves the spine and arms
export const REACT = { near: 1.2, brush: 0.55, speed: 2.4, moving: 0.3, rise: 0.12, len: 0.9, rest: 3, lean: 0.22, arms: 0.45 };
const _lq = new THREE.Quaternion(), _lp = new THREE.Quaternion(), _lv = new THREE.Vector3(), _ld = new THREE.Vector3(), _UP = new THREE.Vector3(0, 1, 0);
export const FIDGET = { every: 9, len: 2.6 }, FIDGETS = ['look', 'look', 'wrist', 'stretch', 'shift'];
export const SIT_FIDGETS = ['look', 'look', 'lean', 'shift', 'nod'];
export const WORK = { rate: 0.55 };   // hand movements a second at a work post: a slow sort, file or tend, not a typing blur
// one call: description + body
export async function spawn(seed, o) { const b = await loadCrowdBase(); return makePerson(b, genPerson(seed, o)); }
export const __shape = { shapeAt, shaped, P0 };   // tests: the basis against the exact field
