// Playing one slice, with everything the resampler does to it: pitch (rate), reverse, filter, pan, an envelope, and echo taps
// (a delay made of discrete repeats, each darker than the last). Used by beds, events, contact sounds and weather.
export function playSlice(ctx, dest, bank, s, t, o = {}) {
  const { gain = 1, rate = 1, reverse = false, offset = 0, len = 0, lp = 0, hp = 0, pan = 0, fin = 0.002, fout = 0, taps = null, q = 0.7 } = o;
  const src = ctx.createBufferSource(); const g = ctx.createGain();
  const rev = reverse ? bank.reversed(ctx, s) : null;
  src.buffer = rev || bank.buf; src.playbackRate.value = rate;
  const avail = Math.max(0.01, s.dur - offset), run = Math.min(len || avail, avail);             // seconds of the slice read
  const play = run / rate;                                                                        // seconds it sounds
  let node = g;
  src.connect(g);
  if (lp && lp < ctx.sampleRate * 0.42) { const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = Math.min(lp, ctx.sampleRate * 0.45); f.Q.value = q; node.connect(f); node = f; }
  if (hp > 40) { const f = ctx.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = hp; f.Q.value = 0.6; node.connect(f); node = f; }
  let outNode = node;
  if (pan) { const p = ctx.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, pan)); node.connect(p); outNode = p; }
  outNode.connect(dest);
  const fo = Math.min(play * 0.9, fout || Math.min(0.05, play * 0.3)), fi = Math.min(fin, play * 0.5);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + fi);
  g.gain.setValueAtTime(gain, Math.max(t + fi, t + play - fo)); g.gain.linearRampToValueAtTime(0, t + play);
  if (rev) src.start(t, offset, run); else src.start(t, s.t0 + offset, run);
  src.stop(t + play + 0.02);
  let end = t + play;
  if (taps) for (const k of taps) {     // echo repeats: {dt, g, lp}
    const e = ctx.createBufferSource(), eg = ctx.createGain(), ef = ctx.createBiquadFilter(); e.buffer = src.buffer; e.playbackRate.value = rate; ef.type = 'lowpass'; ef.frequency.value = k.lp || 3000;
    e.connect(eg).connect(ef).connect(dest); const tt = t + k.dt; eg.gain.setValueAtTime(0, tt); eg.gain.linearRampToValueAtTime(gain * k.g, tt + fi); eg.gain.setValueAtTime(gain * k.g, Math.max(tt + fi, tt + play - fo)); eg.gain.linearRampToValueAtTime(0, tt + play);
    if (rev) e.start(tt, offset, run); else e.start(tt, s.t0 + offset, run); e.stop(tt + play + 0.02); end = Math.max(end, tt + play);
  }
  return { end, play, node: g };
}
// a slice's own loudness normalised to a common reference (dB RMS), so beds mix by their own gain numbers
export const norm = (s, target = -24) => Math.min(4, Math.pow(10, (target - s.rms) / 20));
