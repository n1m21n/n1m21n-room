// Renders every recipe at 14:00 and writes src/sound/levels.js: the trim that lands each bed on its LUFS target.
//   node tests/sound/calibrate.mjs
import fs from 'node:fs';
import path from 'node:path';
import { openLab, SITEDIR } from './lib.mjs';
const L = await openLab(); await L.run(() => lab.init());
const onlyArg = process.argv.find(a => a.startsWith('--only='))?.slice(7).split(',');
const names = (await L.run(() => Object.keys(lab.RECIPES))).filter(k => !onlyArg || onlyArg.includes(k));
const { TARGET } = await import(path.join(SITEDIR, 'src/sound/recipes.js'));
let prev = {};
try { prev = (await import(path.join(SITEDIR, 'src/sound/levels.js') + '?v=' + Date.now())).LEVELS; } catch { /* */ }
const levels = { ...prev };
for (let pass = 0; pass < 2; pass++) {
  for (const k of names) {
    const m = await L.run(async ([k, lv]) => { const m = await lab.render({ place: k, seconds: 26, hour: 14, skip: 4, seed: 7 }); return { lufs: m.lufs, rmsDb: m.rmsDb }; }, [k, 0]);
    const tgt = TARGET[k] ?? TARGET.default, cur = levels[k] ?? prev[k] ?? 0.35;
    // the render used `cur`; trim = how much more to add
    const want = Math.max(0.03, Math.min(4, cur * Math.pow(10, (tgt - m.lufs) / 20)));
    levels[k] = +want.toFixed(4);
    if (pass === 1) console.log(k.padEnd(16), 'lufs', m.lufs.toFixed(1), 'target', tgt, 'level', levels[k]);
  }
  fs.writeFileSync(path.join(SITEDIR, 'src/sound/levels.js'), '// written by tests/sound/calibrate.mjs: the trim that lands each recipe on its LUFS target (recipes.js TARGET)\nexport const LEVELS = ' + JSON.stringify(levels, null, 1).replace(/\n\s*/g, ' ') + ';\n');
  await L.page.reload(); await L.page.waitForFunction(() => window.labReady); await L.run(() => lab.init());
}
await L.close();
