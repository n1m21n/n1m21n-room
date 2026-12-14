// Proof 1: Infinite's Generate Samples engine (C++ compiled to wasm, MIT) renders sound in plain Node, no browser, no app.
// Usage: node gen_wasm.cjs <folder holding infinite_gen_wasm.js/.wasm/.data>  (Infinite repo: website/gen/)
// Prints loop length, peak, time, and whether the same seed gives the identical samples twice.
const path = require('path');
const dir = path.resolve(process.argv[2] || '.');
const Gen = require(path.join(dir, 'infinite_gen_wasm.js'));
Gen({ locateFile: f => path.join(dir, f) }).then(M => {
  const n = M._gen_style_count(), styles = [];
  for (let i = 0; i < n; i++) styles.push(M.UTF8ToString(M._gen_style_id(i)));
  console.log('styles', n);
  const style = styles.indexOf('ambient');
  for (const [name, part, bars] of [['foley', 8, 2], ['fx', 7, 1], ['textures', 11, 2], ['pads', 2, 2]]) {
    const t = Date.now(), frames = M._gen_run(style, part, 12345, bars, 0, 0);
    if (!frames) { console.log(name, 'no loop:', M.UTF8ToString(M._gen_why())); continue; }
    const a = new Float32Array(M.HEAPF32.buffer, M._gen_pcm(), frames * 2).slice();
    const f2 = M._gen_run(style, part, 12345, bars, 0, 0), b = new Float32Array(M.HEAPF32.buffer, M._gen_pcm(), f2 * 2);
    let same = f2 === frames; for (let i = 0; same && i < a.length; i++) if (a[i] !== b[i]) same = false;
    let pk = 0; for (const v of a) pk = Math.max(pk, Math.abs(v));
    console.log(name.padEnd(9), (frames / 48000).toFixed(2) + ' s', 'peak', pk.toFixed(2), 'first run', Date.now() - t, 'ms (two runs)', 'same seed identical:', same);
  }
});
