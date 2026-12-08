// The off/on audio walk for room acoustics (research/open-world/18-room-acoustics.md, pillar 5 proof), node only:
// the same dry sounds (four footsteps and a bicycle bell, the game's own recordings) heard in each space of the walk,
// OFF: the old single reverb (a 2.2 s noise tail, Web Audio normalised, at the level audio.js set: 0.1 out, 0.22 in)
// ON:  the room bus (spaces.js impulseFor: the designed impulse at its own wet level).
// Writes ../build-cache/acoustics/walk_off.wav, walk_on.wav, walk_ab.wav (each space off then on) and decay.json
// (each impulse's Schroeder decay, for the proof sheet: tools/acoustics_sheet.py).
//   node tests/acoustics-walk.mjs
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { SPACE, impulseFor } from '../src/world/spaces.js';

const SR = 48000, OUT = path.resolve('../build-cache/acoustics'); fs.mkdirSync(OUT, { recursive: true });
const AMB = path.resolve('public/media/amb');
const load = f => { const b = execFileSync('ffmpeg', ['-v', 'error', '-i', path.join(AMB, f), '-ac', '1', '-ar', String(SR), '-f', 'f32le', '-']); return new Float32Array(b.buffer, b.byteOffset, b.length / 4); };
const WALK = [['main_street', 'stone', 0.1], ['square', 'stone', 0.1], ['hall_foyer', 'tile', 0.1], ['hall_house', 'wood', 0.1], ['school_corridor', 'stone', 0.1], ['school_practice', 'stone', 0.1], ['home', 'tile', 0.22], ['alley', 'stone', 0.1]];
const STEP = { stone: 'step_concrete_0.mp3', tile: 'step_tile_0.mp3', wood: 'step_wood_0.mp3' };
const bell = load('bike_bell_a_0.mp3');
const SEG = 4 * SR;

// ---- FFT convolution (radix 2)
function fft(re, im, inv) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) { let b = n >> 1; for (; j & b; b >>= 1) j ^= b; j ^= b; if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; } }
  for (let len = 2; len <= n; len <<= 1) {
    const a = (inv ? 2 : -2) * Math.PI / len, wr = Math.cos(a), wi = Math.sin(a);
    for (let i = 0; i < n; i += len) { let cr = 1, ci = 0;
      for (let k = 0; k < len / 2; k++) { const p = i + k, q = p + len / 2, tr = re[q] * cr - im[q] * ci, ti = re[q] * ci + im[q] * cr;
        re[q] = re[p] - tr; im[q] = im[p] - ti; re[p] += tr; im[p] += ti; const nr = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = nr; } }
  }
  if (inv) for (let i = 0; i < n; i++) { re[i] /= n; im[i] /= n; }
}
function convolve(x, h, len) {
  let n = 1; while (n < x.length + h.length) n <<= 1;
  const ar = new Float64Array(n), ai = new Float64Array(n), br = new Float64Array(n), bi = new Float64Array(n);
  ar.set(x); br.set(h); fft(ar, ai, false); fft(br, bi, false);
  for (let i = 0; i < n; i++) { const r = ar[i] * br[i] - ai[i] * bi[i]; ai[i] = ar[i] * bi[i] + ai[i] * br[i]; ar[i] = r; }
  fft(ar, ai, true); return Float32Array.from(ar.subarray(0, len));
}
// the old tail, as spatial.js made it, normalised the way a Web Audio ConvolverNode normalises (normalize = true)
function legacy() {
  const n = Math.round(SR * 2.2), ch = [0, 1].map(() => { const d = new Float32Array(n); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 3.2; return d; });
  let p = 0; for (const d of ch) for (const v of d) p += v * v; const k = 0.00125 / Math.sqrt(p / (2 * n)) * 44100 / SR;
  return ch.map(d => d.map(v => v * k));
}
const OLD = legacy();
const seg = surface => { const s = new Float32Array(SEG), st = load(STEP[surface]); for (let k = 0; k < 4; k++) s.set(st.subarray(0, Math.min(st.length, SEG - k * 0.5 * SR)), Math.round((0.2 + k * 0.5) * SR)); for (let i = 0; i < bell.length && 2.4 * SR + i < SEG; i++) s[Math.round(2.4 * SR) + i] += bell[i] * 0.7; return s; };

const off = [[], []], on = [[], []], ab = [[], []], decay = {};
for (const [name, surf, oldLevel] of WALK) {
  const dry = seg(surf), ir = impulseFor(SPACE[name], SR);
  const sOff = OLD.map(h => convolve(dry, h, SEG).map((v, i) => dry[i] + v * oldLevel));
  const sOn = [ir.left, ir.right].map(h => convolve(dry, h, SEG).map((v, i) => dry[i] + v * ir.wet));
  for (let c = 0; c < 2; c++) { off[c].push(sOff[c]); on[c].push(sOn[c]); ab[c].push(sOff[c], sOn[c]); }
  // Schroeder backward integration of the left impulse, in dB, every 10 ms
  const h = ir.left, e = new Float64Array(h.length); let acc = 0; for (let i = h.length - 1; i >= 0; i--) { acc += h[i] * h[i]; e[i] = acc; }
  decay[name] = { rt: ir.rt, wet: ir.wet, target: SPACE[name].target, edc: Array.from({ length: Math.floor(h.length / (SR / 100)) }, (_, k) => +(10 * Math.log10(e[k * SR / 100] / e[0] + 1e-12)).toFixed(2)) };
}
function wav(file, chans) {
  const L = chans[0].reduce((a, s) => a + s.length, 0), d = Buffer.alloc(44 + L * 4);
  let peak = 0; for (const c of chans) for (const s of c) for (const v of s) peak = Math.max(peak, Math.abs(v));
  const g = peak > 0.89 ? 0.89 / peak : 1;
  d.write('RIFF', 0); d.writeUInt32LE(36 + L * 4, 4); d.write('WAVEfmt ', 8); d.writeUInt32LE(16, 16); d.writeUInt16LE(1, 20); d.writeUInt16LE(2, 22);
  d.writeUInt32LE(SR, 24); d.writeUInt32LE(SR * 4, 28); d.writeUInt16LE(4, 32); d.writeUInt16LE(16, 34); d.write('data', 36); d.writeUInt32LE(L * 4, 40);
  let o = 44; const [a, b] = chans.map(c => { const f = new Float32Array(L); let p = 0; for (const s of c) { f.set(s, p); p += s.length; } return f; });
  for (let i = 0; i < L; i++) { d.writeInt16LE(Math.round(Math.max(-1, Math.min(1, a[i] * g)) * 32767), o); d.writeInt16LE(Math.round(Math.max(-1, Math.min(1, b[i] * g)) * 32767), o + 2); o += 4; }
  fs.writeFileSync(path.join(OUT, file), d); return g;
}
const gOff = wav('walk_off.wav', off), gOn = wav('walk_on.wav', on); wav('walk_ab.wav', ab);
fs.writeFileSync(path.join(OUT, 'decay.json'), JSON.stringify({ walk: WALK.map(w => w[0]), decay }));
console.log(`walk: ${WALK.map(w => w[0]).join(' > ')}; 4 s each; written to ${OUT} (gain off ${gOff.toFixed(2)}, on ${gOn.toFixed(2)})`);
