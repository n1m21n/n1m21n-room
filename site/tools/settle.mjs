// Works out the town's first five years once and saves them as public/settled-town.bin, which the game loads at
// start-up instead of running them (src/open/agents/settled.js). About a minute in node.
//   node tools/settle.mjs          write the file
//   node tools/settle.mjs --check  exit 1 when the file on disk is not for the current sources
// The stamp is a hash of the sources that decide the town; vite.config.js puts the same stamp in the game, which loads the
// file only when the two agree (and runs the five years itself when they do not: slower, the same town).
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url)), SITE = path.resolve(HERE, '..'), OUT = path.join(SITE, 'public/settled-town.bin.gz');
const DIRS = ['src/open/agents', 'src/social', 'src/world', 'src/society'], FILES = ['src/settings.js'];
export function srcStamp() {
  const h = crypto.createHash('sha1'), walk = d => { for (const e of fs.readdirSync(path.join(SITE, d), { withFileTypes: true }).sort((a, b) => (a.name < b.name ? -1 : 1))) { const p = d + '/' + e.name; if (e.isDirectory()) walk(p); else if (/\.(js|mjs|json)$/.test(e.name)) { h.update(p); h.update(fs.readFileSync(path.join(SITE, p))); } } };
  DIRS.forEach(walk); FILES.forEach(f => { h.update(f); h.update(fs.readFileSync(path.join(SITE, f))); });
  return h.digest('hex').slice(0, 16);
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const stamp = srcStamp();
  if (process.argv.includes('--check')) {
    let ok = false; try { const b = zlib.gunzipSync(fs.readFileSync(OUT)), n = b.readUInt32BE(0); ok = JSON.parse(b.subarray(4, 4 + n).toString()).stamp.startsWith(stamp + '|'); } catch { /* none */ }
    console.log(ok ? 'settled town: current' : 'settled town: missing or stale (node tools/settle.mjs)'); process.exit(ok ? 0 : 1);
  }
  const t0 = performance.now();
  const { baselineTown } = await import('./settle-world.mjs');
  const { townRest, useSettled } = await import(path.join(SITE, 'src/open/agents/together.js'));
  const { settledBase, settledNote, settledSave } = await import(path.join(SITE, 'src/open/agents/settled.js'));
  const { settings } = await import(path.join(SITE, 'src/settings.js'));
  const TN = await baselineTown();
  useSettled(null);
  const base = settledNote(settledBase(TN)), t1 = performance.now();
  townRest(TN);
  delete TN._plan.graph; TN._plan.fields.clear();                      // caches made again on first use: not part of the town
  const post = settledBase(TN).fp;                                   // the town as the run left it: a load must give the same (tests/settled.mjs)
  const out = settledSave(base, `${stamp}|${JSON.stringify(settings.get('world.vol'))}`, { skipKeys: ['graph'], skipObjects: [TN._plan.fields], post });
  const gz = zlib.gzipSync(out, { level: 9 }); fs.writeFileSync(OUT, gz);
  console.log(`settled town: ${(out.length / 1e6).toFixed(2)} MB (${(gz.length / 1e6).toFixed(2)} MB gzipped), ${base.list.length} objects numbered, world ${Math.round(t1 - t0)} ms, five years ${Math.round(performance.now() - t1)} ms`);
}
