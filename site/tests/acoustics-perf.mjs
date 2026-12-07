// What the room bus costs the audio thread (research/open-world/18-room-acoustics.md, pillar 12).
// Renders 20 s of sound offline through the same graph spatial.js builds: OFF = the old single convolver (2.2 s noise),
// ON = one room convolver (the old one is unplugged while a room is live; so is the idle slot), the longest impulse we
// ship (hall_foyer); PORTAL = two room convolvers (hall_foyer and hall_house), standing in a doorway. Reports the share of the audio thread
// each takes (median of 3), and how long designing one impulse takes (the worker's job, off the frame).
//   node tests/acoustics-perf.mjs [http://localhost:5194]
import puppeteer from 'puppeteer-core';
import { GL_ARGS } from './lib/harness.mjs';
const CHROME = process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const base = process.argv.find(a => a.startsWith('http')) || 'http://localhost:5194';
const browser = await puppeteer.launch({ executablePath: CHROME, headless: true, args: [...GL_ARGS, '--mute-audio'] });
try {
  const page = await browser.newPage(); const cdp = await page.createCDPSession();
  await page.goto(base + '/world.html?town=street&nogame=1', { waitUntil: 'domcontentloaded' }).catch(() => {});
  const run = () => page.evaluate(async () => {
    const { SPACE, impulseFor } = await import('/src/world/spaces.js');
    const SR = 48000, LEN = 20 * SR;
    let t0 = performance.now(); const a = impulseFor(SPACE.hall_foyer, SR); const design = performance.now() - t0;
    const b = impulseFor(SPACE.hall_house, SR);   // the longest pair that shares a door (townhall.js portals)
    const buf = (c, l, r) => { const x = c.createBuffer(2, l.length, SR); x.copyToChannel(l, 0); x.copyToChannel(r, 1); return x; };
    async function once(rooms, legacy = !rooms) {
      const c = new OfflineAudioContext(2, LEN, SR), src = c.createBufferSource(), n = c.createBuffer(1, LEN, SR), d = n.getChannelData(0);
      for (let i = 0; i < LEN; i++) d[i] = Math.random() * 2 - 1; src.buffer = n;
      const n2 = Math.round(2.2 * SR), ol = new Float32Array(n2), orr = new Float32Array(n2);
      for (let i = 0; i < n2; i++) { const e = (1 - i / n2) ** 3.2; ol[i] = (Math.random() * 2 - 1) * e; orr[i] = (Math.random() * 2 - 1) * e; }
      if (legacy) { const old = c.createConvolver(); old.buffer = buf(c, ol, orr); src.connect(old).connect(c.destination); }
      if (rooms) for (const h of [a, b].slice(0, rooms)) { const cv = c.createConvolver(); cv.normalize = false; cv.buffer = buf(c, h.left, h.right); src.connect(cv).connect(c.destination); }
      src.start(); const t = performance.now(); await c.startRendering(); return 20 / ((performance.now() - t) / 1000);
    }
    const med = async k => { const r = []; for (let i = 0; i < 3; i++) r.push(await once(k)); return r.sort((x, y) => x - y)[1]; };
    const off = await med(0), on = await med(1), portal = await med(2);
    return { design, irSec: [a.left.length / SR, b.left.length / SR], off, on, portal };
  });
  // CPU throttling slows the page's thread, not the audio render thread: it only stands in for the worker's design time
  const plain = await run();
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 }); const slow = await run();
  const pc = x => (100 / x).toFixed(1) + ' %';
  console.log(`impulses ${plain.irSec.map(s => s.toFixed(2)).join(' + ')} s`);
  console.log(`audio thread (desktop): off ${pc(plain.off)}, on ${pc(plain.on)}, in a doorway ${pc(plain.portal)}`);
  console.log(`one impulse designed in ${plain.design.toFixed(0)} ms, ${slow.design.toFixed(0)} ms at 4x throttle (in the worker, off the frame)`);
  // a tablet's audio thread is taken as 3x slower than this Mac's: the doorway case must stay under 25 % there
  const ok = 300 / plain.portal < 25; console.log(ok ? `OK   doorway at 3x slower: ${(300 / plain.portal).toFixed(1)} % of the audio thread` : `FAIL doorway at 3x slower: ${(300 / plain.portal).toFixed(1)} %`);
  process.exitCode = ok ? 0 : 1;
} finally { await browser.close(); }
