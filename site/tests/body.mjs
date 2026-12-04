// Body model checks (no browser): node tests/body.mjs
//   ranges      every ANSUR measure within +-2.5 SD of its sex's mean, every ratio inside the field's clamp
//   factors     fat moves waist AND thigh, muscle moves biceps AND bideltoid (the factor model holds)
//   types       heavy > average > lean on waist, muscular > average on biceps, slight shortest
//   sexes       women: narrower shoulders, wider hips for their height, breasts; men: none
//   seeds       same seed -> same body; 33 measures per body
import { genBody, ANSUR, EXTRA, TYPES, Z_MAX } from '../src/body.js';
import { rng } from '../src/crowd.js';

let fails = 0, passes = 0;
const ok = (c, m) => { if (c) passes++; else { fails++; console.log('FAIL', m); } };
const N = 3000, mean = a => a.reduce((s, x) => s + x, 0) / a.length;
const corr = (a, b) => { const ma = mean(a), mb = mean(b); let sab = 0, sa = 0, sb = 0; for (let i = 0; i < a.length; i++) { sab += (a[i] - ma) * (b[i] - mb); sa += (a[i] - ma) ** 2; sb += (b[i] - mb) ** 2; } return sab / Math.sqrt(sa * sb); };

const bodies = [];
for (let i = 0; i < N; i++) { const fem = i % 2 === 1, age = ['young', 'mid', 'old', 'young'][i % 4]; bodies.push({ fem, age, B: genBody(rng(i * 7 + 3), fem, age) }); }

// ranges
let worst = 0;
for (const { fem, B } of bodies) for (const k in ANSUR) {
  const [mM, sM, mF, sF] = ANSUR[k], z = (B.cm[k] - (fem ? mF : mM)) / (fem ? sF : sM);
  worst = Math.max(worst, Math.abs(z));
}
ok(worst <= Z_MAX + 1e-9, `a measure at ${worst.toFixed(2)} SD`);
ok(Object.keys(ANSUR).length + Object.keys(EXTRA).length >= 30, 'fewer than 30 measures');
const rmin = Math.min(...bodies.flatMap(b => Object.values(b.B.ratio))), rmax = Math.max(...bodies.flatMap(b => Object.values(b.B.ratio)));
ok(rmin > 0.6 && rmax < 1.9, `ratios out of the field clamp: ${rmin.toFixed(2)}..${rmax.toFixed(2)}`);

// factors
const adults = bodies.filter(b => b.age !== 'kid');
const fat = adults.map(b => b.B.fat), mus = adults.map(b => b.B.muscle);
const zz = k => adults.map(b => b.B.z[k]);
ok(corr(fat, zz('waistCirc')) > 0.7, 'fat does not drive the waist');
ok(corr(zz('waistCirc'), zz('thighCirc')) > 0.4, 'waist and thigh not linked');
ok(corr(mus, zz('bicepsCirc')) > 0.5, 'muscle does not drive the biceps');
ok(corr(zz('bicepsCirc'), zz('bideltoid')) > 0.4, 'arms and shoulders not linked');
ok(Math.abs(corr(fat, zz('noseLength'))) < 0.1, 'fat leaks into the nose');

// types
const byType = (t, k, fem = false) => mean(bodies.filter(b => b.B.type === t && b.fem === fem).map(b => b.B.z[k]));
for (const fem of [false, true]) {
  ok(byType('heavy', 'waistCirc', fem) > byType('average', 'waistCirc', fem) + 0.8, 'heavy waist not bigger ' + fem);
  ok(byType('average', 'waistCirc', fem) > byType('lean', 'waistCirc', fem) + 0.4, 'lean waist not smaller ' + fem);
  ok(byType('muscular', 'bicepsCirc', fem) > byType('average', 'bicepsCirc', fem) + 0.8, 'muscular arms not bigger ' + fem);
  ok(byType('slight', 'stature', fem) < byType('average', 'stature', fem), 'slight not shorter ' + fem);
}
ok(Object.keys(TYPES).length === 6, 'six body types');
ok(Object.keys(TYPES).every(t => bodies.some(b => b.B.type === t && b.fem) && bodies.some(b => b.B.type === t && !b.fem)), 'a type never drawn for one sex');

// sexes
const m = bodies.filter(b => !b.fem), f = bodies.filter(b => b.fem), mr = (g, k) => mean(g.map(b => b.B.ratio[k]));
ok(mr(f, 'biacromial') < mr(m, 'biacromial') - 0.02, 'women not narrower in the shoulder for their height');
ok(mr(f, 'hipBreadth') > mr(m, 'hipBreadth') + 0.05, 'women not wider in the hip for their height');
ok(m.every(b => b.B.extra.breast === 0) && mean(f.map(b => b.B.extra.breast)) > 0.3, 'breasts by sex');
ok(Math.abs(mean(m.map(b => b.B.cm.stature)) - 175.6) < 2.5 && Math.abs(mean(f.map(b => b.B.cm.stature)) - 162.9) < 2.5, 'stature means off ANSUR');

// seeds
const a = genBody(rng(42), true, 'mid'), b = genBody(rng(42), true, 'mid');
ok(JSON.stringify(a) === JSON.stringify(b), 'same seed, different body');
ok(genBody(rng(1), false, 'young', { type: 'heavy' }).type === 'heavy', 'pin type');

console.log(`body: ${passes} passed, ${fails} failed`);
const tally = {}; for (const b of bodies) tally[(b.fem ? 'f-' : 'm-') + b.B.type] = (tally[(b.fem ? 'f-' : 'm-') + b.B.type] || 0) + 1;
console.log('types', JSON.stringify(tally));
process.exit(fails ? 1 : 0);
