import puppeteer from 'puppeteer-core';
import { GL_ARGS } from './lib/harness.mjs';
const b = await puppeteer.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, args: [...GL_ARGS, '--mute-audio'] });
const p = await b.newPage(); await p.setViewport({ width: 1280, height: 800 });
await p.goto('http://localhost:5197/world.html?x=-30&z=4.2', { waitUntil: 'domcontentloaded' });
await p.waitForFunction(() => window.world?.ready, { timeout: 120000 });
await new Promise(r => setTimeout(r, 6000));
console.log(JSON.stringify(await p.evaluate(() => world.stats())));
console.log(JSON.stringify(await p.evaluate(() => { const sc = world.scene; const out = {}; for (const c of sc.children) { let n = 0, sk = 0; c.traverseVisible(o => { if (o.isMesh) { n++; if (o.isSkinnedMesh) sk++; } }); const k = (c.name || c.type) + (c.userData?.kind ? ':' + c.userData.kind : ''); out[k] = (out[k] || [0, 0]); out[k][0] += n; out[k][1] += sk; } return out; })));
for (const q of ['passes']) {}
const t = async () => p.evaluate(() => new Promise(res => { const T = []; let n = 0; const f = () => { T.push(world.timing.render); if (++n < 60) requestAnimationFrame(f); else res(T.reduce((a, b) => a + b) / T.length); }; requestAnimationFrame(f); }));
console.log('render ms avg', (await t()).toFixed(1));
await p.evaluate(() => { world.passes = false; }); console.log('no passes render', (await t()).toFixed(1));
await b.close();
