// The room's music engine, shared by every instrument: which piece he plays (seeded so every visitor hears the same one
// in the same hour), the composed notes (composer.js) and what is sounding at a moment (for the hands in acts.js).
// The sound itself is voices.js (Infinite's synth nodes, sampled); sfx.js schedules it.
import { compose, hashSeed, loadGrooves } from './composer.js';

const cache = new Map();
// id: the reference piece the life chose (MIDI_PIECES key) - its mood shapes the new piece; inst: piano | guitar | sax | flute | drums
export function songFor(id, mood, inst, when = Date.now()) {
  const hour = Math.floor(when / 3600e3);                         // a new piece each hour, the same for everyone
  const key = `${id}|${inst}|${hour}`;
  if (cache.has(key)) return cache.get(key);
  const s = compose({ seed: hashSeed(key), mood, inst, minutes: 2 + (hashSeed(key + 'm') % 1000) / 1000 });
  if (!s) { loadGrooves(); return null; }                          // drums: the groove library is still loading
  if (cache.size > 12) cache.delete(cache.keys().next().value);
  cache.set(key, s);
  return s;
}

// the song position (seconds) the act clock tt is at; same maths as sfx playSong (a 0.6 s lead-in, a 3 s gap between loops)
export function songPos(song, tt) { const L = song.length + 3, at = tt - 0.6; return at < 0 ? -1 : at % L; }

// notes sounding at pos (sorted by t): a binary search then a short scan back over notes still held
export function sounding(song, pos, part) {
  const N = song.notes; if (pos < 0) return [];
  let lo = 0, hi = N.length;
  while (lo < hi) { const m = (lo + hi) >> 1; if (N[m].t <= pos) lo = m + 1; else hi = m; }
  const out = [];
  for (let i = lo - 1; i >= 0 && pos - N[i].t < 4; i--) { const o = N[i]; if (pos < o.t + o.d && (!part || o.h === part)) out.push(o); }
  return out;
}
// the latest onset at or before pos (and how long ago), optionally for one part
export function lastOnset(song, pos, part) {
  const N = song.notes; if (pos < 0) return null;
  let lo = 0, hi = N.length;
  while (lo < hi) { const m = (lo + hi) >> 1; if (N[m].t <= pos) lo = m + 1; else hi = m; }
  for (let i = lo - 1; i >= 0 && pos - N[i].t < 6; i--) if (!part || N[i].h === part) return { o: N[i], ago: pos - N[i].t };
  return null;
}

// where a hand is in the music at pos, for one part: the chord it last struck (n1, mean pitch), the next one (n2), k 0..1 as
// it glides across in the short gap before n2, ago = seconds since the last strike, v its velocity. Pure in pos.
export function track(song, pos, part, val = o => o.n) {
  const is = Array.isArray(part) ? o => part.includes(o.h) : o => o.h === part;
  const N = song.notes; if (pos < 0) return null;
  let lo = 0, hi = N.length;
  while (lo < hi) { const m = (lo + hi) >> 1; if (N[m].t <= pos) lo = m + 1; else hi = m; }
  const chordAt = (i, dir) => {                                      // the notes of this part struck within 40 ms of N[i]
    const t0 = N[i].t; let s = 0, c = 0, v = 0;
    for (let j = i; j >= 0 && j < N.length && Math.abs(N[j].t - t0) < 0.04; j += dir) if (is(N[j])) { s += val(N[j]); c++; v = Math.max(v, N[j].v); }
    for (let j = i - dir; j >= 0 && j < N.length && Math.abs(N[j].t - t0) < 0.04; j -= dir) if (is(N[j])) { s += val(N[j]); c++; v = Math.max(v, N[j].v); }
    return c ? { t: t0, n: s / c, v } : null;
  };
  let a = null, b = null;
  for (let i = lo - 1; i >= 0 && pos - N[i].t < 8; i--) if (is(N[i])) { a = chordAt(i, -1); break; }
  for (let i = lo; i < N.length && N[i].t - pos < 8; i++) if (is(N[i])) { b = chordAt(i, 1); break; }
  if (!a && !b) return null;
  if (!a) a = b; if (!b) b = a;
  const gap = b.t - a.t, glide = Math.min(0.16, gap * 0.55), k = gap > 0 ? Math.min(1, Math.max(0, (pos - (b.t - glide)) / glide)) : 0;
  return { n1: a.n, n2: b.n, k: k * k * (3 - 2 * k), ago: pos - a.t, v: a.v, gap };
}
