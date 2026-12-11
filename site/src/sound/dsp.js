// The small DSP kit the resampling engine builds sounds from. Ideas and numbers follow Infinite's effects and generators
// (Resonator Bank, Metallic, Wind, Audio Filter, EQ, Drive, Field Synth), written as Web Audio graphs so they run in the
// browser and in OfflineAudioContext. Sounds and kernels: Infinite, by Naman Soni (n1m21n), https://infinitedevices.org
import { semis } from './rng.js';

const noiseCache = new WeakMap();
// a few seconds of white or pink noise, made once per context and shared (deterministic, fixed seed)
export function noiseBuf(ctx, kind = 'white', sec = 4, seed = 12345) {
  let m = noiseCache.get(ctx); if (!m) noiseCache.set(ctx, m = {});
  const key = kind + sec + '/' + seed; if (m[key]) return m[key];
  const sr = ctx.sampleRate, n = Math.round(sr * sec), b = ctx.createBuffer(1, n, sr), d = b.getChannelData(0);
  let s = seed, b0 = 0, b1 = 0, b2 = 0, br = 0;
  const r = () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296 * 2 - 1; };
  for (let i = 0; i < n; i++) {
    const w = r();
    if (kind === 'pink') { b0 = 0.99765 * b0 + w * 0.0990460; b1 = 0.96300 * b1 + w * 0.2965164; b2 = 0.57000 * b2 + w * 1.0526913; d[i] = (b0 + b1 + b2 + w * 0.1848) * 0.22; }
    else if (kind === 'brown') { br = (br + 0.02 * w) / 1.02; d[i] = br * 3.5; }
    else d[i] = w;
  }
  // seamless: crossfade the tail into the head
  const f = Math.min(n >> 3, Math.round(sr * 0.05)); for (let i = 0; i < f; i++) { const k = i / f; d[i] = d[i] * k + d[n - f + i] * (1 - k) * 0; }
  return m[key] = b;
}
export function noiseSource(ctx, kind = 'white', t = 0, offset = 0, sec = 4, seed = 12345) { const s = ctx.createBufferSource(); s.buffer = noiseBuf(ctx, kind, sec, seed); s.loop = true; s.start(t, offset % (sec - 0.5)); return s; }

export function biquad(ctx, type, f, q = 0.707, gain = 0) { const b = ctx.createBiquadFilter(); b.type = type; b.frequency.value = Math.max(10, Math.min(ctx.sampleRate * 0.45, f)); b.Q.value = q; b.gain.value = gain; return b; }

// Infinite's Drive: a tanh waveshaper with makeup, curve cached by amount
const driveCurves = new Map();
export function drive(ctx, amount = 2) {
  const w = ctx.createWaveShaper(); let c = driveCurves.get(amount);
  if (!c) { c = new Float32Array(2049); for (let i = 0; i < 2049; i++) { const x = i / 1024 - 1; c[i] = Math.tanh(x * amount) / Math.tanh(amount); } driveCurves.set(amount, c); }
  w.curve = c; w.oversample = '2x'; return w;
}

// Infinite's Resonator Bank: parallel band-pass resonators at `modes` [{f, q, g}], excited by whatever feeds `input`.
// Returns { input, output }. Used for the ring of a struck object: modes follow its material, size and mass.
export function resonatorBank(ctx, modes) {
  const input = ctx.createGain(), output = ctx.createGain();
  for (const m of modes) { const b = biquad(ctx, 'bandpass', m.f, m.q); const g = ctx.createGain(); g.gain.value = m.g ?? 1; input.connect(b); b.connect(g).connect(output); }
  return { input, output };
}

// Infinite's Metallic: inharmonic partials with their own decays. ratios are the modes of a struck bar / bell / glass.
export const MODES = {
  bar:   [1, 2.756, 5.404, 8.933, 13.34],
  bell:  [1, 2.0, 2.4, 3.0, 4.07, 5.43],
  glass: [1, 2.32, 4.25, 6.63, 9.38],
  plate: [1, 1.593, 2.136, 2.653, 2.918, 4.06],
  pot:   [1, 1.504, 2.0, 2.6, 3.5],
  wood:  [1, 2.14, 3.9, 5.7],
  tube:  [1, 2.76, 5.4],
  stone: [1, 1.7, 2.9, 4.4],
};
// a struck-object ring made of sines: returns the list of oscillators already scheduled at t into `out`
export function metallic(ctx, out, t, { f = 600, ratios = MODES.bar, decay = 0.6, gain = 0.1, tilt = 0.6 } = {}) {
  let len = 0;
  ratios.forEach((r, k) => {
    const fr = f * r; if (fr > ctx.sampleRate * 0.42) return;
    const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'sine'; o.frequency.value = fr;
    const d = Math.max(0.03, decay / (1 + k * (1 + tilt))), a = gain * Math.pow(0.62, k);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(a, t + 0.0015); g.gain.setTargetAtTime(0.0001, t + 0.002, d / 4);
    o.connect(g).connect(out); o.start(t); o.stop(t + d * 1.6 + 0.05); len = Math.max(len, d * 1.6);
  });
  return len;
}

// Infinite's Wind: pink noise through three moving band-passes (a low body, a mid sough, a high whistle) driven by one
// gust signal. Returns { out, set(gust 0..1, speed 0..1, t), stop }
export function wind(ctx, dest, t = 0) {
  const src = ctx.createGain(), n1 = noiseSource(ctx, 'pink', t, 0.3, 9, 777), n2 = noiseSource(ctx, 'pink', t, 1.1, 7, 4242), out = ctx.createGain(); out.gain.value = 0; n2.playbackRate.value = 0.973; n1.connect(src); n2.connect(src);
  const lo = biquad(ctx, 'lowpass', 300, 0.7), mid = biquad(ctx, 'bandpass', 700, 0.9), hi = biquad(ctx, 'bandpass', 2200, 6);
  const gl = ctx.createGain(), gm = ctx.createGain(), gh = ctx.createGain();
  src.connect(lo).connect(gl).connect(out); src.connect(mid).connect(gm).connect(out); src.connect(hi).connect(gh).connect(out);
  out.connect(dest);
  return {
    out, nodes: { lo, mid, hi, gl, gm, gh },
    set(gust, speed, tt) {
      const k = 0.35;
      out.gain.setTargetAtTime(0.6 * speed * speed * (0.12 + 0.88 * gust), tt, k);
      lo.frequency.setTargetAtTime(180 + 500 * speed, tt, k); mid.frequency.setTargetAtTime(380 + 900 * gust * speed + 300 * speed, tt, k); hi.frequency.setTargetAtTime(1500 + 2200 * gust * speed, tt, k);
      gl.gain.setTargetAtTime(1.0, tt, k); gm.gain.setTargetAtTime(0.35 + 0.65 * speed, tt, k); gh.gain.setTargetAtTime(0.5 * Math.max(0, gust * speed - 0.25) * 1.6, tt, k);
    },
    stop(tt) { for (const n of [n1, n2]) try { n.stop(tt); } catch { /* */ } },
  };
}

// Infinite's Field Synth, the part the room tones use: a mains hum (fundamental and a few harmonics, each with a slow
// drift and an amplitude wobble) plus a little air. f is the fundamental (50 or 100 in an Indian town, a fan blade beat at 16 Hz...).
export function hum(ctx, dest, t, { f = 50, harm = [1, 0.5, 0.3, 0.15], gain = 0.02, wobble = 0.12, wobbleHz = 0.3, drift = 0.0015 } = {}) {
  const out = ctx.createGain(); out.gain.value = gain; out.connect(dest); const oscs = [];
  harm.forEach((a, k) => {
    const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'sine'; o.frequency.value = f * (k + 1) * (1 + (k * 0.0007)); g.gain.value = a;
    const lfo = ctx.createOscillator(), lg = ctx.createGain(); lfo.frequency.value = wobbleHz * (1 + k * 0.37); lg.gain.value = a * wobble;
    lfo.connect(lg).connect(g.gain); const df = ctx.createOscillator(), dg = ctx.createGain(); df.frequency.value = 0.07 + k * 0.03; dg.gain.value = f * (k + 1) * drift; df.connect(dg).connect(o.frequency);
    o.connect(g).connect(out); o.start(t); lfo.start(t); df.start(t); oscs.push(o, lfo, df);
  });
  return { out, stop(tt) { for (const o of oscs) try { o.stop(tt); } catch { /* */ } } };
}

export const rate = semis;
