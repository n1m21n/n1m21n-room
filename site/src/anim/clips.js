// Clips as data: keyframes in src/clips/*.json, tagged, played on the puppet. Adding an animation = adding a file.
// Format and rules: src/clips/README.md. Bones are stored as body-frame LOCAL deltas from the rest pose (the same frame
// loco.js and the retargeter use), so a clip does not care what the bones' own axes are.
import * as THREE from 'three';

const Q = THREE.Quaternion, V = THREE.Vector3;
const E = THREE.Euler;

// licences a clip may carry. Anything else fails validation, so nothing of unknown origin reaches the game.
export const LICENSES = ['own', 'CC0', 'CC-BY-4.0', 'CC-BY-3.0', 'CMU-free', 'MIT'];
export const CATEGORIES = ['act', 'gesture', 'idle', 'locomotion', 'reaction', 'emote', 'transition', 'pose'];
export const MOODS = ['neutral', 'calm', 'curious', 'uneasy', 'delighted', 'alarm', 'dazed', 'given_up', 'tired', 'angry', 'sad', 'proud'];

// ---- library. src/clips/index.json (tags, length, source of every clip; small, bundled) lists what exists; the keyframes
// themselves live in src/clips/data/<name>.json and are fetched the first time they are needed (a few hundred clips
// must not weigh on the first load). Node tools pass clips in directly with register().
export const library = {};              // clips loaded so far, by name
export const index = {};                // every clip that exists: { name: { tags, fps, frames, loop, source } }
const loading = {};
let loaders = {};
try { loaders = import.meta.glob('../clips/data/*.json'); } catch { /* not under vite */ }
try { for (const [n, e] of Object.entries(import.meta.glob('../clips/index.json', { eager: true, import: 'default' })).flatMap(([, v]) => Object.entries(v))) index[n] = e; } catch { /* not under vite */ }
export function register(clip) { const bad = validateClip(clip); if (bad.length) throw new Error(`clip "${clip?.name}": ${bad.join('; ')}`); library[clip.name] = clip; index[clip.name] ||= indexEntry(clip); return clip; }
export const indexEntry = c => ({ tags: c.tags, fps: c.fps, frames: c.frames, loop: !!c.loop, source: c.source });
// load one clip (a promise); resolves to the clip, or null when no such clip exists
export function ensure(name) {
  if (library[name]) return Promise.resolve(library[name]);
  const ld = loaders[`../clips/data/${name}.json`]; if (!ld) return Promise.resolve(null);
  return loading[name] ||= ld().then(m => register(m.default || m));
}
export const ensureAll = names => Promise.all(names.map(ensure));
// the clip if it is loaded; otherwise start loading it and return null (callers lay nothing for a frame or two)
export function get(name) { const c = library[name]; if (!c && index[name]) ensure(name); return c || null; }

// clips whose tags match every given key (a tag value may be a string or a list)
export function find(q = {}, from = Object.entries(index).map(([name, e]) => ({ name, ...e }))) {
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

// repair capture glitches: a bone that jumps more than `jump` degrees for a few frames and then comes back (an ankle flipped by
// a bad marker frame) is re-interpolated across the gap; junk at the very start (a calibration pose) is replaced by the first good frame
export function despike(c, { jump = 45, back = 75, maxRun = 8 } = {}) {
  const ang = (a, i, b, j) => { let d = 0; for (let k = 0; k < 4; k++) d += a[i * 4 + k] * b[j * 4 + k]; return 2 * Math.acos(Math.min(1, Math.abs(d))) * 180 / Math.PI; };
  const bones = {}; let fixed = 0;
  for (const [n, src] of Object.entries(c.bones)) {
    const a = Array.from(src), N = a.length / 4;
    for (let f = 1; f < N; f++) {
      if (ang(a, f - 1, a, f) <= jump) continue;
      let g = -1; for (let k = 1; k <= maxRun && f + k < N; k++) if (ang(a, f - 1, a, f + k) < back) { g = f + k; break; }
      if (g > 0) {                                                  // a spike: f .. g-1 are wrong, between the good frames f-1 and g
        const q0 = new Q(a[(f - 1) * 4], a[(f - 1) * 4 + 1], a[(f - 1) * 4 + 2], a[(f - 1) * 4 + 3]), q1 = new Q(a[g * 4], a[g * 4 + 1], a[g * 4 + 2], a[g * 4 + 3]), o = new Q();
        if (q0.dot(q1) < 0) { q1.x *= -1; q1.y *= -1; q1.z *= -1; q1.w *= -1; }
        for (let h = f; h < g; h++) { o.copy(q0).slerp(q1, (h - f + 1) / (g - f + 1)); a.splice(h * 4, 4, o.x, o.y, o.z, o.w); fixed++; }
        f = g;
      } else if (f >= N - maxRun) {                                  // junk at the very end: hold the last good frame
        for (let h = f; h < N; h++) { a.splice(h * 4, 4, a[(f - 1) * 4], a[(f - 1) * 4 + 1], a[(f - 1) * 4 + 2], a[(f - 1) * 4 + 3]); fixed++; }
        break;
      } else if (f <= maxRun) {                                      // junk at the start: hold the first stable frame
        for (let h = 0; h < f; h++) { a.splice(h * 4, 4, a[f * 4], a[f * 4 + 1], a[f * 4 + 2], a[f * 4 + 3]); fixed++; }
      }
    }
    for (let f = 1; f < N; f++) { let d = 0; for (let k = 0; k < 4; k++) d += a[f * 4 + k] * a[(f - 1) * 4 + k]; if (d < 0) for (let k = 0; k < 4; k++) a[f * 4 + k] *= -1; }
    bones[n] = a;
  }
  return { clip: { ...c, bones }, fixed };
}

// smaller on disk: numbers to 3 places, bones that never leave rest (within half a degree) dropped, root to a millimetre
export function compact(c, tol = 0.5) {
  const out = { ...c, bones: {} }, cos = Math.cos(tol * Math.PI / 360), r = x => Math.round(x * 1e3) / 1e3;
  for (const [n, a] of Object.entries(c.bones)) {
    let still = true; for (let i = 3; i < a.length; i += 4) if (Math.abs(a[i]) < cos) { still = false; break; }
    if (!still) out.bones[n] = Array.from(a, r);
  }
  if (c.root) out.root = Array.from(c.root, x => Math.round(x * 1e3) / 1e3);
  if (c.meta?.cycle) out.meta = { cycle: c.meta.cycle }; else delete out.meta;     // the cycle's travel / period survive: the state graph needs them
  return out;
}

// Put a clip's feet on the floor using the puppet's own skeleton (rig.json: rest joints). Forward kinematics of the clip's
// deltas, plus its root height, gives each ankle's height; the floor is where the lower ankle sits for the lowest 8% of the clip (flat-footed stance; the swing foot dips lower for a moment, which shows as a little sink),
// and the root's y is shifted so that spot sits at the rest ankle height. A clip then neither floats nor sinks, whatever
// the capture's proportions or calibration. Sitting and lying clips are fine (they start or end standing); one that never
// stands is grounded by hand (--ground none).
export function ankleHeights(c, rig) {
  const B = rig.bones, order = Object.keys(B), q = {}, p = {}, tmp3 = new V(), v = new V(), out = [];
  for (let f = 0; f < c.frames; f++) {
    for (const n of order) {
      const par = B[n].parent, a = c.bones[n], d = a ? q[n] = (q[n] || new Q()).set(a[f * 4], a[f * 4 + 1], a[f * 4 + 2], a[f * 4 + 3]) : (q[n] = (q[n] || new Q()).identity());
      const W = (q['W' + n] ||= new Q());
      if (!par) { W.copy(d); (p[n] ||= new V()).set(...B[n].pos); }
      else { W.copy(q['W' + par]).multiply(d); v.set(...B[n].pos).sub(tmp3.set(...B[par].pos)).applyQuaternion(q['W' + par]); (p[n] ||= new V()).copy(p[par]).add(v); }
    }
    out.push(Math.min(p.footL.y, p.footR.y) + (c.root?.[f * 3 + 1] ?? 0));       // with the clip's own hip height on top
  }
  return out;
}
export function groundClip(c, rig, { track = false, win = 0.7 } = {}) {
  const ys = ankleHeights(c, rig), rest = rig.bones.footL.pos[1], sorted = [...ys].sort((a, b) => a - b), floor = sorted[Math.floor(sorted.length * 0.08)];
  const root = Array.from(c.root || new Array(c.frames * 3).fill(0)), N = c.frames, r = Math.max(1, Math.round(win * c.fps));
  // track: a walking take whose hip height drifts (uneven capture floor, heavy steps) is re-levelled per frame: the floor under
  // frame f is the 5th percentile of the lower ankle within +-win seconds, as long as that stays within 15 cm of the global floor
  const env = ys.map((_, f) => { if (!track) return floor; const w = ys.slice(Math.max(0, f - r), Math.min(N, f + r + 1)).sort((a, b) => a - b); return Math.min(floor + 0.15, Math.max(floor - 0.15, w[Math.floor(w.length * 0.05)])); });
  const sm = track ? env.map((_, f) => { let s = 0, k = 0; for (let j = Math.max(0, f - r); j <= Math.min(N - 1, f + r); j++) { s += env[j]; k++; } return s / k; }) : env;
  for (let f = 0; f < N; f++) { root[f * 3 + 1] = +((c.root?.[f * 3 + 1] ?? 0) + (rest - sm[f])).toFixed(3); }
  return { ...c, root };
}

export const duration = c => c.loop ? c.frames / c.fps : Math.max(0, c.frames - 1) / c.fps;

// ---- sampling
const qa = new Q(), qb = new Q();
function at(c, t) {                                          // frame pair + blend for time t
  const n = c.frames; if (n === 1) return [0, 0, 0];
  let x = Math.round(t * c.fps * 1e6) / 1e6;                // f / fps * fps can land a hair under f and pick frame f-1
  if (c.loop) x = ((x % n) + n) % n; else x = Math.min(Math.max(x, 0), n - 1);
  const i = Math.floor(x), j = c.loop ? (i + 1) % n : Math.min(i + 1, n - 1);
  return [i, j, x - i];
}
export function sampleBone(c, name, t, out = new Q()) {
  const a = c.bones[name]; if (!a) return null;
  const [i, j, k] = at(c, t);
  qa.set(a[i * 4], a[i * 4 + 1], a[i * 4 + 2], a[i * 4 + 3]).normalize(); qb.set(a[j * 4], a[j * 4 + 1], a[j * 4 + 2], a[j * 4 + 3]).normalize();   // stored to 3 decimals: not exactly unit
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

// lay a small body-frame rotation (x pitch fwd, y turn left, z roll to his left; radians) ON TOP of a bone, scaled by weight:
// the primitive for procedural layers (src/anim/layers.js)
const de = new E();
export function addBodyDelta(man, name, x, y, z, weight = 1) {
  const b = man.bones[name]; if (!b || weight === 0) return;
  const { Rr, Rrinv } = bodyFrame(man);
  cq.copy(Rrinv[name]).multiply(dq.setFromEuler(de.set(x * weight, y * weight, z * weight))).multiply(Rr[name]);
  b.quaternion.multiply(cq);
}

// an act (src/acts.js ACTS entry) made from a clip: ACTS.name = clipAct('wave'); extra = fk / ik / face to add on top
export const clipAct = (name, extra = {}) => (u, t, sp) => ({ ...extra, clip: { name, t: u } });
