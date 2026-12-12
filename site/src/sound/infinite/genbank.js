// A slice bank made at run time from Infinite's ambient generator (infinite/ambient.js), shaped like a loaded bank
// (bank.js makeBank) so beds.js can take grains from it exactly as from a recording. One seed gives one bank, bit for bit:
// every random draw in the generator is a seeded stream. Banks are small (a place needs one or two channels, two variants
// each, 22.05 kHz) and are cached, at most MAXLIVE at a time.
// Infinite, by Naman Soni (n1m21n), https://infinitedevices.org
import { rng } from '../rng.js';
import { generateChannel, generateNoise } from './ambient.js';

export const RATE = 16000, VARIANTS = 2, MAXLIVE = 1;   // mono (banks read channel 0), 16 kHz: a place's generated beds hold ~0.7 MB
// the generator's twelve channels, plus its noise channel's four colours as channels of their own
export const NOISES = { noise_velvet: 'velvet', noise_pink: 'pink', noise_brown: 'brown', noise_white: 'white' };
const live = new Map();

const db = x => 20 * Math.log10(Math.max(1e-6, x));
function featuresOf(d, a, n, sr) {                         // rms and peak (dB), a centroid proxy from the zero-crossing rate, flatness proxy
  let ss = 0, pk = 0, zc = 0, prev = 0;
  for (let i = 0; i < n; i++) { const x = d[a + i]; ss += x * x; if (Math.abs(x) > pk) pk = Math.abs(x); if ((x > 0) !== (prev > 0)) zc++; prev = x; }
  const rms = Math.sqrt(ss / Math.max(1, n));
  return { rms: db(rms), pk: db(pk), c: Math.min(sr / 2, (zc / 2) * sr / Math.max(1, n)), flat: rms > 0 ? Math.min(1, rms / Math.max(1e-6, pk) * 1.5) : 0 };
}

// channels: ['cafe', 'noise_pink', ...]; seed: number. Returns the bank (same object for the same key while it is live).
export function makeGenBank(ctx, channels, seed = 1) {
  const key = channels.join(',') + '|' + seed;
  if (live.has(key)) { const b = live.get(key); live.delete(key); live.set(key, b); return b; }
  const parts = [], slices = [], mats = [], srcs = [];
  let total = 0;
  for (const ch of channels) {
    for (let v = 0; v < VARIANTS; v++) {
      const r = rng((seed * 7919 + (ch.length + ch.charCodeAt(0) * 31 + ch.charCodeAt(ch.length - 1)) * 104729 + v * 15485863) >>> 0);
      const buf = NOISES[ch] ? generateNoise({ sampleRate: RATE, createBuffer: (n, l, sr) => ctx.createBuffer(n, l, sr) }, NOISES[ch], 3, r) : generateChannel(ctx, ch, r, RATE);
      parts.push({ ch, v, l: buf.getChannelData(0), r: buf.getChannelData(1) }); total += buf.length;
    }
  }
  const out = ctx.createBuffer(1, Math.max(1, total), RATE), L = out.getChannelData(0);
  let at = 0, i = 0;
  for (const p of parts) {
    for (let k = 0; k < p.l.length; k++) L[at + k] = 0.5 * (p.l[k] + p.r[k]);
    // the generator's loop edges can click where the buffer is not periodic: a 5 ms fade on each end of the stored part
    const f = Math.round(RATE * 0.005); for (let k = 0; k < f; k++) { const g = k / f; L[at + k] *= g; L[at + p.l.length - 1 - k] *= g; }
    if (!mats.includes(p.ch)) mats.push(p.ch); const src = 'inf_' + p.ch + '_' + p.v; srcs.push(src);
    const win = Math.round(RATE * 0.7), hop = Math.round(RATE * 0.35), len = p.l.length;
    // one long slice (the whole variant), then overlapping grains of 0.7 s
    const mk = (a, n, char) => ({ i: i++, bank: 'inf', t0: (at + a) / RATE, dur: n / RATE, char, mat: p.ch, src, ...(() => { const F = featuresOf(L, at + a, n, RATE); return { c: F.c, flat: F.flat, rms: F.rms, peak: F.pk }; })(), attack: 0, decay: 0, f0: 0, tags: '' });
    slices.push(mk(0, len, 'long'));
    for (let a = 0; a + win <= len; a += hop) slices.push(mk(a, win, 'grain'));
    at += len;
  }
  const by = {}; for (const s of slices) { (by[s.char] = by[s.char] || {})[s.mat] = (by[s.char][s.mat] || []); by[s.char][s.mat].push(s); }
  const rev = new Map(), d = L;
  const bank = {
    name: 'inf', buf: out, slices, shift: 0, bytes: 0, mats, gen: true, key, decodedBytes: out.length * 4,
    find(char, mat, test) {
      const ms = mat == null ? Object.keys(by[char] || {}) : Array.isArray(mat) ? mat : [mat]; let o = [];
      for (const m of ms) o = o.concat((by[char] || {})[m] || []); return test ? o.filter(test) : o;
    },
    reversed(c, s) {
      let b = rev.get(s.i); if (b) return b;
      const n = Math.max(1, Math.round(s.dur * RATE)), a0 = Math.round(s.t0 * RATE);
      b = c.createBuffer(1, n, RATE); const o = b.getChannelData(0); for (let k = 0; k < n; k++) o[k] = d[Math.min(d.length - 1, a0 + n - 1 - k)] || 0;
      rev.set(s.i, b); return b;
    },
  };
  live.set(key, bank); while (live.size > MAXLIVE) live.delete(live.keys().next().value);
  return bank;
}
export const liveBanks = () => [...live.values()];
