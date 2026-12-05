// Smoothness while walking: load the world, hold W (+ shift to run) for N seconds through the city, record every frame's
// time, report p50 / p95 / worst and the long frames (> 50 ms = a visible hitch), plus what the worst frames were doing.
//   node tests/walk-perf.mjs [url] [--slow] [--secs 15]
import puppeteer from 'puppeteer-core';
import { GL_ARGS } from './lib/harness.mjs';
const CHROME = process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const url = process.argv.find(a => a.startsWith('http')) || 'http://localhost:5197/world.html?x=-30&z=4.2';
const SLOW = process.argv.includes('--slow'), si = process.argv.indexOf('--secs'), SECS = si > 0 ? +process.argv[si + 1] : 15;
const browser = await puppeteer.launch({ executablePath: CHROME, headless: true, args: [...GL_ARGS, '--mute-audio'] });
const page = await browser.newPage(); await page.setViewport({ width: 1280, height: 800 });
const cdp = await page.createCDPSession();
await page.goto(url, { waitUntil: 'domcontentloaded' });
await page.waitForFunction(() => window.world?.ready, { timeout: 180000, polling: 200 });
if (SLOW) await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
await page.evaluate(() => { window.__ft = []; let last = performance.now(); const tick = t => { const T = window.world.timing || {}; window.__ft.push([t - last, window.world.H.pos.x, window.world.H.pos.z, Math.round(T.chunks || 0), Math.round(T.people || 0), Math.round((T.update || 0) - (T.chunks || 0) - (T.people || 0)), Math.round(T.render || 0)]); last = t; requestAnimationFrame(tick); }; requestAnimationFrame(tick); });
const PROF = process.argv.includes('--profile');
if (PROF) { await cdp.send('Profiler.enable'); await cdp.send('Profiler.setSamplingInterval', { interval: 200 }); await cdp.send('Profiler.start'); }
await page.evaluate(() => { window.world.keys.add('ShiftLeft'); window.world.keys.add('KeyW'); });
await new Promise(r => setTimeout(r, SECS * 1000));
await page.evaluate(() => { window.world.keys.clear(); });
let prof = null; if (PROF) prof = (await cdp.send('Profiler.stop')).profile;
const ft = await page.evaluate(() => window.__ft.slice(2));
const built = await page.evaluate(() => window.world.built);
await browser.close();
const ms = ft.map(f => f[0]).sort((a, b) => a - b), q = p => ms[Math.min(ms.length - 1, Math.floor(p * ms.length))].toFixed(1);
const long = ft.filter(f => f[0] > 50);
console.log(`${SLOW ? '4x CPU throttle, ' : ''}${ft.length} frames in ${SECS}s: p50 ${q(0.5)} ms, p95 ${q(0.95)} ms, worst ${ms[ms.length - 1].toFixed(0)} ms, hitches >50ms: ${long.length}`);
console.log(`walked from (${ft[0][1].toFixed(0)}, ${ft[0][2].toFixed(0)}) to (${ft.at(-1)[1].toFixed(0)}, ${ft.at(-1)[2].toFixed(0)})`);
console.log('chunk builds (key zone lod ms):', built.slice(-12).map(b => b.join(' ')).join(' | '));
console.log('hitches (frame ms: chunks / people / other update / render):', long.map(f => `${f[0].toFixed(0)}: ${f[3]}/${f[4]}/${f[5]}/${f[6]}`).join('  '));

// --profile [fn]: inclusive ms of the functions under fn (default makePerson0) while walking
if (prof) { const root = process.argv[process.argv.indexOf('--profile') + 1]?.startsWith('-') || !process.argv[process.argv.indexOf('--profile') + 1] || process.argv[process.argv.indexOf('--profile') + 1].startsWith('http') ? 'makePerson0' : process.argv[process.argv.indexOf('--profile') + 1];
  const dt = (prof.endTime - prof.startTime) / prof.samples.length / 1000, byId = new Map(prof.nodes.map(n => [n.id, n])), parent = new Map(); for (const n of prof.nodes) for (const c of n.children || []) parent.set(c, n.id);
  const incl = new Map(); let tot = 0;
  for (const s of prof.samples) { const st = []; for (let id = s; id != null; id = parent.get(id)) st.push(byId.get(id).callFrame); const k = st.findIndex(f => f.functionName === root); if (k < 0) continue; tot += dt; const seen = new Set(); for (const f of st.slice(0, k)) { const key = `${f.functionName || '(anon)'}:${f.lineNumber + 1}`; if (!seen.has(key)) { seen.add(key); incl.set(key, (incl.get(key) || 0) + dt); } } }
  console.log(`\n${root}: ${Math.round(tot)} ms total; inside it (inclusive ms):`); for (const [k, ms] of [...incl].sort((a, b) => b[1] - a[1]).slice(0, 30)) console.log(String(Math.round(ms)).padStart(6), k); }
