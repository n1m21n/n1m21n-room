// Rebuild src/clips/index.json from src/clips/data/*.json (what exists + tags + length + source; the game loads this at start
// and fetches each clip's keyframes on demand). Validates every clip; exits 1 if any is bad.   node tools/clip_index.mjs
import fs from 'node:fs';
import { validateClip, indexEntry } from '../src/anim/clips.js';
const dir = new URL('../src/clips/data/', import.meta.url), idx = {}; let bad = 0, bytes = 0;
for (const f of fs.readdirSync(dir).filter(f => f.endsWith('.json')).sort()) {
  const c = JSON.parse(fs.readFileSync(new URL(f, dir), 'utf8')), e = validateClip(c);
  if (e.length || c.name + '.json' !== f) { console.error(`✗ ${f}: ${e.join('; ') || 'name does not match the file'}`); bad++; continue; }
  idx[c.name] = indexEntry(c); bytes += fs.statSync(new URL(f, dir)).size;
}
fs.writeFileSync(new URL('../src/clips/index.json', import.meta.url), JSON.stringify(idx, null, 0).replace(/\},"/g, '},\n"'));
console.log(`${Object.keys(idx).length} clips, ${(bytes / 1024).toFixed(0)} KB of keyframes (lazy), index ${(fs.statSync(new URL('../src/clips/index.json', import.meta.url)).size / 1024).toFixed(1)} KB${bad ? `, ${bad} BAD` : ''}`);
process.exit(bad ? 1 : 0);
