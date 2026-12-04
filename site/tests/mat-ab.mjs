// Materials + light blocks (design/materials-light-PLAN.md): the same open-world views before and after, with frame
// numbers. Record the baseline once (--tag=before), then after each block (--tag=after), then --sheet to compare.
//   node tests/mat-ab.mjs --tag=before        -> build-cache/review/stills/mat-<tag>-<view>.png + build-cache/review/mat-<tag>.json
//   node tests/mat-ab.mjs --sheet             -> build-cache/review/sheets/mat-ab.png (left before / right after) + numbers
import { start, run } from './lib/harness.mjs';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
const arg = k => (process.argv.find(a => a.startsWith(`--${k}=`)) || '').split('=')[1];
const TAG = arg('tag'), SHEET = process.argv.includes('--sheet'), ONLY = (arg('only') || '').split(',').filter(Boolean);
const OUT = decodeURIComponent(new URL('../../build-cache/review/', import.meta.url).pathname);
const VIEWS = {
  street: 'world.setHour(10); world.teleport(0, 4.2, Math.PI * 0.8); world.cam.want = 5.2; world.cam.pitch = 0.32;',
  close: 'world.setHour(15); world.teleport(6, 4.6, Math.PI * 0.5); world.cam.want = 3.2; world.cam.pitch = 0.18;',
  golden: 'world.setHour(17.6); world.teleport(0, 4.2, Math.PI * 0.8); world.cam.want = 6; world.cam.pitch = 0.3;',
  gali: 'world.setHour(10); world.teleport(-66.2, 0, -Math.PI / 2); world.cam.want = 4.5; world.cam.pitch = 0.25;',
  market: 'world.setHour(11); { const p = world.plan(-1, -1); world.teleport(p.x - 6, p.z + p.st.road / 2 + 1, -Math.PI / 2); } world.cam.want = 5; world.cam.pitch = 0.28;',
  night: 'world.setHour(21); world.teleport(0, 4.2, Math.PI * 0.8); world.cam.want = 7; world.cam.pitch = 0.32;',
  galiNight: 'world.setHour(21.5); world.teleport(-50.2, 0, Math.PI / 2); world.cam.want = 4.5; world.cam.pitch = 0.25;',
};
const views = Object.keys(VIEWS).filter(v => !ONLY.length || ONLY.includes(v));

if (SHEET) {
  execFileSync('python3', ['-c', `
from PIL import Image, ImageDraw, ImageFont
import json, os
d='${OUT}stills'; vs=${JSON.stringify(views)}
b=json.load(open('${OUT}mat-before.json')); a=json.load(open('${OUT}mat-after.json'))
ims=[[Image.open(f'{d}/mat-{t}-{v}.png').convert('RGB') for t in ('before','after')] for v in vs]
w,h=ims[0][0].size; s=0.5; W,H=int(w*s),int(h*s)
f=ImageFont.truetype('/System/Library/Fonts/Menlo.ttc', 15)
sheet=Image.new('RGB',(W*2+30,(H+28)*len(vs)+40),(12,10,24)); dr=ImageDraw.Draw(sheet)
dr.text((10,12),'materials + light: left before / right after',fill=(240,230,200),font=f)
for i,(x,y_) in enumerate(ims):
  v=vs[i]; y=40+i*(H+28)
  dr.text((10,y),f"{v}: before {b[v]['ms']:.0f} ms {b[v]['calls']} calls / after {a[v]['ms']:.0f} ms {a[v]['calls']} calls",fill=(246,226,122),font=f)
  sheet.paste(x.resize((W,H)),(10,y+20)); sheet.paste(y_.resize((W,H)),(W+20,y+20))
os.makedirs('${OUT}sheets',exist_ok=True); sheet.save('${OUT}sheets/mat-ab.png'); print('${OUT}sheets/mat-ab.png', sheet.size)`], { stdio: 'inherit' });
  process.exit(0);
}
if (!TAG) { console.log('usage: --tag=before|after  or  --sheet'); process.exit(1); }
run(async () => {
  const ctx = await start(), page = await ctx.browser.newPage(), errs = [];
  page.on('pageerror', e => errs.push(String(e.message || e).slice(0, 200)));
  await page.setViewport({ width: 1100, height: 680 });
  await page.goto(`${ctx.url}/world.html?test=1&dpr=1`); await page.waitForFunction(() => window.world?.ready, { timeout: 180000 });
  const W = (fn, ...a) => page.evaluate(fn, ...a), out = {};
  const file = `${OUT}mat-${TAG}.json`, prev = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : {};
  for (const v of views) {
    await W(`${VIEWS[v]} world.step(70)`);
    const ms = await W(() => { const t = performance.now(); for (let i = 0; i < 8; i++) world.step(1); return (performance.now() - t) / 8; });
    const st = await W(() => world.stats());
    out[v] = { ms, calls: st.calls, meshes: st.meshes };
    await W(nm => world.still(nm), `mat-${TAG}-${v}`);
    console.log(v, JSON.stringify(out[v]));
  }
  fs.writeFileSync(file, JSON.stringify({ ...prev, ...out }, null, 1));
  console.log('errors', errs.length, errs.slice(0, 3).join(' | '));
  await ctx.close();
});
