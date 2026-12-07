// Block L A/B: the same views in print (today) and paint, plus frame time for each.  node tests/look-ab.mjs
//   -> build-cache/review/stills/look-<view>-<print|paint>.png and build-cache/review/sheets/look-ab.png
import { start, run } from './lib/harness.mjs';
import { execFileSync } from 'node:child_process';
run(async () => {
  const ctx = await start(), page = await ctx.browser.newPage();
  await page.setViewport({ width: 1100, height: 680 });
  await page.goto(`${ctx.url}/world.html?town=street&test=1&dpr=1`); await page.waitForFunction(() => window.world?.ready, { timeout: 180000 });
  const W = (fn, ...a) => page.evaluate(fn, ...a);
  const views = {
    street: () => { world.setHour(10); world.teleport(0, 4.2, Math.PI * 0.8); world.cam.want = 5.2; world.cam.pitch = 0.32; },
    close: () => { world.setHour(16); world.teleport(6, 4.6, Math.PI * 0.5); world.cam.want = 3.2; world.cam.pitch = 0.18; },
    aerial: () => { world.setHour(11); world.teleport(0, 4.2, Math.PI * 0.8); world.cam.want = 40; world.cam.pitch = 0.7; },
    beach: () => { const K = world.K; world.setHour(17.5); world.teleport(10, K.BEACH_Z0 + 22, Math.PI * 1.1); world.cam.want = 8; world.cam.pitch = 0.3; },
    jungle: () => { const K = world.K; world.setHour(9); world.teleport(-4 * K.PX, 0, Math.PI * 0.5); world.cam.want = 7; world.cam.pitch = 0.3; },
    night: () => { world.setHour(21); world.teleport(0, 4.2, Math.PI * 0.8); world.cam.want = 9; world.cam.pitch = 0.35; },
  };
  const ms = { print: [], paint: [] };
  for (const [v, fn] of Object.entries(views)) {
    await W(`(${fn})(); world.step(60)`);
    for (const look of ['print', 'paint']) {
      await W(l => world.look(l), look);
      await W(() => world.step(4));
      ms[look].push(await W(() => { const t = performance.now(); for (let i = 0; i < 8; i++) world.step(1); return (performance.now() - t) / 8; }));
      await W(nm => world.still(nm), `look-${v}-${look}`);
    }
  }
  const avg = a => a.reduce((x, y) => x + y, 0) / a.length;
  console.log(`frame ms (swiftshader, incl. update): print ${avg(ms.print).toFixed(0)}, paint ${avg(ms.paint).toFixed(0)} (+${((avg(ms.paint) / avg(ms.print) - 1) * 100).toFixed(0)}%)`);
  execFileSync('python3', ['-c', `
from PIL import Image, ImageDraw
import os
d='../build-cache/review/stills'; vs=${JSON.stringify(Object.keys(views))}
ims=[[Image.open(f'{d}/look-{v}-{l}.png').convert('RGB') for l in ('print','paint')] for v in vs]
w,h=ims[0][0].size; s=0.5; W,H=int(w*s),int(h*s)
sheet=Image.new('RGB',(W*2+30,(H+10)*len(vs)+40),(12,10,24)); dr=ImageDraw.Draw(sheet)
dr.text((10,12),'look A/B: left print (today) / right paint',fill=(240,230,200))
for i,(a,b) in enumerate(ims):
  y=40+i*(H+10); sheet.paste(a.resize((W,H)),(10,y)); sheet.paste(b.resize((W,H)),(W+20,y))
cw,ch=w//2,h//2; crop=Image.new('RGB',(cw*2+30,ch+20),(12,10,24))
crop.paste(ims[1][0].crop((w//4,h//4,w//4+cw,h//4+ch)),(10,10)); crop.paste(ims[1][1].crop((w//4,h//4,w//4+cw,h//4+ch)),(cw+20,10)); crop.save('../build-cache/review/sheets/look-ab-zoom.png')
os.makedirs('../build-cache/review/sheets',exist_ok=True); sheet.save('../build-cache/review/sheets/look-ab.png'); print('sheet',sheet.size)`]);
  console.log('build-cache/review/sheets/look-ab.png'); await ctx.close();
});
