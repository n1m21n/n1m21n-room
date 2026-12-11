// Import takes from the CMU mocap BVH mirror as listed in src/clips/cmu.manifest.json, then rebuild the index.
//   node tools/import_cmu.mjs --data /path/to/cmu-mocap/data [--only name,name] [--force]
// Per take: skips the T-pose first frame, caps the length (manifest maxSecs, or "from"/"to" on the entry), 30 fps, compacted.
// Add an entry to the manifest (take id from cmu-mocap-index-text.txt, a name, category, mood, props) and run this again.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
const a = process.argv.slice(2), opt = (k, d) => { const i = a.indexOf('--' + k); return i < 0 ? d : a[i + 1]; };
const data = opt('data', '/home/user/meshula/cmu-mocap/data'), only = opt('only') ? opt('only').split(',') : null, force = a.includes('--force');
const M = JSON.parse(fs.readFileSync(new URL('../src/clips/cmu.manifest.json', import.meta.url), 'utf8'));
let ok = 0, skipped = 0, failed = [];
for (const e of M.clips) {
  if (only && !only.includes(e.name)) continue;
  const out = new URL(`../src/clips/data/${e.name}.json`, import.meta.url).pathname;
  if (fs.existsSync(out) && !force && !only) { skipped++; continue; }
  const file = path.join(data, e.take.split('_')[0].padStart(3, '0'), e.take + '.bvh');
  if (!fs.existsSync(file)) { failed.push(`${e.name}: no ${file}`); continue; }
  const args = [new URL('./bvh2clip.mjs', import.meta.url).pathname, file, '--name', e.name, '--category', e.category, '--fps', '30',
    '--license', M.source.license, '--title', `CMU ${e.take}`, '--url', M.source.url, '--author', M.source.author,
    '--from', String(e.from ?? 0.01), '--to', String(e.to ?? ((e.from ?? 0) + M.maxSecs))];
  if (e.mood?.length) args.push('--mood', e.mood.join(','));
  if (e.prop?.length) args.push('--prop', e.prop.join(','));
  if (e.loop) args.push('--loop');
  if (e.cycle) args.push('--cycle');
  if (e.ground) args.push('--ground', e.ground);
  else if (e.category === 'locomotion' && !/stairs|jump|ladder/.test(e.name)) args.push('--ground', 'track');   // re-level a walking take's floor per frame
  try { execFileSync('node', args, { stdio: 'pipe' }); ok++; } catch (x) { failed.push(`${e.name}: ${String(x.stderr || x.message).split('\n').slice(0, 3).join(' | ')}`); }
}
console.log(`imported ${ok}, already there ${skipped}, failed ${failed.length}`); failed.forEach(f => console.log('  ✗', f));
execFileSync('node', [new URL('./clip_index.mjs', import.meta.url).pathname], { stdio: 'inherit' });
