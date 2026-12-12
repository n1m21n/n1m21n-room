// Fit a small tone-shaping EQ (src/sound/eq.js) for each room whose spectral balance is far from the real recording of a similar place.
//   node tests/sound/fit-eq.mjs [--limit=10]     reads the cached audit (build-cache/sound/rooms/*.json), writes src/sound/eq.js
// Five filters (low shelf, three bells, high shelf) at fixed centres; gains by ridge least squares on the 120 Hz - 10 kHz band profile, clipped to +-18 dB.
import fs from 'node:fs';
import path from 'node:path';
import { RESULTS, SITEDIR } from './lib.mjs';
const BANDS = 32, F0 = 60, F1 = 16000, lo = 4, hi = 28;
const fc = b => F0 * Math.pow(F1 / F0, (b + 0.5) / BANDS), CENT = [100, 300, 900, 2700, 8000], W = 1.1;      // octaves of influence
const EQF = path.join(SITEDIR, 'src/sound/eq.js');
const prev = fs.existsSync(EQF) ? JSON.parse(fs.readFileSync(EQF, 'utf8').match(/=\s*(\{[\s\S]*\});/)[1]) : {};
const resp = (c, b) => Math.exp(-0.5 * (Math.log2(fc(b) / c) / W) ** 2);
const out = { ...prev }, only = process.argv.find(a => a.startsWith('--only='))?.slice(7).split(',');
for (const f of fs.readdirSync(path.join(RESULTS, 'rooms'))) {
  const k = f.replace('.json', ''); if (only && !only.includes(k)) continue; const r = JSON.parse(fs.readFileSync(path.join(RESULTS, 'rooms', f), 'utf8')); if (!r.ref.length) continue;
  const mean = a => a.slice(lo, hi + 1).reduce((x, y) => x + y, 0) / (hi - lo + 1), mo = mean(r.bands);
  let best = null; for (const q of r.ref) { const mq = mean(q.bands); const d = []; let s = 0; for (let b = lo; b <= hi; b++) { d.push((q.bands[b] - mq) - (r.bands[b] - mo)); s += d[d.length - 1] ** 2; } const dev = Math.sqrt(s / d.length); if (!best || dev < best.dev) best = { dev, d }; }
  if (best.dev <= 9.5) continue;      // leave a margin under the 10 dB pass line; the rest need no help
  const A = CENT.map(c => best.d.map((_, i) => resp(c, lo + i))), n = CENT.length, M = Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_, j) => A[i].reduce((s, v, t) => s + v * A[j][t], 0) + (i === j ? 4 : 0))), y = A.map(a => a.reduce((s, v, t) => s + v * best.d[t], 0));
  for (let i = 0; i < n; i++) { let p = i; for (let j = i + 1; j < n; j++) if (Math.abs(M[j][i]) > Math.abs(M[p][i])) p = j; [M[i], M[p]] = [M[p], M[i]]; [y[i], y[p]] = [y[p], y[i]]; for (let j = i + 1; j < n; j++) { const m = M[j][i] / M[i][i]; for (let c = i; c < n; c++) M[j][c] -= m * M[i][c]; y[j] -= m * y[i]; } }
  const g = Array(n).fill(0); for (let i = n - 1; i >= 0; i--) { let s = y[i]; for (let c = i + 1; c < n; c++) s -= M[i][c] * g[c]; g[i] = s / M[i][i]; }
  // the first fit corrects the ones the audit saw; a refit stacks on the existing EQ, so add the new gains to the old ones
  const old = out[k] || CENT.map(c => [c, 0, 0.7]); out[k] = CENT.map((c, i) => [c, Math.round(Math.max(-18, Math.min(18, (old[i]?.[1] ?? 0) + g[i])) * 10) / 10, 0.7]);
  console.log(k, 'dev', best.dev.toFixed(1), out[k].map(e => e[1]).join(' '));
}
fs.writeFileSync(EQF, `// Tone shaping per room recipe: [[Hz, dB, Q]], fitted from the real recording of a similar place by tests/sound/fit-eq.mjs. A room is one data entry; so is its EQ.\n// Sounds: Infinite, by Naman Soni (n1m21n), https://infinitedevices.org\nexport const EQ = ${JSON.stringify(out)};\n`);
