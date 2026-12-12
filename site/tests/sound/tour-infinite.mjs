// Audio tour of the generated sound: impacts by material and size, ambient beds by building type, original music excerpts.
// Not a test: a thing to listen to. node tests/sound/tour-infinite.mjs  ->  build-cache/sound/infinite-tour.{wav,mp3,txt}
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { openLab, RESULTS, SITEDIR } from './lib.mjs';
const SR = 44100, gap = n => Buffer.alloc(Math.round(n * SR) * 2), parts = [], list = []; let at = 0;
const push = (buf, label) => { list.push(`${at.toFixed(1).padStart(6)}s  ${label}`); parts.push(buf); at += buf.length / 2 / SR; };
const L = await openLab(); await L.run(() => lab.init());
const CLS = [['pot', 'clay', 'set_down'], ['shutter', 'tin', 'door'], ['glass', 'glass', 'set_down'], ['metal', 'steel', 'set_down'], ['wood', 'wood', 'set_down']];
// 1. impacts: each class at three sizes, each at a soft and a hard strike
for (const [name, mat, kind] of CLS) for (const [sz, mass] of [['small', 0.1], ['medium', 1.5], ['large', 15]]) {
  const cs = [{ t: 0.3, kind, mat, surf: 'stone', mass, speed: 0.6 }, { t: 1.6, kind, mat, surf: 'stone', mass, speed: 2.5 }];
  const m = await L.run(async cs => { await lab.render({ seconds: 3.2, skip: 0, seed: 21, flags: 'mix=0', contacts: cs }); return lab.lastPcm(); }, cs);
  push(Buffer.from(m, 'base64'), `impact ${name} ${sz} (${mat}, ${mass} kg): soft then hard`); push(gap(0.25), '');
}
// 2. ambient beds by building type
for (const place of ['shop_cafe', 'shop_records', 'ward', 'kitchen', 'machine_hall', 'sanctum', 'reading_room', 'gali', 'jungle', 'pool']) {
  const m = await L.run(async place => { await lab.render({ place, seconds: 8, hour: 14, skip: 0, seed: 11 }); return lab.lastPcm(); }, place);
  push(Buffer.from(m, 'base64'), `ambient bed: ${place}`); push(gap(0.4), '');
}
// 3. music: 22 s from the middle of four original tracks
const lj = JSON.parse(fs.readFileSync(path.join(SITEDIR, 'public/media/gen/music/list.json'), 'utf8'));
for (const id of ['radio_1', 'radio_3', 'shop_cafe', 'shop_records']) {
  const t = lj.find(x => x.id === id); if (!t) continue;
  const raw = execFileSync('ffmpeg', ['-v', 'error', '-ss', String(Math.max(0, t.dur / 2 - 11)), '-t', '22', '-i', path.join(SITEDIR, 'public/media/gen/music/' + path.basename(t.file)), '-f', 's16le', '-ac', '1', '-ar', String(SR), '-'], { maxBuffer: 1 << 28 });
  push(raw, `music ${id}: ${t.title} (${t.wasmStyle}, ${t.bpm} bpm)`); push(gap(0.6), '');
}
const pcm = Buffer.concat(parts), h = Buffer.alloc(44);
h.write('RIFF', 0); h.writeUInt32LE(36 + pcm.length, 4); h.write('WAVEfmt ', 8); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22); h.writeUInt32LE(SR, 24); h.writeUInt32LE(SR * 2, 28); h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34); h.write('data', 36); h.writeUInt32LE(pcm.length, 40);
fs.mkdirSync(RESULTS, { recursive: true }); const w = path.join(RESULTS, 'infinite-tour.wav'); fs.writeFileSync(w, Buffer.concat([h, pcm]));
execFileSync('ffmpeg', ['-y', '-v', 'error', '-i', w, '-b:a', '96k', path.join(RESULTS, 'infinite-tour.mp3')]);
fs.writeFileSync(path.join(RESULTS, 'infinite-tour.txt'), list.filter(l => l.trim().length > 8).join('\n') + '\n'); console.log(list.filter(l => l.trim().length > 8).join('\n')); await L.close();
