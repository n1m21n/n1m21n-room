// One sampler for every instrument in the room. The sounds are Infinite's own synth nodes (Piano, String, Wind, Drum
// Sequencer), rendered note by note offline by tools/instruments/render_nodes.py into one small mp3 sprite per instrument
// (/media/instruments/*.mp3 + manifest.json). Here each note picks the nearest rendered pitch and repitches it (at most
// 1.5 semitones); winds hold by looping the sustain; velocity sets level and brightness. Loaded only when first played.
// Sounds: Infinite, by Naman Soni (n1m21n), https://infinitedevices.org
const BASE = '/media/instruments/';

export function makeVoices(ctx, dest) {
  let man = null, manP = null;
  const bufs = {}, pend = {}, keys = {};
  const bus = ctx.createGain(); bus.gain.value = 0.9; bus.connect(dest);
  // one shared room reverb: a short decaying noise impulse (no file to fetch)
  const verb = ctx.createConvolver(), wet = ctx.createGain(); wet.gain.value = 0.16;
  {
    const sr = ctx.sampleRate, L = Math.round(sr * 1.6), ir = ctx.createBuffer(2, L, sr);
    for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < L; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / L) ** 3; }
    verb.buffer = ir;
  }
  verb.connect(wet).connect(dest);

  function manifest() {
    if (!manP) manP = fetch(BASE + 'manifest.json').then(r => r.json()).then(m => { man = m; }).catch(() => { manP = null; });
    return man;
  }
  // start fetching an instrument; true once it can play
  function load(name) {
    if (bufs[name]) return true;
    const m = manifest(); if (!m || !m[name] || pend[name]) return false;
    pend[name] = fetch(m[name].url).then(r => r.arrayBuffer()).then(b => ctx.decodeAudioData(b)).then(b => {
      bufs[name] = b; keys[name] = Object.keys(m[name].notes);
    }).catch(() => { pend[name] = null; });
    return false;
  }
  function nearest(name, n) {
    let best = null, bd = 1e9;
    for (const k of keys[name]) { const d = Math.abs(+k - n); if (d < bd) { bd = d; best = k; } }
    return best;
  }

  // play note n (midi number, or a drum lane name / index) at audio time t for d seconds at velocity v (0..1). false if not loaded yet
  function play(name, n, t, d, v = 0.7) {
    if (!load(name)) return false;
    const e = man[name], drum = name === 'drums';
    const k = drum ? (typeof n === 'number' ? keys[name][n % keys[name].length] : n) : nearest(name, n);
    const slot = e.notes[k]; if (!slot) return false;
    const [start, len] = slot, rate = drum ? 1 : 2 ** ((n - +k) / 12);
    const s = ctx.createBufferSource(); s.buffer = bufs[name]; s.playbackRate.value = rate;
    const g = ctx.createGain(), lv = drum ? 0.55 * v : 0.12 + 0.55 * v * v;
    const wind = !!e.loop, rel = drum ? 0 : wind ? 0.18 : name === 'piano' ? 0.35 : 0.25;
    let end;                                                    // audio time the note is silent
    if (wind) {                                                 // breath in, hold on the loop with gentle vibrato, breathe out
      s.loop = true; s.loopStart = start + e.loop[0]; s.loopEnd = start + e.loop[1];
      end = t + Math.max(0.12, d) + rel;
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(lv, t + 0.05);
      g.gain.setValueAtTime(lv, end - rel); g.gain.linearRampToValueAtTime(0.0001, end);
      if (d > 0.32 && s.detune) {                               // expressive breath vibrato fades in on sustained notes
        const lfo = ctx.createOscillator(), lg = ctx.createGain();
        lfo.frequency.value = 4.8 + v * 1.4;
        lg.gain.setValueAtTime(0, t); lg.gain.linearRampToValueAtTime(10 + v * 10, t + 0.28);
        lfo.connect(lg).connect(s.detune); lfo.start(t); lfo.stop(end + 0.05);
      }
      s.start(t, start);
    } else {
      const ring = len / rate;                                  // the slice's own length at this pitch
      end = drum ? t + ring : t + Math.min(ring, Math.max(0.15, d) + rel);
      if (!drum && s.detune) s.detune.value = (Math.random() - 0.5) * 4; // subtle acoustic warmth
      g.gain.setValueAtTime(lv, t);
      if (!drum && end < t + ring) { g.gain.setValueAtTime(lv, end - rel); g.gain.exponentialRampToValueAtTime(0.0005, end); }
      s.start(t, start, len);
    }
    s.stop(end + 0.03);
    let tail = s;
    if (!drum) {                                                // soft notes are darker
      const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 1400 + 9000 * v * v; f.Q.value = 0.3;
      tail = s.connect(f);
    }
    tail.connect(g); g.connect(bus); if (!drum || k === 'snare' || k === 'clap') g.connect(verb);
    return true;
  }
  const ready = name => !!bufs[name];
  return { play, load, ready, get credit() { return man?._credit; } };
}
