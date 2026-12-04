// Open-world sound, all synthesised with Web Audio (plus the room's Kenney CC0 foley takes for steps and doors):
//   city bed (traffic rumble + far horns + chatter hiss), sea (surf swells), jungle (birds, insects, leaves),
//   engines (pitch follows speed; scooter buzz, motorbike thump, car hum), bicycle freewheel ticks + bell, horn,
//   footsteps on the surface he is on, door, jump / land, punches, a little beat while he dances.
// main.js calls tick(state) every frame and fx(name) for one-offs. Starts on the first gesture (browser rule).
const KEY = 'n1m21n-sound';
export function makeAudio() {
  const AC = window.AudioContext || window.webkitAudioContext;
  let ctx = null, out = null, white = null, muted = false, beds = null, eng = null, takes = {};
  try { muted = localStorage.getItem(KEY) === 'off'; } catch { /* private mode */ }

  function init() {
    if (ctx || !AC) return;
    ctx = new AC();
    out = ctx.createGain(); out.gain.value = muted ? 0 : 0.85;
    const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 4;
    out.connect(comp).connect(ctx.destination);
    white = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const w = white.getChannelData(0); for (let i = 0; i < w.length; i++) w[i] = Math.random() * 2 - 1;
    beds = { city: noiseBed('lowpass', 260, 0.7), chatter: noiseBed('bandpass', 1400, 1.4), sea: noiseBed('lowpass', 900, 0.5), leaves: noiseBed('highpass', 3500, 0.6) };
    eng = engine();
    for (const [n, k] of [['step', 6], ['doorOpen', 2], ['doorShut', 4], ['bump', 5], ['cloth', 4]]) for (let i = 0; i < k; i++) load(n, i);
  }
  function load(n, i) {
    fetch(`/media/sfx/${n}_${i}.mp3`).then(r => (r.ok ? r.arrayBuffer() : null)).then(b => b && ctx.decodeAudioData(b)).then(buf => { if (buf) (takes[n] ||= []).push(buf); }).catch(() => {});
  }
  const wake = () => { init(); if (ctx?.state === 'suspended' && !document.hidden) ctx.resume(); };
  for (const ev of ['pointerdown', 'keydown', 'touchend']) addEventListener(ev, wake, { capture: true, passive: true });
  document.addEventListener('visibilitychange', () => { if (ctx) document.hidden ? ctx.suspend() : ctx.resume(); });

  const now = () => ctx.currentTime, rnd = (a, b) => a + Math.random() * (b - a);
  function env(g, t, peak, a, d) { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); }
  function hiss({ t = now(), f = 1000, f2 = f, q = 0.8, type = 'bandpass', gain = 0.1, a = 0.004, d = 0.1 } = {}) {
    const s = ctx.createBufferSource(); s.buffer = white;
    const fl = ctx.createBiquadFilter(); fl.type = type; fl.Q.value = q; fl.frequency.setValueAtTime(f, t); if (f2 !== f) fl.frequency.exponentialRampToValueAtTime(f2, t + a + d);
    const g = ctx.createGain(); env(g, t, gain, a, d); s.connect(fl).connect(g).connect(out); s.start(t, Math.random() * 1.5, a + d + 0.05);
  }
  function tone({ t = now(), f = 440, f2 = f, type = 'sine', gain = 0.1, a = 0.003, d = 0.2 } = {}) {
    const o = ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t); if (f2 !== f) o.frequency.exponentialRampToValueAtTime(f2, t + a + d);
    const g = ctx.createGain(); env(g, t, gain, a, d); o.connect(g).connect(out); o.start(t); o.stop(t + a + d + 0.05);
  }
  function take(n, gain = 0.5, rate = 1) {
    const l = takes[n]; if (!l?.length) return false;
    const s = ctx.createBufferSource(); s.buffer = l[(Math.random() * l.length) | 0]; s.playbackRate.value = rate * rnd(0.93, 1.07);
    const g = ctx.createGain(); g.gain.value = gain; s.connect(g).connect(out); s.start(); return true;
  }
  // a looping filtered-noise bed whose level is set every frame
  function noiseBed(type, f, q) {
    const s = ctx.createBufferSource(); s.buffer = white; s.loop = true;
    const fl = ctx.createBiquadFilter(); fl.type = type; fl.frequency.value = f; fl.Q.value = q;
    const g = ctx.createGain(); g.gain.value = 0; s.connect(fl).connect(g).connect(out); s.start();
    return { g, fl };
  }
  // engine: two detuned saws through a lowpass, plus a pulse LFO for the thump
  function engine() {
    const o1 = ctx.createOscillator(), o2 = ctx.createOscillator(); o1.type = 'sawtooth'; o2.type = 'square';
    const fl = ctx.createBiquadFilter(); fl.type = 'lowpass'; fl.frequency.value = 400; fl.Q.value = 2;
    const g = ctx.createGain(); g.gain.value = 0;
    const am = ctx.createGain(); am.gain.value = 0.6; const lfo = ctx.createOscillator(); lfo.frequency.value = 12; const lg = ctx.createGain(); lg.gain.value = 0.4; lfo.connect(lg).connect(am.gain);
    o1.connect(fl); o2.connect(fl); fl.connect(am).connect(g).connect(out); o1.start(); o2.start(); lfo.start();
    return { o1, o2, fl, g, lfo };
  }
  const set = (p, v, k = 0.08) => p.setTargetAtTime(v, now(), k);

  let stepT = 0, tickT = 0, birdT = 2, hornT = 6, beatT = 0, beatN = 0, swellT = 0;
  return {
    get muted() { return muted; },
    setMuted(m) { muted = m; try { localStorage.setItem(KEY, m ? 'off' : 'on'); } catch { /* */ } if (out) set(out.gain, m ? 0 : 0.85); },
    // s: { dt, zone, near: {city, sea, jungle} 0..1, night, mode: 'walk'|'ride'|'inside', speed, ride, gas, onGround, surface, moving, dancing, inside }
    tick(s) {
      if (!ctx || ctx.state !== 'running') return;
      const dt = s.dt, inside = s.inside ? 0.25 : 1;
      set(beds.city.g.gain, 0.05 * s.near.city * inside * (s.night ? 0.6 : 1));
      set(beds.chatter.g.gain, 0.012 * s.near.city * inside * (s.night ? 0.3 : 1));
      swellT += dt; const swell = 0.5 + 0.5 * Math.sin(swellT * 0.55) ** 2;
      set(beds.sea.g.gain, 0.09 * s.near.sea * swell * inside, 0.3); set(beds.sea.fl.frequency, 500 + swell * 900, 0.3);
      set(beds.leaves.g.gain, 0.012 * s.near.jungle * (0.6 + 0.4 * Math.sin(swellT * 0.3)));
      // birds and insects in the jungle (and a few gulls by the sea, by day)
      if ((birdT -= dt) < 0) {
        birdT = rnd(0.4, 2.2) / Math.max(0.15, s.near.jungle + s.near.sea * 0.3);
        if (!s.night && s.near.jungle > 0.2) { const f = rnd(1800, 3400), n = 2 + (Math.random() * 4 | 0); for (let k = 0; k < n; k++) tone({ t: now() + k * 0.09, f, f2: f * rnd(0.7, 1.4), gain: 0.025 * s.near.jungle, d: 0.07 }); }
        else if (!s.night && s.near.sea > 0.4 && Math.random() < 0.3) tone({ f: rnd(900, 1200), f2: 700, type: 'triangle', gain: 0.02, d: 0.35 });
        else if (s.night && s.near.jungle > 0.2) for (let k = 0; k < 8; k++) tone({ t: now() + k * 0.035, f: 4200, gain: 0.008, d: 0.02 });
      }
      // far horns in the city
      if ((hornT -= dt) < 0) { hornT = rnd(5, 14); if (s.near.city > 0.4 && !s.inside) { const f = rnd(330, 440); tone({ f, type: 'square', gain: 0.012, d: rnd(0.15, 0.4) }); } }
      // engine
      const motor = s.mode === 'ride' && s.ride !== 'bicycle';
      if (motor) {
        const base = s.ride === 'scooter' ? 70 : s.ride === 'motorbike' ? 45 : 38, v = Math.abs(s.speed);
        set(eng.o1.frequency, base + v * (s.ride === 'car' ? 4 : 7) + s.gas * 15); set(eng.o2.frequency, (base + v * 5) * 0.501);
        set(eng.fl.frequency, 300 + v * 40 + s.gas * 600); set(eng.lfo.frequency, base * 0.25 + v * 0.8);
        set(eng.g.gain, (s.ride === 'car' ? 0.05 : 0.07) * (0.5 + s.gas * 0.5));
      } else set(eng.g.gain, 0, 0.15);
      // freewheel ticks on the bicycle
      if (s.mode === 'ride' && s.ride === 'bicycle' && Math.abs(s.speed) > 0.5 && s.gas < 0.1) { tickT -= dt * Math.abs(s.speed) * 3; if (tickT < 0) { tickT = 1; hiss({ f: 5000, q: 6, gain: 0.02, d: 0.015 }); } }
      // footsteps
      if (s.mode === 'walk' && s.moving && s.onGround) {
        stepT -= dt * (1.6 + s.speed * 0.55);
        if (stepT < 0) {
          stepT = 1;
          if (s.surface === 'sand') hiss({ f: 900, f2: 500, gain: 0.05, d: 0.09, q: 0.5 });
          else if (s.surface === 'grass') hiss({ f: 2400, f2: 1200, gain: 0.03, d: 0.07, type: 'highpass' });
          else if (s.surface === 'water') hiss({ f: 700, f2: 300, gain: 0.07, d: 0.2, q: 0.4 });
          else if (!take('step', 0.35)) hiss({ f: 1300, gain: 0.05, d: 0.05 });
        }
      }
      // a little beat while he dances (100 bpm, on the beat: kick, off beat: shaker)
      if (s.dancing) {
        beatT -= dt; if (beatT < 0) {
          beatT += 0.3; beatN++;
          if (beatN % 2) tone({ f: 120, f2: 45, gain: 0.18, d: 0.2 }); else hiss({ f: 7000, type: 'highpass', gain: 0.03, d: 0.05 });
          if (beatN % 8 === 4) hiss({ f: 1800, q: 1, gain: 0.07, d: 0.12 });
        }
      } else beatN = 0;
    },
    fx(n) {
      if (!ctx || ctx.state !== 'running') return;
      if (n === 'bell') { tone({ f: 2100, type: 'triangle', gain: 0.07, d: 0.5 }); tone({ t: now() + 0.12, f: 2100, type: 'triangle', gain: 0.06, d: 0.6 }); }
      if (n === 'horn') { tone({ f: 392, type: 'square', gain: 0.05, d: 0.35 }); tone({ f: 494, type: 'square', gain: 0.04, d: 0.35 }); }
      if (n === 'mount') { take('cloth', 0.4) || hiss({ f: 1500, gain: 0.04, d: 0.1 }); }
      if (n === 'start') { tone({ f: 60, f2: 140, type: 'sawtooth', gain: 0.06, d: 0.4 }); }
      if (n === 'door') { take('doorOpen', 0.5) || hiss({ f: 600, gain: 0.08, d: 0.2 }); setTimeout(() => take('doorShut', 0.35), 500); }
      if (n === 'jump') hiss({ f: 800, f2: 1600, gain: 0.03, d: 0.12 });
      if (n === 'land') { take('step', 0.55, 0.8) || tone({ f: 90, f2: 50, gain: 0.08, d: 0.08 }); }
      if (n === 'punch') { hiss({ f: 500, f2: 2000, gain: 0.06, d: 0.08 }); }
      if (n === 'bump') { take('bump', 0.5) || tone({ f: 70, f2: 40, gain: 0.15, d: 0.15 }); }
      if (n === 'splash') { hiss({ f: 1200, f2: 300, gain: 0.12, d: 0.4, q: 0.4 }); }
      if (n === 'stairs') { for (let k = 0; k < 4; k++) setTimeout(() => take('step', 0.4), k * 170); }
      if (n === 'reward') { tone({ f: 660, type: 'triangle', gain: 0.05, d: 0.15 }); tone({ t: now() + 0.1, f: 990, type: 'triangle', gain: 0.05, d: 0.3 }); }
    },
  };
}
