// Plan 26 D1 gate (played, real time): the settings panel's sound and camera controls do what they say, and the first
// minute is the player's own (no tutorial).
//   panel     the gear opens; the sound tab has music, effects and ambience sliders; the look tab has camera shake
//   sfx       effects at 0.3 → his own sounds' bus (fxOut) gain 0.3; back to 1 → 1
//   music     music at 0.3 → the playlist's level is half its default (0.6 → 0.3); 0 → silent
//   shake     a jolt with shake on moves the lens; with shake off the same jolt moves it 0
//   operator  plan 36 L3: shake off holds the camera operator (drift, lean, lens) at exactly 0; on, inside its bounds
//   first     the first 60 s of play: no blocking overlay (a visible element over 30% of the screen that takes taps),
//             and the phone rings with the first errand at 40-50 s
//   node tests/play/settings.mjs
import { start, reporter, sleep } from '../lib/harness.mjs';

const R = reporter('play-settings'), ctx = await start();
try {
  const page = await ctx.browser.newPage(), errors = [];
  page.on('pageerror', e => errors.push(String(e.message || e).slice(0, 160)));
  await page.setViewport({ width: 1440, height: 900, deviceScaleFactor: 1 });
  await page.goto(ctx.url + '/world.html?town=spiral&hour=11', { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.world?.ready, { timeout: 240000, polling: 500 });
  const t0 = Date.now();

  // the first minute: overlays sampled every 2 s, from the moment the curtain lifts (nothing is clicked yet)
  const blockers = [];
  const sample = () => page.evaluate(() => {
    const W = innerWidth, H = innerHeight, out = [];
    for (const e of document.body.querySelectorAll('*')) {
      if (e.tagName === 'CANVAS' || e.id === 'curtain') continue;
      const cs = getComputedStyle(e); if (cs.display === 'none' || cs.visibility === 'hidden' || +cs.opacity < 0.05 || cs.pointerEvents === 'none') continue;
      if (cs.position !== 'fixed' && cs.position !== 'absolute') continue;
      const r = e.getBoundingClientRect(), a = Math.max(0, Math.min(r.right, W) - Math.max(r.left, 0)) * Math.max(0, Math.min(r.bottom, H) - Math.max(r.top, 0));
      if (a > 0.3 * W * H) out.push((e.id ? '#' + e.id : '') + '.' + [...e.classList].join('.') + ' ' + Math.round(100 * a / (W * H)) + '%');
    }
    return out;
  });

  // the controls, while the minute runs (no clicks into the page: a gesture is fine, it is what a player does)
  await page.mouse.click(720, 450);                                        // the first gesture starts sound (browser rule)
  await sleep(600);
  const S = 'const { settings } = await import("/src/settings.js");';
  const fx = async v => page.evaluate(new Function('v', `return (async () => { ${S} settings.set('sound.sfx', v); await new Promise(r => setTimeout(r, 900)); const h = window.world.audio.hooks(); return h ? +h.fxOut.gain.value.toFixed(3) : null; })()`), v);
  const a = await fx(0.3), b = await fx(1);
  R.expect(a != null && Math.abs(a - 0.3) < 0.02 && Math.abs(b - 1) < 0.02, 'sfx', a == null ? 'sound never started' : `effects 0.3 → bus ${a}, 1 → bus ${b}`);

  const mus = async v => page.evaluate(new Function('v', `return (async () => { ${S} settings.set('sound.music', v); await new Promise(r => setTimeout(r, 200)); const J = window.world.jukebox; return [J.level, J.volume]; })()`), v);
  const [m6] = await mus(0.6), [m3, v3] = await mus(0.3), [m0, v0] = await mus(0), [mBack] = await mus(0.6);
  R.expect(Math.abs(m3 - m6 / 2) < 0.01 && m0 === 0 && Math.abs(mBack - m6) < 1e-6 && (v3 == null || Math.abs(v3 - m3) < 0.01) && (v0 == null || v0 === 0), 'music',
    `music 0.6 → ${m6.toFixed(2)}, 0.3 → ${m3.toFixed(2)}, 0 → ${m0}` + (v3 == null ? ' (no playlist here: level only)' : `; the element ${v3.toFixed(2)} / ${v0}`));

  const jolt = async on => page.evaluate(new Function('on', `return (async () => { ${S} settings.set('look.shake', on); const W = window.world; let mx = 0;
    W.camShake(1); for (let k = 0; k < 20; k++) { await new Promise(r => requestAnimationFrame(r)); mx = Math.max(mx, W.shakeAmp); } return mx; })()`), on);
  const sOn = await jolt(true), sOff = await jolt(false); await jolt(true);
  R.expect(sOn > 0.01 && sOff === 0, 'shake', `a full jolt: on ${(sOn * 100).toFixed(1)} cm, off ${(sOff * 100).toFixed(1)} cm`);

  // plan 36 L3: the camera operator (drift, lean, lens). Shake off: every offset exactly 0 over 60 frames of walking and
  // turning; on: inside its bounds (a few cm, 1.5 degrees, 6 degrees of lens)
  const op = async on => page.evaluate(new Function('on', `return (async () => { ${S} settings.set('look.shake', on); const W = window.world; let d = 0, r = 0, f = 0;
    for (let k = 0; k < 60; k++) { W.cam.yaw += 0.03; await new Promise(q => requestAnimationFrame(q)); const o = W.operator; if (o) { d = Math.max(d, Math.hypot(o.x, o.y, o.z)); r = Math.max(r, Math.abs(o.roll)); f = Math.max(f, Math.abs(o.fov)); } }
    return [d, r, f]; })()`), on);
  const oOn = await op(true), oOff = await op(false); await op(true);
  R.expect(oOff.every(v => v === 0) && oOn[0] < 0.06 && oOn[1] <= 1.5 * Math.PI / 180 + 1e-6 && oOn[2] <= 6.001, 'operator',
    `on: drift ${(oOn[0] * 100).toFixed(1)} cm, lean ${(oOn[1] * 180 / Math.PI).toFixed(2)} deg, lens +${oOn[2].toFixed(1)} deg; off: ${oOff.join(', ')}`);

  const panel = await page.evaluate(async () => {
    const g = document.querySelector('.setpill'); if (!g) return null; g.click(); await new Promise(r => setTimeout(r, 300));
    const txt = () => document.querySelector('.settings, .setpanel, [class*=setting]')?.textContent || document.body.textContent;
    const tabs = [...document.querySelectorAll('button, [role=tab]')].filter(b => /^(look|sound|world)$/.test(b.textContent.trim()));
    const look = txt(); tabs.find(b => b.textContent.trim() === 'sound')?.click(); await new Promise(r => setTimeout(r, 200)); const sound = txt();
    document.querySelector('#setpanel .x')?.click(); await new Promise(r => setTimeout(r, 200)); return { closed: !!document.querySelector('#setpanel')?.hidden, shake: /camera shake/.test(look), music: /music/.test(sound), effects: /effects/.test(sound), ambience: /ambience/.test(sound) };
  });
  R.expect(panel && panel.closed && panel.shake && panel.music && panel.effects && panel.ambience, 'panel', panel ? JSON.stringify(panel) : 'no gear');

  // the rest of the minute, hands off
  while (Date.now() - t0 < 62000) { const b = await sample(); if (b.length) blockers.push([Math.round((Date.now() - t0) / 1000), ...b]); await sleep(2000); }
  R.expect(!blockers.length, 'first-minute', blockers.length ? `blocking: ${blockers.slice(0, 3).map(b => b.join(' ')).join(' | ')}` : 'nothing over the town in the first 60 s');
  const rang = await page.evaluate(() => ({ rang: window.world.rang || null, playT: window.world.playT, toast: document.querySelector('.toast')?.textContent || '' }));
  R.expect(rang.rang && rang.rang.at >= 40 && rang.rang.at <= 50 && rang.rang.errand, 'phone-rings', rang.rang ? `rang at ${rang.rang.at} s of play: ${rang.rang.errand}` : `no ring by ${rang.playT?.toFixed(0)} s of play`);
  if (errors.length) R.fail('errors', [...new Set(errors)].slice(0, 3).join(' | '));
} finally { await ctx.close(); }
process.exit(R.finish());
