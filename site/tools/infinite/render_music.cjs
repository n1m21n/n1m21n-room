// Original seeded music for the in-game radio and the shops, made by Infinite's Generate Samples engine (the same
// wasm the piano demo at https://infinitedevices.org/piano/ streams from; its Piano part is the PianoNode physical model).
// A track is a form of sections; a section is one engine loop per stem (piano, pads, bass, drums ...) at one seed, all at the track's
// pinned tempo, so stems and sections line up to the sample. Stems are summed with fixed gains, sections joined with a short
// crossfade, the result loudness-matched and encoded. The same spec gives the same samples (tests/sound/inf-criteria.mjs checks).
//   node tools/infinite/render_music.cjs [--only=id,id]
// Writes public/media/gen/music/<id>.mp3 and list.json. Infinite, by Naman Soni (n1m21n), https://infinitedevices.org (MIT)
const fs = require('fs'), path = require('path'), cp = require('child_process');
const g = require('./wasm.cjs'), wav = require('./wav.cjs');
const SITE = path.resolve(__dirname, '..', '..'), OUT = path.join(SITE, 'public', 'media', 'gen', 'music'), TMP = path.resolve(SITE, '..', 'build-cache', 'sound-gen-music');
fs.mkdirSync(OUT, { recursive: true }); fs.mkdirSync(TMP, { recursive: true });
const GAIN = { piano: 1, pads: 0.55, bass: 0.7, drums: 0.55, keys: 0.8, strings: 0.65, winds: 0.7, plucks: 0.6 };
const F = (parts, seeds) => seeds.map((s, i) => ({ parts: parts[i], seed: s }));
const A = ['pads'], B = ['pads', 'piano'];
// scale indices: 0 major, 1 natural minor, 2 harmonic minor, 3 melodic minor, 4 dorian, 5 phrygian, 6 lydian, 7 mixolydian, 9 major pentatonic, 10 minor pentatonic
const TRACKS = [
  { id: 'radio_1', kind: 'radio', title: 'Slow Morning', mood: 'calm', style: 'downtempo', bpm: 78, key: 2, scale: 1, shape: { tone: 0.1, energy: 0.1, space: 0.35, mood: -0.1 }, bars: 4,
    form: F([A, B, ['pads', 'piano', 'bass', 'drums'], ['pads', 'piano', 'bass', 'drums'], B, A], [11, 11, 12, 12, 11, 11]) },
  { id: 'radio_2', kind: 'radio', title: 'Quiet Hours', mood: 'tender', style: 'neo_classical', bpm: 72, key: 9, scale: 1, shape: { tone: 0, energy: -0.1, space: 0.45, mood: -0.25 }, bars: 4,
    form: F([['piano'], ['piano', 'strings'], ['piano', 'strings', 'pads'], ['piano', 'strings'], ['piano']], [21, 21, 22, 21, 23]) },
  { id: 'radio_3', kind: 'radio', title: 'Window Seat', mood: 'calm', style: 'ambient_piano', bpm: 64, key: 5, scale: 0, shape: { tone: 0.2, energy: -0.3, space: 0.6, mood: 0.2 }, bars: 4,
    form: F([A, B, ['piano'], B, A], [31, 31, 32, 31, 33]) },
  { id: 'radio_4', kind: 'radio', title: 'Pocket Change', mood: 'bright', style: 'lofi_beats', bpm: 82, key: 7, scale: 4, shape: { tone: 0, energy: 0.2, space: 0.2, mood: 0.2 }, bars: 4,
    form: F([['keys', 'pads'], ['keys', 'bass', 'drums'], ['keys', 'bass', 'drums', 'pads'], ['keys', 'bass', 'drums'], ['keys', 'pads']], [41, 41, 42, 41, 43]) },
  { id: 'radio_5', kind: 'radio', title: 'Last Tram', mood: 'tender', style: 'solo_piano', bpm: 68, key: 0, scale: 1, shape: { tone: -0.1, energy: -0.2, space: 0.4, mood: -0.3 }, bars: 4,
    form: F([['piano'], ['piano'], ['piano', 'pads'], ['piano']], [51, 52, 51, 53]) },
  { id: 'radio_6', kind: 'radio', title: 'Evening Rounds', mood: 'warm', style: 'library_jazz', bpm: 96, key: 10, scale: 7, shape: { tone: 0.1, energy: 0.1, space: 0.25, mood: 0.1 }, bars: 4,
    form: F([['keys', 'bass'], ['keys', 'bass', 'drums'], ['keys', 'bass', 'drums', 'winds'], ['keys', 'bass', 'drums'], ['keys']], [61, 61, 62, 61, 63]) },
  { id: 'shop_cafe', kind: 'shop', shop: 'cafe', title: 'Counter Talk', mood: 'warm', style: 'lofi_beats', bpm: 88, key: 3, scale: 4, shape: { tone: -0.1, energy: 0, space: 0.25, mood: 0.1 }, bars: 4,
    form: F([['piano', 'pads'], ['piano', 'bass', 'drums'], ['piano', 'bass', 'drums'], ['piano', 'pads']], [71, 71, 72, 71]) },
  { id: 'shop_clothes', kind: 'shop', shop: 'clothes', title: 'Fitting Room', mood: 'bright', style: 'future_garage', bpm: 84, key: 8, scale: 0, shape: { tone: 0.3, energy: 0.2, space: 0.4, mood: 0.3 }, bars: 4,
    form: F([['pads', 'keys'], ['pads', 'keys', 'bass', 'drums'], ['keys', 'bass', 'drums'], ['pads', 'keys']], [81, 81, 82, 81]) },
  { id: 'shop_grocery', kind: 'shop', shop: 'grocery', title: 'Aisle Light', mood: 'bright', style: 'downtempo', bpm: 92, key: 7, scale: 9, shape: { tone: 0.2, energy: 0.1, space: 0.2, mood: 0.3 }, bars: 4,
    form: F([['plucks', 'pads'], ['plucks', 'keys', 'bass', 'drums'], ['plucks', 'keys', 'bass'], ['plucks', 'pads']], [91, 91, 92, 91]) },
  { id: 'shop_records', kind: 'shop', shop: 'records', title: 'Side B', mood: 'warm', style: 'broken_beat_rhodes', bpm: 90, key: 0, scale: 7, shape: { tone: -0.1, energy: 0.1, space: 0.2, mood: 0 }, bars: 4,
    form: F([['keys', 'bass'], ['keys', 'bass', 'drums'], ['keys', 'bass', 'drums', 'pads'], ['keys', 'bass']], [101, 101, 102, 101]) },
  { id: 'shop_kiosk', kind: 'shop', shop: 'kiosk', title: 'Corner Set', mood: 'calm', style: 'tape_loop_polyphony', bpm: 70, key: 4, scale: 0, shape: { tone: 0, energy: -0.2, space: 0.5, mood: 0.1 }, bars: 4,
    form: F([['keys', 'pads'], ['keys', 'pads'], ['keys', 'pads', 'plucks'], ['keys', 'pads']], [111, 112, 111, 113]) },
];
exports.TRACKS = TRACKS;

// one track as float stereo at 48 kHz (deterministic: no clock, no Math.random)
async function renderTrack(T) {
  const XF = Math.round(0.03 * 48000), secs = [];
  for (const sec of T.form) {
    let L = null, R = null;
    for (const part of sec.parts) {
      const r = await g.render({ style: T.style, part: g.PART[part], seed: sec.seed, bars: T.bars, key: T.key, scale: T.scale, shape: { ...T.shape, bpm: T.bpm, variation: 0.5 } });
      if (!r) throw new Error(`${T.id}: ${part} gave no loop`);
      if (!L) { L = new Float32Array(r.l.length); R = new Float32Array(r.l.length); }
      const k = GAIN[part] ?? 0.7, n = Math.min(L.length, r.l.length); for (let i = 0; i < n; i++) { L[i] += r.l[i] * k; R[i] += r.r[i] * k; }
    }
    secs.push([L, R]);
  }
  const n = secs.reduce((a, s) => a + s[0].length, 0) - XF * (secs.length - 1), L = new Float32Array(n), R = new Float32Array(n); let at = 0;
  secs.forEach(([l, r], si) => {
    for (let i = 0; i < l.length; i++) {
      let a = 1; if (si > 0 && i < XF) a = i / XF; if (si < secs.length - 1 && i >= l.length - XF) a = (l.length - i) / XF;
      if (si > 0 && i < XF) { L[at + i] += l[i] * a; R[at + i] += r[i] * a; } else { L[at + i] += l[i] * a; R[at + i] += r[i] * a; }
    }
    at += l.length - XF;
  });
  return [L, R];
}
exports.renderTrack = renderTrack;

// the master chain: a gentle compressor (so a quiet piano passage is not 18 dB under the loud one) and a tone shelf measured per track
// (tests/sound/inf-criteria.mjs K6 measures the balance: bass share 8-60 %, level spread 1.5-9 dB)
const TONE = { radio_3: 11, radio_5: 5, shop_records: -7 };
function master(T) { return `acompressor=threshold=-26dB:ratio=4.5:attack=80:release=900:makeup=2,bass=g=${TONE[T.id] || 0}:f=160:w=0.8`; }
function loudness(file, pre) {   // integrated LUFS and true peak by ffmpeg's ebur128
  const r = cp.spawnSync('ffmpeg', ['-nostats', '-i', file, '-af', (pre ? pre + ',' : '') + 'ebur128=peak=true', '-f', 'null', '-'], { encoding: 'utf8' }).stderr;
  const I = [...r.matchAll(/I:\s+(-?[\d.]+) LUFS/g)].pop(), P = [...r.matchAll(/Peak:\s+(-?[\d.]+) dBFS/g)].pop();
  return { lufs: I ? +I[1] : NaN, peak: P ? +P[1] : NaN };
}
exports.loudness = loudness;

if (require.main === module) (async () => {
  const only = (process.argv.find(a => a.startsWith('--only=')) || '').slice(7).split(',').filter(Boolean), list = [];
  const lf = path.join(OUT, 'list.json'); const prev = fs.existsSync(lf) ? JSON.parse(fs.readFileSync(lf, 'utf8')) : [];
  for (const T of TRACKS) {
    if (only.length && !only.includes(T.id)) { const p = prev.find(x => x.id === T.id); if (p) list.push(p); continue; }
    const t0 = Date.now(), w = path.join(TMP, T.id + '.wav'); let dur;
    if (process.argv.includes('--remaster') && fs.existsSync(w)) dur = (fs.statSync(w).size - 44) / (48000 * 4);   // the stems are kept: only the master chain runs again
    else { const [L, R] = await renderTrack(T); wav.writeStereo(w, L, R, 48000); dur = L.length / 48000; }
    const chain = master(T), m0 = loudness(w, chain), gain = -23 - m0.lufs;             // one gain to -23 LUFS, then a ceiling
    const mp3 = path.join(OUT, T.id + '.mp3');
    cp.spawnSync('ffmpeg', ['-v', 'error', '-y', '-i', w, '-af', `${chain},volume=${gain}dB,alimiter=limit=0.7:level=disabled`, '-ar', '44100', '-c:a', 'libmp3lame', '-b:a', '80k', mp3], { stdio: 'inherit' });
    const m1 = loudness(mp3), bytes = fs.statSync(mp3).size;
    list.push({ id: T.id, kind: T.kind, shop: T.shop || null, title: T.title, mood: T.mood, file: `/media/gen/music/${T.id}.mp3`, dur: +dur.toFixed(2), bytes, lufs: +m1.lufs.toFixed(1), peak: +m1.peak.toFixed(1),
      style: 'generated', bpm: T.bpm, key: T.key, scale: T.scale, parts: [...new Set(T.form.flatMap(s => s.parts))], seeds: [...new Set(T.form.map(s => s.seed))], wasmStyle: T.style });
    console.log(T.id, dur.toFixed(1) + 's', (bytes / 1024).toFixed(0) + 'KB', m1.lufs + ' LUFS', m1.peak + ' dBFS', ((Date.now() - t0) / 1000).toFixed(0) + 's');
  }
  fs.writeFileSync(lf, JSON.stringify(list, null, 1)); console.log('wrote', list.length, 'tracks');
})();
