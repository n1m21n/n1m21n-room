import puppeteer from 'puppeteer-core';
import { GL_ARGS } from './lib/harness.mjs';
const b = await puppeteer.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, args: [...GL_ARGS, '--mute-audio'] });
const p = await b.newPage(); await p.setViewport({ width: 1280, height: 800 });
await p.goto('http://localhost:5197/world.html?x=-30&z=4.2', { waitUntil: 'domcontentloaded' });
await p.waitForFunction(() => window.world?.ready, { timeout: 120000 });
await new Promise(r => setTimeout(r, 6000));
console.log(JSON.stringify(await p.evaluate(() => { const ppl = []; world.scene.traverse(o => { if (o.userData.crowd) ppl.push(o); }); return ppl.slice(0, 40).map(p => { let n = 0, f = 0; const names = new Set(); p.traverseVisible(m => { if (m.isMesh) { n++; if (m.layers.mask === 1) names.add(m.userData.part || m.name); } }); return n + ':' + [...names].slice(0, 30).join(','); }); })));
await b.close();
