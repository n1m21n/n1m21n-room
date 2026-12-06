// Plan 12 step 3 (owner pick 2026-12-06): which lots open. For every full city street around the start:
//   homes    exactly 1 home building opens (seeded, like a friend's place)
//   shops    open shops = shops whose business is running (TOWN.biz[..].open, read here from the shop's site)
//   shutter  every shut shop has its shutter fully down: a 12 x 8 grid of rays from the pavement into the front, over the
//            whole inner width (window and door) from 0.1 to 2.2 m, each stops on the shutter (no ray reaches the glass)
//   doors    E at a shut door says so and does not enter; E at an open one enters
//   node tests/parity/opens.mjs
import { start } from '../lib/harness.mjs';
const ctx = await start(); const page = await ctx.browser.newPage(), errors = [];
page.on('pageerror', e => errors.push(String(e.message || e).slice(0, 200)));
await page.setViewport({ width: 640, height: 360, deviceScaleFactor: 1 });
await page.goto(ctx.url + '/world.html?test=1&manual=1&hour=11&dpr=1&x=0&z=4.2', { waitUntil: 'domcontentloaded' });
await page.waitForFunction(() => window.world?.ready, { timeout: 180000 });
const res = await page.evaluate(() => {
  const W = world, T = W.THREE, rc = new T.Raycaster(), streets = [];
  const settle = () => { for (let i = 0; i < 900; i++) { W.step(1, 1 / 30, false); let n = 0; for (const c of W.chunks.values()) if (c.lod === 'full' && c.g) n++; if (n >= 9 && !W.pending?.()) break; } };
  const seen = new Set();
  const scan = () => { for (const c of W.chunks.values()) {
    if (c.lod !== 'full' || c.p.zone !== 'city' || !c.g || !c.p.st.lots.length || seen.has(c.p.key)) continue; seen.add(c.p.key);
    const lots = c.p.st.lots, s = { key: c.p.key, lots: lots.length, homes: 0, shops: 0, bizOpen: 0, open: 0, shut: 0, shutDown: 0, seeIn: 0, bad: [] };
    c.g.updateWorldMatrix(true, true);
    for (const lot of lots) {
      if (W.opens(lot)) s.homes++;
      for (const sh of lot.shops) {
        s.shops++; if (sh.open) s.bizOpen++;
        if (!sh.front) { s.bad.push('no front built: ' + sh.plan.name); continue; }
        // the front's frame: street frame (sh.front) in the chunk group; a 12 x 8 grid of rays in from the pavement
        const F = sh.front, M = new T.Matrix4().compose(new T.Vector3(F.x, F.y, F.z), new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), F.ry), new T.Vector3(1, 1, 1));
        const Mw = c.g.matrixWorld.clone().multiply(M), inv = Mw.clone().invert(), inner = sh.x1 - sh.x0 + 0.1 - 0.36; let through = 0, worst = 1;
        for (let a = 0; a < 12; a++) for (let b = 0; b < 8; b++) {
          const lx = -inner / 2 + 0.06 + (inner - 0.12) * a / 11, ly = 0.1 + 2.1 * b / 7;
          const o = new T.Vector3(lx, ly, 1.2).applyMatrix4(Mw), d = new T.Vector3(lx, ly, -2).applyMatrix4(Mw).sub(o).normalize();
          rc.set(o, d); rc.far = 3; const hit = rc.intersectObject(c.g, true).find(h => h.object.visible);
          const z = hit ? hit.point.clone().applyMatrix4(inv).z : -9; worst = Math.min(worst, z); if (z < 0.12) through++;
        }
        if (W.opens(lot, sh)) {                                         // open: the business runs, and the probe sees in (glass, door): the control
          s.open++; if (!sh.open) s.bad.push('open without a business: ' + sh.plan.name);
          if (through) s.seeIn++; else s.bad.push('open but nothing seen through: ' + sh.plan.name);
          continue;
        }
        s.shut++;
        if (through) s.bad.push(`shutter not down: ${sh.plan.name} (${through}/96 rays reach z ${worst.toFixed(2)})`); else s.shutDown++;
        if (!sh.plan.shut) s.bad.push('shut but not marked: ' + sh.plan.name);
      }
    }
    streets.push(s);
  } };
  settle(); scan();
  // more streets: a few city chunks further out (their lots' doors), each built and scanned the same way
  const far = []; for (let i = -6; i <= 6; i++) for (let j = -6; j <= 6; j++) { const p = W.plan(i, j); if (p.zone === 'city' && p.st?.lots?.length && !seen.has(p.key)) far.push(p); }
  far.sort((a, b) => Math.hypot(a.x, a.z) - Math.hypot(b.x, b.z));
  for (const p of far.slice(0, 4)) { if (seen.has(p.key)) continue; const d = W.doorOf(p.st.lots[0]); W.teleport(p.x + d.x, p.z + d.z + 2); settle(); scan(); }
  W.teleport(0, 4.2); settle();
  // E at doors: the nearest door to each of a few lots, open and shut
  const doors = { shutTried: 0, shutEntered: 0, openTried: 0, openEntered: 0 };
  for (const c of W.chunks.values()) {
    if (c.lod !== 'full' || c.p.zone !== 'city') continue;
    for (const lot of c.p.st.lots) {
      const op = W.opens(lot); if (op ? doors.openTried >= 4 : doors.shutTried >= 4) continue;
      const d = W.doorOf(lot); W.teleport(c.p.x + d.x, c.p.z + d.z); W.step(2, 1 / 30, false);
      const nd = W.nearestDoor?.(); if (nd && nd.lot !== lot) continue;   // another door is nearer: not this lot's
      const got = W.enter(); W.step(2, 1 / 30, false);
      if (op) { doors.openTried++; if (got && W.inside) doors.openEntered++; } else { doors.shutTried++; if (got || W.inside) doors.shutEntered++; }
      if (W.inside) { W.teleport(c.p.x + d.x, c.p.z + d.z + 3); W.step(3, 1 / 30, false); }
    }
  }
  return { streets, doors };
});
let fail = 0;
for (const s of res.streets) {
  const ok = s.homes === 1 && s.open === s.bizOpen && s.shutDown === s.shut && s.seeIn === s.open && !s.bad.length; if (!ok) fail++;
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${s.key.padEnd(8)} lots ${String(s.lots).padStart(2)}  open homes ${s.homes}  shops ${s.shops} (business open ${s.bizOpen}, open ${s.open}, shut ${s.shut}, shutter down ${s.shutDown}, open seen into ${s.seeIn})${s.bad.length ? '  ' + s.bad.slice(0, 3).join('; ') : ''}`);
}
const D = res.doors, dok = D.openTried > 0 && D.openEntered === D.openTried && D.shutEntered === 0; if (!dok) fail++;
console.log(`${dok ? 'ok  ' : 'FAIL'} doors: open ${D.openEntered}/${D.openTried} entered, shut ${D.shutEntered}/${D.shutTried} entered`);
console.log(`opens: ${res.streets.length} streets, ${fail} fail; errors ${errors.length}${errors.length ? ': ' + errors[0] : ''}`);
await ctx.close(); process.exit(fail || errors.length || !res.streets.length ? 1 : 0);
