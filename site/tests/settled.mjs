// The settled town (src/open/agents/settled.js, tools/settle.mjs): the file on disk is for the current sources, and putting
// it on a fresh town leaves the town exactly as running the five years does (the same fingerprint of every number the
// town holds, typed arrays included, as the build recorded after its run). Node only, ~5 s.
//   node tests/settled.mjs     exit 1 on any failure; regenerate with: node tools/settle.mjs
import fs from 'node:fs';
import zlib from 'node:zlib';
const { baselineTown } = await import('../tools/settle-world.mjs');
const tg = await import('../src/open/agents/together.js');
const { settledBase } = await import('../src/open/agents/settled.js');
const { settings } = await import('../src/settings.js');
const { srcStamp } = await import('../tools/settle.mjs');
const fails = [], file = new URL('../public/settled-town.bin.gz', import.meta.url);
if (!fs.existsSync(file)) { console.log('no settled-town.bin.gz (node tools/settle.mjs)'); process.exit(1); }
const buf = zlib.gunzipSync(fs.readFileSync(file)), hl = buf.readUInt32BE(0), head = JSON.parse(buf.subarray(4, 4 + hl).toString());
const stamp = `${srcStamp()}|${JSON.stringify(settings.get('world.vol'))}`;
if (head.stamp !== stamp) fails.push(`stale: the file was made for ${head.stamp}, the sources are ${stamp} (node tools/settle.mjs)`);
const TN = await baselineTown();
tg.useSettled(buf, head.stamp);
const t0 = performance.now(), R = tg.townRest(TN), ms = Math.round(performance.now() - t0);
if (!(R?.year === TN.year && R.at?.size > 0)) fails.push('the file was not used (another town or another sources)');
else {
  delete TN._plan.graph; TN._plan.fields.clear();
  const fp = settledBase(TN).fp;
  if (fp !== head.post) fails.push(`the loaded town is not the town the run left: ${fp} against ${head.post}`);
  if (ms > 5000) fails.push(`loading took ${ms} ms`);
  // a different seed's town must refuse it
}
console.log(`settled town: ${(buf.length / 1e6).toFixed(1)} MB, loaded in ${ms} ms, ${R?.at?.size ?? 0} people kept`);
if (fails.length) { console.log('FAIL\n ' + fails.join('\n ')); process.exit(1); }
console.log('ok');
