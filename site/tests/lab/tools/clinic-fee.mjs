// START_HERE step 9 (31 T5, exchange): the clinic's fee and who feels it. The census town on the plan (as wants.mjs);
// the fee is what keeps a clinic open over the visits it gets (clinic.js townSick, settled with the patients' answer).
// Per household: how much one visit's fee raises its money want (felt by everyone in it), against what care is worth
// to someone ill (the sick days it takes off, mid-illness). Drawn with PIL.   node tests/lab/tools/clinic-fee.mjs [seed]
globalThis.location = { search: '' };
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
const { makeTown, stepYear } = await import('../../../src/social/town.js');
const { attachEcon, econYear } = await import('../../../src/social/econ/econ.js');
const { makeTownPlan } = await import('../../../src/world/townplan.js');
const { attachSpatial } = await import('../../../src/social/econ/spatial.js');
const { attachCityServices, stepCityServices } = await import('../../../src/social/econ/city_services.js');
const { foundYear, purse, gap } = await import('../../../src/open/agents/found.js');
const { NOW_YEAR, START_YEAR } = await import('../../../src/social/kit.js');
const { onPlan } = await import('../../../src/open/agents/reach.js');
const { meetRounds } = await import('../../../src/open/agents/meet.js');
const { townSick, SICK } = await import('../../../src/open/agents/clinic.js');
const { cost } = await import('../../../src/open/agents/laws.js');
const { DRIVE_WEIGHTS } = await import('../../../src/sim/reward.js');
const seed = process.argv[2] || 'econ-1', OUT = `../build-cache/review/plan32/clinic-fee-${seed}.png`;
const plan = makeTownPlan(seed), T = makeTown({ seed, until: START_YEAR }), E = attachEcon(T);
attachSpatial(E, T, plan); attachCityServices(E, plan);
while (T.year < NOW_YEAR) { stepYear(T); econYear(E, T); stepCityServices(E, T); foundYear(E, T, plan); }
meetRounds(E, T, plan); onPlan(T, E, plan);
const S = townSick(T), care = DRIVE_WEIGHTS.energy * cost(1) * ((SICK.days[0] + SICK.days[1]) / 4) * (1 - SICK.treated);
const pts = [];
for (const h of T.hh.values()) { const P = purse(T, h); if (!P) continue; pts.push([P.have / P.need, P.n * (cost(gap(P.have - S.fee, P.need)) - cost(gap(P.have, P.need)))]); }
const felt = pts.filter(p => p[1] > 0).length;
const label = `${seed}: fee ${S.fee.toFixed(0)} a visit (rent + doctor over the visits it gets), ${S.visits} of ${S.episodes} illnesses seen (uptake ${S.uptake.toFixed(2)}); ${felt} of ${pts.length} households feel the fee at all`;
console.log(label); console.log(`care worth mid-illness ${care.toFixed(3)}; largest fee felt ${Math.max(...pts.map(p => p[1])).toExponential(2)}`);
fs.mkdirSync(OUT.replace(/\/[^/]*$/, ''), { recursive: true }); fs.writeFileSync(OUT + '.json', JSON.stringify({ pts, care }));
execFileSync('python3', ['-c', `import sys,json,math
from PIL import Image, ImageDraw, ImageFont
D=json.load(open(sys.argv[1])); P=D['pts']; care=D['care']; W,H=1400,700; L,R,T,B=90,40,70,70
im=Image.new('RGB',(W,H),'#F4F1EA'); d=ImageDraw.Draw(im)
try: f=ImageFont.truetype('/System/Library/Fonts/Helvetica.ttc',18)
except Exception: f=None
xm=max(4,max(p[0] for p in P)); lo,hi=-8,1
X=lambda x:L+(W-L-R)*min(x,xm)/xm; Y=lambda v:T+(H-T-B)*(hi-max(lo,math.log10(max(v,1e-8))))/(hi-lo)
d.line([X(1),T,X(1),H-B],fill='#999'); d.text((X(1)+6,T+4),'needs met',fill='#666',font=f)
d.line([L,Y(care),W-R,Y(care)],fill='#2E8B4A',width=3); d.text((L+8,Y(care)-24),'what care is worth to someone ill',fill='#2E8B4A',font=f)
for x,v in P:
  y=Y(v) if v>0 else H-B; d.ellipse([X(x)-4,y-4,X(x)+4,y+4],fill='#C0392B' if v>0 else '#B8B2A6')
for k in range(lo,hi+1): d.text((10,Y(10**k)-9),'1e%d'%k,fill='#555',font=f)
d.text((L,H-B+20),'household: what it has over what it needs a year (grey at the bottom: the fee is not felt)',fill='#555',font=f)
d.text((14,14),sys.argv[3],fill='#222',font=f); im.save(sys.argv[2])`, OUT + '.json', OUT, label]);
fs.unlinkSync(OUT + '.json'); console.log('->', OUT);
