// Played as a player would: walk to the town hall in the rain, go in, look at the street's traffic. Reads the sound level
// (audio.level, dBFS of what is heard) and keeps colour stills (SwiftShader colour is real; its timing is not).
//   node tests/play/player-walk.mjs [--rain=1]
import { boot, settle } from './lib.mjs';
import { arg, run } from '../lib/harness.mjs';

const RAIN = arg('rain') ?? '1', DAY = +(arg('day') || 4);
run(async () => {
  const { page, R, out, done } = await boot('player-walk-' + RAIN, { hour: +(arg('hour') || 19.6), query: `&rain=${RAIN}` });
  const shot = async n => { await page.evaluate(() => window.world.step(3, 1 / 30, true)); await page.screenshot({ path: `${out}/${n}.png` }); };
  const hear = async secs => { const L = []; for (let i = 0; i < secs * 4; i++) { await page.evaluate(() => window.world.step(8, 1 / 30, false)); await new Promise(r => setTimeout(r, 250)); L.push(await page.evaluate(() => window.world.audio.level())); } const t = L.slice(L.length >> 1); return +(10 * Math.log10(t.reduce((s, d) => s + 10 ** (d / 10), 0) / t.length)).toFixed(1); };
  await page.keyboard.press('ShiftLeft');   // the sound starts on a first key, as for a player
  await page.evaluate(d => window.world.setDay?.(d), DAY);
  const hall = await page.evaluate(() => { const f = window.world.town.plan.facilities.find(f => f.name === 'town hall'); return { x: f.x, z: f.z + window.world.town.dz }; });
  await page.evaluate((x, z) => window.world.teleport(x, z + 30, 0), hall.x, hall.z); await settle(page);
  await page.waitForFunction(() => [...window.world.interiors.sites].some(s => s.id === 'townhall'), { timeout: 30000, polling: 300 });
  const door = await page.evaluate(() => { const W = window.world, s = [...W.interiors.sites].find(s => s.id === 'townhall'); s.anchor.updateWorldMatrix(true, false); return { d: s.doors[0], keys: Object.keys(W) .filter(k => /day|hour/i.test(k)) }; });
  console.log('door', JSON.stringify(door));
  const at = (lx, ly, lz) => page.evaluate((x, y, z) => { const W = window.world, s = [...W.interiors.sites].find(s => s.id === 'townhall'), v = new W.THREE.Vector3(x, y, z).applyMatrix4(s.anchor.matrixWorld); W.teleport(v.x, v.z, 0); W.H.pos.y = v.y + 0.2; const fw = new W.THREE.Vector3(0, 0, 1).transformDirection(s.anchor.matrixWorld); W.cam.yaw = Math.atan2(-fw.x, -fw.z); }, lx, ly, lz);
  const [dx, dy, dz] = door.d;
  await at(dx, dy, dz - 4); await settle(page); await page.evaluate(() => window.world.step(60, 1 / 30, false));
  const lv = { out: await hear(3) }; await shot('01-door-outside');
  await at(dx, dy, dz + 3); await page.evaluate(() => window.world.step(90, 1 / 30, false));
  lv.in = await hear(3); await shot('02-inside');
  const hearLvl = v => typeof v === 'number' ? v : (v?.avg ?? v?.mean ?? NaN);
  if (RAIN === '1') { R.ok(hearLvl(lv.out) <= -24, 'rain in the street is under the world (' + JSON.stringify(lv.out) + ' dBFS)'); R.ok(hearLvl(lv.in) <= hearLvl(lv.out) - 2, 'inside the town hall the rain is shut out: at least 2 dB under the street (' + JSON.stringify(lv.in) + ')'); }
  console.log('levels', RAIN, JSON.stringify(lv), 'inside?', await page.evaluate(() => window.world.sound().spatial?.room));
  await page.evaluate(() => window.world.step(240, 1 / 30, false));
  const peopleJson = await page.evaluate(() => { const o = window.world.occupancy, W = window.world, b = [...W.chunks.values()].length && null; const live = o.live; if (!live) return 'no live';
    const ag = live.agents.filter(a => a.state !== 'out');
    const hallG = (function f(g) { if (g.userData?.facility === 'town hall' && g.userData.rooms) return g; for (const c of g.children || []) { if (c.isMesh) continue; const r = f(c); if (r) return r; } return null; })(W.scene);
    const rooms = hallG.userData.rooms.filter(r => !['square', 'street', 'main_street', 'lane', 'fields'].includes(r.space));
    const floorAt = (x, z, y) => { let best = null; for (const r of rooms) if (x >= r.box[0] && x <= r.box[3] && z >= r.box[2] && z <= r.box[5] && y >= r.box[1] - 1.5 && y <= r.box[4]) { if (!best || r.box[1] > best.f) best = { f: r.box[1], s: r.space }; } return best; };
    return JSON.stringify({ n: ag.length, house: live.house?.filled, rows: ag.map(a => { const f = floorAt(a.x, a.z, a.y), w = hallG.localToWorld(new W.THREE.Vector3(a.x, a.y, a.z)), top = W.floorAt(w.x, w.z, w.y - 0.5, 2.5); return [a.state, a.role || a.kind || '', +a.x.toFixed(1), +a.z.toFixed(1), f ? f.s : 'no room', 'feet', +w.y.toFixed(2), 'surface', +top.toFixed(2), 'delta', +(w.y - top).toFixed(2)].join(' '); }), clipped: o.clipped?.() }); });
  console.log('people', peopleJson);
  { const rows = JSON.parse(peopleJson).rows || [], d = rows.map(r => +/delta (-?[\d.]+)/.exec(r)?.[1]).filter(Number.isFinite), bad = rows.filter(r => /^(post|walk|wait)/.test(r) && Math.abs(+/delta (-?[\d.]+)/.exec(r)?.[1]) > 0.25);
    R.ok(rows.length >= 5, 'people are inside the town hall at a show night (' + rows.length + ' bodies)'); R.ok(bad.length === 0, 'every body stands on the floor, within 25 cm (' + bad.length + ' off: ' + bad.slice(0, 3).join(' | ') + ')'); }
  console.log('occupancy', await page.evaluate(() => { const o = window.world.occupancy; return JSON.stringify({ b: o?.building, n: o?.live?.agents?.length, c: o?.counts?.() }); }));

  // no way in but a door: walk the hall's footprint on a grid from the square, the doorways stopped up; any floor reached inside is a hole in a wall
  const walk = (shut) => page.evaluate((shut) => {
    const W = window.world, s = [...W.interiors.sites].find(s => s.id === 'townhall'); s.anchor.updateWorldMatrix(true, false);
    const STEP = 0.3, X0 = -26, X1 = 26, Z0 = -26, Z1 = 24, nx = Math.round((X1 - X0) / STEP), nz = Math.round((Z1 - Z0) / STEP), v = new W.THREE.Vector3();
    const wp = (i, j) => v.set(X0 + i * STEP, 0, Z0 + j * STEP).applyMatrix4(s.anchor.matrixWorld);
    const inDoor = (i, j) => s.doors.some(d => Math.abs(X0 + i * STEP - d[0]) < 2.2 && Math.abs(Z0 + j * STEP - d[2]) < 1.2);   // the doorway and its threshold
    const inside = (i, j) => { const x = X0 + i * STEP, z = Z0 + j * STEP; return x > -10.5 && x < 10.5 && z > -16 && z < 20; };
    const feet = new Float32Array(nx * nz).fill(NaN), seen = new Uint8Array(nx * nz), q = [];
    const w0 = wp(Math.round(-X0 / STEP), 0); const y0 = W.floorAt(w0.x, w0.z, 0, 3); feet[Math.round(-X0 / STEP)] = y0; seen[Math.round(-X0 / STEP)] = 1; q.push([Math.round(-X0 / STEP), 0]);
    let reached = 0, inner = 0, first = null;
    while (q.length) { const [i, j] = q.pop(); reached++; const f = feet[j * nx + i];
      for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const a = i + di, b = j + dj; if (a < 0 || b < 0 || a >= nx || b >= nz || seen[b * nx + a] || (shut && inDoor(a, b))) continue;
        const w = wp(a, b), ff = W.floorAt(w.x, w.z, f, 0.5); if (!isFinite(ff) || !W.bodyFreeAt(w.x, w.z, ff)) continue;
        seen[b * nx + a] = 1; feet[b * nx + a] = ff; q.push([a, b]); if (inside(a, b)) { inner++; first ??= [X0 + a * STEP, +ff.toFixed(2), Z0 + b * STEP]; } } }
    return { reached, inner, first };
  }, shut), leak = await walk(true), open = await walk(false);
  console.log('leak', JSON.stringify(leak), 'open', JSON.stringify(open));
  R.ok(open.inner > 50, 'with the doors open the walk does get in (' + open.inner + ' cells): the probe sees the hall');
  R.ok(leak.reached > 400, 'the grid walk got going from the square (' + leak.reached + ' cells)'); R.ok(leak.inner === 0, 'no way into the town hall but a door (' + leak.inner + ' cells inside reached' + (leak.first ? ', first at ' + leak.first : '') + ')');
  return done();
});
