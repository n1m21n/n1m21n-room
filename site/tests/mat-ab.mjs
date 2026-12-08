// Materials + light blocks (design/materials-light-PLAN.md): the same open-world views before and after, with frame
// numbers. Record the baseline once (--tag=before), then after each block (--tag=after), then --sheet to compare.
//   node tests/mat-ab.mjs --tag=before        -> build-cache/review/stills/mat-<tag>-<view>.png + build-cache/review/mat-<tag>.json
//   node tests/mat-ab.mjs --tag=x --price        -> also the same frames with the shadow + contact passes off (cost ratios)
//   node tests/mat-ab.mjs --tag=x --q=noshadow  -> extra url flags (same build, a part switched off)
//   node tests/mat-ab.mjs --sheet [--a=before --b=after] [--only=v1,v2] -> build-cache/review/sheets/mat-ab-<b>.png + numbers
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
  alley: 'world.setHour(10); world.teleport(-66.2, 0, -Math.PI / 2); world.cam.want = 4.5; world.cam.pitch = 0.25;',
  market: 'world.setHour(11); { const p = world.plan(-1, -1); world.teleport(p.x - 6, p.z + p.st.road / 2 + 1, -Math.PI / 2); } world.cam.want = 5; world.cam.pitch = 0.28;',
  night: 'world.setHour(21); world.teleport(0, 4.2, Math.PI * 0.8); world.cam.want = 7; world.cam.pitch = 0.32;',
  alleyNight: 'world.setHour(21.5); world.teleport(-50.2, 0, Math.PI / 2); world.cam.want = 4.5; world.cam.pitch = 0.25;',
  // Block D (day light): the same corner at 08:00, 12:00 and 17:30, and a lane at noon
  d0800: 'world.setHour(8); world.teleport(0, 4.2, Math.PI * 0.8); world.cam.want = 6; world.cam.pitch = 0.3;',
  d1200: 'world.setHour(12); world.teleport(0, 4.2, Math.PI * 0.8); world.cam.want = 6; world.cam.pitch = 0.3;',
  d1730: 'world.setHour(17.5); world.teleport(0, 4.2, Math.PI * 0.8); world.cam.want = 6; world.cam.pitch = 0.3;',
  lane1200: 'world.setHour(12); world.teleport(-66.2, 0, -Math.PI / 2); world.cam.want = 4.5; world.cam.pitch = 0.25;',
  // Block N (night): 21:00 and 02:00 on the main street, a market and a lane; day 180 is a full moon, day 190 a thin
  // waning one (below the horizon at 21:00, up by 02:00)
  n21main: 'world.setDay(190); world.setHour(21); world.teleport(0, 4.2, Math.PI * 0.8); world.cam.want = 6; world.cam.pitch = 0.3;',
  n21full: 'world.setDay(180); world.setHour(21); world.teleport(0, 4.2, Math.PI * 0.8); world.cam.want = 6; world.cam.pitch = 0.3;',
  n02main: 'world.setDay(190); world.setHour(2); world.teleport(0, 4.2, Math.PI * 0.8); world.cam.want = 6; world.cam.pitch = 0.3;',
  n21market: 'world.setDay(190); world.setHour(21); { const p = world.plan(-1, -1); world.teleport(p.x - 6, p.z + p.st.road / 2 + 1, -Math.PI / 2); } world.cam.want = 5; world.cam.pitch = 0.28;',
  n02lane: 'world.setDay(180); world.setHour(2); world.teleport(-66.2, 0, -Math.PI / 2); world.cam.want = 4.5; world.cam.pitch = 0.25;',
};
const A = arg('a') || 'before', B = arg('b') || 'after';
const views = Object.keys(VIEWS).filter(v => !ONLY.length || ONLY.includes(v));

if (SHEET) {
  execFileSync('python3', ['-c', `
from PIL import Image, ImageDraw, ImageFont
import json, os
d='${OUT}stills'; vs=${JSON.stringify(views)}
b=json.load(open('${OUT}mat-${A}.json')); a=json.load(open('${OUT}mat-${B}.json'))
ims=[[Image.open(f'{d}/mat-{t}-{v}.png').convert('RGB') for t in ('${A}','${B}')] for v in vs]
w,h=ims[0][0].size; s=0.5; W,H=int(w*s),int(h*s)
f=ImageFont.truetype('/System/Library/Fonts/Menlo.ttc', 15)
sheet=Image.new('RGB',(W*2+30,(H+28)*len(vs)+40),(12,10,24)); dr=ImageDraw.Draw(sheet)
dr.text((10,12),'materials + light: left ${A} / right ${B}',fill=(240,230,200),font=f)
for i,(x,y_) in enumerate(ims):
  v=vs[i]; y=40+i*(H+28)
  dr.text((10,y),f"{v}: ${A} {b[v]['ms']:.1f} ms / ${B} {a[v]['ms']:.1f} ms",fill=(246,226,122),font=f)
  sheet.paste(x.resize((W,H)),(10,y+20)); sheet.paste(y_.resize((W,H)),(W+20,y+20))
os.makedirs('${OUT}sheets',exist_ok=True); sheet.save('${OUT}sheets/mat-ab-${B}.png'); print('${OUT}sheets/mat-ab-${B}.png', sheet.size)`], { stdio: 'inherit' });
  process.exit(0);
}
if (!TAG) { console.log('usage: --tag=before|after  or  --sheet'); process.exit(1); }
run(async () => {
  const ctx = await start(), page = await ctx.browser.newPage(), errs = [];
  page.on('pageerror', e => errs.push(String(e.message || e).slice(0, 200)));
  await page.setViewport({ width: 1100, height: 680 });
  await page.goto(`${ctx.url}/world.html?town=street&test=1&dpr=1${arg('q') ? '&' + arg('q') : ''}`); await page.waitForFunction(() => window.world?.ready, { timeout: 180000 });
  const W = (fn, ...a) => page.evaluate(fn, ...a), out = {};
  const file = `${OUT}mat-${TAG}.json`, prev = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : {};
  for (const v of views) {
    await W(`${VIEWS[v]} world.step(70)`);
    // GPU-synced (a 1-pixel read each frame), so ms is the whole frame, not just its submission; draw calls are the mean
    // and the peak over the same 16 frames (passes that redraw every few frames land on some frames only)
    const { ms, c } = await W(() => {
      const gl = document.querySelector('canvas').getContext('webgl2'), px = new Uint8Array(4), c = [], t = performance.now();
      for (let i = 0; i < 16; i++) { world.step(1); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); c.push(world.stats().calls); }
      return { ms: (performance.now() - t) / 16, c }; });
    const st = await W(() => world.stats()), mean = a => Math.round(a.reduce((x, y) => x + y, 0) / a.length);
    out[v] = { ms, calls: mean(c), peak: Math.max(...c), meshes: st.meshes };
    if (process.argv.includes('--price')) {   // the same frames again with the shadow + contact passes off: what they cost here
      const o = await W(() => { world.passes = false; const gl = document.querySelector('canvas').getContext('webgl2'), px = new Uint8Array(4), c = [], t = performance.now();
        for (let i = 0; i < 16; i++) { world.step(1); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); c.push(world.stats().calls); }
        world.passes = true; return { ms: (performance.now() - t) / 16, c }; });
      Object.assign(out[v], { offMs: o.ms, offCalls: mean(o.c), callsX: +(mean(c) / mean(o.c)).toFixed(2), peakX: +(Math.max(...c) / mean(o.c)).toFixed(2), msX: +(ms / o.ms).toFixed(2) });
    }
    await W(nm => world.still(nm), `mat-${TAG}-${v}`);
    console.log(v, JSON.stringify(out[v]));
  }
  fs.writeFileSync(file, JSON.stringify({ ...prev, ...out }, null, 1));
  console.log('errors', errs.length, errs.slice(0, 3).join(' | '));
  await ctx.close();
});
