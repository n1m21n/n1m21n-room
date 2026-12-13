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

const g = await boot('gameplay', { w: 1180, h: 820, touch: true, query: '&touch=1&onboard=1&lock=1', keepCards: true });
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

  // B2 two hands: stick finger walks, look finger turns, neither cancels the other
  // a walk needs ground to walk on: cars park where the town's own drivers leave them, the start spot included
  const clear = () => W(() => { const w = window.world, P = w.H.pos; for (let d = 0.3; d <= 3.6; d += 0.3) { const x = P.x, z = P.z + d, b = w.blockers(x, z, 0.35);
    if (b.solids.length || b.vehicles.some(([vx, vz, c, s, hw, hl]) => Math.abs((x - vx) * c + (z - vz) * s) < hl + 0.35 && Math.abs((z - vz) * c - (x - vx) * s) < hw + 0.35)) return false; } return true; });
  for (const [dx, dz] of [[0, 0], [0, -8], [8, 0], [-8, 0], [0, 8], [16, 0], [-16, 0]]) { await place(dx, dz); if (await clear()) break; }
  const s0 = await state();
  await down(1, 200, 640); await moveTo(1, 200, 560);                    // 80 px up: a full push
  const trace = [];   // every 5 frames of the push, for when it falls short: where, how fast, and whether his body fits
  for (let i = 0; i < 9; i++) { await step(5); trace.push(await W(() => { const w = window.world, H = w.H; return [+H.pos.x.toFixed(2), +H.pos.z.toFixed(2), +H.speed.toFixed(2), !!H.snug, w.bodyFreeHere()]; })); }
  const s1 = await state();
  // what is in front of him at that moment (before the camera turns him elsewhere)
  trace.push(await W(() => { const w = window.world, P = w.H.pos; return w.blockers(P.x, P.z, 0.45); }));
  await down(2, 800, 400); await moveTo(2, 880, 410); await moveTo(2, 960, 420);
  await step(45); const s2 = await state();
  await moveTo(2, 1000, 420); await step(30); const s3 = await state();
  // when it falls short, say what he met: the bodies and boxes about where he stopped
const about = await W(() => { const w = window.world, P = w.H.pos, push = { x: 0, y: 0, z: 0 }; const H = w.H, hero = { crawl: !!H.crawl, swim: !!H.swim, land: !!H.land, sit: !!H.sit, move: H.move || null, facing: +H.yaw.toFixed(2), go: !!H.go, trav: !!H.trav, air: !H.onGround };   // what else could slow or turn him
  return { hero, bodies: w.bodiesNear(P.x, P.z, 1.5).map(b => [b.sys, b.kind, +(b.x - P.x).toFixed(2), +(b.z - P.z).toFixed(2), +(b.r || b.hl || 0).toFixed(2)]),
  box: !!w.solids3d.pushFlat(P.x, P.z, P.y + 0.4, P.y + 1.7, 0.6, push), push: [+push.x.toFixed(2), +push.z.toFixed(2)], against: w.blockers(P.x, P.z) }; });
R.expect(dist(s0, s1) > 1.5, 'B2', `one finger on the stick: he walked ${dist(s0, s1).toFixed(1)} m in 1.5 s`, JSON.stringify([trace, about, s0, s1]));
  R.expect(Math.abs(s2.yaw - s1.yaw) > 0.3, 'B2', `second finger looking: camera turned ${Math.abs(s2.yaw - s1.yaw).toFixed(2)} rad`);
  R.expect(dist(s1, s3) > 1.5 && s3.stick.id !== null, 'B2', 'the stick finger kept walking while the other looked', `moved ${dist(s1, s3).toFixed(1)} m`);
  await down(3, 600, 200); await moveTo(3, 640, 230); await step(10);
  R.expect(!(await W(() => window.world.input.S.stick.id == null)), 'B2', 'a third finger does not release the stick'); await upAll(); await step(20);
  const stopped = await state(); R.expect(stopped.stick.x === 0 && stopped.stick.id === null, 'B2', 'lifting every finger lets go of the stick');

  // B3 left-handed
  await W(async () => { (await import('/src/settings.js')).settings.set('controls.hands', 'left'); }); await sleep(100);
  await view(1180, 820); const a = await state();
  await down(1, 960, 640); await moveTo(1, 960, 560); await step(45); const b = await state(); await upAll();
  await down(2, 200, 400); await moveTo(2, 100, 400); await step(5); const c = await state(); await upAll();
  R.expect(dist(a, b) > 1.5, 'B3', `left-handed: the stick on the right walks him ${dist(a, b).toFixed(1)} m`);
  R.expect(Math.abs(c.yaw - b.yaw) > 0.3, 'B3', 'left-handed: a drag on the left looks');
  const lefty = await W(() => { const p = document.querySelector('.tpad').getBoundingClientRect(); return p.left < innerWidth / 2; });
  R.expect(lefty, 'B3', 'left-handed: the buttons are on the left');
  await page.screenshot({ path: `${out}/hands-left.png` });

  // B4 one hand
  await W(async () => { (await import('/src/settings.js')).settings.set('controls.hands', 'one'); }); await sleep(100);
  await view(1180, 820); await place();
  const o0 = await state();
  await down(1, 1000, 620); await moveTo(1, 1056, 620);                  // a full push to the right, held
  await step(60); const o1 = await state(); await upAll();
  R.expect(dist(o0, o1) > 2, 'B4', `one hand: the stick under the right thumb walks him ${dist(o0, o1).toFixed(1)} m`);
  R.expect(Math.abs(o1.yaw - o0.yaw) > 0.8, 'B4', `one hand: pushing sideways steered the camera ${Math.abs(o1.yaw - o0.yaw).toFixed(2)} rad on its own`);
  const reach = await W(() => {
    const vw = innerWidth, vh = innerHeight, bad = [];
    for (const e of document.querySelectorAll('.tbtn, .tmap, .tpause')) { const r = e.getBoundingClientRect(); if (!r.width) continue; const d = Math.hypot(vw - (r.left + r.width / 2), vh - (r.top + r.height / 2)); if (d > 330) bad.push(e.className.split(' ').slice(0, 2).join('.') + ' ' + (d | 0)); }
    return bad;
  });
  R.expect(reach.length === 0, 'B4', 'one hand: every button within 330 px of the lower right corner', reach.join(', '));
  await page.screenshot({ path: `${out}/hands-one.png` });
  await W(async () => { (await import('/src/settings.js')).settings.set('controls.hands', 'right'); }); await sleep(100);
  await view(1180, 820);

  // B5 the use button follows the prompt
  await W(() => { window.world.ui.prompt([['E', 'go in']]); }); await sleep(100);
  const ub = await W(() => { const b = document.querySelector('.tbtn.use'), r = b.getBoundingClientRect(); return { shown: !b.hidden && r.width > 0, w: r.width, h: r.height, text: b.textContent }; });
  R.expect(ub.shown && ub.w >= 64 && ub.h >= 64 && /go in/.test(ub.text), 'B5', `a ${ub.w | 0}px use button says "${ub.text}"`, JSON.stringify(ub));
  const ux = await W(() => { const r = document.querySelector('.tbtn.use').getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; });
  await down(1, ux[0], ux[1]);
  R.expect(await W(() => document.querySelector('.tbtn.use').classList.contains('down')), 'B9', 'the use button shows pressed on the touch itself'); await upAll();
  await W(() => { window.world.ui.prompt([]); }); await sleep(60);
  R.expect(await W(() => document.querySelector('.tbtn.use').hidden), 'B5', 'no verb on offer: no use button');
  const jx = await W(() => { const r = document.querySelector('.tbtn.jump').getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; });
  await down(1, jx[0], jx[1]); R.expect(await W(() => document.querySelector('.tbtn.jump').classList.contains('down')), 'B9', 'the jump button shows pressed on the touch itself'); await upAll();

  // B6 a tap on the world leaves a ring
  await down(1, 600, 300); await upAll(); await sleep(60);
  R.expect(await W(() => !!document.querySelector('.tring')), 'B6', 'a tap on the world shows a ring where it landed');

  // B8 the browser stays out of it
  const gest = await W(() => {
    const cs = getComputedStyle(document.body), cv = getComputedStyle(document.getElementById('c'));
    const mk = t => { const e = new Event(t, { cancelable: true, bubbles: true }); document.dispatchEvent(e); return e.defaultPrevented; };
    const ctx = new Event('contextmenu', { cancelable: true, bubbles: true }); document.getElementById('c').dispatchEvent(ctx);
    return { sel: cs.userSelect, callout: cs.webkitTouchCallout, ta: cv.touchAction, gs: mk('gesturestart'), gc: mk('gesturechange'), ctx: ctx.defaultPrevented, over: getComputedStyle(document.documentElement).overscrollBehaviorY, scroll: [document.scrollingElement.scrollHeight - innerHeight, document.scrollingElement.scrollWidth - innerWidth] };
  });
  R.expect(gest.sel === 'none' && gest.ta === 'none' && gest.gs && gest.gc && gest.ctx && gest.over === 'none' && gest.scroll[0] <= 0 && gest.scroll[1] <= 0, 'B8', 'no select, no callout, no page zoom or scroll, no context menu', JSON.stringify(gest));

  // B10 pause
  await W(() => { document.querySelector('.tpause').click(); });
  const pz = await W(() => ({ open: window.world.ui.pauseOpen, paused: window.world.paused }));
  R.expect(pz.open && pz.paused, 'B10', 'the pause button opens the pause card and stops the world');
  const labels = await W(() => [...document.querySelectorAll('.pausec button')].map(b => b.textContent));
  if (!labels.length) console.log(await W(() => document.querySelector('.pausec')?.outerHTML.slice(0, 600) + ' | n=' + document.querySelectorAll('.pausec').length));
  R.expect(['resume', 'settings', 'controls', 'stuck? take me out', 'sound on / off'].every(l => labels.includes(l)), 'B10', 'pause card: resume, settings, controls, stuck, sound', labels.join(' | '));
  await page.screenshot({ path: `${out}/pause.png` });
  await W(() => { document.querySelector('.pausec [data-a=resume]').click(); });
  R.expect(!(await W(() => window.world.paused)), 'B10', 'resume carries on');
}

// ------------------------------------------------------------------ C: the screen at iPad sizes
const everyPiece = () => page.evaluate(() => {
  const W = window.world, u = W.ui;
  if (!W.way.to) { const f = W.walkins().sort((a, b) => Math.hypot(a.x - W.H.pos.x, a.z - W.H.pos.z) - Math.hypot(b.x - W.H.pos.x, b.z - W.H.pos.z))[3]; W.setPin({ x: f.x, z: f.z, name: f.name, mine: true }); }
  u.errand('errand 1/2: a stamp at the post office: 240 m NE');
  u.person({ id: 'gate', name: 'Asha Kulkarni', age: 34, job: 'postal clerk', col: '#C98B5E', home: 'Tilak Path', work: 'the post office', family: 'married, 2 children' }, null);
  u.prompt([['E', 'ride the scooter'], ['G', 'throw it']]); u.toast("You're there: the post office."); W.step(8, 1 / 30, true);
  u.prompt([['E', 'ride the scooter'], ['G', 'throw it']]); u.toast("You're there: the post office.");
  u.person({ id: 'gate', name: 'Asha Kulkarni', age: 34, job: 'postal clerk', col: '#C98B5E', home: 'Tilak Path', work: 'the post office', family: 'married, 2 children' }, null);
}).then(() => sleep(450));
const boxes = () => page.evaluate(() => {
  const out = [], seen = new Set();
  const vis = e => { const cs = getComputedStyle(e); if (e.hidden || cs.display === 'none' || cs.visibility === 'hidden' || +cs.opacity < 0.05) return false; const r = e.getBoundingClientRect(); return r.width > 2 && r.height > 2; };
  const add = (e, name) => { if (seen.has(e) || !vis(e)) return; seen.add(e); const r = e.getBoundingClientRect(); out.push([name, r.left, r.top, r.right, r.bottom]); };
  for (const e of document.querySelectorAll('.chrome .lt > *, .chrome .rt > *')) add(e, e.className.replace('pill ', '') || e.tagName);
  for (const e of document.body.querySelectorAll('*')) {
    if (e.closest('.chrome') || e.closest('#curtain') || e.closest('.tpad')) continue;
    const cs = getComputedStyle(e); if (cs.position !== 'fixed') continue;
    if (e.tagName === 'CANVAS' && !e.classList.contains('mini')) continue;
    if (e.classList.contains('tag') || e.classList.contains('bubble') || e.classList.contains('joy') || e.classList.contains('tring')) continue;
    add(e, (e.className && typeof e.className === 'string' ? e.className : e.tagName).split(' ').slice(0, 2).join('.'));
  }
  for (const e of document.querySelectorAll('.tpad > *')) add(e, 't.' + e.className.split(' ').slice(-1)[0]);
  return { out, vw: innerWidth, vh: innerHeight };
});
if (want('C')) {
  R.section('C screen');
  const bad = [];
  for (const [w, h] of IPADS) {
    await view(w, h); await W(() => window.world.input.clear()); await everyPiece();
    const b = await boxes(), ins = INSETS(w, h);
    const ov = []; for (let i = 0; i < b.out.length; i++) for (let j = i + 1; j < b.out.length; j++) { const p = b.out[i], q = b.out[j]; if (p[1] < q[3] - 1 && p[3] > q[1] + 1 && p[2] < q[4] - 1 && p[4] > q[2] + 1) ov.push(`${p[0]} x ${q[0]}`); }
    const off = b.out.filter(p => p[1] < ins.left - 0.5 || p[2] < ins.top - 0.5 || p[3] > b.vw - ins.right + 0.5 || p[4] > b.vh - ins.bottom + 0.5).map(p => p[0]);
    R.expect(ov.length === 0 && off.length === 0, 'C1', `${w}x${h}: ${b.out.length} pieces, ${ov.length} overlaps, ${off.length} outside the safe area`, `${ov.join('; ')} | ${off.join(', ')}`);
    if (ov.length || off.length) bad.push(`${w}x${h}`);
    await page.screenshot({ path: `${out}/hud-${w}x${h}.png` });
  }
  // C2 text, C3 contrast, B7 targets: at the usual landscape size, every piece up
  await view(1180, 820); await everyPiece();
  const T = await page.evaluate(() => {
    const parse = c => { const m = c.match(/[\d.]+/g)?.map(Number); return m ? { r: m[0], g: m[1], b: m[2], a: m.length > 3 ? m[3] : 1 } : null; };
    const lum = ({ r, g, b }) => { const f = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
    const bgOf = e => { for (let n = e; n && n !== document.documentElement; n = n.parentElement) { const c = parse(getComputedStyle(n).backgroundColor); if (c && c.a > 0.9) return c; } return null; };
    const vis = e => { const cs = getComputedStyle(e); if (e.hidden || cs.display === 'none' || cs.visibility === 'hidden' || +cs.opacity < 0.05) return false; const r = e.getBoundingClientRect(); return r.width > 2 && r.height > 2; };
    const small = [], low = [], tiny = [], gaps = [], items = [];
    for (const e of document.body.querySelectorAll('*')) {
      if (!vis(e) || e.closest('canvas') || e.classList.contains('fps') || e.id === 'curtain' || e.closest('#curtain')) continue;
      const own = [...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim().length > 1);
      const cs = getComputedStyle(e);
      if (own) {
        const fs = parseFloat(cs.fontSize), isBtn = e.closest('button, .prompt');
        if (fs < (isBtn ? 14 : 12)) small.push(`${e.className || e.tagName} ${fs}px "${e.textContent.trim().slice(0, 16)}"`);
        const fg = parse(cs.color), bg = bgOf(e);
        if (fg && bg) { const L1 = lum(fg), L2 = lum(bg), cr = (Math.max(L1, L2) + 0.05) / (Math.min(L1, L2) + 0.05); if (cr < 4.5) low.push(`${e.className || e.tagName} ${cr.toFixed(1)}:1 "${e.textContent.trim().slice(0, 14)}"`); }
      }
      if (e.matches('button, a[href], input, select, [role=tab], canvas.mini') && !e.closest('[hidden]')) { const r = e.getBoundingClientRect(); items.push({ n: (e.className || e.tagName) + ' "' + e.textContent.trim().slice(0, 14) + '"', l: r.left, t: r.top, r: r.right, b: r.bottom }); if (r.width < 44 - 0.5 || r.height < 44 - 0.5) tiny.push(`${e.className || e.tagName} "${e.textContent.trim().slice(0, 14)}" ${r.width | 0}x${r.height | 0}`); }
    }
    for (let i = 0; i < items.length; i++) for (let j = i + 1; j < items.length; j++) { const p = items[i], q = items[j]; const gx = Math.max(q.l - p.r, p.l - q.r), gy = Math.max(q.t - p.b, p.t - q.b); const gap = Math.max(gx, gy); if (gap >= 0 && gap < 8 && Math.min(gx, gy) < 0) gaps.push(`${p.n} | ${q.n} ${gap | 0}px`); }
    return { small: [...new Set(small)], low: [...new Set(low)], tiny: [...new Set(tiny)], gaps: [...new Set(gaps)], n: items.length };
  });
  R.expect(T.small.length === 0, 'C2', `text at least 12 px (buttons 14): ${T.small.length} too small`, T.small.slice(0, 8).join('; '));
  R.expect(T.low.length === 0, 'C3', `text contrast at least 4.5:1 on its own background: ${T.low.length} below`, T.low.slice(0, 8).join('; '));
  R.expect(T.tiny.length === 0, 'B7', `${T.n} tap targets at least 44x44: ${T.tiny.length} smaller`, T.tiny.slice(0, 8).join('; '));
  R.expect(T.gaps.length === 0, 'B7', `at least 8 px between neighbouring tap targets: ${T.gaps.length} closer`, T.gaps.slice(0, 8).join('; '));

  // C4 menus
  const menus = [
    ['map', () => window.world.ui.map(true), () => window.world.ui.map(false), '.map'],
    ['shop', () => window.world.ui.shop({ name: 'Sharma Stores', who: 'Mr Sharma', kind: 'grocer', since: 1988, line: 'Fresh today.', speaker: 'Mr Sharma', items: Array.from({ length: 9 }, (_, i) => ({ label: 'item ' + (i + 1), price: '12 tha' })), purse: '150 tha', bag: 2 }), () => window.world.ui.shop(null), '.shop'],
    ['reading', () => window.world.ui.read({ note: 'a paper', lines: [['t', 'The paper'], ['l', 'A long line about the town and what it did this week, so that it wraps on a narrow screen.'], ['l', 'And another one.']] }), () => window.world.ui.read(null), '.read'],
    ['pause', () => window.world.ui.pause(true), () => window.world.ui.pause(false), '.pausec'],
    ['moves', () => { document.querySelector('.keysbtn').click(); }, () => { document.querySelector('.keysbtn').click(); }, '.keys'],
    ['settings', () => document.getElementById('setgear').click(), () => document.querySelector('#setpanel .x').click(), '#setpanel .sp'],
  ];
  for (const [w, h] of [[1180, 820], [768, 1024], [1366, 1024], [744, 1133]]) {
    await view(w, h); const ins = INSETS(w, h);
    for (const [name, open, close, sel] of menus) {
      await W(open); await sleep(150);
      const m = await page.evaluate(sel => {
        const e = document.querySelector(sel); if (!e) return null; const r = e.getBoundingClientRect(), cs = getComputedStyle(e);
        const x = [...e.querySelectorAll('.x, .done, [data-a=resume], button')].find(b => /close|done|resume|Tab|✕|\?/i.test(b.textContent + b.getAttribute('aria-label')) || b.classList.contains('x'));
        const xr = x?.getBoundingClientRect();
        return { l: r.left, t: r.top, r: r.right, b: r.bottom, vis: !e.hidden && r.width > 0, scroll: cs.overflowY, over: e.scrollHeight > e.clientHeight + 2, close: xr ? [xr.width, xr.height] : null, vw: innerWidth, vh: innerHeight };
      }, sel);
      const fits = m && m.vis && m.l >= ins.left - 0.5 && m.t >= ins.top - 0.5 && m.r <= m.vw - ins.right + 0.5 && m.b <= m.vh - ins.bottom + 0.5;
      const closeOk = name === 'moves' || (m?.close && m.close[0] >= 44 && m.close[1] >= 44);
      R.expect(!!(fits && closeOk), 'C4', `${name} at ${w}x${h}: fits the safe area${closeOk ? '' : ', but its close control is under 44 px'}`, JSON.stringify(m));
      if (w === 1180) await page.screenshot({ path: `${out}/menu-${name}.png` });
      await W(close); await sleep(60);
    }
  }

  // C6 orientation: a held stick is let go when the screen turns
  await view(1180, 820); await down(1, 200, 640); await moveTo(1, 200, 560);
  const held = await W(() => window.world.input.S.stick.id !== null);
  await view(820, 1180); await step(2);
  const after = await W(() => ({ id: window.world.input.S.stick.id, y: window.world.input.S.stick.y }));
  R.expect(held && after.id === null && after.y === 0, 'C6', 'turning the iPad lets go of the stick; the screen lays out again'); await upAll();
}

// ------------------------------------------------------------------ E2 E3 E7: verbs by touch, with feedback
if (want('E') || want('V')) {
  R.section('E2 E3 E7 verbs by touch');
  await view(1180, 820); await place();
  await W(() => { const w = window.world; w.__fb = { sfx: 0, toasts: 0 }; const f = w.audio.fx.bind(w.audio); w.audio.fx = (...a) => { w.__fb.sfx++; return f(...a); }; const t = w.ui.toast.bind(w.ui); w.ui.toast = (...a) => { w.__fb.toasts++; return t(...a); }; });
  const useBtn = async () => { const c = await W(() => { const r = document.querySelector('.tbtn.use').getBoundingClientRect(); return r.width ? [r.left + r.width / 2, r.top + r.height / 2] : null; }); if (!c) return false; await down(1, c[0], c[1]); await upAll(); return true; };
  // a door: stand outside the nearest open walk-in, tap the use button, he goes in (he moves, the prompt or toast changes)
  const door = await page.evaluate(() => {
    const w = window.world, list = w.walkins().filter(f => f.open).sort((a, b) => Math.hypot(a.x - w.H.pos.x, a.z - w.H.pos.z) - Math.hypot(b.x - w.H.pos.x, b.z - w.H.pos.z));
    const tried = [];
    for (const f of list.slice(0, 10)) {
      w.teleport(f.x, f.z); let S = null; for (let k = 0; k < 40 && !S; k++) { w.step(10, 1 / 30, false); S = w.sites().find(s => s.name === f.name && Math.hypot(s.x - f.x, s.z - f.z) < 1); }
      tried.push({ n: f.name, S: !!S, open: S?.open });
      if (!S || !S.open) continue;
      for (const [sg, m] of [[1, 0.9], [-1, 0.9], [1, 1.8], [-1, 1.8]]) {
        const x = S.door[0] + Math.sin(S.yaw) * sg * m, z = S.door[1] + Math.cos(S.yaw) * sg * m;
        w.teleport(x, z, S.yaw); w.H.yaw = S.yaw; w.cam.yaw = S.yaw + Math.PI; w.H.unstick = 0; w.step(20, 1 / 30, false); w.step(3, 1 / 30, true);
        tried.push({ sg, m, prompt: w.ui.hasPrompt(), at: [+w.H.pos.x.toFixed(1), +w.H.pos.z.toFixed(1)], door: S.door.map(v => +v.toFixed(1)) });
        if (w.ui.hasPrompt()) return { name: f.name, prompt: document.querySelector('.prompt').textContent, x: w.H.pos.x, z: w.H.pos.z };
      }
    }
    return { tried, n: w.walkins().length, open: list.length };
  });
  R.expect(!!door?.name, 'E2', `at an open door (${door?.name}) a prompt is up: "${door?.prompt}"`, JSON.stringify(door));
  if (door?.name) {
    await W(() => window.world.step(1, 1 / 30, true));
    const b = await W(() => ({ ...window.world.__fb, toast: document.querySelector('.toast').textContent })); const had = await useBtn(); await step(60);
    const after = await W(() => ({ ...window.world.__fb, toast: document.querySelector('.toast').textContent, x: window.world.H.pos.x, z: window.world.H.pos.z, inside: !!window.world.inside }));
    const changed = Math.hypot(after.x - door.x, after.z - door.z) > 0.8 || after.inside || after.toast !== b.toast;
    R.expect(had && changed, 'E2', 'a tap on the use button goes in (he moves or says why not)', JSON.stringify({ had, b, after }));
    R.expect(after.sfx > b.sfx || after.toasts > b.toasts, 'E3', `going in gave feedback (${after.sfx - b.sfx} sounds, ${after.toasts - b.toasts} toasts)`);
  }
  // a vehicle: ride, steer with the stick, brake with the button, get off with the use button; the camera stays above the road
  let ridden = null, r0 = null, r1 = null;
  for (const [dx, dz] of [[0, 0], [0, -30], [40, 0], [-40, 0], [0, 40]]) {          // a scooter facing a wall does not go: try open ground
    await place(dx, dz);
    ridden = await page.evaluate(() => { const w = window.world; w.rideHere('scooter'); w.step(30, 1 / 30, false); w.step(1, 1 / 30, true); return { ride: !!w.ride, prompt: w.ui.hasPrompt() }; });
    r0 = await state();
    await down(1, 200, 640); await moveTo(1, 200, 560); await step(90); await W(() => window.world.step(1, 1 / 30, true)); r1 = await state();
    if (dist(r0, r1) > 3) break;
    await upAll(); await W(() => window.world.unride());
  }
  R.expect(ridden.ride, 'E7', 'on a scooter');
  R.expect(dist(r0, r1) > 3, 'E7', `the stick throttles the scooter: ${dist(r0, r1).toFixed(1)} m in 3 s`);
  const camOk = await W(() => { const w = window.world, c = w.camera.position; return c.y > w.groundAt(c.x, c.z) + 0.25; });
  R.expect(camOk, 'E7', 'the camera is above the road while riding');
  await upAll();
  const bx = await W(() => { const r = document.querySelector('.tbtn.jump').getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2, document.querySelector('.tbtn.jump').dataset.t]; });
  await down(2, bx[0], bx[1]); await step(60); await W(() => window.world.step(1, 1 / 30, true)); const v1 = await W(() => Math.abs(window.world.ride?.v ?? 0)); await upAll();
  R.expect(bx[2] === 'brake' && v1 < 1, 'E7', `the jump button is the brake while riding and stops it (speed ${v1.toFixed(1)} m/s)`);
  await W(() => window.world.ui.prompt([['E', 'get off']])); await step(5);
  const off = await useBtn(); await step(60);
  R.expect(off && !(await W(() => !!window.world.ride)), 'E7', 'a tap on the use button gets him off');
  await W(() => window.world.ui.prompt([]));
}

// ------------------------------------------------------------------ K: keyboard and mouse in the browser (A1 A2 A3)
if (want('K')) {
  R.section('K keyboard and mouse');
  await view(1180, 820); await place();
  await W(() => window.world.ui.pause(false));
  // A1 in the browser: key down -> moving on the first step, up -> stopped soon
  await page.keyboard.down('KeyW'); await step(1, 1 / 60); const k1 = await state(); await step(5, 1 / 60); const k2 = await state();
  R.expect(k1.speed > 0 && dist(k1, k2) > 0, 'A1', `W held: speed ${k1.speed.toFixed(2)} m/s after one 1/60 s step, moving`);
  await page.keyboard.up('KeyW'); await step(12, 1 / 60); const k3 = await state(); await step(12, 1 / 60); const k4 = await state();
  R.expect(k3.speed < 0.4 && dist(k3, k4) < 0.05, 'A1', `W released: speed ${k3.speed.toFixed(2)} m/s after 0.2 s, standing after`);
  // A2 pointer lock: a click takes the pointer; mouse counts turn the camera; Esc (the browser frees the lock) pauses
  await page.mouse.click(590, 300); await sleep(300);
  const locked = await W(() => document.pointerLockElement === document.getElementById('c'));
  if (!locked) R.warn('A2', 'this Chrome gave no pointer lock to a script-less click (headless): the lock path is covered by the unit check and by hand');
  else {
    const y0 = (await state()).yaw;
    await W(() => document.getElementById('c').dispatchEvent(new PointerEvent('pointermove', { pointerType: 'mouse', movementX: 50, movementY: 0, bubbles: true }))); await step(1, 1 / 60);
    const y1 = (await state()).yaw; R.expect(Math.abs((y1 - y0) + 50 * 0.0035) < 0.01, 'A2', `50 mouse counts turned the camera ${(y1 - y0).toFixed(3)} rad (expect -0.175), in the very next frame`);
    await W(() => document.exitPointerLock()); await sleep(300);
    R.expect(await W(() => window.world.paused), 'A2', 'the browser giving the pointer back opens the pause card');
    await W(() => window.world.ui.pause(false));
  }
  // C5 prompts follow the input in hand: key caps, pad glyphs, and back
  const cap = async last => W(l => { const w = window.world; w.input.S.last = l; w.ui.prompt([['E', 'test']]); return document.querySelector('.prompt kbd, .prompt button')?.textContent; }, last);
  R.expect((await cap('keys')) === 'E', 'C5', 'keyboard in hand: prompt shows the key cap E');
  R.expect((await cap('pad')) === 'X', 'C5', 'pad in hand: prompt shows the pad glyph X');
  R.expect((await cap('keys')) === 'E', 'C5', 'back to the keyboard: key cap E again at once');
  R.expect((await cap('touch')) === 'test', 'C5', 'a finger again: the prompt is a button');
  // A3 look speed setting
  await W(async () => { (await import('/src/settings.js')).settings.set('controls.look', 2); });
  const yy0 = (await state()).yaw;
  await W(() => { const I = window.world.input; I.S.lockFresh = false; I.look('lock', 50, 0); }); await step(1, 1 / 60);
  const yy1 = (await state()).yaw; R.expect(Math.abs((yy1 - yy0) + 50 * 0.0035 * 2) < 0.01, 'A3', `look speed 2 doubles it: ${(yy1 - yy0).toFixed(3)} rad (expect -0.350)`);
  R.expect(await W(() => JSON.parse(localStorage.getItem('n1m21n.settings')).controls.look === 2), 'A3', 'the setting is saved');
  await W(async () => { (await import('/src/settings.js')).settings.set('controls.look', 1); });
}

// ------------------------------------------------------------------ A7 / D5 / E
if (want('E')) {
  R.section('A7 D5 E');
  await view(1180, 820); await place();
  // A7: hidden page, blur
  await W(() => { const I = window.world.input; I.S.keys.add('KeyW'); I.S.stick.x = 1; });
  await W(() => dispatchEvent(new Event('blur')));
  R.expect(await W(() => { const I = window.world.input; return I.S.keys.size === 0 && I.S.stick.x === 0; }), 'A7', 'blur lets go of every key and the stick');
  await W(() => { const I = window.world.input; I.S.keys.add('KeyD'); Object.defineProperty(document, 'hidden', { configurable: true, get: () => true }); document.dispatchEvent(new Event('visibilitychange')); Object.defineProperty(document, 'hidden', { configurable: true, get: () => false }); });
  R.expect(await W(() => window.world.input.S.keys.size === 0), 'A7', 'a hidden page lets go of every key');

  // E6 recovery from bad spots: in a wall, in the sea, then rescue
  const bad = await page.evaluate(({ sx, sz }) => {
    const w = window.world, res = [], S3 = w.solids3d, spots = [];
    for (let r = 4; r < 120 && spots.length < 30; r += 1.3) for (let a = 0; a < 6.28 && spots.length < 30; a += 0.37) {
      const x = sx + Math.cos(a) * r * 3, z = sz + Math.sin(a) * r * 3, y = w.groundAt(x, z);
      if (!w.bodyFreeAt(x, z, y)) spots.push({ x, z, y, kind: 'solid' });
    }
    for (const s of spots) {
      w.teleport(s.x, s.z); w.H.pos.set(s.x, s.y, s.z); w.H.unstick = 0;
      const d = w.rescue(), p = w.H.pos;
      res.push({ kind: s.kind, d, free: w.bodyFreeAt(p.x, p.z, w.groundAt(p.x, p.z)) });
    }
    return res;
  }, { sx: SPAWN[0], sz: SPAWN[1] });
  R.expect(bad.length >= 10, 'E6', `${bad.length} bad spots found inside solids to test`);
  R.expect(bad.every(b => b.d >= 0 && b.d <= 15 && b.free), 'E6', `rescue from ${bad.length} spots inside solids: all on free ground within 15 m`, JSON.stringify(bad.filter(b => !(b.d >= 0 && b.d <= 15 && b.free)).slice(0, 4)));
  const sea = await page.evaluate(() => { const w = window.world; w.teleport(26, -924); const sz = 2600; for (let z = -924; z < 6000; z += 40) if (w.groundAt(26, z) < -0.5) { w.H.pos.set(26, w.groundAt(26, z), z); const d = w.rescue(); return { d, y: w.groundAt(w.H.pos.x, w.H.pos.z) }; } return null; });
  if (sea) R.expect(sea.d >= 0 && sea.d <= 150 && sea.y > -0.5, 'E6', `rescue from the sea: dry ground ${sea.d.toFixed(0)} m away`); else R.warn('E6', 'no sea found along the probe line');

  // E5 wall run: from many starts, run, jump and crawl into things for 20 s of game time
  await place();
  const wr = await page.evaluate(async ({ sx, sz, sc }) => {
    const w = window.world, I = w.input, bad = [], n = Math.max(6, Math.round(40 * sc)); let runs = 0;
    let seed = 12345; const rnd = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
    for (let k = 0; k < n; k++) {
      const a = rnd() * 6.283, r = 30 + rnd() * 400, x = sx + Math.cos(a) * r, z = sz + Math.sin(a) * r;
      w.teleport(x, z); for (let i = 0; i < 6; i++) w.step(10, 1 / 30, false); w.step(1, 1 / 30, true);       // one drawn frame: uploads and frees what the new chunks built
      w.cam.yaw = rnd() * 6.283; I.S.keys.clear(); I.S.keys.add('KeyW'); if (k % 2) I.S.keys.add('ShiftLeft');
      for (let f = 0; f < 600; f++) {
        if (f % 45 === 0) w.cam.yaw += (rnd() - 0.5) * 1.5;
        if (f % 90 === 40) { I.S.keys.add('Space'); }
        if (f % 90 === 44) I.S.keys.delete('Space');
        if (k % 7 === 3 && f === 100) w.step(1, 1 / 30, false);
        w.step(1, 1 / 30, false);
        const p = w.H.pos, gy = w.groundAt(p.x, p.z);
        if (!w.bodyFreeAt(p.x, p.z, Math.max(p.y, gy)) && !w.H.sit && !w.ride) { bad.push({ k, f, why: 'inside a solid', x: p.x | 0, z: p.z | 0 }); break; }
        if (p.y < gy - 0.5 && gy > -0.4) { bad.push({ k, f, why: 'below ground', y: p.y }); break; }
        if (!Number.isFinite(p.x + p.y + p.z) || Math.abs(p.x) > 1e5 || Math.abs(p.z) > 1e5) { bad.push({ k, f, why: 'off the world' }); break; }
      }
      I.S.keys.clear(); runs++;
    }
    return { bad, runs };
  }, { sx: SPAWN[0], sz: SPAWN[1], sc: SCALE });
  R.expect(wr.bad.length === 0, 'E5', `${wr.runs} wall runs of 20 s: ${wr.bad.length} ended inside a solid, under the ground or off the world`, JSON.stringify(wr.bad.slice(0, 4)));

  // A8 / A9 camera over the same runs: never under the floor, never inside a box, no jumps
  const cm = await page.evaluate(async ({ sx, sz, sc }) => {
    const w = window.world, I = w.input, cam = w.camera, S3 = w.solids3d, push = { x: 0, y: 0, z: 0 }, under = [], jumps = [];
    let seed = 777; const rnd = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
    let last = null, lastDir = null, him = w.H.pos.clone(), frames = 0, turn = 0;
    for (let k = 0; k < Math.max(4, Math.round(12 * sc)); k++) {
      const a = rnd() * 6.283, r = 20 + rnd() * 300; w.teleport(sx + Math.cos(a) * r, sz + Math.sin(a) * r); w.step(60, 1 / 30, false); last = null;
      I.S.keys.clear(); I.S.keys.add('KeyW'); if (k % 2) I.S.keys.add('ShiftLeft');
      for (let f = 0; f < 450; f++) {
        if (f % 60 === 0) turn = (rnd() - 0.5) * 2; if (f % 60 < 12) w.cam.yaw += turn / 12;     // a turn of the camera over 12 frames, as a hand does it
        w.step(1, 1 / 30, false); frames++;
        const c = cam.position, gy = w.groundAt(c.x, c.z), inSolid = S3.push(c, 0.02, push) && Math.hypot(push.x, push.y, push.z) > 0.35;
        if (c.y < gy + 0.25 && !w.inside) under.push({ k, f, y: +(c.y - gy).toFixed(2) });
        if (inSolid) under.push({ k, f, why: 'in a box' });
        const d = cam.getWorldDirection(new w.THREE.Vector3());
        if (last && !(w.cam.hold === Infinity) && f > 5) { const dp = c.distanceTo(last), da = Math.acos(Math.min(1, Math.max(-1, d.dot(lastDir)))) * 57.3; if (dp > 1 || da > 20) jumps.push({ k, f, why: w.cam.why, dp: +dp.toFixed(2), da: +da.toFixed(0), him: +w.H.pos.distanceTo(him).toFixed(2), dy: +(w.H.pos.y - him.y).toFixed(2), gap: +c.distanceTo(w.H.pos).toFixed(2), in: !!w.inside, ride: !!w.ride, v: +w.H.speed.toFixed(1) }); }
        last = c.clone(); lastDir = d; him = w.H.pos.clone();
      }
      I.S.keys.clear();
    }
    return { under, jumps, frames };
  }, { sx: SPAWN[0], sz: SPAWN[1], sc: SCALE });
  R.expect(cm.under.length === 0, 'A9', `camera over ${cm.frames} frames of walking and running: ${cm.under.length} under the floor or inside a box`, JSON.stringify(cm.under.slice(0, 5)));
  R.expect(cm.jumps.length === 0, 'A8', `camera follow is continuous over ${cm.frames} frames: ${cm.jumps.length} jumps over 1 m or 20 degrees`, JSON.stringify(cm.jumps.slice(0, 5)));

  // E4 softlock fuzz: random keys, menus and pauses; then every menu closed and he can still move
  const sl = await page.evaluate(async ({ sx, sz, sc }) => {
    const w = window.world, I = w.input, ui = w.ui, res = []; let seed = 99; const rnd = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
    const codes = ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ShiftLeft', 'Space', 'KeyE', 'KeyQ', 'KeyC', 'KeyH', 'KeyG', 'Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit6', 'Tab', 'Escape', 'KeyM', 'Pause'];
    const press = c => { dispatchEvent(new KeyboardEvent('keydown', { code: c, bubbles: true })); if (!['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ShiftLeft'].includes(c) || rnd() < 0.5) dispatchEvent(new KeyboardEvent('keyup', { code: c, bubbles: true })); };
    for (const [dx, dz] of [[0, 0], [300, 200], [-400, 100]]) {
      w.teleport(sx + dx, sz + dz); w.step(60, 1 / 30, false);
      for (let t = 0; t < Math.round(9000 * sc); t++) { if (rnd() < 0.05) press(codes[(rnd() * codes.length) | 0]); if (rnd() < 0.002) { ui.map(rnd() < 0.5); } w.step(1, 1 / 30, false); }
      // every way out
      for (const k of ['Escape', 'Escape', 'Escape']) { dispatchEvent(new KeyboardEvent('keydown', { code: k, bubbles: true })); dispatchEvent(new KeyboardEvent('keyup', { code: k, bubbles: true })); }
      ui.map(false); ui.pause(false); ui.shop(null); ui.read(null); I.clear();
      if (w.ride) w.unride(); if (w.H.sit) w.standUp?.();
      for (let i = 0; i < 90; i++) w.step(1, 1 / 30, false);
      let moved = 0;
      for (let q = 0; q < 4 && moved < 3; q++) { w.cam.yaw += 1.57; const p0 = { x: w.H.pos.x, z: w.H.pos.z }; I.S.keys.add('KeyW'); for (let i = 0; i < 150; i++) w.step(1, 1 / 30, false); I.S.keys.clear(); moved = Math.max(moved, Math.hypot(w.H.pos.x - p0.x, w.H.pos.z - p0.z)); }
      res.push({ at: [dx, dz], moved, paused: w.paused, inside: !!w.inside, sit: !!w.H.sit });
    }
    return res;
  }, { sx: SPAWN[0], sz: SPAWN[1], sc: SCALE });
  R.expect(sl.every(r => r.moved >= 3 || r.inside), 'E4', `after random input in 3 places (about 5 min of game time each at full size) he can still move 3 m in 5 s`, JSON.stringify(sl));

}


if (want('D')) {
  R.section('D5 context loss');
  await view(1180, 820); await place();
  // D5 context loss
  const cl = await page.evaluate(async () => {
    const w = window.world, gl = w.renderer.getContext(), ext = gl.getExtension('WEBGL_lose_context'); if (!ext) return { skip: true };
    ext.loseContext(); await new Promise(r => setTimeout(r, 300)); const lost = gl.isContextLost();
    ext.restoreContext(); await new Promise(r => setTimeout(r, 1500));
    let err = null; try { w.step(3, 1 / 30, true); } catch (e) { err = String(e).slice(0, 100); }
    return { lost, back: !gl.isContextLost(), err };
  });
  if (cl.skip) R.warn('D5', 'no WEBGL_lose_context extension'); else R.expect(cl.lost && cl.back && !cl.err, 'D5', 'a lost WebGL context comes back and the game draws again', JSON.stringify(cl));
  await page.screenshot({ path: `${out}/after-context-loss.png` });
}

const n = await g.done();
process.exit(n ? 1 : 0);
