import puppeteer from 'puppeteer-core';
import { createServer } from 'vite';
import path from 'node:path';
const ROOT = path.resolve(import.meta.dirname, '..');
const server = await createServer({ root: ROOT, server: { port: 5191, host: '127.0.0.1' }, logLevel: 'error' });
await server.listen(); const url = server.resolvedUrls.local[0].replace(/\/$/, '');
const browser = await puppeteer.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, protocolTimeout: 400000,
  args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
const page = await browser.newPage();
page.on('pageerror', e => console.log('ERR', e.message));
await page.setViewport({ width: 1080, height: 810, deviceScaleFactor: 1 });
await page.goto(url + '/', { waitUntil: 'domcontentloaded' });
await page.waitForFunction(() => window.dev && !document.getElementById('enter')?.disabled, { timeout: 120000 });
await page.click('#enter'); await new Promise(r => setTimeout(r, 2000));
const info = await page.evaluate(() => {
  const d = window.dev;
  const t0 = performance.now(); for (let i = 0; i < 10; i++) d.render(); d.renderer.getContext().finish(); const ms = (performance.now() - t0) / 10;
  const V=d.THREE.Vector3; let spin=null; d.scene.traverse(o=>{if(o.userData?.spin) spin=o.getWorldPosition(new V()).toArray().map(x=>+x.toFixed(2));});
  return { bones:Object.keys(d.man.bones), spin, snake:d.snake.head.getWorldPosition(new V()).toArray().map(x=>+x.toFixed(2)), st2:d.stations.filter(s=>s.label!=='look').map(s=>[s.label,s.p,s.face]), man:d.man.root.position.toArray(), ms, gl: d.renderer.getContext().getParameter(d.renderer.getContext().VERSION), stations: d.stations.map(s => [s.label, s.seat?.act]), props: Object.keys(d.props), dev: Object.keys(d), player: Object.keys(d.player), st: Object.keys(d.player.st), snake: Object.keys(d.snake) };
});
for (const k of ['bones','spin','snake','st2','man']) console.log(k, JSON.stringify(info[k]));
await page.screenshot({ path: '/Users/namansoni/music videos/naraka-promo/probe.png' });
await browser.close(); await server.close();
