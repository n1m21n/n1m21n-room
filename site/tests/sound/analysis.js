// In-page analysis for the sound benchmark: level, spectrum, loudness, onsets, and the repeat score. Runs on an AudioBuffer
// in the browser (tests/sound/lab.js), so a whole render never has to cross to node.
export const BANDS = 32, F0 = 60, F1 = 16000;
const NFFT = 2048, HOP = 1024;

function fft(re, im) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) { let b = n >> 1; for (; j & b; b >>= 1) j ^= b; j ^= b; if (i < j) { let t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; } }
  for (let len = 2; len <= n; len <<= 1) {
    const a = -2 * Math.PI / len, wr = Math.cos(a), wi = Math.sin(a);
    for (let i = 0; i < n; i += len) { let cr = 1, ci = 0;
      for (let k = 0; k < len / 2; k++) { const p = i + k, q = p + len / 2, tr = re[q] * cr - im[q] * ci, ti = re[q] * ci + im[q] * cr; re[q] = re[p] - tr; im[q] = im[p] - ti; re[p] += tr; im[p] += ti; const nr = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = nr; } }
  }
}
export function mono(buf) { const a = buf.getChannelData(0), b = buf.numberOfChannels > 1 ? buf.getChannelData(1) : a, m = new Float32Array(a.length); for (let i = 0; i < a.length; i++) m[i] = 0.5 * (a[i] + b[i]); return m; }

// log-spaced band energies per frame (dB), frames x BANDS
export function melFrames(x, sr, from = 0) {
  const win = new Float32Array(NFFT); for (let i = 0; i < NFFT; i++) win[i] = 0.5 - 0.5 * Math.cos(2 * Math.PI * i / NFFT);
  const edges = Array.from({ length: BANDS + 1 }, (_, i) => F0 * Math.pow(F1 / F0, i / BANDS)), bin = f => Math.min(NFFT / 2, Math.max(1, Math.round(f * NFFT / sr)));
  const re = new Float64Array(NFFT), im = new Float64Array(NFFT), out = [];
  for (let s = Math.round(from * sr); s + NFFT <= x.length; s += HOP) {
    for (let i = 0; i < NFFT; i++) { re[i] = x[s + i] * win[i]; im[i] = 0; } fft(re, im);
    const fr = new Float32Array(BANDS);
    for (let b = 0; b < BANDS; b++) { let e = 0; const lo = bin(edges[b]), hi = Math.max(lo + 1, bin(edges[b + 1])); for (let k = lo; k < hi; k++) e += re[k] * re[k] + im[k] * im[k]; fr[b] = 10 * Math.log10(e / (hi - lo) / (NFFT * NFFT / 8) + 1e-12); }
    out.push(fr);
  }
  return out;
}
// ITU-R BS.1770 K-weighted loudness (LUFS), mono sum, with the two gates
export function lufs(x, sr) {
  const f = (b, a, v) => { const y = new Float32Array(v.length); let x1 = 0, x2 = 0, y1 = 0, y2 = 0; for (let i = 0; i < v.length; i++) { const o = b[0] * v[i] + b[1] * x1 + b[2] * x2 - a[1] * y1 - a[2] * y2; x2 = x1; x1 = v[i]; y2 = y1; y1 = o; y[i] = o; } return y; };
  // shelving + high-pass coefficients derived for any sample rate
  const sh = (() => { const f0 = 1681.974450955533, G = 3.999843853973347, Q = 0.7071752369554196, K = Math.tan(Math.PI * f0 / sr), Vh = Math.pow(10, G / 20), Vb = Math.pow(Vh, 0.4996667741545416), a0 = 1 + K / Q + K * K; return [[(Vh + Vb * K / Q + K * K) / a0, 2 * (K * K - Vh) / a0, (Vh - Vb * K / Q + K * K) / a0], [1, 2 * (K * K - 1) / a0, (1 - K / Q + K * K) / a0]]; })();
  const hp = (() => { const f0 = 38.13547087602444, Q = 0.5003270373238773, K = Math.tan(Math.PI * f0 / sr), a0 = 1 + K / Q + K * K; return [[1, -2, 1], [1, 2 * (K * K - 1) / a0, (1 - K / Q + K * K) / a0]]; })();
  const y = f(hp[0], hp[1], f(sh[0], sh[1], x)), blk = Math.round(0.4 * sr), hop = Math.round(0.1 * sr), ms = [];
  for (let s = 0; s + blk <= y.length; s += hop) { let e = 0; for (let i = 0; i < blk; i++) e += y[s + i] * y[s + i]; ms.push(e / blk); }
  const L = e => -0.691 + 10 * Math.log10(e + 1e-14), abs = ms.filter(e => L(e) > -70); if (!abs.length) return -70;
  const rel = L(abs.reduce((a, b) => a + b, 0) / abs.length) - 10, g = abs.filter(e => L(e) > rel);
  return g.length ? L(g.reduce((a, b) => a + b, 0) / g.length) : -70;
}
export function analyse(buf, { skip = 2 } = {}) {
  const sr = buf.sampleRate, x = mono(buf), from = Math.round(skip * sr), y = x.subarray(from);
  let peak = 0, sum = 0, clip = 0; for (let ch = 0; ch < buf.numberOfChannels; ch++) { const d = buf.getChannelData(ch); for (let i = from; i < d.length; i++) { const a = Math.abs(d[i]); if (a > peak) peak = a; if (a >= 0.999) clip++; if (!(a === a)) clip += 1e6; } }
  for (let i = 0; i < y.length; i++) sum += y[i] * y[i];
  const rms = Math.sqrt(sum / Math.max(1, y.length)), fr = melFrames(x, sr, skip), n = fr.length || 1;
  const mean = new Float32Array(BANDS), sd = new Float32Array(BANDS);
  for (const f of fr) for (let b = 0; b < BANDS; b++) mean[b] += f[b] / n;
  for (const f of fr) for (let b = 0; b < BANDS; b++) sd[b] += (f[b] - mean[b]) ** 2 / n;
  // spectral centroid from the mean band energies
  let num = 0, den = 0; for (let b = 0; b < BANDS; b++) { const fc = F0 * Math.pow(F1 / F0, (b + 0.5) / BANDS), p = Math.pow(10, mean[b] / 10); num += fc * p; den += p; }
  // onsets per second: peaks in the 5 ms envelope that rise 8 dB over the previous 100 ms
  const hopE = Math.round(0.005 * sr), env = []; for (let i = 0; i + hopE <= y.length; i += hopE) { let e = 0; for (let k = 0; k < hopE; k++) e += y[i + k] * y[i + k]; env.push(10 * Math.log10(e / hopE + 1e-12)); }
  let ons = 0, lastOn = -99; for (let i = 20; i < env.length - 2; i++) { const base = Math.min(...env.slice(i - 20, i - 2)); if (env[i] > base + 8 && env[i] >= env[i - 1] && env[i] > env[i + 1] && i - lastOn > 12) { ons++; lastOn = i; } }
  const dur = y.length / sr;
  const sec = Math.round(sr), rs = []; for (let i = 0; i + sec <= y.length; i += sec) { let e = 0; for (let k = 0; k < sec; k++) e += y[i + k] * y[i + k]; rs.push(10 * Math.log10(e / sec + 1e-12)); }
  return { rmsSeries: rs, dur, sr, peakDb: 20 * Math.log10(peak + 1e-9), rmsDb: 20 * Math.log10(rms + 1e-9), clip, lufs: lufs(x.subarray(from), sr), centroid: num / (den + 1e-12),
    bands: Array.from(mean), mod: Array.from(sd).map(Math.sqrt), modMean: Array.from(sd).reduce((a, b) => a + Math.sqrt(b), 0) / BANDS, onsets: ons / dur, crest: 20 * Math.log10((peak + 1e-9) / (rms + 1e-9)) };
}
// the repeat score: how much a stretch of the sound resembles any other stretch more than `gap` s away (1 = an exact loop).
// Frames are band energies with each band's long-run mean removed, so a steady spectrum does not count as a match.
export function repeatScore(buf, { win = 2, gap = 4, skip = 2, stride = 1, coarse = 3, overlap = 40 } = {}) {
  const sr = buf.sampleRate, fr0 = melFrames(mono(buf), sr, skip), fps0 = sr / HOP;
  // coarse frames (~70 ms): a real loop never lands on a frame boundary, so fine detail must be blurred a little to match
  const fr = []; for (let i = 0; i + coarse <= fr0.length; i += coarse) { const o = new Float32Array(BANDS); for (let k = 0; k < coarse; k++) for (let b = 0; b < BANDS; b++) o[b] += fr0[i + k][b] / coarse; fr.push(o); }
  const fps = fps0 / coarse, W = Math.round(win * fps), n = fr.length;
  if (n < W * 3) return { score: 0, at: 0 };
  // detrend: remove each band's ~3 s moving average so slow level wander (unavoidable, random) does not pose as a repeat; only fine structure counts
  { const H = Math.round(1.0 * fps), cs = new Float64Array(BANDS), acc = fr.map(() => null); const pre = [new Float64Array(BANDS)]; for (let i = 0; i < n; i++) { const p = new Float64Array(BANDS); for (let b = 0; b < BANDS; b++) p[b] = pre[i][b] + fr[i][b]; pre.push(p); }
    for (let i = 0; i < n; i++) { const a = Math.max(0, i - H), z = Math.min(n, i + H + 1), o = new Float32Array(BANDS); for (let b = 0; b < BANDS; b++) o[b] = fr[i][b] - (pre[z][b] - pre[a][b]) / (z - a); acc[i] = o; } for (let i = 0; i < n; i++) fr[i] = acc[i]; }
  const mu = new Float32Array(BANDS); for (const f of fr) for (let b = 0; b < BANDS; b++) mu[b] += f[b] / n;
  const vec = []; for (let s = 0; s + W <= n; s += stride) { const v = new Float32Array(W * BANDS); let k = 0, e = 0; for (let i = 0; i < W; i++) for (let b = 0; b < BANDS; b++) { const t = fr[s + i][b] - mu[b]; v[k++] = t; e += t * t; } const nn = Math.sqrt(e) + 1e-9; for (let q = 0; q < v.length; q++) v[q] /= nn; vec.push({ s, v, flat: Math.sqrt(e / v.length) }); }
  // along each lag, the mean similarity of every window with the one `lag` later: a loop matches everywhere (mean ~1), chance matches of
  // smooth, quiet beds are only a few windows and average out
  let best = 0, at = 0; const minLag = Math.round(gap * fps), L = vec.length;
  for (let lag = minLag; lag < L; lag++) {
    let sum = 0, cnt = 0;
    for (let i = 0; i + lag < L; i++) { if (vec[i].flat < 0.4 || vec[i + lag].flat < 0.4) continue; let d = 0; const a = vec[i].v, b = vec[i + lag].v; for (let q = 0; q < a.length; q++) d += a[q] * b[q]; sum += d; cnt++; }
    if (cnt >= 0.4 * fps * overlap && cnt > 0 && sum / cnt > best) { best = sum / cnt; at = vec[lag].s / fps; }
  }
  return { score: best, lag: at };
}
export function dist(a, b) {
  let s = 0; for (let i = 0; i < BANDS; i++) s += (a.bands[i] - b.bands[i]) ** 2;
  const spec = Math.sqrt(s / BANDS);
  return spec + 5 * Math.abs(Math.log2(1 + a.onsets) - Math.log2(1 + b.onsets)) + 6 * Math.abs(a.modMean - b.modMean) / 4;
}
