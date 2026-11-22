// Listen to the note engine: renders each instrument's composed piece through the real web sampler (voices.js) in an
// OfflineAudioContext in headless Chrome, and writes mp3s to build-cache/review/instruments/ for the owner to hear.
//   node tests/listen.mjs [--secs=45] [--seed=word] [--only=piano,sax]
import { start, openPage, arg, want, OUT } from './lib/harness.mjs';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const dir = path.resolve(OUT, '../instruments'); fs.mkdirSync(dir, { recursive: true });
const secs = +arg('secs', '45'), seed = arg('seed', 'demo'), insts = want('only').length ? want('only') : ['piano', 'guitar', 'sax', 'flute', 'drums'];
const ctx = await start();
const { page } = await openPage(ctx, undefined, { enter: false });
for (const inst of insts) {
  const b64 = await page.evaluate(async (inst, secs, seed) => {
    const { makeVoices } = await import('/src/instruments/voices.js');
    const { compose, loadGrooves, hashSeed } = await import('/src/instruments/composer.js');
    await loadGrooves();
    const song = compose({ seed: hashSeed(seed + inst), mood: { valence: 0.6, arousal: 0.55, energy: 0.6 }, inst });
    const sr = 44100, oc = new OfflineAudioContext(2, sr * secs, sr), v = makeVoices(oc, oc.destination);
    const need = [...new Set(song.notes.map(o => o.i))];
    const t0 = performance.now();
    while (need.some(n => !v.ready(n)) && performance.now() - t0 < 20000) { need.forEach(n => v.load(n)); await new Promise(r => setTimeout(r, 100)); }
    for (const o of song.notes) if (o.t < secs - 1) v.play(o.i, o.n, o.t + 0.2, o.d, o.v);
    const buf = await oc.startRendering(), L = buf.length, a = buf.getChannelData(0), b = buf.getChannelData(1);
    const dv = new DataView(new ArrayBuffer(44 + L * 4)), w = (o, s) => [...s].forEach((c, i) => dv.setUint8(o + i, c.charCodeAt(0)));
    w(0, 'RIFF'); dv.setUint32(4, 36 + L * 4, true); w(8, 'WAVEfmt '); dv.setUint32(16, 16, true); dv.setUint16(20, 1, true); dv.setUint16(22, 2, true);
    dv.setUint32(24, sr, true); dv.setUint32(28, sr * 4, true); dv.setUint16(32, 4, true); dv.setUint16(34, 16, true); w(36, 'data'); dv.setUint32(40, L * 4, true);
    let pk = 0; for (let i = 0; i < L; i++) pk = Math.max(pk, Math.abs(a[i]), Math.abs(b[i]));
    const g = pk > 0 ? 0.89 / pk : 1;
    for (let i = 0; i < L; i++) { dv.setInt16(44 + i * 4, a[i] * g * 32767, true); dv.setInt16(46 + i * 4, b[i] * g * 32767, true); }
    const u8 = new Uint8Array(dv.buffer); let s = ''; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode(...u8.subarray(i, i + 0x8000));
    return { b64: btoa(s), info: `${inst}: ${song.mode || song.groove} ${song.bpm} bpm, ${Math.round(song.length)} s piece, ${song.notes.length} notes, peak ${pk.toFixed(2)}` };
  }, inst, secs, seed);
  const wav = path.join(dir, inst + '.wav'), mp3 = path.join(dir, inst + '.mp3');
  fs.writeFileSync(wav, Buffer.from(b64.b64, 'base64'));
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', wav, '-b:a', '160k', mp3]); fs.unlinkSync(wav);
  console.log(b64.info, '->', path.relative(process.cwd(), mp3));
}
await ctx.close();
