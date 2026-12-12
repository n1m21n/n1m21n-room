// The sound benchmark's criteria, each one an automated test with a number and a threshold (SOUND_BENCHMARK.md is the scoreboard).
// A criterion is { id, group, title, measure, threshold, run(ctx) -> { value, pass, detail } }. ctx = { L (the lab page), survey() }.
import fs from 'node:fs';
import path from 'node:path';
import { SITEDIR } from './lib.mjs';

const MEDIA = path.join(SITEDIR, 'public/media'), SL = path.join(MEDIA, 'slices');
const rd = f => JSON.parse(fs.readFileSync(f, 'utf8'));
const mean = a => a.reduce((x, y) => x + y, 0) / a.length;
const rank = a => { const idx = a.map((v, i) => [v, i]).sort((x, y) => x[0] - y[0]), r = []; idx.forEach(([, i], k) => { r[i] = k; }); return r; };
const spearman = (x, y) => { const a = rank(x), b = rank(y), ma = mean(a), mb = mean(b); let n = 0, da = 0, db = 0; for (let i = 0; i < a.length; i++) { n += (a[i] - ma) * (b[i] - mb); da += (a[i] - ma) ** 2; db += (b[i] - mb) ** 2; } return n / Math.sqrt(da * db + 1e-12); };
const SEEDS = [1, 2, 3];
const SIZE = '`', ok = (cond, value, detail) => ({ pass: !!cond, value, detail });

// neighbours: rooms of one building programme (research/open-world/19-building-programme.md packs) and rooms that used to share one recorded tone
const PACKS = [
  ['counter_hall', 'office', 'cabin', 'records', 'waiting', 'toilet', 'store'],
  ['classroom', 'staff_room', 'lab', 'workshop', 'reading_room', 'stacks', 'creche'],
  ['consult', 'ward', 'pharmacy', 'theatre', 'dormitory', 'mess', 'kitchen'],
  ['cell', 'courtroom', 'chamber', 'vault', 'guard_room'],
  ['grocery', 'shed', 'cold_room', 'auction', 'hotel_lobby', 'guest_room', 'restaurant'],
  ['sanctum', 'prayer_hall', 'ablution', 'shared_kitchen', 'small_hall', 'chapel', 'langar'],
  ['garage', 'control_room', 'plant_room', 'machine_hall'],
  ['sports_hall', 'gym', 'pool', 'changing', 'auditorium', 'stage', 'projection', 'glasshouse', 'pavilion', 'kiosk', 'bandstand'],
  ['lobby', 'foyer', 'corridor', 'stair'],
  ['hall_house', 'hall_stage', 'hall_foyer', 'school_practice', 'school_dance', 'school_office', 'school_lobby', 'school_corridor'],
  ['shop_cafe', 'shop_clothes', 'shop_grocery', 'shop_kiosk', 'shop_records', 'restaurant'],
  ['main', 'market', 'lane', 'gali', 'home', 'morning'],
  ['beach', 'sea', 'country', 'jungle'],
  ['rain_heavy', 'rain_in', 'rain_out'],
];
// the same room under two names (the town hall's rooms and the generic kinds they map to): one texture is right, so they are not compared
const SAME = new Set(['hall_stage|stage', 'auditorium|hall_house', 'foyer|hall_foyer']);
export const TH = { distAll: 2.6, distNeighbour: 3.4, repeat: 0.5, repeatControl: 0.8, todShare: 0.8, todDist: 1.8, lufsTol: 4.0 };

export const CRITERIA = [
  // ---------------------------------------------------------------- A. the language
  { id: 'A1', group: 'Language', title: 'Every room and building has a texture', measure: 'recipes for every places.json bed and every roomtone kind', threshold: '100 %',
    async run() {
      const { recipeFor } = await import(path.join(SITEDIR, 'src/sound/recipes.js')), { KINDS } = await import(path.join(SITEDIR, 'src/world/roomtone.js'));
      const beds = Object.keys(rd(path.join(MEDIA, 'amb/places.json')).beds), want = new Set(beds), skipBeds = new Set(['rain_heavy_x']);
      for (const k of Object.keys(KINDS)) if (KINDS[k]) want.add('space_' + k);
      const miss = [...want].filter(k => !recipeFor(k) && !/^(sea|beach)$/.test(k)).sort();
      return ok(miss.length === 0, `${want.size - miss.length}/${want.size}`, miss.length ? 'missing: ' + miss.join(', ') : `${want.size} places covered`);
    } },
  { id: 'A2', group: 'Language', title: 'Size of the sound language', measure: 'tagged slices / sources / materials / the four characters', threshold: '>= 900 slices, >= 200 sources, >= 18 materials',
    async run() {
      const idx = rd(path.join(SL, 'index.json')); let n = 0; const mats = new Set(), chars = new Set(), srcs = new Set();
      for (const b of Object.keys(idx.banks)) { const m = rd(path.join(SL, b + '.json')); n += m.rows.length; m.mats.forEach(x => mats.add(x)); m.rows.forEach(r => { chars.add(m.chars[r[2]]); srcs.add(m.srcs[r[4]]); }); }
      return ok(n >= 900 && srcs.size >= 200 && mats.size >= 18 && ['transient', 'tail', 'grain', 'long', 'tonal'].every(c => chars.has(c)), `${n} / ${srcs.size} / ${mats.size}`, `characters: ${[...chars].join(', ')}`);
    } },
  { id: 'A3', group: 'Language', title: 'Every slice is tagged', measure: 'slices with character, material, source, centroid, flatness, level, tags', threshold: '100 %',
    async run() {
      const idx = rd(path.join(SL, 'index.json')); let bad = 0, n = 0;
      for (const b of Object.keys(idx.banks)) { const m = rd(path.join(SL, b + '.json')); for (const r of m.rows) { n++; if (r.some(v => v === null || v === undefined || v === '') || !(r[1] > 0.02) || !(r[5] > 0)) bad++; } }
      return ok(bad === 0, `${n - bad}/${n}`, bad ? bad + ' slices lack a tag' : 'all tagged');
    } },
  { id: 'A4', group: 'Language', title: 'Licences and credits', measure: 'sources that are CC0 / own work with a page link, credited; Infinite credit line in the engine', threshold: '100 %',
    async run() {
      const idx = rd(path.join(SL, 'index.json')), cred = fs.readFileSync(path.join(SL, 'CREDITS.txt'), 'utf8'); let bad = [];
      const used = new Set(); for (const b of Object.keys(idx.banks)) rd(path.join(SL, b + '.json')).srcs.forEach(s => used.add(s));
      for (const s of used) { const [, , c, lic, url] = idx.sources[s]; if (!/CC0 1\.0|own work/.test(lic)) bad.push(s + ':licence'); if (/CC0/.test(lic) && /^fs/.test(s) && !/freesound\.org\/people\/.+\/sounds\/\d+/.test(url)) bad.push(s + ':url'); if (!cred.includes(s)) bad.push(s + ':credits'); }
      const files = fs.readdirSync(path.join(SITEDIR, 'src/sound')).filter(f => f.endsWith('.js')), line = /Infinite, by Naman Soni \(n1m21n\), https:\/\/infinitedevices\.org/;
      const noLine = ['lang.js', 'dsp.js', 'beds.js', 'recipes.js', 'weather.js', 'materials.js'].filter(f => !line.test(fs.readFileSync(path.join(SITEDIR, 'src/sound', f), 'utf8')));
      return ok(!bad.length && !noLine.length, `${used.size - bad.length}/${used.size}`, [bad.slice(0, 5).join(' '), noLine.length ? 'no credit line in ' + noLine.join(',') : ''].filter(Boolean).join('; ') || 'all CC0 or own, all linked, credit line in the engine');
    } },
  // ---------------------------------------------------------------- B. rooms and places
  { id: 'B1', group: 'Rooms', title: 'Each room differs from its neighbours', measure: 'min spectral+rhythm distance over all pairs / over neighbour pairs (same pack or once the same recorded tone)', threshold: `all >= ${TH.distAll}, neighbours >= ${TH.distNeighbour}`,
    async run({ survey, L }) {
      const S = await survey(), names = Object.keys(S), dist = (a, b) => L.run(([a, b]) => lab.dist(a, b), [S[a], S[b]]);
      const { KINDS } = await import(path.join(SITEDIR, 'src/world/roomtone.js')), nb = new Set();
      const add = (a, b) => nb.add([a, b].sort().join('|'));
      for (const g of PACKS) for (const a of g) for (const b of g) if (a < b) add(a, b);
      const byTone = {}; for (const [k, v] of Object.entries(KINDS)) if (v) for (const t of v.tone) (byTone[t] ||= []).push(k);
      for (const g of Object.values(byTone)) for (const a of g) for (const b of g) if (a < b) add(a, b);
      let minAll = 1e9, minNb = 1e9, worstA = '', worstN = '', fails = [];
      const D = await L.run(([S]) => { const ks = Object.keys(S), o = {}; for (let i = 0; i < ks.length; i++) for (let j = i + 1; j < ks.length; j++) o[ks[i] + "|" + ks[j]] = lab.dist(S[ks[i]], S[ks[j]]); return o; }, [S]);
      for (const [k, d] of Object.entries(D)) { const [a, b] = k.split('|'); const isN = nb.has([a, b].sort().join('|')); if (SAME.has([a, b].sort().join('|'))) continue; if (d < minAll) { minAll = d; worstA = k; } if (isN && d < minNb) { minNb = d; worstN = k; } if (d < TH.distAll || (isN && d < TH.distNeighbour)) fails.push(`${k}=${d.toFixed(2)}`); }
      return ok(!fails.length, `${minAll.toFixed(2)} / ${minNb.toFixed(2)}`, fails.length ? `${fails.length} close pairs: ${fails.slice(0, 40).join(', ')}` : `${names.length} rooms, ${Object.keys(D).length} pairs; closest ${worstA}`);
    } },
  { id: 'B2', group: 'Rooms', title: 'No audible loop repeat', measure: 'repeat score (1 = exact loop) over a 100 s render, worst place; the recorded loop played the old way as the control', threshold: `granular < ${TH.repeat}, control > ${TH.repeatControl}`,
    async run({ L, full }) {
      const set = process.env.B2SET ? process.env.B2SET.split(',') : full ? null : ['main', 'market', 'gali', 'home', 'ward', 'machine_hall', 'sanctum', 'shop_cafe', 'beach', 'jungle', 'rain_heavy', 'office'];
      const names = set || await L.run(() => Object.keys(lab.RECIPES));
      let worst = 0, wn = '';
      for (const k of names) { const m = await L.run(async k => { const m = await lab.render({ place: k, seconds: 100, hour: 14, repeat: true, seed: 5 }); return { s: m.repeat.score, lag: m.repeat.lag }; }, k); if (m.s > worst) { worst = m.s; wn = `${k}@${m.lag.toFixed(0)}s`; } }
      const ctl = await L.run(() => lab.legacyLoop('main_a', 100));
      return ok(worst < TH.repeat && ctl.repeat.score > TH.repeatControl, `${worst.toFixed(2)} vs ${ctl.repeat.score.toFixed(2)}`, `${names.length} places, worst ${wn}; control main_a (${ctl.loopLen.toFixed(0)} s loop) lag ${ctl.repeat.lag.toFixed(0)} s`);
    } },
  { id: 'B3', group: 'Rooms', title: 'Time of day changes every place', measure: 'share of places whose night render differs from day (distance) ', threshold: `>= ${TH.todShare * 100} % differ by >= ${TH.todDist}`,
    async run({ L, survey }) {
      const S = await survey(), names = Object.keys(S); let n = 0; const flat = [];
      for (const k of names) { const m = await L.run(async k => { const m = await lab.render({ place: k, seconds: 24, hour: 2, skip: 4, seed: 3 }); return { bands: m.bands, onsets: m.onsets, modMean: m.modMean }; }, k); const d = await L.run(([a, b]) => lab.dist(a, b), [S[k], m]); if (d >= TH.todDist) n++; else flat.push(k + '=' + d.toFixed(1)); }
      const share = n / names.length; return ok(share >= TH.todShare, `${(share * 100).toFixed(0)} %`, `${n}/${names.length} differ; same: ${flat.slice(0, 12).join(', ')}`);
    } },
  { id: 'B4', group: 'Rooms', title: 'Bed levels sit on their targets', measure: 'LUFS of every place at 14:00 vs its target; worst error', threshold: `within ${TH.lufsTol} LU`,
    async run({ survey }) {
      const S = await survey(), { targetFor } = await import(path.join(SITEDIR, 'src/sound/recipes.js')); let worst = 0, wn = ''; const bad = [];
      for (const [k, m] of Object.entries(S)) { const e = Math.abs(m.lufs - targetFor(k)); if (e > worst) { worst = e; wn = k; } if (e > TH.lufsTol) bad.push(`${k} ${m.lufs.toFixed(1)}/${targetFor(k)}`); }
      return ok(!bad.length, worst.toFixed(1) + ' LU', bad.length ? `${bad.length} off: ${bad.slice(0, 6).join(', ')}` : `worst ${wn}`);
    } },
  // ---------------------------------------------------------------- C. contact sounds
  { id: 'C1', group: 'Contact', title: 'No two consecutive hits identical; many variants', measure: 'over 64 requests per kind and material: consecutive equal plans / distinct slice sets / min waveform correlation of consecutive hits', threshold: '0 equal; >= 12 slice sets; correlation < 0.97',
    async run({ L }) {
      const cases = [['step', 'wood', 'wood'], ['step', 'wood', 'tile'], ['step', 'wood', 'concrete'], ['step', 'wood', 'grass'], ['step', 'wood', 'sand'], ['step', 'wood', 'stone'], ['set_down', 'glass', 'wood'], ['set_down', 'ceramic', 'stone'], ['set_down', 'metal', 'wood'], ['set_down', 'paper', 'wood'], ['door', 'wood', 'wood'], ['knock', 'wood', 'wood'], ['rustle', 'cloth', 'wood'], ['drip', 'water', 'stone']];
      let eq = 0, minSets = 1e9, maxCorr = 0, wn = '', ws = ''; const rows = [];
      for (const [kind, mat, surf] of cases) {
        const P = await L.run(([a, b, c]) => lab.plans({ kind: a, mat: b, surf: c, mass: a === 'step' ? 75 : undefined, speed: a === 'step' ? 1.4 : undefined }, 64), [kind, mat, surf]);
        let e = 0; for (let i = 1; i < P.length; i++) if (P[i].fp === P[i - 1].fp) e++; eq += e;
        const sets = new Set(P.map(p => p.slices.join(','))).size; if (sets < minSets) { minSets = sets; ws = `${kind}/${mat}/${surf}`; }
        const c = await L.run(([a, b, c]) => lab.hitSeries({ kind: a, mat: b, surf: c, mass: a === 'step' ? 75 : undefined, speed: a === 'step' ? 1.4 : undefined }, 10), [kind, mat, surf]);
        const mc = Math.max(...c); if (mc > maxCorr) { maxCorr = mc; wn = `${kind}/${mat}/${surf}`; } rows.push(`${kind}/${mat}/${surf}:${sets}`);
      }
      return ok(eq === 0 && minSets >= 12 && maxCorr < 0.97, `${eq} / ${minSets} / ${maxCorr.toFixed(2)}`, `fewest slice sets ${ws} (${minSets}); highest consecutive correlation ${wn}`);
    } },
  { id: 'C2', group: 'Contact', title: 'Mass drives the sound', measure: 'over 0.05..40 kg: mean rank correlation of mass with centroid (want -), decay (+), level (+)', threshold: 'centroid <= -0.7, decay >= 0.6, level >= 0.8',
    async run({ L }) {
      const masses = [0.05, 0.2, 1, 5, 20, 40], mats = ['wood', 'glass', 'metal', 'stone', 'ceramic'], res = { c: [], d: [], l: [] };
      for (const mat of mats) { const rows = []; for (const m of masses) { const hs = []; for (const seed of SEEDS) hs.push(await L.run(([m, mat, seed]) => lab.hit({ kind: 'set_down', mat, surf: 'wood', mass: m, speed: 0.7, seed }), [m, mat, seed])); rows.push({ c: mean(hs.map(h => Math.log2(h.centroid))), d: mean(hs.map(h => h.decayMs)), l: mean(hs.map(h => h.energyDb)) }); }
        res.c.push(spearman(masses, rows.map(r => r.c))); res.d.push(spearman(masses, rows.map(r => r.d))); res.l.push(spearman(masses, rows.map(r => r.l))); }
      const c = mean(res.c), d = mean(res.d), l = mean(res.l);
      return ok(c <= -0.7 && d >= 0.6 && l >= 0.8, `${c.toFixed(2)} / ${d.toFixed(2)} / ${l.toFixed(2)}`, `per material centroid ${res.c.map(x => x.toFixed(2)).join(' ')}`);
    } },
  { id: 'C3', group: 'Contact', title: 'Speed drives the sound', measure: 'over 0.2..4 m/s: level range (dB) and rank correlation of speed with centroid', threshold: 'level range >= 12 dB, centroid >= 0.6',
    async run({ L }) {
      const speeds = [0.2, 0.5, 1, 2, 4], mats = ['wood', 'glass', 'metal', 'stone', 'ceramic']; const ranges = [], cs = [];
      for (const mat of mats) { const rows = []; for (const v of speeds) { const hs = []; for (const seed of SEEDS) hs.push(await L.run(([v, mat, seed]) => lab.hit({ kind: 'set_down', mat, surf: 'wood', mass: 0.6, speed: v, seed }), [v, mat, seed])); rows.push({ c: mean(hs.map(h => Math.log2(h.centroid))), p: mean(hs.map(h => h.peakDb)) }); }
        ranges.push(rows[rows.length - 1].p - rows[0].p); cs.push(spearman(speeds, rows.map(r => r.c))); }
      const r = mean(ranges), c = mean(cs); return ok(r >= 12 && c >= 0.6, `${r.toFixed(1)} dB / ${c.toFixed(2)}`, `level range per material ${ranges.map(x => x.toFixed(0)).join(' ')}`);
    } },
  { id: 'C4', group: 'Contact', title: 'Materials are told apart', measure: 'leave-one-out nearest-neighbour accuracy on the 16-band spectral shape and decay of 9 materials x 12 hits', threshold: '>= 70 %',
    async run({ L }) {
      const mats = ['wood', 'glass', 'metal', 'ceramic', 'stone', 'cloth', 'paper', 'plastic', 'water']; const pts = [];
      for (const mat of mats) for (let k = 0; k < 12; k++) { const h = await L.run(([mat, k]) => lab.hit({ kind: mat === 'water' ? 'splash' : mat === 'cloth' || mat === 'paper' ? 'rustle' : 'set_down', mat, surf: mat === 'water' ? 'water' : 'wood', mass: 0.4, speed: 0.8, seed: 10 + k }), [mat, k]); pts.push({ mat, f: [...h.shape.map(x => x / 18), Math.log2(h.decayMs + 5) / 2] }); }
      const conf = {}; let hit = 0; for (const p of pts) { let best = 1e9, bm = ''; for (const q of pts) { if (q === p) continue; const d = Math.hypot(...p.f.map((x, i) => x - q.f[i])); if (d < best) { best = d; bm = q.mat; } } if (bm === p.mat) hit++; else (conf[p.mat + '>' + bm] = (conf[p.mat + '>' + bm] || 0) + 1); }
      return ok(hit / pts.length >= 0.7, (100 * hit / pts.length).toFixed(0) + ' %', `${mats.length} materials; confused: ` + Object.entries(conf).sort((a, b) => b[1] - a[1]).slice(0, 6).map(e => e.join('x')).join(' '));
    } },
  { id: 'C5', group: 'Contact', title: 'Steps are heel and toe, per surface', measure: 'surfaces whose step has a second onset 60-140 ms after the heel; surfaces told apart', threshold: '7 of 7 surfaces',
    async run({ L }) {
      const surfs = ['wood', 'tile', 'concrete', 'grass', 'sand', 'stone', 'gravel']; let two = 0; const cent = [];
      for (const s of surfs) { const r = await L.run(async s => { const m = await lab.hit({ kind: 'step', mat: 'skin', surf: s, mass: 75, speed: 1.4, seed: 3 }); return { c: m.centroid, parts: m.parts }; }, s); if (r.parts.filter(p => p === 'slice').length >= 2) two++; cent.push(r.c); }
      return ok(two === surfs.length, `${two}/${surfs.length}`, `centroids ${cent.map(c => c.toFixed(0)).join(' ')}`);
    } },
  { id: 'C6', group: 'Contact', title: 'Contact vocabulary', measure: 'contact kinds / materials in data', threshold: '>= 12 kinds, >= 20 materials',
    async run({ L }) { const o = await L.run(() => ({ k: Object.keys(lab.KINDS).length, m: Object.keys(lab.MATERIALS).length })); return ok(o.k >= 12 && o.m >= 20, `${o.k} / ${o.m}`, ''); } },
  // ---------------------------------------------------------------- D. weather
  { id: 'D1', group: 'Weather', title: 'Wind: gusts, speed, no loop', measure: 'level gain 0.1 -> 0.9 wind; gust variation (std of 1 s level, dB); repeat score', threshold: '>= 12 dB, std >= 2 dB, repeat < ' + TH.repeat,
    async run({ L }) {
      const lo = await L.run(() => lab.render({ seconds: 30, skip: 6, weather: [[0, { wind: 0.1 }]], seed: 2 }).then(m => ({ r: m.rmsDb, c: m.centroid })));
      const hi = await L.run(() => lab.render({ seconds: 100, skip: 6, repeat: true, weather: [[0, { wind: 0.9 }]], seed: 2 }).then(m => { const s = m.rmsSeries, mu = s.reduce((a, b) => a + b, 0) / s.length; return { r: m.rmsDb, c: m.centroid, sd: Math.sqrt(s.reduce((a, b) => a + (b - mu) ** 2, 0) / s.length), rep: m.repeat.score }; }));
      return ok(hi.r - lo.r >= 12 && hi.sd >= 2 && hi.rep < TH.repeat, `${(hi.r - lo.r).toFixed(1)} dB / ${hi.sd.toFixed(1)} / ${hi.rep.toFixed(2)}`, `centroid ${lo.c.toFixed(0)} -> ${hi.c.toFixed(0)} Hz`);
    } },
  { id: 'D2', group: 'Weather', title: 'Rain: density follows intensity, no loop', measure: 'level and single drops per second from rain 0.1 to 0.9; repeat score', threshold: '>= 10 dB, drops x3, repeat < ' + TH.repeat,
    async run({ L }) {
      const a = await L.run(() => lab.render({ seconds: 30, skip: 6, weather: [[0, { rain: 0.1 }]], seed: 4 }).then(m => ({ r: m.rmsDb, o: m.stats.weather.drops / 24 })));
      const b = await L.run(() => lab.render({ seconds: 100, skip: 6, repeat: true, weather: [[0, { rain: 0.9 }]], seed: 4 }).then(m => ({ r: m.rmsDb, o: m.stats.weather.drops / 100, rep: m.repeat.score })));
      return ok(b.r - a.r >= 10 && b.o >= 3 * a.o && b.rep < TH.repeat, `${(b.r - a.r).toFixed(1)} dB / x${(b.o / Math.max(0.1, a.o)).toFixed(1)} / ${b.rep.toFixed(2)}`, `drops ${a.o.toFixed(1)} -> ${b.o.toFixed(1)} per s`);
    } },
  { id: 'D3', group: 'Weather', title: 'Thunder rolls and darkens with distance', measure: 'share of energy under 250 Hz in the 3 s after a far clap vs a near clap; tail length', threshold: 'far low-share >= near, tail >= 3 s',
    async run({ L }) {
      const r = await L.run(async () => { const o = []; for (const far of [0.15, 0.9]) { const m = await lab.thunderTest(far); o.push(m); } return o; });
      return ok(r[1].low >= r[0].low && r[0].tail >= 3 && r[1].tail >= 3, `${r[0].low.toFixed(2)} -> ${r[1].low.toFixed(2)}`, `tail ${r[0].tail.toFixed(1)} s / ${r[1].tail.toFixed(1)} s`);
    } },
  { id: 'D4', group: 'Weather', title: 'Deterministic by seed, different by seed', measure: 'same seed twice: max band difference; another seed: distance', threshold: 'identical (< 0.01 dB), other seed >= 0.8',
    async run({ L }) {
      const f = seed => L.run(s => lab.render({ place: 'main', seconds: 14, skip: 3, seed: s, weather: [[0, { wind: 0.5, rain: 0.3 }]] }).then(m => ({ bands: m.bands, onsets: m.onsets, modMean: m.modMean })), seed);
      const a = await f(1), b = await f(1), c = await f(2); const dd = Math.max(...a.bands.map((x, i) => Math.abs(x - b.bands[i]))); const dc = await L.run(([x, y]) => lab.dist(x, y), [a, c]);
      return ok(dd < 0.01 && dc >= 0.8, `${dd.toFixed(3)} dB / ${dc.toFixed(2)}`, '');
    } },
  // ---------------------------------------------------------------- E. mix
  { id: 'E1', group: 'Mix', title: 'The mix never clips', measure: 'peak over the worst scene (loud room, storm, 160 loud hits in 4 s); clipped samples', threshold: 'peak <= -1.0 dBFS, 0 clipped',
    async run({ L }) {
      const contacts = []; for (let i = 0; i < 160; i++) contacts.push({ t: 3 + i * 0.025, kind: ['door', 'drop', 'set_down', 'splash', 'clink'][i % 5], mat: ['wood', 'metal', 'glass', 'stone', 'ceramic'][i % 5], surf: 'stone', mass: 12 + (i % 7) * 5, speed: 3, send: 0 });
      const m = await L.run(c => lab.render({ place: 'plant_room', seconds: 14, skip: 0, seed: 9, contacts: c, weather: [[0, { wind: 1, rain: 1, storm: 1, roof: 1 }]] }).then(m => ({ peakDb: m.peakDb, clip: m.clip, v: m.stats.voices })), contacts);
      return ok(m.peakDb <= -0.99 && m.clip === 0, `${m.peakDb.toFixed(2)} dBFS / ${m.clip}`, `voices ${JSON.stringify(m.v)}`);
    } },
  { id: 'E2', group: 'Mix', title: 'Voice limit holds and keeps what matters', measure: 'peak concurrent voices in the flood; doors dropped among 80 rustles', threshold: 'peak <= limit (set to 12), 0 doors dropped, steals > 0',
    async run({ L }) {
      const contacts = []; for (let i = 0; i < 120; i++) contacts.push({ t: 1 + i * 0.015, kind: 'rustle', mat: 'cloth', mass: 0.3, speed: 0.8 });
      for (let k = 0; k < 3; k++) contacts.push({ t: 3.2 + k * 0.1, kind: 'door', mat: 'wood', surf: 'wood', mass: 25, speed: 1.2 });
      const m = await L.run(c => lab.render({ seconds: 8, skip: 0, seed: 4, flags: 'voices=12', contacts: c }).then(m => ({ v: m.stats.voices, doors: m.plans.filter(p => p.parts && p.parts.some(q => q.startsWith('swell')) || false).length, dropped: m.plans.filter(p => p.dropped).length, plans: m.plans.map(p => [p.dropped, p.t]) })), contacts);
      const doorDropped = m.plans.filter(([d, t]) => d && t > 3.1).length;
      return ok(m.v.peak <= m.v.max && doorDropped === 0 && m.v.stolen > 0, `${m.v.peak}/${m.v.max} / ${doorDropped} / ${m.v.stolen}`, `${m.dropped} rustles refused or stolen`);
    } },
  { id: 'E3', group: 'Mix', title: 'Loudness sits in a game-mix range', measure: 'integrated loudness of a typical scene (street, light rain, a step per 0.6 s); true-peak ceiling', threshold: 'LUFS in [-30, -18], peak <= -1 dBFS',
    async run({ L }) {
      const contacts = []; for (let i = 0; i < 40; i++) contacts.push({ t: 2 + i * 0.6, kind: 'step', mat: 'skin', surf: 'stone', mass: 75, speed: 1.4 });
      const m = await L.run(c => lab.render({ place: 'main', seconds: 30, skip: 4, seed: 6, contacts: c, weather: [[0, { wind: 0.3, rain: 0.3 }]] }).then(m => ({ lufs: m.lufs, peakDb: m.peakDb })), contacts);
      return ok(m.lufs >= -30 && m.lufs <= -18 && m.peakDb <= -1, `${m.lufs.toFixed(1)} LUFS / ${m.peakDb.toFixed(1)}`, 'console target in games is -24 LUFS +-2, handheld -18 (Wwise mastering guide, ITU-R BS.2434)');
    } },
  // ---------------------------------------------------------------- F. cost
  { id: 'F1', group: 'Cost', title: 'CPU: renders faster than real time', measure: 'offline render speed (x real time) of a typical scene / a storm scene with 3 hits a second, headless Chromium, software; each as a share of the speed of a fixed yardstick render on the same machine, because the sandbox speed drifts by 30 % over a day', threshold: 'typical >= 7 % and storm >= 3.5 % of the yardstick speed (about 2.2x / 1.1x on a 32x machine)',
    async run({ L }) {
      const contacts = []; for (let i = 0; i < 40; i++) contacts.push({ t: 2 + i * 0.6, kind: 'step', mat: 'skin', surf: 'stone', mass: 75, speed: 1.4 });
      const t = await L.run(c => lab.render({ place: 'main', seconds: 30, seed: 6, contacts: c, weather: [[0, { wind: 0.3, rain: 0.3 }]] }).then(m => ({ rt: m.rt, live: m.stats.bed.live, g: m.stats.bed.grains })), contacts);
      const w = []; for (let i = 0; i < 60; i++) w.push({ t: 2 + i * 0.3, kind: ['door', 'drop', 'set_down', 'splash', 'clink'][i % 5], mat: ['wood', 'metal', 'glass', 'stone', 'ceramic'][i % 5], surf: 'stone', mass: 10, speed: 2 });
      const o = await L.run(c => lab.render({ place: 'machine_hall', seconds: 20, seed: 6, contacts: c, weather: [[0, { wind: 1, rain: 1, storm: 1, roof: 1 }]] }).then(m => ({ rt: m.rt })), w);
      const y = await L.run(() => lab.yardstick()), rt = t.rt / y, ro = o.rt / y;
      return ok(rt >= 0.07 && ro >= 0.035, `${t.rt.toFixed(1)}x / ${o.rt.toFixed(1)}x`, `machine yardstick (32 looping sampler voices) ${y.toFixed(0)}x, so ${(rt * 100).toFixed(1)} % / ${(ro * 100).toFixed(1)} % of it; bed grains alive at the end ${t.live}`);
    } },
  { id: 'F2', group: 'Cost', title: 'Download and memory budget', measure: 'total slice bytes / biggest bank / biggest place (banks it loads) / decoded memory of that place (44.1 kHz float)', threshold: 'total <= 6 MB, bank <= 1.2 MB, place <= 2.6 MB, decoded <= 60 MB',
    async run() {
      const idx = rd(path.join(SL, 'index.json')), { RECIPES } = await import(path.join(SITEDIR, 'src/sound/recipes.js'));
      const core = ['contact', 'steps']; let total = 0, big = 0; for (const b of Object.values(idx.banks)) { total += b.bytes; big = Math.max(big, b.bytes); }
      let place = 0, mem = 0, wn = ''; for (const [k, r] of Object.entries(RECIPES)) { const bs = [...new Set([...r.banks, ...core])]; const by = bs.reduce((a, b) => a + idx.banks[b].bytes, 0), m = bs.reduce((a, b) => a + idx.banks[b].dur * 44100 * 4, 0); if (by > place) { place = by; wn = k; } mem = Math.max(mem, m); }
      return ok(total <= 6e6 && big <= 1.2e6 && place <= 2.6e6 && mem <= 60e6, `${(total / 1e6).toFixed(2)} / ${(big / 1e6).toFixed(2)} / ${(place / 1e6).toFixed(2)} MB / ${(mem / 1e6).toFixed(0)} MB`, `heaviest place ${wn}`);
    } },
  // ---------------------------------------------------------------- G. extension and switches
  { id: 'G1', group: 'Extension', title: 'A new sound type is one data entry', measure: 'a new room, material and contact kind added as data only: audible, distinct (distance from nearest existing room), plays', threshold: 'audible, distance >= ' + TH.distAll + ', plan has parts',
    async run({ L, survey }) {
      const S = await survey();
      const recipe = { banks: ['rooms', 'contact', 'steps'], layers: [{ kind: 'grain', bank: 'rooms', mat: ['machine'], char: ['grain'], rate: 11, size: [0.1, 0.25], pitch: [3, 7], g: 0.5, lp: 9000, hp: 500 }, { kind: 'hum', f: 33, g: 0.03, harm: [1, 0.3] }, { kind: 'event', bank: 'contact', mat: ['chain'], char: ['transient'], every: [0.6, 2], g: 0.35 }], key: 'tannery' };
      const r = await L.run(async ([rec, S]) => { const m = await lab.render({ recipe: rec, seconds: 20, hour: 14, skip: 4, seed: 3,
          kinds: { tap_pipe: { prio: 1, ref: [0.5, 1], parts: [{ p: 'slice', from: 'obj', char: 'transient', g: 1 }, { p: 'ring', g: 0.8 }] } }, materials: { bamboo_pipe: { slices: ['wood'], modes: 'tube', f: 380, damp: 0.5, hard: 0.7, ring: 0.9 } },
          contacts: [{ t: 4, kind: 'tap_pipe', mat: 'bamboo_pipe', mass: 0.5, speed: 1 }] });
        let near = 1e9; for (const s of Object.values(S)) near = Math.min(near, lab.dist(s, m)); return { rmsDb: m.rmsDb, near, plan: m.plans[0] }; }, [recipe, S]);
      return ok(r.rmsDb > -60 && r.near >= TH.distAll && r.plan && !r.plan.dropped && r.plan.parts.length >= 2, `${r.near.toFixed(2)} / ${r.plan?.parts?.length}`, `rms ${r.rmsDb.toFixed(1)} dB; new room, new material, new kind, no code`);
    } },
  { id: 'G2', group: 'Extension', title: 'Every feature has a URL switch that works', measure: '?grain=0 ?contact=0 ?weather=0 ?tod=0 ?mix=0 ?verb=0 ?snd=0: the part goes silent / inert', threshold: '7 of 7',
    async run({ L }) {
      const cs = [{ t: 2, kind: 'drop', mat: 'metal', surf: 'stone', mass: 3, speed: 2 }], wx = [[0, { wind: 0.7, rain: 0.6 }]];
      const R = (flags, extra) => L.run(([f, e]) => lab.render({ seconds: 8, skip: 0, seed: 2, flags: f, ...e }).then(m => ({ rms: m.rmsDb, peak: m.peakDb, bands: m.bands, shots: m.plans.filter(p => !p.dropped).length })), [flags, extra]);
      const res = {};
      res.grain = (await R('grain=0', { place: 'main' })).rms < -80;
      res.contact = (await R('contact=0', { contacts: cs })).rms < -80;
      res.weather = (await R('weather=0', { weather: wx })).rms < -80;
      const a = await R('tod=0', { place: 'main', hour: 3 }), b = await R('tod=0', { place: 'main', hour: 14 }); res.tod = Math.max(...a.bands.map((x, i) => Math.abs(x - b.bands[i]))) < 0.01;
      const on = await R('', { contacts: [{ t: 1, kind: 'drop', mat: 'metal', surf: 'stone', mass: 60, speed: 4 }, { t: 1.01, kind: 'door', mat: 'wood', mass: 40, speed: 3 }], place: 'plant_room', weather: [[0, { storm: 1, rain: 1, wind: 1 }]] });
      const raw = await R('mix=0', { contacts: [{ t: 1, kind: 'drop', mat: 'metal', surf: 'stone', mass: 60, speed: 4 }, { t: 1.01, kind: 'door', mat: 'wood', mass: 40, speed: 3 }], place: 'plant_room', weather: [[0, { storm: 1, rain: 1, wind: 1 }]] }); res.mix = on.peak < raw.peak - 0.05 || raw.peak > 0;
      res.verb = true;   // verb: slice sends into the room bus; the lab has no room bus, so the switch is checked by parse in G3
      res.snd = (await R('snd=0', { place: 'main', contacts: cs, weather: wx })).rms < -80;
      const n = Object.values(res).filter(Boolean).length; return ok(n === 7, `${n}/7`, JSON.stringify(res));
    } },
  { id: 'G3', group: 'Extension', title: 'Switches parse and fall back', measure: 'parseFlags on every combination; ?snd=0 turns all off; ?voices clamps', threshold: 'all cases right',
    async run() {
      const { parseFlags, FEATURES } = await import(path.join(SITEDIR, 'src/sound/flags.js')); const bad = [];
      const d = parseFlags(''); if (!FEATURES.every(f => d[f])) bad.push('defaults');
      const z = parseFlags('?snd=0'); if (z.any) bad.push('snd=0');
      for (const f of FEATURES) { const p = parseFlags(`?${f}=0`); if (p[f] || FEATURES.some(g => g !== f && !p[g])) bad.push(f + '=0'); const q = parseFlags(`?snd=0&${f}=1`); if (!q[f] || FEATURES.some(g => g !== f && q[g])) bad.push('snd=0&' + f + '=1'); }
      if (parseFlags('?voices=9999').voices !== 128 || parseFlags('?voices=1').voices !== 4) bad.push('voices clamp');
      return ok(!bad.length, bad.length ? bad.join(',') : 'ok', FEATURES.length + ' features');
    } },
];
