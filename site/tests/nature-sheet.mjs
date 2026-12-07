// Nature leftovers (1c-7): the beach, the sea's edge, the jungle path and floor, the country track, at walking height and
// close, so sand, foam, waves, litter and paths can be judged the way he sees them. Same places and hours every run.
//   node tests/nature-sheet.mjs [--tag=before] [--views=beach,shore,...]  -> build-cache/review/sheets/nature-<tag>.png
import { start, run, arg } from './lib/harness.mjs';
import { execFileSync } from 'node:child_process';
const TAG = arg('tag') || 'now';
// [x, z, yaw, cam distance, pitch, hour]; yaw pi looks toward +z (the sea), pi/2 looks along -x (the jungle path)
const VIEWS = {
  beach:  K => [10, K.BEACH_Z0 + 22, Math.PI * 1.1, 8, 0.3, 17.5],
  shore:  K => [4, K.SHORE_Z - 3, Math.PI * 1.05, 4.5, 0.2, 11],
  sand:   K => [-6, K.BEACH_Z0 + 24, Math.PI * 0.8, 3.2, 0.55, 10],
  wet:    K => [-10, K.SHORE_Z - 1, Math.PI * 0.6, 3.5, 0.6, 15],
  jungle: K => [-4 * K.PX, 0, Math.PI * 0.5, 4.5, 0.18, 9],
  floor:  K => [-4 * K.PX + 8, 6, Math.PI * 0.3, 3.5, 0.7, 12],
  track:  K => [3 * K.PX, 0, Math.PI * 0.5, 4.5, 0.2, 10],
};
const NAMES = (arg('views') || Object.keys(VIEWS).join(',')).split(',');
run(async () => {
  const ctx = await start(), page = await ctx.browser.newPage(), errs = [];
  page.on('pageerror', e => errs.push(String(e.message || e).slice(0, 200)));
  await page.setViewport({ width: 900, height: 560 });
  await page.goto(`${ctx.url}/world.html?town=street&test=1&dpr=1`); await page.waitForFunction(() => window.world?.ready, { timeout: 180000 });
  for (const v of NAMES) {
    const K = await page.evaluate(() => world.K), [x, z, yaw, d, pitch, hour] = VIEWS[v](K);
    await page.evaluate((x, z, yaw, d, pitch, hour) => { world.setHour(hour); world.teleport(x, z, yaw); world.cam.want = d; world.cam.dist = d; world.cam.pitch = pitch; world.step(90); }, x, z, yaw, d, pitch, hour);
    await page.evaluate(nm => world.still(nm), `nature-${TAG}-${v}`);
  }
  execFileSync('python3', ['-c', `
from PIL import Image, ImageDraw, ImageFont
import os
d='../build-cache/review/stills'; vs=${JSON.stringify(NAMES)}; t='${TAG}'
ims=[Image.open(f'{d}/nature-{t}-{v}.png').convert('RGB') for v in vs]; w,h=ims[0].size; s=0.6; W,H=int(w*s),int(h*s); cols=2
f=ImageFont.truetype('/System/Library/Fonts/Menlo.ttc',14)
R=(len(vs)+cols-1)//cols; sheet=Image.new('RGB',(cols*(W+12)+12,R*(H+30)+44),(12,10,24)); dr=ImageDraw.Draw(sheet)
dr.text((12,12),f'nature ({t}): beach, shore, sand, wet edge, jungle path, forest floor, country track',fill=(240,230,200),font=f)
for i,(v,im) in enumerate(zip(vs,ims)):
  x=12+(i%cols)*(W+12); y=40+(i//cols)*(H+30); dr.text((x,y),v,fill=(246,226,122),font=f); sheet.paste(im.resize((W,H)),(x,y+20))
os.makedirs('../build-cache/review/sheets',exist_ok=True); sheet.save(f'../build-cache/review/sheets/nature-{t}.png'); print('sheet',sheet.size)`], { stdio: 'inherit' });
  console.log('views', NAMES.length, 'errors', errs.length, errs.slice(0, 3).join(' | '));
  await ctx.close();
});
