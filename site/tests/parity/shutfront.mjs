// Plan 12 step 3 picture: one shop whose business is not running, from the pavement, before (?openall: every door
// opens, the old look) and after (shut: shutter right down, nothing out front). Saves before / after and the pair.
//   node tests/parity/shutfront.mjs [--k=0]   (k: which shut shop near the start)
import { start } from '../lib/harness.mjs';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
const K = +(process.argv.find(a => a.startsWith('--k='))?.slice(4) || 0);
const DIR = path.resolve(import.meta.dirname, '../../../build-cache/review/fundamentals'); fs.mkdirSync(DIR, { recursive: true });
const ctx = await start(); const errors = [];
for (const [name, q] of [['before', '&openall'], ['after', '']]) {
  const page = await ctx.browser.newPage(); page.on('pageerror', e => errors.push(String(e.message || e).slice(0, 200)));
  await page.setViewport({ width: 1280, height: 720, deviceScaleFactor: 1 });
  await page.goto(ctx.url + '/world.html?test=1&manual=1&hour=11&dpr=1&x=0&z=4.2' + q, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.world?.ready, { timeout: 180000 });
  const info = await page.evaluate(K => {
    const W = world, T = W.THREE;
    for (let i = 0; i < 900; i++) { W.step(1, 1 / 30, false); let n = 0; for (const c of W.chunks.values()) if (c.lod === 'full' && c.g) n++; if (n >= 9) break; }
    const list = [];
    for (const c of W.chunks.values()) if (c.lod === 'full' && c.g && c.p.zone === 'city') for (const lot of c.p.st.lots) for (const sh of lot.shops) if (!sh.open && sh.front) list.push({ c, sh });
    list.sort((a, b) => a.sh.plan.name.localeCompare(b.sh.plan.name) || a.sh.front.x - b.sh.front.x);
    const { c, sh } = list[K]; c.g.updateWorldMatrix(true, true);
    const F = sh.front, M = c.g.matrixWorld.clone().multiply(new T.Matrix4().compose(new T.Vector3(F.x, F.y, F.z), new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), F.ry), new T.Vector3(1, 1, 1)));
    const inner = sh.x1 - sh.x0 - 0.26, at = new T.Vector3(inner / 2 + 0.7, 0, 2.6).applyMatrix4(M), o = new T.Vector3(0, 0, 0).applyMatrix4(M), n = new T.Vector3(0, 0, 1).applyMatrix4(M).sub(o);
    W.teleport(at.x, at.z, Math.atan2(n.x, n.z)); W.step(60, 1 / 30, false);
    return { shop: sh.plan.name, kind: sh.plan.kind, shut: !!sh.plan.shut, of: list.length };
  }, K);
  await page.evaluate(() => world.step(3, 1 / 30, true));
  await page.screenshot({ path: path.join(DIR, `shutfront-${name}.png`) });
  console.log(name, JSON.stringify(info)); await page.close();
}
console.log('errors', errors.length, errors[0] || '');
await ctx.close();
// the pair, labelled, as one picture for the owner
execFileSync('python3', ['-c', `
import sys
from PIL import Image, ImageDraw, ImageFont
d = sys.argv[1]; a = Image.open(d + '/shutfront-before.png').convert('RGB'); b = Image.open(d + '/shutfront-after.png').convert('RGB')
w, h = a.size; s = Image.new('RGB', (w, h * 2 + 8), 'white'); s.paste(a, (0, 0)); s.paste(b, (0, h + 8))
g = ImageDraw.Draw(s)
try: f = ImageFont.truetype('/System/Library/Fonts/Helvetica.ttc', 34)
except Exception: f = ImageFont.load_default()
for y, t in [(0, 'BEFORE: every shop open'), (h + 8, 'AFTER: no business, shutter down')]: g.rectangle([0, y, 560, y + 50], fill='black'); g.text((14, y + 7), t, fill='white', font=f)
s.save(d + '/shutfront-before-after.jpg', quality=88)
`, DIR]);
console.log(path.join(DIR, 'shutfront-before-after.jpg'));
