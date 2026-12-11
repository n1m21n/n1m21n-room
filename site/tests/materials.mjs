// MATERIALS BENCHMARK checks (MATERIALS_BENCHMARK.md).
//   node tests/materials.mjs --shots=lane,floor     review stills only
import { start, openPage, arg } from './lib/harness.mjs';
import { CAMS, shoot } from './lib/shots.mjs';
const ctx = await start();
const { page, errors } = await openPage(ctx, { w: 800, h: 520, dpr: 1, touch: false });
for (const s of arg('shots').split(',').filter(Boolean)) {
  const [cam, tod, weather] = s.split('@');
  console.log(await shoot(page, CAMS[cam], s.replace(/@/g, '_'), { tod: tod ? parseFloat(tod) : 12.3, weather: weather || 'clear' }));
}
if (errors.length) console.log('errors:', [...new Set(errors)].slice(0, 5).join(' | '));
await ctx.close();
