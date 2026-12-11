import puppeteer from 'puppeteer-core';
import { GL_ARGS } from './lib/harness.mjs';
const b = await puppeteer.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, args: [...GL_ARGS, '--mute-audio'] });
const p = await b.newPage(); await p.goto('http://localhost:5197/world.html?x=0&z=0');
await p.waitForFunction(() => window.world?.ready, { timeout: 180000 });
console.log(await p.evaluate(() => JSON.stringify(window.world.boot)));
const r = await p.evaluate(() => performance.getEntriesByType('resource').map(e => [e.name.split('/').pop().slice(0, 30), Math.round(e.startTime), Math.round(e.responseEnd), e.transferSize]).sort((a, b) => b[2] - a[2]).slice(0, 15));
for (const x of r) console.log(x.join('\t'));
await b.close();
