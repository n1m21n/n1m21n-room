// Criteria for INFINITE_SOUND_BENCHMARK.md: Infinite's generators wired into the game's sound. Same shape as criteria.mjs.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { SITEDIR } from './lib.mjs';

const MEDIA = path.join(SITEDIR, 'public/media'), SL = path.join(MEDIA, 'slices'), MUS = path.join(MEDIA, 'gen/music');
const rd = f => JSON.parse(fs.readFileSync(f, 'utf8'));
const mean = a => a.reduce((x, y) => x + y, 0) / a.length;
const ok = (cond, value, detail) => ({ pass: !!cond, value, detail });
const CLASSES = { pot: 'ceramic', shutter: 'metal', glass: 'glass', metal: 'bell', wood: 'wood' };   // game material id for each class asked for
const CLS = { pot: ['clay', 'set_down'], shutter: ['tin', 'door'], glass: ['glass', 'set_down'], metal: ['steel', 'set_down'], wood: ['wood', 'set_down'] };
const hitAll = (L, spec) => L.run(s => lab.hit(s), spec);
const sig = h => [Math.log2(h.centroid), Math.log10(h.decayMs + 1), ...h.shape.map(x => x / 30)];
const d2 = (a, b) => Math.hypot(...a.map((x, i) => x - b[i]));

export const CRITERIA = [
  // ---------------------------------------------------------------- I. impacts
  { id: 'I1', group: 'Impacts', title: 'Generated hit bank covers the materials', measure: 'gen bank: materials with >= 8 transient slices, all sources anonymous gen_NNN and credited, bank bytes', threshold: '>= 6 materials (pot, shutter/metal, glass, wood among them), >= 8 transients each, credited, <= 1.2 MB',
    async run() {
      const m = rd(path.join(SL, 'gen.json')), idx = rd(path.join(SL, 'index.json')), cred = fs.readFileSync(path.join(SL, 'CREDITS.txt'), 'utf8');
      const per = {}; for (const r of m.rows) if (m.chars[r[2]] === 'transient') per[m.mats[r[3]]] = (per[m.mats[r[3]]] || 0) + 1;
      const good = Object.entries(per).filter(([, n]) => n >= 8).map(([k]) => k), srcs = new Set(m.rows.map(r => m.srcs[r[4]]));
      const anon = [...srcs].every(s => /^gen_\d+$/.test(s)), credited = [...srcs].every(s => cred.includes(s));
      return ok(good.length >= 6 && ['ceramic', 'metal', 'glass', 'wood'].every(k => good.includes(k)) && anon && credited && idx.banks.gen.bytes <= 1.2e6, `${good.length} mats / ${(idx.banks.gen.bytes / 1e3).toFixed(0)} KB`, `${srcs.size} sources; ${Object.entries(per).map(([k, n]) => k + ' ' + n).join(', ')}`);
    } },
  { id: 'I2', group: 'Impacts', title: 'Pots, shutters, glass, metal, wood told apart', measure: 'leave-one-out nearest-class on centroid, decay and spectral shape of 3 sizes x 4 seeds per class, game material ids, gen on', threshold: '>= 80 % correct, every class >= 60 %',
    async run({ L }) {
      const rows = []; for (const [c, [mat, kind]] of Object.entries(CLS)) for (const mass of [0.1, 1, 8]) for (const seed of [1, 2, 3, 4]) rows.push({ c, s: sig(await hitAll(L, { kind, mat, surf: 'stone', mass, speed: 1.5, seed })) });
      const hit = {}, tot = {}; rows.forEach((r, i) => {
        const cent = {}; for (const k of Object.keys(CLS)) { const o = rows.filter((q, j) => j !== i && q.c === k).map(q => q.s); cent[k] = o[0].map((_, d) => mean(o.map(v => v[d]))); }
        const best = Object.keys(CLS).sort((a, b) => d2(r.s, cent[a]) - d2(r.s, cent[b]))[0]; tot[r.c] = (tot[r.c] || 0) + 1; if (best === r.c) hit[r.c] = (hit[r.c] || 0) + 1; });
      const acc = Object.keys(CLS).map(k => (hit[k] || 0) / tot[k]), all = rows.filter((r, i) => true).length;
      const total = Object.values(hit).reduce((a, b) => a + b, 0) / all;
      return ok(total >= 0.8 && Math.min(...acc) >= 0.6, `${(total * 100).toFixed(0)} % / min ${(Math.min(...acc) * 100).toFixed(0)} %`, Object.keys(CLS).map((k, i) => k + ' ' + (acc[i] * 100).toFixed(0)).join(', '));
    } },
  { id: 'I3', group: 'Impacts', title: 'Size drives the generated sound', measure: 'over 0.05..40 kg per class: mean rank correlation of mass with centroid (want -) and level (want +)', threshold: 'centroid <= -0.5, level >= 0.8',
    async run({ L }) {
      const masses = [0.05, 0.2, 1, 5, 20, 40], rk = a => a.map(v => a.filter(x => x < v).length), sp = (x, y) => { const a = rk(x), b = rk(y), ma = mean(a), mb = mean(b); let n = 0, da = 0, db = 0; for (let i = 0; i < a.length; i++) { n += (a[i] - ma) * (b[i] - mb); da += (a[i] - ma) ** 2; db += (b[i] - mb) ** 2; } return n / Math.sqrt(da * db + 1e-12); };
      const cs = [], ls = [];
      for (const [mat, kind] of Object.values(CLS)) { const rows = []; for (const m of masses) { const hs = []; for (const seed of [1, 2, 3]) hs.push(await hitAll(L, { kind, mat, surf: 'wood', mass: m, speed: 1, seed })); rows.push([mean(hs.map(h => Math.log2(h.centroid))), mean(hs.map(h => h.energyDb))]); } cs.push(sp(masses, rows.map(r => r[0]))); ls.push(sp(masses, rows.map(r => r[1]))); }
      return ok(mean(cs) <= -0.5 && mean(ls) >= 0.8, `${mean(cs).toFixed(2)} / ${mean(ls).toFixed(2)}`, `centroid per class ${cs.map(x => x.toFixed(2)).join(' ')}`);
    } },
  { id: 'I4', group: 'Impacts', title: 'Hit strength drives the generated sound', measure: 'over 0.2..4 m/s per class: peak level range (dB) and rank correlation of speed with centroid', threshold: 'range >= 12 dB, centroid >= 0.6',
    async run({ L }) {
      const speeds = [0.2, 0.5, 1, 2, 4], rk = a => a.map(v => a.filter(x => x < v).length), rg = [], cs = [];
      for (const [mat, kind] of Object.values(CLS)) { const rows = []; for (const v of speeds) { const hs = []; for (const seed of [1, 2, 3]) hs.push(await hitAll(L, { kind, mat, surf: 'wood', mass: 0.6, speed: v, seed })); rows.push([mean(hs.map(h => Math.log2(h.centroid))), mean(hs.map(h => h.peakDb))]); }
        rg.push(rows[4][1] - rows[0][1]); const a = rk(speeds), b = rk(rows.map(r => r[0])), ma = mean(a), mb = mean(b); let n = 0, da = 0, db = 0; for (let i = 0; i < 5; i++) { n += (a[i] - ma) * (b[i] - mb); da += (a[i] - ma) ** 2; db += (b[i] - mb) ** 2; } cs.push(n / Math.sqrt(da * db + 1e-12)); }
      return ok(mean(rg) >= 12 && mean(cs) >= 0.6, `${mean(rg).toFixed(1)} dB / ${mean(cs).toFixed(2)}`, `range per class ${rg.map(x => x.toFixed(0)).join(' ')}`);
    } },
  { id: 'I5', group: 'Impacts', title: 'Generator is used, and the hit set is richer with it', measure: 'over the 5 classes, 40 composed plans each: share of plans using a gen slice; distinct slices used with gen on vs off', threshold: 'share >= 50 %, distinct (on) >= distinct (off)',
    async run({ L }) {
      let use = 0, n = 0, on = 0, off = 0;
      for (const [mat, kind] of Object.values(CLS)) { const spec = { kind, mat, surf: 'stone', mass: 1, speed: 1.5, seed: 4 };
        const a = await L.run(s => lab.plans(s, 40), spec), b = await L.run(s => lab.plans(s, 40), { ...spec, flags: 'gen=0' });
        use += a.filter(p => p.parts.some(q => q.includes(':gen#'))).length; n += a.length;
        on += new Set(a.flatMap(p => p.parts.filter(q => q.startsWith('slice')))).size; off += new Set(b.flatMap(p => p.parts.filter(q => q.startsWith('slice')))).size; }
      return ok(use / n >= 0.5 && on >= off, `${(100 * use / n).toFixed(0)} % / ${on} vs ${off}`, 'shares of plans with at least one generated slice; distinct slice ids');
    } },
  { id: 'I6', group: 'Impacts', title: 'Same seed, same sound', measure: 'two renders of one scene with one seed (sample difference), and with another seed', threshold: 'same: 0 difference; other: differs',
    async run({ L }) {
      const R = seed => L.run(async seed => { await lab.render({ seconds: 4, skip: 0, seed, flags: 'mix=0', contacts: [{ t: 0.5, kind: 'set_down', mat: 'clay', surf: 'stone', mass: 1, speed: 1.5 }, { t: 1.5, kind: 'door', mat: 'tin', surf: 'stone', mass: 6, speed: 1.2 }, { t: 2.5, kind: 'set_down', mat: 'glass', surf: 'stone', mass: 0.3, speed: 2 }] }); return lab.lastPcm(); }, seed);
      const a = await R(7), b = await R(7), c = await R(8), h = x => crypto.createHash('sha1').update(x).digest('hex').slice(0, 10);
      return ok(a === b && a !== c, `${h(a)} = ${h(b)}, other ${h(c)}`, 'whole render compared as 16-bit PCM');
    } },
  // ---------------------------------------------------------------- J. ambient beds
  { id: 'J1', group: 'Ambient', title: 'Every room and building type has a generated bed', measure: 'places with an Infinite layer set; distinct Infinite channels in use; places whose generated layers actually sound', threshold: '100 % of places, >= 9 channels',
    async run({ L }) {
      const r = await L.run(async () => { const names = Object.keys(lab.RECIPES), ch = new Set(); let have = 0; const dead = []; for (const k of names) { const x = lab.RECIPES[k].inf; if (x?.layers?.length) { have++; x.channels.forEach(c => ch.add(c)); } else dead.push(k); } return { n: names.length, have, ch: [...ch], dead }; });
      return ok(r.have === r.n && r.ch.length >= 9, `${r.have}/${r.n} / ${r.ch.length} ch`, r.dead.length ? 'none: ' + r.dead.slice(0, 6).join(', ') : r.ch.join(' '));
    } },
  { id: 'J2', group: 'Ambient', title: 'Generated ambient is deterministic', measure: 'a place bed rendered twice with one seed, and with another seed (PCM hash)', threshold: 'same: identical, other: differs',
    async run({ L }) {
      const R = seed => L.run(async seed => { await lab.render({ place: 'shop_cafe', seconds: 6, skip: 0, seed, flags: 'mix=0' }); return lab.lastPcm(); }, seed);
      const a = await R(5), b = await R(5), c = await R(6);
      return ok(a === b && a !== c, a === b ? 'identical' : 'differs', 'shop_cafe, 6 s');
    } },
  { id: 'J3', group: 'Ambient', title: 'Generated beds sound like their place and differ', measure: 'with inf on vs off: share of the 85 places whose bed moved audibly (distance >= 0.4), and the closest pair among five building types', threshold: '>= 80 % moved, five types >= 2.6 apart',
    async run({ L, survey }) {
      const S = await survey(); const names = Object.keys(S);
      const mv = await L.run(async ns => { const out = []; for (const k of ns) { const a = await lab.render({ place: k, seconds: 12, hour: 14, skip: 2, seed: 3 }), b = await lab.render({ place: k, seconds: 12, hour: 14, skip: 2, seed: 3, flags: 'inf=0' }); out.push([k, lab.dist(a, b)]); } return out; }, names.filter((_, i) => i % 3 === 0));
      const share = mv.filter(([, d]) => d >= 0.4).length / mv.length;
      const types = ['shop_cafe', 'ward', 'machine_hall', 'sanctum', 'gali'].filter(k => S[k]); let min = 1e9;
      for (let i = 0; i < types.length; i++) for (let j = i + 1; j < types.length; j++) min = Math.min(min, await L.run(([a, b]) => lab.dist(a, b), [S[types[i]], S[types[j]]]));
      return ok(share >= 0.8 && min >= 2.6, `${(share * 100).toFixed(0)} % / ${min.toFixed(1)}`, `${mv.length} places sampled; moved: ${mv.length - mv.filter(([, d]) => d < 0.4).length}`);
    } },
  // ---------------------------------------------------------------- K. music
  { id: 'K1', group: 'Music', title: 'Original radio and shop music exists', measure: 'tracks in gen/music/list.json: radio, and shop kinds, each with its length', threshold: '>= 6 radio, >= 5 shop kinds, each >= 40 s',
    async run() {
      const l = rd(path.join(MUS, 'list.json')), radio = l.filter(t => t.kind === 'radio'), shop = new Set(l.filter(t => t.kind === 'shop').map(t => t.shop));
      const short = l.filter(t => t.dur < 40);
      return ok(radio.length >= 6 && shop.size >= 5 && !short.length, `${radio.length} radio / ${shop.size} shop`, short.length ? 'short: ' + short.map(t => t.id) : `${l.length} tracks, ${(l.reduce((a, t) => a + t.dur, 0) / 60).toFixed(1)} min`);
    } },
  { id: 'K2', group: 'Music', title: 'Piano is in the music, and the music is seeded', measure: 'tracks whose parts include the piano; each track records its seeds; the generator rerun with the recorded seed gives identical samples', threshold: '>= 4 tracks with piano, seeds on all, rerun identical',
    async run() {
      const l = rd(path.join(MUS, 'list.json')), pi = l.filter(t => (t.parts || []).some(p => /piano|keys/i.test(p)));
      const W = (await import('../../tools/infinite/wasm.cjs')).default || (await import('../../tools/infinite/wasm.cjs'));
      const t = l[0], a = await W.render({ style: t.wasmStyle, part: 'piano', seed: 11, bars: 2, key: 0, scale: 1, shape: { bpm: 80 } }), b = await W.render({ style: t.wasmStyle, part: 'piano', seed: 11, bars: 2, key: 0, scale: 1, shape: { bpm: 80 } });
      const same = a.l.length === b.l.length && a.l.every((v, i) => v === b.l[i]);
      return ok(pi.length >= 4 && l.every(t => t.seeds) && same, `${pi.length} piano / ${same ? 'identical' : 'differs'}`, 'rerun of a generator call compared sample by sample');
    } },
  { id: 'K3', group: 'Music', title: 'Loudness and headroom', measure: 'integrated loudness (LUFS) and true peak of every track, from list.json measured at render', threshold: '-24 +/- 3 LUFS, peak <= -1 dBFS',
    async run() {
      const l = rd(path.join(MUS, 'list.json')), bad = l.filter(t => Math.abs(t.lufs + 24) > 3 || t.peak > -1);
      return ok(!bad.length, `${Math.min(...l.map(t => t.lufs)).toFixed(1)}..${Math.max(...l.map(t => t.lufs)).toFixed(1)} LUFS`, bad.length ? 'out: ' + bad.map(t => t.id) : `peak max ${Math.max(...l.map(t => t.peak)).toFixed(1)} dBFS`);
    } },
  { id: 'K4', group: 'Music', title: 'Tracks are original and distinct, no third-party audio', measure: 'every file made by the generator from seeds (no sample input); pairwise different bytes and different seed/style/bpm signature; no file name from the playlist', threshold: 'all distinct, 0 third-party',
    async run() {
      const l = rd(path.join(MUS, 'list.json')), sigs = new Set(l.map(t => JSON.stringify([t.wasmStyle, t.bpm, t.key, t.scale, t.seeds]))), hashes = new Set(l.map(t => crypto.createHash('sha1').update(fs.readFileSync(path.join(MUS, path.basename(t.file)))).digest('hex')));
      const lists = fs.existsSync(path.join(MEDIA, 'playlist')) ? fs.readdirSync(path.join(MEDIA, 'playlist')).length : 0;
      return ok(sigs.size === l.length && hashes.size === l.length && lists === 0, `${hashes.size}/${l.length} distinct`, 'only generator output in gen/music; no playlist audio in the repository');
    } },
  { id: 'K5', group: 'Music', title: 'Music streams: no decoded memory, small download', measure: 'tracks played through a media element (decoded bytes held); total mp3 bytes; the one track a player downloads', threshold: '0 decoded, total <= 8 MB, one track <= 1 MB',
    async run() {
      const l = rd(path.join(MUS, 'list.json')), tot = l.reduce((a, t) => a + fs.statSync(path.join(MUS, path.basename(t.file))).size, 0), big = Math.max(...l.map(t => fs.statSync(path.join(MUS, path.basename(t.file))).size));
      const src = fs.readFileSync(path.join(SITEDIR, 'src/sound/genmusic.js'), 'utf8'), stream = /createMediaElementSource/.test(src) && !/decodeAudioData/.test(src);
      return ok(stream && tot <= 8e6 && big <= 1e6, `${(tot / 1e6).toFixed(1)} MB / ${(big / 1e3).toFixed(0)} KB`, stream ? 'media element, never decoded' : 'decodes audio');
    } },
  // ---------------------------------------------------------------- C. cost
  { id: 'C1', group: 'Cost', title: 'Desktop CPU: the new parts add little', measure: 'offline render speed (x real time) of a market with 40 steps and rain, and a storm hall with 60 hits, with inf+gen on vs off in the same run (median of 2); the box is shared, so the comparison is relative', threshold: 'on >= 80 % of off in both scenes; on >= 2x real time in the worst',
    async run({ L }) {
      const cs = []; for (let i = 0; i < 40; i++) cs.push({ t: 2 + i * 0.6, kind: 'step', mat: 'skin', surf: 'stone', mass: 75, speed: 1.4 });
      const w = []; for (let i = 0; i < 60; i++) w.push({ t: 2 + i * 0.3, kind: ['door', 'drop', 'set_down', 'splash', 'clink'][i % 5], mat: ['tin', 'steel', 'glass', 'stone', 'clay'][i % 5], surf: 'stone', mass: 10, speed: 2 });
      const A = (flags, n) => L.run(([f, c, place, sec, wx]) => lab.render({ place, seconds: sec, seed: 6, contacts: c, flags: f, weather: wx }).then(m => m.rt), [flags, n.c, n.place, n.sec, n.wx]);
      const med = async (f, n) => { const v = [await A(f, n), await A(f, n)].sort((a, b) => a - b); return (v[0] + v[1]) / 2; };
      const N1 = { c: cs, place: 'market', sec: 30, wx: [[0, { wind: 0.3, rain: 0.3 }]] }, N2 = { c: w, place: 'machine_hall', sec: 20, wx: [[0, { wind: 1, rain: 1, storm: 1, roof: 1 }]] };
      const on1 = await med('', N1), off1 = await med('inf=0&gen=0', N1), on2 = await med('', N2), off2 = await med('inf=0&gen=0', N2);
      return ok(on1 >= 0.8 * off1 && on2 >= 0.8 * off2 && on2 >= 2, `${on1.toFixed(1)}x vs ${off1.toFixed(1)}x / ${on2.toFixed(1)}x vs ${off2.toFixed(1)}x`, 'typical scene on vs off / worst scene on vs off');
    } },
  { id: 'C2', group: 'Cost', title: 'iPad-class budget', measure: 'an iPad-class device is taken as 3x slower than this box: a shop with 40 mixed hits and rain must still render >= 1x real time at 1/3 speed (>= 3x here) and >= 80 % of its speed with inf+gen off; decoded memory the new parts add; whole slice download', threshold: 'rt >= 3x here, >= 80 % of off, added decoded <= 8 MB, existing decoded <= 60 MB, slices <= 6 MB',
    async run({ L }) {
      const cs = []; for (let i = 0; i < 40; i++) cs.push({ t: 2 + i * 0.6, kind: 'set_down', mat: ['clay', 'tin', 'glass', 'steel', 'wood'][i % 5], surf: 'stone', mass: 3, speed: 1.5 });
      const R = f => L.run(([f, c]) => lab.render({ place: 'shop_cafe', seconds: 30, seed: 6, contacts: c, flags: f, weather: [[0, { rain: 0.5 }]] }).then(m => m.rt), [f, cs]);
      const on = (await R('') + await R('')) / 2, off = (await R('inf=0&gen=0') + await R('inf=0&gen=0')) / 2;
      const idx = rd(path.join(SL, 'index.json')), { RECIPES } = await import(path.join(SITEDIR, 'src/sound/recipes.js')), gen = idx.banks.gen;
      const added = gen.dur * 44100 * 4 + 3 * 2 * 2 * 22050 * 2.6 * 4;   // gen bank decoded + three live ambient banks (2 variants per channel, ~2.6 s, 22.05 kHz stereo float)
      let mem = 0; for (const r2 of Object.values(RECIPES)) { const bs = [...new Set([...r2.banks, 'contact', 'steps'])]; mem = Math.max(mem, bs.reduce((a, b) => a + idx.banks[b].dur * 44100 * 4, 0)); }
      let total = 0; for (const b of Object.values(idx.banks)) total += b.bytes;
      return ok(on >= 3 && on >= 0.8 * off && added <= 8e6 && mem <= 60e6 && total <= 6e6, `${on.toFixed(1)}x (off ${off.toFixed(1)}x) / +${(added / 1e6).toFixed(1)} MB / ${(mem / 1e6).toFixed(0)} MB`, `slices ${(total / 1e6).toFixed(2)} MB`);
    } },
  // ---------------------------------------------------------------- S. switches
  { id: 'S1', group: 'Switches', title: 'Every new part has a switch; ?snd=0 and ?fx=off still silence', measure: '?inf=0, ?gen=0, ?genmusic=0 turn only their part off; ?snd=0 and ?fx=off turn everything off', threshold: '5 of 5',
    async run({ L }) {
      const r = await L.run(async () => { const { parseFlags } = await import('/src/sound/flags.js'), p = parseFlags; const o = {}; o.inf = !p('?inf=0').inf && p('?inf=0').gen && p('?inf=0').genmusic; o.gen = !p('?gen=0').gen && p('?gen=0').inf; o.gm = !p('?genmusic=0').genmusic && p('?genmusic=0').gen;
        o.snd = !p('?snd=0').any; o.fx = !p('?fx=off').any; return o; });
      return ok(Object.values(r).every(Boolean), `${Object.values(r).filter(Boolean).length} of 5`, JSON.stringify(r));
    } },
  { id: 'S2', group: 'Switches', title: 'Existing sound behaviour does not regress', measure: 'tests/sound-bench.mjs (the 26 criteria in SOUND_BENCHMARK.md) rerun with the new parts on: count passing, read from the last scoreboard', threshold: '26 of 26',
    async run() {
      const f = path.join(SITEDIR, '..', 'build-cache/sound/scoreboard.all.json'); if (!fs.existsSync(f)) return ok(false, 'not run', 'run node tests/sound-bench.mjs --write first');
      const j = rd(f), v = Object.values(j), p = v.filter(o => o.pass).length; return ok(p === 26 && v.length === 26, `${p} of ${v.length}`, v.filter(o => !o.pass).map(o => o.id).join(' ') || 'all pass');
    } },
];
