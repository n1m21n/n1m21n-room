// An audio tour for the ear: each stop is a place rendered through the real engine for 8 s with the contacts that belong there,
// joined with 0.4 s silence into build-cache/sound/tour.wav, with a text list of what plays when. Not a test: a thing to listen to.
//   node tests/sound/tour.mjs [--hour=14]
import fs from 'node:fs';
import path from 'node:path';
import { openLab, RESULTS } from './lib.mjs';
const hour = +(process.argv.find(a => a.startsWith('--hour='))?.slice(7) ?? 14);
const walk = (s, n = 4, gap = 0.55, t0 = 1) => Array.from({ length: n }, (_, i) => ({ t: t0 + i * gap, kind: 'step', mat: 'skin', surf: s, mass: 75, speed: 1.4 }));
const STOPS = [
  ['main', walk('stone')], ['market', walk('stone')], ['gali', walk('stone')], ['home', walk('wood')],
  ['ward', walk('tile')], ['kitchen', [{ t: 1, kind: 'clink', mat: 'ceramic', mass: 0.2, speed: 0.8 }, { t: 2, kind: 'set_down', mat: 'metal', surf: 'stone', mass: 1.5, speed: 0.9 }, { t: 3.4, kind: 'pour', mat: 'water', surf: 'metal', mass: 0.3, speed: 0.5, dur: 2 }]],
  ['workshop', [{ t: 1, kind: 'drop', mat: 'metal', surf: 'concrete', mass: 4, speed: 2 }, { t: 2.5, kind: 'set_down', mat: 'wood', surf: 'concrete', mass: 8, speed: 0.8 }]],
  ['reading_room', [{ t: 1.5, kind: 'rustle', mat: 'paper', mass: 0.1, speed: 0.6 }, ...walk('wood', 3, 0.6, 3)]],
  ['pool', [{ t: 1, kind: 'splash', mat: 'water', surf: 'water', mass: 12, speed: 3 }, { t: 3, kind: 'drip', mat: 'water', surf: 'tile', mass: 0.02, speed: 0.5 }]],
  ['hall_house', [{ t: 1.5, kind: 'door', mat: 'wood', surf: 'wood', mass: 25, speed: 1.1 }, ...walk('wood', 3, 0.6, 3.5)]],
  ['sports_hall', walk('wood', 5, 0.4)], ['plant_room', [{ t: 2, kind: 'knock', mat: 'metal', mass: 2, speed: 1 }]],
  ['rain_heavy', []], ['beach', walk('sand')], ['jungle', walk('grass')], ['vault', [{ t: 2, kind: 'latch', mat: 'metal', mass: 0.5, speed: 0.8 }]],
];
const L = await openLab(); await L.run(() => lab.init()); const parts = [], list = [];
for (const [place, contacts] of STOPS) {
  const wx = place.startsWith('rain') ? [[0, { rain: 0.8, wind: 0.5, storm: 0.6 }]] : place === 'beach' ? [[0, { wind: 0.5 }]] : [];
  const m = await L.run(async ([place, contacts, hour, wx]) => { const m = await lab.render({ place, seconds: 9, hour, contacts, weather: wx, skip: 0, seed: 11 }); return { lufs: m.lufs, pcm: lab.lastPcm() }; }, [place, contacts, hour, wx]);
  parts.push(Buffer.from(m.pcm, 'base64'), Buffer.alloc(Math.round(0.4 * 44100) * 2)); list.push(`${(parts.length / 2 - 1) * 9.4}s  ${place}  (${m.lufs.toFixed(1)} LUFS)  ${contacts.map(c => c.kind).join(' ')}`);
}
const pcm = Buffer.concat(parts), h = Buffer.alloc(44);
h.write('RIFF', 0); h.writeUInt32LE(36 + pcm.length, 4); h.write('WAVEfmt ', 8); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22); h.writeUInt32LE(44100, 24); h.writeUInt32LE(88200, 28); h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34); h.write('data', 36); h.writeUInt32LE(pcm.length, 40);
fs.mkdirSync(RESULTS, { recursive: true }); fs.writeFileSync(path.join(RESULTS, 'tour.wav'), Buffer.concat([h, pcm])); fs.writeFileSync(path.join(RESULTS, 'tour.txt'), list.join('\n') + '\n');
console.log(list.join('\n')); await L.close();
