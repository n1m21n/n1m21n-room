// Plan 37 C: the recorded one-shot sets in media/amb (steps, dogs, horns, passing vehicles) are levelled take by take
// (audio.js rec.get, level.js trimOf). Decodes each set with ffmpeg, and checks the spread after the trim.
import fs from 'node:fs'; import { execFileSync } from 'node:child_process';
import { loudest, trimOf } from '../src/open/level.js';
const D = 'public/media/amb/', idx = JSON.parse(fs.readFileSync(D + 'index.json', 'utf8')); let bad = 0, n = 0, worst = 0;
for (const [name, e] of Object.entries(idx)) {
  if (e.loop || !(e.n > 1)) continue;
  const lv = []; for (let k = 0; k < e.n; k++) { const raw = execFileSync('ffmpeg', ['-v', 'error', '-i', `${D}${name}_${k}.mp3`, '-ac', '1', '-ar', '22050', '-f', 'f32le', '-'], { maxBuffer: 1 << 28 }); lv.push(loudest(new Float32Array(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.length)), 22050)); }
  const after = lv.map(x => x + trimOf(x, lv)), b = Math.max(...lv) - Math.min(...lv), a = Math.max(...after) - Math.min(...after); n++; worst = Math.max(worst, a);
  if (a > 2 || b > 4) console.log(`${name.padEnd(14)} ${e.n} takes ${b.toFixed(1)} dB apart -> ${a.toFixed(1)} dB`); if (a > 3) bad++;
}
console.log(`${n} sets, worst spread after the trim ${worst.toFixed(1)} dB, ${bad} over 3 dB`); console.log(bad ? 'FAIL' : 'PASS'); process.exit(bad ? 1 : 0);
