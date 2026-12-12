// Renders the raw hit corpus for the impact bank from Infinite's Generate Samples engine: parts that are made of single hits
// (Foley: taps, knocks, drips; Percussion: clap, toms, bell; Fx: impacts; Toms; Hats; Snares; Kicks; Plucks; Keys) across
// styles, seeds and tone/energy shapes. Writes mono WAVs to build-cache/sound-gen/. Deterministic: a name encodes its
// arguments, and the same arguments give the same samples. Resumable: existing files are skipped.
//   node tools/infinite/render_corpus.cjs [--n=N]
const fs = require('fs'), path = require('path');
const g = require('./wasm.cjs'), wav = require('./wav.cjs');
const OUT = path.resolve(__dirname, '..', '..', '..', 'build-cache', 'sound-gen');
fs.mkdirSync(OUT, { recursive: true });
const STYLES = ['prepared_piano', 'idm', 'glitch', 'minimal_techno', 'dub_techno', 'industrial_techno', 'electro', 'downtempo', 'dark_ambient', 'tape_loop_polyphony', 'karplus_sympathetic', 'spring_plate_dispersion', 'breakbeat', 'library_jazz'];
const PARTS = ['foley', 'percussion', 'fx', 'toms', 'hats', 'snares', 'plucks', 'keys'];
const SHAPES = [{ tone: -0.5, energy: 0.2 }, { tone: 0, energy: 0.5 }, { tone: 0.6, energy: 0.3 }];
const N = +(process.argv.find(a => a.startsWith('--n=')) || '--n=2').slice(4);
(async () => {
  const styles = await g.styles(); const idx = Object.fromEntries(styles.map((s, i) => [s, i]));
  let made = 0, skipped = 0, t0 = Date.now(), manifest = {};
  const mf = path.join(OUT, 'manifest.json'); if (fs.existsSync(mf)) manifest = JSON.parse(fs.readFileSync(mf, 'utf8'));
  for (const style of STYLES) for (const part of PARTS) for (let sh = 0; sh < SHAPES.length; sh++) for (let seed = 1; seed <= N; seed++) {
    if (!(style in idx)) continue;
    const id = `${style}.${part}.s${sh}.${seed}`, file = path.join(OUT, id + '.wav');
    if (fs.existsSync(file)) { skipped++; continue; }
    const r = await g.render({ style, part: g.PART[part], seed: seed * 101 + sh, bars: 1, key: seed % 12, scale: 0, shape: SHAPES[sh] });
    if (!r) continue;
    const m = new Float32Array(r.l.length); for (let i = 0; i < m.length; i++) m[i] = 0.5 * (r.l[i] + r.r[i]);
    wav.write(file, m, r.rate); manifest[id] = { style, part, shape: SHAPES[sh], seed: seed * 101 + sh, bpm: r.bpm }; made++;
    if (made % 20 === 0) { fs.writeFileSync(mf, JSON.stringify(manifest)); console.log(made, 'made', skipped, 'skipped', ((Date.now() - t0) / 1000).toFixed(0) + 's', id); }
  }
  fs.writeFileSync(mf, JSON.stringify(manifest)); console.log('done', made, 'new', skipped, 'existing');
})();
