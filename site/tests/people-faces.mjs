// People group (Block 1c-1): head close-ups of seeded townspeople under the open world's daylight, front and three-quarter,
// so faces, hair and the head's form can be judged the way a hero still is. Same seeds every run: a before / after sheet.
//   node tests/people-faces.mjs [--tag=before] [--seeds=1-8] [--angles=0,0.75,1.45] [--quirks=all: one person per strange part] [--body: whole person, clothes] [--hair=all: one person per hairstyle] [--idle: one person per idle hold, whole body]  -> build-cache/review/sheets/people-faces-<tag>.png
import { start, run, arg } from './lib/harness.mjs';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
const OUT = decodeURIComponent(new URL('../../build-cache/review/', import.meta.url).pathname);
const TAG = arg('tag') || 'now', BODY = process.argv.includes('--body');
const [s0, s1] = (arg('seeds') || '1-8').split('-').map(Number), ANG = (arg('angles') || '0,0.75').split(',').map(Number), ALLQ = arg('quirks') === 'all', ALLH = arg('hair') === 'all', IDLE = process.argv.includes('--idle');
run(async () => {
  const ctx = await start(), page = await ctx.browser.newPage(), errs = [];
  page.on('pageerror', e => errs.push(String(e.message || e).slice(0, 200)));
  page.on('console', m => { if (m.type() === 'error') errs.push(m.text().slice(0, 200)); });
  await page.goto(`${ctx.url}/bench.html?mode=none`);
  const res = await page.evaluate(async (s0, s1, ANG, ALLQ, BODY, ALLH, IDLE) => {
    const src = await (await fetch('/src/look.js')).text(), THREE = await import(src.match(/from\s*['"]([^'"]*three[^'"]*)['"]/)[1]);
    const { makeCompositor, shared } = await import('/src/look.js');
    const { spawn } = await import('/src/crowd.js');
    const W = BODY ? 240 : 260, H = BODY ? 420 : 300, cv = document.createElement('canvas'); document.body.appendChild(cv);
    const renderer = new THREE.WebGLRenderer({ canvas: cv, antialias: false, preserveDrawingBuffer: true });
    renderer.setPixelRatio(1); renderer.setSize(W, H); renderer.outputColorSpace = THREE.SRGBColorSpace;
    const comp = makeCompositor(renderer, { samples: 4 });
    const sun = new THREE.Vector3(-0.45, 0.7, 0.55).normalize();
    shared.uKeyDir.value.copy(sun); shared.uSun.value.copy(sun);
    shared.uSunCol.value.setRGB(1, 0.95, 0.86); shared.uSkyCol.value.setRGB(0.6, 0.75, 1); shared.uGroundY.value = 0; shared.uReal.value = 1;
    const cam = new THREE.PerspectiveCamera(22, W / H, 0.05, 30), v = new THREE.Vector3(), out = [];
    const { QUIRKS, HAIR } = await import('/src/creator.js'), { IDLES } = await import('/src/crowd.js');
    const jobs = IDLE ? [...new Set(IDLES)].concat('phone').map((pose, i) => ({ s: 60 + i, pose })) : ALLH ? Object.keys(HAIR).map((h, i) => ({ s: 40 + i, h })) : ALLQ ? Object.entries(QUIRKS).flatMap(([part, m]) => Object.keys(m).map(fx => ({ part, fx }))).map((q, i) => ({ s: i + 1, q })) : Array.from({ length: s1 - s0 + 1 }, (_, i) => ({ s: s0 + i }));
    for (const { s, q, h, pose } of jobs) {
      const p = await spawn(s, { style: 'everyday', mood: 'neutral', ...(q ? { quirk: q } : {}), ...(h ? { hair: h, quirk: false, carry: 'none' } : {}) }), scene = new THREE.Scene();
      scene.background = new THREE.Color('#8C88AE'); scene.add(p.g); if (pose) p.idle(7.5, pose); else p.walk?.(0, 0); p.g.updateMatrixWorld(true);
      const hb = p.bones.head; hb.getWorldPosition(v); const c = BODY ? new THREE.Vector3(0, v.y * 0.53, 0) : v.clone().add(new THREE.Vector3(0, 0.06 * (p.S || 1), 0));
      const C = p.P.clothes, row = { seed: s, age: p.P.age, fem: p.P.fem, hair: p.P.hair.style, q: pose ? 'idle ' + pose : ALLH ? p.P.hair.style : BODY ? `${C.dress} ${C.pattern}${C.flare ? ' flares' : ''}` : p.P.quirk ? p.P.quirk.part + ' ' + p.P.quirk.fx : '-', img: [] };
      for (const a of ANG) {
        const d = (BODY ? 6.2 : 1.7) * (p.S || 1); cam.position.set(c.x + Math.sin(a) * d, c.y + 0.03, c.z + Math.cos(a) * d); cam.lookAt(c);
        comp.render(scene, cam); row.img.push(cv.toDataURL('image/png'));
      }
      out.push(row);
    }
    return out;
  }, s0, s1, ANG, ALLQ, BODY || IDLE, ALLH, IDLE);
  const dir = OUT + 'people-faces/'; fs.mkdirSync(dir, { recursive: true });
  for (const r of res) r.img.forEach((d, k) => fs.writeFileSync(`${dir}${TAG}-${r.seed}-${k}.png`, Buffer.from(d.split(',')[1], 'base64')));
  fs.writeFileSync(`${dir}${TAG}.json`, JSON.stringify(res.map(({ img, ...r }) => r)));
  execFileSync('python3', ['-c', `
from PIL import Image, ImageDraw, ImageFont
import json, os
d='${dir}'; t='${TAG}'; rows=json.load(open(d+t+'.json'))
w,h=Image.open(f"{d}{t}-{rows[0]['seed']}-0.png").size; import glob; K=len(glob.glob(f"{d}{t}-{rows[0]['seed']}-*.png")); cols=4 if K<3 else 3; cw=w*K+8*(K-1); ch=h+30
f=ImageFont.truetype('/System/Library/Fonts/Menlo.ttc',14); s=ImageFont.truetype('/System/Library/Fonts/Menlo.ttc',12)
R=(len(rows)+cols-1)//cols
sheet=Image.new('RGB',(cols*cw+(cols+1)*14,R*ch+50),(12,10,24)); dr=ImageDraw.Draw(sheet)
dr.text((14,14),f'people faces ({t}): front / three-quarter / profile, daylight',fill=(240,230,200),font=f)
for i,r in enumerate(rows):
  x=14+(i%cols)*(cw+14); y=44+(i//cols)*ch
  dr.text((x,y),f"#{r['seed']}  {r['age']} {'f' if r['fem'] else 'm'}  {r['q']}",fill=(246,226,122),font=s)
  for k in range(K): sheet.paste(Image.open(f"{d}{t}-{r['seed']}-{k}.png").convert('RGB'),(x+k*(w+8),y+18))
os.makedirs('${OUT}sheets',exist_ok=True); sheet.save(f'${OUT}sheets/people-faces-{t}.png'); print('${OUT}sheets/people-faces-'+t+'.png',sheet.size)`], { stdio: 'inherit' });
  console.log('people', res.length, 'errors', errs.length, errs.slice(0, 3).join(' | '));
  await ctx.close();
});
