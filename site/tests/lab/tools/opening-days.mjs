// START_HERE step 8: the opening days of the shops the game town's own sellers keep, a year as a strip per shop
// (green open, grey shut: all its keepers rest that day, together.js shutOn). Headless, drawn with PIL.
//   node tests/lab/tools/opening-days.mjs [seed] [--out file]
const ctx = new Proxy({}, { get: (t, k) => typeof k === 'string' && /^[a-z]/.test(k) ? (t[k] ??= function () { return { addColorStop() {}, width: 10, data: new Uint8ClampedArray(4) }; }) : undefined, set: () => true });
globalThis.document = { createElement: () => ({ width: 0, height: 0, getContext: () => ctx, style: {} }) };
globalThis.location = { search: '' };
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
const { makeTown } = await import('../../../src/social/town.js');
const { makeTownPlan } = await import('../../../src/world/townplan.js');
const { FOUNDED } = await import('../../../src/world/founded.js');
const { toSeed } = await import('../../../src/world/seed.js');
const { gameOnPlan } = await import('../../../src/open/agents/game.js');
const { keptBy, shutOn } = await import('../../../src/open/agents/together.js');
const { YEAR } = await import('../../../src/world/events.js');
const args = process.argv.slice(2), oi = args.indexOf('--out');
const seed = args.find((a, i) => !a.startsWith('--') && i !== oi + 1) || 'n1m21n';
const OUT = oi >= 0 ? args[oi + 1] : `../build-cache/review/plan32/opening-days-${seed}.png`;
const world = toSeed(seed), T = makeTown({ seed }), plan = makeTownPlan(world, { founded: FOUNDED[world >>> 0] });
if (!gameOnPlan(T, plan, world)) { console.log(`no households file for ${seed}`); process.exit(1); }
const rows = [...keptBy(T)].map(([L, ids]) => ({ n: ids.length, days: Array.from({ length: YEAR }, (_, d) => shutOn(T, L, d) ? 0 : 1) }));
rows.sort((a, b) => b.days.reduce((s, x) => s + x, 0) - a.days.reduce((s, x) => s + x, 0));
const open = rows.reduce((s, r) => s + r.days.reduce((t, x) => t + x, 0), 0) / (rows.length * YEAR);
const label = `${seed} ${T.year}: ${rows.length} shops kept by the town's sellers, open ${(100 * open).toFixed(0)}% of days (green), shut when all keepers rest (grey)`;
fs.mkdirSync(OUT.replace(/\/[^/]*$/, ''), { recursive: true });
fs.writeFileSync(OUT + '.json', JSON.stringify(rows));
execFileSync('python3', ['-c', `import sys,json
from PIL import Image, ImageDraw, ImageFont
R=json.load(open(sys.argv[1])); c=4; h=26; W=60+len(R[0]['days'])*c+20; H=60+len(R)*(h+6)+20
im=Image.new('RGB',(W,H),'#F4F1EA'); d=ImageDraw.Draw(im)
try: f=ImageFont.truetype('/System/Library/Fonts/Helvetica.ttc',18)
except Exception: f=None
d.text((14,14),sys.argv[3],fill='#222',font=f)
for i,r in enumerate(R):
  y=60+i*(h+6); d.text((10,y+4),str(r['n']),fill='#555',font=f)
  for j,x in enumerate(r['days']): d.rectangle([60+j*c,y,60+j*c+c-1,y+h],fill='#2E8B4A' if x else '#C9C3B8')
im.save(sys.argv[2])`, OUT + '.json', OUT, label]);
fs.unlinkSync(OUT + '.json'); console.log(label, '->', OUT);
