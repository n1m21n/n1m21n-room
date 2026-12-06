// Spatial sound for the room and the open world: Infinite's BinauralKernel (Woodworth ITD, head shadow, pinna back-cut,
// elevation lift, air absorption, inverse-distance gain) ported to Web Audio nodes. Each source is mono in; per ear a
// DelayNode (distance + interaural time, so moving sources get a natural Doppler shift), a head-shadow lowpass and a gain,
// then a stereo merger. One shared reverb bus gets a constant send per source (Infinite's SpatialMixerNode room send).
// The room bus (research/open-world/18-room-acoustics.md): setRoom() loads the listener's room, designed from its real
// size and materials by Infinite's convolution kernel (src/world/acoustics.js, in a worker), into the idle one of two
// convolvers and crossfades to it; until the first room arrives the old noise tail plays. roomIn takes sends from
// sounds that are not spatial sources (footsteps, doors).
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
  // two room convolvers crossfaded behind the same send: the bus input feeds all three, one sounds at a time
  const bus = ctx.createGain(), roomOut = ctx.createGain(); roomOut.gain.value = 1;
  const rooms = [0, 1].map(() => { const c = ctx.createConvolver(), g = ctx.createGain(); c.normalize = false; g.gain.value = 0; c.connect(g).connect(roomOut); return { c, g, key: null, on: false, off: 0 }; });
  // a slot only takes the bus while it sounds: an idle convolver unplugged costs nothing (pillar 12)
  const link = (q, on) => { clearTimeout(q.off); if (on) { if (!q.on) { bus.connect(q.c); q.on = true; } return; }
    q.off = setTimeout(() => { if (q.on) { try { bus.disconnect(q.c); } catch { /* */ } q.on = false; } }, FADE * 2000); };
  const legacy = ctx.createGain(); legacy.gain.value = 1;
  bus.connect(verb); verb.connect(legacy).connect(wet); roomOut.connect(wet); wet.connect(dest);
  const FADE = 0.4;
  let lvl = 1, nearKey = null;
  // a fresh convolver each load (Safari will not take a second buffer)
  const load = (q, key, v) => { if (q.key === key) return; const c = ctx.createConvolver(); c.normalize = false; c.buffer = v.buffer; c.connect(q.g);
    if (q.on) try { bus.disconnect(q.c); } catch { /* */ } try { q.c.disconnect(); } catch { /* */ } q.on = false; q.c = c; q.key = key; q.wet = v.wet; };
  // a portal (research/open-world/18-room-acoustics.md): near a doorway the room through it sounds in the other
  // convolver, equal power, k from 0 (away) to 0.5 (in the doorway: both rooms alike). near = { space | key, room, k }
  function blend(near) {
    if (live < 0) return;
    const other = rooms[1 - live], here = rooms[live], now = ctx.currentTime, k = near ? Math.min(0.5, Math.max(0, near.k)) : 0;
    const key = k > 0.01 ? (near.key || near.space) : null;
    const apply = () => { const a = Math.cos(k * Math.PI / 2), b = Math.sin(k * Math.PI / 2);
      here.g.gain.setTargetAtTime(a, now, 0.08); other.g.gain.setTargetAtTime(key ? b : 0, now, 0.08); link(here, true); link(other, !!key);
      wet.gain.setTargetAtTime(((here.wet ?? 0.3) * (1 - k) + (key ? (other.wet ?? 0.3) * k : (here.wet ?? 0.3) * k)) * lvl, now, 0.08); };
    if (!key) { if (nearKey) { nearKey = null; apply(); } return; }
    if (key === roomKey) return;
    nearKey = key;
    if (other.key === key) return apply();
    design(key, near.room ? { room: near.room } : { space: near.space }).then(v => { if (nearKey !== key || live < 0 || rooms[1 - live] !== other) return; load(other, key, v); other.g.gain.setValueAtTime(0, ctx.currentTime); blend(near); }).catch(() => {});
  }
  let live = -1, roomKey = null, roomLevel = reverb, legacyOn = true;
  const legacyLink = on => { if (on === legacyOn) return; legacyOn = on; if (on) bus.connect(verb); else setTimeout(() => { if (!legacyOn) try { bus.disconnect(verb); } catch { /* */ } }, FADE * 2000); };   // a room live: the old tail stops costing
  const cache = new Map(), pending = new Map(); let worker = null, seq = 0;
  function design(key, msg) {
    if (cache.has(key)) return Promise.resolve(cache.get(key));
    if (pending.has(key)) return pending.get(key);
    worker = worker || new Worker(new URL('./world/roomworker.js', import.meta.url), { type: 'module' });
    const id = ++seq, p = new Promise((res, rej) => {
      const on = e => { if (e.data.id !== id) return; worker.removeEventListener('message', on); pending.delete(key);
        if (e.data.error) return rej(new Error(e.data.error));
        const { left, right, rt, wet: w } = e.data, b = ctx.createBuffer(2, left.length, ctx.sampleRate);
        b.copyToChannel(left, 0); b.copyToChannel(right, 1);
        const v = { buffer: b, rt, wet: w }; cache.set(key, v);
        if (cache.size > 8) for (const k of cache.keys()) { if (k !== roomKey && k !== key) { cache.delete(k); break; } }
        res(v); };
      worker.addEventListener('message', on);
      worker.postMessage({ id, sr: ctx.sampleRate, ...msg });
    });
    pending.set(key, p); return p;
  }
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
    const snd = ctx.createGain(); snd.gain.value = send; occG.connect(snd).connect(bus);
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
    s.setSend = v => snd.gain.setTargetAtTime(v, ctx.currentTime, 0.2);
    s.dispose = () => { s.alive = false; try { input.disconnect(); dry.disconnect(); snd.disconnect(); } catch { /* */ } sources.delete(s); };
    sources.add(s);
    return s;
  }

  return {
    source,
    get mode() { return M; },
    setMode(m) { M = m; },
    setReverb(x) { roomLevel = x; if (live < 0) wet.gain.setTargetAtTime(x, ctx.currentTime, 0.2); },
    // the listener's room: { space: 'hall_house' } or { key, room } (a lot interior from roomFor). Designs it once
    // (cached, 8 kept), then crossfades the bus to it over 0.4 s; the room's own wet level replaces setReverb's.
    // null goes back to the old noise tail (the off half of the off/on)
    setRoom(r, { level = 1, near = null } = {}) {
      const key = r ? (r.key || r.space) : null; lvl = level;
      if (key === roomKey) { blend(near); return Promise.resolve(); }
      roomKey = key; const t = ctx.currentTime;
      if (!key) { nearKey = null; legacyLink(true); for (const q of rooms) { q.g.gain.setTargetAtTime(0, t, FADE / 3); link(q, false); } legacy.gain.setTargetAtTime(1, t, FADE / 3); wet.gain.setTargetAtTime(roomLevel, t, FADE / 3); live = -1; return Promise.resolve(); }
      return design(key, r.room ? { room: r.room } : { space: r.space }).then(v => {
        if (roomKey !== key) return;                              // he walked on before it was ready
        const nx = live < 0 ? 0 : rooms[1 - live].key === key ? 1 - live : rooms[live].key === key ? live : 1 - live, q = rooms[nx], now = ctx.currentTime;
        load(q, key, v);
        q.g.gain.cancelScheduledValues(now); q.g.gain.setTargetAtTime(1, now, FADE / 3); link(q, true);
        if (live >= 0 && live !== nx) { rooms[live].g.gain.setTargetAtTime(0, now, FADE / 3); link(rooms[live], false); }
        legacy.gain.setTargetAtTime(0, now, FADE / 3); legacyLink(false); wet.gain.setTargetAtTime(v.wet * lvl, now, FADE / 3);
        live = nx; nearKey = null; blend(near);
      }).catch(err => console.warn('room', key, err));
    },
    prewarm(r) { const key = r.key || r.space; return design(key, r.room ? { room: r.room } : { space: r.space }).catch(() => {}); },
    get room() { return roomKey; },
    get portal() { return nearKey && live >= 0 ? { space: nearKey, gain: +rooms[1 - live].g.gain.value.toFixed(2) } : null; },
    roomIn: bus,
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
