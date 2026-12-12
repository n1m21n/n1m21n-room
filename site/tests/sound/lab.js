// The in-page sound lab for tests/sound-bench.mjs: loads the banks once, renders scenes with OfflineAudioContext through the
// real engine (src/sound/), and hands back measurements. Nothing here is test-only audio: it is the game's engine, driven offline.
import { makeSoundLanguage } from '/src/sound/lang.js';
import { parseFlags } from '/src/sound/flags.js';
import { loadBank } from '/src/sound/bank.js';
import { RECIPES, recipeFor } from '/src/sound/recipes.js';
import { KINDS, MATERIALS } from '/src/sound/materials.js';
import { analyse, repeatScore, dist } from '/tests/sound/analysis.js';

const SR = 44100, STEP = 0.1;
const banks = {};
let last = null;
const lab = {
  RECIPES, KINDS, MATERIALS, analyse, dist,
  async init(names) {
    const ctx = new OfflineAudioContext(1, 1000, SR), idx = await (await fetch('/media/slices/index.json')).json();
    for (const n of names || Object.keys(idx.banks)) if (!banks[n]) banks[n] = await loadBank(ctx, n);
    return Object.fromEntries(Object.entries(banks).map(([k, b]) => [k, { n: b.slices.length, bytes: b.bytes, shift: b.shift }]));
  },
  bankInfo() { return Object.fromEntries(Object.entries(banks).map(([k, b]) => [k, { n: b.slices.length, bytes: b.bytes, shift: b.shift, slices: b.slices.map(s => [s.char, s.mat, s.src, +s.dur.toFixed(3), s.tags, Math.round(s.c)]) }])); },
  // one scene: place (+ hour), contacts [{t, ...spec}], weather schedule [[t, {...}]], extra recipes, flags string
  async render({ place = null, hour = 12, seconds = 20, seed = 1, flags = '', contacts = [], weather = [], recipes = null, recipe = null, kinds = null, materials = null, keep = false, skip = 2, repeat = false, pitchWatch = false } = {}) {
    const ctx = new OfflineAudioContext(2, Math.round(SR * seconds), SR), f = parseFlags('?' + flags + (flags ? '&' : '') + 'sndseed=' + seed);
    const snd = makeSoundLanguage(ctx, ctx.destination, { flags: f, banks, hour, recipes: recipes || RECIPES, ...(kinds ? { kinds: { ...KINDS, ...kinds } } : {}), ...(materials ? { materials: { ...MATERIALS, ...materials } } : {}) });
    if (recipe) { snd.recipes['__t'] = recipe; await snd.setPlace('__t', 0); } else if (place) await snd.setPlace(place, 0);
    snd.setHour(hour);
    const cs = contacts.slice().sort((a, b) => a.t - b.t), ws = weather.slice().sort((a, b) => a[0] - b[0]), plans = [];
    let ci = 0, wi = 0, tw = 0;
    for (let t = 0; t < seconds; t += STEP) {
      while (wi < ws.length && ws[wi][0] <= t) snd.weather.set(ws[wi++][1]);
      snd.tick(t);
      while (ci < cs.length && cs[ci].t < t + STEP) { const c = cs[ci++]; const r = snd.contact({ ...c }); plans.push({ t: c.t, dropped: !!r.dropped, fp: r.plan?.fp, amp: r.plan?.amp, pitch: r.plan?.pitch, parts: r.plan?.parts.map(p => p.p + (p.slice ? ':' + p.slice.bank?.name + '#' + p.slice.i : '')) }); }
    }
    const t0 = performance.now(), buf = await ctx.startRendering(), wall = performance.now() - t0;
    last = buf;
    const m = analyse(buf, { skip }); m.wall = wall; m.rt = seconds / (wall / 1000);
    if (repeat) m.repeat = repeatScore(buf, { skip });
    m.plans = plans; m.stats = snd.stats();
    if (keep) m.pcm = Array.from(buf.getChannelData(0).subarray(0, Math.min(buf.length, SR * 2)));
    return m;
  },
  // everything the room audit measures about one place from a single render (see tests/sound/rooms-audit.mjs)
  async audit(place, { seconds = 70, hour = 14, seed = 21, refs = [] } = {}) {
    const m = await lab.render({ place, seconds, hour, seed, skip: 4, repeat: false }), whole = last;
    // seams are looked for in the bed itself: the same room with its one-shots left out, because a key click or a door is meant to start sharply
    const base = RECIPES[place] || RECIPES[Object.keys(RECIPES).find(k => RECIPES[k] === recipeFor(place))] || recipeFor(place);
    await lab.render({ recipe: { ...base, layers: base.layers.filter(l => l.kind !== 'event') }, seconds: 40, hour, seed, skip: 4 });
    const buf = last, d = buf.getChannelData(0), sr = buf.sampleRate, from = 4 * sr;
    // seams / clicks: a lone sample step far bigger than the local steps (10 x the rms of the steps within +-25 ms) whose neighbours are small and after which the level goes on as before: a jump that does not continue, unlike a hit or a key click, which keeps ringing and is followed by its own decay
    const H = Math.round(0.025 * sr); let pre = new Float64Array(d.length + 1); for (let i = 1; i < d.length; i++) pre[i + 1] = pre[i] + (d[i] - d[i - 1]) ** 2;
    const p2 = new Float64Array(d.length + 1); for (let i = 0; i < d.length; i++) p2[i + 1] = p2[i] + d[i] * d[i];
    let clicks = 0, lastC = -1e9; for (let i = from + H; i < d.length - H; i++) { const st = Math.abs(d[i] - d[i - 1]); if (st < 0.004) continue; const e = (pre[i + H] - pre[i - H] - (st * st)) / (2 * H); if (st > 10 * Math.sqrt(e + 1e-12) && Math.max(Math.abs(d[i + 1] - d[i]), Math.abs(d[i + 2] - d[i + 1]), Math.abs(d[i - 1] - d[i - 2])) < 0.35 * st && i - lastC > 0.05 * sr) { const a = Math.round(0.003 * sr), b = Math.round(0.02 * sr), aft = (p2[i + b] - p2[i + a]) / (b - a), bef = (p2[i - a] - p2[i - b]) / (b - a); if (aft < 2 * bef) { clicks++; lastC = i; } } }
    const rs = m.rmsSeries.slice().sort((a, b) => a - b), med = rs[rs.length >> 1];
    const bands = m.bands, peaky = Math.max(...bands.map((v, b) => { if (b < 2 || b > bands.length - 3) return -99; let n = 0, c = 0; for (let k = -3; k <= 3; k++) if (k && bands[b + k] !== undefined) { n += bands[b + k]; c++; } return v - n / c; }));
    const r = repeatScore(whole, { skip: 4, overlap: 25 });
    // CPU on a 20 s render: the long render above schedules every grain into one graph at once, which no live game does
    const cpu = await lab.render({ place, seconds: 20, hour, seed, skip: 4 });
    const ref = []; for (const u of refs) { const ctx = new OfflineAudioContext(1, 1000, SR), ab = await ctx.decodeAudioData(await (await fetch(u)).arrayBuffer()); const a = analyse(ab, { skip: 1 }); ref.push({ bands: a.bands, lufs: a.lufs, centroid: a.centroid }); }
    return { lufs: m.lufs, peakDb: m.peakDb, clip: m.clip, rt: cpu.rt, clicks, dropDb: med - rs[0], pumpDb: rs[rs.length - 1] - rs[0], peaky, repeat: r.score, repeatLag: r.lag, centroid: m.centroid, bands, onsets: m.onsets, modMean: m.modMean, ref };
  },

  // a fixed yardstick for the machine's speed: 32 looping sampler voices, each through a low-pass, a gain and a panner (about what a game's voice budget costs)
  async yardstick(seconds = 20) {
    const ctx = new OfflineAudioContext(2, Math.round(SR * seconds), SR), n = SR * 2, b = ctx.createBuffer(1, n, SR), d = b.getChannelData(0); let z = 7; for (let i = 0; i < n; i++) { z = (z * 1664525 + 1013904223) >>> 0; d[i] = z / 4294967296 - 0.5; }
    for (let v = 0; v < 32; v++) { const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(), p = ctx.createStereoPanner(); s.buffer = b; s.loop = true; s.playbackRate.value = 0.8 + v * 0.01; f.type = 'lowpass'; f.frequency.value = 800 + v * 90; g.gain.value = 0.03; p.pan.value = (v / 31) * 2 - 1; s.connect(f).connect(g).connect(p).connect(ctx.destination); s.start(0); }
    const t0 = performance.now(); await ctx.startRendering(); return seconds / ((performance.now() - t0) / 1000);
  },
  // the last render as 16-bit mono PCM, base64 (for the tour WAV)
  lastPcm() { const d = last.getChannelData(0), o = new Int16Array(d.length); for (let i = 0; i < d.length; i++) o[i] = Math.max(-32768, Math.min(32767, Math.round(d[i] * 32767))); let b = ''; const u = new Uint8Array(o.buffer); for (let i = 0; i < u.length; i += 8192) b += String.fromCharCode.apply(null, u.subarray(i, i + 8192)); return btoa(b); },
  // analyse a window of the last render
  windowStats(a, b) { const sr = last.sampleRate, d = last.getChannelData(0).subarray(Math.round(a * sr), Math.round(b * sr)); const o = { length: d.length }; let p = 0, s = 0; for (const v of d) { p = Math.max(p, Math.abs(v)); s += v * v; } o.peak = p; o.rms = Math.sqrt(s / d.length); return o; },
  // hit-by-hit measurement for contact tests: render one contact alone and return its spectrum, decay and level
  async hit(spec, { seconds = 3 } = {}) {
    const ctx = new OfflineAudioContext(2, Math.round(SR * seconds), SR), snd = makeSoundLanguage(ctx, ctx.destination, { flags: parseFlags('?mix=0&' + (spec.flags || '') + '&sndseed=' + (spec.seed || 1)), banks });
    const r = snd.contact({ ...spec, t: 0.1 }); const buf = await ctx.startRendering(), d = buf.getChannelData(0);
    let pk = 0, pki = 0; for (let i = 0; i < d.length; i++) if (Math.abs(d[i]) > pk) { pk = Math.abs(d[i]); pki = i; }
    // centroid over the first 80 ms after the hit; decay = time for the 5 ms envelope to fall 30 dB below its peak
    const a = Math.round(0.1 * SR), n = Math.round(0.08 * SR), seg = d.subarray(a, a + n);
    let num = 0, den = 0; const N = 2048, re = new Float64Array(N), im = new Float64Array(N); for (let i = 0; i < N; i++) re[i] = (seg[i] || 0) * (0.5 - 0.5 * Math.cos(2 * Math.PI * i / N)); fftIn(re, im); for (let k = 1; k < N / 2; k++) { const p = re[k] * re[k] + im[k] * im[k]; num += k * SR / N * p; den += p; }
    const h = Math.round(0.005 * SR), env = []; for (let i = a; i + h < d.length; i += h) { let e = 0; for (let k = 0; k < h; k++) e += d[i + k] ** 2; env.push(10 * Math.log10(e / h + 1e-14)); }
    const top = Math.max(...env), ti = env.indexOf(top); let dec = env.length - ti; for (let i = ti; i < env.length; i++) if (env[i] < top - 30) { dec = i - ti; break; }
    let sum = 0; for (let i = a; i < d.length; i++) sum += d[i] * d[i];
    // 16-band log spectral shape of the first 150 ms (dB below the loudest band)
    const N2 = 8192, re2 = new Float64Array(N2), im2 = new Float64Array(N2), seg2 = d.subarray(a, a + Math.round(0.15 * SR)); for (let i = 0; i < Math.min(N2, seg2.length); i++) re2[i] = seg2[i] * (0.5 - 0.5 * Math.cos(2 * Math.PI * i / seg2.length)); fftIn(re2, im2);
    const sh = Array.from({ length: 16 }, (_, b) => { const lo = 80 * Math.pow(14000 / 80, b / 16), hi = 80 * Math.pow(14000 / 80, (b + 1) / 16); let e = 0, c = 0; for (let k = 1; k < N2 / 2; k++) { const f = k * SR / N2; if (f >= lo && f < hi) { e += re2[k] ** 2 + im2[k] ** 2; c++; } } return 10 * Math.log10(e / Math.max(1, c) + 1e-14); }); const mx = Math.max(...sh);
    return { shape: sh.map(x => Math.max(-60, x - mx)), peak: pk, peakDb: 20 * Math.log10(pk + 1e-9), centroid: num / (den + 1e-12), decayMs: dec * 5, energyDb: 10 * Math.log10(sum / SR + 1e-12), fp: r.plan?.fp, dropped: !!r.dropped, parts: r.plan?.parts.map(p => p.p) };
  },
  // n composed plans for one spec (no rendering): fingerprints and parts, for the variety criteria
  plans(spec, n) {
    const ctx = new OfflineAudioContext(1, 100, SR), snd = makeSoundLanguage(ctx, ctx.destination, { flags: parseFlags('?' + (spec.flags || '') + '&sndseed=' + (spec.seed || 1)), banks });
    return Array.from({ length: n }, () => { const p = snd.compose(spec); return { fp: p.fp, amp: p.amp, pitch: p.pitch, parts: p.parts.map(q => q.p + (q.slice ? ':' + (q.bank?.name || q.slice.bank?.name) + '#' + q.slice.i : '')), slices: p.parts.filter(q => q.slice).map(q => (q.bank?.name || q.slice.bank?.name) + '#' + q.slice.i) }; });
  },
  // n identical requests one second apart, rendered once: the correlation of each hit with the one before it
  async hitSeries(spec, n = 12) {
    const ctx = new OfflineAudioContext(2, Math.round(SR * (n + 1)), SR), snd = makeSoundLanguage(ctx, ctx.destination, { flags: parseFlags('?mix=0&' + (spec.flags || '') + '&sndseed=' + (spec.seed || 1)), banks });
    for (let k = 0; k < n; k++) snd.contact({ ...spec, t: 0.2 + k });
    const buf = await ctx.startRendering(), d = buf.getChannelData(0), W = Math.round(0.35 * SR), hits = [];
    for (let k = 0; k < n; k++) hits.push(d.subarray(Math.round((0.2 + k) * SR), Math.round((0.2 + k) * SR) + W));
    const nc = (a, b) => { let best = 0; for (let lag = -220; lag <= 220; lag += 4) { let ab = 0, aa = 0, bb = 0; for (let i = 230; i < W - 230; i++) { const x = a[i], y = b[i + lag]; ab += x * y; aa += x * x; bb += y * y; } best = Math.max(best, ab / Math.sqrt(aa * bb + 1e-18)); } return best; };
    const out = []; for (let k = 1; k < n; k++) out.push(nc(hits[k - 1], hits[k]));
    return out;
  },
  // one thunder clap at a given distance: share of energy under 250 Hz in the 3 s after it, and how long it takes to fall 40 dB
  async thunderTest(far) {
    const ctx = new OfflineAudioContext(2, SR * 16, SR), snd = makeSoundLanguage(ctx, ctx.destination, { flags: parseFlags('?mix=0&sndseed=3'), banks });
    snd.weather.set({ storm: 0 }); snd.weather.tick(0); snd.weather.thunder(1, far);
    const buf = await ctx.startRendering(), d = buf.getChannelData(0), a = Math.round(1.2 * SR), n = Math.round(3 * SR), N = 4096;
    let lo = 0, all = 0; for (let s0 = a; s0 + N < a + n; s0 += N) { const re = new Float64Array(N), im = new Float64Array(N); for (let i = 0; i < N; i++) re[i] = d[s0 + i] * (0.5 - 0.5 * Math.cos(2 * Math.PI * i / N)); fftIn(re, im); for (let k = 1; k < N / 2; k++) { const p = re[k] * re[k] + im[k] * im[k]; all += p; if (k * SR / N < 250) lo += p; } }
    const h = Math.round(0.1 * SR), env = []; for (let i = 0; i + h < d.length; i += h) { let e = 0; for (let k = 0; k < h; k++) e += d[i + k] ** 2; env.push(10 * Math.log10(e / h + 1e-14)); }
    const top = Math.max(...env), ti = env.indexOf(top); let tail = (env.length - ti) * 0.1; for (let i = ti; i < env.length; i++) if (env[i] < top - 40) { tail = (i - ti) * 0.1; break; }
    return { low: lo / (all + 1e-12), tail, peakDb: (() => { let p = 0; for (let i = 0; i < d.length; i++) p = Math.max(p, Math.abs(d[i])); return 20 * Math.log10(p + 1e-9); })() };
  },
  // the legacy loop played twice over, for the comparison: a 24 s recorded loop repeated
  async legacyLoop(name, seconds = 70) {
    const ctx = new OfflineAudioContext(2, Math.round(SR * seconds), SR), raw = await (await fetch('/media/amb/' + name + '.mp3')).arrayBuffer(), b = await ctx.decodeAudioData(raw);
    const s = ctx.createBufferSource(); s.buffer = b; s.loop = true; s.connect(ctx.destination); s.start(0);
    const buf = await ctx.startRendering(); const m = analyse(buf); m.repeat = repeatScore(buf); m.loopLen = b.duration; return m;
  },
};
function fftIn(re, im) { const n = re.length; for (let i = 1, j = 0; i < n; i++) { let b = n >> 1; for (; j & b; b >>= 1) j ^= b; j ^= b; if (i < j) { let t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; } } for (let len = 2; len <= n; len <<= 1) { const a = -2 * Math.PI / len, wr = Math.cos(a), wi = Math.sin(a); for (let i = 0; i < n; i += len) { let cr = 1, ci = 0; for (let k = 0; k < len / 2; k++) { const p = i + k, q = p + len / 2, tr = re[q] * cr - im[q] * ci, ti = re[q] * ci + im[q] * cr; re[q] = re[p] - tr; im[q] = im[p] - ti; re[p] += tr; im[p] += ti; const nr = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = nr; } } } }
window.lab = lab; window.labReady = true;
