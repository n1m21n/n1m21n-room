// START_HERE step 13 (31 T6): the town is as big as its room lets it be, not a target. makeTown on a seed, sixty years:
//   rest     by 2026 the homes standing empty sit near the natural rate (HOUSING.vacancy): the market clears
//   rents    the rent index stays bounded (renters priced out leave, builders build while prices are over cost)
//   build    every year a builder started, prices were over cost (ix > 1) and vacancy under the natural rate
//   size     the population is whatever that gives (printed), drawn with the rent index to a PNG
//   node tests/town-room.mjs [seed ...]     exit 1 on any failure
globalThis.location = { search: '' };
const fs = await import('node:fs');
const { execFileSync } = await import('node:child_process');
const { makeTown } = await import('../src/social/town.js');
const { HOUSING } = await import('../src/social/kit.js');
const seeds = process.argv.slice(2).length ? process.argv.slice(2) : ['n1m21n', 'econ-1'], OUT = '../build-cache/review/plan32', fails = [], runs = [];
for (const seed of seeds) {
  const T = makeTown({ seed }), H = T.history, last = H.slice(-5);
  const v = last.reduce((s, h) => s + h.vacant, 0) / last.length, ixMax = Math.max(...H.map(h => h.ix)), priced = H.reduce((s, h) => s + (h.priced || 0), 0);
  const badBuild = H.filter((h, i) => h.built > 0 && !((H[i - 1]?.ix ?? 1) > 1 || h.ix > 1));
  console.log(`${seed}: ${H[0].year - 1} ${H[0].pop} people → ${H.at(-1).year} ${H.at(-1).pop}; homes empty ${(v * 100).toFixed(1)}% (natural ${HOUSING.vacancy * 100}%); rent index max ${ixMax.toFixed(2)}, now ${H.at(-1).ix}; built ${H.reduce((s, h) => s + h.built, 0)}; households priced out ${priced}`);
  if (!(v > HOUSING.vacancy * 0.5 && v < HOUSING.vacancy * 2)) fails.push(`${seed}: vacancy ${v.toFixed(3)} not near the natural rate`);
  if (!(ixMax < 4)) fails.push(`${seed}: rent index ran away (${ixMax.toFixed(2)})`);
  if (badBuild.length) fails.push(`${seed}: built at prices under cost in ${badBuild.map(h => h.year)}`);
  runs.push({ seed, years: H.map(h => h.year), pop: H.map(h => h.pop), ix: H.map(h => h.ix) });
}
fs.mkdirSync(OUT, { recursive: true }); const J = `${OUT}/town-room.json`, PNG = `${OUT}/town-room.png`;
fs.writeFileSync(J, JSON.stringify(runs));
execFileSync('python3', ['-c', `import sys,json
from PIL import Image, ImageDraw, ImageFont
R=json.load(open(sys.argv[1])); W,H=1400,700; L,RR,TP,B=90,90,80,80
im=Image.new('RGB',(W,H),'#F4F1EA'); d=ImageDraw.Draw(im); f=ImageFont.truetype('/System/Library/Fonts/Helvetica.ttc',18); b=ImageFont.truetype('/System/Library/Fonts/Helvetica.ttc',24)
y0,y1=min(R[0]['years']),max(R[0]['years']); pm=max(max(r['pop']) for r in R)*1.1; im_=max(max(r['ix']) for r in R)*1.2
X=lambda y:L+(W-L-RR)*(y-y0)/(y1-y0); Y=lambda v:H-B-(H-TP-B)*v/pm; Z=lambda v:H-B-(H-TP-B)*v/im_
d.text((24,18),'Step 13: no target size. People (solid) and rent vs 1966 (dashed): the town fills its room',fill='#222',font=b)
for v in range(0,int(pm)+1,200): d.line([L,Y(v),W-RR,Y(v)],fill='#DDD8CC'); d.text((14,Y(v)-10),'%d'%v,fill='#666',font=f)
for v in range(0,int(im_)+1): d.text((W-RR+10,Z(v)-10),'%dx'%v,fill='#666',font=f)
d.line([L,Y(130),X(1990),Y(210),X(2026),Y(300)],fill='#999',width=3); d.text((X(1995),Y(300)-28),'the old target (130 / 210 / 300)',fill='#777',font=f)
cols=['#C0392B','#2E3BDB','#2E8B4A','#8E44AD']
for k,r in enumerate(R):
  c=cols[k%4]; d.line([(X(a),Y(p)) for a,p in zip(r['years'],r['pop'])],fill=c,width=3)
  pts=[(X(a),Z(v)) for a,v in zip(r['years'],r['ix'])]
  for i in range(0,len(pts)-1,2): d.line([pts[i],pts[i+1]],fill=c,width=2)
  d.text((L+20+k*420,H-34),'seed %s: %d people in %d'%(r['seed'],r['pop'][-1],r['years'][-1]),fill=c,font=f)
for yr in range(1970,2030,10): d.text((X(yr)-18,H-B+8),str(yr),fill='#555',font=f)
im.save(sys.argv[2])`, J, PNG]);
fs.unlinkSync(J); console.log('->', PNG);
console.log(fails.length ? 'FAIL: ' + fails.join('; ') : 'PASS: the town fills its room; rents and building clear it');
process.exit(fails.length ? 1 : 0);
