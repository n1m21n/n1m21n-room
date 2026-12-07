// Where does the open world's load time go? Headless Chrome on a built site (dist served anywhere), the CDP sampling
// profiler running from navigation to world.ready, then the top functions by self time and the boot timeline.
//   node tests/load-profile.mjs [url] [--slow]      default url http://localhost:5197/world.html?town=street&x=0&z=0
//   --slow: 4x CPU throttle, a stand-in for a mid phone
import puppeteer from 'puppeteer-core';
import { GL_ARGS } from './lib/harness.mjs';

const CHROME = process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const url = process.argv.find(a => a.startsWith('http')) || 'http://localhost:5197/world.html?town=street&x=0&z=0';
const SLOW = process.argv.includes('--slow'), TOP = 30;

const browser = await puppeteer.launch({ executablePath: CHROME, headless: true, args: [...GL_ARGS, '--mute-audio'] });
const page = await browser.newPage(); await page.setViewport({ width: 1280, height: 800 });
const cdp = await page.createCDPSession();
if (SLOW) await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
await cdp.send('Profiler.enable'); await cdp.send('Profiler.setSamplingInterval', { interval: 500 });
await cdp.send('Profiler.start');
const t0 = Date.now();
await page.goto(url, { waitUntil: 'domcontentloaded' });
await page.waitForFunction(() => window.world?.ready, { timeout: 180000, polling: 200 });
const wall = Date.now() - t0;
const { profile } = await cdp.send('Profiler.stop');
const boot = await page.evaluate(() => window.world.boot);
await browser.close();

// self time per node: samples x interval
const dt = (profile.endTime - profile.startTime) / profile.samples.length / 1000, self = new Map(), byId = new Map(profile.nodes.map(n => [n.id, n]));
for (const s of profile.samples) self.set(s, (self.get(s) || 0) + dt);
const agg = new Map();
for (const [id, ms] of self) {
  const f = byId.get(id).callFrame, k = `${f.functionName || '(anon)'}  ${(f.url.split('/').pop() || f.url || '-').slice(0, 40)}:${f.lineNumber + 1}`;
  agg.set(k, (agg.get(k) || 0) + ms);
}
// inclusive time per function (each sample counted once per function on its stack): who owns the time
const parent = new Map(); for (const n of profile.nodes) for (const c of n.children || []) parent.set(c, n.id);
const incl = new Map();
for (const s of profile.samples) { const seen = new Set(); for (let id = s; id != null; id = parent.get(id)) { const f = byId.get(id).callFrame; if (!f.functionName) continue; const k = `${f.functionName}  ${(f.url.split('/').pop() || '-').slice(0, 24)}:${f.lineNumber + 1}`; if (!seen.has(k)) { seen.add(k); incl.set(k, (incl.get(k) || 0) + dt); } } }
console.log(`wall to ready: ${wall} ms${SLOW ? ' (4x CPU throttle)' : ''}`);
console.log('boot timeline (step, at ms, step ms):', boot.map(b => `${b[0]} ${b[2]}`).join(' | '));
console.log(`\ntop ${TOP} by self time (ms):`);
for (const [k, ms] of [...agg].sort((a, b) => b[1] - a[1]).slice(0, TOP)) console.log(String(Math.round(ms)).padStart(6), k);
if (process.argv.includes('--incl')) { console.log('\ninclusive (ms):'); for (const [k, ms] of [...incl].sort((a, b) => b[1] - a[1]).slice(0, 60)) console.log(String(Math.round(ms)).padStart(6), k); }
// --callers name: who calls the function (inclusive ms through each caller)
{ const ci = process.argv.indexOf('--callers'); if (ci > 0) { const name = process.argv[ci + 1], via = new Map();
  for (const s of profile.samples) { let id = s, hit = null; for (; id != null; id = parent.get(id)) if (byId.get(id).callFrame.functionName === name) hit = id; if (hit == null) continue;
    const path = []; for (let q = parent.get(hit); q != null && path.length < 4; q = parent.get(q)) { const f = byId.get(q).callFrame; path.push(f.functionName || ('anon@' + f.url.split('/').pop() + ':' + (f.lineNumber + 1))); }
    const k = path.join(' < '); via.set(k, (via.get(k) || 0) + dt); }
  console.log(`\ncallers of ${name}:`); for (const [k, ms] of [...via].sort((a, b) => b[1] - a[1]).slice(0, 12)) console.log(String(Math.round(ms)).padStart(6), k); } }
