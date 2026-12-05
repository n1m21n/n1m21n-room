// Crowd: everyone in the lane is a version of HIM. One rig (media/man/man.glb), cloned; a seed picks the rest.
//   body    height, build, belly, shoulder width, head shape (bone scales; children counter-scaled)
//   face    his expression textures, re-skinned and re-drawn: eye size / spacing / tilt / iris, brows, mouth style,
//           moustache, beard, bindi, glasses, blush, mole
//   hair    colour + style (his crop, bald, bun, long, ponytail, cap, turban, topi)
//   clothes tee pattern + colours, pants, shoes; kurta / saree / dupatta overlays
//   motion  his walk gait (player.js) and his seated pose, on their own bones; blink from face-sleep
// genPerson(seed, overrides) is deterministic: the same seed is the same person.
import * as THREE from 'three'; import { BODY_MAT } from './world/materials.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { clone as skClone } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { toon, addInk, mesh, hullGeometry } from './look.js';
import { genBody, bodyParams, fieldFrom, faceField, headFromBody, PKEYS } from './body.js';
import { POSES } from './man.js';
import { HEAD as HEAD_SHAPES, EYES as EYE_SHAPES, BROWS as BROW_SHAPES, NOSE as NOSE_SHAPES, MOUTH as MOUTH_SHAPES, HAIR as HAIR_STYLES, BODY, IRIS,
  pickPart, pickQuirk, headMorph, morphGeometry, refineFront, morphEar, hairGeometry, paintFace } from './creator.js';
import { relaxHands } from './acts.js';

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
const PANTS = ['#3A49C9', '#232A8F', '#141026', '#5A5480', '#B9BCD6', '#1E1A6E', '#6B4E3A', '#2A2440'];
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
  // style 'everyday': city clothes (tee, jacket, hoodie, coat, dress), no lane dress, no bindi / turban / topi
  const everyday = o.style === 'everyday';
  const dress = o.dress ?? (everyday
    ? (fem ? r.wpick({ tee: 3, jacket: 2, hoodie: age === 'old' ? 0.3 : 1.5, dress: 1.6, coat: age === 'old' ? 2 : 0.6 }) : r.wpick({ tee: 4, jacket: 2, hoodie: age === 'old' ? 0.3 : 2, coat: age === 'old' ? 2 : 0.5 }))
    : (fem ? r.wpick({ saree: age === 'young' ? 1 : 3, kurta: 2.5, dupatta: 2, tee: 1.5 }) : r.wpick({ tee: 4, kurta: age === 'young' ? 1 : 2.5 })));
  const top = o.top ?? r.pick(CLOTH);
  let accent = r.pick(CLOTH); if (accent === top) accent = CLOTH[(CLOTH.indexOf(top) + 5) % CLOTH.length];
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
  const ears = { size: o.ears?.size ?? rr.range(0.85, 1.3), stick: o.ears?.stick ?? (rr.chance(0.3) ? rr.range(0.1, 0.35) : rr.range(0, 0.08)) };
  const baseH = age === 'kid' ? rr.range(0.66, 0.76) : (fem ? rr.range(0.88, 0.97) : rr.range(0.94, 1.06)) * (age === 'old' ? 0.97 : 1);
  return {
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
      bindi: fem && !everyday && rr.chance(0.6) ? rr.pick(['#E8263F', '#B03A5B', '#141026']) : null,
      glasses: rr.chance(age === 'old' ? 0.55 : 0.18) ? rr.pick(['#141026', '#6B4E3A', '#E0368F', '#B8B5F0']) : null,
      blush: rr.chance(0.4) ? rr.range(0.12, 0.32) : 0,
      freckles: rr.chance(0.15),
      wrinkles: age === 'old' || (age === 'mid' && rr.chance(0.3)),
      mole: rr.chance(0.2) ? [rr.range(300, 720), rr.range(560, 860)] : null,
      ...o.marks,
    },
    face: { mood: o.mood ?? r.pick(['neutral', 'calm', 'content', 'neutral', 'bored', 'curious', 'absorbed']) },
    clothes: {
      dress, top, accent,
      pattern: o.pattern ?? r.wpick({ solid: 3, stripe: 2, check: 1, liquid: 1.2, dots: 1, block: 1 }),
      pants: dress === 'saree' ? accent : dress === 'dress' ? r.pick(['#141026', '#1E1A6E', '#2A2440']) : r.pick(PANTS),
      inner: r.pick(['#F4F1E8', '#141026', '#F6E27A', '#B8B5F0', '#E8263F', '#9AD0C2']),
      shoe: r.pick(SHOE),
      collar: r.chance(0.5) ? accent : top,
    },
    carry: o.carry ?? (everyday ? r.wpick({ none: 4, phone: 1.6, backpack: 1, tote: 1.2, cup: 0.7 }) : r.wpick({ none: 4, jhola: 1, phone: 1.2, backpack: dress === 'saree' ? 0 : 0.8, sabzi: 0.8 })),
    gait: { speed: o.speed ?? (age === 'old' ? r.range(0.6, 0.8) : age === 'kid' ? r.range(1.1, 1.5) : r.range(0.85, 1.35)), bounce: r.range(0.7, 1.3), arms: r.range(0.6, 1.2) },
  };
}

// ---------------------------------------------------------------- tee patterns
function teeTex(C, seed) {
  const r = rng(seed + 3), cv = document.createElement('canvas'); cv.width = cv.height = 256;
  const g = cv.getContext('2d'), a = C.top, b = C.accent;
  g.fillStyle = a; g.fillRect(0, 0, 256, 256);
  const p = ['kurta', 'saree', 'jacket', 'coat', 'hoodie'].includes(C.dress) ? 'solid' : C.pattern;
  g.fillStyle = b;
  if (p === 'stripe') { const w = r.range(10, 28), gap = r.range(18, 46); for (let y = 0; y < 256; y += w + gap) g.fillRect(0, y, 256, w); }
  if (p === 'check') { g.globalAlpha = 0.55; for (let x = 0; x < 256; x += 48) g.fillRect(x, 0, 18, 256); for (let y = 0; y < 256; y += 48) g.fillRect(0, y, 256, 18); g.globalAlpha = 1; }
  if (p === 'dots') for (let y = 12; y < 256; y += 32) for (let x = (y / 32 % 2) * 16 + 8; x < 256; x += 32) { g.beginPath(); g.arc(x, y, 6, 0, Math.PI * 2); g.fill(); }
  if (p === 'block') { g.fillRect(0, 128, 256, 128); }
  if (p === 'liquid') for (let k = 0; k < 6; k++) { g.fillStyle = k % 2 ? b : a; g.beginPath(); const y0 = k * 48 - 20; g.moveTo(0, y0); for (let x = 0; x <= 256; x += 8) g.lineTo(x, y0 + Math.sin(x / 35 + k * 1.7) * 14); g.lineTo(256, y0 + 50); g.lineTo(0, y0 + 50); g.fill(); }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

// ---------------------------------------------------------------- the rig
let base = null;
export async function loadCrowdBase() {
  if (base) return base;
  base = (async () => {
    const gltf = await new GLTFLoader().loadAsync('/media/man/man.glb');
    return gltf.scene;
  })();
  return base;
}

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

// his rig is ~38 skinned pieces (every finger, lace, collar): a crowd of those is ~80 draws a head with the ink.
// Pieces that share a material and a bind are merged into one skinned mesh: ~11 a head, same look, same skeleton.
const mergedCache = new Map();
function mergeByMaterial(root) {
  const all = []; root.traverse(o => { if (o.isMesh) all.push(o); });
  const groups = new Map();
  for (const o of all) { const k = o.material.name; if (!groups.has(k)) groups.set(k, []); groups.get(k).push(o); }
  const out = [];
  for (const [, list] of groups) {
    const first = list[0];
    const same = list.filter(o => o.isSkinnedMesh && o.skeleton.bones.length === first.skeleton.bones.length && o.skeleton.bones.every((b, i) => b === first.skeleton.bones[i]) && o.bindMatrix.equals(first.bindMatrix) && o.matrix.equals(first.matrix) && o.parent === first.parent);
    if (same.length < 2 || !first.isSkinnedMesh) { out.push(...list); continue; }
    const mk = first.material.name + '|' + same.map(o => o.geometry.uuid).join(',');
    let merged = mergedCache.get(mk);
    if (!merged) {
    const keys = Object.keys(first.geometry.attributes).filter(k => same.every(o => o.geometry.attributes[k]));
    const geos = same.map(o => { const g = o.geometry.clone(); for (const k of Object.keys(g.attributes)) if (!keys.includes(k)) g.deleteAttribute(k); for (const k of Object.keys(g.morphAttributes)) delete g.morphAttributes[k]; return g.index ? g : g; });
    const allIdx = geos.every(g => g.index), noIdx = geos.every(g => !g.index);
    merged = mergeGeometries(allIdx || noIdx ? geos : geos.map(g => g.index ? g.toNonIndexed() : g));
    if (!merged) { out.push(...list); continue; }
    merged._stable = true; mergedCache.set(mk, merged);                   // every person shares it: anything that reshapes a mesh clones first
    }
    const m = new THREE.SkinnedMesh(merged, first.material);
    m.name = first.name; m.position.copy(first.position); m.quaternion.copy(first.quaternion); m.scale.copy(first.scale);
    first.parent.add(m); m.bind(first.skeleton, first.bindMatrix);
    for (const o of same) o.removeFromParent();
    out.push(m, ...list.filter(o => !same.includes(o)));
  }
  return out;
}

const BODY_MESHES = new Set(['skin', 'tee', 'pants', 'collar']);
// ---- the body field as a linear basis. The field (body.js) is near-linear in its inputs, so once per mesh we evaluate it
// at a reference body and at one step along each input, and keep the sparse per-vertex deltas (position, and normal by
// the field's Jacobian). A person is then the reference plus a weighted sum: ~0.3 ms instead of ~5 ms of field calls.
const P0 = Object.fromEntries(PKEYS.map(k => [k, /[GWD]$/.test(k) ? 1 : 0]));
const QUAD = new Set(['breast', 'thighG']);
const PSTEP = k => (P0[k] === 1 ? 0.25 : 0.5);              // a secant over a typical spread, not a tangent
const _J3 = new THREE.Matrix3();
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

// build one person in the scene from a genPerson() description
export function makePerson(baseScene, P) {
  const t0 = performance.now(), out = makePerson0(baseScene, P), dt = performance.now() - t0;
  shapeStats.people++; shapeStats.peopleMs += dt; shapeStats.worst = Math.max(shapeStats.worst, dt);
  return out;
}
function makePerson0(baseScene, P) {
  const root = skClone(baseScene);
  const outer = new THREE.Group(), lift = new THREE.Group(); outer.add(lift); lift.add(root); outer.userData.crowd = true;   // lift: longer legs stand taller
  const C = P.clothes, sk = P.skin, skSh = shadeOf(sk, 0.6);
  const LOOK = {
    skin: [sk, { shadeCol: skSh, shade: 1, ink: 0.011 }],
    face: [null, { shadeCol: skSh, shade: 0.35, ink: 0.013 }],
    ear: [sk, { shadeCol: skSh, shade: 1, ink: 0.008 }],
    tee: [null, { shadeCol: shadeOf(C.top, 0.45), shade: 0.42, ink: 0.013, restUV: [1.5, 1.6] }],
    collar: [C.collar, { shadeCol: shadeOf(C.collar, 0.55), shade: 0.5, ink: 0.006 }],
    pants: [C.pants, { shadeCol: shadeOf(C.pants, 0.6), shade: 1, ink: 0.012 }],
    boot: [C.shoe[0], { shadeCol: shadeOf(C.shoe[0], 0.5), shade: 0.5, ink: 0.012 }],
    sole: [C.shoe[1], { shadeCol: shadeOf(C.shoe[1], 0.6), shade: 1, ink: 0.008 }],
    lace: [C.shoe[1], { shadeCol: shadeOf(C.shoe[1], 0.6), shade: 0.4, ink: 0.003 }],
    hair: [P.hair.col, { shadeCol: shadeOf(P.hair.col, 0.5), shade: 0.6, ink: 0.014, twoSided: true }],
    hair_hi: [P.hair.hi, { ink: false, unlit: true, onTop: true }],
  };
  const tee = teeTex(C, P.seed);
  const faces = {}, faceOf = n => faces[n] || (faces[n] = paintFace(P, n));
  let head = null;
  const meshes = mergeByMaterial(root);
  const morph = headMorph(P.head), hisHair = P.hair.style === 'his';
  const BB = P.body.B, bp = BB && bodyParams(BB), ff = BB && faceField(BB, P.quirk);
  for (const o of meshes) {
    const name = o.material.name, [color, opts] = LOOK[name] || ['#ff00ff', {}];
    // the head shape is real geometry: face, ears and his hair all ride the same field
    if (name === 'face' || (hisHair && (name === 'hair' || name === 'hair_hi'))) o.geometry = morphGeometry(name === 'face' && ff ? refineFront(o.geometry) : o.geometry.clone(), name === 'face' && ff ? v => { ff(v); morph(v); } : morph);
    let hull = null;
    if (bp && BODY_MESHES.has(name) && o.isSkinnedMesh && o.geometry.attributes.skinIndex) {
      const names = o.skeleton.bones.map(b => b.name);
      if (opts.ink !== false) hull = shaped(hullGeometry(o.geometry), names, bp);
      o.geometry = shaped(o.geometry, names, bp);
    }
    if (name === 'ear') o.geometry = morphEar(o.geometry.clone(), morph, P.ears);
    if ((name === 'hair' || name === 'hair_hi') && !hisHair) { o.removeFromParent(); continue; }
    const map = name === 'face' ? faceOf(P.face.mood) : name === 'tee' ? tee : null;
    o.material = toon(color, { mat: BODY_MAT[name], ...opts, map });
    if (opts.onTop) Object.assign(o.material, { side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6 });
    if (opts.twoSided) o.material.side = THREE.DoubleSide;
    o.frustumCulled = false;
    if (name === 'face') { head = o; Object.assign(o.material.uniforms, { uLid: { value: faceOf('sleep') }, uBlink: { value: 0 } }); }
    if (opts.ink !== false) addInk(o, opts.ink, { hull });
  }
  const bones = {};
  root.traverse(o => { if (o.isBone) { bones[o.name] = o; o.userData.rest = o.quaternion.clone(); } });
  const HF = frame(root, bones.head), HP = frame(root, bones.hips), CH = frame(root, bones.chest), HR = frame(root, bones.handR);   // before the shape scales: add-ons grow with the body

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
  const add = (f, geo, col, x, y, z, o = {}) => { const m = mesh(geo, col, { mat: o.mat ?? 'fabric', ink: o.ink ?? 0.008, shadeCol: shadeOf(col, 0.55), shade: o.shade ?? 0.6 }); m.position.set(x, y, z); if (o.rot) m.rotation.set(...o.rot); if (o.s) m.scale.set(...o.s); f.add(m); return m; };
  const hc = P.hair.col, hs = P.hair.style;
  const SKY = 0.215, SKR = 0.135;                  // skull centre above the head joint, skull radius (model space, metres)
  // the hairstyle: one shell mesh built for this head (creator.js), riding the head
  const hg = hairGeometry(P.hair, P.seed, morph);
  if (hg) { const m = new THREE.Mesh(hg, toon(hc, { mat: 'hair', shadeCol: shadeOf(hc, 0.5), shade: 0.6 })); m.material.side = THREE.DoubleSide; addInk(m, 0.012); m.position.copy(HF.userData.at).negate(); m.frustumCulled = false; HF.add(m); }
  const cv = P.hair.cover;
  if (cv === 'cap') { add(HF, new THREE.SphereGeometry(SKR * 1.12, 16, 8, 0, Math.PI * 2, 0, Math.PI * 0.45), C.accent, 0, SKY + 0.01, -0.005); add(HF, new THREE.BoxGeometry(0.2, 0.014, 0.12), C.accent, 0, SKY + 0.065, 0.155, { rot: [-0.12, 0, 0] }); }
  if (cv === 'turban') {                           // a wrapped dome: a raised, squashed shell, banded by wraps crossing at the front
    const tc = C.accent;
    add(HF, new THREE.SphereGeometry(SKR * 1.2, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.62), tc, 0, SKY - 0.005, -0.01, { s: [1.08, 0.95, 1.12], ink: 0.009 });
    for (const [k, t] of [[0, 0.32], [1, -0.32]]) add(HF, new THREE.TorusGeometry(SKR * 1.17, 0.022, 6, 22, Math.PI * 1.15), tc, 0, SKY + 0.035 + k * 0.02, -0.01, { rot: [Math.PI / 2 - 0.25, t, 0], s: [1.08, 1.12, 1], ink: 0.006 });
  }
  if (cv === 'topi') add(HF, new THREE.CylinderGeometry(SKR * 0.95, SKR * 1.04, 0.08, 16), '#F4F1E8', 0, SKY + 0.095, -0.01, { s: [1, 1, 1.15], ink: 0.006 });

  if (C.dress === 'kurta') add(HP, new THREE.CylinderGeometry(0.17, 0.23, 0.46, 14, 1, true), C.top, 0, -0.12, 0, { s: [1, 1, 0.78], ink: 0.009 });
  if (C.dress === 'saree') {
    add(HP, new THREE.CylinderGeometry(0.17, 0.3, 0.92, 16, 1, true), C.accent, 0, -0.38, 0, { s: [1, 1, 0.85], ink: 0.009 });
    add(CH, new THREE.BoxGeometry(0.06, 0.5, 0.26), C.accent, -0.02, 0.02, 0.02, { rot: [0, 0, 0.62], ink: 0.007 });
  }
  // city clothes: the tee mesh wears the outer colour; an inner panel shows down the open front
  // long sleeves: a tapered tube from one arm joint to the next, riding the upper bone
  const sleeve = (a, b, r0, r1, col) => {
    if (!bones[a] || !bones[b]) return;
    const fa = frame(root, bones[a]), fb = frame(root, bones[b]), d = fb.userData.at.clone().sub(fa.userData.at); fb.removeFromParent();
    const len = d.length(), geo = new THREE.CylinderGeometry(r1, r0, len * 1.04, 10, 1, true).translate(0, len * 0.5, 0);
    geo.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()));
    const m = add(fa, geo, col, 0, 0, 0, { ink: 0.007 }); m.material.side = THREE.DoubleSide;
  };
  if (['jacket', 'coat', 'hoodie'].includes(C.dress)) for (const sd of 'LR') { sleeve('upperarm' + sd, 'forearm' + sd, 0.058, 0.05, C.top); sleeve('forearm' + sd, 'hand' + sd, 0.05, 0.044, C.top); }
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
  if (C.dress === 'dupatta') add(CH, new THREE.TorusGeometry(0.15, 0.03, 6, 16, Math.PI), C.accent, 0, 0.12, 0.03, { rot: [0.35, 0, Math.PI], ink: 0.006 });
  if (P.carry === 'backpack') add(CH, new THREE.BoxGeometry(0.26, 0.36, 0.14), C.accent, 0, -0.05, -0.18, { ink: 0.008 });
  if (P.carry === 'jhola' || P.carry === 'sabzi') {
    add(HR, new THREE.BoxGeometry(0.06, 0.3, 0.26), P.carry === 'jhola' ? '#F6E27A' : '#1F7A5C', 0, -0.2, 0, { ink: 0.006 });
    if (P.carry === 'sabzi') add(HR, new THREE.ConeGeometry(0.05, 0.18, 6), '#2AA198', 0, -0.02, 0.06, { ink: 0.004 });
  }
  let prop = null;
  if (P.carry === 'cup') { const HL = frame(root, bones.handR); prop = add(HL, new THREE.CylinderGeometry(0.03, 0.022, 0.06, 8), '#B0432E', 0.0, -0.08, 0.04, { ink: 0.003 }); }
  if (P.carry === 'paper') prop = add(HR, new THREE.BoxGeometry(0.01, 0.26, 0.36), '#F4F1E8', 0.02, -0.08, 0.12, { ink: 0.003 });
  if (P.carry === 'phone') { prop = add(HR, new THREE.BoxGeometry(0.045, 0.09, 0.012), '#141026', 0, -0.07, 0.03, { ink: 0.003 }); }

  // ---- motion
  const set = (n, x = 0, y = 0, z = 0) => { const b = bones[n]; if (b) b.quaternion.copy(b.userData.rest).multiply(q.setFromEuler(e.set(x, y, z))); };
  const more = (n, x = 0, y = 0, z = 0) => { const b = bones[n]; if (b) b.quaternion.multiply(q.setFromEuler(e.set(x, y, z))); };
  relaxHands(bones);
  const G = P.gait, ST = P.body.stoop;
  const person = {
    P, g: outer, root, bones, head, S: P.h, set, more,
    // his gait (player.js), per bone: phase in radians, amp 0..1
    walk(ph, amp = 1) {
      const s = Math.sin(ph), c = Math.cos(ph), a = amp, A = 0.5 * a, short = C.dress === 'saree' ? 0.6 : 1;
      for (const [side, sg] of [['L', 1], ['R', -1]]) {
        const ss = s * sg;
        set('thigh' + side, ss * A * 0.9 * short);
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
    // his seated pose: the seat (m above ground) carries the hips
    sit(seat = 0.45) {
      const p = POSES.seated;
      for (const [n, b] of Object.entries(bones)) if (!/^(idx|mid|rng|pky|thb)/.test(n)) { b.quaternion.copy(b.userData.rest); const d = p[n]; if (d) b.quaternion.multiply(q.setFromEuler(e.set(d[0], d[1], d[2]))); }
      root.position.y = seat + 0.08 * P.h - 0.93 * P.h;
      more('spine', ST); more('neck', -ST * 0.5);
    },
    face(n) { if (head.material.uniforms.uMap.value !== faceOf(n)) head.material.uniforms.uMap.value = faceOf(n); },
    _blink: 2 + rng(P.seed + 11)() * 3, _left: 0,
    blink(dt) {
      this._blink -= dt; this._left -= dt;
      if (this._blink <= 0) { this._left = 0.12; this._blink = 2.5 + Math.random() * 3.5; }
      head.material.uniforms.uBlink.value = this._left > 0 ? 1 : 0;
    },
    prop,
  };
  person.walk(0, 0);
  return person;
}

// one call: description + body
export async function spawn(seed, o) { const b = await loadCrowdBase(); return makePerson(b, genPerson(seed, o)); }
export const __shape = { shapeAt, shaped, P0 };   // tests: the basis against the exact field
