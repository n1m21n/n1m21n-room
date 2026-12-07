// Block 1d (UI/UX): every screen of the open world as the player sees it, DOM and all (page screenshots, not canvas
// stills): the street HUD by day and night, a door prompt, a shop's till, a flat, the map, a person card.
//   node tests/ui-sheet.mjs [--tag=before] [--shots=street,door,...]  -> build-cache/review/sheets/ui-<tag>.png
import { start, run, arg } from './lib/harness.mjs';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
const OUT = decodeURIComponent(new URL('../../build-cache/review/', import.meta.url).pathname);
const TAG = arg('tag') || 'now', W = 1280, H = 800;
const ALL = ['street', 'night', 'door', 'shop', 'home', 'map', 'person', 'ride'];
const SHOTS = (arg('shots') || ALL.join(',')).split(',');
run(async () => {
  const ctx = await start(), page = await ctx.browser.newPage(), errs = [], dir = OUT + 'ui/';
  fs.mkdirSync(dir, { recursive: true });
  page.on('pageerror', e => errs.push(String(e.message || e).slice(0, 200)));
  await page.setViewport({ width: W, height: H });
  await page.goto(`${ctx.url}/world.html?town=street&test=1&dpr=1`); await page.waitForFunction(() => window.world?.ready, { timeout: 180000 });
  await page.evaluate(() => document.fonts.ready);
  const go = (fn, ...a) => page.evaluate(fn, ...a), settle = n => go(n => world.step(n), n);
  const home = () => go(() => { world.setHour(11); world.teleport(0, 4.2, Math.PI * 0.85); world.cam.want = world.cam.dist = 5.2; world.cam.pitch = 0.32; });
  const STATE = {
    street: async () => { await home(); await settle(60); },
    night: async () => { await home(); await go(() => world.setHour(21.3)); await settle(60); },
    door: async () => { await home(); await settle(10); await go(() => world.trip('shop')); await settle(40); },
    shop: async () => { await home(); await settle(10); await go(() => { world.trip('shop'); world.enter(); }); await settle(30); await go(() => { world.counter(); world.buy(0); }); await settle(10); },
    home: async () => { await home(); await settle(10); await go(() => { world.trip('home'); world.enter(); world.stairs(1); }); await settle(40); },
    map: async () => { await home(); await settle(30); await go(() => world.ui?.map(true)); await settle(4); },
    person: async () => { await home(); await go(() => world.teleport(0, -48)); await settle(120); await go(() => world.lookAtSomeone?.()); await settle(6); },
    ride: async () => { await home(); await settle(20); await go(() => { const v = world.nearestVehicle(); if (!v) { const c = [...world.chunks.values()].find(c => c.lod === 'full' && c.p.vehicles?.length); const q = c.p.vehicles[0]; world.teleport(q.x + 1.2, q.z); } }); await settle(30); },
  };
  for (const s of SHOTS) {
    await STATE[s](); await page.screenshot({ path: `${dir}${TAG}-${s}.png` });
    await go(() => { world.ui?.map(false); if (world.inside) world.teleport(0, 4.2); });
  }
  execFileSync('python3', ['-c', `
from PIL import Image, ImageDraw, ImageFont
import os
d='${dir}'; t='${TAG}'; vs=${JSON.stringify(SHOTS)}; s=0.5; W,H=int(${W}*s),int(${H}*s); cols=2
f=ImageFont.truetype('/System/Library/Fonts/Menlo.ttc',14)
R=(len(vs)+cols-1)//cols; sheet=Image.new('RGB',(cols*(W+12)+12,R*(H+30)+44),(12,10,24)); dr=ImageDraw.Draw(sheet)
dr.text((12,12),f'world ui ({t}): street, night, door prompt, shop till, a flat, map, person card, vehicle prompt',fill=(240,230,200),font=f)
for i,v in enumerate(vs):
  x=12+(i%cols)*(W+12); y=40+(i//cols)*(H+30); dr.text((x,y),v,fill=(246,226,122),font=f); sheet.paste(Image.open(f'{d}{t}-{v}.png').convert('RGB').resize((W,H)),(x,y+20))
os.makedirs('${OUT}sheets',exist_ok=True); sheet.save(f'${OUT}sheets/ui-{t}.png'); print('sheet',sheet.size)`], { stdio: 'inherit' });
  console.log('shots', SHOTS.length, 'errors', errs.length, errs.slice(0, 3).join(' | '));
  await ctx.close();
});
