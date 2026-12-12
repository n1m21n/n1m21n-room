// Granular beds: a room's or a street's texture built from slices that never loops. A recipe is a list of layers; each layer is
//   grain  overlapping grains cut from slices (random offset or a slow scan through a long slice), pitch-spread, sometimes
//          reversed, panned, drawn from a shuffle deck so no slice comes round twice running
//   noise  two unsynchronised noise loops through a moving band-pass (an "air" floor that cannot be heard to repeat)
//   hum    Infinite Field Synth style mains hum or blade beat, drifting and wobbling
//   event  one-shots on a random clock (a cough, a drip, a door in the distance), in bursts, with optional echo taps
// Every level, density and filter wanders on its own slow random walk (rng.wander), and every layer follows the hour (tod.js).
// Beds are data: see recipes.js. Sounds: Infinite, by Naman Soni (n1m21n), https://infinitedevices.org
import { between, deck, semis, wander, chooser } from './rng.js';
import { playSlice, norm } from './play.js';
import { noiseSource, biquad, hum } from './dsp.js';
import { mix as todMix } from './tod.js';

const LOOK = 0.4, CTRL = 0.25;

export function makeBed(ctx, dest, banks, recipe, { r, voices = null, hour = 12, t0 = 0, level = 1, seed = 1 } = {}) {
  const bus = ctx.createGain(); bus.gain.value = 0;
  // recipe.eq: [[Hz, dB, Q]] tone shaping of the whole bed (a shelf under 150 Hz or over 6 kHz, else a bell), set from the real recording of a similar place
  let tail = bus; for (const [f, g, q] of recipe.eq || []) { const b = ctx.createBiquadFilter(); b.type = f <= 150 ? 'lowshelf' : f >= 6000 ? 'highshelf' : 'peaking'; b.frequency.value = f; b.gain.value = g; b.Q.value = q || 0.8; tail.connect(b); tail = b; }
  tail.connect(dest);
  let H = hour, L = level, D = 1, stopped = false, grains = 0, shots = 0, nextCtl = t0;
  const layers = [];
  const closeGrains = [];            // end times of live grains, for the concurrent count
  recipe.layers.forEach((spec, idx) => {
    const lr = (() => { let s = (seed * 7919 + idx * 104729) >>> 0; return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; })();
    const L0 = { spec, r: lr, idx, next: t0 + lr() * 0.5, cursor: 0, wg: wander(lr, spec.wtau || 11), wf: wander(lr, 17), wr: wander(lr, 13), pick: null, cands: null, ready: false };
    const out = ctx.createGain(); out.gain.value = 0; let node = out;
    if (spec.hp) { const f = biquad(ctx, 'highpass', spec.hp, 0.7); node.connect(f); node = f; }
    if (spec.lp) { const f = biquad(ctx, 'lowpass', spec.lp, 0.7); node.connect(f); node = f; L0.lpN = f; }
    if (spec.bp) { const f = biquad(ctx, 'bandpass', spec.bp[0], spec.bp[1] || 1); node.connect(f); node = f; L0.bpN = f; }
    node.connect(bus); L0.out = out;
    // three pan lanes per layer (left, centre, right): a grain picks one, so no grain needs a panner of its own
    if (spec.kind === 'grain') { const w = Math.min(1, spec.pan ?? 0.5) * 0.85; L0.lanes = [-w, 0, w].map(p => { const g = ctx.createGain(); if (p === 0 || w === 0) g.connect(out); else { const pn = ctx.createStereoPanner(); pn.pan.value = p; g.connect(pn).connect(out); } return g; }); }
    if (spec.kind === 'noise') {
      const a = noiseSource(ctx, spec.colour || 'pink', t0, lr() * 3, 9, 777), b = noiseSource(ctx, spec.colour || 'pink', t0, 1 + lr() * 2, 7, 4242); b.playbackRate.value = 0.937;
      const f = biquad(ctx, spec.nbp ? 'bandpass' : 'lowpass', spec.f || 1200, spec.q || 0.6); a.connect(f); b.connect(f); f.connect(out); L0.nf = f; L0.src = [a, b];
    }
    if (spec.kind === 'hum') L0.hum = hum(ctx, out, t0, { f: spec.f || 50, harm: spec.harm, gain: 1, wobble: spec.wobble ?? 0.12, wobbleHz: spec.wobbleHz ?? 0.3 });
    layers.push(L0);
  });

  function prepare(L0) {
    const s = L0.spec; if (L0.ready) return L0.cands && L0.cands.length;
    const bank = banks[s.bank]; if (!bank && s.kind !== 'noise' && s.kind !== 'hum') return false;
    if (bank) {
      const chars = s.char || ['grain'];
      let c = []; for (const ch of chars) c = c.concat(bank.find(ch, s.mat || null, s.where || null));
      L0.cands = c; L0.pick = c.length ? deck(L0.r, c.length, Math.min(4, c.length - 1)) : null; L0.bank = bank;
    }
    L0.ready = true; return true;
  }
  const lvl = (L0, t) => {
    const s = L0.spec; const w = L0.wg(t);
    return (s.g ?? 0.3) * todMix(H, s.tod) * (1 + (s.wob ?? 0.35) * w) * L;
  };

  function grain(L0, t) {
    const s = L0.spec, c = L0.cands[L0.pick.next()], r = L0.r;
    const size = Math.min(c.dur, between(r, s.size?.[0] ?? 0.2, s.size?.[1] ?? 0.5));
    let off;
    if (s.scan && c.dur > size) { L0.cursor = (L0.cursor + (s.hop ?? size * 0.4) * s.scan * between(r, 0.4, 1.8) + between(r, 0, size)) % (c.dur - size); off = L0.cursor + between(r, 0, size * 0.2); off = Math.min(off, c.dur - size); }
    else off = between(r, 0, Math.max(0, c.dur - size));
    const pit = between(r, s.pitch?.[0] ?? 0, s.pitch?.[1] ?? 0) + L0.wr(t) * (s.pwob ?? 0);
    const rev = r() < (s.rev ?? 0);
    const dens = (s.rate ?? 8) * todMix(H, s.todRate) * D, over = Math.max(1, dens * size);
    const gain = norm(c) / Math.sqrt(over) * (s.gs ?? 1);
    const o = { gain, rate: semis(pit), reverse: rev, offset: rev ? Math.max(0, c.dur - off - size) : off, len: size, fin: size * 0.45, fout: size * 0.45 };
    playSlice(ctx, L0.lanes[(r() * 3) | 0], L0.bank, c, t, o);
    grains++; closeGrains.push(t + size / o.rate);
  }
  function event(L0, t) {
    const s = L0.spec, r = L0.r;
    const c = L0.cands[L0.pick.next()], n = s.burst ? Math.round(between(r, s.burst[0], s.burst[1])) : 1;
    let tt = t;
    for (let k = 0; k < n; k++) {
      const v = voices ? voices.begin({ t: tt, dur: Math.min(3, c.dur / 0.8 + 0.5), prio: s.prio ?? 0, level: s.g ?? 0.3, tag: 'bed-event', to: L0.out }) : { out: L0.out };
      if (v) {
        const taps = s.echo && r() < s.echo ? [{ dt: between(r, 0.12, 0.3), g: 0.4, lp: 2400 }, { dt: between(r, 0.35, 0.6), g: 0.18, lp: 1500 }] : null;
        const cc = k ? L0.cands[L0.pick.next()] : c;
        const pit = between(r, s.pitch?.[0] ?? -1, s.pitch?.[1] ?? 1);
        playSlice(ctx, v.out, L0.bank, cc, tt, { gain: norm(cc) * between(r, 0.7, 1.15), rate: semis(pit), reverse: r() < (s.rev ?? 0), len: Math.min(cc.dur, s.maxLen ?? 1.6), pan: (s.pan ?? 0.8) * (r() * 2 - 1), lp: s.elp, taps, fout: 0.08 });
        shots++;
      }
      tt += between(r, s.gap?.[0] ?? 0.12, s.gap?.[1] ?? 0.5);
    }
  }

  return {
    recipe, bus,
    setHour(h) { H = h; }, setLevel(x) { L = x; }, setDensity(x) { D = Math.max(0.05, x); },
    // call as often as you like with the context time: schedules everything due up to t + LOOK
    tick(t) {
      if (stopped) return;
      bus.gain.setTargetAtTime(1, t, 0.8);
      for (const L0 of layers) {
        const s = L0.spec;
        if (s.kind === 'noise' || s.kind === 'hum') {
          if (t >= nextCtl) {
            const g = lvl(L0, t); L0.out.gain.setTargetAtTime(g, t, 0.4);
            if (L0.nf && s.fw) L0.nf.frequency.setTargetAtTime(Math.max(40, (s.f || 1000) * Math.pow(2, s.fw * L0.wf(t))), t, 0.5);
          }
          continue;
        }
        if (!prepare(L0) || !L0.cands || !L0.cands.length) continue;
        if (t >= nextCtl) { L0.out.gain.setTargetAtTime(lvl(L0, t), t, 0.3); if (L0.lpN && s.fw) L0.lpN.frequency.setTargetAtTime(Math.max(200, s.lp * Math.pow(2, s.fw * L0.wf(t))), t, 0.5); }
        let guard = 0;
        if (s.kind === 'grain') {
          while (L0.next < t + LOOK && guard++ < 64) {
            const dens = Math.min(6 / (((s.size?.[0] ?? 0.2) + (s.size?.[1] ?? 0.5)) / 2), Math.max(0.3, (s.rate ?? 8) * todMix(H, s.todRate) * D * (1 + 0.25 * L0.wr(L0.next))));
            if (L0.next >= t - 0.1) grain(L0, L0.next);
            L0.next += (1 / dens) * between(L0.r, 0.6, 1.4);
          }
        } else if (s.kind === 'event') {
          while (L0.next < t + LOOK && guard++ < 16) {
            const m = todMix(H, s.todRate); if (m > 0.02 && L0.next >= t - 0.1) event(L0, L0.next);
            L0.next += between(L0.r, s.every?.[0] ?? 4, s.every?.[1] ?? 12) / Math.max(0.05, m);
          }
        }
      }
      if (t >= nextCtl) nextCtl = t + CTRL;
      for (let i = closeGrains.length - 1; i >= 0; i--) if (closeGrains[i] < t) closeGrains.splice(i, 1);
    },
    get live() { return closeGrains.length; },
    stats() { return { grains, shots, live: closeGrains.length }; },
    stop(t) { stopped = true; bus.gain.setTargetAtTime(0, t, 0.5); for (const L0 of layers) { if (L0.src) for (const s of L0.src) try { s.stop(t + 3); } catch { /* */ } if (L0.hum) L0.hum.stop(t + 3); } },
    layers,
  };
}
