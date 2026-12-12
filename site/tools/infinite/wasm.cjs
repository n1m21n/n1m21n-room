// Node wrapper for Infinite's Generate Samples engine (C++ built to wasm; MIT, Infinite by Naman Soni (n1m21n),
// https://infinitedevices.org). Source of the wasm: Infinite repo wasm/ and website/gen/. One module, loaded once.
const path = require('path');
const DIR = path.join(__dirname, 'wasm');
let M = null;
async function load() {
  if (M) return M;
  M = await require(path.join(DIR, 'infinite_gen_wasm.js'))({ locateFile: f => path.join(DIR, f) });
  const n = M._gen_style_count(); M.styles = [];
  for (let i = 0; i < n; i++) M.styles.push(M.UTF8ToString(M._gen_style_id(i)));
  return M;
}
exports.PART = { full: 0, synths: 1, pads: 2, plucks: 3, percussion: 4, drums: 5, bass: 6, fx: 7, foley: 8, keys: 9, leads: 10, textures: 11, kicks: 12, snares: 13, hats: 14, toms: 15, strings: 16, winds: 17, piano: 18 };
// one loop: o = { style (id), part, seed, bars, key 0..11, scale index, shape: {tone, energy, space, mood, variation, bpm} }
// returns { l: Float32Array, r: Float32Array, rate: 48000, bpm, label } or null. Same arguments, same samples.
exports.render = async function (o) {
  const m = await load(), s = o.shape || {};
  const si = typeof o.style === 'number' ? o.style : m.styles.indexOf(o.style);
  if (si < 0) throw new Error('unknown style ' + o.style);
  m._gen_set_shape(s.tone || 0, s.energy || 0, s.space || 0, s.mood || 0, s.variation == null ? 0.5 : s.variation, s.bpm || 0, 0);
  m._gen_set_seeds(0, 0);
  const frames = m._gen_run(si, o.part, o.seed | 0, o.bars || 2, o.key || 0, o.scale || 0);
  if (!frames) return null;
  const pcm = new Float32Array(m.HEAPF32.buffer, m._gen_pcm(), frames * 2), l = new Float32Array(frames), r = new Float32Array(frames);
  for (let i = 0; i < frames; i++) { l[i] = pcm[2 * i]; r[i] = pcm[2 * i + 1]; }
  return { l, r, rate: 48000, bpm: m._gen_bpm(), label: m.UTF8ToString(m._gen_label()), attempt: m._gen_attempt() };
};
exports.styles = async () => (await load()).styles;
exports.scales = async () => { const m = await load(), a = []; for (let i = 0; i < m._gen_scale_count(); i++) a.push(m.UTF8ToString(m._gen_scale_name(i))); return a; };
