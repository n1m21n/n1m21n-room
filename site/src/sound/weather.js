// Procedural weather: wind, rain and thunder made from the resampler's own parts, with no loop anywhere.
//   wind     Infinite's Wind (pink noise through a low body, a mid sough and a high whistle) driven by gusts: a slow random
//            walk plus now-and-then big gusts, with a granular layer of leaf and grass rustle that follows the wind speed
//   rain     a granular bed of rain slices whose density and brightness follow the intensity, single drops (slice + pitch + pan)
//            at a rate that follows it too, and on a tin roof a ping of Metallic modes at each hit
//   thunder  Poisson in the storm level: a crack slice, a rumble slice scanned slowly and pitched down, a reversed pre-roll,
//            echo taps, darker the further it is
// set({wind 0..1, rain 0..1, storm 0..1, roof}) any time; tick(t) schedules ahead. Sounds: Infinite, by Naman Soni (n1m21n), https://infinitedevices.org
import { between, wander, semis, chooser } from './rng.js';
import { wind as windNode, metallic, MODES, noiseSource, biquad } from './dsp.js';
import { playSlice } from './play.js';
import { makeBed } from './beds.js';

const CTL = 0.25;

export function makeWeather(ctx, dest, banks, { r, voices = null, hour = 12, seed = 1, send = null } = {}) {
  const bus = ctx.createGain(); bus.gain.value = 1; bus.connect(dest);
  const P = { wind: 0, rain: 0, storm: 0, roof: 0 };
  const w = windNode(ctx, bus, 0), gustW = wander(r, 3.5), gustS = wander(r, 9);
  let big = { t: 0, len: 1, a: 0 }, nextBig = 10 + r() * 20, nextCtl = 0, nextDrop = 0, nextPing = 0, nextThunder = 30 + r() * 60;
  const pick = chooser(r, 2);
  const lanes = [-0.8, 0, 0.8].map(p => { const g = ctx.createGain(); const pn = ctx.createStereoPanner(); pn.pan.value = p; g.connect(pn).connect(bus); return g; });
  const mkBed = spec => banks.weather || banks.nature ? null : null;
  let leaves = null, rain = null, heavy = null, claps = 0, drops = 0;
  const bankBed = (name, layers, lv) => (banks[name] ? makeBed(ctx, bus, banks, { layers }, { r, hour, level: lv, seed: seed + layers.length }) : null);
  const ensure = () => {
    if (!leaves && banks.weather) leaves = makeBed(ctx, bus, banks, { layers: [{ kind: 'grain', bank: 'weather', char: ['grain', 'long'], mat: ['wind'], rate: 7, size: [0.25, 0.6], pitch: [-3, 3], rev: 0.3, g: 0.12, lp: 6000, hp: 300, pan: 0.8, wob: 0.3 }] }, { r, hour, level: 0, seed: seed + 11 });
    if (!rain && banks.weather) rain = makeBed(ctx, bus, banks, { layers: [
      { kind: 'grain', bank: 'weather', char: ['grain', 'long'], mat: ['rain'], rate: 8, size: [0.25, 0.55], pitch: [-2, 2], rev: 0.15, g: 0.5, hp: 250, lp: 12000, fw: 0.3, pan: 0.9, wob: 0.25 },
      { kind: 'noise', colour: 'white', nbp: true, f: 5200, q: 0.5, g: 0.012, wob: 0.3, hp: 2500 }] }, { r, hour, level: 0, seed: seed + 22 });
  };
  const rainBank = () => banks.weather;
  function drop(t, a) {
    const b = rainBank(); if (!b) return;
    const cs = b.find('transient', null, s => s.mat === 'rain' || s.mat === 'water') || [];
    const pool = cs.length ? cs : b.find('transient', null);
    if (!pool.length) return;
    drops++; const s = pick(pool); playSlice(ctx, lanes[(r() * 3) | 0], b, s, t, { gain: 0.22 * a * between(r, 0.5, 1), rate: semis(between(r, -4, 7)), len: 0.18, fin: 0.001 });
  }
  function ping(t, a) {
    const f = between(r, 900, 3200);
    metallic(ctx, bus, t, { f, ratios: MODES.plate.slice(0, 3), decay: between(r, 0.05, 0.14), gain: 0.05 * a });
  }
  function thunder(t, far) {
    const b = banks.weather; if (!b) return; claps++;
    const crack = b.find('transient', 'thunder'), roll = b.find('long', 'thunder').concat(b.find('grain', 'thunder'));
    const v = voices ? voices.begin({ t, dur: 9, prio: 3, level: 0.5, tag: 'thunder', to: bus }) : { out: bus };
    if (!v) return; const out = v.out; if (out !== bus) out.connect(bus);
    const lp = 6500 * Math.pow(1 - far, 1.6) + 260, dur = 5.5 + far * 3.5;
    if (crack.length && far < 0.7) playSlice(ctx, out, b, pick(crack), t, { gain: 0.5 * (1 - far), rate: semis(between(r, -5, 0)), lp, fin: 0.001, fout: 0.2 });
    if (roll.length) {
      const s = pick(roll), n = 3;
      for (let k = 0; k < n; k++) playSlice(ctx, out, b, s, t + 0.15 + k * dur * 0.22, { gain: (0.55 - 0.1 * k) * (0.6 + 0.4 * (1 - far)), rate: semis(between(r, -9, -3)), offset: Math.min(s.dur * 0.5, k * s.dur * 0.15), len: Math.min(s.dur, dur * 0.4), lp: lp * (0.9 - 0.4 * far), fin: 0.35, fout: 0.8, pan: between(r, -0.6, 0.6), taps: far > 0.4 ? [{ dt: 0.4, g: 0.3, lp: 600 }] : null });
      // a reversed swell ahead of the crack of a near one
      if (far < 0.4) playSlice(ctx, out, b, s, t - 0.25, { gain: 0.25, rate: semis(-6), reverse: true, len: 0.35, lp: 1800, fin: 0.25, fout: 0.02 });
    }
    // a sub rumble from brown noise
    const src = noiseSource(ctx, 'brown', t, r() * 3, 8, 99), g = ctx.createGain(), f = biquad(ctx, 'lowpass', 120 + 60 * (1 - far), 0.7); src.connect(f).connect(g).connect(out);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.45 * (1 - far * 0.6), t + 0.5 + far); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); src.stop(t + dur + 0.1);
    if (v.end) v.end(t + dur + 0.1);
  }
  return {
    set(o) { Object.assign(P, o); },
    thunder,                                                    // thunder(t, far 0..1): one clap now, for tests and scripted storms
    get params() { return P; },
    setHour(h) { for (const b of [leaves, rain]) b && b.setHour(h); },
    tick(t) {
      ensure();
      if (t >= nextBig) { big = { t: nextBig, len: between(r, 2, 5), a: between(r, 0.3, 0.8) }; nextBig += between(r, 18, 60) / Math.max(0.2, P.wind + 0.2); }
      if (t >= nextCtl) {
        nextCtl = t + CTL;
        const bk = big.a * Math.max(0, Math.sin(Math.PI * Math.min(1, Math.max(0, (t - big.t) / big.len)))) ** 2;
        const gust = Math.min(1, Math.max(0, 0.42 + 0.5 * gustW(t) + 0.2 * gustS(t) + bk));
        w.set(gust, P.wind, t);
        if (leaves) { leaves.setLevel(P.wind > 0.05 ? 0.2 + 1.8 * Math.pow(P.wind, 1.4) * (0.5 + gust) : 0); leaves.setDensity(0.4 + 1.6 * P.wind * gust); leaves.tick(t); }
        if (rain) { const a = P.rain; rain.setLevel(a > 0.02 ? 0.06 + 0.7 * Math.pow(a, 0.8) : 0); rain.setDensity(0.6 + 0.8 * a); rain.tick(t); }
      } else { if (leaves) leaves.tick(t); if (rain) rain.tick(t); }
      // drops: up to 19 a second
      if (P.rain > 0.02) {
        const rate = 3 + 16 * P.rain; if (nextDrop < t) nextDrop = t;
        while (nextDrop < t + 0.35) { drop(nextDrop, 0.3 + P.rain); nextDrop += between(r, 0.4, 1.6) / rate; }
        if (P.roof > 0.05) { if (nextPing < t) nextPing = t; while (nextPing < t + 0.35) { ping(nextPing, P.roof * (0.4 + P.rain)); nextPing += between(r, 0.5, 1.5) / (3 + 9 * P.rain); } }
      }
      if (P.storm > 0.05) { while (nextThunder < t + 0.35) { if (nextThunder >= t - 0.1) thunder(nextThunder, between(r, 0.1, 1)); nextThunder += between(r, 25, 90) / (0.2 + P.storm * 2); } }
      else if (nextThunder < t) nextThunder = t + between(r, 20, 60);
    },
    stats() { return { rain: rain?.stats(), leaves: leaves?.stats(), claps, drops }; },
  };
}
