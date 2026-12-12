// Cafe music: one "radio" program for the whole town, played by Infinite's piano (instruments/voices.js) from public-
// domain MIDI files, and heard through speakers placed in each cafe (and the records and clothes shops). The program is
// synced to the wall clock, so every cafe, and every visitor, hears the same bar at the same moment, and walking from one
// cafe to the next does not restart the piece. Each speaker is a spatial source (spatial.js): from the street the music
// leaks out muffled through the door; inside you can tell which corner each speaker is in.
//   Clair de Lune (Debussy, 1905) and Gymnopedie No. 1 (Satie, 1888): public-domain works; files in public/media/midi.
// PLAYLIST is the opening programme; the town's day programme replaces it (open/agents/paper.js programmeOn, setPlaylist).
import { makeVoices } from './instruments/voices.js';
import { loadList, makeElementPlayer } from './sound/genmusic.js';

export const PLAYLIST = [
  { file: '/media/midi/clair-de-lune.mid', title: 'Clair de Lune — Debussy' },
  { file: '/media/midi/bm-gymnopedie-no-1.mid', title: 'Gymnopédie No. 1 — Satie' },
];
const GAP = 6;                                                     // seconds of quiet between pieces

// ---------- a small Standard MIDI File reader: notes [{t, d, n, v}] in seconds, tempo map honoured
export function parseMidi(buf) {
  const b = new DataView(buf); let p = 0;
  const u32 = () => { const x = b.getUint32(p); p += 4; return x; }, u16 = () => { const x = b.getUint16(p); p += 2; return x; };
  const vlq = () => { let x = 0, c; do { c = b.getUint8(p++); x = (x << 7) | (c & 0x7f); } while (c & 0x80); return x; };
  if (u32() !== 0x4d546864) throw new Error('not a midi file');
  const hl = u32(); u16(); const ntr = u16(), div = u16(); p += hl - 6;
  const tempos = [[0, 500000]], raw = [];
  for (let k = 0; k < ntr && p < b.byteLength; k++) {
    if (u32() !== 0x4d54726b) break;
    const len = u32(), end = p + len; let tick = 0, run = 0; const on = new Map();
    while (p < end) {
      tick += vlq(); let st = b.getUint8(p);
      if (st < 0x80) st = run; else p++;
      if (st === 0xff) { const ty = b.getUint8(p++), l = vlq(); if (ty === 0x51) tempos.push([tick, (b.getUint8(p) << 16) | (b.getUint8(p + 1) << 8) | b.getUint8(p + 2)]); p += l; continue; }
      if (st === 0xf0 || st === 0xf7) { p += vlq(); continue; }
      run = st; const hi = st & 0xf0, ch = st & 15;
      if (hi === 0xc0 || hi === 0xd0) { p += 1; continue; }
      const a = b.getUint8(p++), c = b.getUint8(p++);
      if (ch === 9) continue;                                        // no drums on the cafe piano
      const key = ch * 128 + a;
      if (hi === 0x90 && c > 0) { on.set(key, [tick, c]); }
      else if (hi === 0x80 || (hi === 0x90 && c === 0)) { const s = on.get(key); if (s) { raw.push([s[0], tick, a, s[1]]); on.delete(key); } }
    }
    p = end;
  }
  tempos.sort((x, y) => x[0] - y[0]);
  const sec = t => { let s = 0, last = 0, us = 500000; for (const [tk, u] of tempos) { if (tk >= t) break; s += (tk - last) * us / div / 1e6; last = tk; us = u; } return s + (t - last) * us / div / 1e6; };
  const notes = raw.map(([a, z, n, v]) => { const t = sec(a); return { t, d: Math.max(0.05, sec(z) - t), n, v: v / 127 }; }).sort((x, y) => x.t - y.t);
  return { notes, length: notes.length ? Math.max(...notes.map(x => x.t + x.d)) : 0 };
}

// the program bus: a GainNode that carries the town's cafe radio; connect speaker sources' inputs to it
// gen: Infinite's own generated radio tracks (public/media/gen/music, sound/genmusic.js) join the programme, one after each public-domain piece,
// in a day's rotation (the same for every visitor). They stream from a media element; with gen off or no list the programme is as before.
export function makeCafeProgram(ctx, { gen = true } = {}) {
  const bus = ctx.createGain(); bus.gain.value = 0;
  const voices = makeVoices(ctx, bus);
  let pieces = [], total = 0, loading = null, on = false, lastSched = 0, title = '', list = PLAYLIST, genRadio = [], player = null, genLoad = null;
  const withGen = xs => {
    if (!genRadio.length || xs.some(x => x.gen)) return xs; const day = Math.floor(Date.now() / 864e5), out = [];
    xs.forEach((x, i) => { out.push(x); const t = genRadio[(day + i) % genRadio.length]; out.push({ gen: true, file: t.file, title: t.title + ' (original)', dur: t.dur, id: t.id }); });
    return out;
  };
  const genPlayer = () => player || (player = (() => { const p = makeElementPlayer(ctx, bus); p.gain.gain.value = 1; return p; })());
  // fetch and read a list; swap it in only once something in it read (the old list plays till then)
  const fetchAll = xs => Promise.all(xs.map(x => x.gen ? Promise.resolve({ ...x, notes: [], length: x.dur }) : fetch(x.file).then(r => r.arrayBuffer()).then(parseMidi).then(m => ({ ...x, ...m })).catch(() => null)))
    .then(ms => { const ps = []; let t = 0; for (const m of ms) if (m && m.length) ps.push({ ...m, at: t }), t += m.length + GAP; if (t && xs === list) { pieces = ps; total = t; lastSched = 0; } });
  function load() {
    if (loading) return loading;
    loading = fetchAll(list); voices.load('piano');
    if (gen && !genLoad) genLoad = loadList().then(l => { genRadio = l.filter(t => t.kind === 'radio'); if (genRadio.length) { list = withGen(list); loading = fetchAll(list); } });
    return loading;
  }
  // where in the program we are now (wall clock): { piece, pos }
  function where(ms = Date.now()) {
    if (!total) return null;
    const x = (ms / 1000) % total;
    for (const pc of pieces) if (x < pc.at + pc.length + GAP) return { piece: pc, pos: x - pc.at };
    return null;
  }
  // schedule the next ~1.2 s of notes; call every frame while any speaker can be heard
  function tick() {
    if (!on || !total) return;
    const w0 = where();
    if (w0?.piece.gen) { title = w0.piece.title; genPlayer().play({ file: w0.piece.file, dur: w0.piece.length }, w0.pos); lastSched = 0; return; }
    if (player?.playing) player.stop();
    if (!voices.ready('piano')) { voices.load('piano'); return; }
    const w = w0; if (!w) return;
    const ahead = 1.2, now = ctx.currentTime, wallAt = Date.now() / 1000;
    const from = Math.max(w.pos, lastSched >= w.pos - 0.05 && lastSched < w.pos + ahead && lastSched > 0 ? lastSched : w.pos), to = w.pos + ahead;
    title = w.piece.title;
    for (const nt of w.piece.notes) { if (nt.t < from) continue; if (nt.t >= to) break; voices.play('piano', nt.n, now + (nt.t - w.pos), nt.d, 0.25 + 0.6 * nt.v); }
    lastSched = to; void wallAt;
  }
  return {
    bus, load, tick, where,
    // 35 A: the day's programme (paper.js programmeOn): a new list starts loading at once; the old one plays till it is in
    setPlaylist(next) {
      if (!next?.length || next.map(x => x.file).join() === list.map(x => x.file).join()) return null;
      list = withGen(next); loading = fetchAll(list); return loading;
    },
    get playlist() { return list; },
    get title() { return title; },
    setOn(x, level = 0.7) { on = x; if (x) load(); bus.gain.setTargetAtTime(x ? level : 0, ctx.currentTime, 0.4); if (!x) { lastSched = 0; if (player?.playing) setTimeout(() => !on && player.stop(), 2000); } },
  };
}
