// Room acoustics (research/open-world/18-room-acoustics.md): every space sounds like its size and its materials.
//
// designImpulse() is Infinite's Convolution Reverb design (src/audio/dsp/ConvolutionKernel.cpp, DesignImpulse) ported
// line for line: a shoebox from size and shape, wall absorption from the decay by Eyring's formula, image-source early
// reflections (Allen & Berkley 1979) panned by arrival angle, a Gaussian late field past the mixing time (Moorer 1979),
// decay per band from the material and the air (Kuttruff), a 30 Hz high-pass and a faded tail. Same xorshift seeds,
// so one design always gives the same impulse. pinkScale() is the kernel's BuildSet normalisation (pink noise in comes
// out at the level it went in). tests/acoustics.mjs checks both against the C++.
//
// Beyond Infinite (ours): a materials table (absorption per octave band), a room solver (size + surfaces -> RT60 per
// band by Sabine / Eyring -> an Infinite design), and designOpen() for spaces with no roof (a alley, a street, a square):
// parallel facades, the ground, and the sky that takes everything.
// Kernel and design: Infinite, by Naman Soni (n1m21n), https://infinitedevices.org

const C = 343, MAX_SECONDS = 10, HEAD = 64;
const f32 = Math.fround;
// longest side : the other two, per shape (room, hall, chamber, tunnel)
export const SHAPES = ['room', 'hall', 'chamber', 'tunnel'];
const SHAPE_RATIO = [[0.72, 0.45], [0.55, 0.38], [0.90, 0.80], [0.16, 0.13]];

// xorshift32, uniform -1..1 in float, as the kernel's Rng
function rng(seed) {
  let s = seed >>> 0;
  const uni = () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return f32((s | 0) * (1 / 2147483648)); };
  return { gauss: () => f32(f32(uni() + uni()) + uni()) };
}
// RBJ biquad in float, as DspMath::Biquad
function biquad(kind, freq, q, sr) {
  const w0 = 2 * Math.PI * freq / sr, cw = Math.cos(w0), al = Math.sin(w0) / (2 * q), a0 = 1 + al;
  const B0 = kind === 'lp' ? (1 - cw) / 2 : (1 + cw) / 2, B1 = kind === 'lp' ? 1 - cw : -(1 + cw);
  const b0 = f32(B0 / a0), b1 = f32(B1 / a0), b2 = b0, a1 = f32(-2 * cw / a0), a2 = f32((1 - al) / a0);
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  return v => { const o = f32(f32(f32(f32(f32(b0 * v) + f32(b1 * x1)) + f32(b2 * x2)) - f32(a1 * y1)) - f32(a2 * y2)); x2 = x1; x1 = v; y2 = y1; y1 = o; return o; };
}
function fadeTail(x, sr) {
  const n = x.length, fade = Math.min(n, Math.max(16, Math.min((0.05 * sr) | 0, (n / 20) | 0)));
  for (let i = 0; i < fade; i++) x[n - 1 - i] *= 0.5 - 0.5 * Math.cos(Math.PI * i / fade);
}
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

// d: { size 0..1 (longest side 3..60 m), shape 0..3, material 0 soft..1 hard, distance 0..1, decay RT60 s, spread 0..1 }
export function designImpulse(d, sr) {
  const size = clamp(d.size ?? 0.45, 0, 1), shape = clamp(d.shape ?? 0, 0, 3) | 0, material = clamp(d.material ?? 0.5, 0, 1);
  const distance = clamp(d.distance ?? 0.5, 0, 1), rt = clamp(d.decay ?? 1.8, 0.1, MAX_SECONDS), spread = clamp(d.spread ?? 1, 0, 1);
  const L0 = f32(3 * Math.pow(20, size));
  const dim = [L0, f32(L0 * SHAPE_RATIO[shape][0]), f32(L0 * SHAPE_RATIO[shape][1])];
  const volume = f32(dim[0] * dim[1] * dim[2]);
  const surface = f32(2 * (dim[0] * dim[1] + dim[1] * dim[2] + dim[0] * dim[2]));
  const absorption = clamp(1 - Math.exp(-0.161 * volume / (surface * rt)), 0.0005, 0.99);
  const beta = Math.sqrt(1 - absorption);
  const listener = [0.62 * dim[0], 0.41 * dim[1], 0.37 * dim[2]];
  const gap = Math.max(0.3, (0.03 + 0.52 * distance) * dim[0]);
  const source = [Math.max(0.05 * dim[0], listener[0] - gap), 0.47 * dim[1], 0.43 * dim[2]];
  let direct = 0; for (let a = 0; a < 3; a++) direct += (source[a] - listener[a]) ** 2;
  direct = Math.max(0.3, Math.sqrt(direct));
  const directTime = direct / C, deltaMid = 6.908 / rt;
  const length = clamp(((rt * 1.15 + 0.05) * sr) | 0, HEAD * 2, Math.min(960000, MAX_SECONDS * sr) | 0);
  const left = new Float32Array(length), right = new Float32Array(length);
  const mixTime = clamp(0.002 * Math.sqrt(volume), 0.025, 0.16);
  const place = (time, gl, gr) => {
    const pos = time * sr, i = Math.floor(pos), fr = pos - i; if (i < 0 || i + 1 >= length) return;
    left[i] += gl * (1 - fr); left[i + 1] += gl * fr; right[i] += gr * (1 - fr); right[i + 1] += gr * fr;
  };
  place(0, 1 / direct, 1 / direct);
  const K = 12, delta = [0, 0, 0];
  for (let ix = -K; ix <= K; ix++) for (let iy = -K; iy <= K; iy++) for (let iz = -K; iz <= K; iz++) {
    const order = Math.abs(ix) + Math.abs(iy) + Math.abs(iz); if (!order) continue;
    const idx = [ix, iy, iz]; let d2 = 0;
    for (let a = 0; a < 3; a++) { const img = idx[a] * dim[a] + ((idx[a] & 1) ? dim[a] - source[a] : source[a]); delta[a] = img - listener[a]; d2 += delta[a] * delta[a]; }
    const dist = Math.sqrt(d2), t = dist / C - directTime;
    if (t <= 0 || t >= mixTime) continue;
    const u = clamp((t - 0.5 * mixTime) / (0.5 * mixTime), 0, 1);
    const g = Math.pow(beta, order) / dist * Math.cos(u * Math.PI * 0.5), pan = spread * delta[1] / dist;
    place(t, g * Math.sqrt(1 - pan), g * Math.sqrt(1 + pan));
  }
  lateField(left, right, sr, volume, rt, directTime, mixTime, spread);
  bandDecay(left, right, sr, rt, material);
  finish(left, right, sr);
  return { left, right, rt, dims: dim, mixTime };
}

// Gaussian late field: reflections arrive at 4 pi c^3 t^2 / V per second, each at 1/(c t)
function lateField(left, right, sr, volume, rt, t0, mixTime, spread) {
  const rL = rng(0x9E3779B9), rR = rng(0x7F4A7C15), deltaMid = 6.908 / rt;
  const sigma = Math.sqrt(4 * Math.PI * C / volume / sr);
  const same = Math.cos(spread * Math.PI / 2), other = Math.sin(spread * Math.PI / 2), step = Math.exp(-deltaMid / sr);
  let env = sigma * Math.exp(-deltaMid * t0);
  const fs = (0.5 * mixTime * sr) | 0, fe = (mixTime * sr) | 0;
  for (let i = 0; i < left.length; i++) {
    const a = rL.gauss(), b = rR.gauss();
    if (i >= fs) { const u = i >= fe ? 1 : (i - fs) / Math.max(1, fe - fs), g = env * Math.sin(u * Math.PI / 2); left[i] += g * a; right[i] += g * (same * a + other * b); }
    env *= step;
  }
}
// decay per band from the material and the air: complementary splits that add back to the input exactly
const EDGES = [8000, 4000, 2000, 1000, 500, 250], CENTRE = [12000, 5600, 2800, 1400, 700, 350, 125];
const SOFT = [0.30, 0.42, 0.60, 0.80, 1.0, 1.05, 1.15], HARD = [0.80, 0.88, 0.93, 0.97, 1.0, 1.05, 1.10];
function bandDecay(left, right, sr, rt, material) {
  const deltaMid = 6.908 / rt, ratio = CENTRE.map((c, b) => {
    const rel = SOFT[b] + (HARD[b] - SOFT[b]) * material, air = 0.5 * C * 5.5e-4 * Math.pow(c / 1000, 1.7);
    return f32(Math.exp(-(6.908 / (rt * rel) + air - deltaMid) / sr));
  });
  for (const x of [left, right]) {
    const live = EDGES.map(e => e < 0.45 * sr), lp = EDGES.map(e => biquad('lp', e, 0.7071, sr));
    const gain = new Float32Array(7).fill(1);
    for (let i = 0; i < x.length; i++) {
      let rest = x[i], sum = 0;
      for (let e = 0; e < 6; e++) { if (!live[e]) continue; const low = lp[e](rest); sum = f32(sum + f32((rest - low) * gain[e])); rest = low; }
      x[i] = sum + rest * gain[6];
      for (let b = 0; b < 7; b++) gain[b] *= ratio[b];
    }
  }
}
function finish(left, right, sr) {
  for (const x of [left, right]) { const hp = biquad('hp', 30, 0.7071, sr); for (let i = 0; i < x.length; i++) x[i] = hp(x[i]); fadeTail(x, sr); }
}

// BuildSet's normalisation: the gain at which pink noise through the impulse comes out at its own level
export function pinkScale(left, right, sr) {
  const coef = []; for (let c = 20; coef.length < 11 && c < 0.45 * sr; c *= 2) coef.push(1 - Math.exp(-2 * Math.PI * c / sr));
  const run = left.length + ((sr * 0.25) | 0);
  const energy = x => {
    const lp = new Float64Array(coef.length); let e = 0;
    for (let i = 0; i < run; i++) {
      let v = x ? (i < x.length ? x[i] : 0) : (i === 0 ? 1 : 0);
      if (!x && i > 0 && Math.abs(v) < 1e-30 && lp.every(q => Math.abs(q) < 1e-30)) break;
      for (let k = 0; k < coef.length; k++) { lp[k] += coef[k] * (v - lp[k]); v += 0.41421356 * lp[k]; }
      e += v * v;
    }
    return e;
  };
  const ref = energy(null), en = Math.max(energy(left), energy(right));
  return en > 1e-20 ? Math.sqrt(ref / en) : 1;
}

// ------------------------------------------------------------------------------------------- materials and solver
// Absorption coefficients per octave band 125, 250, 500, 1k, 2k, 4k Hz (Sengpiel's table, the pyroomacoustics
// database, the SFU handbook). Seats and people are per m² of the area they cover.
export const BANDS = [125, 250, 500, 1000, 2000, 4000];
export const MATERIALS = {
  concrete:    [0.01, 0.01, 0.02, 0.02, 0.02, 0.02],
  brick:       [0.03, 0.03, 0.03, 0.04, 0.05, 0.07],   // unglazed, bare
  plaster:     [0.013, 0.015, 0.02, 0.03, 0.04, 0.05],
  terrazzo:    [0.01, 0.01, 0.015, 0.015, 0.02, 0.02],
  tile:        [0.01, 0.01, 0.01, 0.01, 0.02, 0.02],
  cement:      [0.01, 0.01, 0.015, 0.02, 0.02, 0.02],  // red oxide floors
  glass:       [0.35, 0.25, 0.18, 0.12, 0.07, 0.04],
  wood_floor:  [0.15, 0.11, 0.10, 0.07, 0.06, 0.07],
  wood_panel:  [0.28, 0.22, 0.17, 0.09, 0.10, 0.11],
  carpet:      [0.02, 0.06, 0.14, 0.37, 0.60, 0.65],   // on concrete
  floor_rug:      [0.02, 0.04, 0.08, 0.20, 0.35, 0.40],   // a thin cotton rug
  curtain:     [0.14, 0.35, 0.55, 0.72, 0.70, 0.65],   // heavy velour, gathered
  cloth_light: [0.03, 0.04, 0.11, 0.17, 0.24, 0.35],   // a thin curtain or wrap
  seats_empty: [0.49, 0.66, 0.80, 0.88, 0.82, 0.70],   // fabric upholstered
  seats_full:  [0.60, 0.74, 0.88, 0.96, 0.93, 0.85],
  people:      [0.25, 0.35, 0.42, 0.46, 0.50, 0.50],   // standing crowd, per m² of floor they fill
  upholstered: [0.35, 0.45, 0.57, 0.61, 0.59, 0.55],   // a sofa, a made bed with a mattress (top and sides, m²)
  jute:        [0.10, 0.20, 0.35, 0.45, 0.50, 0.50],   // full jute and cloth sacks of grain
  furniture:   [0.20, 0.25, 0.30, 0.35, 0.40, 0.40],   // a furnished home: beds, sofa, cushions (per m² of floor)
  shelves:     [0.12, 0.18, 0.25, 0.30, 0.32, 0.32],   // goods on shelves (per m² of shelf face)
  tin_roof:    [0.10, 0.08, 0.05, 0.04, 0.04, 0.04],
  soil:        [0.15, 0.25, 0.40, 0.55, 0.60, 0.60],
  grass:       [0.11, 0.26, 0.60, 0.69, 0.92, 0.99],
  water:       [0.008, 0.008, 0.013, 0.015, 0.02, 0.025],
  softboard:   [0.30, 0.45, 0.55, 0.65, 0.70, 0.70],   // perforated fibre soft-board ceiling tiles on battens (1960s-70s)
  perforated:  [0.40, 0.80, 0.90, 0.85, 0.75, 0.65],   // perforated board over mineral wool (an auditorium's back wall)
  open_grid:   [0.40, 0.50, 0.60, 0.60, 0.60, 0.60],   // a fly tower's grid: borders and drops hung above the stage
  asphalt:     [0.02, 0.02, 0.03, 0.03, 0.03, 0.02],
  paving:      [0.01, 0.01, 0.02, 0.02, 0.02, 0.02],
  open:        [1, 1, 1, 1, 1, 1],                     // a doorway, a window, the sky
};
const AIR_M = BANDS.map(f => 5.5e-4 * Math.pow(f / 1000, 1.7));   // energy attenuation per metre (Kuttruff)

// room: { w, d, h, floor, ceiling, walls (a material, or [{mat, area}] that cover the wall area; the rest is `walls0`),
//         extra: [{mat, area}] (seats, people, furniture, curtains, openings) }
// -> { rt[6] per band, rtMid, V, S, alpha[6] }
export function solveRoom(room) {
  const { w, d, h } = room, V = w * d * h, wallArea = 2 * (w + d) * h;
  const A = new Array(6).fill(0); let S = 0;
  const add = (mat, area) => { const a = MATERIALS[mat]; if (!a) throw new Error('unknown material ' + mat); for (let b = 0; b < 6; b++) A[b] += a[b] * area; S += area; };
  add(room.floor || 'concrete', w * d); add(room.ceiling || 'plaster', w * d);
  let wallLeft = wallArea;
  for (const p of Array.isArray(room.walls) ? room.walls : []) { add(p.mat, p.area); wallLeft -= p.area; }
  add(typeof room.walls === 'string' ? room.walls : room.walls0 || 'plaster', Math.max(0, wallLeft));
  // things that sit on a surface: swap that much floor (or wall) for themselves, so S stays the room's own
  for (const e of room.extra || []) { const a = MATERIALS[e.mat], under = MATERIALS[e.on || room.floor || 'concrete']; for (let b = 0; b < 6; b++) A[b] += (a[b] - under[b]) * e.area; }
  const alpha = A.map(a => clamp(a / S, 0.001, 0.99));
  const mean = alpha.reduce((s, a) => s + a, 0) / 6;
  const rt = BANDS.map((_, b) => {
    const air = room.noAir ? 0 : 4 * AIR_M[b] * V;
    return mean < 0.2 ? 0.161 * V / (A[b] + air) : 0.161 * V / (-S * Math.log(1 - alpha[b]) + air);
  });
  const rtNoAir = BANDS.map((_, b) => (mean < 0.2 ? 0.161 * V / A[b] : 0.161 * V / (-S * Math.log(1 - alpha[b]))));
  return { rt, rtNoAir, rtMid: (rt[2] + rt[3]) / 2, V, S, alpha };
}

// Infinite's kernel lands its mid bands (the 500 Hz and 1 kHz octaves) 4-13 % under the decay it is asked for (the
// band splits and the image-source head; measured by tests/acoustics.mjs, which checks the compensated result)
export const KERNEL_GAIN = 1.12;
// a solved room -> Infinite's design. The room's own numbers decide everything: size from the longest side, shape from
// the proportions, material from how fast the highs die against the mids (the kernel adds the air itself), decay = mid RT60.
export function roomDesign(room, solved = solveRoom(room), { distance = 0.35, spread = 1 } = {}) {
  const dims = [room.w, room.d, room.h].sort((a, b) => b - a), r = [dims[1] / dims[0], dims[2] / dims[0]];
  let shape = 0, best = 1e9;
  SHAPE_RATIO.forEach((q, i) => { const e = Math.hypot(Math.log(q[0] / r[0]), Math.log(q[1] / r[1])); if (e < best) { best = e; shape = i; } });
  const size = clamp(Math.log(dims[0] / 3) / Math.log(20), 0, 1);
  const mid = (solved.rtNoAir[2] + solved.rtNoAir[3]) / 2;
  const hi = [(solved.rtNoAir[4] / mid - 0.60) / (0.93 - 0.60), (solved.rtNoAir[5] / mid - 0.42) / (0.88 - 0.42)];
  const material = clamp((hi[0] + hi[1]) / 2, 0, 1);
  return { size, shape, material, distance, decay: clamp(solved.rtMid * KERNEL_GAIN, 0.12, 6), spread };
}

// --------------------------------------------------------------------------------------------- spaces with no roof
// o: { left, right: distance to each facade (m, Infinity for none), height (m), wall, ground (materials),
//      length (m of street the facades run along), rt (s, a short diffuse tail) }
// A listener between two facades hears the lateral image series (period 2 w / c: a alley 3 m wide flutters at 17 ms),
// the ground bounce, and a tail that dies as fast as the open sky takes it. One facade far off = a single slap echo.
export function designOpen(o, sr) {
  const wall = MATERIALS[o.wall || 'plaster'], ground = MATERIALS[o.ground || 'cement'];
  const L = o.left ?? Infinity, R = o.right ?? Infinity, H = o.height ?? 8, ear = 1.6;
  const rt = clamp(o.rt ?? openRT(o), 0.12, 3);
  const tail = Math.min(MAX_SECONDS, rt * 1.15 + 0.05 + (Math.min(isFinite(L) ? L : 0, 200) + Math.min(isFinite(R) ? R : 0, 200)) * 2 / C);
  const n = Math.max(HEAD * 2, (tail * sr) | 0), left = new Float32Array(n), right = new Float32Array(n);
  const place = (t, gl, gr) => { const p = t * sr, i = Math.floor(p), fr = p - i; if (i < 0 || i + 1 >= n) return; left[i] += gl * (1 - fr); left[i + 1] += gl * fr; right[i] += gr * (1 - fr); right[i + 1] += gr * fr; };
  const beta = Math.sqrt(1 - (wall[2] + wall[3]) / 2), gBeta = Math.sqrt(1 - (ground[2] + ground[3]) / 2);
  const src = 1.0;   // the sound is about a metre off (a step, a voice)
  place(0, 1 / src, 1 / src);
  // ground bounce of the direct sound
  const gd = Math.hypot(src, 2 * ear); place((gd - src) / C, gBeta / gd, gBeta / gd);
  // lateral images: k bounces alternate walls; a wall's height limits what it returns (a low wall, a far facade, is small)
  const W = (isFinite(L) ? L : 0) + (isFinite(R) ? R : 0);
  for (let k = 1; k <= 40; k++) for (const firstLeft of [true, false]) {
    if (!isFinite(firstLeft ? L : R)) continue;
    if (k > 1 && (!isFinite(L) || !isFinite(R))) continue;    // one facade: one echo
    // path: to the first wall, then (k-1) crossings of the full width
    const path = 2 * (firstLeft ? L : R) + (k - 1) * W, dist = Math.hypot(path, src * 0.5);
    const t = (dist - src) / C; if (t <= 0 || t >= tail) continue;
    const lit = clamp(H / (0.25 * path + 1), 0, 1);          // how much of the spherical wave the facade height catches
    const g = Math.pow(beta, k) * lit / dist, fromLeft = (k % 2 === 1) === firstLeft, pan = fromLeft ? -0.55 : 0.55;
    place(t, g * Math.sqrt(1 - pan), g * Math.sqrt(1 + pan));
    const gd2 = Math.hypot(path, 2 * ear); place((gd2 - src) / C, gBeta * g * 0.7 * Math.sqrt(1 - pan), gBeta * g * 0.7 * Math.sqrt(1 + pan));   // + its ground bounce
  }
  // a thin diffuse tail: scattering off sills, signs, balconies (only between facades)
  if (W > 0 && isFinite(L) && isFinite(R)) {
    const rL = rng(0x9E3779B9), rR = rng(0x7F4A7C15), V = Math.max(30, W * H * (o.length ?? 30));
    const sigma = 0.6 * Math.sqrt(4 * Math.PI * C / V / sr), step = Math.exp(-6.908 / rt / sr), t0 = (Math.min(L, R) * 2) / C;
    let env = sigma; const s0 = (t0 * sr) | 0, s1 = ((t0 + 0.03) * sr) | 0;
    for (let i = 0; i < n; i++) { const a = rL.gauss(), b = rR.gauss(); if (i >= s0) { const u = i >= s1 ? 1 : (i - s0) / Math.max(1, s1 - s0), g = env * Math.sin(u * Math.PI / 2); left[i] += g * a; right[i] += g * (0.3 * a + 0.95 * b); } if (i >= s0) env *= step; }
  }
  bandDecay(left, right, sr, rt, clamp(1 - (wall[5] - wall[2]) * 4, 0, 1));
  finish(left, right, sr);
  return { left, right, rt };
}

// the tail of a street between two facades: Eyring over the street segment, the sky and both ends open.
// One facade or none: nothing encloses the sound, only the echo and the shortest tail are left.
export function openRT(o) {
  const L = o.left ?? Infinity, R = o.right ?? Infinity;
  if (!isFinite(L) || !isFinite(R) || !(o.height > 0)) return 0.12;
  const W = L + R, H = o.height, len = o.length ?? 30, V = W * H * len, wall = MATERIALS[o.wall || 'plaster'], ground = MATERIALS[o.ground || 'cement'];
  const mid = m => (m[2] + m[3]) / 2, walls = 2 * len * H, floor = W * len, open = W * len + 2 * W * H, S = walls + floor + open;
  const a = (walls * mid(wall) + floor * mid(ground) + open) / S;
  return 0.161 * V / (-S * Math.log(1 - a));
}

// --------------------------------------------------------------------------------------------- measuring
// RT60 by Schroeder backward integration: T30 fit (-5 .. -35 dB) of the energy decay curve, x2
export function measureRT(x, sr, { from = -5, to = -35 } = {}) {
  const n = x.length, edc = new Float64Array(n); let acc = 0;
  for (let i = n - 1; i >= 0; i--) { acc += x[i] * x[i]; edc[i] = acc; }
  const db = i => 10 * Math.log10(edc[i] / edc[0] + 1e-30);
  let i0 = 0; while (i0 < n && db(i0) > from) i0++;
  let i1 = i0; while (i1 < n && db(i1) > to) i1++;
  if (i1 >= n - 1 || i1 - i0 < 8) return null;
  let sx = 0, sy = 0, sxx = 0, sxy = 0, k = 0;
  for (let i = i0; i <= i1; i += 4) { const t = i / sr, y = db(i); sx += t; sy += y; sxx += t * t; sxy += t * y; k++; }
  const slope = (k * sxy - sx * sy) / (k * sxx - sx * sx);   // dB per second
  return -60 / slope;
}
// the same, in one octave band (a 4th-order bandpass by two RBJ sections)
export function measureRTBand(x, sr, f) {
  const bp = () => { const w0 = 2 * Math.PI * f / sr, al = Math.sin(w0) / (2 * Math.SQRT1_2), a0 = 1 + al, b0 = al / a0, a1 = -2 * Math.cos(w0) / a0, a2 = (1 - al) / a0; let x1 = 0, x2 = 0, y1 = 0, y2 = 0; return v => { const o = b0 * v - b0 * x2 - a1 * y1 - a2 * y2; x2 = x1; x1 = v; y2 = y1; y1 = o; return o; }; };
  const p = bp(), q = bp(), y = new Float32Array(x.length); for (let i = 0; i < x.length; i++) y[i] = q(p(x[i]));
  return measureRT(y, sr, { from: -5, to: -25 }) ;
}
