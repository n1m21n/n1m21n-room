// The street heard (Sound pillar): he stands on a busy walk in the evening and listens for 24 s. Every sound the game
// starts is logged by name, what reaches the speakers is drawn as a spectrogram (time across, pitch up, log scale) with
// the townspeople's steps and voices ticked under it. What it checks: their steps and voices play near him, the mix
// is heard (above -50 dBFS) and never clips (under -1 dBFS).
//   node tests/play/street-sound.mjs   -> build-cache/review/play/street-sound/spectrogram.png + report.json
import fs from 'node:fs';
import path from 'node:path';
import { boot, settle, byRoad, SPAWN } from './lib.mjs';
import { run } from '../lib/harness.mjs';

const SECS = 24, DT = 0.1;
run(async () => {
  const { page, out, R, done } = await boot('street-sound', { hour: 18.5 });
  await page.keyboard.press('ShiftLeft');                       // the sound starts on a first key, as for a player
  // the busiest stretch of walk: where the most townspeople are within 12 m, looked for round the spawn (as couple.mjs)
  const busiest = () => page.evaluate(() => { const W = window.world, B = W.bodiesNear(W.H.pos.x, W.H.pos.z, 160).filter(b => b.sys === 'street');
    let best = null, bn = 0; for (const b of B) { const n = B.filter(q => Math.hypot(q.x - b.x, q.z - b.z) < 12).length; if (n > bn) { bn = n; best = b; } }
    return best ? { x: best.x, z: best.z, near: bn, all: B.length } : { all: B.length }; });
  let spot = null;
  for (const [ox, oz] of [[0, 0], [150, 0], [-150, 0], [0, 150], [0, -150]]) {
    await page.evaluate(([x, z]) => window.world.teleport(x, z, 0), [SPAWN[0] + ox, SPAWN[1] + oz]);
    await settle(page); await page.evaluate(() => window.world.step(150, 1 / 30, false));
    const b = await busiest(); console.log(`at +${ox},+${oz}: ${b.all} townspeople drawn, ${b.near ?? 0} at the busiest spot`);
    if (b.near >= 3 || (b.near && !spot)) spot = b;
    if (spot?.near >= 3) break;
  }
  if (spot) { await page.evaluate(([x, z]) => window.world.teleport(x + 2, z + 2, 0), [spot.x, spot.z]); await settle(page); }
  else await byRoad(page);
  console.log('stands at', JSON.stringify(spot));
  await page.evaluate(() => { const W = window.world, A = W.audio, fx = A.fx.bind(A); window.__fx = []; A.fx = (n, o) => { window.__fx.push([performance.now(), n, +(o?.gain ?? 1).toFixed(2)]); return fx(n, o); }; });
  // the speakers are read in the page every 25 ms (a step's sound is over in about 0.1 s: read once between frames,
  // every reading came after the steps of the frame before had died away)
  const t0 = await page.evaluate(() => { const A = window.world.audio, t0 = performance.now(); window.__cols = [];
    window.__iv = setInterval(() => { const sp = A.spectrum(); if (!sp) return; const n = sp.db.length, o = [];
      for (let k = 0; k < 96; k++) { const f = 40 * Math.pow(16000 / 40, k / 95), b = Math.min(n - 1, Math.round(f / (sp.rate / 2) * n)); o.push(Math.round(sp.db[b])); }   // 96 bands, 40 Hz to 16 kHz
      window.__cols.push([(performance.now() - t0) / 1000, A.level(), o]); }, 25);
    return t0; });
  for (let i = 0; i < SECS / DT; i++) {
    await page.evaluate(() => window.world.step(3, 1 / 30));
    await new Promise(r => setTimeout(r, DT * 1000));
  }
  const got = await page.evaluate(() => { clearInterval(window.__iv); return window.__cols; });
  const times = got.map(g => g[0]), lev = got.map(g => g[1]), cols = got.map(g => g[2]);
  const fx = await page.evaluate(t0 => window.__fx.map(([t, n, g]) => [+((t - t0) / 1000).toFixed(2), n, g]), t0);
  const count = {}; for (const [, n] of fx) count[n] = (count[n] || 0) + 1;
  const ok = lev.filter(l => l != null && isFinite(l)), mean = ok.length ? 10 * Math.log10(ok.reduce((s, d) => s + 10 ** (d / 10), 0) / ok.length) : -Infinity, peak = ok.length ? Math.max(...ok) : -Infinity;
  console.log('sounds started:', Object.entries(count).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${v}`).join(', '));
  console.log(`level: mean ${mean.toFixed(1)} dBFS, loudest 0.1 s ${peak.toFixed(1)} dBFS, ${cols.length} columns`);
  // the spectrogram, drawn in the page (a canvas) and photographed
  await page.evaluate(({ cols, times, fx, SECS }) => {
    const W = 960, H = 384, c = document.createElement('canvas'); c.width = W; c.height = H + 90; const g = c.getContext('2d');
    g.fillStyle = '#F1E9D2'; g.fillRect(0, 0, W, H + 90);
    const cw = W / Math.max(1, cols.length) * 1.5, bh = H / 96;
    cols.forEach((col, i) => col.forEach((db, k) => { const v = Math.max(0, Math.min(1, (db + 100) / 70)); g.fillStyle = `hsl(${250 - 230 * v}, 70%, ${92 - 70 * v}%)`; g.fillRect(times[i] / SECS * W, H - (k + 1) * bh, cw + 1, bh + 0.5); }));
    g.fillStyle = '#0A0618'; g.font = '11px monospace';
    for (const [f, lab] of [[100, '100 Hz'], [1000, '1 kHz'], [4000, '4 kHz'], [10000, '10 kHz']]) { const y = H - Math.log(f / 40) / Math.log(16000 / 40) * H; g.fillRect(0, y, 6, 1); g.fillText(lab, 8, y + 4); }
    const rows = { theirstep: ['#2E3BDB', 'their steps'], theirvoice: ['#E0368F', 'their voices'] }, other = ['#555', 'other sounds'];
    const ys = { theirstep: H + 14, theirvoice: H + 34 }, oy = H + 54;
    for (const [t, n] of fx) { const x = t / SECS * W; if (x > W) continue; const [col] = rows[n] || other; g.fillStyle = col; g.fillRect(x, ys[n] ?? oy, 2, 12); }
    for (const [n, [col, lab]] of Object.entries(rows)) { g.fillStyle = col; g.fillText(lab, W - 110, ys[n] + 10); } g.fillStyle = other[0]; g.fillText(other[1], W - 110, oy + 10);
    for (let s = 0; s <= SECS; s += 4) { g.fillStyle = '#0A0618'; g.fillText(s + ' s', s / SECS * W + 2, H + 84); }
    c.id = '__spec'; c.style.cssText = 'position:fixed;left:0;top:0;z-index:99999'; document.body.appendChild(c);
  }, { cols, times, fx, SECS });
  const el = await page.$('#__spec'); await el.screenshot({ path: path.join(out, 'spectrogram.png') });
  fs.writeFileSync(path.join(out, 'report.json'), JSON.stringify({ spot, count, mean, peak, fx }, null, 1));
  R.expect((count.theirstep || 0) > 0, 'their-steps', `${count.theirstep || 0} of the townspeople's steps heard in ${SECS} s (${spot?.near ?? '?'} people within 12 m of where he stood)`);
  R.expect((count.theirvoice || 0) > 0, 'their-voices', `${count.theirvoice || 0} syllables of the townspeople's talk heard`);
  // a step heard over the street: in its band (1 to 4 kHz) the loudest moment within a quarter second after it, against
  // the band's middle level over the whole listen
  const band = cols.map(c => { const ks = c.map((d, k) => [d, 40 * Math.pow(16000 / 40, k / 95)]).filter(([, f]) => f >= 1000 && f <= 4000); return 10 * Math.log10(ks.reduce((a, [d]) => a + 10 ** (d / 10), 0) / ks.length); });
  const mid = band.slice().sort((a, b) => a - b)[band.length >> 1];
  const rise = fx.filter(([, n]) => n === 'theirstep').map(([t]) => Math.max(-99, ...band.filter((_, i) => times[i] > t && times[i] <= t + 0.25)) - mid).filter(r => r > -99);
  const rmid = rise.length ? rise.slice().sort((a, b) => a - b)[rise.length >> 1] : null;
  console.log(`their steps over the street (1-4 kHz): middle rise ${rmid?.toFixed(1)} dB over ${rise.length} steps (band middle ${mid.toFixed(1)} dB)`);
  (rmid != null && rmid >= 3 ? R.ok : R.warn)('steps-stand-out', `a step lifts its band ${rmid?.toFixed(1) ?? '?'} dB over the street for the middle step (3 dB or more is heard)`);
  R.expect(mean > -50, 'heard', `mix ${mean.toFixed(1)} dBFS on average (above -50)`);
  R.expect(peak < -1, 'no-clip', `loudest tenth of a second ${peak.toFixed(1)} dBFS (under -1)`);
  return done();
});
