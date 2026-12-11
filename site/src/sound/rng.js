// Seeded randomness and "never the same twice running" choosers for the resampling engine (research/open-world/sound-resample.md).
// Everything the sound language decides goes through one seeded generator, so a seed renders the same town on every machine
// and the tests can replay a scene exactly.

export function rng(seed = 1) {
  let a = (seed >>> 0) || 1;
  return function () { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
export const between = (r, a, b) => a + r() * (b - a);
export const gauss = r => { let u = 0; for (let i = 0; i < 4; i++) u += r(); return (u - 2) * 1.7320508; };   // about N(0,1), bounded
export const semis = s => Math.pow(2, s / 12);
export const db = x => Math.pow(10, x / 20);

// A shuffle bag that remembers: every item comes out once per round, and the first picks of a new round never repeat
// the last `memory` picks of the old one. With n items and memory < n no item can come out twice running.
export function deck(r, n, memory = 1) {
  let bag = [], last = [];
  const refill = () => { bag = Array.from({ length: n }, (_, i) => i); for (let i = n - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [bag[i], bag[j]] = [bag[j], bag[i]]; }
    const m = Math.min(memory, n - 1); if (m > 0) { const keep = bag.filter(i => !last.includes(i)), skip = bag.filter(i => last.includes(i)); bag = [...skip, ...keep]; for (let i = bag.length - 1; i > skip.length; i--) { const j = skip.length + Math.floor(r() * (i - skip.length + 1)); [bag[i], bag[j]] = [bag[j], bag[i]]; } } };
  return { next() { if (!bag.length) refill(); const v = bag.pop(); last.push(v); if (last.length > Math.max(1, memory)) last.shift(); return v; }, n };
}
// weighted pick that avoids the last `memory` results (keeps a list per chooser)
export function chooser(r, memory = 2) {
  const hist = [];
  return (items, weight = () => 1) => {
    let pool = items.filter(it => !hist.includes(it)); if (!pool.length) pool = items.slice();
    let tot = 0; const w = pool.map(it => { const x = Math.max(0, weight(it)); tot += x; return x; });
    let k = r() * tot, pick = pool[pool.length - 1]; for (let i = 0; i < pool.length; i++) { k -= w[i]; if (k <= 0) { pick = pool[i]; break; } }
    hist.push(pick); if (hist.length > memory) hist.shift(); return pick;
  };
}
// a slow wandering value in [-1, 1] (Ornstein-Uhlenbeck): the "scene" of a bed drifting, never looping
export function wander(r, tau = 8) {
  let v = 0, t = 0;
  return time => { const dt = Math.max(0, time - t); t = time; const k = Math.exp(-dt / tau); v = v * k + gauss(r) * Math.sqrt(1 - k * k) * 0.8; v = Math.max(-1, Math.min(1, v)); return v; };
}
