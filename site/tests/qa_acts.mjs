// Deterministic QA action-bot: steps through the fixed acts at multiple frames,
// captures tight hand/arm close-ups to build-cache/review/stills/qa-*.png,
// and reports any console errors.
//   node tests/qa_acts.mjs
import { start, openPage } from './lib/harness.mjs';

const CASES = [
  { act: 'eat',    look: 'hands', off: [-0.45, 0.22, 0.58], fov: 38, ts: [1.6, 2.5, 3.1] },
  { act: 'paint',  look: 'hands', off: [0.55, 0.22, 0.65],  fov: 40, ts: [2.5, 8.2] },
  { act: 'guitar', look: 'chest', off: [0.15, 0.12, 1.15],  fov: 40, ts: [2.5, 4.0] },
  { act: 'flute',  look: 'head',  off: [-0.25, 0.0, 0.92],  fov: 40, ts: [2.5, 4.0] },
  { act: 'wash',   look: 'hands', off: [0.55, 0.20, 0.72],  fov: 42, ts: [1.5, 2.2] },
];

const ctx = await start();
const { page, errors } = await openPage(ctx, { w: 720, h: 720, dpr: 1 });
const shotNames = [];

for (const c of CASES) {
  for (const t of c.ts) {
    const name = `qa-${c.act}-t${String(t).replace('.', '_')}`;
    await page.evaluate(
      (act, opts, name) => window.dev.shoot(act, { ...opts, name }),
      c.act,
      { t, off: c.off, look: c.look, fov: c.fov },
      name,
    );
    shotNames.push(name);
    console.log('captured', name);
  }
}

console.log(`Captured ${shotNames.length} QA frames. Console errors: ${errors.length}`);
if (errors.length) console.log(errors.slice(0, 10));
await ctx.close();
