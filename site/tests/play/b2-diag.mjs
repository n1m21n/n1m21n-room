// GAMEPLAY_BENCHMARK.md: the whole-game gate. One boot of the spiral town on a manual clock in an iPad-sized touch
// browser, then sections that each report their own rows (B touch, C screen, D5 context loss, E checklist, A8/A9 camera).
// Real touches go in through the DevTools protocol (Input.dispatchTouchEvent, several fingers at once). Safe area insets
// are set with Emulation.setSafeAreaInsetsOverride. No timing here (the clock is manual): speed is gameplay-perf.mjs.
//   node tests/play/gameplay.mjs [--only=B,C]       stills + report.json in build-cache/review/play/gameplay/
import { boot, settle, SPAWN } from './lib.mjs';
import { arg } from '../lib/harness.mjs';

const SCALE = +(arg('scale') || 0.4);                    // fuzz size: 0.4 on GitHub's Mac (1 ran the page out of memory, see D4), 0.1 on a cloud machine (software GL)
const ONLY = arg('only').split(',').filter(Boolean), want = k => !ONLY.length || ONLY.includes(k);
const IPADS = [[744, 1133], [768, 1024], [820, 1180], [834, 1194], [1024, 768], [1133, 744], [1180, 820], [1194, 834], [1366, 1024]];
const INSETS = (w, h) => ({ top: 24, bottom: 20, left: 0, right: 0 });
const sleep = ms => new Promise(r => setTimeout(r, ms));

const g = await boot('b2-diag', { w: 1180, h: 820, touch: true, query: '&touch=1&onboard=1&lock=1', keepCards: true });
const { page, R, out } = g;
const cdp = await page.createCDPSession();
const W = (fn, ...a) => page.evaluate(fn, ...a);
const step = (n = 30, dt = 1 / 30) => page.evaluate((n, dt) => window.world.step(n, dt, false), n, dt);
const state = () => page.evaluate(() => { const w = window.world, P = w.ride ? w.ride.live.g.position : w.H.pos; return { x: P.x, y: P.y, z: P.z, yaw: w.cam.yaw, pitch: w.cam.pitch, speed: w.H.speed, stick: { ...w.input.S.stick }, keys: [...w.input.S.keys] }; });
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
// fingers: id -> {x, y}; send the whole set each time (the protocol wants every touch point)
const fingers = new Map();
const send = async type => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: [...fingers].map(([id, p]) => ({ x: p.x, y: p.y, id })) });
const down = async (id, x, y) => { fingers.set(id, { x, y }); await send('touchStart'); };
const moveTo = async (id, x, y) => { fingers.set(id, { x, y }); await send('touchMove'); };
const up = async id => { fingers.delete(id); await send(fingers.size ? 'touchMove' : 'touchEnd'); if (!fingers.size) return; };
const upAll = async () => { fingers.clear(); await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); };
const insets = async (w, h) => { try { await cdp.send('Emulation.setSafeAreaInsetsOverride', { insets: INSETS(w, h) }); return true; } catch { return false; } };
const view = async (w, h) => { await page.setViewport({ width: w, height: h, deviceScaleFactor: 1, hasTouch: true }); await insets(w, h); await W(() => dispatchEvent(new Event('resize'))); await sleep(150); };
const place = async (dx = 0, dz = 0) => { await W(() => { const w = window.world; w.cam.yaw = Math.PI; }); await page.evaluate((x, z) => window.world.teleport(x, z), SPAWN[0] + dx, SPAWN[1] + dz); await settle(page); await step(30); };

const insetsOk = await insets(1180, 820);
if (!insetsOk) R.warn('setup', 'Emulation.setSafeAreaInsetsOverride not available in this Chrome: safe-area rows are measured without insets');
await place();
await page.screenshot({ path: `${out}/start-1180x820.png` });

// ------------------------------------------------------------------ E1 onboarding (a fresh profile: this Chrome has empty storage)
if (want('E')) {
  R.section('E1 onboarding');
  const toastText = () => W(() => { const t = document.querySelector('.toast'); return t.classList.contains('on') ? t.textContent : ''; });
  await step(60);
  const h1 = await toastText(); R.expect(/left side to walk/.test(h1), 'E1', `first hint, in touch words: "${h1}"`);
  await W(() => window.world.ui.toast('', 0.1)); await step(10);
  await down(1, 200, 640); await moveTo(1, 200, 560); await step(30); await upAll(); await step(10);
  R.expect(await W(() => JSON.parse(localStorage.getItem('n1m21n.onboard') || '{}').move === 1), 'E1', 'moving once is remembered (the walk hint is not said again)');
  await step(90);
  const h2 = await toastText(); R.expect(/right side to look/.test(h2), 'E1', `then the look hint: "${h2}"`);
  await down(2, 800, 400); await moveTo(2, 900, 410); await upAll(); await step(10);
  await W(() => { window.world.ui.toast('', 0.1); window.world.ui.prompt([['E', 'go in']]); }); await step(30);
  const h3 = await toastText(); R.expect(/button by jump/.test(h3), 'E1', `then the use hint when something can be used: "${h3}"`);
  const ux = await W(() => { const r = document.querySelector('.tbtn.use').getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; });
  await down(1, ux[0], ux[1]); await upAll(); await step(5);
  const onb = await W(() => JSON.stringify(window.world.onb())); R.expect(/"use":1/.test(onb), 'E1', 'all three hints done and saved', onb);
  await W(() => { window.world.ui.toast('', 0.1); window.world.ui.prompt([]); }); await step(200);
}

// ------------------------------------------------------------------ B: touch controls
if (want('B')) {
  R.section('B touch controls');
  await view(1180, 820); await place();
  // B1 floating stick: the base opens under the thumb
  const spots = [[220, 560], [330, 700], [120, 480]];
  let okB1 = true, seen = [];
  for (const [x, y] of spots) {
    await down(1, x, y); await sleep(60);
    const c = await W(() => { const r = document.querySelector('.joy').getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2, document.querySelector('.joy').classList.contains('on')]; });
    seen.push(`${x},${y} -> ${c[0] | 0},${c[1] | 0}`); if (Math.hypot(c[0] - x, c[1] - y) > 3 || !c[2]) okB1 = false;
    await upAll(); await sleep(30);
  }
  R.expect(okB1, 'B1', 'the stick base opens under the thumb in the left zone', seen.join(' | '));
  const idle = await W(() => { const j = document.querySelector('.joy'), r = j.getBoundingClientRect(); return { on: j.classList.contains('on'), vis: getComputedStyle(j).display !== 'none', x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
  R.expect(idle.vis && !idle.on && idle.x < 200 && idle.y > 600, 'B1', 'a ghost base shows the home spot when idle', JSON.stringify(idle));

  const snap = () => W(() => { const w = window.world, H = w.H, s = w.input.S.stick; return JSON.stringify({ x: +H.pos.x.toFixed(2), y: +H.pos.y.toFixed(2), z: +H.pos.z.toFixed(2), v: +H.speed.toFixed(2), stick: [+s.x.toFixed(2), +s.y.toFixed(2), s.run, s.id], sit: !!H.sit, crawl: !!H.crawl, swim: !!H.swim, land: !!H.land, ride: !!w.ride, inside: !!w.inside, go: !!H.go, move: H.move, yaw: +w.cam.yaw.toFixed(2), hyaw: +H.yaw.toFixed(2), use: JSON.stringify(w.uw?.user?.active?.p?.kind || null), card: document.querySelector('.card') ? document.querySelector('.card').textContent.slice(0, 40) : null }); });
  console.log('b2 start', await snap());
  await down(1, 200, 640); await moveTo(1, 200, 560);
  for (let i = 0; i < 9; i++) { await step(5); console.log('b2', (i + 1) * 5, await snap()); }
  await upAll();
}
process.exit(await g.done() ? 1 : 0);
