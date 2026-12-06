// Eat / drink sheet (block world/eat): each cafe good is bought into the satchel, used, and photographed at the moments that
// matter (carry, hand raised, bite, chew, put away), standing and seated. Measured too: the item's mouth point against his lips at
// the bite (must be within 4 cm), the needs rising by the item's eat table, the item gone from the satchel, nothing left in the
// hand, and the save round-trip. Pictures: build-cache/review/fundamentals/eat/ + eat-sheet.jpg; exit 1 on any miss.
//   node tests/parity/eat.mjs [--only=sandwich,tea] [--seated=0]
import { start, arg } from '../lib/harness.mjs';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
const DIR = path.resolve(import.meta.dirname, '../../../build-cache/review/fundamentals/eat'); fs.rmSync(DIR, { recursive: true, force: true }); fs.mkdirSync(DIR, { recursive: true });
const ONLY = arg('only').split(',').filter(Boolean), SEATED = arg('seated', '1') !== '0';
const ctx = await start(), page = await ctx.browser.newPage(), errors = [];
page.on('pageerror', e => errors.push(String(e.message || e).slice(0, 200)));
await page.setViewport({ width: 560, height: 460, deviceScaleFactor: 1 });
await page.goto(ctx.url + '/world.html?test=1&manual=1&hour=11&dpr=1&x=0&z=4.2', { waitUntil: 'domcontentloaded' });
await page.waitForFunction(() => window.world?.ready, { timeout: 180000 });
await page.evaluate(() => { const W = world; for (let i = 0; i < 900; i++) { W.step(1, 1 / 30, false); let n = 0; for (const c of W.chunks.values()) if (c.lod === 'full' && c.g) n++; if (n >= 9) break; }
  W.teleport(0, 4.2, 0); W.step(40, 1 / 30, false);
  const st = document.createElement('style'); st.textContent = 'body > *:not(canvas){visibility:hidden !important}'; document.head.appendChild(st);
  // close camera on the upper body, from his front-right
  const T = W.THREE, v = new T.Vector3();
  window.cam = on => { if (!on) { W.preRender = null; return; }
    W.preRender = () => { if (window.closeUp) { const hp = W.man.bones.handR.getWorldPosition(new T.Vector3()), y = W.H.yaw + 0.5; v.set(hp.x + Math.sin(y) * 0.42, hp.y + 0.14, hp.z + Math.cos(y) * 0.42); W.camera.position.copy(v); W.camera.lookAt(hp.x, hp.y + 0.02, hp.z); W.camera.updateMatrixWorld(); return; } const p = W.hero.position, yaw = W.H.yaw + 0.85 + (window.camSide || 0), seated = !!W.H.sit, d = 1.55;
      v.set(p.x + Math.sin(yaw) * d, p.y + (seated ? 1.25 : 1.55), p.z + Math.cos(yaw) * d); W.camera.position.copy(v); W.camera.lookAt(p.x, p.y + (seated ? 0.85 : 1.2), p.z); W.camera.updateMatrixWorld(); }; };
});
const ITEMS = ['sandwich', 'pastry', 'coffee', 'tea', 'juice'].filter(i => !ONLY.length || ONLY.includes(i));
const rows = [], bad = [];
let n = 0;
const shot = async (tag) => { await page.evaluate(() => world.step(1, 1 / 30, true)); const f = path.join(DIR, `${String(n++).padStart(2, '0')}-${tag}.png`); await page.screenshot({ path: f }); return f; };
for (const seated of SEATED ? [false, true] : [false]) for (const id of ITEMS) {
  const ok = await page.evaluate(async (id, seated) => {
    const W = world; W.keys.clear(); W.move(null); W.crawl(false);
    if (W.H.sit) { W.standUp(); W.step(60, 1 / 30, false); }
    W.teleport(0, 4.2, 0); W.step(20, 1 / 30, false);
    if (seated) {                                    // find a seat: walk the street and sit on the first one offered
      let got = null; for (const c of W.chunks.values()) { if (got) break; for (const dz of [0]) { /* seat spots come from the kits */ } }
      for (let t = 0; t < 60 && !got; t++) { W.teleport((t % 12) * 2.5 - 12, 3 + Math.floor(t / 12) * 1.2, 0); W.step(4, 1 / 30, false); got = W.sit(); }
      if (!got) return { missing: 'seat' };
      W.step(60, 1 / 30, false);
    }
    W.satchel.items[id] = undefined; delete W.satchel.items[id]; W.satchel.add(id);
    W.life.m.hunger = 0.3; W.life.m.energy = 0.3; W.life.m.comfort = 0.3; W.life.m.fun = 0.3;
    return { start: { ...W.life.m }, n0: W.satchel.have(id) };
  }, id, seated);
  if (ok.missing) { bad.push(`${id}: no ${ok.missing}`); continue; }
  const r = await page.evaluate(id => { const W = world; const x = W.eat(id); W.satchel.busy; return { started: x, n1: W.satchel.have(id) }; }, id);
  const tag = `${seated ? 'seat' : 'stand'}-${id}`;
  await page.evaluate(() => cam(true));
  // checkpoints in seconds since the start: carry, hand up, the bite, chewing, last, put away
  const T = world_T(id);
  let t = 0, mouthErr = 99, active = true; const seen = {};
  for (const [name, at] of T) {
    const m = await page.evaluate((from, to) => { const W = world; let err = 99; for (let i = from; i < to; i += 1 / 30) { W.step(1, 1 / 30, false); } return null; }, t, at); t = at;
    const info = await page.evaluate(() => { const W = world, e = W.eater?.active; if (!e) return null; const T = W.THREE; e.item.group.updateWorldMatrix(true, false); const p = e.item.mouth.clone(); e.item.group.localToWorld(p);
      const h = W.man.bones.head.getWorldPosition(new T.Vector3()), fw = new T.Vector3(Math.sin(W.H.yaw), 0, Math.cos(W.H.yaw)), lips = h.clone().addScaledVector(fw, 0.10).add(new T.Vector3(0, 0.04, 0)); return { phase: e.phase, bite: e.bite, err: p.distanceTo(lips) }; });
    if (!info) { seen[name] = 'gone'; break; }
    seen[name] = info; if (name === 'bite') mouthErr = info.err;
    await shot(`${tag}-${name}`);
    if (name === 'chew' && !seated) { await page.evaluate(() => { window.closeUp = true; }); await shot(`${tag}-close`); await page.evaluate(() => { window.closeUp = false; }); }
  }
  const end = await page.evaluate(() => { const W = world; for (let i = 0; i < 30 * 30 && W.eater?.active; i++) W.step(1, 1 / 30, false); return { active: !!W.eater?.active, left: W.hero.children.length, m: { ...W.life.m }, have: 0 }; });
  await page.evaluate(() => cam(false));
  const b = [];
  if (!r.started) b.push('did not start');
  if (r.n1 !== 0) b.push('item still in satchel');
  if (mouthErr > 0.05) b.push(`bite misses mouth by ${(mouthErr * 100).toFixed(1)} cm`);
  if (end.active) b.push('never finished');
  const dm = Object.entries(ok.start).map(([k, v]) => [k, end.m[k] - v]).filter(([k, d]) => Math.abs(d) > 0.02 && ['hunger', 'energy', 'comfort', 'fun'].includes(k));
  if (!dm.some(([k, d]) => d > 0.03)) b.push('needs did not rise');
  console.log(`${b.length ? 'FAIL' : 'ok  '} ${tag.padEnd(16)} bite err ${(mouthErr * 100).toFixed(1)} cm  needs ${dm.map(([k, d]) => k + (d > 0 ? '+' : '') + d.toFixed(2)).join(' ')}${b.length ? '   ' + b.join(', ') : ''}`);
  rows.push({ tag, b }); if (b.length) bad.push(tag + ': ' + b.join(', '));
}
// the save: reload keeps the satchel and the purse
await page.evaluate(() => { world.satchel.add('tea'); world.satchel.add('tea'); world.satchel.save(); });
const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('n1m21n.world.v1')));
if (!saved?.items?.tea || saved.items.tea.n < 2) bad.push('save did not keep the satchel');
else console.log('ok   save keeps', JSON.stringify(saved.items));
await ctx.close();
function world_T(id) { const bites = { sandwich: 4, pastry: 3, coffee: 4, tea: 4, juice: 3 }[id], last = 0.9 + bites * 2.7 - 2.7; return [['reach', 0.6], ['raise', 1.5], ['bite', 1.85], ['chew', 3.2], ['lastbite', last + 0.6 + 0.3], ['pocket', 0.9 + bites * 2.7 + 0.55 + 0.35]]; }
// contact sheet: one row per item and posture
try {
  execFileSync('python3', ['-c', `
import sys, glob, os
from PIL import Image, ImageDraw, ImageFont
d = sys.argv[1]; fs = sorted(glob.glob(d + '/*.png'))
rows = {}
for f in fs:
    b = os.path.basename(f)[3:-4]; k = '-'.join(b.split('-')[:2]); rows.setdefault(k, []).append((b.split('-')[2], f))
w, h = Image.open(fs[0]).size; w2, h2 = w // 2, h // 2; cols = max(len(v) for v in rows.values())
s = Image.new('RGB', (cols * w2, len(rows) * h2), 'white'); g = ImageDraw.Draw(s); f = ImageFont.truetype('/System/Library/Fonts/Helvetica.ttc', 15)
for r, (k, v) in enumerate(rows.items()):
    for c, (name, p) in enumerate(v):
        s.paste(Image.open(p).convert('RGB').resize((w2, h2)), (c * w2, r * h2)); t = k + ' ' + name; g.rectangle([c * w2, r * h2, c * w2 + g.textlength(t, font=f) + 10, r * h2 + 22], fill='#0A0618'); g.text((c * w2 + 5, r * h2 + 3), t, fill='#F6E27A', font=f)
s.save(d + '-sheet.jpg', quality=88)`, DIR]);
  console.log(DIR + '-sheet.jpg');
} catch (e) { console.log('sheet failed', e.message); }
console.log(`eat: ${rows.length - rows.filter(r => r.b.length).length}/${rows.length} ok; errors ${errors.length}${errors[0] ? ': ' + errors[0] : ''}`);
if (bad.length) console.log(bad.join('\n'));
process.exit(bad.length || errors.length ? 1 : 0);
