// dump a render target to a PNG (debug): node tests/lib/dbg.mjs <cam> [tod] [weather]
import { start, openPage } from './harness.mjs';
import { CAMS, shoot, OUTD } from './shots.mjs';
import fs from 'node:fs'; import path from 'node:path';
const [cam, tod, weather] = process.argv.slice(2);
const ctx = await start(); const { page } = await openPage(ctx, { w: 800, h: 520, dpr: 1, touch: false });
await page.evaluateOnNewDocument?.(() => {}); await shoot(page, CAMS[cam], 'dbg_main', { tod: tod ? +tod : 12.3, weather: weather || 'clear' });
await page.evaluate(() => { const T = window.dev.THREE; window.dev.scene.traverse(o => { const m = o.material; if (m && m.isShaderMaterial && m.side === T.FrontSide) m.side = T.DoubleSide; }); window.dev.render(); });
const url = await page.evaluate(() => { if (false) window.dev.look.refl.noOblique = true; window.dev.renderer.setAnimationLoop(null); window.dev.render();
  const d = window.dev, r = d.look.refl, rt = r.rt, w = rt.width, h = rt.height;
  const buf = new Uint16Array(w * h * 4); d.renderer.readRenderTargetPixels(rt, 0, 0, w, h, buf);
  const f = x => { const s = (x >> 15) & 1, e = (x >> 10) & 31, m = x & 1023; const v = e === 0 ? m / 1024 * 2 ** -14 : 2 ** (e - 15) * (1 + m / 1024); return s ? -v : v; };
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'), im = g.createImageData(w, h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = ((h - 1 - y) * w + x) * 4, j = (y * w + x) * 4; const a = f(buf[j + 3]); for (let k = 0; k < 3; k++) im.data[i + k] = Math.min(255, Math.max(0, f(buf[j + k]) * 255 * 0 + (f(buf[j + k]) ** (1 / 2.2)) * 255)); im.data[i + 3] = a > 0.5 ? 255 : 90; }
  g.putImageData(im, 0, 0); return { u: c.toDataURL(), w, h, info: { on: d.look.refl.enabled, planeY: r.planeY, drawn: r.drawn } };
});
console.log(url.w, url.h, JSON.stringify(url.info));
fs.writeFileSync(path.join(OUTD, 'dbg_refl.png'), Buffer.from(url.u.split(',')[1], 'base64'));
await ctx.close();
