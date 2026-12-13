// Plan 22 R4 gate (played): the screen and the way. Two boots: desktop at 11:00 and touch at 21:00 (many places shut).
//  1. HUD: at 1440x900 and 1280x720 (desktop), 1024x768 and 1366x1024 (touch), with every piece up at once (place, clock,
//     wallet, errand, needs, the satchel and music row, the minimap, the guide, a person card, a prompt, a toast), the
//     on-screen box of every fixed piece: none may overlap another, all inside the screen. Bar: 0 overlaps.
//  2. The way: a pin on a walk-in place 150-500 m off; the route runs on road centre lines, the metres count down as he
//     goes along it, the arrow points down the road when the camera looks down it, and he is told when he is there.
//  3. Doors: walk-in places are marked open / shut; at a shut one's door E says when it opens; at a home E says so.
// Stills: hud-<size>.png, map-route.png, guide-*.png, door-shut.png to build-cache/review/play/hud/.
//   node tests/play/hud.mjs
import { boot, settle, SPAWN } from './lib.mjs';
import { run } from '../lib/harness.mjs';

const SIZES = { desk: [[1440, 900], [1280, 720]], touch: [[1024, 768], [1366, 1024]] };

// every visible fixed piece: [name, x0, y0, x1, y1]; the chrome row counts by its pills
const boxes = page => page.evaluate(() => {
  const out = [], seen = new Set();
  const vis = e => { const cs = getComputedStyle(e); if (e.hidden || cs.display === 'none' || cs.visibility === 'hidden' || +cs.opacity < 0.05) return false; const r = e.getBoundingClientRect(); return r.width > 2 && r.height > 2; };
  const add = (e, name) => { if (seen.has(e) || !vis(e)) return; seen.add(e); const r = e.getBoundingClientRect(); out.push([name, r.left, r.top, r.right, r.bottom]); };
  for (const e of document.querySelectorAll('.chrome .lt > *, .chrome .rt > *')) add(e, e.className.replace('pill ', '') || e.tagName);
  for (const e of document.body.querySelectorAll('*')) {
    if (e.closest('.chrome') || e.closest('#curtain')) continue;
    const cs = getComputedStyle(e); if (cs.position !== 'fixed') continue;
    if (e.tagName === 'CANVAS' && !e.classList.contains('mini')) continue;           // the game itself
    if (e.classList.contains('tag') || e.classList.contains('bubble')) continue;     // name tags float over people
    add(e, (e.className && typeof e.className === 'string' ? e.className : e.tagName).split(' ').slice(0, 2).join('.'));
  }
  return { out, vw: innerWidth, vh: innerHeight };
});
const overlaps = ({ out }) => { const bad = []; for (let i = 0; i < out.length; i++) for (let j = i + 1; j < out.length; j++) { const a = out[i], b = out[j];
  if (a[1] < b[3] - 1 && a[3] > b[1] + 1 && a[2] < b[4] - 1 && a[4] > b[2] + 1) bad.push(`${a[0]} x ${b[0]}`); } return bad; };
// touch: every visible thing a finger presses is at least 44 CSS px each way (17-quality-pillars.md, UI/UX: 44 pt)
const TAP = 44;
const taps = page => page.evaluate(TAP => {
  const out = [];
  for (const e of document.querySelectorAll('button, a[href], [role=button], .pill, .tbtn, .joy, input, select')) {
    const cs = getComputedStyle(e); if (e.hidden || e.closest('[hidden]') || cs.display === 'none' || cs.visibility === 'hidden' || +cs.opacity < 0.05) continue;
    const r = e.getBoundingClientRect(); if (r.width < 2 || r.height < 2 || r.right < 0 || r.bottom < 0 || r.left > innerWidth || r.top > innerHeight) continue;
    if (cs.pointerEvents === 'none') continue;
    out.push([(typeof e.className === 'string' && e.className ? e.className.split(' ').slice(0, 2).join('.') : e.tagName) + ':' + (e.textContent || '').trim().slice(0, 14), Math.round(r.width), Math.round(r.height)]);
  }
  return { all: out.length, small: out.filter(q => q[1] < TAP || q[2] < TAP) };
}, TAP);
const outside = ({ out, vw, vh }) => out.filter(b => b[1] < -0.5 || b[2] < -0.5 || b[3] > vw + 0.5 || b[4] > vh + 0.5).map(b => b[0]);

// everything up at once
const fill = page => page.evaluate(() => {
  const W = window.world, u = W.ui;
  if (!W.way.to) { const f = W.walkins().sort((a, b) => Math.hypot(a.x - W.H.pos.x, a.z - W.H.pos.z) - Math.hypot(b.x - W.H.pos.x, b.z - W.H.pos.z))[3]; W.setPin({ x: f.x, z: f.z, name: f.name, mine: true }); }
  u.errand('errand 1/2: a stamp at the post office: 240 m NE');
  u.person({ id: 'gate', name: 'Asha Kulkarni', age: 34, job: 'postal clerk', col: '#C98B5E', home: 'Tilak Path', work: 'the post office', family: 'married, 2 children' }, null);
  u.prompt([['E', 'ride the scooter']]);
  u.toast("You're there: the post office.");
  W.step(8, 1 / 30, true);
  u.prompt([['E', 'ride the scooter']]); u.toast("You're there: the post office.");
  u.person({ id: 'gate', name: 'Asha Kulkarni', age: 34, job: 'postal clerk', col: '#C98B5E', home: 'Tilak Path', work: 'the post office', family: 'married, 2 children' }, null);
}).then(() => new Promise(r => setTimeout(r, 450)));

async function hudPass(page, R, out, sizes, mode) {
  for (const [w, h] of sizes) {
    await page.setViewport({ width: w, height: h, deviceScaleFactor: 1 });
    await page.evaluate(() => window.dispatchEvent(new Event('resize')));
    await fill(page);
    const b = await boxes(page), ov = overlaps(b), off = outside(b);
    console.log(`${mode} ${w}x${h}: ${b.out.length} pieces (${b.out.map(q => q[0]).join(', ')}); overlaps: ${ov.join('; ') || 'none'}; off screen: ${off.join(', ') || 'none'}`);
    R.expect(ov.length === 0, `hud-${w}x${h}`, `${b.out.length} HUD pieces, ${ov.length} overlaps`, ov.slice(0, 4).join('; '));
    R.expect(off.length === 0, `inside-${w}x${h}`, `${off.length} pieces past the screen edge`, off.join(', '));
    R.expect(['mini', 'guide', 'person', 'prompt'].every(k => b.out.some(q => q[0].includes(k))), `pieces-${w}x${h}`, 'minimap, guide, person card and prompt all on screen');
    if (mode === 'touch') { const t = await taps(page); console.log(`  tap targets ${t.all}, under ${TAP} px: ${t.small.map(q => `${q[0]} ${q[1]}x${q[2]}`).join('; ') || 'none'}`);
      R.expect(t.small.length === 0, `taps-${w}x${h}`, `${t.small.length} of ${t.all} tap targets under ${TAP} px`, t.small.slice(0, 6).map(q => `${q[0]} ${q[1]}x${q[2]}`).join('; ')); }
    await page.screenshot({ path: `${out}/hud-${mode}-${w}x${h}.png` });
  }
}

run(async () => {
  // ---------------------------------------------------------------- desktop, 11:00
  let { page, out, R, done, ctx } = await boot('hud', { w: 1440, h: 900, hour: 11, keepCards: true });
  await page.evaluate(([x, z]) => window.world.teleport(x, z + window.world.town.dz), SPAWN);
  await settle(page);
  const marks = await page.evaluate(() => { const w = window.world.walkins(); return { n: w.length, open: w.filter(q => q.open).length }; });
  R.expect(marks.n >= 10, 'walkins', `${marks.n} walk-in places marked, ${marks.open} open at 11:00`);
  await hudPass(page, R, out, SIZES.desk, 'desk');

  // the way: a pin on a walk-in place 150-500 m off
  const way = await page.evaluate(() => {
    const W = window.world, h = W.H.pos, c = W.walkins().map(f => ({ ...f, d: Math.hypot(f.x - h.x, f.z - h.z) })).filter(f => f.d > 150 && f.d < 500).sort((a, b) => a.d - b.d)[0];
    if (!c) return null;
    W.setPin({ x: c.x, z: c.z, name: c.name, mine: true });
    let t = performance.now(); const r0 = W.router.route(h.x, h.z, c.x, c.z), first = performance.now() - t;
    t = performance.now(); for (let k = 0; k < 5; k++) W.router.route(h.x, h.z, c.x, c.z); const again = (performance.now() - t) / 5;
    if (!r0) return { c, none: true, first };
    let offRoad = 0; for (const [x, z] of r0.pts.slice(1, -1)) if (W.router.nearest(x, z).d > 1.5) offRoad++;
    return { c, pts: r0.pts, len: r0.len, offRoad, first, again };
  });
  R.expect(way && !way.none, 'route', way ? (way.none ? `no route to ${way.c.name}` : `${way.c.name} ${way.c.d.toFixed(0)} m off by air: a ${way.len.toFixed(0)} m way, ${way.pts.length} points`) : 'no walk-in place 150-500 m off');
  if (way && !way.none) {
    R.expect(way.offRoad === 0, 'on-roads', `${way.offRoad} of ${way.pts.length - 2} route points off a road centre line`);
    R.expect(way.len < way.c.d * 3, 'sane-length', `way ${way.len.toFixed(0)} m against ${way.c.d.toFixed(0)} m by air`);
    R.expect(way.first < 2500 && way.again < 60, 'route-time', `first route ${way.first.toFixed(0)} ms (the network's links), then ${way.again.toFixed(1)} ms`);
    // walk it: at 10, 35, 60, 85 % of the way, facing down the road; the metres left and the arrow
    const legs = [];
    for (const f of [0.1, 0.35, 0.6, 0.85]) {
      const r = await page.evaluate((f, P) => {
        const W = window.world, cum = [0]; for (let i = 1; i < P.length; i++) cum.push(cum[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]));
        const s = cum.at(-1) * f; let i = cum.findIndex(c => c >= s); i = Math.max(1, i);
        const [ax, az] = P[i - 1], [bx, bz] = P[i], t = (s - cum[i - 1]) / ((cum[i] - cum[i - 1]) || 1), x = ax + (bx - ax) * t, z = az + (bz - az) * t;
        const j = Math.min(P.length - 1, i + 3), yaw = Math.atan2(-(P[j][0] - x), -(P[j][1] - z));
        W.teleport(x, z, yaw); W.cam.yaw = yaw; W.cam.pitch = 0.25;
        for (let k = 0; k < 300 && [...W.chunks.values()].some(c => c.building); k += 10) W.step(10, 1 / 30, false);
        W.cam.yaw = yaw; W.step(12, 1 / 30, true); W.cam.yaw = yaw; W.step(1, 1 / 30, true);
        const g = document.querySelector('.guide'), txt = g.hidden ? '' : g.textContent, m = txt.match(/([\d.]+) (k?m)\s*$/), tr = g.firstChild.style.transform.match(/-?[\d.]+/);
        return { f, txt, metres: m ? +m[1] * (m[2] === 'km' ? 1000 : 1) : null, turn: tr ? +tr[0] : null };
      }, f, way.pts);
      legs.push(r); console.log(`  at ${(f * 100) | 0}%: "${r.txt}" arrow ${r.turn}°`);
      await page.screenshot({ path: `${out}/guide-${(f * 100) | 0}.png` });
    }
    const down = legs.every((q, i) => q.metres != null && (!i || q.metres < legs[i - 1].metres));
    R.expect(down, 'counts-down', legs.map(q => q.metres).join(' > ') + ' m left');
    R.expect(legs.every(q => q.turn != null && Math.abs(q.turn) <= 50), 'arrow', `arrow off straight ahead: ${legs.map(q => q.turn + '°').join(', ')} (camera looking down the way)`);
    // the big map with the way on it
    await page.evaluate(() => { const W = window.world; W.mapZoom(-1); W.ui.map(true); });
    await page.screenshot({ path: `${out}/map-route.png` });
    // a click on the map: drops a pin there (the map's own transform), a click on it takes it away
    const click = await page.evaluate(() => {
      const W = window.world, v = W.mapView; W.mapClick(v.W / 2 + 120, v.H / 2 - 80); const p = W.way.to && { ...W.way.to };
      const X = v.W / 2 + (p.x - v.cx) * v.s, Y = v.H / 2 + (p.z - v.cz) * v.s; W.mapClick(X, Y); const gone = !W.way.to;
      W.setPin(p); return { p, gone };
    });
    R.expect(click.p && click.gone, 'pin-click', `a click put a pin at ${click.p?.x.toFixed(0)},${click.p?.z.toFixed(0)} (${click.p?.name}); a click on it took it away: ${click.gone}`);
    await page.evaluate(c => { const W = window.world; W.ui.map(false); W.mapZoom(1); W.setPin({ x: c.x, z: c.z, name: c.name, mine: true }); }, way.c);
    // there: within 10 m he is told, and the pin goes
    const there = await page.evaluate(c => { const W = window.world; W.teleport(c.x + 4, c.z + 4); W.step(12, 1 / 30, true); return { toast: document.querySelector('.toast').textContent, pin: !!W.way.to }; }, way.c);
    R.expect(/there/.test(there.toast) && !there.pin, 'arrival', `"${there.toast}", pin ${there.pin ? 'still up' : 'cleared'}`);
  }
  // a home: E there says it is a home and where to look
  const home = await page.evaluate(([x, z]) => {
    const W = window.world; W.teleport(x, z + W.town.dz); W.step(10, 1 / 30, false);
    let L = null; for (let r = 0; r <= 3 && !L; r++) for (let i = -r; i <= r && !L; i++) for (let j = -r; j <= r && !L; j++) L = W.town.index.get((W.town.ci(W.H.pos.x) + i) + ',' + (W.town.cj(W.H.pos.z) + j))?.lots[0] || null;
    if (!L) return null;
    const a = L.a || 0, u = 0, v = L.d / 2 + 0.8, x2 = L.x + u * Math.cos(a) - v * Math.sin(a), z2 = L.z + u * Math.sin(a) + v * Math.cos(a);
    W.teleport(x2, z2); W.step(6, 1 / 30, false); if (W.walkinNear()) return { skip: true };
    W.use(); return { toast: document.querySelector('.toast').textContent };
  }, SPAWN);
  R.expect(home && (home.skip || /private home/.test(home.toast)), 'home', home ? home.skip ? 'next to a walk-in place, skipped' : `E at a home: "${home.toast}"` : 'no lot near the spawn');
  const day = await done();   // this half's fails count too

  // ---------------------------------------------------------------- touch, 21:00
  ({ page, out, R, done, ctx } = await boot('hud-touch', { w: 1024, h: 768, hour: 21, keepCards: true, query: '&touch=1' }));
  await page.evaluate(([x, z]) => window.world.teleport(x, z + window.world.town.dz), SPAWN);
  await settle(page);
  await hudPass(page, R, out, SIZES.touch, 'touch');
  const shut = await page.evaluate(() => { const w = window.world.walkins(); return { n: w.length, shut: w.filter(q => !q.open).length, timed: w.filter(q => !q.open && q.opens).length, ex: [...w.filter(q => !q.open && !q.opens), ...w.filter(q => !q.open && q.opens)].slice(0, 3).map(q => `${q.name} ${q.opens}`) }; });
  R.expect(shut.shut > 0 && shut.timed === shut.shut, 'shut-marks', `${shut.shut} of ${shut.n} shut at 21:00, ${shut.timed} with the time they open (${shut.ex.join(', ')})`);
  // at a shut one's door: walk to the nearest built one and press E
  const door = await page.evaluate(async () => {
    // the nearest shut one with a walk-in door (a stadium or a ground has no door site): up to four tried
    const W = window.world, h = W.H.pos, cs = W.walkins().filter(q => !q.open).sort((a, b) => Math.hypot(a.x - h.x, a.z - h.z) - Math.hypot(b.x - h.x, b.z - h.z)).slice(0, 4);
    if (!cs.length) return null;
    let S = null, c = null; const tried = [];
    for (const q of cs) { c = q; tried.push(q.name);
      W.teleport(c.x, c.z + 30); for (let k = 0; k < 600 && [...W.chunks.values()].some(q => q.building); k += 10) W.step(10, 1 / 30, false);
      for (let k = 0; k < 40 && !S; k++) { W.step(10, 1 / 30, false); S = W.sites().find(s => s.name === c.name && Math.hypot(s.x - c.x, s.z - c.z) < 1); }
      if (S) break; }
    if (!S) return { name: tried.join(', '), nosite: true };
    W.teleport(S.door[0], S.door[1], S.yaw); W.cam.yaw = S.yaw; W.step(12, 1 / 30, true);
    const prompt = document.querySelector('.prompt').textContent; W.use(); W.step(2, 1 / 30, true);
    return { name: c.name, prompt, toast: document.querySelector('.toast').textContent };
  });
  R.expect(door && !door.nosite && /shut/.test(door.toast) && /opens (tomorrow )?\d\d:\d\d|opens in \d+ (days|weeks)/.test(door.toast), 'shut-door', door ? door.nosite ? `${door.name}: not built near` : `E at the ${door.name}: "${door.toast}" (prompt "${door.prompt}")` : 'nothing shut');
  await page.screenshot({ path: `${out}/door-shut.png` });
  await page.evaluate(() => { const W = window.world; W.mapZoom(-1); W.ui.map(true); });
  await page.screenshot({ path: `${out}/map-night.png` });
  return (await done()) + day;
});
