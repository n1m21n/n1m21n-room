// Shared node side of the sound benchmark: a static server for site/, headless Chromium (the pre-installed Playwright one), and
// helpers to open the in-page lab. Tests print one line per measurement and return { id, pass, value, detail }.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const HERE = path.dirname(fileURLToPath(import.meta.url)), SITE = path.resolve(HERE, '..', '..');
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.mp3': 'audio/mpeg', '.txt': 'text/plain' };
export function serve() {
  return new Promise(res => {
    const srv = http.createServer((req, rsp) => {
      let u = decodeURIComponent(req.url.split('?')[0]); if (u.startsWith('/media/')) u = '/public' + u;
      const p = path.join(SITE, u); if (!p.startsWith(SITE) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { rsp.writeHead(404); return rsp.end('no'); }
      rsp.writeHead(200, { 'content-type': MIME[path.extname(p)] || 'application/octet-stream', 'cache-control': 'no-store' }); fs.createReadStream(p).pipe(rsp);
    }).listen(0, '127.0.0.1', () => res({ srv, url: 'http://127.0.0.1:' + srv.address().port }));
  });
}
export async function openLab(opts = {}) {
  const require = createRequire(import.meta.url); let chromium;
  try { ({ chromium } = require('playwright')); } catch { ({ chromium } = require('/opt/node22/lib/node_modules/playwright')); }
  const { srv, url } = await serve();
  const browser = await chromium.launch({ args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
  const page = await browser.newPage(); const errs = [];
  page.on('pageerror', e => errs.push(String(e))); page.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  await page.goto(url + '/tests/sound/page.html'); await page.waitForFunction(() => window.labReady, null, { timeout: 20000 });
  return { page, errs, url, close: async () => { await browser.close(); srv.close(); }, run: (fn, arg) => page.evaluate(fn, arg) };
}
export const RESULTS = path.resolve(SITE, '..', 'build-cache', 'sound');
export const SITEDIR = SITE;
export const fmt = (x, d = 2) => (typeof x === 'number' ? x.toFixed(d) : String(x));
