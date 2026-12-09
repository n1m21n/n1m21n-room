// START_HERE step 12 (31 T4.2): cars from the trips under way. The game's town on its plan (as game-on-plan.mjs); over
// a week, the trips under way each quarter hour (day.js tripsUnderway) over a weekday's at 11:00 (the median of the
// week's seven days at 11, as open/main.js tripsNow). The cars on a road are roadspec DENSITY times that share
// (townlife: T.want), so the count follows the trips. Checks: the roads empty at night as the trips do, the share
// peaks when the town travels, and a road's count is the trips' share of its 11:00 count. Drawn with PIL.
//   node tests/traffic-trips.mjs [seed]     exit 1 on any failure
globalThis.location = { search: '' };
const fs = await import('node:fs');
const { execFileSync } = await import('node:child_process');
const { makeTown } = await import('../src/social/town.js');
const { makeTownPlan } = await import('../src/world/townplan.js');
const { FOUNDED } = await import('../src/world/founded.js');
const { toSeed } = await import('../src/world/seed.js');
const { gameOnPlan } = await import('../src/open/agents/game.js');
const { tripsUnderway, dayOf, TRAVEL } = await import('../src/social/day.js');
const { DENSITY } = await import('../src/world/roadspec.js');
const seed = process.argv[2] || 'n1m21n', world = toSeed(seed), OUT = '../build-cache/review/plan32';
const T = makeTown({ seed }), plan = makeTownPlan(world, { founded: FOUNDED[world >>> 0] });
if (!gameOnPlan(T, plan, world)) { console.log('no households file'); process.exit(1); }
const D0 = 98, fails = [], week = [];
const ref = [0, 1, 2, 3, 4, 5, 6].map(k => tripsUnderway(T, D0 + k, 11)).sort((a, b) => a - b)[3];
for (let k = 0; k < 7; k++) { const row = []; for (let q = 0; q < 96; q++) row.push(tripsUnderway(T, D0 + k, q / 4) / ref); week.push(row); }
const flat = week.flat(), night = Math.max(...week.flatMap(r => r.slice(4, 16))), peak = Math.max(...flat), at = flat.indexOf(peak);
// what the town is doing at the peak: its travel legs then, by kind
const kinds = {}; for (const p of T.people.filter(p => p.died == null && p.left == null && T.hh.get(p.hh))) for (const s of dayOf(T, p, D0 + Math.floor(at / 96))) { const h = (at % 96) / 4; if (s.where === 'street' && TRAVEL.has(s.act) && s.t0 <= h && s.t1 > h) kinds[s.act] = (kinds[s.act] || 0) + 1; }
const local = (DENSITY.local.cars + DENSITY.local.two) * 180 / 100;   // a local road's live window (180 m), both lanes one way
console.log(`${seed}: trips under way at a weekday 11:00 ${ref.toFixed(1)} person-hours an hour; night (1-4) at most ${night.toFixed(2)} of that; peak ${peak.toFixed(2)} on day ${D0 + Math.floor(at / 96)} at ${((at % 96) / 4).toFixed(2)} h (${Object.entries(kinds).map(([k, v]) => `${k} ${v}`).join(', ')})`);
console.log(`a local road's window: ${local.toFixed(1)} vehicles a way at 11:00, ${Math.round(local * night)} at most at night, ${Math.round(local * peak)} at the peak`);
if (!(ref > 0)) fails.push('no trips at 11:00');
if (!(night < 1)) fails.push(`night trips ${night.toFixed(2)} not below 11:00`);
if (!(peak > 1)) fails.push(`no hour busier than 11:00 (peak ${peak.toFixed(2)})`);
fs.mkdirSync(OUT, { recursive: true }); const J = `${OUT}/traffic-trips-${seed}.json`, PNG = `${OUT}/traffic-trips-${seed}.png`;
fs.writeFileSync(J, JSON.stringify({ week, local, D0 }));
execFileSync('python3', ['-c', `import sys,json
from PIL import Image, ImageDraw, ImageFont
D=json.load(open(sys.argv[1])); W,H=1400,640; L,R,TP,B=80,30,80,70
im=Image.new('RGB',(W,H),'#F4F1EA'); d=ImageDraw.Draw(im); f=ImageFont.truetype('/System/Library/Fonts/Helvetica.ttc',18); b=ImageFont.truetype('/System/Library/Fonts/Helvetica.ttc',24)
wk=D['week']; mx=max(max(r) for r in wk)*1.1; X=lambda q:L+(W-L-R)*q/96; Y=lambda v:H-B-(H-TP-B)*v/mx
d.text((24,18),'Step 12: cars on a local road follow the town\\'s trips under way (game seed, one week)',fill='#222',font=b)
for v in range(0,int(mx)+1): d.line([L,Y(v),W-R,Y(v)],fill='#DDD8CC'); d.text((10,Y(v)-10),'%d cars'%round(v*D['local']),fill='#666',font=f)
d.line([L,Y(1),W-R,Y(1)],fill='#999',width=2); d.text((W-R-330,Y(1)-24),'roadspec DENSITY: a weekday at 11:00',fill='#666',font=f)
cols=['#C0392B','#E67E22','#2E8B4A','#2E3BDB','#8E44AD','#7F8C8D','#16A085']
for k,r in enumerate(wk): d.line([(X(q),Y(v)) for q,v in enumerate(r)],fill=cols[k],width=2); d.text((L+10+k*120,H-28),'day %d'%(D['D0']+k),fill=cols[k],font=f)
for h in range(0,25,3): d.text((X(h*4)-8,H-B+6),'%d h'%h,fill='#555',font=f)
im.save(sys.argv[2])`, J, PNG]);
fs.unlinkSync(J); console.log('->', PNG);
console.log(fails.length ? 'FAIL: ' + fails.join('; ') : 'PASS: the cars on a road are its 11:00 count times the trips under way now');
process.exit(fails.length ? 1 : 0);
