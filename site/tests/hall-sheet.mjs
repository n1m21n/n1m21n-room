// Wave 2 step 5: the town hall's proof sheet for the reviewer (pillars 3 look, 13 readability, 14 meaning, 16 references).
// The real town on the low tier, seed n1m21n: the front by day and at night, from across the square, the foyer, the
// ticket window, the auditorium on a show night, the office upstairs and the notices. One Chrome, closed at the end;
// the shots are joined into one sheet with ffmpeg.
//   node tests/hall-sheet.mjs [url]   -> build-cache/review/stills/hall-*.jpg, build-cache/review/sheets/town-hall.jpg
import puppeteer from 'puppeteer-core';
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import { GL_ARGS } from './lib/harness.mjs';
const CHROME = process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const base = process.argv.find(a => a.startsWith('http')) || 'http://localhost:5181';
const ST = '../build-cache/review/stills', SH = '../build-cache/review/sheets'; fs.mkdirSync(ST, { recursive: true }); fs.mkdirSync(SH, { recursive: true });
const wait = ms => new Promise(r => setTimeout(r, ms));
// [name, day, hour, camera from, look at]: z is relative to the town's dz; 'pt:<kind>' puts the camera behind a use point
const SHOTS = [                      // in time order, after the game's own start (day 190): the live crowd only follows the clock forwards; 193 is a show night in S4
  ['front-day', 191, 11, [14, 5, 16], [0, 6, 44]],
  ['foyer', 191, 11, 'pt:tickets', null],
  ['office', 191, 11.2, 'pt:office', null],
  ['notices', 191, 11.4, 'pt:read', null],
  ['square', 191, 16.5, [-22, 9, -6], [0, 7, 44]],
  ['auditorium', 193, 19.5, [-9.5, 4.4, 50], [0, 1.6, 69]],
  ['stage', 193, 19.6, [0, 5, 70], [0, 2, 50]],
  ['front-night', 193, 21, [14, 5, 16], [0, 6, 44]],
];
const only = process.env.ONLY?.split(',');
const browser = await puppeteer.launch({ executablePath: CHROME, headless: true, args: [...GL_ARGS, '--mute-audio'] });
const made = [];
try {
  const page = await browser.newPage(); await page.setViewport({ width: 960, height: 600 });
  const errs = []; page.on('pageerror', e => errs.push(e.message));
  await page.goto(`${base}/world.html?town=spiral&tier=low`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.world?.ready, { timeout: 240000, polling: 300 });
  await page.evaluate(() => { const W = window.world; W.teleport(4, 32 + W.town.dz); W.camera.far = 3000; W.camera.updateProjectionMatrix(); document.body.classList.add('shot'); });
  await page.waitForFunction(() => window.world.uw?.points.length > 0, { timeout: 90000, polling: 500 });
  await wait(4000);
  for (const [name, d, h, from, at] of SHOTS) {
    if (only && !only.includes(name)) continue;
    await page.evaluate((d, h, from, at) => {
      const W = window.world, dz = W.town.dz; W.setDay(d); W.setHour(h);
      let F, A;
      if (typeof from === 'string') {
        const k = from.slice(3), p = W.uw.points.find(p => k === 'tickets' ? p.till === 'town hall tickets' : k === 'office' ? p.till === 'town hall' : p.kind === k);
        const s = Math.sin(p.yaw), c = Math.cos(p.yaw);
        if (k === 'office') { F = [p.pos.x - c * 1.9 - s * 0.4, p.pos.y + 1.75, p.pos.z + s * 1.9 - c * 0.4]; A = [p.pos.x + c * 0.4 + s * 0.7, p.pos.y + 1.6, p.pos.z - s * 0.4 + c * 0.7]; }   // the lobby is a 1.2 m strip: look along it
        else { F = [p.pos.x - s * 3.4 + c * 1.1, p.pos.y + 2.2, p.pos.z - c * 3.4 - s * 1.1]; A = [p.pos.x + s * 1.5, p.pos.y + 1.2, p.pos.z + c * 1.5]; }
        W.place(p.pos.x - s * (k === 'office' ? 0.2 : 1.2), p.pos.y, p.pos.z - c * (k === 'office' ? 0.2 : 1.2), p.yaw);
      } else { F = [from[0], from[1], from[2] + dz]; A = [at[0], at[1], at[2] + dz]; W.teleport(4, 32 + dz); }
      W.preRender = () => { W.camera.position.set(...F); W.camera.lookAt(...A); W.camera.updateMatrixWorld(); };
    }, d, h, from, at);
    await wait(typeof from === 'string' ? 5000 : h > 19 && h < 21 ? 14000 : 3500);   // show night: the house fills over a few seconds
    const f = `${ST}/hall-${name}.jpg`; await page.screenshot({ path: f, type: 'jpeg', quality: 85 }); made.push(f); console.log('shot', name, await page.evaluate(() => { const O = window.world.occupancy; return O ? `${O.building}, seated ${O.live?.house.filled ?? 0}` : ''; }));
  }
  if (errs.length) console.log('page errors:', errs.slice(0, 3).join(' | '));
} finally { await browser.close(); }
if (made.length === SHOTS.length) {
  execFileSync('python3', ['-c', `
from PIL import Image, ImageDraw
import sys
fs = sys.argv[2:]; W, H = 640, 400; S = Image.new('RGB', (W * 2, H * ((len(fs) + 1) // 2)))
for i, f in enumerate(fs):
    im = Image.open(f).resize((W, H)); n = f.split('hall-')[-1][:-4]; d = ImageDraw.Draw(im); d.rectangle([0, 0, 12 + 7 * len(n), 22], fill=(0, 0, 0)); d.text((6, 5), n, fill=(255, 255, 255))
    S.paste(im, ((i % 2) * W, (i // 2) * H))
S.save(sys.argv[1], quality=85)`, `${SH}/town-hall.jpg`, ...made]);
  console.log('sheet', `${SH}/town-hall.jpg`);
}
