// Time of day for every bed. hour (0..24) -> weights of night, dawn, day, dusk (smooth, they sum to 1).
// A layer's `tod` is four multipliers [night, dawn, day, dusk]; its level (or density) is their weighted sum.
const C = { night: 0, dawn: 6.5, day: 13, dusk: 19 };
export function weights(hour) {
  const h = ((hour % 24) + 24) % 24, keys = ['night', 'dawn', 'day', 'dusk'], p = [-5, 6.5, 13, 19, 24 + 6.5 - 12 + 5.5];   // anchors: night(-5..), dawn 6.5, day 13, dusk 19, night 24+...
  // piecewise cosine between the anchors night(23.5)->dawn(6.5)->day(13)->dusk(19)->night(23.5)
  const A = [[6.5, 'dawn'], [13, 'day'], [19, 'dusk'], [23.5, 'night'], [30.5, 'dawn']];
  const hh = h < 6.5 ? h + 24 : h;
  let i = 0; while (i < A.length - 2 && hh >= A[i + 1][0]) i++;
  const [a, an] = A[i], [b, bn] = A[i + 1], k = Math.min(1, Math.max(0, (hh - a) / (b - a))), s = (1 - Math.cos(k * Math.PI)) / 2;
  const w = { night: 0, dawn: 0, day: 0, dusk: 0 }; w[an] += 1 - s; w[bn] += s; return w;
}
export function mix(hour, m) { if (!m) return 1; const w = weights(hour); return w.night * m[0] + w.dawn * m[1] + w.day * m[2] + w.dusk * m[3]; }
