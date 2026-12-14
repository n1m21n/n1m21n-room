// Plan 36 (L1-L5) play gate: the look pass seen on a real GPU. look-spots.mjs at the high tier (shafts, bloom, motes),
// at noon and night, each still shot with the four blocks held off (place light, lens focus, camera operator, water
// light) and then on, the same moment, so the pair shows only what the pass changes. 5 spots x 2 hours x 2 = 20 stills:
// few enough that the workflow prints them into the job log (a cloud session cannot download artifacts).
// Passes on look-spots' own checks (lens room, body clear, histogram limits) for every on-still.
//   node tests/play/look-pass.mjs
import { spawnSync } from 'node:child_process';
import path from 'node:path';
const r = spawnSync(process.execPath, [path.join(import.meta.dirname, 'look-spots.mjs'), '--spots=river,junction,market,corridor,edge', '--hours=12,22', '--ab=place,focus,operator,water', '--tier=high', '--tag=pass', '--price=focus,water', ...process.argv.slice(2)], { stdio: 'inherit' });
process.exit(r.status ?? 1);
