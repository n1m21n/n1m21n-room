// The seeded body: sex + body type -> two latent factors (fat, muscle) + height -> 33 measures -> a field over his mesh.
//
//   measures  26 are ANSUR II anthropometrics (US Army 2012 survey, approx. means / SDs, cm), sampled as z-scores from a
//             factor model: z_i = a_i * fat + b_i * muscle + sqrt(1 - a_i^2 - b_i^2) * own_i, so a heavy person has a
//             big waist AND big thighs, a muscular one big arms AND a broad back, and nobody is a random bag of sliders.
//             7 are shape extras with no ANSUR column (breast, pec, glute, belly, trap, lat, sway), driven the same way.
//   ratios    he is drawn ~5 heads tall, so a measure becomes a ratio to his mesh: (value / stature) / (male mean / male stature).
//             His mesh is the male mean, so ratio 1 reproduces him; height itself goes to the root scale.
//   field     every body vertex moves by a blend of per-bone fields, weighted by its own skin weights (so the tee, the
//             sleeves, the jeans and the skin agree where they meet): limbs swell about their bone axis, the torso is
//             reshaped band by band (hips, waist, chest) with soft bumps (breasts, pecs, belly, glutes); shoulder
//             breadth, torso, leg, arm and neck length are bone moves, not mesh moves.

// name: [male mean, male sd, female mean, female sd, fat loading, muscle loading]
export const ANSUR = {
  stature:        [175.6, 6.9, 162.9, 6.4, 0, 0],
  neckCirc:       [39.4, 2.3, 32.8, 1.7, 0.55, 0.5],
  biacromial:     [41.0, 2.0, 36.6, 1.8, 0.1, 0.35],
  bideltoid:      [51.4, 3.1, 44.6, 2.8, 0.5, 0.65],
  chestCirc:      [106.3, 8.2, 94.9, 7.7, 0.7, 0.5],
  chestDepth:     [26.0, 2.5, 24.0, 2.6, 0.7, 0.4],
  waistCirc:      [94.2, 10.4, 84.5, 9.9, 0.95, 0.1],
  waistDepth:     [23.6, 3.3, 21.0, 3.3, 0.95, 0],
  hipBreadth:     [34.9, 2.2, 35.7, 2.6, 0.75, 0.1],
  buttockCirc:    [102.3, 7.1, 101.7, 7.6, 0.85, 0.2],
  buttockDepth:   [25.0, 2.5, 24.5, 2.7, 0.8, 0.3],
  thighCirc:      [61.6, 5.0, 62.2, 5.4, 0.75, 0.45],
  calfCirc:       [39.5, 2.6, 37.7, 2.6, 0.5, 0.5],
  bicepsCirc:     [35.5, 3.0, 29.9, 2.9, 0.55, 0.75],
  forearmCirc:    [30.4, 1.7, 25.6, 1.6, 0.45, 0.65],
  wristCirc:      [17.6, 0.9, 15.2, 0.8, 0.3, 0.3],
  crotchHeight:   [84.0, 4.6, 77.0, 4.2, -0.1, 0],
  sittingHeight:  [91.8, 3.6, 85.6, 3.5, 0, 0],
  armLength:      [60.5, 3.0, 54.8, 2.8, 0, 0],
  headCirc:       [57.4, 1.6, 55.2, 1.6, 0.1, 0],
  bizygomatic:    [14.3, 0.6, 13.4, 0.6, 0.3, 0],
  bigonial:       [12.1, 0.8, 10.9, 0.7, 0.35, 0.2],
  noseLength:     [5.4, 0.4, 4.9, 0.4, 0, 0],
  noseBreadth:    [3.6, 0.3, 3.2, 0.3, 0.1, 0],
  noseProtrusion: [2.0, 0.25, 1.8, 0.22, 0, 0],
  lipLength:      [5.3, 0.4, 4.9, 0.4, 0, 0],
};
// shape extras, unit-free 0..1-ish: [male mean, female mean, sd, fat loading, muscle loading]
export const EXTRA = {
  breast: [0, 0.45, 0.22, 0.6, 0],
  pec:    [0.25, 0.05, 0.15, 0.2, 0.8],
  glute:  [0.3, 0.5, 0.15, 0.5, 0.4],
  belly:  [0.15, 0.12, 0.12, 0.9, -0.2],
  trap:   [0.25, 0.1, 0.12, 0.2, 0.8],
  lat:    [0.2, 0.05, 0.12, 0.1, 0.85],
  sway:   [0.2, 0.35, 0.15, 0.3, 0],
};

// body types: latent means (fat, muscle, height z), each person drawn about them
export const TYPES = {
  lean:     { fat: -0.9, muscle: 0, height: 0.3 },
  average:  { fat: 0, muscle: 0, height: 0 },
  athletic: { fat: -0.5, muscle: 0.9, height: 0.2 },
  muscular: { fat: 0.1, muscle: 1.8, height: 0.1 },
  heavy:    { fat: 1.8, muscle: 0.2, height: -0.1 },
  slight:   { fat: -1, muscle: -1.1, height: -0.6 },
};
// how often each type turns up, by sex and age
export const TYPE_W = (fem, age) => age === 'kid' ? { average: 4, lean: 2, slight: 2, heavy: 0.6 }
  : age === 'old' ? { average: 3, heavy: 2, slight: 1.5, lean: 1, athletic: 0.3, muscular: 0.1 }
  : fem ? { average: 3, lean: 2, slight: 1.6, heavy: 1.4, athletic: 1.2, muscular: 0.3 }
  : { average: 3, lean: 1.6, heavy: 1.4, athletic: 1.4, muscular: 0.8, slight: 0.8 };

const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
export const Z_MAX = 2.5;                          // nobody past 2.5 SD on any measure

// one person's body: type, factors, every measure (cm or extra units) and every ratio to his mesh
// r: a seeded rng (crowd.js rng), its own sub-seed so pinning the body never reshuffles the face
export function genBody(r, fem, age, pin = {}) {
  const gauss = () => { let s = 0; for (let k = 0; k < 4; k++) s += r(); return (s - 2) * 1.732; };
  const type = pin.type || r.wpick(TYPE_W(fem, age)), T = TYPES[type];
  let fat = pin.fat ?? clamp(T.fat + gauss() * 0.35 + (age === 'old' ? 0.3 : age === 'mid' ? 0.15 : 0), -2.2, 2.4);
  let muscle = pin.muscle ?? clamp(T.muscle + gauss() * 0.35 - (age === 'old' ? 0.5 : 0), -2.2, 2.4);
  if (age === 'kid') { fat *= 0.5; muscle = Math.min(muscle * 0.3, 0); }
  const z = {}, cm = {}, ratio = {};
  for (const [k, [mM, sM, mF, sF, a, b]] of Object.entries(ANSUR)) {
    const own = Math.sqrt(Math.max(0, 1 - a * a - b * b));
    const zz = k === 'stature' ? T.height + gauss() * 0.9 : a * fat + b * muscle + own * gauss();
    z[k] = clamp(pin[k] ?? zz, -Z_MAX, Z_MAX);
    cm[k] = fem ? mF + z[k] * sF : mM + z[k] * sM;
  }
  const S = cm.stature, SM = ANSUR.stature[0];
  const mean = {};                                // the ratio of this sex's mean body: what EXAG exaggerates away from
  for (const k in ANSUR) {
    ratio[k] = k === 'stature' ? S / SM : (cm[k] / S) / (ANSUR[k][0] / SM);
    mean[k] = k === 'stature' ? 1 : fem ? (ANSUR[k][2] / ANSUR.stature[2]) / (ANSUR[k][0] / SM) : 1;
  }
  const extra = {};
  for (const [k, [m, f, sd, a, b]] of Object.entries(EXTRA)) {
    const own = Math.sqrt(Math.max(0, 1 - a * a - b * b));
    extra[k] = pin[k] ?? Math.max(0, (fem ? f : m) + sd * clamp(a * fat + b * muscle + own * gauss(), -Z_MAX, Z_MAX));
  }
  if (!fem || age === 'kid') extra.breast = 0;
  return { type, fat, muscle, z, cm, ratio, mean, extra };
}

// ---------------------------------------------------------------- the field
// bone bind points of his rig (model space, metres): the axes limbs swell about, the bands the torso is cut into
const AX = {
  thigh: [[0.088, 0.93, 0], [0.096, 0.52, 0.01]], shin: [[0.096, 0.52, 0.01], [0.1, 0.115, -0.015]],
  upperarm: [[0.16, 1.41, 0], [0.21, 1.16, -0.015]], forearm: [[0.21, 1.16, -0.015], [0.235, 0.93, 0.005]],
  neck: [[0, 1.44, 0], [0, 1.52, 0]],
};
const TORSO = new Set(['hips', 'hem', 'spine', 'chest', 'collar']);
const sm = (x, a, b) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const gau = (dx, dy, sx, sy) => Math.exp(-((dx / sx) ** 2 + (dy / sy) ** 2));
// piecewise-smooth keyframes over y
const keys = (K, y) => { if (y <= K[0][0]) return K[0][1]; for (let i = 1; i < K.length; i++) if (y <= K[i][0]) return K[i - 1][1] + (K[i][1] - K[i - 1][1]) * sm(y, K[i - 1][0], K[i][0]); return K[K.length - 1][1]; };
// a circumference ratio and a depth ratio give a width ratio (ellipse, perimeter ~ width + depth)
// width follows the circumference; depth is the mean of circumference and depth (so one noisy column never flips the other)
const widthOf = c => clamp(c, 0.6, 1.8);

export const EXAG = 1.8;
// the field's inputs: one scalar each. The crowd builds a linear basis over them once per mesh (see crowd.js), so a
// person costs a weighted sum, not a field evaluation per vertex.
export const PKEYS = ['hipW', 'buttW', 'buttD', 'waistW', 'waistD', 'chestW', 'chestD', 'neckG', 'lat', 'trap', 'breast', 'pec', 'belly', 'glute', 'sway',
  'thighG', 'calfG', 'armG', 'foreG', 'wristG', 'deltG', 'muscle'];
export function bodyParams(B) {
  // he is drawn ~5 heads tall: true-to-survey girths read as near-identical at that scale, so girth deviations are drawn
  // EXAG times bigger (a caricature of the measured body). Lengths (bone moves) stay true.
  const X = B.extra, M = B.mean || {}, R = new Proxy(B.ratio, { get: (o, k) => { const m = M[k] ?? 1; return m * (1 + (o[k] / m - 1) * EXAG); } }), s = v => clamp(v, 0.6, 1.9);
  const hipW = s(R.hipBreadth), buttW = widthOf(s(R.buttockCirc)), buttD = (s(R.buttockDepth) + buttW) / 2;
  const waistW = widthOf(s(R.waistCirc)), waistD = (s(R.waistDepth) + waistW) / 2;
  const chestW = widthOf(s(R.chestCirc)), chestD = (s(R.chestDepth) + chestW) / 2;
  return { hipW, buttW, buttD, waistW, waistD, chestW, chestD, neckG: s(R.neckCirc), lat: X.lat, trap: X.trap,
    breast: Math.max(0, X.breast), pec: Math.max(0, X.pec), belly: Math.max(0, X.belly * (0.6 + 0.4 * waistD)), glute: Math.max(0, X.glute), sway: X.sway,
    thighG: s(R.thighCirc), calfG: s(R.calfCirc), armG: s(R.bicepsCirc), foreG: s(R.forearmCirc), wristG: s(R.wristCirc), deltG: s(R.bideltoid), muscle: Math.max(0, B.muscle) };
}
export const bodyField = B => fieldFrom(bodyParams(B));
export function fieldFrom(p) {
  const { hipW, buttW, buttD, waistW, waistD, chestW, chestD, neckG, breast, pec, belly, glute, sway, thighG, calfG, armG, foreG, wristG, deltG } = p;
  // torso bands: width, front depth, back depth
  const W = [[0.88, hipW], [0.96, (hipW + buttW) / 2], [1.06, (buttW + waistW) / 2], [1.16, waistW], [1.27, chestW * (1 + p.lat * 0.08)], [1.36, (chestW + 1) / 2 + p.trap * 0.03], [1.44, neckG]];
  const F = [[0.88, (buttD + 1) / 2], [1.0, (buttD + waistD) / 2], [1.14, waistD], [1.27, chestD], [1.38, (chestD + 1) / 2], [1.44, neckG]];
  const Bk = [[0.88, buttD], [0.98, buttD], [1.14, (waistD + 1) / 2], [1.27, chestD * 0.9 + 0.1], [1.38, 1], [1.44, neckG]];
  const kneeG = (thighG + calfG) / 2, ankleG = 1 + (calfG - 1) * 0.35;
  const torso = v => {
    const y = v.y, x = v.x, front = sm(v.z, -0.01, 0.03), back = 1 - sm(v.z, -0.03, 0.01);
    let nx = x * keys(W, y), nz = v.z * (v.z > 0 ? keys(F, y) : keys(Bk, y)), ny = y;
    const ax = Math.abs(x);
    // breasts: a soft mound under each side of the chest, falling a little with size
    if (breast > 0) { const b = breast * 0.09 * gau(ax - 0.068, y - (1.27 - breast * 0.025), 0.06, 0.055) * front; nz += b; ny -= b * 0.25; }
    if (pec > 0) nz += pec * 0.024 * gau(ax - 0.065, y - 1.315, 0.06, 0.035) * front;
    if (belly > 0) nz += belly * 0.13 * gau(x, y - 1.1, 0.13, 0.1) * front;
    if (glute > 0) nz -= glute * 0.035 * gau(ax - 0.06, y - 0.925, 0.06, 0.06) * back;
    // lower-back sway: the waist back pulls in, the seat stays
    nz += sway * 0.012 * gau(x, y - 1.12, 0.14, 0.07) * back;
    v.x = nx; v.y = ny; v.z = nz;
  };
  // a limb: swell about its bone axis by a girth profile over t (0 at the joint, 1 at the next)
  const limb = (key, prof) => {
    const [a, b] = AX[key];
    return (v, sd) => {
      const ax = a[0] * sd, bx = b[0] * sd, dx = bx - ax, dy = b[1] - a[1], dz = b[2] - a[2], L2 = dx * dx + dy * dy + dz * dz;
      const t = clamp(((v.x - ax) * dx + (v.y - a[1]) * dy + (v.z - a[2]) * dz) / L2, -0.3, 1.3);
      const px = ax + dx * t, py = a[1] + dy * t, pz = a[2] + dz * t;
      let rx = v.x - px, ry = v.y - py, rz = v.z - pz;
      const k = prof(t, rx * sd, rz);
      v.x = px + rx * k; v.y = py + ry * k; v.z = pz + rz * k;
    };
  };
  const L = {
    thigh: limb('thigh', (t, rin, rz) => lerp(thighG * (1 + Math.max(0, -rin) * 2 * (thighG - 1)), kneeG, sm(t, 0.35, 1))),
    shin: limb('shin', (t, r, rz) => lerp(kneeG, ankleG, sm(t, 0.2, 0.95)) + (calfG - 0.9) * 0.6 * Math.exp(-(((t - 0.28) / 0.18) ** 2)) * (rz < 0 ? 1 : 0.35)),
    upperarm: limb('upperarm', (t, r, rz) => lerp(deltG, armG, sm(t, 0.05, 0.3)) + p.muscle * 0.12 * Math.exp(-(((t - 0.55) / 0.2) ** 2)) * (rz > 0 ? 1 : 0.3)),
    forearm: limb('forearm', t => lerp(foreG, wristG, sm(t, 0.25, 1))),
    neck: limb('neck', () => neckG),
  };
  // weights -> one displaced point. prep(boneNames) turns a skeleton's bone list into one mover per bone index
  // (null: the field leaves that bone's vertices alone), so the hot loop does no string work.
  const tmp = { x: 0, y: 0, z: 0 };
  const mover = n => { const base = n.replace(/[LR]$/, ''), sd = n.endsWith('L') ? 1 : -1; return TORSO.has(n) ? torso : L[base] ? (t => L[base](t, sd)) : null; };
  const f = (v, mv, ws) => {
    let ox = 0, oy = 0, oz = 0, tot = 0, moved = false;
    for (let k = 0; k < 4; k++) {
      const w = ws[k]; if (w <= 0) continue;
      tmp.x = v.x; tmp.y = v.y; tmp.z = v.z;
      const m = mv[k]; if (m) { m(tmp); moved = true; }
      ox += tmp.x * w; oy += tmp.y * w; oz += tmp.z * w; tot += w;
    }
    if (!moved) return false;
    v.x = ox / tot; v.y = oy / tot; v.z = oz / tot;
  };
  f.prep = names => names.map(mover);
  return f;
}
const lerp = (a, b, t) => a + (b - a) * t;

// the face in relief (people group hero, research/open-world/design/refs/people.md): a nose that grows out from between the
// eyes to a rounded tip with a wing each side, a brow ridge over shallow sockets, cheekbones, two lips and a chin, all
// placed on the painted features (eyes y 1.671, nose base 1.571, mouth 1.544 in his model space). Sizes from the ANSUR face
// measures; his head is about 1.4 times a real one, so the nose stands out about 2.5 cm.
// Q: the person's strange part (creator.js pickQuirk); a 'bent' nose swings to one side, a 'long' one is a beak
export function faceField(B, Q = null, mw = 82) {   // mw: painted mouth half width (canvas px), the lips follow it
  const z = B.z, nq = Q?.part === 'nose' ? Q : null, beak = nq?.fx === 'long' ? nq.amt : 0, bend = nq?.fx === 'bent' ? nq.side * nq.amt * 0.052 : 0;
  const np = (1 + 0.22 * z.noseProtrusion) * (1 + 1.6 * beak), nl = (1 + z.noseLength * 0.08) * (1 + 0.2 * beak), nw = 1 + z.noseBreadth * 0.1, lp = 1 + 0.25 * z.lipLength;
  const tipY = 1.668 - 0.084 * nl, lx = Math.max(0.026, mw * 0.452 / 1024 * 0.8);   // lip spread, m
  return v => {
    if (v.z < 0.07) return;
    const fr = sm(v.z, 0.07, 0.12), y = v.y, t = clamp((1.668 - y) / (1.668 - tipY), 0, 1), x = v.x - bend * Math.min(1.2, t * t * 1.1), ax = Math.abs(x);
    const sx = (0.0095 + 0.0085 * t) * nw;          // nose about a quarter of the face wide at the wings (ANSUR alar / bizygomatic)
    const ridge = (0.003 + 0.017 * t ** 1.3) * np * Math.exp(-((x / sx) ** 2)) * sm(y, tipY - 0.006, tipY + 0.01) * (1 - sm(y, 1.665, 1.682));
    const tip = 0.021 * np * gau(x / nw, y - (tipY - 0.001), 0.017, 0.0115);
    const wings = 0.009 * gau(ax - 0.025 * nw, y - (tipY - 0.007), 0.011, 0.009);
    const X = v.x, AX = Math.abs(X);
    const face = 0.007 * gau(AX - 0.058, y - 1.697, 0.042, 0.011)        // brow ridge
      - 0.006 * gau(AX - 0.074, y - 1.667, 0.026, 0.018)                   // eye sockets
      + 0.008 * gau(AX - 0.088, y - 1.622, 0.03, 0.022)                   // cheekbones
      + lp * (0.0085 * gau(X, y - 1.551, lx, 0.0085) + 0.0075 * gau(X, y - 1.537, lx * 0.87, 0.0075))   // upper, lower lip
      - 0.004 * gau(X, y - 1.521, lx, 0.007)                             // the dent under the lip
      + 0.011 * gau(X, y - 1.501, 0.032, 0.015);                          // chin
    v.z += ((ridge + tip + Math.sqrt((ridge - tip) ** 2 + 9e-6)) / 2 + wings + face) * fr;   // a soft max: no crease where ridge meets tip
  };
}
// head-shape nudges from the face measures, added to the creator's head preset
export const headFromBody = B => ({ width: B.z.bizygomatic * 0.025 + Math.max(0, B.fat) * 0.02, jaw: B.z.bigonial * 0.06, cheek: Math.max(0, B.fat) * 0.06 });

// relative scale (owner 2026-12-10: people out of proportion with shelves and ceilings): the mesh is modelled at some
// height of its own (glTF names the bone 'head', its mesh 'head_1') (the crown of its head mesh, hair left out as stature leaves it out); a person of ratio 1 must stand
// ANSUR's male mean, so every body is drawn at fit x its ratio. Measured from the loaded mesh, once per base
const FIT = new WeakMap();
export function statureFit(base) {
  if (FIT.has(base)) return FIT.get(base);
  let top = 0; base.traverse(o => { if (o.isMesh && /^head(_\d+)?$/.test(o.name)) { o.geometry.computeBoundingBox(); top = Math.max(top, o.geometry.boundingBox.max.y); } });
  const f = top > 0 ? ANSUR.stature[0] / 100 / top : 1; FIT.set(base, f); return f;
}
