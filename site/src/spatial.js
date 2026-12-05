// Spatial sound for the room and the open world: Infinite's BinauralKernel (Woodworth ITD, head shadow, pinna back-cut,
// elevation lift, air absorption, inverse-distance gain) ported to Web Audio nodes. Each source is mono in; per ear a
// DelayNode (distance + interaural time, so moving sources get a natural Doppler shift), a head-shadow lowpass and a gain,
// then a stereo merger. One shared reverb bus gets a constant send per source (Infinite's SpatialMixerNode room send).
// Modes: 'binaural' (headphones, the full kernel), 'stereo' (speakers: equal-power pan, no ITD or shadow), 'off'
// (centre, distance only). Numbers are the kernel's own (Infinite src/audio/BinauralKernel.h):
//   ITD = (a / c)(theta + sin theta), a = 0.0875 m, c = 343 m/s, theta = lateral angle = asin(sin az cos el)
//   shadow = sin|theta|; far ear gain x (1 - 0.3 shadow), near ear x (1 + 0.2 shadow); far ear cutoff 20 kHz x 0.1^shadow
//   air cutoff = 20 kHz / (1 + 0.12 max(d - 1, 0)); distance gain = ref / max(d, ref)
//   back cut = clamp(-cos az cos el) -> up to -12 dB above 3 kHz; elevation lift = sin el -> +-6 dB above 5 kHz
// Sounds and kernel: Infinite, by Naman Soni (n1m21n), https://infinitedevices.org
const HEAD_A = 0.0875, C = 343, GLIDE = 0.008;

export function makeSpatialMix(ctx, dest, { mode = 'binaural', reverb = 0.18 } = {}) {
  let M = mode;
  const L = { x: 0, y: 1.6, z: 0, fx: 0, fy: 0, fz: -1, ux: 0, uy: 1, uz: 0 };
  // shared room reverb: decaying noise impulse, 2.2 s
  const verb = ctx.createConvolver(), wet = ctx.createGain(); wet.gain.value = reverb;
  {
    const sr = ctx.sampleRate, n = Math.round(sr * 2.2), ir = ctx.createBuffer(2, n, sr);
    for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 3.2; }
    verb.buffer = ir;
  }
  verb.connect(wet).connect(dest);
  const sources = new Set();

  // a mono source. opts: ref (m, full level inside it), send (reverb share), doppler (bool), maxDelay (s)
  function source({ ref = 1, send = 0.15, doppler = false, gain = 1 } = {}) {
    const input = ctx.createGain(); input.gain.value = gain;
    const occ = ctx.createBiquadFilter(); occ.type = 'lowpass'; occ.frequency.value = 20000; occ.Q.value = 0.5;
    const occG = ctx.createGain();
    const air = ctx.createBiquadFilter(); air.type = 'lowpass'; air.frequency.value = 20000; air.Q.value = 0.5;
    const back = ctx.createBiquadFilter(); back.type = 'highshelf'; back.frequency.value = 3000; back.gain.value = 0;
    const elev = ctx.createBiquadFilter(); elev.type = 'highshelf'; elev.frequency.value = 5000; elev.gain.value = 0;
    input.connect(occ).connect(occG).connect(air).connect(back).connect(elev);
    const merger = ctx.createChannelMerger(2), ear = [0, 1].map(ch => {
      const d = ctx.createDelay(1.0), lp = ctx.createBiquadFilter(), g = ctx.createGain();
      lp.type = 'lowpass'; lp.frequency.value = 20000; lp.Q.value = 0.5;
      elev.connect(d).connect(lp).connect(g).connect(merger, 0, ch);
      return { d, lp, g };
    });
    const dry = ctx.createGain(); merger.connect(dry).connect(dest);
    const snd = ctx.createGain(); snd.gain.value = send; occG.connect(snd).connect(verb);
    const s = { input, pos: { x: 0, y: 0, z: 0 }, ref, doppler, occlusion: 0, level: 1, _d: 0, alive: true };
    const set = (p, v, k = GLIDE) => p.setTargetAtTime(v, ctx.currentTime, k);
    s.update = () => {
      const rx = s.pos.x - L.x, ry = s.pos.y - L.y, rz = s.pos.z - L.z;
      // listener basis: forward f, up u, right r = f x u
      const rX = L.fy * L.uz - L.fz * L.uy, rY = L.fz * L.ux - L.fx * L.uz, rZ = L.fx * L.uy - L.fy * L.ux;
      const xr = rx * rX + ry * rY + rz * rZ, yf = rx * L.fx + ry * L.fy + rz * L.fz, zu = rx * L.ux + ry * L.uy + rz * L.uz;
      const d = Math.max(0.05, Math.hypot(rx, ry, rz)), h = Math.hypot(xr, yf);
      const az = Math.atan2(xr, yf), el = Math.atan2(zu, h);
      const dist = s.ref / Math.max(d, s.ref) * s.level;
      const airCut = 20000 / (1 + 0.12 * Math.max(d - 1, 0));
      const base = s.doppler ? Math.min(0.9, d / C) : 0;
      const k = s.doppler ? 0.06 : GLIDE;                       // a moving engine glides its delay: that IS the Doppler shift
      // occlusion: a wall or a door between (0 open .. 1 shut): darker and quieter
      set(occ.frequency, 20000 * Math.pow(0.03, s.occlusion), 0.05); set(occG.gain, 1 - 0.75 * s.occlusion, 0.05);
      set(air.frequency, Math.max(800, airCut));
      if (M === 'binaural') {
        const lat = Math.asin(Math.max(-1, Math.min(1, Math.sin(az) * Math.cos(el))));
        const sh = Math.sin(Math.abs(lat)), itd = (HEAD_A / C) * (Math.abs(lat) + sh);
        const nearR = lat >= 0;                                 // source on the right: right ear is near
        const backCut = Math.max(0, Math.min(1, -Math.cos(az) * Math.cos(el)));
        set(back.gain, -12 * backCut); set(elev.gain, 6 * Math.sin(el));
        for (const ch of [0, 1]) {
          const near = (ch === 1) === nearR;
          set(ear[ch].d.delayTime, base + (near ? 0 : itd), k);
          set(ear[ch].lp.frequency, near ? 20000 : 20000 * Math.pow(0.1, sh));
          set(ear[ch].g.gain, dist * (near ? 1 + 0.2 * sh : 1 - 0.3 * sh));
        }
      } else if (M === 'stereo') {
        const p = Math.sin(az) * Math.cos(el), a = (p + 1) * Math.PI / 4;   // equal-power pan
        set(back.gain, 0); set(elev.gain, 0);
        for (const ch of [0, 1]) { set(ear[ch].d.delayTime, base, k); set(ear[ch].lp.frequency, 20000); set(ear[ch].g.gain, dist * (ch ? Math.sin(a) : Math.cos(a))); }
      } else {
        set(back.gain, 0); set(elev.gain, 0);
        for (const ch of [0, 1]) { set(ear[ch].d.delayTime, 0, k); set(ear[ch].lp.frequency, 20000); set(ear[ch].g.gain, dist * 0.707); }
      }
      s._d = d;
    };
    s.at = (x, y, z) => { s.pos.x = x; s.pos.y = y; s.pos.z = z; return s; };
    s.dispose = () => { s.alive = false; try { input.disconnect(); dry.disconnect(); snd.disconnect(); } catch { /* */ } sources.delete(s); };
    sources.add(s);
    return s;
  }

  return {
    source,
    get mode() { return M; },
    setMode(m) { M = m; },
    setReverb(x) { wet.gain.setTargetAtTime(x, ctx.currentTime, 0.2); },
    // camera position + forward (+ up); call once a frame, then update() moves every source
    listener(p, f, u = { x: 0, y: 1, z: 0 }) {
      L.x = p.x; L.y = p.y; L.z = p.z; const n = Math.hypot(f.x, f.y, f.z) || 1; L.fx = f.x / n; L.fy = f.y / n; L.fz = f.z / n;
      let rx = L.fy * u.z - L.fz * u.y, ry = L.fz * u.x - L.fx * u.z, rz = L.fx * u.y - L.fy * u.x; const rn = Math.hypot(rx, ry, rz) || 1; rx /= rn; ry /= rn; rz /= rn;
      L.ux = ry * L.fz - rz * L.fy; L.uy = rz * L.fx - rx * L.fz; L.uz = rx * L.fy - ry * L.fx;     // up = right x forward (orthonormal even when looking down)
    },
    update() { for (const s of sources) s.update(); },
    get count() { return sources.size; },
  };
}
