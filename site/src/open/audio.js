// Open-world sound, all synthesised with Web Audio (plus the room's Kenney CC0 foley takes for steps and doors):
//   city bed (traffic rumble + far horns + chatter hiss), sea (surf swells), jungle (birds, insects, leaves),
//   engines (pitch follows speed; scooter buzz, motorbike thump, car hum), bicycle freewheel ticks + bell, horn,
//   footsteps on the surface he is on, door, jump / land, punches, a little beat while he dances.
// Over that, recorded CC0 places (Freesound, tools/ambience.py -> /media/amb): each place (street kind, shop, home,
// beach, jungle, fields, rain) has looping bed layers, a micro texture (brown noise, vinyl crackle, dust, wind gusts,
// a rare scratch; levels in places.json texture) for warmth, and timed one-shots listed in /media/amb/places.json. Outside
// beds run on one bus, inside beds on another; indoors the street drops and dulls through the wall. Buffers load when a
// place first needs them and the least recently used ones are let go. The synth beds stay as a quiet floor under them.
// main.js calls tick(state) every frame and fx(name) for one-offs. Starts on the first gesture (browser rule).
// Spatial (src/spatial.js, Infinite's binaural kernel): the sea sits at the nearest shore, the jungle at its edge, the
// four nearest traffic engines are positioned voices with Doppler, and cafe / records / clothes shops have speakers
// (back corners, 2.6 m up) playing the town's synced cafe program (src/cafe-music.js), muffled through the door outside.
// Room sound (research/open-world/18-room-acoustics.md): main.js names the space he is in (src/open/rooms.js) and the
// room bus loads it; the hero's own sounds (steps, doors, one-shots) go dry and into the room. Recorded beds carry
// their own room and stay dry. ?rooms=0 is the old single reverb, for the off/on.
import { loudest, tableGain, trimOf, gainOf } from './level.js';
import { makeSpatialMix } from '../spatial.js';
import { attachResample } from './audio-resample.js';   // the resampled sound language (src/sound/): ?snd=0 turns it off
import { makeCafeProgram } from '../cafe-music.js';
import { loadList, makeShopMusic } from '../sound/genmusic.js';   // original music of the radio and the shops (?genmusic=0 off)
import { parseFlags } from '../sound/flags.js';
import { settings } from '../settings.js';
const KEY = 'n1m21n-sound';
// 35 physics Sound: each band's [gain, playback rate] (a crash is loudest and lowest), and the glass's shards
// how much of the street a room's walls keep out (places.json walls); a streamed building's rooms are named 'site/room', so the site prefix is dropped (the town hall's foyer was heard in full rain)
const wallShare = (pl, ac) => { const w = pl?.walls; if (!w || !ac) return 0; const sp = ac.space, base = typeof sp === 'string' ? sp.slice(sp.lastIndexOf('/') + 1) : sp; return w[sp] ?? w[base] ?? w[ac.kind] ?? (typeof ac.key === 'string' && ac.key.startsWith('room:') ? 0.85 : 0); };   // a solved kit room with no row of its own is still a roofed room with walls (the playtest heard rain at full in the town hall)
export const IMPACT = { band: { brush: [0.35, 1.2], bump: [0.6, 1], hit: [0.85, 0.85], fall: [0.75, 0.85], crash: [1, 0.7] }, shards: 6 };

export function makeAudio() {
  const AC = window.AudioContext || window.webkitAudioContext;
  let progList = null;
  let shelterNow = 0, rsm = null, meter = null, ctx = null, out = null, fxOut = null, roomOn = null, white = null, tex = null, muted = false, beds = null, eng = null, takes = {}, sp = null, cafe = null, seaSrc = null, jungleSrc = null, cars = [], spk = [], gmShop = null;
  try { muted = localStorage.getItem(KEY) === 'off'; } catch { /* private mode */ }

  function init() {
    if (ctx || !AC) return;
    ctx = new AC();
    out = ctx.createGain(); out.gain.value = muted ? 0 : 0.85;
    const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 4;
    const lim = ctx.createDynamicsCompressor(); lim.threshold.value = -3; lim.knee.value = 0; lim.ratio.value = 20; lim.attack.value = 0.002; lim.release.value = 0.1;   // C2: nothing leaves the world's output over -3 dBFS
    out.connect(comp).connect(lim).connect(ctx.destination);
    meter = ctx.createAnalyser(); meter.fftSize = 2048; meter.smoothingTimeConstant = 0; lim.connect(meter);   // what the player hears: read by level()
    white = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const w = white.getChannelData(0); for (let i = 0; i < w.length; i++) w[i] = Math.random() * 2 - 1;
    sp = makeSpatialMix(ctx, out, { mode: settings.get('sound.spatial'), reverb: 0.14 });
    fxOut = ctx.createGain(); fxOut.gain.value = settings.get('sound.sfx') ?? 1; fxOut.connect(out); fxOut.connect(sp.roomIn);   // his own sounds: dry, and into the room
    seaSrc = sp.source({ ref: 30, send: 0.08 }); jungleSrc = sp.source({ ref: 24, send: 0.1 });
    beds = { city: noiseBed('lowpass', 260, 0.7), chatter: noiseBed('bandpass', 1400, 1.4), sea: noiseBed('lowpass', 900, 0.5, seaSrc.input), leaves: noiseBed('highpass', 3500, 0.6, jungleSrc.input) };
    cars = Array.from({ length: 4 }, () => carVoice());
    const gf = parseFlags(location.search);
    cafe = makeCafeProgram(ctx, { gen: gf.genmusic }); if (progList) cafe.setPlaylist(progList);
    if (gf.genmusic) loadList().then(l => { if (l.length) gmShop = makeShopMusic(ctx, out, l); });
    spk = Array.from({ length: 6 }, () => { const s = sp.source({ ref: 1.6, send: 0.3 }); cafe.bus.connect(s.input); s.level = 0; return s; });
    settings.on((path, v, st) => { sp?.setMode(st.sound.spatial); if (out) set(out.gain, muted ? 0 : 0.85 * st.sound.master); if (fxOut) set(fxOut.gain, st.sound.sfx ?? 1); });
    eng = engine();
    rec.init(); tex = texture();
    rsm = attachResample({ ctx, out, roomIn: sp.roomIn, onLegacyScale: k => { rec.k = k; } });
    for (const [n, k] of [['step', 5], ['doorOpen', 2], ['doorShut', 4], ['bump', 5], ['cloth', 4]]) for (let i = 0; i < k; i++) load(n, i);
  }
  function load(n, i) {
    fetch(`/media/sfx/${n}_${i}.mp3`).then(r => (r.ok ? r.arrayBuffer() : null)).then(b => b && ctx.decodeAudioData(b)).then(buf => { if (buf) { buf.loudDb = loudest(buf.getChannelData(0), buf.sampleRate); (takes[n] ||= []).push(buf); } }).catch(() => {});
  }
  const wake = () => { init(); if (ctx?.state === 'suspended' && !document.hidden) ctx.resume(); };
  for (const ev of ['pointerdown', 'keydown', 'touchend']) addEventListener(ev, wake, { capture: true, passive: true });
  document.addEventListener('visibilitychange', () => { if (ctx) document.hidden ? ctx.suspend() : ctx.resume(); });

  const now = () => ctx.currentTime, rnd = (a, b) => a + Math.random() * (b - a);
  function env(g, t, peak, a, d) { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); }
  function hiss({ t = now(), f = 1000, f2 = f, q = 0.8, type = 'bandpass', gain = 0.1, a = 0.004, d = 0.1 } = {}) {
    const s = ctx.createBufferSource(); s.buffer = white;
    const fl = ctx.createBiquadFilter(); fl.type = type; fl.Q.value = q; fl.frequency.setValueAtTime(f, t); if (f2 !== f) fl.frequency.exponentialRampToValueAtTime(f2, t + a + d);
    const g = ctx.createGain(); env(g, t, gain, a, d); s.connect(fl).connect(g).connect(fxOut); s.start(t, Math.random() * 1.5, a + d + 0.05);
  }
  function tone({ t = now(), f = 440, f2 = f, type = 'sine', gain = 0.1, a = 0.003, d = 0.2 } = {}) {
    const o = ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t); if (f2 !== f) o.frequency.exponentialRampToValueAtTime(f2, t + a + d);
    const g = ctx.createGain(); env(g, t, gain, a, d); o.connect(g).connect(fxOut); o.start(t); o.stop(t + a + d + 0.05);
  }
  // 35 physics Sound: an impact by its band (contact.js: brush, bump, hit, crash; a fall) and what was struck: louder and
  // lower the harder it is; metal rings, a body adds cloth, wood knocks, glass breaks on a hard hit (IMPACT)
  function impact({ band = 'bump', mat = 'wall', glass = false, gain = 1 } = {}) {
    const [g0, rt] = IMPACT.band[band] || IMPACT.band.bump, g = g0 * gain;   // gain: the distance's share (a knock across the street is quieter)
    take('bump', 0.5 * g, rt) || tone({ f: 70 * rt, f2: 40 * rt, gain: 0.15 * g, d: 0.15 / rt });
    if (mat === 'metal') { tone({ f: 520 * rt, f2: 470 * rt, type: 'triangle', gain: 0.05 * g, d: 0.3 + 0.4 * g }); tone({ f: 1310 * rt, type: 'triangle', gain: 0.025 * g, d: 0.25 }); }
    if (mat === 'body') take('cloth', 0.5 * g) || hiss({ f: 900, gain: 0.05 * g, d: 0.12 });
    if (mat === 'wood') tone({ f: 220 * rt, f2: 170 * rt, type: 'square', gain: 0.03 * g, d: 0.08 });
    if (glass || (band === 'crash' && mat === 'metal')) for (let k = 0; k < IMPACT.shards; k++) hiss({ t: now() + 0.02 + k * 0.035 * (1 + (k % 3) * 0.4), f: 5200 + 900 * (k % 4), type: 'highpass', gain: 0.04 * g, d: 0.05 });
  }
  let fxAt = null;   // the place of the one-shot being played (fx's s0.at), for take()
  function take(n, gain = 0.5, rate = 1) {
    const l = takes[n]; if (!l?.length) return false;
    const b = l[(Math.random() * l.length) | 0], s = ctx.createBufferSource(); s.buffer = b; s.playbackRate.value = rate * rnd(0.93, 1.07);
    const g = ctx.createGain(); g.gain.value = b.loudDb != null ? tableGain(n, b.loudDb, gain) : gain;   // C1 + C2: every take of a sound at the table's level for it (open/level.js)
    if (fxAt && sp) {                                  // C3: it comes from where it happened: placed, faded with distance, muffled behind a wall
      const v = sp.source({ ref: 4, send: 0.1 }); v.at(fxAt.x, fxAt.y ?? 0, fxAt.z); v.occlusion = fxAt.occ ?? 0; v.update();
      s.connect(g).connect(v.input); s.onended = () => v.dispose(); s.start(); return true;
    }
    s.connect(g).connect(fxOut); s.start(); return true;
  }
  // a looping filtered-noise bed whose level is set every frame
  function noiseBed(type, f, q, dest = out) {
    const s = ctx.createBufferSource(); s.buffer = white; s.loop = true;
    const fl = ctx.createBiquadFilter(); fl.type = type; fl.frequency.value = f; fl.Q.value = q;
    const g = ctx.createGain(); g.gain.value = 0; s.connect(fl).connect(g).connect(dest); s.start();
    return { g, fl };
  }
  // engine: two detuned saws through a lowpass, plus a pulse LFO for the thump
  function engine() {
    const o1 = ctx.createOscillator(), o2 = ctx.createOscillator(); o1.type = 'sawtooth'; o2.type = 'square';
    const fl = ctx.createBiquadFilter(); fl.type = 'lowpass'; fl.frequency.value = 400; fl.Q.value = 2;
    const g = ctx.createGain(); g.gain.value = 0;
    const am = ctx.createGain(); am.gain.value = 0.6; const lfo = ctx.createOscillator(); lfo.frequency.value = 12; const lg = ctx.createGain(); lg.gain.value = 0.4; lfo.connect(lg).connect(am.gain);
    o1.connect(fl); o2.connect(fl); fl.connect(am).connect(g).connect(fxOut); o1.start(); o2.start(); lfo.start();
    return { o1, o2, fl, g, lfo };
  }
  const set = (p, v, k = 0.08) => p.setTargetAtTime(v, now(), k);
  // a passing vehicle: a hum (saw + sub square) through a lowpass, into a spatial source with Doppler
  function carVoice() {
    const src = sp.source({ ref: 3, send: 0.12, doppler: true });
    const o1 = ctx.createOscillator(), o2 = ctx.createOscillator(); o1.type = 'sawtooth'; o2.type = 'square';
    const fl = ctx.createBiquadFilter(); fl.type = 'lowpass'; fl.frequency.value = 300; fl.Q.value = 1.2;
    const tyre = ctx.createBufferSource(); tyre.buffer = white; tyre.loop = true; const tf = ctx.createBiquadFilter(); tf.type = 'bandpass'; tf.frequency.value = 700; tf.Q.value = 0.6; const tg = ctx.createGain(); tg.gain.value = 0;
    const g = ctx.createGain(); g.gain.value = 0;
    o1.connect(fl); o2.connect(fl); fl.connect(g); tyre.connect(tf).connect(tg).connect(g); g.connect(src.input); o1.start(); o2.start(); tyre.start(0, Math.random());
    return { src, o1, o2, fl, g, tg, id: null };
  }
  // speakers of the music shops near the listener: { x, y, z, occ, level }[] (filled by main.js)
  function placeSpeakers(list) {
    for (let i = 0; i < spk.length; i++) { const q = list[i], s = spk[i]; if (!q) { s.level = 0; continue; } s.at(q.x, q.y, q.z); s.occlusion = q.occ; s.level = q.level; }
  }

  // micro texture: buffers made once, levels set per place in tick (places.json texture)
  function texture() {
    const sr = ctx.sampleRate, buf = (sec, fill) => { const b = ctx.createBuffer(2, sr * sec, sr); for (let c = 0; c < 2; c++) fill(b.getChannelData(c)); return b; };
    const brown = buf(6, d => { let v = 0; for (let i = 0; i < d.length; i++) { v = (v + 0.02 * (Math.random() * 2 - 1)) / 1.02; d[i] = v * 3.5; } });
    // crackle: sparse clicks of random size, each a few samples with a fast decay, over a faint surface hiss
    const crackle = buf(7, d => { for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * 0.015; for (let k = 0; k < 7 * 38; k++) { const at = (Math.random() * (d.length - 200)) | 0, a = (Math.random() ** 3) * 0.9 * (Math.random() < 0.5 ? -1 : 1), n = 4 + ((Math.random() * 40) | 0); for (let j = 0; j < n; j++) d[at + j] += a * Math.exp(-j / (n * 0.25)) * (j % 2 ? -0.6 : 1); } });
    // dust: rarer, tiny, bright grains (grit under feet, things settling)
    const dust = buf(9, d => { for (let k = 0; k < 9 * 6; k++) { const at = (Math.random() * (d.length - 400)) | 0, a = 0.2 + Math.random() * 0.4; for (let j = 0; j < 300; j++) d[at + j] += a * (Math.random() * 2 - 1) * Math.exp(-j / 40); } });
    const loop = (b, fl) => { const s = ctx.createBufferSource(); s.buffer = b; s.loop = true; const g = ctx.createGain(); g.gain.value = 0; let n = s; if (fl) { n = fl; s.connect(fl); } n.connect(g).connect(out); s.start(0, Math.random() * b.duration); return { g, s }; };
    const lp = f => { const x = ctx.createBiquadFilter(); x.type = 'lowpass'; x.frequency.value = f; return x; };
    const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 500; bp.Q.value = 0.7;
    const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 900;
    return { brown: loop(brown, lp(320)), crackle: loop(crackle, hp), dust: loop(dust, lp(9000)), wind: { ...loop(brown, bp), f: bp }, gust: 0, gustT: 0, scratchT: 6 };
  }
  function tickTexture(s, dt) {
    const T = rec.pl?.texture; if (!T || !tex) return;
    const key = s.shop ? (T[`shop_${s.shop}`] ? `shop_${s.shop}` : 'shop') : s.inside ? 'home' : s.near.sea > 0.6 ? (s.zone === 'sea' ? 'sea' : 'beach') : s.near.jungle > 0.5 ? 'jungle' : s.zone === 'country' ? 'country' : s.street;
    const L = { ...T.default, ...(T[key] || {}) };
    // gusts: a slow random walk toward a new target every few seconds
    if ((tex.gustT -= dt) < 0) { tex.gustT = rnd(2, 7); tex.gw = Math.random() ** 1.5; }
    tex.gust += ((tex.gw ?? 0.3) - tex.gust) * Math.min(1, dt * 0.6);
    const wind = L.wind * (s.night ? T.night_wind : 1) * (s.inside ? 0.15 : 1) * (0.35 + 0.65 * tex.gust) * (1 + 0.5 * (s.rain || 0));
    set(tex.brown.g.gain, 0.2 * L.brown, 0.5); set(tex.crackle.g.gain, 0.2 * L.crackle, 0.5); set(tex.dust.g.gain, 0.12 * L.dust * (s.moving ? 1.4 : 1), 0.4);
    set(tex.wind.g.gain, 0.28 * wind, 0.6); set(tex.wind.f.frequency, 300 + 900 * tex.gust, 0.6);
    // a rare vinyl scratch: a short pitch swept, filtered noise (the record shop)
    if (L.scratch > 0 && (tex.scratchT -= dt) < 0) { tex.scratchT = rnd(9, 25) / L.scratch; const t = now(); hiss({ t, f: 900, f2: 2600, q: 3, gain: 0.035 * L.scratch, a: 0.01, d: 0.09 }); hiss({ t: t + 0.11, f: 2600, f2: 700, q: 3, gain: 0.03 * L.scratch, a: 0.01, d: 0.12 }); }
  }



  // ---------------------------------------------------------------------------------------------- recorded places
  const AMB = '/media/amb/', KEEP = 18;
  const hash = t => { let h = 2166136261; for (let i = 0; i < t.length; i++) h = Math.imul(h ^ t.charCodeAt(i), 16777619); return h >>> 0; };
  const rec = {
    idx: null, pl: null, cache: new Map(), live: new Map(), shotT: {}, planT: 0, bus: null,
    init() {
      const mk = () => { const g = ctx.createGain(), f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 20000; g.connect(f).connect(out); return { g, f }; };
      this.bus = { out: mk(), in: mk() };
      Promise.all([fetch(AMB + 'index.json').then(r => r.json()), fetch(AMB + 'places.json').then(r => r.json())])
        .then(([i, p]) => { this.idx = i; this.pl = p; for (const l of Object.values(p.fx)) for (const n of l) this.get(n); for (const l of Object.values(p.steps)) for (const n of l) this.get(n); })
        .catch(() => {});
    },
    // one name -> its decoded buffers (one for a loop, k for an event set); null until loaded
    get(n) {
      const e = this.idx?.[n]; if (!e) return null;
      let c = this.cache.get(n);
      if (!c) {
        c = { bufs: null, t: 0 }; this.cache.set(n, c);
        const urls = e.loop ? [`${AMB}${n}.mp3`] : Array.from({ length: e.n }, (_, k) => `${AMB}${n}_${k}.mp3`);
        Promise.all(urls.map(u => fetch(u).then(r => r.arrayBuffer()).then(b => ctx.decodeAudioData(b)))).then(b => { if (!e.loop && b.length > 1) { const lv = b.map(x => loudest(x.getChannelData(0), x.sampleRate)); b.forEach((x, k) => { x.lvl = gainOf(trimOf(lv[k], lv)); }); } c.bufs = b; this.trim(); }).catch(() => this.cache.delete(n));
      }
      c.t = now(); return c.bufs;
    },
    // let go of the least recently used loops that are not playing (event sets for steps / fx are small, kept)
    trim() {
      const loops = [...this.cache].filter(([n, c]) => c.bufs && this.idx[n].loop && ![...this.live.values()].some(l => l.name === n));
      const over = [...this.cache].filter(([n, c]) => c.bufs && this.idx[n].loop).length - KEEP;
      loops.sort((a, b) => a[1].t - b[1].t).slice(0, Math.max(0, over)).forEach(([n]) => this.cache.delete(n));
    },
    // the places that should sound now, each with a weight and a bus; key seeds which recording a place gets
    want(s) {
      const W = [], night = s.night, add = (c, w, bus, key) => { if (w > 0.02 && (this.pl.beds[c] || this.pl.shots[c])) W.push({ c, w, bus, key }); };
      const st = s.street || 'lane';
      const town = s.near.city * (s.zone === 'city' || s.inside ? 1 : 0.25);   // fields and beach: the town is far off
      add(night ? `${st}_night` : st, town, 'out', s.key);
      if (!night && s.hour >= 5 && s.hour < 9 && st !== 'alley') add('morning', town, 'out', s.key);
      add(s.zone === 'sea' ? 'sea' : 'beach', s.near.sea, 'out', 'sea');
      add(night ? 'jungle_night' : 'jungle', s.near.jungle, 'out', 'jungle');
      add(night ? 'country_night' : 'country', s.zone === 'country' ? 1 - s.near.jungle : 0, 'out', 'country');
      if (s.rain > 0.02) { add(s.rain > 0.7 ? 'rain_heavy' : 'rain_out', s.rain, 'out', 'rain'); if (s.inside) add('rain_in', s.rain, 'in', 'rain'); }
      const ac = s.acoustic, sp = ac && (this.pl.beds[`space_${ac.space}`] ? ac.space : ac.kind); if (sp && !s.inside) add(`space_${sp}`, 1, 'in', sp);   // a kit room's own tone, by its space or else its room kind (Infinite-made: src/world/roomtone.js)
      if (s.shop) add(night && this.pl.beds[`shop_${s.shop}_night`] ? `shop_${s.shop}_night` : `shop_${s.shop}`, 1, 'in', s.place);
      else if (s.inside) { add('home', 1, 'in', s.place); if (s.street === 'alley') add('home_alley', 1, 'in', s.place); }
      return W.filter(x => x.w > 0.02);
    },
    tick(s) {
      if (!this.pl) return;
      // indoors: a lot interior, or a kit room with walls (places.json walls: how much of the street its walls keep out)
      const k = s.shelter ?? (s.inside ? 1 : (wallShare(this.pl, s.acoustic)));
      set(this.bus.out.g.gain, 1 - 0.8 * k, 0.4); set(this.bus.out.f.frequency, k > 0 ? 650 / Math.max(0.3, k) : 20000, 0.3); set(this.bus.in.g.gain, k, 0.4);
      const W = this.want(s);
      if ((this.planT -= s.dt) < 0) { this.planT = 0.25; this.plan(W); }
      for (const x of W) (this.pl.shots[x.c] || []).forEach((sh, i) => {
        const id = `${x.c}:${i}`; if (this.shotT[id] == null) this.shotT[id] = rnd(0.3, 1) * sh.every[0];
        if ((this.shotT[id] -= s.dt) > 0) return;
        this.shotT[id] = rnd(sh.every[0], sh.every[1]);
        this.play(sh.pool[(Math.random() * sh.pool.length) | 0], sh.g * x.w, this.bus[x.bus].g, rnd(-0.7, 0.7));
      });
    },
    plan(W) {
      const seen = new Set();
      for (const x of W) (this.pl.beds[x.c] || []).forEach((l, i) => {
        const slot = `${x.c}:${i}`, name = l.pool[hash(`${x.key}|${slot}`) % l.pool.length], g = l.g * x.w * (this.k ?? 1);
        seen.add(slot);
        let v = this.live.get(slot);
        if (v && v.name !== name) { this.fade(slot, v); v = null; }
        if (!v) {
          const b = this.get(name); if (!b) return;
          const src = ctx.createBufferSource(); src.buffer = b[0]; src.loop = true; src.loopStart = 0; src.loopEnd = Math.min(this.idx[name].loop, b[0].duration);
          const gn = ctx.createGain(); gn.gain.value = 0; src.connect(gn).connect(this.bus[x.bus].g); src.start(now(), Math.random() * src.loopEnd * 0.9);
          v = { name, src, gn, g }; this.live.set(slot, v);
        }
        this.get(name); v.g = g; set(v.gn.gain, g, 0.8);
      });
      for (const [slot, v] of this.live) if (!seen.has(slot)) this.fade(slot, v);
    },
    fade(slot, v) { set(v.gn.gain, 0, 0.8); try { v.src.stop(now() + 3.5); } catch { /* */ } this.live.delete(slot); },
    // one recorded shot (an event set picks one take); false if it is not loaded yet
    play(n, gain, to = fxOut, pan = 0, rate = 1) {
      const b = this.get(n); if (!b?.length) return false;
      const src = ctx.createBufferSource(); src.buffer = b[(Math.random() * b.length) | 0]; src.playbackRate.value = rate * rnd(0.96, 1.04);   // takes of one sound are levelled (level.js)
      const g = ctx.createGain(); g.gain.value = gain * (src.buffer.lvl ?? 1); const p = ctx.createStereoPanner(); p.pan.value = pan;
      src.connect(g).connect(p).connect(to); src.start(); return true;
    },
    pick(at) { const l = this.pl?.[at[0]]?.[at[1]]; return l ? l[(Math.random() * l.length) | 0] : null; },
    get playing() { return this.live.size > 0; },
    report() { return { beds: [...this.live].map(([slot, v]) => ({ slot, name: v.name, g: +v.g.toFixed(2) })), loaded: [...this.cache.values()].filter(c => c.bufs).length, cached: this.cache.size }; },
  };

  let engRec = null, lastDowns = null, stepT = 0, tickT = 0, birdT = 2, hornT = 6, beatT = 0, beatN = 0, swellT = 0;
  let theirT = 0;
  return {
    get muted() { return muted; },
    // the graph, for modules that add their own sounds (src/world/roomtone.js); null until sound has started
    // loudness of everything heard now, dBFS over the last 2048 samples (the gameplay gate reads it: rain, music and the street are compared by it)
    level() { if (!meter) return null; const b = new Float32Array(meter.fftSize); meter.getFloatTimeDomainData(b); let e = 0; for (const v of b) e += v * v; return 10 * Math.log10(e / b.length + 1e-12); },
    // what the player hears by frequency now: 1024 bins (0 to half the sample rate), dB (the street-sound gate draws it over time)
    spectrum() { if (!meter) return null; const b = new Float32Array(meter.frequencyBinCount); meter.getFloatFrequencyData(b); return { db: b, rate: ctx.sampleRate }; },
    get shelter() { return shelterNow; },
    hooks() { return ctx && rec.bus ? { ctx, fxOut, inBus: rec.bus.in.g, roomIn: sp.roomIn, sp, rec } : null; },
    // 35 A: the day's radio programme (paper.js programmeOn); kept till the sound starts
    programme(list) { progList = list; cafe?.setPlaylist(list); },
    get onAir() { return cafe?.title || progList?.[0]?.title || null; },
    report() { return ctx ? { state: ctx.state, spatial: sp ? { mode: sp.mode, sources: sp.count, room: sp.room, portal: sp.portal } : null, cafe: cafe ? cafe.title : null, ...rec.report(), texture: tex ? Object.fromEntries(['brown', 'crackle', 'dust', 'wind'].map(k => [k, +tex[k].g.gain.value.toFixed(4)])) : null } : { state: 'off' }; },
    setMuted(m) { muted = m; try { localStorage.setItem(KEY, m ? 'off' : 'on'); } catch { /* */ } if (out) set(out.gain, m ? 0 : 0.85 * settings.get('sound.master')); },
    // s: { dt, zone, near: {city, sea, jungle} 0..1, night, hour, mode: 'walk'|'ride', speed, ride, gas, onGround, surface, moving, dancing,
    //      inside, street: main|market|lane|alley, key (chunk), shop (kind) | null, place (shop or flat key), rain 0..1 }
    tick(s) {
      if (!ctx || ctx.state !== 'running') return;
      // how much of the weather the walls keep out: a lot's inside is all of it, a hall or office its own walls' share (places.json walls); weather, wind and the street all follow this
      s.shelter = shelterNow = s.inside ? 1 : (wallShare(rec.pl, s.acoustic));
      const dt = s.dt, inside = s.inside ? 0.25 : 1, ambK = settings.get('sound.ambience');
      rec.tick(s); tickTexture(s, dt); rsm?.tick(s); const syn = (rec.playing ? 0.3 : 1) * ambK;
      if (s.ear) {
        sp.listener(s.ear.pos, s.ear.fwd);
        if (s.seaPt) seaSrc.at(s.seaPt.x, s.seaPt.y, s.seaPt.z);
        if (s.junglePt) jungleSrc.at(s.junglePt.x, s.junglePt.y, s.junglePt.z);
        // traffic: the nearest four vehicles (main.js sorts them), each keeps its voice while it stays in the list
        const list = s.cars || [];
        // a voice stays with its car while the car stays in the list (sorting must not swap voices); a freed voice
        // takes a new car silenced, so its Doppler delay settles before it is heard
        const ids = new Set(list.map(c => c.id)), held = new Set(cars.filter(v => ids.has(v.id)).map(v => v.id));
        const fresh = list.filter(c => !held.has(c.id));
        for (const v of cars) if (!ids.has(v.id)) { const c = fresh.shift(); v.id = c ? c.id : null; if (c) v.g.gain.setValueAtTime(0, now()); }
        for (const v of cars) {
          const c = v.id && list.find(q => q.id === v.id);
          if (!c) { set(v.g.gain, 0, 0.2); continue; }
          v.src.at(c.x, c.y + 0.5, c.z); v.src.occlusion = s.inside ? 0.8 : 0;
          const sp2 = Math.abs(c.v), bike = c.ride !== 'car', base = bike ? 62 : 36;
          set(v.o1.frequency, base + sp2 * (bike ? 6 : 3.5)); set(v.o2.frequency, (base + sp2 * 3) * 0.5); set(v.fl.frequency, 260 + sp2 * 45);
          set(v.tg.gain, Math.min(0.5, sp2 * 0.05)); set(v.g.gain, (bike ? 0.05 : 0.04) * Math.min(1, 0.3 + sp2 / 10) * ambK * (s.night ? 0.8 : 1), 0.15);
        }
        // the cafe program plays while any speaker is in reach
        // inside a shop that has its own track, the in-store system plays it and the town program waits (original music, sound/genmusic.js)
        const musicK = settings.get('sound.cafeVol') * (settings.get('sound.music') ?? 0.6) / 0.6;
        const inStore = !!gmShop && gmShop.set(settings.get('sound.cafe') && s.inside && s.shop ? s.shop : null, 0.3 * musicK);
        const want = settings.get('sound.cafe') && !inStore && (s.speakers?.length || 0) > 0;
        cafe.setOn(want, 0.55 * settings.get('sound.cafeVol') * (settings.get('sound.music') ?? 0.6) / 0.6); if (want) cafe.tick();
        placeSpeakers(s.speakers || []);
        // the room: point sources excite it fully when the room bus is on (its wet level is the room's own), the old
        // sends when off
        const on = !!s.acoustic;
        if (on !== roomOn) { roomOn = on; for (const v of cars) v.src.setSend(on ? 1 : 0.12); for (const k of spk) k.setSend(on ? 1 : 0.3); }
        if (on) sp.setRoom(s.acoustic, { near: s.acoustic.near }); else { sp.setRoom(null); sp.setReverb(s.inside ? 0.22 : 0.1); }
        sp.update();
      }
      set(beds.city.g.gain, syn * 0.05 * s.near.city * inside * (s.night ? 0.6 : 1));
      set(beds.chatter.g.gain, syn * 0.012 * s.near.city * inside * (s.night ? 0.3 : 1));
      swellT += dt; const swell = 0.5 + 0.5 * Math.sin(swellT * 0.55) ** 2;
      set(beds.sea.g.gain, syn * 0.09 * s.near.sea * swell * inside, 0.3); set(beds.sea.fl.frequency, 500 + swell * 900, 0.3);
      set(beds.leaves.g.gain, syn * 0.012 * s.near.jungle * (0.6 + 0.4 * Math.sin(swellT * 0.3)));
      // birds and insects in the jungle (and a few gulls by the sea, by day)
      if ((birdT -= dt) < 0) {
        birdT = rnd(0.4, 2.2) / Math.max(0.15, s.near.jungle + s.near.sea * 0.3);
        if (rec.playing) { /* recorded birds and insects */ }
        else if (!s.night && s.near.jungle > 0.2) { const f = rnd(1800, 3400), n = 2 + (Math.random() * 4 | 0); for (let k = 0; k < n; k++) tone({ t: now() + k * 0.09, f, f2: f * rnd(0.7, 1.4), gain: 0.025 * s.near.jungle, d: 0.07 }); }
        else if (!s.night && s.near.sea > 0.4 && Math.random() < 0.3) tone({ f: rnd(900, 1200), f2: 700, type: 'triangle', gain: 0.02, d: 0.35 });
        else if (s.night && s.near.jungle > 0.2) for (let k = 0; k < 8; k++) tone({ t: now() + k * 0.035, f: 4200, gain: 0.008, d: 0.02 });
      }
      // far horns in the city
      if ((hornT -= dt) < 0) { hornT = rnd(5, 14); if (s.near.city > 0.4 && !s.inside && !rec.playing) { const f = rnd(330, 440); tone({ f, type: 'square', gain: 0.012, d: rnd(0.15, 0.4) }); } }
      // engine
      const motor = s.mode === 'ride' && s.ride !== 'bicycle';
      if (motor) {
        const base = s.ride === 'scooter' ? 70 : s.ride === 'motorbike' ? 45 : 38, v = Math.abs(s.speed);
        set(eng.o1.frequency, base + v * (s.ride === 'car' ? 4 : 7) + s.gas * 15); set(eng.o2.frequency, (base + v * 5) * 0.501);
        set(eng.fl.frequency, 300 + v * 40 + s.gas * 600); set(eng.lfo.frequency, base * 0.25 + v * 0.8);
        // a two-wheeler is the recorded scooter loop (pitch follows speed and gas); the synth engine stays for the car (no car loop recorded yet)
        const rb = s.ride !== 'car' ? rec.get('scooter_loop') : null;
        if (rb?.length && !engRec) { const src = ctx.createBufferSource(); src.buffer = rb[0]; src.loop = true; const g = ctx.createGain(); g.gain.value = 0; src.connect(g).connect(fxOut); src.start(); engRec = { src, g }; }
        if (engRec && s.ride !== 'car') {
          set(engRec.src.playbackRate, 0.75 + Math.min(1.1, v * 0.045) + s.gas * 0.15); set(engRec.g.gain, 1.1 * (0.55 + s.gas * 0.45)); set(eng.g.gain, 0, 0.15);
        } else { set(eng.g.gain, (s.ride === 'car' ? 0.05 : 0.07) * (0.5 + s.gas * 0.5)); if (engRec) set(engRec.g.gain, 0, 0.15); }
      } else { set(eng.g.gain, 0, 0.15); if (engRec) set(engRec.g.gain, 0, 0.15); }
      // freewheel ticks on the bicycle
      if (s.mode === 'ride' && s.ride === 'bicycle' && Math.abs(s.speed) > 0.5 && s.gas < 0.1) { tickT -= dt * Math.abs(s.speed) * 3; if (tickT < 0) { tickT = 1; hiss({ f: 5000, q: 6, gain: 0.02, d: 0.015 }); } }
      // footsteps: on the foot's touchdown when the gait reports it (s.downs), else on a timer
      let fall = s.downs != null && lastDowns != null && s.downs !== lastDowns; lastDowns = s.downs ?? null;
      if (s.mode === 'walk' && s.moving && s.onGround) {
        if (s.downs == null) { stepT -= dt * (1.6 + s.speed * 0.55); fall = stepT < 0; if (fall) stepT = 1; }
        if (fall) {
          const sf = s.surface === 'floor' ? (s.shop ? 'tile' : 'wood') : s.surface, rs = rec.pl?.steps[sf];
          if (rsm?.step(s)) { /* resampled step: heel, toe, weight */ }
          else if (rs && rec.play(rs[(Math.random() * rs.length) | 0], 0.5, fxOut, rnd(-0.15, 0.15))) { /* recorded step */ }
          else if (s.surface === 'sand') hiss({ f: 900, f2: 500, gain: 0.05, d: 0.09, q: 0.5 });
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
    fx(n, s0 = {}) { fxAt = s0.at || null; try { return this.fxPlay(n, s0); } finally { fxAt = null; } },
    fxPlay(n, s0 = {}) {
      if (!ctx || ctx.state !== 'running') return;
      if (rsm?.fx(n, s0)) return;
      const R = k => { const n2 = rec.pick(['fx', k]); return n2 && rec.play(n2, 0.6); };
      if (n === 'shop_door') R('shop_door');
      if (n === 'till') R('till');
      if (n === 'bell' && R('bell')) return;
      if (n === 'horn' && R(s0.ride === 'car' ? 'horn_car' : 'horn_bike')) return;
      if (n === 'shiftbell') { const g = s0.gain ?? 1; for (let k = 0; k < 7; k++) tone({ t: now() + k * 0.21, f: k % 2 ? 1180 : 1320, type: 'triangle', gain: 0.09 * g, d: 0.45 }); }   // Work r2: a hand bell at the gate
      if (n === 'bell') { tone({ f: 2100, type: 'triangle', gain: 0.07, d: 0.5 }); tone({ t: now() + 0.12, f: 2100, type: 'triangle', gain: 0.06, d: 0.6 }); }
      if (n === 'horn') { tone({ f: 392, type: 'square', gain: 0.05, d: 0.35 }); tone({ f: 494, type: 'square', gain: 0.04, d: 0.35 }); }
      if (n === 'mount') { take('cloth', 0.4) || hiss({ f: 1500, gain: 0.04, d: 0.1 }); }
      if (n === 'start') { tone({ f: 60, f2: 140, type: 'sawtooth', gain: 0.06, d: 0.4 }); }
      if (n === 'door') { take('doorOpen', 0.5) || hiss({ f: 600, gain: 0.08, d: 0.2 }); setTimeout(() => take('doorShut', 0.35), 500); }
      if (n === 'jump') hiss({ f: 800, f2: 1600, gain: 0.03, d: 0.12 });
      if (n === 'land') { take('step', 0.55, 0.8) || tone({ f: 90, f2: 50, gain: 0.08, d: 0.08 }); }
      if (n === 'theirstep') { const t = now(); if (t - theirT < 0.09) return; theirT = t; take('step', s0.gain, 1.06) || hiss({ f: 1300, gain: s0.gain * 0.25, d: 0.04 }); }   // townspeople near him, one at a time
      if (n === 'theirvoice') {   // a townsperson talking: one syllable, no words. A buzz at their pitch through the vowel's mouth
        const t = now(), o = ctx.createOscillator(), fl = ctx.createBiquadFilter(), g = ctx.createGain(), f = s0.f ?? 160, open = s0.vowel !== 'o';
        o.type = 'sawtooth'; o.frequency.setValueAtTime(f * rnd(0.94, 1.1), t); o.frequency.linearRampToValueAtTime(f * rnd(0.9, 1.04), t + 0.11);
        fl.type = 'bandpass'; fl.Q.value = 3.5; fl.frequency.setValueAtTime(open ? 780 : 470, t); env(g, t, s0.gain ?? 0.05, 0.015, 0.09);
        o.connect(fl).connect(g).connect(fxOut); o.start(t); o.stop(t + 0.16);
      }
      if (n === 'punch') { hiss({ f: 500, f2: 2000, gain: 0.06, d: 0.08 }); }
      if (n === 'bump') impact(s0);
      if (n === 'splash') { hiss({ f: 1200, f2: 300, gain: 0.12, d: 0.4, q: 0.4 }); }
      if (n === 'stairs') { for (let k = 0; k < 4; k++) setTimeout(() => take('step', 0.4), k * 170); }
      if (n === 'bite') { if (s0.drink) { hiss({ f: 900, f2: 400, gain: 0.025, d: 0.22, q: 0.6 }); tone({ t: now() + 0.25, f: 180, f2: 120, gain: 0.04, d: 0.12 }); } else { hiss({ f: 2400, f2: 1800, gain: 0.05, d: 0.05, q: 0.3 }); hiss({ t: now() + 0.07, f: 1800, f2: 1200, gain: 0.04, d: 0.05, q: 0.3 }); tone({ t: now() + 0.55, f: 150, f2: 100, gain: 0.04, d: 0.1 }); } }
      // 35 Animals: a dog's voice (main.js dogSay), scaled by s0.gain for distance. A bark: a short falling buzz on a
      // breath, twice; a yelp: high and falling; a growl: a low rough rumble; a huff: a soft breath out
      if (n === 'dog') {
        const g = s0.gain ?? 1;
        if (s0.kind === 'yelp') { tone({ f: 1100, f2: 650, type: 'triangle', gain: 0.07 * g, d: 0.22 }); tone({ t: now() + 0.28, f: 1000, f2: 600, type: 'triangle', gain: 0.05 * g, d: 0.18 }); }
        else if (s0.kind === 'growl') { tone({ f: 110, f2: 95, type: 'sawtooth', gain: 0.05 * g, a: 0.08, d: 0.7 }); hiss({ f: 320, q: 1.2, gain: 0.04 * g, a: 0.08, d: 0.7 }); }
        else if (s0.kind === 'huff') hiss({ f: 700, f2: 400, q: 0.7, gain: 0.03 * g, a: 0.02, d: 0.18 });
        else for (let k = 0; k < 2; k++) { const t = now() + k * 0.32; tone({ t, f: 420, f2: 260, type: 'sawtooth', gain: 0.06 * g, a: 0.01, d: 0.12 }); hiss({ t, f: 1400, f2: 700, q: 2, gain: 0.05 * g, a: 0.005, d: 0.1 }); }
      }
      // Bonds: two out together talking as they walk (main.js chatHeard): one voice says a few syllables, the other answers
      if (n === 'murmur') {
        const g = s0.gain ?? 1;
        for (let k = 0; k < 6; k++) { const f = (k < 4 ? s0.f ?? 180 : (s0.f ?? 180) * 0.75) * rnd(0.88, 1.12); tone({ t: now() + k * 0.15 + (k < 4 ? 0 : 0.2), f, f2: f * 0.9, type: 'triangle', gain: 0.022 * g, a: 0.02, d: 0.1 }); }
      }
      // Entertainment: a house with people in it (main.js houseHeard): a film's long chord through the wall, or a hall's
      // balls on the boards with voices over them
      if (n === 'house') {
        const g = s0.gain ?? 1;
        if (s0.film) [110, 165, 220].forEach((f, k) => tone({ t: now() + k * 0.35, f: f * rnd(0.97, 1.03), gain: 0.04 * g, a: 0.5, d: 1.6 }));
        else for (let k = 0; k < 4; k++) { const t = now() + k * 0.5 + rnd(0, 0.25); tone({ t, f: 95, f2: 55, gain: 0.07 * g, d: 0.12 }); hiss({ t: t + 0.2, f: 1200, q: 1.5, gain: 0.015 * g, a: 0.05, d: 0.25 }); }
      }
      // Entertainment: a ticket sold: the clerk's punch, then the stub torn off the roll
      if (n === 'ticket') { tone({ f: 1800, f2: 900, type: 'square', gain: 0.04, d: 0.03 }); hiss({ t: now() + 0.12, f: 2600, f2: 4200, gain: 0.07, a: 0.01, d: 0.16, q: 0.7 }); }
      if (n === 'reward') { tone({ f: 660, type: 'triangle', gain: 0.05, d: 0.15 }); tone({ t: now() + 0.1, f: 990, type: 'triangle', gain: 0.05, d: 0.3 }); }
    },
  };
}
