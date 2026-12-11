// Slice banks: one packed mp3 and one table per bank, written by tools/resample/slicer.py. A slice is a row of
// [t0, dur, char, mat, src, centroid, flat, rms, peak, attack, decay, f0, tags]; char is transient | tail | grain | long | tonal.
import { rng } from './rng.js';

export const BASE = '/media/slices/';
const CHAR = { transient: 0, tail: 1, grain: 2, long: 3, tonal: 4 };

export async function loadBank(ctx, name, base = BASE, fetcher = fetch) {
  const meta = await (await fetcher(base + name + '.json')).json();
  const raw = await (await fetcher(base + meta.file)).arrayBuffer();
  const buf = await ctx.decodeAudioData(raw);
  return makeBank(meta, buf);
}

export function makeBank(meta, buf) {
  // the decoder may shift the packed file by its encoder delay: the marker click was packed at 0.1 s, find it
  const d = buf.getChannelData(0), sr = buf.sampleRate; let at = 0.1;
  for (let i = 0; i < Math.min(d.length, sr * 0.45); i++) if (Math.abs(d[i]) > 0.3) { at = i / sr; break; }
  // the click's first lobe peaks 2 ms after its start; the packer put its start at 0.1
  const shift = Math.max(-0.05, Math.min(0.05, at - 0.1 - 0.0004));
  const F = Object.fromEntries(meta.fields.map((f, i) => [f, i]));
  const slices = meta.rows.map((r, i) => ({ i, bank: meta.bank, t0: r[F.t0] + shift, dur: r[F.dur], char: meta.chars[r[F.char]], mat: meta.mats[r[F.mat]], src: meta.srcs[r[F.src]],
    c: r[F.centroid], flat: r[F.flat], rms: r[F.rms], peak: r[F.peak], attack: r[F.attack], decay: r[F.decay], f0: r[F.f0], tags: r[F.tags] }));
  const by = {}; for (const s of slices) { (by[s.char] = by[s.char] || {})[s.mat] = (by[s.char][s.mat] || []); by[s.char][s.mat].push(s); }
  const rev = new Map();
  return {
    name: meta.bank, buf, slices, shift, bytes: meta.bytes, mats: meta.mats,
    // slices of a character, optionally a material (string or list), optionally by a test
    find(char, mat, test) {
      const mats = mat == null ? Object.keys(by[char] || {}) : Array.isArray(mat) ? mat : [mat];
      let out = []; for (const m of mats) out = out.concat((by[char] || {})[m] || []);
      return test ? out.filter(test) : out;
    },
    // the slice's samples reversed, as its own small buffer (cached)
    reversed(ctx, s) {
      let b = rev.get(s.i); if (b) return b;
      const n = Math.max(1, Math.round(s.dur * sr)), a0 = Math.max(0, Math.round(s.t0 * sr));
      b = ctx.createBuffer(1, n, sr); const o = b.getChannelData(0); for (let i = 0; i < n; i++) o[i] = d[Math.min(d.length - 1, a0 + n - 1 - i)] || 0;
      rev.set(s.i, b); if (rev.size > 96) rev.delete(rev.keys().next().value); return b;
    },
  };
}
