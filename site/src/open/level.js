// Plan 37 C1: takes of one sound at one loudness. The loudest 0.4 s of a decoded take (RMS, dBFS), and the trim (in gain)
// that brings it to the mean of its sound's takes, never more than 12 dB down or 6 up (a take that is only a tail is left).
export const WIN_S = 0.4, TRIM = { down: -12, up: 6 };
export function loudest(data, rate, win = WIN_S) {
  const n = Math.max(1, Math.min(data.length, Math.round(win * rate))), hop = Math.max(1, n >> 2);
  let e = 0; for (let i = 0; i < n; i++) e += data[i] * data[i];
  let best = e;
  for (let i = hop; i + n <= data.length; i += hop) {      // a running sum: each hop drops hop samples and adds hop
    for (let k = 0; k < hop; k++) { const a = data[i - hop + k], b = data[i + n - hop + k]; e += b * b - a * a; }
    if (e > best) best = e;
  }
  return 10 * Math.log10(Math.max(1e-12, best / n));
}
export const trimOf = (db, all) => { const m = all.reduce((s, x) => s + x, 0) / all.length; return Math.min(TRIM.up, Math.max(TRIM.down, m - db)); };
export const gainOf = dB => Math.pow(10, dB / 20);
// Plan 37 C2: one loudness table. Where a sound is meant to sit, in dB over the street bed, and the gain its callers
// have always used for it (a call's own gain is a share of that: a far step is quieter than a near one).
export const BED = -34;   // LUFS the street bed sits at when the town is awake
export const TARGET = { step: 2, cloth: 0, doorOpen: 5, doorShut: 5, bump: 5 }, NOMINAL = { step: 0.35, cloth: 0.4, doorOpen: 0.5, doorShut: 0.35, bump: 0.5 };
// the gain for take `n` of loudness `db` (its loudest 0.4 s) called with `gain`: loudness at the table's target when the caller's gain is its nominal
export const tableGain = (n, db, gain) => TARGET[n] == null ? gain : gain / NOMINAL[n] * gainOf(BED + TARGET[n] - db);
