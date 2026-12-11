// Clips as data: keyframes in src/clips/*.json, tagged, played on the puppet. Adding an animation = adding a file.
// Format and rules: src/clips/README.md. Bones are stored as body-frame LOCAL deltas from the rest pose (the same frame
// loco.js and the retargeter use), so a clip does not care what the bones' own axes are.
import * as THREE from 'three';

const Q = THREE.Quaternion, V = THREE.Vector3;

// licences a clip may carry. Anything else fails validation, so nothing of unknown origin reaches the game.
export const LICENSES = ['own', 'CC0', 'CC-BY-4.0', 'CC-BY-3.0', 'CMU-free', 'MIT'];
export const CATEGORIES = ['act', 'gesture', 'idle', 'locomotion', 'reaction', 'emote', 'transition', 'pose'];
export const MOODS = ['neutral', 'calm', 'curious', 'uneasy', 'delighted', 'alarm', 'dazed', 'given_up', 'tired', 'angry', 'sad', 'proud'];

// ---- library: every json in src/clips/ (vite bundles them; node tools pass clips in directly)
export const library = {};
export function register(clip) { const bad = validateClip(clip); if (bad.length) throw new Error(`clip "${clip?.name}": ${bad.join('; ')}`); library[clip.name] = clip; return clip; }
try { for (const [p, m] of Object.entries(import.meta.glob('../clips/*.json', { eager: true }))) register(m.default || m); } catch (e) { if (e.message?.startsWith('clip ')) throw e; }

// clips whose tags match every given key (a tag value may be a string or a list)
export function find(q = {}, from = Object.values(library)) {
  const has = (v, w) => Array.isArray(v) ? v.includes(w) : v === w;
  return from.filter(c => Object.entries(q).every(([k, w]) => has(c.tags?.[k], w)));
}

export function validateClip(c) {
  const bad = [];
  if (!c || typeof c !== 'object') return ['not an object'];
  if (c.v !== 1) bad.push('v must be 1');
  if (!/^[a-z0-9][a-z0-9_.-]*$/.test(c.name || '')) bad.push('name must be lowercase a-z 0-9 _ . -');
  if (!(c.fps > 0 && c.fps <= 120)) bad.push('fps out of range');
  if (!(Number.isInteger(c.frames) && c.frames >= 1)) bad.push('frames must be a positive integer');
  if (!CATEGORIES.includes(c.tags?.category)) bad.push(`tags.category must be one of ${CATEGORIES.join(', ')}`);
  for (const m of [].concat(c.tags?.mood || [])) if (!MOODS.includes(m)) bad.push(`unknown mood "${m}"`);
  if (!c.source?.license) bad.push('source.license missing'); else if (!LICENSES.includes(c.source.license)) bad.push(`licence "${c.source.license}" not allowed (${LICENSES.join(', ')})`);
  if (c.source?.license && c.source.license !== 'own' && !(c.source.title && c.source.url)) bad.push('third-party clip needs source.title and source.url');
  if (c.root && c.root.length !== c.frames * 3) bad.push('root length != frames*3');
  const names = Object.keys(c.bones || {});
  if (!names.length) bad.push('no bones');
  for (const n of names) {
    const a = c.bones[n];
    if (a.length !== c.frames * 4) { bad.push(`${n}: ${a.length} numbers, want ${c.frames * 4}`); continue; }
    for (let f = 0; f < c.frames; f++) { const l = Math.hypot(a[f * 4], a[f * 4 + 1], a[f * 4 + 2], a[f * 4 + 3]); if (!(Math.abs(l - 1) < 0.01)) { bad.push(`${n}[${f}] not a unit quaternion`); break; } }
  }
  return bad;
}

export const duration = c => c.loop ? c.frames / c.fps : Math.max(0, c.frames - 1) / c.fps;

// ---- sampling
const qa = new Q(), qb = new Q();
function at(c, t) {                                          // frame pair + blend for time t
  const n = c.frames; if (n === 1) return [0, 0, 0];
  let x = t * c.fps;
  if (c.loop) x = ((x % n) + n) % n; else x = Math.min(Math.max(x, 0), n - 1);
  const i = Math.floor(x), j = c.loop ? (i + 1) % n : Math.min(i + 1, n - 1);
  return [i, j, x - i];
}
export function sampleBone(c, name, t, out = new Q()) {
  const a = c.bones[name]; if (!a) return null;
  const [i, j, k] = at(c, t);
  qa.set(a[i * 4], a[i * 4 + 1], a[i * 4 + 2], a[i * 4 + 3]); qb.set(a[j * 4], a[j * 4 + 1], a[j * 4 + 2], a[j * 4 + 3]);
  return out.copy(qa).slerp(qb, k);
}
export function sampleRoot(c, t, out = new V()) {
  if (!c.root) return out.set(0, 0, 0);
  const [i, j, k] = at(c, t), r = c.root;
  return out.set(r[i * 3] + (r[j * 3] - r[i * 3]) * k, r[i * 3 + 1] + (r[j * 3 + 1] - r[i * 3 + 1]) * k, r[i * 3 + 2] + (r[j * 3 + 2] - r[i * 3 + 2]) * k);
}

// ---- playing on the puppet
const frames = new WeakMap();
function bodyFrame(man) {                                    // each bone's rest orientation in the body frame
  let f = frames.get(man); if (f) return f;
  const B = man.bones, root = man.root, keep = {}, kr = root.rotation.clone(), kp = root.position.clone();
  for (const [n, b] of Object.entries(B)) { keep[n] = b.quaternion.clone(); b.quaternion.copy(b.userData.rest); }
  root.rotation.set(0, 0, 0); root.position.set(0, 0, 0); root.updateMatrixWorld(true);
  const rq = root.getWorldQuaternion(new Q()).invert(), w = new Q(); f = { Rr: {}, Rrinv: {} };
  for (const [n, b] of Object.entries(B)) { f.Rr[n] = rq.clone().multiply(b.getWorldQuaternion(w)); f.Rrinv[n] = f.Rr[n].clone().invert(); }
  for (const [n, b] of Object.entries(B)) b.quaternion.copy(keep[n]);
  root.rotation.copy(kr); root.position.copy(kp); root.updateMatrixWorld(true);
  frames.set(man, f); return f;
}
const dq = new Q(), cq = new Q(), tq = new Q(), vv = new V();

// Lay clip c at time t on the man's bones. opts:
//   weight   0..1, blend from the pose the bones are in now (a base clip over the rest pose / an act, or a layer)
//   additive treat the clip as a layer: its deltas are laid ON TOP of what the bones hold (breathing, a head turn)
//   bones    only these bones (a mask: an upper-body gesture over a walk)
//   root     add the clip's hip height to root.position.y (default true; x / z are left to the caller)
// Returns the clip's root offset (man-local metres).
export function applyClip(man, c, t, { weight = 1, additive = false, bones = null, root = true } = {}) {
  const { Rr, Rrinv } = bodyFrame(man), B = man.bones;
  if (weight <= 0) return sampleRoot(c, t, vv).clone();
  for (const name of Object.keys(c.bones)) {
    const b = B[name]; if (!b || (bones && !bones.includes(name))) continue;
    sampleBone(c, name, t, dq);
    cq.copy(Rrinv[name]).multiply(dq).multiply(Rr[name]);                 // the body-frame delta as a bone-local one
    if (additive) { tq.identity().slerp(cq, weight); b.quaternion.multiply(tq); }
    else if (weight >= 1) b.quaternion.copy(b.userData.rest).multiply(cq);
    else b.quaternion.slerp(tq.copy(b.userData.rest).multiply(cq), weight);
  }
  const r = sampleRoot(c, t, vv).clone();
  if (root) man.root.position.y += r.y * weight;
  man.root.updateMatrixWorld(true);
  return r;
}

// an act (src/acts.js ACTS entry) made from a clip: ACTS.name = clipAct('wave'); extra = fk / ik / face to add on top
export const clipAct = (name, extra = {}) => (u, t, sp) => ({ ...extra, clip: { name, t: u } });
