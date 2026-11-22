// The note engine: one seeded composer for every instrument in the room. Same seed, same piece, on every visitor's screen.
// It writes a 2-3 minute piece in a small classical form (A A' B A C A coda, 8-bar phrases that end on half and full
// cadences) over a functional-harmony Markov chain; the tune's steps and rhythms are drawn from statistics learned from
// the 94 reference pieces in /media/midi (tools/instruments/learn.mjs -> data/style.gen.js), with chord tones on strong
// beats. Only the part-writing changes per instrument: piano (melody over Alberti / arpeggio / block left hand), guitar
// (fingerpicked bass + treble with the tune on top), sax and flute (one breathing line over a soft piano bed) and drums
// (grooves from Infinite's Drum Sequencer, data/grooves.gen.js). Output plugs straight into sfx playSong:
//   { notes: [{ t, d, n, v, i, h }], length, bpm, key, mode }   t, d in seconds; n midi (drums: lane index); i instrument; h hand / part
import { STYLE } from './data/style.gen.js';

// strum patterns on the eighths (D down, U up, 0 a missed stroke - the arm still swings): calm, easy, driving, waltz
const STRUM = [['D', 0, 0, 0, 'D', 0, 'D', 'U'], ['D', 0, 'D', 'U', 0, 'U', 'D', 'U'], ['D', 'U', 'D', 'U', 'D', 'U', 'D', 'U'], ['D', 0, 'D', 'U', 'D', 'U']];
export const RANGE = { piano: [36, 96], guitar: [40, 79], sax: [49, 82], flute: [60, 96] };
const MAJOR = [0, 2, 4, 5, 7, 9, 11], MINOR = [0, 2, 3, 5, 7, 8, 10];
// degree -> next degree weights (0 = I ... 6 = vii); tonic -> predominant -> dominant -> tonic, with a little colour
const NEXT = [
  [0.05, 0.12, 0.06, 0.28, 0.2, 0.24, 0.05],
  [0.04, 0.02, 0.02, 0.1, 0.62, 0.05, 0.15],
  [0.05, 0.05, 0.02, 0.38, 0.1, 0.4, 0],
  [0.22, 0.18, 0.02, 0.03, 0.45, 0.05, 0.05],
  [0.62, 0.02, 0.04, 0.06, 0.04, 0.22, 0],
  [0.06, 0.32, 0.06, 0.36, 0.18, 0.02, 0],
  [0.7, 0, 0.15, 0, 0.1, 0.05, 0],
];

export function rng(seed) {                                       // mulberry32
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
export function hashSeed(s) { let h = 2166136261; for (const c of String(s)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; }
const pick = (r, w) => { let s = 0; for (const x of w) s += x; let u = r() * s; for (let i = 0; i < w.length; i++) if ((u -= w[i]) <= 0) return i; return w.length - 1; };
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

// mood {valence, arousal, energy} in 0..1 (MIDI_PIECES[id].target); inst piano | guitar | sax | flute | drums
export function compose({ seed = 1, mood = {}, inst = 'piano', minutes = 2.5 } = {}) {
  if (inst === 'drums') return drums({ seed, mood, minutes });
  const r = rng(seed), val = mood.valence ?? 0.5, aro = mood.arousal ?? 0.5, en = mood.energy ?? 0.5;
  const minor = r() < 0.15 + 0.7 * (1 - val), scale = minor ? MINOR : MAJOR;
  const wind = inst === 'sax' || inst === 'flute';
  const bpm = Math.round((wind ? 66 : inst === 'guitar' ? 72 : 64) + aro * 46 + (r() - 0.5) * 8), beat = 60 / bpm;
  const meter = aro < 0.4 && r() < 0.35 ? 3 : 4, bar = meter * beat;
  const [lo, hi] = RANGE[inst];
  const tonic = 60 + Math.floor(r() * 12) - 5;                    // key centre near middle C
  const pc = d => tonic + scale[((d % 7) + 7) % 7] + 12 * Math.floor(d / 7);   // scale degree -> midi (degree 0 = tonic)
  const triad = (deg, sev) => { const t = [deg, deg + 2, deg + 4]; if (sev) t.push(deg + 6); return t.map(pc).map((n, i) => (minor && deg % 7 === 4 && i === 1 ? n + 1 : n)); };  // minor: raised leading tone on V

  // form: 8-bar sections until 2-3 minutes
  const secLen = 8 * bar, want = clamp(minutes * 60, 120, 180);
  const FORMS = { 3: "A B A", 4: "A A' B A", 5: "A B A C A", 6: "A A' B A C A", 7: "A A' B A C B' A", 8: "A A' B A C A B' A" };
  const form = FORMS[clamp(Math.round((want - 2 * bar) / secLen), 3, 8)].split(' ');
  // harmony per section letter (A' and B' reuse with a changed ending)
  const prog = {};
  const phrase = () => {
    const c = [0]; let d = 0;
    for (let b = 1; b < 8; b++) {
      if (b === 3) d = 4;                                           // half cadence on bar 4
      else if (b === 6) d = r() < 0.5 ? 1 : 3;                      // predominant before the close
      else if (b === 7) d = 4;
      else d = pick(r, NEXT[d]);
      c.push(d);
    }
    return c;
  };
  const melodies = {};
  const notes = [];
  const add = (t, d, n, v, h, i = inst) => notes.push({ t: +t.toFixed(4), d: +d.toFixed(4), n, v: +clamp(v, 0.05, 1).toFixed(3), i, h });
  const melLo = wind ? lo + 2 : inst === 'guitar' ? 55 : 62, melHi = wind ? hi - 3 : inst === 'guitar' ? hi - 2 : 86;
  const densBoost = 0.6 + 0.9 * aro;                                // notes per beat scales with arousal

  function melody(chords, last) {
    const ev = []; let n = clamp(pc(7 + 2 * Math.floor(r() * 3)), melLo, melHi), prevIv = 0;
    for (let b = 0; b < 8; b++) {
      const ch = triad(chords[b]).map(x => ((x % 12) + 12) % 12);
      let x = 0;
      const final = b === 7 && last, longEnd = b === 3 || b === 7;
      while (x < meter - 1e-6) {
        let dur;
        if (final) dur = meter - x;
        else if (longEnd && x >= meter - 2) dur = meter - x;        // phrase ends breathe on a long note
        else { const i = pick(r, STYLE.dur.map((p, k) => p * (STYLE.durs[k] < 0.5 ? densBoost : STYLE.durs[k] >= 2 ? 1 / densBoost : 1))); dur = STYLE.durs[i]; if (wind && dur < 0.5) dur = 0.5; }
        dur = Math.min(dur, meter - x);
        const row = STYLE.interval[clamp(prevIv, -12, 12) + STYLE.IV];
        let iv = pick(r, row) - STYLE.IV;
        if (Math.abs(iv) > 7 && r() < 0.6) iv = Math.sign(iv) * (1 + Math.floor(r() * 3));
        let m = n + iv;
        if (m > melHi || m < melLo) m = n - iv;                   // turn back at the edge
        m = clamp(m, melLo, melHi);
        const strong = Math.abs(x - Math.round(x)) < 1e-6 && (x === 0 || (meter === 4 && x === 2));
        const pcs = strong || final ? ch : scale.map(s => (tonic + s) % 12);
        m = snap(m, final ? [tonic % 12] : pcs);
        const rest = !final && !strong && r() < (wind ? 0.08 : 0.04);
        if (!rest) ev.push({ b, x, dur, n: m, strong });
        prevIv = m - n; n = m; x += dur;
      }
    }
    return ev;
  }
  // a guitar chord shape: root low (E2..E3), then fifth, octave, third, fifth, octave up the strings (top at most G4)
  function voicing(ch) {
    let root = ch[0]; while (root > 52) root -= 12; while (root < 40) root += 12;
    const pcs = ch.map(n => ((n % 12) + 12) % 12), out = [root];
    for (const step of [7, 12, 16, 19, 24]) { const n = snap(root + step, pcs); if (n > out[out.length - 1] && n <= 67) out.push(n); }
    return out;
  }
  // one strum: strings struck 12 ms apart, low to high going down, high to low (top four only, softer) coming up
  function strum(t, vo, up, v, d = beat * 1.1, gap = 0.012) {
    const ss = up ? vo.slice(-4).reverse() : vo;
    ss.forEach((n, k) => { add(t + k * gap, d - k * gap, n, v * (up ? 0.85 : 1) * (1 - k * 0.04), 'S'); notes[notes.length - 1].u = up ? 1 : 0; });
  }
  function snap(m, pcs) {
    for (let k = 0; k < 7; k++) for (const s of [m + k, m - k]) if (pcs.includes(((s % 12) + 12) % 12)) return s;
    return m;
  }

  let t0 = beat * (meter === 3 ? 1 : 0.5);                        // a breath before the first note
  form.forEach((sec, si) => {
    const base = sec[0], last = si === form.length - 1;
    if (!prog[base]) prog[base] = phrase();
    let chords = prog[base];
    if (sec.endsWith("'")) { chords = [...chords]; chords[5] = pick(r, NEXT[chords[4]]); }
    if (last) chords = [...chords.slice(0, 6), 4, 0];
    const key = sec + (last ? '!' : '');
    if (!melodies[key]) {
      if (sec.endsWith("'") && melodies[base]) {                   // the answer: same first half, a new second half
        const fresh = melody(chords, true);
        melodies[key] = melodies[base].filter(e => e.b < 4).concat(fresh.filter(e => e.b >= 4));
      } else if (last && melodies[base]) {
        const fresh = melody(chords, true);
        melodies[key] = melodies[base].filter(e => e.b < 6).concat(fresh.filter(e => e.b >= 6));
      } else melodies[key] = melody(chords, sec !== 'B' && sec !== 'C');
    }
    const lift = sec[0] === 'B' ? 0.08 : sec[0] === 'C' ? 0.14 : 0;
    const dyn = 0.5 + 0.3 * en + lift;
    // tune
    for (const e of melodies[key]) {
      const arch = Math.sin(Math.PI * (e.b * meter + e.x) / (8 * meter));
      const t = t0 + e.b * bar + e.x * beat, d = e.dur * beat * (wind ? 0.92 : 0.98);
      add(t + (r() - 0.5) * 0.012, d, e.n, dyn + 0.14 * arch + (e.strong ? 0.06 : -0.03) + (r() - 0.5) * 0.06, 'R');
    }
    // accompaniment
    for (let b = 0; b < 8; b++) {
      const deg = chords[b], ch = triad(deg, r() < 0.25 && deg % 7 !== 0), bt = t0 + b * bar, v = dyn * 0.62;
      if (inst === 'piano' || wind) {
        const pi = wind ? 'piano' : inst, vv = wind ? v * 0.55 : v;
        let root = ch[0]; while (root > 52) root -= 12; while (root < 36) root += 12;
        const up = ch.slice(1).map(n => { while (n <= root) n += 12; while (n > root + 19) n -= 12; return n; });
        const style = wind ? 'pad' : aro < 0.35 ? 'block' : aro < 0.62 ? 'arp' : 'alberti';
        if (style === 'pad' || style === 'block') {
          add(bt, bar * 0.98, root, vv * 1.05, 'L', pi);
          for (const n of up) add(bt + 0.01, bar * 0.95, n, vv * 0.8, 'L', pi);
          if (style === 'block' && meter === 4) for (const n of up) add(bt + 2 * beat, 2 * beat * 0.95, n, vv * 0.7, 'L', pi);
        } else {
          const pat = style === 'arp' ? [root, root + 7, up[0] + 12 > root + 24 ? up[0] : up[0] + 12, root + 7] : [root, up[1] ?? up[0], up[0], up[1] ?? up[0]];
          const steps = meter * 2;
          for (let k = 0; k < steps; k++) add(bt + k * beat / 2, k === 0 ? bar * 0.9 : beat * 0.55, pat[k % pat.length], vv * (k === 0 ? 1 : k % 2 ? 0.7 : 0.82), 'L', pi);
        }
      } else if (inst === 'guitar') {                               // strumming: a six-string chord swept down or up on the eighths
        const vo = voicing(ch), pat = STRUM[meter === 3 ? 3 : aro < 0.3 ? 0 : aro < 0.6 ? 1 : 2];
        pat.forEach((s, k) => { if (s) strum(bt + k * beat / 2, vo, s === 'U', v * (k === 0 ? 1.05 : s === 'U' ? 0.62 : 0.85) * (sec[0] === 'A' ? 1 : 1.08)); });
      }
    }
    t0 += secLen;
  });
  // coda: the tonic chord, held and let ring
  const end = t0;
  const fin = triad(0).map(n => clamp(n, lo, hi));
  if (inst === 'guitar') strum(end, voicing(triad(0)), false, 0.6, bar * 1.6, 0.045);       // one slow last strum, let ring
  else { add(end, bar * 1.8, fin[0] - 12, 0.45, 'L', wind ? 'piano' : inst); fin.slice(1).forEach(n => add(end + 0.02, bar * 1.8, n, 0.4, 'L', wind ? 'piano' : inst)); }
  notes.sort((a, b) => a.t - b.t);
  return { notes, length: +(end + bar * 2).toFixed(3), bpm, beat, meter, key: tonic % 12, mode: minor ? 'minor' : 'major', form };
}

// drums: a groove from Infinite's Drum Sequencer library near the mood's tempo; A parts in A sections, B parts in B / C,
// and the fill part over the last bar of each section
const CELL = { X: 1, x: 0.75, o: 0.4 };
let GROOVES = null;
export async function loadGrooves() { if (!GROOVES) GROOVES = (await import('./data/grooves.gen.js')).GROOVES; return GROOVES; }
function drums({ seed, mood, minutes }) {
  if (!GROOVES) return null;                                      // call loadGrooves() first
  const r = rng(seed), aro = mood.arousal ?? 0.5, en = mood.energy ?? 0.5;
  const want = 78 + aro * 50;
  const fit = GROOVES.map(g => (g.parts.every(p => Math.abs(p.steps * g.beat % 4) < 1e-6) ? 1 : 0) / (1 + Math.abs(g.bpm - want) / 8) ** 2);   // whole 4/4 bars only
  const g = GROOVES[pick(r, fit)];
  const bpm = g.bpm, stepS = 60 / bpm * g.beat;
  const pA = g.parts[0], pB = g.parts[1] || pA, pF = g.parts[2] || pB;
  const barSteps = Math.round(4 / g.beat), bar = barSteps * stepS;
  const form = ['A', 'A', 'B', 'A', 'C', 'A', 'B', 'A'];
  const secBars = 8, nSec = clamp(Math.round(clamp(minutes * 60, 120, 180) / (secBars * bar)), 3, form.length);
  const notes = [];
  let t0 = 0;
  for (let si = 0; si < nSec; si++) {
    const sec = si === nSec - 1 ? 'A' : form[si], main = sec === 'A' ? pA : pB, dyn = 0.62 + 0.25 * en + (sec === 'C' ? 0.08 : 0);
    for (let s = 0; s < secBars * barSteps; s++) {
      const fillFrom = secBars * barSteps - pF.steps;
      const part = s >= fillFrom && si < nSec - 1 ? pF : main, k = s >= fillFrom && si < nSec - 1 ? s - fillFrom : s % main.steps;
      const sw = k % 2 ? g.swing * stepS * 0.5 : 0;
      part.lanes.forEach((lane, li) => {
        const c = lane[k % (lane.length || 1)]; if (!c || !CELL[c]) return;
        notes.push({ t: +(t0 + s * stepS + sw + (r() - 0.5) * 0.006).toFixed(4), d: stepS, n: li, v: +clamp(CELL[c] * dyn + (r() - 0.5) * 0.08, 0.05, 1).toFixed(3), i: 'drums', h: li });
      });
    }
    t0 += secBars * bar;
  }
  notes.push({ t: +t0.toFixed(4), d: 1, n: 0, v: 0.9, i: 'drums', h: 0 }, { t: +t0.toFixed(4), d: 1, n: 3, v: 0.7, i: 'drums', h: 3 });
  notes.sort((a, b) => a.t - b.t);
  return { notes, length: +(t0 + 1.5).toFixed(3), bpm, beat: 60 / bpm, meter: 4, groove: g.name, cat: g.cat };
}
