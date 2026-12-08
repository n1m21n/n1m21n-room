// The seed standard. Every generated thing (furniture item, room, unit, building, street, vehicle, person, biome) is
// kit + seed: the kit fixes what it is made of and its rules, the seed picks sizes, colours, finishes, layout.
// A child's seed = hash(parent seed, slot name), so one world seed reproduces everything and any level can be re-rolled
// alone (change 'room:2' and only that room changes). Pure functions, no three.js: usable in tests and workers.

// 32-bit FNV-1a over a string
export function hash32(str) {
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 0x01000193); }
  return h >>> 0;
}

// a child seed: stable for (parent, slot), independent across slots
export const childSeed = (seed, slot) => hash32(`${seed >>> 0}/${slot}`);

// a seed from anything a person might type ("alley-4", 1234, "beach")
export const toSeed = v => (typeof v === 'number' && Number.isFinite(v) ? v >>> 0 : hash32(String(v)));

// seeded random source (mulberry32) with the helpers every kit uses
export function rng(seed) {
  let a = toSeed(seed);
  const f = () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const r = {
    seed: toSeed(seed),
    f,
    range: (lo, hi) => lo + (hi - lo) * f(),
    // a value from [lo, hi], or a fixed number passed through
    span: v => (Array.isArray(v) ? v[0] + (v[1] - v[0]) * f() : v),
    int: (lo, hi) => lo + Math.floor(f() * (hi - lo + 1)),
    chance: p => f() < p,
    pick: arr => arr[Math.floor(f() * arr.length)],
    // [[item, weight], ...] or { item: weight }
    weighted(list) {
      const e = Array.isArray(list) ? list : Object.entries(list);
      let tot = 0; for (const [, w] of e) tot += w;
      let x = f() * tot;
      for (const [k, w] of e) { x -= w; if (x <= 0) return k; }
      return e[e.length - 1][0];
    },
    shuffle(arr) { const o = arr.slice(); for (let i = o.length - 1; i > 0; i--) { const j = Math.floor(f() * (i + 1)); [o[i], o[j]] = [o[j], o[i]]; } return o; },
    // small gaussian-ish jitter (sum of 3 uniforms), for organic offsets
    jitter: s => (f() + f() + f() - 1.5) * s * 0.8,
    child: slot => rng(childSeed(r.seed, slot)),
  };
  return r;
}

// quantise a sampled size so seeds give tidy numbers (2.43 -> 2.45 at 0.05)
export const snap = (v, q = 0.05) => Math.round(v / q) * q;
