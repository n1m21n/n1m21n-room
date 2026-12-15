// Plan 36 L4: bodies with rhythm. A person between actions is never still: they breathe, their weight moves from foot to
// foot, their spine carries a small wave up from the hips when they walk, and they blink. How fast and how much comes
// only from what the sim says about them (agents rule, plan 28): energy (the motive, 0 spent .. 1 rested), stress and
// valence (the mind's mood), and exertion (how hard they have just moved, eased back over half a minute). Nothing is
// set per character; the seed only sets where in each cycle a person starts, so no two people breathe in step.
// Pure: no three.js (tests/look-pass.mjs L4 runs 100 of them for 60 s).
export const BREATH_REST = 12;     // [P: adult resting breath, 12-20 a minute; the calm end]
export const BREATH_HARD = 30;     // [P: breathing just after a hard effort, about 30 a minute] (plan 36 L4)
export const BREATH_STRESS = 6;    // [S] breaths a minute stress adds at its worst
export const EXERT_TAU = 25;       // [S] seconds for the breath to come back down after an effort
export const SWAY_GAP = [4, 9];    // [S] plan 36 L4: seconds between weight shifts, a calm body slow, a restless one quick
export const BLINK_GAP = [2, 10];  // [S] plan 36 L4: seconds between blinks, tired shorter
export const OWN_RATE = 0.08;     // [P: resting breath differs person to person, about 12-20 a minute] +- share of rate from the seed
export const BLINK_LEN = 0.12;     // [P: a blink lasts 100-150 ms]

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const h01 = (s, k) => { let x = (s ^ Math.imul(k + 1, 0x9E3779B1)) >>> 0; x = Math.imul(x ^ (x >>> 16), 0x85EBCA6B) >>> 0; x = Math.imul(x ^ (x >>> 13), 0xC2B2AE35) >>> 0; return ((x ^ (x >>> 16)) >>> 0) / 4294967296; };

// the targets for a mind in this state. m: { energy 0..1, stress 0..1, valence -1..1, exert 0..1 }
export function rhythmOf(m = {}) {
  const energy = clamp(m.energy ?? 0.7, 0, 1), stress = clamp(m.stress ?? 0.2, 0, 1), val = clamp(m.valence ?? 0, -1, 1), ex = clamp(m.exert ?? 0, 0, 1);
  const perMin = BREATH_REST + BREATH_STRESS * stress + (BREATH_HARD - BREATH_REST) * ex;
  return {
    breathHz: perMin / 60,
    breathAmp: 0.012 + 0.02 * ex + 0.004 * stress,                // radians of chest lift: a run heaves, a calm breath barely shows
    swayGap: SWAY_GAP[1] - (SWAY_GAP[1] - SWAY_GAP[0]) * clamp(0.7 * stress + 0.3 * (1 - energy), 0, 1),
    swayAmp: 0.05 * (0.7 + 0.6 * (1 - energy)),                   // a tired body leans its weight further onto one leg
    wave: 0.035 * (1 + 0.5 * val),                                 // a loose, happy walk rolls up the spine; a sad one is stiff
    slump: 0.08 * clamp(-val, 0, 1) + 0.05 * (1 - energy),         // and bent forward
    blinkGap: BLINK_GAP[0] + (BLINK_GAP[1] - BLINK_GAP[0]) * clamp(energy * (1 - 0.5 * stress), 0, 1),
  };
}

// one body's clock: integrates the phases so a change of rate never jumps the pose
export function makeBodyClock(seed = 1, m = null) {
  const s = seed >>> 0;
  const st = { breath: h01(s, 1) * Math.PI * 2, sway: h01(s, 2) * Math.PI * 2, blinkIn: 0.5 + h01(s, 3) * 3, own: 1 + OWN_RATE * (2 * h01(s, 4) - 1), blinkLeft: 0, exert: 0, R: rhythmOf(m || {}), feel: m || {} };
  const out = { breath: 0, sway: 0, wave: st.R.wave, slump: st.R.slump, blink: 0 };
  return {
    out, st,
    set feel(m) { st.feel = m || {}; },
    // dt s; speed m/s the body moves at (an effort raises the breath, then it eases back)
    step(dt, speed = 0) {
      if (!(dt > 0)) return out;
      const want = clamp((speed - 1.6) / 3.5, 0, 1);              // [S] a stroll is no effort, a run (5 m/s) is a full one
      st.exert = want > st.exert ? st.exert + (want - st.exert) * (1 - Math.exp(-dt / 4)) : st.exert * Math.exp(-dt / EXERT_TAU);
      const T = rhythmOf({ ...st.feel, exert: Math.max(st.exert, st.feel.exert || 0) }), k = 1 - Math.exp(-dt / 3);
      for (const key of Object.keys(T)) st.R[key] += (T[key] - st.R[key]) * k;
      st.breath += dt * st.R.breathHz * st.own * Math.PI * 2;
      st.sway += dt * Math.PI / st.R.swayGap;                     // a full shift there and back is two gaps
      // breath: a quicker in than out (the out-breath is passive), from 0 to 1
      const b = (Math.sin(st.breath) + 1) / 2; out.breath = st.R.breathAmp * (b * b * (3 - 2 * b) * 2 - 1);
      out.sway = st.R.swayAmp * Math.tanh(Math.sin(st.sway) * 3);
      out.wave = st.R.wave; out.slump = st.R.slump;
      st.blinkIn -= dt; st.blinkLeft -= dt;
      if (st.blinkIn <= 0) { st.blinkLeft = BLINK_LEN; st.blinkIn = st.R.blinkGap * (0.6 + 0.8 * h01(s, Math.floor(st.breath * 7))); }
      out.blink = st.blinkLeft > 0 ? 1 : 0;
      return out;
    },
  };
}

// the spine wave on a walk: hips, spine, chest, neck, head each a little later than the one below (radians of lag)
export const WAVE_LAG = [0, 0.55, 1.1, 1.6, 2.1];
export const waveAt = (ph, amp, i) => amp * Math.sin(ph * 2 - WAVE_LAG[i]);   // twice a stride: once per footfall
