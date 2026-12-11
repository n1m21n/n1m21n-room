// Procedural layers: small additive body-frame rotations on top of whatever is playing (a clip, an act, the walk), so one
// walk or one wave reads differently when he is tired, sad or buzzing. Driven by a continuous affect point, never by presets,
// so every value in between works and a change of mood eases in (no pop).
//   const L = makeLayers();  L.set({ valence, arousal, fatigue, exertion });  each frame: L.step(dt); L.apply(man, t, weight)
// Body frame (see clips.js): x pitch forward, y turn to his left, z roll to his left. Breath phase is integrated, so a change
// of rate never jumps.
import { addBodyDelta } from './clips.js';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const ease = (cur, tgt, dt, tau) => cur + (tgt - cur) * (1 - Math.exp(-dt / tau));

export const LAYER_BONES = ['hips', 'spine', 'chest', 'neck', 'head', 'shoulderL', 'shoulderR', 'upperarmL', 'upperarmR'];

export function makeLayers() {
  const s = { valence: 0.7, arousal: 0.5, fatigue: 0.1, exertion: 0 };       // current (smoothed)
  const g = { valence: 0.7, arousal: 0.5, fatigue: 0.1, exertion: 0 };       // target
  let phase = 0, hz = 0.27;
  return {
    state: s,
    set(o) { for (const k of Object.keys(g)) if (o[k] !== undefined) g[k] = clamp(o[k], 0, 1); },
    step(dt) {
      dt = Math.min(dt, 0.1);
      for (const k of Object.keys(g)) s[k] = ease(s[k], g[k], dt, 1.2);       // 1.2 s time constant: a mood shift is felt, never seen as a jump
      const tgtHz = 0.2 + 0.1 * s.arousal + 0.45 * s.exertion;               // 12 -> 18 breaths/min at rest, ~40 hard out of breath
      hz = ease(hz, tgtHz, dt, 0.8); phase += hz * dt * Math.PI * 2;
    },
    // deltas for the current state (radians per bone, body frame) at time-independent phase; exposed for tests
    deltas() {
      const low = 0.5 - s.valence, tired = s.fatigue, br = Math.sin(phase), depth = 0.012 + 0.03 * s.exertion + 0.008 * s.arousal;
      const slump = clamp(low, -0.5, 0.5) * 0.5 + tired * 0.25 - s.arousal * 0.05;   // + = forward / down
      return {
        hips:      [-slump * 0.12, 0, 0],
        spine:     [slump * 0.35 + br * depth * 0.5, 0, 0],
        chest:     [slump * 0.45 - br * depth * 0.9, 0, 0],                       // ribs open as the spine straightens a hair
        neck:      [slump * 0.35 - br * depth * 0.2, 0, 0],
        head:      [slump * 0.3 + (s.valence > 0.75 ? -0.04 * (s.valence - 0.75) * 4 : 0), 0, 0],
        shoulderL: [0, 0, -slump * 0.2 + br * depth * 1.4 + s.arousal * 0.02],     // low mood droops, breath lifts, tension raises
        shoulderR: [0, 0, slump * 0.2 - br * depth * 1.4 - s.arousal * 0.02],
        upperarmL: [slump * 0.08, 0, -0.02 * s.fatigue],
        upperarmR: [slump * 0.08, 0, 0.02 * s.fatigue],
      };
    },
    apply(man, t, weight = 1) {
      if (weight <= 0) return;
      const d = this.deltas();
      for (const n of LAYER_BONES) addBodyDelta(man, n, d[n][0], d[n][1], d[n][2], weight);
    },
  };
}
