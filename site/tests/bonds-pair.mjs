// Two out together are planned side by side on the town's walk: the same spot along the road, the same way, a hand's gap
// between their bodies (no overlap), both on the pavement.
//   node tests/bonds-pair.mjs
const ctx = new Proxy({}, { get: (t, k) => typeof k === 'string' && /^[a-z]/.test(k) ? (t[k] ??= function () { return { addColorStop() {}, width: 10, data: new Uint8ClampedArray(4) }; }) : undefined, set: () => true });
globalThis.document = { createElement: () => ({ width: 0, height: 0, getContext: () => ctx, style: {} }) };
globalThis.location = { search: '' };
const { planPeople, PAIR } = await import('../src/world/pedestrians.js');
const BODY = 0.25;   // townlife.js: a walker's half width
let pairs = 0, bad = 0, apart = 0;
for (let s = 1; s <= 200; s++) {
  const road = [6, 7, 9, 12][s % 4], st = { seed: s * 7919, L: 80, road, front: road / 2 + 2, kind: 'street', items: [], crossing: null };
  const faces = Array.from({ length: 12 }, (_, i) => ({ seed: s * 1000 + i + 1, pid: i, act: 'out walking', hh: i >> 1 }));
  const P = planPeople(st, { walkers: 12, faces: () => faces }).filter(d => d.kind === 'walk');
  for (let i = 0; i < 12; i += 2) {
    const a = P[i], b = P[i + 1];
    if (a.mate !== b.seed) { apart++; continue; }
    pairs++;
    const gap = Math.abs(a.z - b.z);
    if (a.x !== b.x || a.dir !== b.dir || gap < 2 * BODY || gap > PAIR.gap + 0.01) bad++;
  }
}
console.log(`${pairs} pairs side by side, ${apart} one behind the other (walk too narrow), ${bad} wrong`);
console.log(bad || !pairs ? 'FAIL' : 'PASS'); process.exit(bad || !pairs ? 1 : 0);
