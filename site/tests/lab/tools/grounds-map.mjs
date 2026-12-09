// Plan map of a seed's founded lots (START_HERE step 7): every lot grey, agent-founded grounds green, grocers amber,
// clinics blue. Headless: lot rectangles to JSON, drawn with PIL. node tests/lab/tools/grounds-map.mjs [seed] [--out file]
globalThis.location = { search: '' };
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
const { makeTownPlan } = await import('../../../src/world/townplan.js');
const { FOUNDED } = await import('../../../src/world/founded.js');
const { toSeed } = await import('../../../src/world/seed.js');
const args = process.argv.slice(2), oi = args.indexOf('--out');
const seed = args.find((a, i) => !a.startsWith('--') && i !== oi + 1) || 'n1m21n';
const OUT = oi >= 0 ? args[oi + 1] : `../build-cache/review/plan32/grounds-${seed}.png`;
const w = toSeed(seed), plan = makeTownPlan(w, { founded: FOUNDED[w >>> 0] });
const kind = L => L.use === 'ward park' ? 3 : L.use === 'grocer' && L.founded ? 2 : L.use === 'clinic' && L.founded ? 1 : 0;
const rects = plan.lots.map(L => [L.x, L.z, L.a, L.w, L.d, kind(L)]);
const n = [0, 0, 0, 0]; for (const r of rects) n[r[5]]++;
const label = `${seed}: ${n[3]} grounds, ${n[2]} grocers, ${n[1]} clinics founded by agents (full-moon cue)`;
fs.mkdirSync(OUT.replace(/\/[^/]*$/, ''), { recursive: true });
fs.writeFileSync(OUT + '.json', JSON.stringify(rects));
execFileSync('python3', ['-c', `import sys,json,math
from PIL import Image, ImageDraw, ImageFont
R=json.load(open(sys.argv[1])); S=1400
xs=[r[0] for r in R]; zs=[r[1] for r in R]; x0,x1,z0,z1=min(xs),max(xs),min(zs),max(zs)
k=(S-80)/max(x1-x0,z1-z0); im=Image.new('RGB',(S,S+44),'#F4F1EA'); d=ImageDraw.Draw(im)
C=['#B8B2A6','#3B6FB6','#D9902B','#2E8B4A']
for r in sorted(R,key=lambda r:r[5]):
  x,z,a,w,dd,c=r; g=3.0 if c==3 else 1.6 if c else 1.0; w*=g; dd*=g
  ca,sa=math.cos(a),math.sin(a); P=[]
  for u,v in ((-w/2,-dd/2),(w/2,-dd/2),(w/2,dd/2),(-w/2,dd/2)):
    P.append((40+(x+u*ca-v*sa-x0)*k, 84+(z+u*sa+v*ca-z0)*k))
  d.polygon(P,fill=C[c])
try: f=ImageFont.truetype('/System/Library/Fonts/Helvetica.ttc',24)
except Exception: f=None
d.text((18,12),sys.argv[3],fill='#222',font=f); im.save(sys.argv[2])`, OUT + '.json', OUT, label]);
fs.unlinkSync(OUT + '.json'); console.log(label, '->', OUT);
