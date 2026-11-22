// Stills of the music corner: each instrument act from two angles + the corner itself (build-cache/review/stills/inst-*.png)
//   node tests/shots-instruments.mjs [--only=sax,flute]
import { start, openPage, want } from './lib/harness.mjs';
const ctx = await start(), { page, errors } = await openPage(ctx, { w: 900, h: 900, dpr: 1 });
const only = want('only'), acts = only.length ? only : ['keys', 'guitar', 'sax', 'flute', 'drums'];
for (const act of acts) for (const [k, off] of [['front', act === 'keys' ? [0.55, 0.45, -0.7] : [0.3, 0.25, 1.6]], ['side', [1.4, 0.3, 0.6]]]) {
  const name = `inst-${act}-${k}`;
  await page.evaluate((act, off, name) => window.dev.shoot(act, { t: 6.2, off, look: 'chest', fov: 42, name }), act, off, name);
  console.log('still', name);
}
await page.evaluate(async () => { const d = window.dev; if (d.player.st.seated) d.player.stand(); const c = d.camera; c.fov = 45; c.updateProjectionMatrix(); c.position.set(0.6, 2.4, 2.2); c.lookAt(-1.5, 0.6, 0.2); d.render(); await fetch('/__still?name=inst-corner', { method: 'POST', body: d.renderer.domElement.toDataURL('image/png') }); });
console.log('still inst-corner', errors.slice(0, 5));
await ctx.close();
