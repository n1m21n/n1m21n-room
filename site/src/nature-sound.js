// The nature room's soundscapes, one per projected scene (nature.js), all synthesised: two looped-noise beds (a low one for
// wind, surf and rain body, a high one for leaves, spray and hiss) whose filters and levels move per scene, a drone for the
// aurora, and small scheduled events (birds, gulls, drips, thunder, chimes, crickets, wave wash). sfx.js owns the context
// and calls update() every frame with the scene and how far in he is (level 0..1); a scene change glides in ~1.5 s.
export function makeNatureSound({ ctx, out, white, tone, hiss }) {
  const master = ctx.createGain(); master.gain.value = 0; master.connect(out);
  const bed = (type, f, q) => {
    const s = ctx.createBufferSource(); s.buffer = white; s.loop = true; s.loopStart = 0; s.loopEnd = white.duration;
    const fl = ctx.createBiquadFilter(); fl.type = type; fl.frequency.value = f; fl.Q.value = q;
    const g = ctx.createGain(); g.gain.value = 0; s.connect(fl).connect(g).connect(master); s.start(0, Math.random() * 1.5);
    return { fl, g };
  };
  const lo = bed('lowpass', 500, 0.5), hi = bed('bandpass', 3000, 0.5);
  let drone = null;                                                  // the aurora's pad: two soft sines a fifth apart, made when first needed
  const makeDrone = () => {
    const g = ctx.createGain(); g.gain.value = 0; g.connect(master);
    for (const [f, d] of [[110, 0], [164.8, 3], [220.6, -4]]) { const o = ctx.createOscillator(); o.frequency.value = f; o.detune.value = d; const k = ctx.createGain(); k.gain.value = f > 200 ? 0.4 : 1; o.connect(k).connect(g); o.start(); }
    return g;
  };
  // per scene: [lo filter Hz, lo level, hi type, hi Hz, hi Q, hi level, gust depth 0..1, swell period s (0 = none)]
  const BED = {
    forest: [520, 0.07, 'bandpass', 3200, 0.5, 0.018, 0.6, 0],
    ocean:  [700, 0.16, 'bandpass', 1900, 0.4, 0.05, 0, 7.5],
    rain:   [900, 0.1, 'bandpass', 4800, 0.35, 0.1, 0.1, 0],
    aurora: [280, 0.06, 'highpass', 6500, 0.4, 0.008, 0.5, 0],
    desert: [420, 0.12, 'bandpass', 2400, 0.7, 0.03, 0.9, 0],
    meadow: [460, 0.05, 'bandpass', 3600, 0.5, 0.012, 0.4, 0],
  };
  // per-scene trim so every scene sits at about the same loudness (measured offline: ~-22 dB RMS each)
  const TRIM = { forest: 5.6, ocean: 1.8, rain: 0.85, aurora: 1.7, desert: 3.4, meadow: 5.9 };
  const rnd = (a, b) => a + Math.random() * (b - a);
  const ev = { a: 0, b: 0, c: 0 };                                   // next-due times for each scene's event kinds
  let last = null, lvl = -1, acc = 0, crest = 0;
  const T = (g, v, k = 0.4) => g.setTargetAtTime(v, ctx.currentTime, k);

  // one bird: a short run of falling / rising chirps (each scene picks its own range)
  function bird(t, f0, n = 2 + Math.floor(rnd(0, 4)), gain = 0.03) {
    for (let i = 0; i < n; i++) { const f = f0 * rnd(0.9, 1.15); tone({ t: t + i * rnd(0.08, 0.14), f, f2: f * rnd(1.2, 1.5), gain: gain * rnd(0.6, 1), a: 0.005, d: rnd(0.05, 0.09), to: master }); }
  }
  const events = {
    forest(t) {
      if (t > ev.a) { bird(t, rnd(2400, 3600)); ev.a = t + rnd(1.5, 5); }
      if (t > ev.b) { const f = rnd(700, 900); tone({ t, f, f2: f * 0.8, gain: 0.025, a: 0.02, d: 0.25, to: master, type: 'triangle', lp: 1500 }); tone({ t: t + 0.32, f: f * 0.8, gain: 0.02, a: 0.02, d: 0.3, to: master, type: 'triangle', lp: 1500 }); ev.b = t + rnd(8, 16); }   // a wood pigeon, far off
    },
    ocean(t) {
      if (t > ev.a) { const f = rnd(1200, 1500); for (let i = 0; i < 2; i++) tone({ t: t + i * 0.4, f, f2: f * 0.65, type: 'triangle', gain: 0.018, a: 0.03, d: 0.32, to: master, lp: 2600 }); ev.a = t + rnd(10, 22); }   // gulls
    },
    rain(t) {
      if (t > ev.a) { const f = rnd(1400, 2600); tone({ t, f, f2: f * 0.55, gain: rnd(0.008, 0.02), a: 0.002, d: 0.05, to: master }); ev.a = t + rnd(0.06, 0.35); }    // drips on the near puddles
      if (t > ev.b) { if (ev.b) hiss({ t, f: 260, f2: 60, type: 'lowpass', q: 0.5, gain: 0.28, a: 0.35, d: 3.2, to: master }); ev.b = t + rnd(25, 50); }           // thunder, rarely
    },
    aurora(t) {
      if (t > ev.a) { const P = [523.3, 587.3, 659.3, 784, 880, 1046.5], f = P[Math.floor(rnd(0, P.length))]; tone({ t, f, gain: 0.022, a: 0.01, d: 2.6, to: master }); tone({ t, f: f * 2.01, gain: 0.006, a: 0.01, d: 1.2, to: master }); ev.a = t + rnd(1.8, 4.5); }
    },
    desert(t) {
      if (t > ev.a) { hiss({ t, f: rnd(1800, 2600), f2: rnd(3500, 5000), q: 1.2, gain: 0.025, a: 0.6, d: 1.4, to: master }); ev.a = t + rnd(4, 9); }                  // sand blown over a crest
    },
    meadow(t) {
      if (t > ev.a) { bird(t, rnd(3000, 4200), 3 + Math.floor(rnd(0, 4)), 0.022); ev.a = t + rnd(2, 6); }
      if (t > ev.b) { for (let i = 0; i < 3; i++) tone({ t: t + i * 0.045, f: 4400, gain: 0.006, a: 0.003, d: 0.02, to: master }); ev.b = t + rnd(0.6, 1.4); }    // crickets
    },
  };

  function update(dt, { scene, level }) {
    const t = ctx.currentTime;
    const B = BED[scene], want = B ? level * 2.5 * TRIM[scene] : 0;
    if (Math.abs(want - lvl) > 0.01) { lvl = want; T(master.gain, want, want ? 0.6 : 0.3); }
    if (level < 0.01 || !B) { last = null; return; }
    if (scene !== last) {                                            // new scene: glide the beds over, restart its events soon
      last = scene; ev.a = t + rnd(0.5, 2); ev.b = t + rnd(2, 6); ev.c = 0;
      T(lo.fl.frequency, B[0], 0.5); hi.fl.type = B[2]; T(hi.fl.frequency, B[3], 0.5); T(hi.fl.Q, B[4], 0.5);
      if (scene === 'aurora' && !drone) drone = makeDrone();
      if (drone) T(drone.gain, scene === 'aurora' ? 0.02 : 0, 1.2);
    }
    if ((acc += dt) > 0.1) {                                         // gusts and swells at 10 Hz
      acc = 0;
      const gust = 1 - B[6] * 0.5 * (1 + Math.sin(t * 0.37) * Math.sin(t * 0.13 + 1));
      let sw = 1;
      if (B[7]) {
        const ph = (t % B[7]) / B[7]; sw = 0.35 + 0.9 * Math.sin(Math.PI * Math.min(1, ph * 1.4)) ** 2;
        if (ph > 0.55 && crest < 0.55) hiss({ t, f: 3200, f2: 900, type: 'bandpass', q: 0.4, gain: 0.06, a: 0.08, d: 1.8, to: master });   // the wash
        crest = ph;
      }
      T(lo.g.gain, B[1] * gust * sw, 0.25); T(hi.g.gain, B[5] * (0.5 + 0.5 * gust) * sw, 0.25);
    }
    events[scene]?.(t);
  }
  return { update };
}
