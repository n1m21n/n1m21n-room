// Mind-to-MIDI Algorithmic Mapper (Instrument-Agnostic):
// Maps the character's full multi-layer cognitive state into musical parameters & expressive MIDI transformations:
//   - Conscious (Global Workspace focus + active emotion) -> mode/scale, tempo, phrasing density
//   - Subconscious (Prefrontal GRU hidden state + Hippocampal sticky memory) -> harmonic color, motif contour, rubato
//   - Unconscious (Neuromodulators DA/HT/NE/CORT + live RPE + reward) -> velocity dynamics, articulation, spontaneity
// Output feeds directly into composer.js / sfx playSong for ANY instrument (piano, guitar, sax, flute, drums, ...).
import { clamp } from './rng.js';

const SCALES = {
  major:      [0, 2, 4, 5, 7, 9, 11],
  lydian:     [0, 2, 4, 6, 7, 9, 11], // dreamy, peaceful, curious, nature escape
  dorian:     [0, 2, 3, 5, 7, 9, 10], // nostalgic, reflective, hippocampal memory
  minor:      [0, 2, 3, 5, 7, 8, 10], // sad, low, heavy
  phrygian:   [0, 1, 3, 5, 7, 8, 10], // tense, anxious, stressed
  pentatonic: [0, 2, 4, 7, 9],        // serene, open, calm
};

function pickMode({ emotion, affect, workspace, inNature }) {
  if (inNature || workspace?.module === 'amygdala' && workspace?.focus === 'calm') return 'lydian';
  if (affect.stress > 0.58 || ['anxious', 'frustrated', 'alarm'].includes(emotion)) return 'phrygian';
  if (workspace?.module === 'hippocampus' || ['nostalgia', 'lonely', 'drowsy'].includes(emotion)) return 'dorian';
  if (affect.valence < 0.40 || ['sad', 'given_up', 'uneasy'].includes(emotion)) return 'minor';
  if (['calm', 'content', 'relieved', 'serene'].includes(emotion)) return 'pentatonic';
  if (['curious', 'awe', 'delighted', 'aesthetic_appreciation'].includes(emotion)) return 'lydian';
  return 'major';
}

// Compute a full live musical profile from the character's mind (conscious + subconscious + unconscious)
export function mindToMusicProfile(core) {
  const affect = core?.affect || { valence: 0.6, arousal: 0.5, stress: 0.2, energy: 0.7, dominance: 0.5 };
  const neuro = core?.neuro?.vars || { DA: 0.5, HT: 0.5, NE: 0.5, CORT: 0.25, OXY: 0.5, SLP: 0.3 };
  const emotion = core?.emotion?.current || 'neutral';
  const workspace = core?.workspace?.last || null;
  const recall = core?.memory?.lastRecall || null;
  const rpe = core?.reward?.lastRpe ?? 0;
  const inNature = core?.spatial?.zone === 'nature';
  const h = core?.brain?.hidden || [];

  // Subconscious GRU energy -> subtle organic drift in phrasing & harmonic tension
  let gruMean = 0, gruEnergy = 0;
  for (let i = 0; i < h.length; i++) { gruMean += h[i]; gruEnergy += h[i] * h[i]; }
  if (h.length) { gruMean /= h.length; gruEnergy = Math.sqrt(gruEnergy / h.length); }

  const mode = pickMode({ emotion, affect, workspace, inNature });
  // Spontaneity ("free will" improvisation): higher with dopamine, curiosity, positive RPE, and non-zero GRU energy
  const spontaneity = clamp(0.18 + 0.30 * (neuro.DA - 0.3) + 0.22 * clamp(rpe, -0.5, 1.0) + 0.20 * gruEnergy + (workspace?.module === 'curiosity' ? 0.15 : 0), 0.08, 0.85);
  // Rubato (micro-timing breath): stronger when calm, nostalgic, or recalling sticky memories
  const rubato = clamp(0.012 + 0.035 * (1 - affect.arousal) + (recall ? 0.020 * clamp(recall.stickiness, 0, 1) : 0), 0.008, 0.065);
  // Articulation (legato > 1 vs staccato < 1): stressed/high-NE plays sharper; calm/serotonin plays more legato
  const articulation = clamp(0.88 + 0.30 * (neuro.HT - 0.5) - 0.28 * (neuro.NE - 0.5) - 0.22 * affect.stress, 0.55, 1.25);
  // Velocity warmth & dynamics
  const velocityScale = clamp(0.70 + 0.35 * affect.energy + 0.18 * affect.arousal + 0.12 * clamp(rpe, -0.5, 0.5), 0.45, 1.15);
  // Sticky memory pitch color: deterministic tonic tint from recalled memory
  const memoryShift = recall ? Math.round((recall.valence - 0.5) * 4) : 0;

  // Emotion-mapped tempoScale blended smoothly across primary + secondary continuous emotions
  const baseOf = e => (['calm', 'content', 'relieved', 'drowsy', 'lonely', 'sad', 'nostalgia', 'serene'].includes(e) ? 0.66
    : ['joyful', 'excited', 'anxious', 'frustrated', 'alarm'].includes(e) ? 0.98 : 0.78);
  const blend = core?.emotionBlend ? core.emotionBlend() : [{ name: emotion, weight: 1 }];
  const emoBase = blend.reduce((s, b) => s + baseOf(b.name) * b.weight, 0);
  const tempoScale = clamp(emoBase + 0.22 * (affect.arousal - 0.5) - 0.14 * (1 - affect.energy), 0.58, 1.12);

  return {
    mode,
    scale: SCALES[mode],
    mood: {
      valence: clamp(affect.valence + 0.08 * gruMean, 0, 1),
      arousal: clamp(affect.arousal + 0.12 * (neuro.NE - 0.5), 0, 1),
      energy: clamp(affect.energy, 0, 1),
    },
    tempoScale: +tempoScale.toFixed(3),
    spontaneity: +spontaneity.toFixed(3),
    rubato: +rubato.toFixed(4),
    articulation: +articulation.toFixed(3),
    velocityScale: +velocityScale.toFixed(3),
    memoryShift,
    source: workspace?.module || 'subconscious',
    emotion,
  };
}

// Expressively transform a composed MIDI song { notes, length, bpm, key, mode } using the live mind profile
// Adds non-deterministic organic variation (rubato, dynamics, scale-quantized modal coloring, improvisational ornaments)
// while keeping harmony musical and instrument-agnostic.
export function expressMidiSong(song, profile, { liveFreeWill = true } = {}) {
  if (!song || !Array.isArray(song.notes) || !profile) return song;
  const scale = profile.scale || SCALES.major;
  const key = (song.key ?? 60) % 12;
  const snapToScale = n => {
    const pc = ((n - key) % 12 + 12) % 12;
    let best = scale[0], bd = 99;
    for (const s of scale) { const d = Math.min(Math.abs(s - pc), 12 - Math.abs(s - pc)); if (d < bd) { bd = d; best = s; } }
    return n + (best - pc);
  };

  // Seeded or live free-will micro-PRNG (liveFreeWill mixes real entropy so no two performances are identical)
  let s = (liveFreeWill ? (Date.now() ^ Math.floor(Math.random() * 1e9)) : 2026) >>> 0;
  const rand = () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

  const notes = [];
  const tMul = 1 / clamp(profile.tempoScale ?? 0.80, 0.55, 1.15); // >1 stretches time -> slower tempo & longer notes
  const barSec = (60 / ((song.bpm || 80) * (profile.tempoScale ?? 0.80))) * 4;
  // Color extensions by mode: lydian -> maj7/#11, dorian -> m9/sus2, phrygian -> b9 tension
  const colorIntervals = profile.mode === 'lydian' ? [11, 14] : profile.mode === 'dorian' ? [10, 14] : profile.mode === 'phrygian' ? [1, 10] : [7, 12];
  const sparse = (profile.tempoScale ?? 0.80) < 0.82 || profile.mood.energy < 0.45 || profile.emotion === 'lonely' || profile.emotion === 'drowsy';
  let lastHandT = { L: -9, R: -9 };

  for (let idx = 0; idx < song.notes.length; idx++) {
    const ev = song.notes[idx];
    const isDrum = ev.i === 'drums';
    const scaledT = ev.t * tMul;
    const scaledD = ev.d * tMul;
    const hand = ev.h === 'L' ? 'L' : 'R';
    // Prevent manic fast hand-flailing: enforce minimum musical spacing per hand when playing calmly
    const minGap = sparse ? 0.28 : 0.16;
    if (!isDrum && scaledT - lastHandT[hand] < minGap && ev.v < 0.65) continue;
    if (!isDrum && sparse && ev.h === 'L' && ev.v < 0.48 && rand() < 0.42) continue;

    // 4-bar breathing phrase dynamic arc (crescendo -> peak -> decrescendo)
    const phrasePhase = ((scaledT / (barSec * 4)) % 1 + 1) % 1;
    const phraseArc = 0.86 + 0.28 * Math.sin(phrasePhase * Math.PI);
    const jitter = (rand() - 0.5) * 2 * profile.rubato;
    const swell = phraseArc * (1 + 0.08 * Math.sin(scaledT * 0.6 + idx * 0.1) * (0.5 + profile.spontaneity));
    let n = ev.n;
    if (!isDrum && profile.mode !== 'major' && profile.mode !== 'minor' && rand() < 0.35 + 0.4 * profile.spontaneity) {
      n = clamp(snapToScale(n), 36, 96);
    }
    const v = clamp(ev.v * profile.velocityScale * swell * (0.93 + 0.14 * rand()), 0.08, 1.0);
    const d = isDrum ? scaledD : Math.max(0.14, scaledD * profile.articulation);
    const t = Math.max(0, scaledT + jitter);
    lastHandT[hand] = t;
    notes.push({ ...ev, t: +t.toFixed(4), d: +d.toFixed(4), n, v: +v.toFixed(3) });

    // Harmonic color voicing (add9 / maj7 / m9 / b9 resonance on long downbeat chords)
    if (!isDrum && ev.h === 'L' && d >= 0.9 && rand() < 0.20 + 0.20 * profile.spontaneity) {
      const ext = colorIntervals[Math.floor(rand() * colorIntervals.length)];
      const extN = clamp(snapToScale(n + ext), 42, 88);
      notes.push({
        ...ev,
        t: +(t + 0.03 + 0.02 * rand()).toFixed(4),
        d: +(d * 0.90).toFixed(4),
        n: extN,
        v: +(v * 0.60).toFixed(3),
      });
    }

    // Gentle improvisational passing note only on spacious melodic notes
    if (!isDrum && ev.h !== 'L' && d >= 0.75 && rand() < profile.spontaneity * 0.12) {
      const step = rand() < 0.5 ? 2 : -2;
      const ornN = clamp(snapToScale(n + step), 40, 94);
      notes.push({
        ...ev,
        t: +(t + d * 0.64).toFixed(4),
        d: +(d * 0.34).toFixed(4),
        n: ornN,
        v: +(v * 0.70).toFixed(3),
      });
    }
  }
  notes.sort((a, b) => a.t - b.t);
  return { ...song, notes, length: +((song.length || 120) * tMul).toFixed(2), bpm: Math.round((song.bpm || 80) * (profile.tempoScale ?? 0.80)), mode: profile.mode, mind: profile };
}
