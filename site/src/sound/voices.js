// Voice limit and master chain for the resampling engine. Every sound the engine makes asks the manager for a voice first:
// when more than `max` would sound at once the least important (lowest priority, then quietest, then oldest) is faded out in
// 30 ms. It works on scheduled times, so an OfflineAudioContext render and the live game steal the same voices.
// The master chain is a gentle bus compressor, a soft clipper and a ceiling, so no scene can clip.

export function makeMaster(ctx, dest, { on = true, ceiling = 0.89 } = {}) {
  const input = ctx.createGain(), out = ctx.createGain(); out.gain.value = 1;
  if (!on) { input.connect(out).connect(dest); return { input, out, comp: null }; }
  const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 28; hp.Q.value = 0.6;
  const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -20; comp.knee.value = 14; comp.ratio.value = 3; comp.attack.value = 0.006; comp.release.value = 0.28;
  const clip = ctx.createWaveShaper(); const c = new Float32Array(4097);
  for (let i = 0; i < 4097; i++) { const x = i / 2048 - 1; c[i] = ceiling * Math.tanh(x / ceiling); }   // soft clip: unity slope at zero, |y| < ceiling always
  clip.curve = c; clip.oversample = '2x';
  const lim = ctx.createDynamicsCompressor(); lim.threshold.value = -4; lim.knee.value = 0; lim.ratio.value = 20; lim.attack.value = 0.001; lim.release.value = 0.09;
  const trim = ctx.createGain(); trim.gain.value = 0.9;
  input.connect(hp).connect(comp).connect(lim).connect(clip).connect(trim).connect(out).connect(dest);
  return { input, out, comp };
}

export function makeVoices(ctx, bus, { max = 40 } = {}) {
  const live = [];                                    // { id, prio, start, end, gain, node, level }
  let seq = 0, stolen = 0, started = 0, peak = 0;
  const prune = t => { for (let i = live.length - 1; i >= 0; i--) if (live[i].end <= t - 0.05) live.splice(i, 1); };
  return {
    // ask for a voice at time t lasting dur. Returns { out (a GainNode to feed), id, end(t) }
    begin({ t = ctx.currentTime, dur = 1, prio = 1, level = 0.1, tag = '', to = bus } = {}) {
      prune(t);
      let active = live.filter(v => v.start <= t && v.end > t);
      while (active.length >= max) {
        const v = active.reduce((a, b) => (b.prio < a.prio || (b.prio === a.prio && (b.level < a.level || (b.level === a.level && b.start < a.start)))) ? b : a);
        if (v.prio > prio || (v.prio === prio && v.level > level * 4)) return null;      // the newcomer is the least important: refused
        v.gain.gain.cancelScheduledValues(t); v.gain.gain.setValueAtTime(v.gain.gain.value || 1, t); v.gain.gain.linearRampToValueAtTime(0, t + 0.03); v.end = t + 0.03; stolen++;
        active = active.filter(x => x !== v);
      }
      const g = ctx.createGain(); g.gain.value = 1; g.connect(to);
      const v = { id: ++seq, prio, start: t, end: t + dur, gain: g, level, tag }; live.push(v); started++;
      peak = Math.max(peak, live.filter(x => x.start <= t && x.end > t).length);
      return { out: g, id: v.id, end(tt) { v.end = Math.min(v.end, tt); } };
    },
    stats() { return { max, started, stolen, peak }; },
    reset() { live.length = 0; stolen = started = peak = 0; },
  };
}
